// PROTOTYPE - NOT FOR PRODUCTION
// Unit tests for roads.js (the highways and tracks as roads on the continent): run with `node tests/roads.test.js`
// from the game's folder. No framework, no browser, no files: the routes here are fixtures in a flat test frame.
'use strict';
const R = require('../roads.js');
let fails = 0, runs = 0;
function ok(name, cond, info) { runs++; if (!cond) { fails++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); } }
function near(name, got, want, tol) { ok(name + ' (' + want + ' +- ' + tol + ')', Math.abs(got - want) <= tol, got); }

// ---- fixtures: "lat, lon" here are just y, x in km, so the test frame is easy to read ----------------------
const toGame = (lat, lon) => ({ x: lon * 1000, z: -lat * 1000 });
const ROUTES = [
  // a sealed highway east along z = 0 from x = 0 to 10 km, then north-east to (13, -3) km
  { id: 'hwy', name: 'Test Highway', kind: 'highway', sealed: true, pts: [[0, 0], [0, 10], [3, 13]] },
  // a gravel road south from (20, 0) km to (20, 5) km
  { id: 'grav', name: 'Test Gravel', kind: 'gravel_road', sealed: false, pts: [[0, 20], [-5, 20]] },
  // a 4WD track, and a 300 km straight one that crosses many index cells
  { id: 'trk', name: 'Test Track', kind: '4wd_track', sealed: false, pts: [[-10, 0], [-10, 4]] },
  { id: 'long', name: 'Long Straight', kind: 'highway', sealed: true, pts: [[-50, -100], [-50, 200]] },
];

// ---- classes ----------------------------------------------------------------------------------------------
ok('a sealed highway is bitumen', R.classOf(ROUTES[0]) === 'bitumen');
ok('an unsealed highway is gravel', R.classOf({ kind: 'highway', sealed: false }) === 'gravel');
ok('a gravel road is gravel', R.classOf(ROUTES[1]) === 'gravel');
ok('a 4WD track is a track that keeps its dunes', R.classOf(ROUTES[2]) === 'track' && R.CLASSES.track.keepDunes && !R.CLASSES.bitumen.keepDunes);
ok('a track is narrower than a highway', R.CLASSES.track.w < R.CLASSES.gravel.w && R.CLASSES.gravel.w < R.CLASSES.bitumen.w);

// ---- laying out -------------------------------------------------------------------------------------------
const n = R.init(ROUTES, toGame);
ok('every segment is laid', n === 5, n);
ok('four routes', R.routes.length === 4);
near('the highway is 10 km plus the diagonal long', R.routes[0].len, 10000 + Math.hypot(3000, 3000), 0.01);
ok('waypoints that the skip test drops are left out', R.init(ROUTES, toGame, { skip: (x) => x > 15000 && x < 25000 }) === 4);
R.init(ROUTES, toGame);
ok('widths can be tuned per class', (R.init(ROUTES, toGame, { widths: { bitumen: { w: 12 } } }), R.routes[0].C.w === 12 && R.routes[1].C.w === R.CLASSES.gravel.w));
R.init(ROUTES, toGame);
ok('tuning one layout does not change the classes', R.CLASSES.bitumen.w === 8.4);

// ---- the nearest road -------------------------------------------------------------------------------------
{
  const a = R.nearest(5000, 3, 60);
  ok('a point beside the highway finds it', a && a.route.id === 'hwy');
  near('3 m off the centre line', a.d, 3, 1e-6);
  near('5 km along', a.along, 5000, 1e-6);
  near('the closest point is on the line', a.z, 0, 1e-6);
  ok('south of an eastbound road is its right-hand side', a.side === 1, a.side);
  ok('north of it is the left', R.nearest(5000, -3, 60).side === -1);
  ok('past the end of the road it measures to the end', Math.abs(R.nearest(-30, 0, 60).d - 30) < 1e-6);
  ok('beyond maxD there is no road', R.nearest(5000, 100, 60) === null);
  ok('far from every road there is no road', R.nearest(400000, 400000, 60) === null);
  ok('a wider search finds a road further out', R.nearest(5000, 100, 500) !== null);
  const g = R.nearest(20004, 2500, 60);
  ok('the gravel road is found', g && g.route.id === 'grav' && Math.abs(g.d - 4) < 1e-6);
  ok('in the middle of a 300 km straight the road is found', (() => { const m = R.nearest(50000, 50010, 60); return m && m.route.id === 'long' && Math.abs(m.d - 10) < 1e-6; })());
  ok('the nearer of two roads wins', R.nearest(10010, 2, 60).route.id === 'hwy');
  const b = R.nearest(5000, 3, 60), keep = b.d; R.nearest(20004, 2500, 60);
  ok('the answer is shared (callers copy what they keep)', b.d !== keep);
}

