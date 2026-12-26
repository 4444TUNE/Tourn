// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-26
//
// Unit tests for bikes.js (how a dirt bike goes, stops, leans, jumps, lands and falls, what its parts change and what
// it is worth): run with `node tests/bikes.test.js` from the game's folder. No framework, no browser. The bikes and
// parts are the game's own catalogue (data.js), the feel is config.js.
'use strict';
global.window = {}; require('../config.js'); require('../data.js');
const B = require('../bikes.js'), Mx = require('../mx.js'), C = window.CATALOGUE, P = C.bikeParts, KINDS = Object.keys(C.bikes);
const T = new Proxy({}, { get: (_, k) => { if (!window.CONFIG[k]) throw new Error('no knob ' + String(k)); return window.CONFIG[k].value; } });
let fails = 0, runs = 0;
function ok(name, cond, info) { runs++; if (!cond) { fails++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); } }
const near = (name, a, b, tol) => ok(name, Math.abs(a - b) <= tol, [a, b]);
const DT = 1 / 60, DEG = 180 / Math.PI, surf = id => Object.assign({ id }, C.surfaces[id]);

/** A bike on a made-up piece of ground: h(x, z), a surface, water depth. */
function on(kind, o = {}) {
  const S = surf(o.surf || 'dirt'), h = o.h || (() => 0), env = { h, surf: () => S, water: o.water || (() => 0), T, assist: o.assist === undefined ? 1 : o.assist, wet: 0 }, b = B.create(C.bikes[kind], P, { build: o.build || {}, fuel: o.fuel }); B.place(b, 0, 0, o.yaw || 0, h); if (o.v) { b.vz = o.v; b.vf = o.v; b.v = o.v; }
  const all = []; return { b, env, all, go(sec, inp, each) { for (let i = 0; i < Math.round(sec / DT); i++) { B.step(b, typeof inp === 'function' ? inp(b, i) : inp, env, DT); for (const e of b.events) all.push(e); if (each) each(b, i); if (b.down && !o.on) break; } return this; } };
}
const I = (gas = 0, brake = 0, steer = 0, wt = 0) => ({ gas, brake, steer, wt });

// ---- going, stopping, standing ----------------------------------------------------------------------------------------------
const run = {}; for (const k of KINDS) { const q = on(k); let t60 = 0; q.go(16, I(1), (b, i) => { if (!t60 && b.kmh > 60) t60 = i * DT; }); const top = q.b.kmh, z = q.b.z, fell = q.b.down; q.go(9, I(0, 1)); run[k] = { t60, top, stop: q.b.z - z, v: q.b.v, fell, down: q.b.down, thirst: q.b.def.tank - q.b.fuel }; }
ok('flat out in a straight line nobody falls off', KINDS.every(k => !run[k].fell && !run[k].down), run);
ok('the bikes get quicker up the range', run.joey.top < run.trail.top && run.trail.top < run.mx125.top && run.mx125.top < run.mx450.top && run.joey.t60 > run.trail.t60 && run.trail.t60 > run.mx450.t60, Object.values(run).map(r => [r.top, r.t60]));
ok('the learner bike is gentle', run.joey.top < 75 && run.joey.t60 > 5, [run.joey.top, run.joey.t60]); ok('the big one is not', run.mx450.t60 < 4.2 && run.mx450.top > 110, [run.mx450.t60, run.mx450.top]);
ok('all of them stop, and stay stopped', KINDS.every(k => run[k].v < 0.05)); ok('they stop as fast as knobbies on dirt can', KINDS.every(k => { const v = run[k].top / 3.6, a = v * v / 2 / run[k].stop; return a > 3.5 && a < 9; }), KINDS.map(k => [k, run[k].stop]));
ok('riding uses fuel', KINDS.every(k => run[k].thirst > 0.001 && run[k].thirst < 0.5), KINDS.map(k => run[k].thirst));
for (const k of KINDS) { const q = on(k).go(3, I()); ok(k + ': stands still on its springs', q.b.v < 0.01 && Math.abs(q.b.pitch) < 0.01 && Math.abs(q.b.lean) < 0.02 && Math.abs(q.b.cF - q.b.d.sag) < 0.01 && Math.abs(q.b.cR - q.b.d.sag) < 0.01, [q.b.v, q.b.pitch, q.b.cF, q.b.d.sag]); }
{ const q = on('trail', { fuel: 0 }).go(3, I(1)); ok('no fuel, no go', q.b.v < 0.05, q.b.v); }
{ const hill = 0.12, q = on('trail', { h: (x, z) => z * hill }).go(4, I(0, 1)); ok('the brake holds it on a hill', Math.abs(q.b.z) < 0.3, q.b.z); }

