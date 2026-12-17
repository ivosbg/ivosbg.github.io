import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRouteLookup, lookupGtfsRoute, parseGtfsCsv } from './gtfs-routes.mjs';

test('CSV parser preserves commas and escaped quotes inside quoted route names', () => {
  const rows = parseGtfsCsv('route_id,route_short_name,route_long_name,route_type\nA3,111,"Mladost, \"\"Lyulin\"\"",3\n');
  assert.deepEqual(rows[1], ['A3', '111', 'Mladost, "Lyulin"', '3']);
});

test('public line number is read from route_short_name, not guessed from route_id', () => {
  const csv = [
    'route_id,agency_id,route_short_name,route_long_name,route_type',
    'A3,,111,"Bus line 111",3',
    'A64,,64,"Bus line 64",3',
    'A98,,98,"Bus line 98",3',
    'A88,,88,"Bus line 88",3',
    'TM5,,5,"Tram line 5",0',
    'TB9,,9,"Trolleybus line 9",11',
  ].join('\n');
  const routes = buildRouteLookup(csv);

  assert.equal(lookupGtfsRoute(routes, 'A3').routeNumber, '111');
  assert.equal(lookupGtfsRoute(routes, 'A64').routeNumber, '64');
  assert.equal(lookupGtfsRoute(routes, 'A98').routeNumber, '98');
  assert.equal(lookupGtfsRoute(routes, 'A88').routeNumber, '88');
  assert.equal(lookupGtfsRoute(routes, 'TM5').routeType, 0);
  assert.equal(lookupGtfsRoute(routes, 'TB9').routeType, 11);
  assert.equal(lookupGtfsRoute(routes, 'sofia:a3').routeNumber, '111');
  assert.equal(lookupGtfsRoute(routes, 'NOT_IN_GTFS'), null);
  assert.equal(routes.count, 6);
});
