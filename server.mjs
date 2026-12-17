import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)));
const port = Number(process.env.PORT || 4173);
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml' };
const boltCities = JSON.parse(await readFile(resolve(root, 'data/bolt-feeds.json'), 'utf8'));
const allowedFeedHosts = new Set(['mds.bolt.eu', 'api.mobidata-bw.de', 'api.entur.io']);
const feedCache = new Map();
const cityById = new Map(boltCities.map((city) => [city.id, city]));

async function fetchFeed(url) {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || !allowedFeedHosts.has(parsed.hostname)) throw new Error('Unrecognized public feed host');
  const response = await fetch(parsed, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error(`Public feed returned HTTP ${response.status}`);
  return response.json();
}

function rowsFrom(payload) {
  const candidates = [payload?.data?.vehicles, payload?.data?.bikes, payload?.data?.en?.vehicles, payload?.data?.en?.bikes];
  return candidates.find(Array.isArray);
}

async function getLiveCity(city) {
  const cached = feedCache.get(city.id);
  if (cached && cached.until > Date.now()) return cached.value;

  const manifest = await fetchFeed(city.discoveryUrl);
  const feedList = manifest?.data?.feeds ?? manifest?.data?.en?.feeds;
  const vehicleFeed = feedList?.find((feed) => ['vehicle_status', 'free_bike_status'].includes(feed.name));
  if (!vehicleFeed?.url) throw new Error(`No public vehicle feed for ${city.name}`);
  const vehicleStatus = await fetchFeed(vehicleFeed.url);
  const records = rowsFrom(vehicleStatus);
  if (!records) throw new Error(`Unexpected vehicle feed format for ${city.name}`);
  const infoFeed = feedList.find((feed) => feed.name === 'system_information');
  const systemInfo = infoFeed?.url ? await fetchFeed(infoFeed.url).catch(() => null) : null;

  const scooters = records.map((vehicle) => {
    const lat = Number(vehicle.lat ?? vehicle.latitude);
    const lng = Number(vehicle.lon ?? vehicle.lng ?? vehicle.longitude);
    const fuel = Number(vehicle.current_fuel_percent ?? vehicle.battery_percent ?? vehicle.battery_level);
    const battery = Number.isFinite(fuel) ? Math.round(fuel <= 1 ? fuel * 100 : fuel) : null;
    const rangeMeters = Number(vehicle.current_range_meters ?? vehicle.range_meters);
    return {
      id: `BLT-${String(vehicle.vehicle_id ?? vehicle.bike_id ?? 'unit').slice(-6).toUpperCase()}`,
      status: 'available',
      battery,
      rangeKm: Number.isFinite(rangeMeters) ? Math.round(rangeMeters / 1000) : null,
      lat,
      lng,
      area: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
      seen: 'Live feed',
      model: 'Bolt scooter'
    };
  }).filter((vehicle, index, list) => {
    const original = records[index];
    return Number.isFinite(vehicle.lat) && Number.isFinite(vehicle.lng)
      && vehicle.lat >= -90 && vehicle.lat <= 90 && vehicle.lng >= -180 && vehicle.lng <= 180
      && !original.is_disabled && !original.is_reserved;
  });

  if (!scooters.length) throw new Error(`No available scooters in ${city.name} right now`);
  const center = scooters.reduce((result, vehicle) => [result[0] + vehicle.lat / scooters.length, result[1] + vehicle.lng / scooters.length], [0, 0]);
  const ttl = Math.max(20, Math.min(120, Number(vehicleStatus.ttl) || 60));
  const value = {
    source: 'bolt-gbfs',
    city: { id: city.id, name: city.city, country: city.country },
    updatedAt: vehicleStatus.last_updated || new Date().toISOString(),
    expiresIn: ttl,
    center,
    licenseUrl: systemInfo?.data?.license_url || `https://bolt.eu/en/legal/security-gbfs-license/?category=micromobility`,
    scooters
  };
  feedCache.set(city.id, { value, until: Date.now() + ttl * 1000 });
  return value;
}

async function handleApi(req, res, pathname) {
  if (req.method !== 'GET') { res.writeHead(405); res.end(); return; }
  if (pathname === '/api/cities') {
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=3600' });
    res.end(JSON.stringify(boltCities.map(({ id, city, country }) => ({ id, city, country }))));
    return;
  }
  if (pathname !== '/api/scooters') { res.writeHead(404); res.end(); return; }
  const city = cityById.get(new URL(req.url, `http://${req.headers.host}`).searchParams.get('city'));
  if (!city) {
    res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Choose a city from the published Bolt feed list.' }));
    return;
  }
  try {
    const feed = await getLiveCity(city);
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify(feed));
  } catch (error) {
    res.writeHead(502, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ error: `Could not load the live Bolt feed for ${city.city}.`, detail: error.message }));
  }
}

const server = http.createServer(async (req, res) => {
  const pathname = new URL(req.url, `http://${req.headers.host}`).pathname;
  if (pathname.startsWith('/api/')) return handleApi(req, res, pathname);
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return; }
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { res.writeHead(400); res.end(); return; }
  const target = resolve(root, `.${decoded === '/' ? '/index.html' : decoded}`);
  if (!target.startsWith(root + sep) && target !== resolve(root, 'index.html')) { res.writeHead(403); res.end(); return; }
  try {
    const body = await readFile(target);
    res.writeHead(200, { 'content-type': mime[extname(target)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    if (req.method === 'HEAD') res.end(); else res.end(body);
  } catch { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); res.end('Not found'); }
});

server.listen(port, () => console.log(`Bolt city fleet is ready at http://localhost:${port}`));
