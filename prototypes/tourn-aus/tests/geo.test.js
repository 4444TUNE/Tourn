// PROTOTYPE - NOT FOR PRODUCTION
// Unit tests for geo.js: run with `node tests/geo.test.js` from the game's folder. No framework, no browser.
// The control points are PROJ's own answers, not this file's maths: pyproj 3.8.0 (PROJ 9.8.1) with
// EPSG:7845 "GDA2020 / GA LCC" = +proj=lcc +lat_0=0 +lon_0=134 +lat_1=-18 +lat_2=-36 +x_0=0 +y_0=0
// +ellps=GRS80, giving easting E, northing N (m), meridional scale k and meridian convergence (degrees).
// Place coordinates are rounded and only label the points; PROJ's numbers are for exactly these inputs.
'use strict';
global.window = {};
require('../geo.js');
const G = window.Geo;
let fails = 0, runs = 0;
function ok(name, cond, info) { runs++; if (!cond) { fails++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); } }
function near(name, got, want, tol) { ok(name + ' (' + want + ' +- ' + tol + ')', Math.abs(got - want) <= tol, got); }

const PROJ = [   // name, lat, lon, E, N, k, convergence
  ['Vlamingh Head', -21.8075, 114.105, -2032031.9282, -2653034.8706, 0.991922402, 9.0704877],
  ['Exmouth', -21.93, 114.13, -2027381.534, -2665916.4608, 0.991732852, 9.0590897],
  ['Coral Bay', -23.142, 113.771, -2042382.3654, -2803030.276, 0.99009358, 9.2227643],
  ['Alice Springs', -23.698, 133.8807, -12039.2098, -2699249.2002, 0.989485236, 0.054391],
  ['Cape York', -10.687, 142.531, 958350.3454, -1285523.3124, 1.027627535, -3.8894361],
  ['Kosciuszko', -36.456, 148.263, 1277511.4317, -4173634.9268, 1.001327817, -6.5027578],
  ['South East Cape', -43.643, 146.824, 1066563.1186, -4965726.5262, 1.032574195, -5.8466918],
  ['Dirk Hartog', -25.8, 113.05, -2066203.1656, -3102057.6467, 0.988005475, 9.5514811],
  ['Cape Byron', -28.638, 153.638, 1889551.0721, -3388019.5842, 0.988088843, -8.9533168],
  ['Boigu', -9.23, 142.22, 934327.4854, -1117348.6636, 1.035114032, -3.7476456],
  ['Perth', -31.9505, 115.8605, -1694150.4331, -3725889.3659, 0.991293726, 8.2701237],
  ['Darwin', -12.4634, 130.8456, -349544.761, -1458479.0557, 1.019412103, 1.4381476],
  ['Hobart', -42.8821, 147.3272, 1117479.8634, -4883465.3373, 1.028278166, -6.0761098],
  ['134 E at 18 S', -18, 134, 0, -2072200.9833, 1, 0],
  ['134 E at 36 S', -36, 134, 0, -4050429.2045, 1, 0],
];

