// PROTOTYPE - NOT FOR PRODUCTION
// Unit tests for places.js (towns, states, clocks, trips, landing spots): run with `node tests/places.test.js` from
// the game's folder. No framework, no browser, no files: the places here are a small fixture list.
'use strict';
const P = require('../places.js');
let fails = 0, runs = 0;
function ok(name, cond, info) { runs++; if (!cond) { fails++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); } }
function near(name, got, want, tol) { ok(name + ' (' + want + ' +- ' + tol + ')', Math.abs(got - want) <= tol, got); }

// ---- fixtures ----------------------------------------------------------------------------------------
const FIX = { places: [
  { id: 'perth', name: 'Perth', state: 'WA', kind: 'capital', lat: -31.9522, lon: 115.8614 },
  { id: 'sydney', name: 'Sydney', state: 'NSW', kind: 'capital', lat: -33.8688, lon: 151.2093 },
  { id: 'coober_pedy', name: 'Coober Pedy', state: 'SA', kind: 'town', lat: -29.0135, lon: 134.7544 },
  { id: 'marree', name: 'Marree', state: 'SA', kind: 'town', lat: -29.6487, lon: 138.0629 },
  { id: 'exmouth', name: 'Exmouth', state: 'WA', kind: 'town', lat: -21.9323, lon: 114.1281 },
], routes: [{ id: 'r', name: 'R', kind: 'highway', sealed: true, pts: [[-31.95, 115.86], [-33.87, 151.21]] }] };
// known points well inside each state or territory, and a few close to a border
const CONTROL = [
  ['Perth', -31.95, 115.86, 'WA'], ['Broome', -17.96, 122.24, 'WA'], ['Eucla', -31.68, 128.88, 'WA'], ['Border Village', -31.64, 129.0, 'SA'],
  ['Darwin', -12.46, 130.84, 'NT'], ['Alice Springs', -23.70, 133.88, 'NT'], ['Kulgera', -25.84, 133.30, 'NT'], ['Marla', -27.30, 133.62, 'SA'],
  ['Adelaide', -34.93, 138.60, 'SA'], ['Coober Pedy', -29.01, 134.75, 'SA'], ['Camooweal', -19.92, 138.12, 'QLD'], ['Birdsville', -25.90, 139.35, 'QLD'],
  ['Brisbane', -27.47, 153.03, 'QLD'], ['Gold Coast', -28.00, 153.43, 'QLD'], ['Goondiwindi', -28.55, 150.31, 'QLD'], ['Byron Bay', -28.64, 153.61, 'NSW'],
  ['Moree', -29.47, 149.85, 'NSW'], ['Broken Hill', -31.95, 141.47, 'NSW'], ['Sydney', -33.87, 151.21, 'NSW'], ['Canberra', -35.28, 149.13, 'ACT'],
  ['Albury', -36.07, 146.92, 'NSW'], ['Wodonga', -36.12, 146.89, 'VIC'], ['Mildura', -34.21, 142.13, 'VIC'], ['Wentworth', -34.11, 141.92, 'NSW'],
  ['Echuca', -36.14, 144.75, 'VIC'], ['Melbourne', -37.81, 144.96, 'VIC'], ['Mallacoota', -37.56, 149.76, 'VIC'], ['Eden', -37.07, 149.90, 'NSW'],
  ['Wilsons Promontory', -39.03, 146.32, 'VIC'], ['Hobart', -42.88, 147.33, 'TAS'], ['Launceston', -41.43, 147.14, 'TAS'], ['Mount Gambier', -37.83, 140.78, 'SA'],
];

// ---- distances and bearings ------------------------------------------------------------------------------
{
  P.init(FIX);
  near('Perth to Sydney is about 3290 km as the crow flies', P.distKm(-31.9522, 115.8614, -33.8688, 151.2093), 3290, 15);
  near('a degree of latitude is about 111.2 km', P.distKm(-30, 135, -31, 135), 111.2, 0.3);
  ok('a point is 0 km from itself', P.distKm(-25, 133, -25, 133) === 0);
  near('due south has bearing 180', P.bearing(-25, 133, -26, 133), 180, 1e-6);
  near('due east has bearing about 90', P.bearing(-25, 133, -25, 133.01), 90, 0.01);
  ok('compass words', P.compass(0) === 'north' && P.compass(135) === 'south-east' && P.compass(350) === 'north' && P.compass(-90) === 'west');
}

// ---- states and clocks ----------------------------------------------------------------------------------------
{
  for (const [name, lat, lon, want] of CONTROL) ok(name + ' is in ' + want, P.stateAt(lat, lon) === want, P.stateAt(lat, lon));
  ok('every state has a full name', ['WA', 'NT', 'SA', 'QLD', 'NSW', 'ACT', 'VIC', 'TAS'].every(s => P.STATES[s] && P.STATES[s].length > 5));
  const DEC = 349, JUN = 170;
  ok('WA is UTC+8 all year (AWST)', P.zoneOf('WA', DEC) === 8 && P.zoneOf('WA', JUN) === 8 && P.zoneName('WA', DEC) === 'AWST');
  ok('the NT is UTC+9.5 all year (ACST)', P.zoneOf('NT', DEC) === 9.5 && P.zoneOf('NT', JUN) === 9.5 && P.zoneName('NT', DEC) === 'ACST');
  ok('SA is ACDT in December and ACST in June', P.zoneOf('SA', DEC) === 10.5 && P.zoneOf('SA', JUN) === 9.5 && P.zoneName('SA', DEC) === 'ACDT');
  ok('Queensland is AEST all year', P.zoneOf('QLD', DEC) === 10 && P.zoneOf('QLD', JUN) === 10 && P.zoneName('QLD', DEC) === 'AEST');
  for (const s of ['NSW', 'ACT', 'VIC', 'TAS']) ok(s + ' is AEDT in December and AEST in June', P.zoneOf(s, DEC) === 11 && P.zoneOf(s, JUN) === 10 && P.zoneName(s, DEC) === 'AEDT');
  ok('daylight saving runs October to April', P.daylightSaving(300) && P.daylightSaving(20) && !P.daylightSaving(150) && !P.daylightSaving(250));
}

