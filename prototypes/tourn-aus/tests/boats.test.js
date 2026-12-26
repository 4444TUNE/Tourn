// PROTOTYPE - NOT FOR PRODUCTION
// Unit tests for boats.js (how a boat floats, runs, turns, anchors and grounds; how a trailer follows) and hulls.js's
// waterline: run with `node tests/boats.test.js` from the game's folder. No framework, no browser. The sea is sea.js's,
// the boats and engines are the game's own catalogue (data.js) and tuning (config.js).
'use strict';
global.window = {};
require('../config.js'); require('../data.js');
const B = require('../boats.js'), Sea = require('../sea.js'), CAT = window.CATALOGUE, D = CAT.boats, E = CAT.boatEngines, KN = B.KN;
require('../hulls.js'); const H = window.Hulls;
const T = new Proxy({}, { get: (_, k) => { if (!window.CONFIG[k]) throw new Error('no knob ' + String(k)); return window.CONFIG[k].value; } });
let fails = 0, runs = 0;
function ok(name, cond, info) { runs++; if (!cond) { fails++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); } }
const DT = 1 / 60, FLAT = (x, z, o) => { o.h = o.sx = o.sz = o.v = 0; return o; };
const env = (o = {}) => Object.assign({ wave: FLAT, bed: () => -20, reef: () => 0, wind: { x: 0, z: 0 }, cur: { x: 0, z: 0 }, T }, o);
const make = (id, o = {}) => B.create(D[id], E, Object.assign({ crew: 85 }, o));
/** Runs a boat for some seconds; each(b, t) may look at it. */
function run(b, input, e, sec, each) { for (let i = 0; i < sec * 60; i++) { B.step(b, typeof input === 'function' ? input(b, i * DT) : input, e, DT); if (each) each(b, i * DT); } return b; }
const finite = b => ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 'u', 'v', 'w', 'r', 'p', 'q', 'rpm', 'fuel'].every(k => Number.isFinite(b[k]));
const ahead = { up: 1 };

for (const id of Object.keys(D)) { const d = D[id], n = d.name;
  { const b = run(make(id), {}, env(), 20); ok(n + ' floats level and still', Math.abs(b.y + B.draft(b)) < 0.02 && Math.abs(b.pitch) < 0.06 && Math.abs(b.roll) < 0.02 && b.sog < 0.05, [b.y, B.draft(b), b.pitch, b.roll]);
    ok(n + ' has freeboard to spare', -b.y < d.depth * 0.62 && -b.y > 0.08, -b.y); const m = make(id, { load: 200 }); ok(n + ' sits lower with more aboard', B.draft(m) > B.draft(b) + 0.01); }
  { let t30 = 0; const b = run(make(id), ahead, env(), 60, (q, t) => { if (!t30 && q.kn > d.topKn * 0.8) t30 = t; }); ok(n + ' reaches the speed on its card', Math.abs(b.kn - d.topKn) < d.topKn * 0.08, [b.kn, d.topKn]); ok(n + ' gets there in a sensible time', t30 > 2.5 && t30 < 20, t30); ok(n + ' is on the plane, bow a little up', b.plane > 0.95 && b.pitch > 0 && b.pitch < 0.16, [b.plane, b.pitch]);
    const x0 = b.x, yaw0 = b.yaw; let r = 0; run(b, { up: 1, steer: 1 }, env(), 5); r = b.sog / KN / Math.abs(b.r); ok(n + ' turns left on left wheel, in a few lengths, leaning in', B.wrap(b.yaw - yaw0) !== 0 && b.r > 0.1 && r > d.len * 1.5 && r < d.len * 14 && b.roll < -0.03, [b.r, r / d.len, b.roll]);
    let z = b.odo; const c = run(make(id), ahead, env(), 40), o = c.odo; let s = 0; run(c, {}, env(), 30, q => { if (q.kn > 2) s = q.odo - o; }); ok(n + ' has no brakes but does stop', s > d.len * 2 && s < 160, s); }
  { const b = run(make(id), { dn: 1 }, env(), 12); ok(n + ' backs slowly', b.kn < -2 && b.kn > -9, b.kn); }
  { const f0 = make(id).fuel, b = run(make(id), ahead, env(), 60), e = E[d.engine]; ok(n + ' burns its engine\'s fuel flat out', Math.abs((f0 - b.fuel) * 60 / T.boatFuelScale - (e.lph + e.idleLph)) < (e.lph + e.idleLph) * 0.12, (f0 - b.fuel) * 60 / T.boatFuelScale); }
  for (const wind of [3.5, 14]) { Sea.setWind(wind); const e = env({ wave: (x, z, o) => Sea.at(x, z, e.t, 20, o), t: 0, wind: { x: wind * 0.7, z: wind * 0.7 } }); let top = 0, low = 9, bad = 0; const b = run(make(id, { yaw: 2.1 }), ahead, e, 60, (q, t) => { e.t = t; top = Math.max(top, Math.abs(q.roll)); if (!finite(q)) bad++; }); ok(n + ' rides a ' + (wind > 9 ? 'storm' : 'normal') + ' sea and stays the right way up', !bad && top < 0.6 && b.hull > 0, [bad, top]); }
  for (const eng of d.engines) ok(n + ' takes the ' + E[eng].name, B.derive(d, E, { engine: eng }).u1 > 0);
  { const W = H.lines(d).waterline(B.draft(make(id)), 0), G = H.lines(d); ok(n + '\'s waterline is inside the hull', W.w > 0.3 && W.w < d.beam / 2 && W.f > 0.15 * d.len && W.f < 0.5 * d.len && W.n >= 0.8, W);
    const w = (z) => (z < -0.05 * d.len ? W.w : W.w * (1 - Math.pow(Math.min(1, (z + 0.05 * d.len) / (W.f + 0.05 * d.len)), W.n))); let out = -9; for (let t = 0.5; t < 1; t += 0.02) { const z = G.z(t); if (z < W.f) out = Math.max(out, w(z) - G.half(t)); } ok(n + ': the hole in the sea never reaches past the gunwale', out < 0, out);
    const up = G.waterline(B.draft(make(id)) * 0.6, 0.12); ok(n + ': bow up, it pulls back from the bow', up.f < W.f, [up.f, W.f]); } }