{ // forward and inverse against PROJ: 1 mm, and the scale and convergence it reports
  for (const [n, lat, lon, E, N, k, conv] of PROJ) {
    const p = G.lccForward(lat, lon);
    near(n + ' easting', p.E, E, 0.001); near(n + ' northing', p.N, N, 0.001);
    const b = G.lccInverse(E, N);
    near(n + ' inverse latitude', b.lat, lat, 1e-9); near(n + ' inverse longitude', b.lon, lon, 1e-9);
    const g = G.toGame(lat, lon);
    near(n + ' scale k', G.scale(g.x, g.z), k, 1e-8);
    near(n + ' convergence', G.gamma(g.x, g.z), conv, 1e-6);
  }
}
{ // k is exactly 1 on the standard parallels, and below 1 between them
  const a = G.toGame(-18, 120), b = G.toGame(-36, 150), c = G.toGame(-27, 134);
  near('k on 18 S', G.scale(a.x, a.z), 1, 1e-9); near('k on 36 S', G.scale(b.x, b.z), 1, 1e-9);
  ok('k below 1 at 27 S', G.scale(c.x, c.z) < 1, G.scale(c.x, c.z));
}
{ // the game frame: the plan's numbers for Exmouth, every corner of the country inside the root square
  const ex = G.toGame(-21.93, 114.13);
  near('Exmouth x (km)', ex.x / 1000, 172.6, 0.1); near('Exmouth z (km)', ex.z / 1000, 1760.2, 0.1);
  for (const [n, lat, lon] of PROJ) { const g = G.toGame(lat, lon); ok(n + ' inside the root square', g.x > 0 && g.x < G.ROOT && g.z > 0 && g.z < G.ROOT, g); }
  ok('x runs east', G.toGame(-25, 120).x < G.toGame(-25, 121).x);
  ok('z runs south', G.toGame(-25, 134).z < G.toGame(-26, 134).z);
}
{ // round trips: lat/lon to game and back within 1 mm (as 1e-8 degrees is about 1.1 mm) on a grid over Australia
  let worst = 0;
  for (let lat = -44; lat <= -9; lat += 5) for (let lon = 113; lon <= 154; lon += 6) {
    const g = G.toGame(lat, lon), b = G.toGeo(g.x, g.z), c = G.toGame(b.lat, b.lon);
    worst = Math.max(worst, Math.hypot(c.x - g.x, c.z - g.z));
  }
  ok('50-odd round trips within 1 mm', worst < 0.001, worst);
}
{ // north: the finite-difference true north agrees with the convergence, and bearings convert both ways
  for (const [n, lat, lon] of [PROJ[1], PROJ[4], PROJ[12], PROJ[3]]) {
    const g = G.toGame(lat, lon), t = G.trueNorth(g.x, g.z);
    near(n + ' true north is a unit vector', Math.hypot(t.x, t.z), 1, 1e-12);
    const brg = ((Math.atan2(t.x, -t.z) / Math.PI * 180) + 360) % 360;   // grid bearing of true north, clockwise from -z
    near(n + ' true north sits at grid bearing -gamma', ((brg + G.gamma(g.x, g.z) + 540) % 360) - 180, 0, 1e-3);
    near(n + ' gridBearing(0) is that bearing', G.gridBearing(0, g.x, g.z), brg, 1e-3);
  }
  const ex = G.toGame(-21.93, 114.13), t = G.trueNorth(ex.x, ex.z);
  ok('at Exmouth true north leans west of grid north', t.x < 0 && t.z < 0, t);
}
{ // tiles: sizes, keys, bounds and nesting
  near('L0 is the root', G.tileSize(0), G.ROOT, 0); near('L9 is 8192 m', G.tileSize(9), 8192, 0); near('L14 is 256 m', G.tileSize(14), 256, 0);
  const ex = G.toGame(-21.93, 114.13), t9 = G.tileOf(ex.x, ex.z, 9);
  ok('Exmouth L9 tile', t9.i === 21 && t9.j === 214, t9);
  const k = G.tileKey(t9.L, t9.i, t9.j), back = G.tileFromKey(k);
  ok('key round trip', back.L === 9 && back.i === 21 && back.j === 214, back);
  const kmax = G.tileKey(14, 16383, 16383);
  ok('largest key below 2^32 and exact', kmax < 4294967296 && Number.isSafeInteger(kmax), kmax);
  const kb = G.tileFromKey(kmax); ok('largest key round trip', kb.L === 14 && kb.i === 16383 && kb.j === 16383, kb);
  const b = G.tileBounds(9, 21, 214);
  ok('the point is inside its tile', ex.x >= b.x0 && ex.x < b.x1 && ex.z >= b.z0 && ex.z < b.z1, b);
  const par = G.tileParent(9, 21, 214), pb = G.tileBounds(par.L, par.i, par.j);
  ok('a parent holds its child', pb.x0 <= b.x0 && pb.z0 <= b.z0 && pb.x1 >= b.x1 && pb.z1 >= b.z1, pb);
  const kids = G.tileChildren(9, 21, 214);
  ok('four children', kids.length === 4);
  const area = kids.reduce((s, c) => { const cb = G.tileBounds(c.L, c.i, c.j); return s + (cb.x1 - cb.x0) * (cb.z1 - cb.z0); }, 0);
  near('children cover the parent exactly', area, 8192 * 8192, 0);
  ok('every child points back to its parent', kids.every(c => { const p = G.tileParent(c.L, c.i, c.j); return p.L === 9 && p.i === 21 && p.j === 214; }));
  ok('tile path', G.tilePath(9, 21, 214) === '9/21/214');
}
console.log((runs - fails) + '/' + runs + ' passed');
if (fails) process.exit(1);
