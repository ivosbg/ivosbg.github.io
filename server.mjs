import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { unzipSync, strFromU8 } from 'fflate';
import { buildRouteLookup, lookupGtfsRoute } from './gtfs-routes.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);
const GtfsRealtimeBindings = require('gtfs-realtime-bindings');

const PORT = Number(process.env.PORT ?? 4173);
const HOST = process.env.HOST || '127.0.0.1';
if (!Number.isInteger(PORT) || PORT < 0 || PORT > 65535) {
  throw new Error(`Invalid PORT value: ${process.env.PORT}`);
}
const VEHICLE_URL = 'https://gtfs.sofiatraffic.bg/api/v1/vehicle-positions';
const STATIC_GTFS_URL = 'https://gtfs.sofiatraffic.bg/api/v1/static';
const ALERT_URL = 'https://gtfs.sofiatraffic.bg/api/v1/alerts';
const CYCLING_URL = 'https://gis.sofiaplan.bg/server/rest/services/programa_za_sofia/programa_sofia_atlas_na_analizite/FeatureServer/109/query?where=1%3D1&outFields=type%2Cposoka%2Clength&outSR=4326&f=geojson';
const CACHE_MS = 12_000;
const REQUEST_TIMEOUT_MS = 15_000;

let vehicleCache = { at: 0, value: null };
let routeCache = { at: 0, value: null, error: null };
let alertCache = { at: 0, value: null };
let cyclingCache = { at: 0, value: null };

function sendJson(res, status, value) {
  const body = JSON.stringify(value);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'access-control-allow-origin': '*',
  });
  res.end(body);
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