{ const q = on('trail', { h: (x, z) => z * 0.12 }).go(4, I()); ok('a boot on the ground holds it on a gentle hill without the brake', Math.abs(q.b.z) < 0.4, q.b.z); }

// ---- turning ------------------------------------------------------------------------------------------------------------------
function turn(kind, v, o = {}) { const q = on(kind, o); q.go(6, b => I(b.v < v ? 0.6 : 0)); let yaw = 0, was = q.b.yaw, d = 0, lean = 0; q.go(3.5, b => I(b.v < v ? 0.6 : 0, 0, o.dir || 1), (b, i) => { if (i > 80) { yaw += B.wrap(b.yaw - was); d += b.v * DT; lean = Math.max(lean, Math.abs(b.lean)); } was = b.yaw; }); return { R: d / yaw, lean: lean * DEG, sign: Math.sign(q.b.lean), down: q.b.down, b: q.b }; }
{ const a = turn('mx125', 8), c = turn('mx125', 8, { dir: -1 }), s = turn('mx125', 3), f = turn('mx125', 14);
  ok('left turns left and leans left, right leans right', a.R > 0 && a.sign > 0 && c.R < 0 && c.sign < 0, [a.R, a.sign, c.R, c.sign]); near('the same either way', a.R, -c.R, 0.3); ok('the faster, the wider', s.R < a.R && a.R < f.R, [s.R, a.R, f.R]);
  near('it leans as far as the corner needs', a.lean, Math.atan(64 / a.R / 9.81) * DEG, 7); ok('full lock at speed never drops a rider who has the balance help on', !f.down && !a.down); }
{ const g = turn('mx450', 13, { surf: 'dirt' }), w = turn('mx450', 13, { surf: 'grass' in C.surfaces ? 'grass' : 'sand' }); ok('less grip, wider corner', C.surfaces.grass && C.surfaces.grass.grip < C.surfaces.dirt.grip ? w.R > g.R * 0.98 : true, [g.R, w.R]); }
{ const q = on('mx450', { assist: 0, on: true }); let low = 0; q.go(8, b => I(1)); q.go(3, b => I(0.4, 1, 1)); ok('with the help off, everything at once at speed can drop you', q.all.some(e => e.crash) || q.b.slide > 0.2 || low, [q.b.slide, q.all.filter(e => e.crash)]); }

// ---- wheelies --------------------------------------------------------------------------------------------------------------------
{ const f = on('mx450').go(2.5, I(1, 0, 0, 1)), b = on('mx450'); let up = 0, fw = 0; b.go(2.5, I(1, 0, 0, -1), q => { up = Math.max(up, q.pitch); }); on('mx450').go(2.5, I(1, 0, 0, 1), q => { fw = Math.max(fw, q.pitch); });
  ok('leaning back lifts the front, leaning forward keeps it down', up > fw + 0.15 && up * DEG > 20, [up * DEG, fw * DEG]); ok('and the balance help stops it looping', !b.b.down && !f.b.down); let j = 0; on('joey').go(2.5, I(1), q => { j = Math.max(j, q.pitch); }); ok('the learner bike keeps its front wheel down', j * DEG < 12, j * DEG); }
{ const q = on('mx450', { assist: 0 }); q.go(6, I(1, 0, 0, -1)); ok('without the help you can loop it', q.all.some(e => e.crash === 'loop'), q.all.slice(-2)); }