{ const slow = run(make('con', { engine: 'mako115' }), ahead, env(), 60).kn, fast = run(make('con', { engine: 'mako200' }), ahead, env(), 60).kn, mid = run(make('con'), ahead, env(), 60).kn; ok('a bigger engine is faster, a smaller one slower', slow < mid - 1 && fast > mid + 1, [slow, mid, fast]); }
{ const a = run(make('tin'), ahead, env(), 60).kn, b = run(make('tin', { load: 420 }), ahead, env(), 60).kn; ok('an overloaded tinny is a slow one', b < a - 2, [a, b]); }
{ const b = make('con', { fuel: 0.02 }); run(b, ahead, env(), 60); ok('it stops when the fuel does', b.fuel === 0 && !b.running && b.sog < 3, [b.fuel, b.kn]); }
{ const b = make('con', { motor: 20 }); run(b, ahead, env(), 60); ok('a hurt engine only limps', b.kn < 15 && b.kn > 3, b.kn); }

// ---- wind, current, anchor ---------------------------------------------------------------------------------------------
{ const b = run(make('cab'), {}, env({ wind: { x: 9, z: 0 } }), 60); ok('she drifts down the wind', b.x > 3 && Math.abs(b.z) < b.x, [b.x, b.z]); const c = run(make('cab'), {}, env({ cur: { x: 0, z: 0.4 } }), 60); ok('and with the current', c.z > 15 && c.z < 30, c.z); }
{ const e = env({ wind: { x: 8, z: 3 }, cur: { x: 0.2, z: 0.1 } }), b = make('cab'); b.anchor = { x: 0, z: 3.6, rode: B.rode(20, T) }; let far = 0; run(b, {}, e, 200, q => { far = Math.max(far, Math.hypot(q.x - b.anchor.x, q.z - b.anchor.z)); }); const bow = B.point(b, 0, 0, b.d.L * 0.48), to = Math.atan2(b.anchor.x - bow.x, b.anchor.z - bow.z);
  ok('an anchor holds her within its rode', far < b.anchor.rode + b.d.L + 1.5, [far, b.anchor.rode]); ok('bow to the anchor', Math.abs(B.wrap(b.yaw - to)) < 0.5, [b.yaw, to]); run(b, ahead, e, 5); ok('and the engine does nothing until it is up', b.thr === 0); }
ok('deeper water, more rode', B.rode(30, T) > B.rode(5, T) && B.rode(0, T) >= 3);