// ---- the road's cross-section ------------------------------------------------------------------------------
{
  const C = R.CLASSES.bitumen;
  ok('the carriageway is all road', R.blend(0, C) === 1 && R.blend(C.w / 2, C) === 1);
  ok('past the shoulder it is all ground', R.blend(C.w / 2 + C.shoulder, C) === 0 && R.blend(100, C) === 0);
  near('half way across the shoulder it is half', R.blend(C.w / 2 + C.shoulder / 2, C), 0.5, 1e-9);
  let mono = true, last = 1; for (let d = 0; d < 20; d += 0.25) { const v = R.blend(d, C); if (v > last + 1e-12) mono = false; last = v; }
  ok('it only eases down across the shoulder', mono);
  ok('on the road only within the carriageway', R.onRoad(4, C) && !R.onRoad(4.3, C));
}

// ---- points along a route ----------------------------------------------------------------------------------
{
  const r = R.routes[0];
  const p = R.pointAt(r, 2500);
  ok('2.5 km along is at (2500, 0) heading east', Math.abs(p.x - 2500) < 1e-6 && Math.abs(p.z) < 1e-6 && Math.abs(p.ux - 1) < 1e-9);
  const e = R.pointAt(r, r.len + 500);
  ok('past the end it stays at the end', Math.abs(e.x - 13000) < 1e-6 && Math.abs(e.z + 3000) < 1e-6);
  ok('before the start it stays at the start', Math.abs(R.pointAt(r, -50).x) < 1e-6);
  const c0 = R.pointAt(r, 10000), c1 = R.pointAt(r, 10000, 40);
  ok('at the corner without easing it takes the next leg', Math.abs(c0.ux - Math.SQRT1_2) < 1e-6);
  ok('eased, the corner heads half way between the legs', Math.abs(Math.atan2(-c1.uz, c1.ux) - Math.PI / 8) < 0.02, Math.atan2(-c1.uz, c1.ux));
  near('eased directions stay unit length', Math.hypot(c1.ux, c1.uz), 1, 1e-9);
}

// ---- stretches near a point ---------------------------------------------------------------------------------
{
  const s = R.stretches(5000, 0, 1000);
  ok('one stretch of the highway near its middle', s.length === 1 && s[0].route.id === 'hwy', s.map(x => x.route.id));
  near('from 4 km along', s[0].a0, 4000, 1e-6); near('to 6 km along', s[0].a1, 6000, 1e-6);
  const c = R.stretches(10000, 0, 500);
  ok('at the corner the two legs merge into one stretch', c.length === 1 && Math.abs(c[0].a0 - 9500) < 1e-6 && Math.abs(c[0].a1 - 10500) < 1e-6, c.map(x => [x.a0, x.a1]));
  ok('nothing far from every road', R.stretches(400000, 400000, 2000).length === 0);
  const both = R.stretches(15000, 1500, 6000).map(x => x.route.id).sort();
  ok('a wide circle finds both roads', both.join() === 'grav,hwy', both);
}

// ---- a roadside stop -----------------------------------------------------------------------------------------
{
  const st = R.roadside(5000, 300, 1500, 25);
  ok('a place 300 m south of the highway gets a stop beside it', st && st.route.id === 'hwy');
  near('set back 25 m from the centre line', st.z, 25, 1e-6);
  near('level with the place along the road', st.x, 5000, 1e-6);
  ok('facing the road (north, -z)', Math.abs(Math.sin(st.yaw)) < 1e-9 && Math.cos(st.yaw) < 0, st.yaw);
  const nst = R.roadside(5000, -300, 1500, 25);
  ok('a place north of it gets a stop on the north side, facing south', nst.z < 0 && Math.cos(nst.yaw) > 0);
  ok('no road near a place, no stop', R.roadside(400000, 400000, 1500, 25) === null);
}

// ---- a network of its own (a town's streets): fine cells, short reach, kept apart from the highways ----------
{
  const before = R.segments, S = R.create(200, 40), xz = (x, z) => ({ x, z });
  ok('a street is its own class, sealed and narrower than a highway', R.classOf({ kind: 'street' }) === 'street' && R.CLASSES.street.surf === 'bitumen' && R.CLASSES.street.w < R.CLASSES.bitumen.w);
  const k = S.init([{ id: 'main', kind: 'street', pts: [[0, 0], [600, 0]] }], xz);
  ok('the street network lays out its one segment', k === 1 && S.segments === 1, k);
  ok('the highways are untouched by it', R.segments === before, R.segments);
  const a = S.nearest(450, 12, 40);
  ok('a point 12 m off the street finds it in the fine grid', a && a.route.id === 'main' && Math.abs(a.d - 12) < 1e-9, a && a.d);
  ok('it answers only close in', S.nearest(450, 60, 100) === null);
  ok('the highways do not see the street', !(R.nearest(450, 12, 60) && R.nearest(450, 12, 60).route.id === 'main'));
  S.add([{ id: 'cross', kind: 'street', pts: [[300, -300], [300, 300]] }], xz);
  ok('streets added later join the network', S.segments === 2 && S.nearest(305, 200, 40).route.id === 'cross');
  ok('and are indexed all along (every 100 m in 200 m cells)', [-290, -150, -60, 150, 290].every(z => { const q = S.nearest(310, z, 40); return q && q.route.id === 'cross'; }));
}

console.log(fails ? 'FAILED ' + (runs - fails) + '/' + runs + ' roads checks' : 'ok ' + runs + '/' + runs + ' roads checks');
process.exit(fails ? 1 : 0);