// ---- jumps and landings ---------------------------------------------------------------------------------------------------------------
/** Up a ramp h high and L long at 20 m, then down the far side: drop straight off, or a down ramp of D. */
function jump(kind, v, H, L, D, o = {}) { const h = (x, z) => (z < 20 ? 0 : z < 20 + L ? H * (z - 20) / L : z < 20 + L + (o.gap || 0) ? (o.gap ? H * (o.hole || 0) : 0) : D && z < 20 + L + (o.gap || 0) + D ? H * (1 - (z - 20 - L - (o.gap || 0)) / D) : 0); const q = on(kind, Object.assign({ h, v }, o)); let air = 0, up = 0; q.go(o.sec || 4, b => I(b.v < v ? 0.7 : 0, 0, 0, typeof o.wt === 'function' ? o.wt(b) : o.wt || 0), b => { air = Math.max(air, b.air); up = Math.max(up, b.y - b.d.hc); }); return { q, air, up, land: q.all.filter(e => e.land !== undefined && e.air > 0.25), crash: q.all.filter(e => e.crash).map(e => e.crash) }; }
{ const s = jump('mx125', 9, 1.2, 6, 14), f = jump('mx125', 14, 1.2, 6, 24); ok('a ramp at speed puts you in the air', s.air > 0.2 && f.air > s.air, [s.air, f.air]); ok('faster goes further', f.land[0].dist > s.land[0].dist + 3, [s.land[0], f.land[0]]); ok('and you ride away from it', !s.crash.length && !f.crash.length, [s.crash, f.crash]);
  const fall = 14 * 14 * Math.sin(2 * Math.atan(0.2)) / 9.81; ok('about as far as a thrown thing would go', f.land[0].dist > fall * 0.7 && f.land[0].dist < fall * 2.6, [f.land[0].dist, fall]);
  const flat = jump('mx125', 14, 2.2, 8, 0), down = jump('mx125', 14, 2.2, 8, 30); ok('landing on the down slope is softer than landing flat', down.land[0].land < flat.land[0].land - 1, [down.land[0].land, flat.land[0].land]); }
{ const drop = m => { const q = on('mx450', { h: (x, z) => (z < 15 ? m : 0), v: 11 }); B.place(q.b, 0, 0, 0, q.env.h); q.b.vz = q.b.vf = q.b.v = 11; q.go(4, b => I(b.v < 11 ? 0.5 : 0, 0, 0, b.air ? -0.4 : 0)); return q; }, a = drop(0.8), c = drop(9); ok('a small ledge is nothing', !a.all.some(e => e.crash), a.all); ok('a house-high drop to flat is not', c.all.some(e => e.crash), c.all.slice(-2)); }
for (const edge of [0, 0.5, 1]) { const q = on('mx125', { v: 14, h: (x, z) => (z < 20 ? 0 : z < 28 ? 2.2 * (z - 20) / 8 : z < 28 + edge ? 2.2 * (1 - (z - 28) / edge) : 0) }).go(5, b => I(b.v < 14 ? 0.7 : 0)); ok('off a ramp with a face ' + edge + ' m deep you fly, you do not loop', !q.b.down && q.all.some(e => e.air > 0.3), q.all.slice(-2)); }
{ const k = (st, v) => on('trail', { v, h: (x, z) => (z < 15 ? 0 : st) }).go(4, b => I(b.v < v ? 0.6 : 0)); ok('a kerb is nothing, a knee-high step stops you dead', !k(0.12, 9).b.down && !!k(0.7, 9).b.down); }
{ const h = (x, z) => (z < 20 ? 0 : z < 26 ? (z - 20) * 0.35 : -20), fly = w => { const q = on('mx125', { h, v: 14 }); let p = null; q.go(2.6, b => I(0.3, 0, 0, b.air ? w : 0), b => { if (p === null && b.air > 0.6) p = b.pitch; }); return p; }, back = fly(-1), still = fly(0), fwd = fly(1); ok('in the air your weight tips the bike', back > still + 0.12 && still > fwd + 0.12, [back, still, fwd].map(a => a * DEG)); }
{ const w = jump('mx125', 12, 1.8, 7, 20, { build: {} }), s = jump('mx125', 12, 1.8, 7, 20, { build: { susp: 'works' } }), a = B.derive(C.bikes.mx125, P, {}), b = B.derive(C.bikes.mx125, P, { susp: 'works' }); ok('works suspension has more travel and takes a harder hit', b.travel > a.travel && b.tough > a.tough && !s.crash.length && w.air > 0.2, [a.travel, b.travel, a.tough, b.tough]); }

