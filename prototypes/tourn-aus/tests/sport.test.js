// PROTOTYPE - NOT FOR PRODUCTION
// Question: is Pindan Motorsport Ground drivable where it should be, deep where it should be, and out of the way of everything else?
// Date: 2026-12-26
// Run: node tests/sport.test.js
// sport.js alone: the real layout (data.js) on a gently sloping made-up field, so every answer is the same every time.
'use strict';
global.window = {};
require('../config.js'); require('../data.js'); require('../mx.js'); require('../sport.js');
if (typeof global.Mx === 'undefined') global.Mx = window.Mx;
const CAT = window.CATALOGUE, D = CAT.sport, Mx = window.Mx, field = (x, z) => D.pits.h + 0.012 * (x - 780) + 0.3 * Math.sin(z / 60);
const SP = window.Sport.build(D, { race: CAT.circuits.butteDash, trial: CAT.circuits.pindanTrial }, field), S = SP.strip, B = SP.bog, T = SP.trial, R = SP.race;
let runs = 0, fails = 0;
function eq(name, got, want) { runs++; if (JSON.stringify(got) !== JSON.stringify(want)) { fails++; console.log('FAIL', name, 'got', JSON.stringify(got), 'want', JSON.stringify(want)); } }
function ok(name, cond) { eq(name, !!cond, true); }
function near(name, got, want, tol) { runs++; if (!(Math.abs(got - want) <= tol)) { fails++; console.log('FAIL', name, 'got', got, 'want', want, '+-', tol); } }
/** The ground at (x, z). */
const g = (x, z) => SP.shape(x, z, field(x, z), {});
/** The ground u along and v across the strip or the pit; s round and v across a circuit. */
const on = (c, u, v) => { const q = SP.spot(c, u, v); return g(q.x, q.z); }, round = (C, s, v = 0) => { const q = Mx.point(C, s, v); return g(q.x, q.z); };