async function fetchBinary(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      headers: { 'user-agent': 'SofiaMotionMap/1.0 (+local public-transit viewer)' },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Upstream returned HTTP ${response.status}`);
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length < 8) throw new Error('The upstream feed returned an empty or incomplete response');
    return buffer;
  } finally {
    clearTimeout(timeout);
  }
}

// The static feed's routes.txt maps internal route IDs to public line numbers.

async function getStaticRoutes(force = false) {
  const maxAge = 24 * 60 * 60_000;
  if (!force && routeCache.value && Date.now() - routeCache.at < maxAge) return routeCache.value;
  if (!force && routeCache.error && Date.now() - routeCache.at < 5 * 60_000) throw new Error(routeCache.error);
  try {
    const zipBuffer = await fetchBinary(STATIC_GTFS_URL);
    const files = unzipSync(new Uint8Array(zipBuffer));
    const routesPath = Object.keys(files).find(name => name.toLowerCase().endsWith('routes.txt'));
    if (!routesPath) throw new Error('The static GTFS ZIP does not contain routes.txt');
    const csv = strFromU8(files[routesPath]);
    const routeLookup = buildRouteLookup(csv);
    routeCache = { at: Date.now(), value: routeLookup, error: null };
    return routeLookup;
  } catch (error) {
    routeCache = { at: Date.now(), value: null, error: error.message };
    throw error;
  }
}

async function getVehicles(force = false) {
  if (!force && vehicleCache.value && Date.now() - vehicleCache.at < CACHE_MS) return vehicleCache.value;
  const [buffer, routeResult] = await Promise.all([
    fetchBinary(VEHICLE_URL),
    getStaticRoutes(false).then(value => ({ value, error: null })).catch(error => ({ value: null, error: error.message })),
  ]);
  const routeMap = routeResult.value;
  const feed = GtfsRealtimeBindings.transit_realtime.FeedMessage.decode(buffer);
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
    // Never derive a public route number from an internal ID. Only trust the
    // static GTFS route_short_name lookup; unmatched records remain unlabelled.
    const routeInfo = lookupGtfsRoute(routeMap, routeId);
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

  const value = {
    source: 'Център за градска мобилност / Столична община',
    licence: 'CC BY 4.0',
    feedTimestamp: headerTimestamp,
    receivedAt: Date.now(),
    routeLookupAvailable: Boolean(routeMap),
    routeLookupError: routeResult.error,
    routeRecords: routeMap?.count || 0,
    count: vehicles.length,
    vehicles,
  };
  vehicleCache = { at: Date.now(), value };
  return value;
}

async function getAlerts(force = false) {
  if (!force && alertCache.value && Date.now() - alertCache.at < 60_000) return alertCache.value;
  try {
    const buffer = await fetchBinary(ALERT_URL);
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
    const value = { count: alerts.length, receivedAt: Date.now(), alerts };
    alertCache = { at: Date.now(), value };
    return value;
  } catch (error) {
    if (alertCache.value) return { ...alertCache.value, stale: true, warning: error.message };
    throw error;
  }
}

async function getCycling(force = false) {
  if (!force && cyclingCache.value && Date.now() - cyclingCache.at < 24 * 60 * 60_000) return cyclingCache.value;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(CYCLING_URL, { signal: controller.signal });
    if (!response.ok) throw new Error(`Cycling data service returned HTTP ${response.status}`);
    const geojson = await response.json();
    if (geojson.type !== 'FeatureCollection' || !Array.isArray(geojson.features)) {
      throw new Error('The cycling data service returned an unexpected format');
    }
    const value = {
      source: 'Софияплан — изградена велосипедна мрежа',
      dataAsOf: '2021-02-01',
      count: geojson.features.length,
      geojson,
    };
    cyclingCache = { at: Date.now(), value };
    return value;
  } finally {
    clearTimeout(timeout);
  }
}

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
};

async function serveStatic(req, res, pathname) {
  const requestedPath = pathname === '/' ? '/index.html' : pathname;
  const filePath = path.resolve(__dirname, `.${requestedPath}`);
  const relativePath = path.relative(__dirname, filePath);
  if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
    res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }
  try {
    const content = await readFile(filePath);
    res.writeHead(200, { 'content-type': mimeTypes[path.extname(filePath)] || 'application/octet-stream' });
    res.end(content);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  try {
    if (req.method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' });
    if (url.pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, city: 'Sofia', source: 'official Sofia GTFS-Realtime + static GTFS routes', checkedAt: new Date().toISOString() });
    }
    if (url.pathname === '/api/vehicles') {
      const value = await getVehicles(url.searchParams.get('refresh') === '1');
      return sendJson(res, 200, value);
    }
    if (url.pathname === '/api/alerts') {
      const value = await getAlerts(url.searchParams.get('refresh') === '1');
      return sendJson(res, 200, value);
    }
    if (url.pathname === '/api/cycling') {
      const value = await getCycling(url.searchParams.get('refresh') === '1');
      return sendJson(res, 200, value);
    }
    return serveStatic(req, res, decodeURIComponent(url.pathname));
  } catch (error) {
    const isAbort = error.name === 'AbortError';
    sendJson(res, 502, {
      error: isAbort ? 'The official data source took too long to respond.' : error.message,
      source: url.pathname === '/api/cycling' ? 'SofiaPlan ArcGIS' : 'Sofia Traffic GTFS-Realtime',
      hint: 'Check the internet connection and try refresh again. No sample positions are shown when live data is unavailable.',
    });
  }
});

server.on('error', error => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Close the other app or start Sofia Motion with another PORT, for example PORT=4174 npm start.`);
  } else {
    console.error('Sofia Motion could not start:', error);
  }
  process.exitCode = 1;
});

server.listen(PORT, HOST, () => {
  const address = server.address();
  const actualPort = typeof address === 'object' && address ? address.port : PORT;
  console.log(`Sofia Motion is running at http://${HOST}:${actualPort}`);
  console.log('Health check: /api/health');
  console.log('Live source: https://gtfs.sofiatraffic.bg/api/v1/vehicle-positions');
  console.log('Press Ctrl+C to stop.');
});

function shutdown(signal) {
  console.log(`\n${signal} received. Shutting down Sofia Motion...`);
  server.close(() => process.exit(0));
  // Close keep-alive connections too, so Ctrl+C stops the local server promptly.
  server.closeAllConnections();
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));
