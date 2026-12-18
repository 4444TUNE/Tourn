// PROTOTYPE - NOT FOR PRODUCTION
// Unit tests for wildlife.js: run with `node tests/wildlife.test.js` from the game's folder. No framework, no
// browser, no Recast: the env is a stub with a flat, open bush (or one that refuses ground, or a path with a
// detour). The tuning is the game's own config.js; the roos carry their own seeded dice, so every case gives
// the same answer every run.
'use strict';
global.window = {};
require('../config.js'); require('../wildlife.js');
const W = window.Wildlife;
const BASE = {}; for (const [k, v] of Object.entries(window.CONFIG)) if (v && typeof v === 'object' && 'value' in v) BASE[k] = v.value;
const T = (over = {}) => Object.assign({}, BASE, over);
let fails = 0, runs = 0;
function eq(name, got, want) { runs++; if (JSON.stringify(got) !== JSON.stringify(want)) { fails++; console.log('FAIL', name, 'got', JSON.stringify(got), 'want', JSON.stringify(want)); } }
function ok(name, cond) { eq(name, !!cond, true); }
const DT = 1 / 30;
/** A car at (x, z) heading +z unless told otherwise, at `speed` m/s; the game's wagon bar and width. */
const car = (o = {}) => Object.assign({ x: 0, z: 0, fx: 0, fz: 1, speed: 0, lights: false, front: 2.4, halfW: 0.95 }, o);
const openEnv = { ok: () => true, path: null };
/** Steps `sec` seconds; moves the car along its heading at its speed. Returns every hit. */
function run(s, sec, ctx, t, each) {
  const hits = [];
  for (let i = 0; i < Math.round(sec / DT); i++) {
    ctx.car.x += ctx.car.fx * ctx.car.speed * DT; ctx.car.z += ctx.car.fz * ctx.car.speed * DT;
    hits.push(...W.step(s, DT, ctx, t));
    if (each) each(s, i);
  }
  return hits;
}
const ctxOf = (o = {}) => Object.assign({ hour: 12, density: 0, car: car(), env: openEnv }, o);