// ---- sand, water, things in the way -------------------------------------------------------------------------------------------------------
{ const roll = t => { const q = on('trail', { surf: 'sand', build: { tyres: t }, v: 12 }).go(1.2, I()); return q.b.v; }; ok('a paddle floats over sand a hard tyre digs into', roll('paddle') > roll('hard') + 0.15, [roll('paddle'), roll('hard')]); }
{ const v = (k, t, s) => on(k, { surf: s, build: { tyres: t } }).go(9, I(1)).b.kmh; const A = v('trail', 'hard', 'sand'), D = v('trail', 'paddle', 'sand'), G = v('trail', 'hard', 'bitumen'), H = v('trail', 'paddle', 'bitumen'); ok('a paddle tyre is the one for soft sand', D > A + 8, [A, D]); ok('and not for the road', B.derive(C.bikes.trail, P, { tyres: 'paddle' }).grip < B.derive(C.bikes.trail, P, { tyres: 'hard' }).grip || H <= G + 0.5, [G, H]); }
{ const S = m => on('mx125', { water: (x, z) => (z > 25 ? m : 0), v: 8 }).go(6, b => I(b.v < 8 ? 0.6 : 0)); const a = S(0.2), d = S(1.1); ok('a puddle is a splash, a river is a swim', !a.b.down && d.all.some(e => e.crash === 'water'), [a.b.down, d.all.slice(-1)]); }
{ const b = on('trail', { v: 6 }).b, v = B.bump(b, 0, -1, 0.2); ok('running into something stops you and says how hard', v === 6 && b.vz <= 0 && b.vz > -3 && Math.abs(b.z + 0.2) < 1e-9, [v, b.vz, b.z]); const e = on('trail', { v: 6 }).b; ok('leaving it alone does nothing', B.bump(e, 0, 1, 0) === 0 && e.vz === 6); }
{ const q = on('mx450', { v: 15, on: true }); B.fall(q.b, 'slide'); const d = q.b.down; B.fall(q.b, 'loop'); ok('you can only fall once at a time', q.b.down === d && d.why === 'slide' && d.v === 15); q.go(4, I(1)); ok('a dropped bike slides to a stop on its side', q.b.v < 0.05 && Math.abs(q.b.lean) > 1.2 && q.b.z > 5 && q.b.z < 40, [q.b.v, q.b.lean, q.b.z]); B.place(q.b, 1, 2, 0.5, q.env.h); q.go(1, I()); ok('and gets picked up again', !q.b.down && q.b.v < 0.05 && Math.abs(q.b.lean) < 0.05); }
ok('every way to fall has words', ['loop', 'endo', 'hard', 'slide', 'hit', 'water'].every(w => typeof B.WHY[w] === 'string'));

// ---- the parts ------------------------------------------------------------------------------------------------------------------------------
for (const k of KINDS) { const d = C.bikes[k], s = B.derive(d, P, {}), R = B.derive(d, P, { engine: 'race' }), w = B.derive(d, P, { cond: 10 }), t = B.derive(d, P, { gearing: 'tall' }), h = B.derive(d, P, { gearing: 'short' }), f = B.derive(d, P, { clicks: 2 }), so = B.derive(d, P, { clicks: -2 });
  ok(k + ': a race engine makes more, a worn one less', R.hp > s.hp * 1.1 && w.hp < s.hp * 0.95, [s.hp, R.hp, w.hp]); ok(k + ': tall gearing is faster, short gearing slower', t.top > s.top && s.top > h.top, [h.top, s.top, t.top]); ok(k + ': firm is firmer than soft', f.k > so.k && f.cr > so.cr && f.sag < so.sag); ok(k + ': a big tank holds more and guards save it', B.derive(d, P, { extras: { tank: 1 } }).tank > s.tank && B.derive(d, P, { extras: { guards: 1 } }).guard > 0); ok(k + ': the rider\'s weight sits a third into the travel', s.sag / s.travel > 0.2 && s.sag / s.travel < 0.45, s.sag / s.travel); }
ok('an unknown part falls back to stock', B.derive(C.bikes.joey, P, { engine: 'warp', susp: 'x', gearing: 'y' }).hp === B.derive(C.bikes.joey, P, {}).hp);
ok('every part says what it costs and is not free', ['engine', 'susp', 'tyres', 'gearing', 'extras'].every(g => Object.entries(P[g]).every(([id, p]) => p.name && Number.isFinite(p.price) && (id === 'stock' || id === 'standard' || p.price > 0))));

