import { mkdir, copyFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRouteLookup, lookupGtfsRoute } from '../gtfs-routes.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const output = path.resolve(process.argv[2] || path.join(root, 'dist'));
let GtfsRealtimeBindings;
let unzipSync;
let strFromU8;

const URLS = {
  vehicles: 'https://gtfs.sofiatraffic.bg/api/v1/vehicle-positions',
  staticGtfs: 'https://gtfs.sofiatraffic.bg/api/v1/static',
  alerts: 'https://gtfs.sofiatraffic.bg/api/v1/alerts',
  cycling: 'https://gis.sofiaplan.bg/server/rest/services/programa_za_sofia/programa_sofia_atlas_na_analizite/FeatureServer/109/query?where=1%3D1&outFields=type%2Cposoka%2Clength&outSR=4326&f=geojson',
};
const TIMEOUT_MS = 20_000;

async function fetchResponse(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      headers: { 'user-agent': 'SofiaMotionGitHubPages/1.0 (public transit data snapshot)' },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Upstream returned HTTP ${response.status}`);
    return response;
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchBuffer(url) {
  const response = await fetchResponse(url);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length < 8) throw new Error('The upstream feed returned an empty or incomplete response');
  return bytes;
}

async function fetchRouteMap() {
  const zip = await fetchBuffer(URLS.staticGtfs);
  const files = unzipSync(new Uint8Array(zip));
  const routesPath = Object.keys(files).find(name => name.toLowerCase().endsWith('routes.txt'));
  if (!routesPath) throw new Error('The static GTFS ZIP does not contain routes.txt');
  return buildRouteLookup(strFromU8(files[routesPath]));
}

function asNumber(value) {
  if (value == null) return null;
  const number = Number(value.toString?.() ?? value);
  return Number.isFinite(number) ? number : null;
}

function translationText(value) {
  const translations = value?.translation;
  if (!Array.isArray(translations) || translations.length === 0) return '';
  const bg = translations.find(item => (item.language || '').toLowerCase().startsWith('bg'));
  const en = translations.find(item => (item.language || '').toLowerCase().startsWith('en'));
  return (bg || en || translations[0])?.text || '';
}

async function buildVehicles() {
  const [routeResult, vehicleResult] = await Promise.all([
    fetchRouteMap().then(value => ({ value, error: null })).catch(error => ({ value: null, error: error.message })),
    fetchBuffer(URLS.vehicles).then(value => ({ value, error: null })).catch(error => ({ value: null, error: error.message })),
  ]);
  if (vehicleResult.error) throw new Error(vehicleResult.error);

  const feed = GtfsRealtimeBindings.transit_realtime.FeedMessage.decode(vehicleResult.value);
  const headerTimestamp = asNumber(feed.header?.timestamp);
  const vehicles = [];
  for (const entity of (feed.entity || [])) {
    const vehicle = entity.vehicle;
    const position = vehicle?.position;
    if (!position) continue;
    const latitude = asNumber(position.latitude);
    const longitude = asNumber(position.longitude);
    if (latitude == null || longitude == null) continue;
    if (latitude < 41.5 || latitude > 43.8 || longitude < 22.0 || longitude > 24.7) continue;

    const routeId = String(vehicle.trip?.routeId || '').trim().replace(/^sofia:/i, '');
    const routeInfo = lookupGtfsRoute(routeResult.value, routeId);
    const vehicleId = vehicle.vehicle?.id || vehicle.vehicle?.label || entity.id || `vehicle-${vehicles.length + 1}`;
    const timestamp = asNumber(vehicle.timestamp) ?? headerTimestamp;
    vehicles.push({
      id: String(vehicleId),
      label: String(vehicle.vehicle?.label || vehicleId),
      routeId,
      routeNumber: routeInfo?.routeNumber || null,
      routeName: routeInfo?.routeName || '',
      routeType: routeInfo?.routeType ?? null,
      tripId: vehicle.trip?.tripId ? String(vehicle.trip.tripId) : '',
      latitude,
      longitude,
      bearing: asNumber(position.bearing),
      speedMps: asNumber(position.speed),
      timestamp,
      currentStopSequence: asNumber(vehicle.currentStopSequence),
      stopId: vehicle.stopId ? String(vehicle.stopId) : '',
      vehicleStatus: vehicle.currentStatus ?? null,
    });
  }

  return {
    source: 'Център за градска мобилност / Столична община',
    licence: 'CC BY 4.0',
    feedTimestamp: headerTimestamp,
    receivedAt: Date.now(),
    snapshotGeneratedAt: new Date().toISOString(),
    snapshotMode: 'github-pages-static-snapshot',
    routeLookupAvailable: Boolean(routeResult.value),
    routeLookupError: routeResult.error,
    routeRecords: routeResult.value?.count || 0,
    count: vehicles.length,
    vehicles,
  };
}

async function buildAlerts() {
  const buffer = await fetchBuffer(URLS.alerts);
  const feed = GtfsRealtimeBindings.transit_realtime.FeedMessage.decode(buffer);
  const alerts = [];
  for (const entity of (feed.entity || [])) {
    const alert = entity.alert;
    if (!alert) continue;
    alerts.push({
      id: entity.id || `alert-${alerts.length + 1}`,
      header: translationText(alert.headerText) || 'Съобщение за движението',
      description: translationText(alert.descriptionText),
      cause: alert.cause ?? null,
      effect: alert.effect ?? null,
      activePeriods: (alert.activePeriod || []).map(period => ({
        start: asNumber(period.start),
        end: asNumber(period.end),
      })),
      informed: (alert.informedEntity || []).map(item => ({
        routeId: item.routeId ? String(item.routeId).replace(/^sofia:/i, '') : '',
        stopId: item.stopId ? String(item.stopId) : '',
      })),
    });
  }
  return { count: alerts.length, receivedAt: Date.now(), snapshotGeneratedAt: new Date().toISOString(), alerts };
}

async function buildCycling() {
  const response = await fetchResponse(URLS.cycling);
  const geojson = await response.json();
  if (geojson.type !== 'FeatureCollection' || !Array.isArray(geojson.features)) {
    throw new Error('The cycling data service returned an unexpected format');
  }
  return {
    source: 'Софияплан — изградена велосипедна мрежа',
    dataAsOf: '2021-02-01',
    count: geojson.features.length,
    snapshotGeneratedAt: new Date().toISOString(),
    geojson,
  };
}

async function writeEndpoint(name, build) {
  const target = path.join(output, 'data', `${name}.json`);
  try {
    const data = await build();
    await writeFile(target, `${JSON.stringify(data)}\n`);
    console.log(`${name}: saved ${data.count ?? data.vehicles?.length ?? 0} records`);
  } catch (error) {
    const failure = {
      error: error.name === 'AbortError' ? 'The official data source timed out while the snapshot was being built.' : error.message,
      source: name === 'cycling' ? 'SofiaPlan ArcGIS' : 'Sofia Traffic GTFS-Realtime',
      checkedAt: new Date().toISOString(),
      hint: 'No sample positions are shown. The next scheduled GitHub Actions run will try again.',
    };
    await writeFile(target, `${JSON.stringify(failure)}\n`);
    console.error(`${name}: ${failure.error}`);
  }
}

const staticFiles = ['index.html', 'app.js', 'styles.css', 'favicon.svg'];
await mkdir(output, { recursive: true });
for (const name of staticFiles) await copyFile(path.join(root, name), path.join(output, name));
let apiBaseUrl = (process.env.SOFIA_MOTION_API_URL || '').trim();
while (apiBaseUrl.endsWith('/')) apiBaseUrl = apiBaseUrl.slice(0, -1);
if (apiBaseUrl) {
  const apiUrl = new URL(apiBaseUrl);
  if (apiUrl.protocol !== 'https:') {
    throw new Error('SOFIA_MOTION_API_URL must be an HTTPS URL.');
  }
}
const browserConfig = {
  mode: apiBaseUrl ? 'remote' : 'pages',
  apiBaseUrl,
};
const configSource = 'window.SOFIA_MOTION_CONFIG = ' + JSON.stringify(browserConfig) + ';' + String.fromCharCode(10);
await writeFile(path.join(output, 'config.js'), configSource);
await writeFile(path.join(output, '.nojekyll'), '');
await mkdir(path.join(output, 'data'), { recursive: true });

if (process.argv.includes('--assets-only')) {
  const message = {
    error: 'Live data has not been generated yet. Run the GitHub Actions workflow to fetch the latest Sofia feed.',
    checkedAt: new Date().toISOString(),
  };
  for (const name of ['vehicles', 'alerts', 'cycling']) {
    await writeFile(path.join(output, 'data', `${name}.json`), `${JSON.stringify(message)}\n`);
  }
  console.log(`Static GitHub Pages files prepared in ${output} (assets-only validation).`);
} else {
  const [{ createRequire }, fflate] = await Promise.all([
    import('node:module'),
    import('fflate'),
  ]);
  const require = createRequire(import.meta.url);
  GtfsRealtimeBindings = require('gtfs-realtime-bindings');
  ({ unzipSync, strFromU8 } = fflate);
  await Promise.all([
    writeEndpoint('vehicles', buildVehicles),
    writeEndpoint('alerts', buildAlerts),
    writeEndpoint('cycling', buildCycling),
  ]);
  console.log(`GitHub Pages site and public data snapshots built in ${output}.`);
}