// ---- looking places up ------------------------------------------------------------------------------------------
{
  ok('init counts the places', P.init(FIX) === 5);
  ok('get finds a place by id', P.get('marree').name === 'Marree' && P.get('nowhere') === null);
  const n = P.nearest(-29.2, 135.0, 2);
  ok('nearest puts the closest first', n.length === 2 && n[0].p.id === 'coober_pedy' && n[1].p.id === 'marree' && n[0].km < n[1].km, n.map(e => e.p.id));
  ok('nearest can filter', P.nearest(-29.2, 135.0, 1, p => p.state === 'WA')[0].p.id === 'perth');
  const w = P.within(-29.3, 136.4, 200);
  ok('within keeps only places in range, nearest first', w.length === 2 && w[0].km <= w[1].km, w.map(e => [e.p.id, Math.round(e.km)]));
  ok('describe names a town you are in', P.describe(-29.02, 134.76) === 'Coober Pedy, SA', P.describe(-29.02, 134.76));
  const far = P.describe(-29.95, 137.75);
  ok('describe gives the distance and direction from the nearest town further out', /^\d+ km south-west of Marree, SA$/.test(far), far);
  ok('the places and routes are exposed', P.places.length === 5 && P.routes.length === 1);
  ok('kinds have a dot size and a label zoom', P.kindStyle('capital').label === 0 && P.kindStyle('town').r > 0 && P.kindStyle('unknown').r > 0);
}

// ---- trips -------------------------------------------------------------------------------------------------------
{
  const o = { roadFactor: 1.25, kmh: 80, dayHours: 10, lPer100: 15, fuelPrice: 2 };
  const t = P.trip(-29.0135, 134.7544, -29.6487, 138.0629, o), gc = P.distKm(-29.0135, 134.7544, -29.6487, 138.0629);
  near('trip km is the great circle times the road factor', t.km, gc * 1.25, 1e-9);
  near('trip hours are km over the average speed', t.driveH, t.km / 80, 1e-9);
  ok('a short trip needs no night', t.nights === 0 && Math.abs(t.totalH - t.driveH) < 1e-9, t);
  near('fuel is km times litres per 100 km', t.litres, t.km * 0.15, 1e-9);
  ok('the cost is the fuel at the price, rounded', t.cost === Math.round(t.litres * 2));
  const L = P.trip(-31.9522, 115.8614, -33.8688, 151.2093, o);   // about 51 h at the wheel
  ok('a long trip sleeps a night for every full day at the wheel', L.nights === Math.ceil(L.driveH / 10) - 1 && L.nights === 5, L);
  near('a long trip adds the nights to the hours', L.totalH, L.driveH + L.nights * 14, 1e-9);
  const ten = P.trip(0, 0, 0, 0, o); ok('a trip of nothing costs nothing', ten.km === 0 && ten.nights === 0 && ten.cost === 0);
  const a = P.arrive(1, 10, 3, 8, 10.5);
  ok('arrive moves the clock into the new zone', a.day === 1 && Math.abs(a.hour - 15.5) < 1e-9, a);
  const b = P.arrive(2, 20, 10, 9.5, 8);
  ok('arrive rolls past midnight into the next day', b.day === 3 && Math.abs(b.hour - 4.5) < 1e-9, b);
}

// ---- landing ---------------------------------------------------------------------------------------------------
{
  const dry = () => ({ h: 10, sea: false, slope: 0.05, water: -Infinity });
  ok('on dry ground you land where you asked', JSON.stringify(P.landing(dry, 500, 700)) === JSON.stringify({ x: 500, z: 700, r: 0 }));
  const coast = (x) => x < 1000 ? { h: -3, sea: true, slope: 0, water: 0 } : { h: 4, sea: false, slope: 0.05, water: -Infinity };
  const c = P.landing(coast, 0, 0);
  ok('at sea you land on the nearest dry ground', c && c.x >= 1000 && c.r >= 1000 && c.r <= 1250, c);
  const steep = (x, z) => ({ h: 50, sea: false, slope: Math.hypot(x, z) < 600 ? 0.6 : 0.1, water: -Infinity });
  const s = P.landing(steep, 0, 0); ok('you do not land on a cliff', s && s.r >= 600, s);
  const wet = (x, z) => ({ h: 5, sea: false, slope: 0.02, water: Math.hypot(x, z) < 300 ? 5.5 : -Infinity });
  const w = P.landing(wet, 0, 0); ok('you do not land in a river', w && w.r >= 300, w);
  ok('with no dry ground in range there is no landing', P.landing(() => ({ h: -5, sea: true, slope: 0, water: 0 }), 0, 0, 1000) === null);
}

console.log(fails ? 'FAILED ' + (runs - fails) + '/' + runs + ' places checks' : 'ok ' + runs + '/' + runs + ' places checks');
process.exit(fails ? 1 : 0);