// ---- the bottom ------------------------------------------------------------------------------------------------------------
{ const beach = env({ bed: (x, z) => -3 + Math.max(0, z) * 0.09 }), at = (kn, e = beach) => { const b = make('con', { z: -30 }); b.u = kn / KN; run(b, q => ({ up: q.kn < kn && !q.aground ? 0.4 : 0 }), e, 40); return b; };
  const slow = at(4), fast = at(28), reef = at(12, env({ bed: (x, z) => (z > 0 ? -0.2 : -8), reef: () => 1 })), sand = at(12, env({ bed: (x, z) => (z > 0 ? -0.2 : -8) }));
  ok('nosed up onto the sand slowly she takes no real harm', slow.aground && slow.sog < 0.2 && slow.hull > 94, [slow.aground, slow.sog, slow.hull]); ok('driven up it she does', fast.hull < slow.hull - 5, fast.hull); ok('and she stops there: she does not slide up the dunes', fast.z < 60 && fast.sog < 0.2, [fast.z, fast.sog]);
  ok('reef is worse than sand', reef.hull < sand.hull - 5, [reef.hull, sand.hull]); }
{ const b = make('tin'); B.harm(b, 30); ok('a hard hit hurts the leg too', b.hull === 70 && b.motor < 100); B.harm(b, 4); ok('a scrape does not', b.hull === 66 && Math.abs(b.motor - (100 - 22 * 0.8)) < 1e-9); B.harm(b, 500); ok('and it cannot be hurt past dead', b.hull === 0 && b.motor === 0 && !b.running); }
{ const b = make('con', { x: 0, z: -6 }); b.u = 3; let hit = 0; for (let i = 0; i < 180; i++) { B.step(b, {}, env(), DT); hit = Math.max(hit, B.collide(b, [{ x: 0, z: 0, hw: 10, hd: 1 }])); } ok('the jetty stops her, and says how hard', hit > 1 && hit < 3.2 && b.z < -1 - b.d.L * 0.3 && b.sog < 1.5, [hit, b.z, b.sog]); ok('open water does not', B.collide(b, []) === 0); }

// ---- the trailer --------------------------------------------------------------------------------------------------------------
{ const t = B.trailer(4.5, 800, { x: 0, z: -4.5 }); for (let i = 1; i <= 400; i++) B.follow(t, 0, i * 0.1, 0); ok('pulled straight it follows straight', Math.abs(t.x) < 1e-6 && Math.abs(t.art) < 1e-6 && Math.abs(t.z - (40 - 4.5)) < 1e-6);
  let yaw = 0, x = 0, z = 40, most = 0; for (let i = 0; i < 600; i++) { yaw += 0.01; x += Math.sin(yaw) * 0.1; z += Math.cos(yaw) * 0.1; B.follow(t, x, z, yaw); most = Math.max(most, Math.abs(t.art)); } ok('round a bend it cuts the corner and does not fold', most > 0.2 && most < 0.9 && !t.jack, most); }
/** Backs a car (bicycle model) with a trailer on. steer(t, i) -> -1..1. */
function back(art0, n, steer) { const wb = 2.9, ov = 1.1, max = 0.6; let x = 0, z = 0, yaw = 0; const t = B.trailer(4.5, 800, { yaw: art0 }); let worst = 0, jack = 0; const ball = () => [x - Math.sin(yaw) * ov, z - Math.cos(yaw) * ov]; { const [bx, bz] = ball(); t.x = bx - Math.sin(art0) * 4.5; t.z = bz - Math.cos(art0) * 4.5; }
  for (let i = 0; i < n; i++) { const s = steer(t, i) * max, v = -0.04; yaw += v * Math.tan(s) / wb; x += Math.sin(yaw) * v; z += Math.cos(yaw) * v; const [bx, bz] = ball(); B.follow(t, bx, bz, yaw); worst = Math.max(worst, Math.abs(t.art)); if (t.jack) jack++; } return { t, worst, jack, yaw }; }
{ const none = back(0.05, 600, () => 0), help = back(0.05, 600, t => B.backSteer(t, 0, 2.9, 0.6)); ok('backing with the wheel straight folds it up, as a real one does', none.worst > 0.6, none.worst); ok('the help holds it straight', help.worst < 0.08 && Math.abs(help.t.art) < 0.02 && !help.jack, [help.worst, help.t.art]);
  const l = back(0, 200, t => B.backSteer(t, 1, 2.9, 0.6)), r = back(0, 200, t => B.backSteer(t, -1, 2.9, 0.6)); ok('and steers it either way without folding', l.t.art < -0.3 && r.t.art > 0.3 && !l.jack && !r.jack && Math.abs(l.t.art + r.t.art) < 1e-6, [l.t.art, r.t.art]); }
{ const p = (kg, a, s, v, soft, w) => B.towPull(kg, a, s, v, soft, w, T); ok('it drags, more on sand and uphill, and pushes going down', p(1000, 0, 0, 5, 0, 0) < 0 && p(1000, 0, 0, 5, 1, 0) < p(1000, 0, 0, 5, 0, 0) && p(1000, 0, 0.1, 5, 0, 0) < -900 && p(1000, 0, -0.1, 5, 0, 0) > 500); ok('it is the same weight twice as much', Math.abs(p(2000, 0.5, 0.05, 3, 0.3, 0) / p(1000, 0.5, 0.05, 3, 0.3, 0) - 2) < 1e-9); ok('parked on the flat it pulls nothing', p(1000, 0, 0, 0, 0, 0) === 0 || Math.abs(p(1000, 0, 0, 0, 0, 0)) < 1e-9); }