{ // outside the ground the land is left alone
  for (const [x, z] of [[SP.box.x0 - 1, 0], [SP.box.x1 + 1, 0], [780, SP.box.z1 + 1], [780, SP.box.z0 - 1]]) { const q = g(x, z); ok('outside at ' + x + ',' + z, !q.on && q.h === field(x, z) && !q.surf && !q.deep); }
  let jump = 0; for (let x = SP.box.x0; x <= SP.box.x1; x += 7) for (const z of [SP.box.z0 + 0.01, SP.box.z1 - 0.01]) jump = Math.max(jump, Math.abs(g(x, z).h - field(x, z))); for (let z = SP.box.z0; z <= SP.box.z1; z += 7) for (const x of [SP.box.x0 + 0.01, SP.box.x1 - 0.01]) jump = Math.max(jump, Math.abs(g(x, z).h - field(x, z)));
  ok('and it meets the ground at the edges: ' + jump.toFixed(3) + ' m', jump < 0.02);
}
{ // the strip: sealed, a quarter mile, flat across, no lip anywhere
  near('a quarter of a mile', S.len, 402.336, 0.1); let seal = true, tilt = 0, step = 0, last = null;
  for (let u = -S.back + 1; u < S.len + S.shut - 1; u += 1) { const a = on(S, u, -S.hw + 0.4), b = on(S, u, S.hw - 0.4), m = on(S, u, 0); if (a.surf !== 'bitumen' || b.surf !== 'bitumen' || m.surf !== 'bitumen') seal = false; tilt = Math.max(tilt, Math.abs(a.h - b.h)); if (last !== null) step = Math.max(step, Math.abs(m.h - last)); last = m.h; }
  ok('sealed from end to end', seal); ok('level across: ' + tilt.toFixed(3), tilt < 0.02); ok('no more than 1 in 25 anywhere: ' + step.toFixed(3), step < 0.04);
  ok('room for two lanes', S.lanes.length === 2 && S.lanes.every(v => Math.abs(v) + S.lane <= S.hw) && Math.abs(S.lanes[0] - S.lanes[1]) >= 2 * S.lane); ok('room to stop from 200 km/h at half a g', S.shut > Math.pow(200 / 3.6, 2) / (2 * 0.5 * 9.81) * 0.7);
}
{ // the mud pit: firm at the arch, deeper all the way, mud right across it, firm again past the end
  eq('firm where you wait', on(B, -B.box / 2, 0).deep, 0); const d = [5, 15, 30, 45, 60].map(u => on(B, u, 0).deep); ok('deep: ' + d.map(q => q.toFixed(2)), d.every(q => q > 0.08) && d[4] > 0.35 && d[4] < 0.65); ok('deeper as you go', (d[0] + d[1]) / 2 < d[2] && d[2] < (d[3] + d[4]) / 2); eq('it is mud', on(B, 30, 0).surf, 'mud');
  const q = on(B, 30, 0); near('the mud lies level', q.top, on(B, 55, 2).top, 1e-6); near('floor plus depth is the top', q.h + q.deep, q.top, 1e-6); eq('firm past the end', on(B, B.len + 14, 0).deep, 0); ok('a bank along the side', on(B, 30, B.hw + 2).h > q.top + 0.4); eq('none on the bank', on(B, 30, B.hw + 2.2).deep, 0);
  let lip = 0, last = on(B, B.len - 6, 0).h; for (let u = B.len - 5.5; u < B.len + 20; u += 0.5) { const h = on(B, u, 0).h; lip = Math.max(lip, h - last); last = h; } ok('a way out you can drive: ' + lip.toFixed(2) + ' m in half a metre', lip < 0.22);
}
{ // the trial: seven obstacles in order, none on top of another, and room at the line
  eq('seven, in the order you meet them', SP.obs.map(f => f.name), ['The moguls', 'Two logs', 'The Wall', 'The lean', 'The rock garden', 'The soup', 'The washouts']); let clear = true; SP.obs.forEach((f, i) => { const n = SP.obs[i + 1]; if (n ? f.s + f.len > n.s - 2 : f.s + f.len > T.len - 15) clear = false; }); ok('flat ground between them, and before the line', clear && SP.obs[0].s > 4);
  eq('obsAt finds them', [SP.obsAt(70).name, SP.obsAt(140)], ['The Wall', null]);
  const wall = SP.obs[2], top = Math.max(...Array.from({ length: 32 }, (_, i) => round(T, wall.s + i).h)) - round(T, wall.s - 2).h; ok('the Wall is a wall: ' + top.toFixed(2) + ' m', top > 2.5); let steep = 0; for (let s = wall.s; s < wall.s + wall.len; s += 0.5) steep = Math.max(steep, (round(T, s + 0.5).h - round(T, s).h) / 0.5); ok('steep but climbable: ' + steep.toFixed(2), steep > 0.35 && steep < 0.75);
  const lean = SP.obs[3], mid = lean.s + lean.len / 2, tilt = Math.abs(round(T, mid, 1).h - round(T, mid, -1).h) / 2; ok('the lean leans, and stays under a rollover: ' + tilt.toFixed(2), tilt > 0.2 && tilt < 0.45);
  const soup = SP.obs[5], sd = round(T, soup.s + soup.len / 2); ok('the soup is mud a stock wagon can cross with a run at it: ' + sd.deep.toFixed(2), sd.surf === 'mud' && sd.deep > 0.2 && sd.deep < 0.42);
  const mog = SP.obs[0], tw = Math.max(...Array.from({ length: 40 }, (_, i) => Math.abs(round(T, mog.s + 3 + i * 0.6, 0.8).h - round(T, mog.s + 3 + i * 0.6, -0.8).h))); ok('the moguls cross your axles up: ' + tw.toFixed(2), tw > 0.12 && tw < 0.6);
  ok('stones in the rock garden, on the track', SP.stones.length > 15 && SP.stones.every(q => q.s > SP.obs[4].s && q.s < SP.obs[4].s + SP.obs[4].len && Math.abs(q.v) < T.w)); ok('two logs, across the track', SP.logs.length === 2 && SP.logs.every(l => l.r > 0.12 && l.r < 0.3 && l.half > 2)); ok('every gate is wider than the widest truck', SP.gates.every(q => q.half * 2 > 2.3)); eq('two gates or more each', SP.obs.every(f => SP.gates.filter(q => q.ob === f).length >= 2), true);
}
{ // the circuit: a real length, bends a truck can turn, and nothing crossing it
  ok('1.5 to 2 km round', R.len > 1500 && R.len < 2000); const tight = 1 / Math.max(...R.k.map(Math.abs)); ok('tightest bend ' + tight.toFixed(1) + ' m', tight > 9); ok('wide enough to pass', R.w >= 5); let dirt = true, worst = 0; for (let s = 0; s < R.len; s += 2) { const q = round(R, s); if (q.surf !== 'dirt') dirt = false; worst = Math.max(worst, Math.abs(round(R, s + 1).h - q.h)); } ok('dirt all the way round', dirt); ok('no step in it: ' + worst.toFixed(2) + ' m in a metre', worst < 0.75);
  let gap = 1e9; for (let i = 0; i < R.n; i += 4) { const u = SP.U(S, R.x[i], R.z[i]), v = Math.abs(SP.V(S, R.x[i], R.z[i])); if (u > -S.back && u < S.len + S.shut) gap = Math.min(gap, v - S.hw - R.w); } ok('clear of the strip by ' + gap.toFixed(1) + ' m', gap > 3); let bog = 1e9; for (let i = 0; i < R.n; i += 4) { const u = SP.U(B, R.x[i], R.z[i]), v = Math.abs(SP.V(B, R.x[i], R.z[i])); if (u > -B.box && u < B.len + 10) bog = Math.min(bog, v - B.hw - R.w); } ok('clear of the mud pit', bog > 2);
  const lap = [0.3, 0.6, 1].map(k => Mx.lapTime(R, { skill: k, top: 36, acc: 3 })); ok('a better driver is quicker: ' + lap.map(q => q.toFixed(0)), lap[0] > lap[1] && lap[1] > lap[2] && lap[2] > 60 && lap[0] < 140);
}
{ // the pits are flat
  let lo = 1e9, hi = -1e9; for (let a = 0; a < 6.28; a += 0.3) for (const r of [2, 10, D.pits.r - 1]) { const h = g(D.pits.x + r * Math.cos(a), D.pits.z + r * Math.sin(a)); if (h.deep || h.wet > 0.3) continue; lo = Math.min(lo, h.h); hi = Math.max(hi, h.h); } ok('level pits: ' + (hi - lo).toFixed(2), hi - lo < 1.2);
}
console.log(fails ? fails + ' of ' + runs + ' failed' : 'all ' + runs + ' passed'); process.exit(fails ? 1 : 0);