{ // activity: the feeds at dawn and dusk, some at night, almost none at noon
  const t = T();
  ok('dusk peak is full', W.activity(t.rooDuskPeak, t) > 0.99);
  ok('dawn peak is full', W.activity(t.rooDawnPeak, t) > 0.99);
  ok('midday is quiet', W.activity(12.5, t) < 0.1);
  ok('2 am is the night level', Math.abs(W.activity(2, t) - t.rooNight) < 0.02);
  ok('the clock wraps (30 h is 6 h)', Math.abs(W.activity(30, t) - W.activity(6, t)) < 1e-9);
  ok('past midnight as 25 h is 1 am', Math.abs(W.activity(25, t) - W.activity(1, t)) < 1e-9);
  let jump = 0;
  for (let h = 0; h < 24; h += 0.01) jump = Math.max(jump, Math.abs(W.activity(h + 0.01, t) - W.activity(h, t)));
  ok('no jumps over the day (' + jump.toFixed(4) + ')', jump < 0.03);
  ok('afternoon builds towards dusk', W.activity(17.5, t) > W.activity(16, t) && W.activity(18.5, t) > W.activity(17.5, t));
}
{ // the same seed and inputs give the same bush
  const a = W.create(42), b = W.create(42), t = T();
  run(a, 30, ctxOf({ hour: 18.8, density: 1, car: car({ speed: 12 }) }), t);
  run(b, 30, ctxOf({ hour: 18.8, density: 1, car: car({ speed: 12 }) }), t);
  eq('deterministic', JSON.stringify(a), JSON.stringify(b));
  const c = W.create(43); run(c, 30, ctxOf({ hour: 18.8, density: 1, car: car({ speed: 12 }) }), t);
  ok('another seed differs', JSON.stringify(a) !== JSON.stringify(c));
}
{ // no roos at noon; a full bush at dusk, never more than rooMax, spawned in the ring
  const t = T();
  const noon = W.create(1); run(noon, 60, ctxOf({ hour: 12.5, density: 1 }), t);
  eq('none at midday', noon.roos.length, 0);
  const dusk = W.create(1), ctx = ctxOf({ hour: t.rooDuskPeak, density: 1 });
  let most = 0, ringOk = true, seen = new Set(), ahead = 0, all = 0;
  run(dusk, 40, ctx, t, (s) => {
    most = Math.max(most, s.roos.length);
    for (const r of s.roos) if (!seen.has(r.id)) {
      seen.add(r.id); all++;
      const d = Math.hypot(r.x - ctx.car.x, r.z - ctx.car.z);
      if (d < t.rooSpawnMin - 6 || d > t.rooSpawnMax + 6) ringOk = false;
      if (W.local(ctx.car, r.x, r.z).f > 0) ahead++;
    }
  });
  eq('dusk fills to rooMax', dusk.roos.length, t.rooMax);
  ok('never more than rooMax', most <= t.rooMax);
  ok('spawned between rooSpawnMin and rooSpawnMax', ringOk);
  ok('mostly ahead of the car (' + ahead + '/' + all + ')', ahead > all * 0.6);
  ok('roos come in mobs', W.mobs(dusk).length < dusk.roos.length);
  const night = W.create(1); run(night, 40, ctxOf({ hour: 1, density: 1 }), t);
  eq('night holds rooNight of them', night.roos.length, Math.round(t.rooMax * t.rooNight));
  const thin = W.create(1); run(thin, 40, ctxOf({ hour: t.rooDuskPeak, density: 0.3 }), t);
  eq('thin country holds fewer', thin.roos.length, Math.round(t.rooMax * 0.3));
}
{ // nowhere to stand, or no roo country: none
  const t = T(), s = W.create(5);
  run(s, 30, ctxOf({ hour: t.rooDuskPeak, density: 1, env: { ok: () => false } }), t);
  eq('env refuses ground: none', s.roos.length, 0);
  const z = W.create(5); run(z, 30, ctxOf({ hour: t.rooDuskPeak, density: 0 }), t);
  eq('density 0: none', z.roos.length, 0);
  const half = W.create(5);
  run(half, 40, ctxOf({ hour: t.rooDuskPeak, density: 1, env: { ok: (x) => x > 0 } }), t);
  ok('only on ground the env allows', half.roos.length > 0 && half.roos.every(r => r.x > -4));
}
{ // let go beyond rooDespawn, and their mobs with them
  const t = T(), s = W.create(9), ctx = ctxOf({ hour: t.rooDuskPeak, density: 1 });
  run(s, 20, ctx, t);
  ok('some roos', s.roos.length > 0);
  ctx.density = 0; ctx.car.z += t.rooDespawn + t.rooSpawnMax + 50;
  run(s, DT, ctx, t);
  eq('all let go', s.roos.length, 0);
  eq('no mobs left', W.mobs(s), []);
}
{ // a grazing hop follows the env's path, through its waypoint
  const t = T(), s = W.create(3), r = W.place(s, 100, 100);
  r.t = 0;   // hop now
  let asked = null, close = Infinity, end = null;
  const env = { ok: () => true, path: (mob, x0, z0, x1, z1) => { if (!asked) asked = { mob, x0, z0, x1, z1 }; return [[x0 + 3, z0 + 3], [x1, z1]]; } };
  run(s, 6, ctxOf({ env, car: car({ x: 100, z: 300 }) }), t, () => {
    if (!end) close = Math.min(close, Math.hypot(r.x - 103, r.z - 103));
    if (!end && r.st === 'graze' && asked) end = [r.x, r.z];
  });
  ok('the path was asked for this mob', asked && asked.mob === r.mob && asked.x0 === 100 && asked.z0 === 100);
  ok('went through the waypoint (' + close.toFixed(3) + ')', close < 0.05);
  ok('ended on the target', asked && end && Math.hypot(end[0] - asked.x1, end[1] - asked.z1) < 0.05);
  const s2 = W.create(3), r2 = W.place(s2, 0, 0); r2.t = 0;
  let maxOff = 0, tgt = null, end2 = null;
  run(s2, 6, ctxOf({ env: openEnv, car: car({ x: 0, z: 200 }) }), t, () => {
    if (end2) return;
    if (!tgt && r2.path) tgt = r2.path[0].slice();
    if (tgt) maxOff = Math.max(maxOff, Math.abs(r2.x * tgt[1] - r2.z * tgt[0]) / Math.hypot(tgt[0], tgt[1]));
    if (tgt && r2.st === 'graze') end2 = [r2.x, r2.z];
  });
  ok('no path: a straight line (off by ' + maxOff.toFixed(4) + ')', tgt && maxOff < 1e-6);
  ok('no path: reached the target', tgt && end2 && Math.hypot(end2[0] - tgt[0], end2[1] - tgt[1]) < 0.05);
}
{ // a hop shows: the phase runs while moving and settles to 0 when stopped
  const t = T(), s = W.create(3), r = W.place(s, 0, 0);
  run(s, 1, ctxOf({ car: car({ x: 0, z: 200 }) }), t);
  eq('grazing: no hop', r.ph, 0);
  r.t = 0; let moved = false;
  run(s, 1, ctxOf({ car: car({ x: 0, z: 200 }) }), t, () => { if (r.ph > 0) moved = true; });
  ok('hopping: the phase runs', moved);
  run(s, 12, ctxOf({ car: car({ x: 0, z: 200 }) }), t);
  ok('stopped again: phase back to 0', r.st === 'graze' && r.ph === 0);
}
{ // a car coming makes the mob stand up, then they flee from a stopped car
  const t = T({ rooCrossChance: 0, rooFreezeChance: 0 }), s = W.create(4);
  const a = W.place(s, 0, 60), b = W.place(s, 3, 100, a.mob);   // b stays beyond rooAlert: only its mob can stand it up
  const ctx = ctxOf({ car: car({ speed: 15 }) });
  let alerted = -1, mate = -1;
  run(s, 2, ctx, t, (_, i) => { if (alerted < 0 && a.st !== 'graze') alerted = i; if (mate < 0 && b.st !== 'graze') mate = i; });
  ok('the roo stood up as the car came', alerted >= 0);
  ok('its mob followed', mate >= 0);
  const s2 = W.create(4), r = W.place(s2, 0, 12), c2 = ctxOf({ car: car({ speed: 0 }) });
  const d0 = Math.hypot(r.x, r.z);
  run(s2, 5, c2, t);
  ok('a roo close to a stopped car hops away (' + d0 + ' to ' + Math.hypot(r.x, r.z).toFixed(1) + ')', Math.hypot(r.x, r.z) > d0 + 10);
  const s3 = W.create(4), far = W.place(s3, 0, 50);
  run(s3, 3, ctxOf({ car: car({ speed: 0 }) }), t);
  eq('a stopped car far off: still grazing', far.st, 'graze');
}
{ // the headlights: a roo freezes only in the beam with the lights on
  const t = T({ rooFreezeChance: 1, rooCrossChance: 0 });
  const s = W.create(6), r = W.place(s, 0.5, 30);
  let froze = false;
  run(s, 1.5, ctxOf({ car: car({ speed: 3, lights: true }) }), t, () => { if (r.st === 'freeze') froze = true; });
  ok('lit: froze', froze);
  const s2 = W.create(6), r2 = W.place(s2, 0.5, 30);
  let froze2 = false;
  run(s2, 1.5, ctxOf({ car: car({ speed: 3, lights: false }) }), t, () => { if (r2.st === 'freeze') froze2 = true; });
  ok('lights off: never froze', !froze2);
  const s3 = W.create(6), r3 = W.place(s3, 25, 30);
  let froze3 = false;
  run(s3, 1.5, ctxOf({ car: car({ speed: 3, lights: true }) }), t, () => { if (r3.st === 'freeze') froze3 = true; });
  ok('out of the beam: never froze', !froze3);
}
{ // the bolt across: from one side of the car's line to the other, ahead of it
  const t = T({ rooCrossChance: 1, rooFreezeChance: 0 }), s = W.create(8), r = W.place(s, 10, 44);
  const ctx = ctxOf({ car: car({ speed: 20 }) });
  let crossed = false, side0 = W.local(ctx.car, r.x, r.z).side, flipped = false;
  run(s, 2.5, ctx, t, () => {
    if (r.st === 'cross') crossed = true;
    if (crossed && Math.sign(W.local(ctx.car, r.x, r.z).side) !== Math.sign(side0)) flipped = true;
  });
  ok('bolted across', crossed);
  ok('ended on the other side of the line', flipped);
  const slow = W.create(8), r2 = W.place(slow, 10, 30);
  let crossed2 = false;
  run(slow, 2.5, ctxOf({ car: car({ speed: 3 }) }), t, () => { if (r2.st === 'cross') crossed2 = true; });
  ok('a crawling car draws no bolt', !crossed2);
}
{ // the strike: in front of the bar at speed
  const t = T({ rooFreezeChance: 1 }), s = W.create(2), c = car({ speed: 20, lights: true });
  const r = W.place(s, 0, c.front + 0.3); r.st = 'freeze'; r.t = 10;
  const hits = W.step(s, DT, ctxOf({ car: c }), t);
  eq('one strike', hits.length, 1);
  ok('closing speed is the car speed (' + (hits[0] && hits[0].rel) + ')', hits[0] && Math.abs(hits[0].rel - 20) < 1e-9);
  eq('the roo is dead', r.st, 'dead');
  eq('counted', s.hits, 1);
  ok('thrown ahead', r.sp > 0 && Math.abs(r.yaw) < 1e-9);
  const again = run(s, 2, ctxOf({ car: car({ speed: 0, z: -50 }) }), t);
  eq('a dead roo is not struck again', again.length, 0);
  ok('it slid to a stop', r.sp === 0 && r.ph === 0);
}
{ // no strike: too slow, beside, behind, reversing
  const t = T({ rooFreezeChance: 0, rooCrossChance: 0 });
  const slow = W.create(2), c = car({ speed: t.rooHitMin * 0.5 }), r = W.place(slow, 0, c.front + 0.3);
  eq('a crawl is a nudge, not a strike', W.step(slow, DT, ctxOf({ car: c }), t).length, 0);
  eq('nudged: it flees', r.st, 'flee');
  const side = W.create(2), c2 = car({ speed: 20 }); W.place(side, c2.halfW + 1, c2.front + 0.3);
  eq('beside the bar: no strike', W.step(side, DT, ctxOf({ car: c2 }), t).length, 0);
  const back = W.create(2), c3 = car({ speed: 20 }); W.place(back, 0, -3);
  eq('behind: no strike', W.step(back, DT, ctxOf({ car: c3 }), t).length, 0);
  const rev = W.create(2), c4 = car({ speed: -8 }); W.place(rev, 0, c4.front + 0.3);
  eq('reversing away: no strike', W.step(rev, DT, ctxOf({ car: c4 }), t).length, 0);
}
{ // a fast car can pass right through the box between two steps: still a strike
  const t = T({ rooFreezeChance: 1 }), s = W.create(2), c = car({ speed: 35, lights: true });
  const r = W.place(s, 0, c.front + 2); r.st = 'freeze'; r.t = 10;
  eq('not yet', W.step(s, DT, ctxOf({ car: c }), t).length, 0);
  c.z += 4;   // a long frame
  eq('swept: struck', W.step(s, DT, ctxOf({ car: c }), t).length, 1);
}
{ // a roo running the same way as the car is hit softer
  const t = T({ rooFreezeChance: 0, rooCrossChance: 0 }), s = W.create(2), c = car({ speed: 20 });
  const r = W.place(s, 0, c.front + 0.3); r.st = 'flee'; r.path = [[0, 500]]; r.pi = 0; r.v = 11; r.sp = 11; r.yaw = 0;
  const hits = W.step(s, DT, ctxOf({ car: c }), t);
  ok('closing speed less the roo\'s own (' + (hits[0] && hits[0].rel.toFixed(2)) + ')', hits.length === 1 && hits[0].rel < 10);
}

console.log(fails ? fails + ' of ' + runs + ' FAILED' : runs + ' passed');
process.exit(fails ? 1 : 0);