// ---- money -------------------------------------------------------------------------------------------------------------------------------------
{ const d = C.bikes.mx125, r = (o) => Object.assign({ kind: 'mx125', cond: 100, odo: 0, engine: 'stock', susp: 'stock', tyres: d.tyres, extras: {} }, o), V = o => B.value(d, P, r(o), T);
  ok('you never sell for more than you paid', KINDS.every(k => B.value(C.bikes[k], P, { cond: 100, odo: 0, engine: 'stock', susp: 'stock', tyres: C.bikes[k].tyres, extras: {} }, T) < C.bikes[k].price)); ok('a worn or well ridden bike is worth less', V({ cond: 40 }) < V({}) && V({ odo: 600 }) < V({}), [V({}), V({ cond: 40 }), V({ odo: 600 })]); ok('parts bring some of their price back, never all', V({ engine: 'race' }) > V({}) && V({ engine: 'race' }) - V({}) < P.engine.race.price, V({ engine: 'race' }) - V({}));
  ok('a sound bike costs nothing to fix, a wreck costs less than a new one', B.repairCost(d, 100, T) === 0 && B.repairCost(d, 5, T) > 0 && B.repairCost(d, 5, T) < d.price && B.repairCost(d, 95, T) >= T.bikeRepairMin); ok('the worse, the dearer', B.repairCost(d, 20, T) > B.repairCost(d, 60, T));
  const D = B.derive(d, P, {}), G = B.derive(d, P, { extras: { guards: 1 } }); ok('a harder fall takes more, guards take the edge off, a tip-over is free', B.crashWear(20, D, T) > B.crashWear(8, D, T) && B.crashWear(20, G, T) < B.crashWear(20, D, T) && B.crashWear(1.5, D, T) === 0 && B.crashWear(900, D, T) <= 45); }

// ---- whole laps: every bike in the shed can be ridden round the real track ----------------------------------------------------------------------
/** Rides a bike round a circuit like a steady player: aims ahead, holds a local's pace. */
function lap(kind, skill) {
  const tr = Mx.build(C.circuits.pindanMx, () => 0), q = {}, h = (x, z) => { Mx.shape(tr, x, z, q); return q.k ? q.h * q.k : 0; }, S = surf('loam'), env = { h, surf: () => S, water: () => 0, T, assist: 1, wet: 0 }, b = B.create(C.bikes[kind], P, {}), p = Mx.point(tr, -6), a = {}; B.place(b, p.x, p.z, p.yaw, h);
  const pace = Mx.pace(tr, skill, b.d.top * 0.98, Math.min(9, b.d.hp * 745 / b.d.m / 9)); let t = 0, last = 0, laps = 0, t0 = 0, falls = 0, off = 0, big = 0; const times = [];
  while (laps < 3 && t < 260) { Mx.at(tr, b.x, b.z, a); if (b.down) { falls++; const s = Mx.point(tr, last); B.place(b, s.x, s.z, s.yaw, h); t += 2; continue; } if (!a.on) off++; const s = a.on ? a.s : last; if (s < last - tr.len / 2) { laps++; times.push(t - t0); t0 = t; } last = s; const m = Mx.point(tr, s + 3.5 + b.v * 0.5), dy = B.wrap(Math.atan2(m.x - b.x, m.z - b.z) - b.yaw), want = pace[Math.round((s + b.v * 0.12) / tr.ds) % tr.n]; B.step(b, I(b.v < want ? Math.min(1, (want - b.v) * 0.8 + 0.25) : 0, b.v > want + 0.8 ? Math.min(1, (b.v - want) * 0.35) : 0, Math.max(-1, Math.min(1, dy * 2.6))), env, DT); t += DT; for (const e of b.events) if (e.air) big = Math.max(big, e.dist); }
  return { t: times[2], falls, off, laps, big };
}
const L = {}; for (const [k, s] of [['joey', 0.4], ['trail', 0.5], ['mx125', 0.6], ['mx450', 0.6]]) L[k] = lap(k, s);
ok('all four get round, and stay on the track', KINDS.every(k => L[k].laps === 3 && L[k].off === 0), L); ok('the learner bike gets round without a fall', L.joey.falls === 0 && L.trail.falls === 0, L); ok('a race bike is quicker round than the learner', L.mx125.t < L.joey.t - 5, [L.mx125.t, L.joey.t]); ok('and flies further', L.mx125.big > L.joey.big, [L.mx125.big, L.joey.big]);
ok('an easy learner lap is in reach of the Joey board', L.joey.t < Math.max(...C.comps.joeyCup.locals.map(l => l.time)), L.joey.t);

console.log(runs + ' checks, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