// ---- what a trailer catches on ----
{ const post = { x: 10, z: 4, r: 0.3 }, g = B.gapTo(post, 12, 4); ok('a post: off its skin, and straight out', Math.abs(g.d - 1.7) < 1e-9 && Math.abs(g.x - 1) < 1e-9 && Math.abs(g.z) < 1e-9, g);
  // a fence 50 m long: beside the middle of it you are a metre off it, not deep inside the circle round it
  const f = { x: 0, z: 0, r: 25, yaw: 0, box: [25, 1, 0.1] }, a = B.gapTo(f, 3, 1.1), b = B.gapTo(f, -8, -5.1), e = B.gapTo(f, 28, 4.1); ok('a long fence is as thin as it looks', Math.abs(a.d - 1) < 1e-9 && a.z === 1 && Math.abs(b.d - 5) < 1e-9 && b.z === -1, [a, b]); ok('and past the end of it is off the corner', Math.abs(e.d - 5) < 1e-9 && Math.abs(e.x - 0.6) < 1e-9 && Math.abs(e.z - 0.8) < 1e-9, e);
  const t = 0.7, w = { x: 5, z: -2, r: 6, yaw: t, box: [6, 1, 0.5] }, P = (p, q) => [5 + p * Math.cos(t) + q * Math.sin(t), -2 - p * Math.sin(t) + q * Math.cos(t)], h = B.gapTo(w, ...P(2, 2.5)); ok('turned any way', Math.abs(h.d - 2) < 1e-9 && Math.abs(h.x - Math.sin(t)) < 1e-9 && Math.abs(h.z - Math.cos(t)) < 1e-9, h);
  const n = B.gapTo(w, ...P(1, 0.2)); ok('inside it, out is the nearest face', n.d < 0 && Math.abs(n.d + 0.3) < 1e-9 && Math.abs(n.x - Math.sin(t)) < 1e-9, n); }

// ---- the yard's sums ------------------------------------------------------------------------------------------------------------
{ const o = CAT.boatOpts, b = { engine: 'mako150', opts: {}, hull: 100, motor: 100, hours: 0 }, v = (q) => B.value(D.con, E, o, Object.assign({}, b, q), T);
  ok('a boat sells for less than it cost, and less again worn or broken', v() < D.con.price && v({ hours: 300 }) < v() && v({ hull: 40 }) < v() && v({ opts: { sounder: true } }) > v(), [v(), v({ hours: 300 }), v({ hull: 40 })]);
  for (const id of Object.keys(D)) for (const en of D[id].engines) { const up = E[en].price - E[D[id].engine].price, w = { engine: en, opts: {}, hull: 100, motor: 100, hours: 0 }; ok('no money in flipping a ' + D[id].name + ' with a ' + E[en].name, B.value(D[id], E, o, w, T) < D[id].price + Math.max(0, up)); }
  ok('nothing to fix costs nothing, and more costs more', B.repairCost(D.con, E.mako150, { hull: 100, motor: 100 }, T) === 0 && B.repairCost(D.con, E.mako150, { hull: 50, motor: 100 }, T) > B.repairCost(D.con, E.mako150, { hull: 90, motor: 100 }, T)); }
{ const a = B.rescue(3, 5000, T), b = B.rescue(20, 5000, T), c = B.rescue(20, 12.7, T); ok('rescue costs more from further out, and never more than you have', b.bill > a.bill && a.pay === a.bill && c.pay === 12 && B.rescue(5, -3, T).pay === 0, [a, b, c]); }
{ const q = [{ id: 'A', x: 0, z: 0 }, { id: 'B', x: 10, z: 0 }]; ok('the nearest free berth in reach', B.berthNear(3, 0, q, [], 9).id === 'A' && B.berthNear(3, 0, q, ['A'], 9).id === 'B' && B.berthNear(3, 0, q, ['A', 'B'], 9) === null && B.berthNear(40, 0, q, [], 9) === null); }
{ const m = [{ x: 0, z: 0, r: 40, kind: 'fad' }, { x: 200, z: 0, r: 30, kind: 'buoy' }]; ok('what water it is: the FAD first, then reef, deep and flats', B.habitat(10, 10, 36, 1, m) === 'fad' && B.habitat(200, 0, 9, 0, m) === 'flats' && B.habitat(90, 0, 9, 0.6, m) === 'reef' && B.habitat(90, 0, 40, 0, m) === 'deep'); }

console.log(fails ? fails + ' of ' + runs + ' FAILED' : 'all ' + runs + ' passed'); process.exit(fails ? 1 : 0);
