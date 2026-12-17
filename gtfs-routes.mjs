/** Helpers for mapping GTFS route IDs to passenger-facing public line names. */

export function parseGtfsCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"' && field.length === 0) {
      quoted = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field.replace(/\r$/, ''));
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }

  if (field.length || row.length) {
    row.push(field.replace(/\r$/, ''));
    rows.push(row);
  }
  return rows;
}

export function normalizeGtfsRouteId(value) {
  return String(value || '').trim().replace(/^sofia:/i, '');
}

export function buildRouteLookup(csvText) {
  const rows = parseGtfsCsv(String(csvText).replace(/^\uFEFF/, ''));
  if (rows.length < 2) throw new Error('The static GTFS routes.txt file is empty');

  const headers = rows[0].map(value => value.trim());
  const column = name => headers.indexOf(name);
  const idIndex = column('route_id');
  const shortIndex = column('route_short_name');
  const longIndex = column('route_long_name');
  const typeIndex = column('route_type');
  if (idIndex < 0 || shortIndex < 0) {
    throw new Error('routes.txt is missing route_id or route_short_name');
  }

  const byId = new Map();
  let count = 0;
  for (const values of rows.slice(1)) {
    const routeId = normalizeGtfsRouteId(values[idIndex]);
    if (!routeId) continue;
    const route = {
      routeNumber: String(values[shortIndex] || '').trim() || null,
      routeName: longIndex >= 0 ? String(values[longIndex] || '').trim() : '',
      routeType: typeIndex >= 0 ? parseRouteType(values[typeIndex]) : null,
    };
    byId.set(routeId, route);
    byId.set(routeId.toUpperCase(), route);
    count += 1;
  }
  if (!count) throw new Error('No route records could be read from routes.txt');
  return { byId, count };
}

function parseRouteType(value) {
  if (value == null || String(value).trim() === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function lookupGtfsRoute(routeLookup, routeId) {
  if (!routeLookup?.byId) return null;
  const normalized = normalizeGtfsRouteId(routeId);
  return routeLookup.byId.get(normalized) || routeLookup.byId.get(normalized.toUpperCase()) || null;
}
