// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-26
//
// Unit tests for mx.js (the motocross track, the bush loop and the locals who ride them): run with
// `node tests/mx.test.js` from the game's folder. No framework, no browser.
'use strict';
global.window = {}; require('../config.js'); require('../data.js');
const Mx = require('../mx.js'), C = window.CATALOGUE, cfg = window.CONFIG;
let fails = 0, runs = 0;
function ok(name, cond, info) { runs++; if (!cond) { fails++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); } }
const near = (name, a, b, tol) => ok(name, Math.abs(a - b) <= tol, [a, b]);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// ---- a circle, where every answer is known -------------------------------------------------------------------------
const R = 60, N = 24, circle = (extra, dir = 1) => Object.assign({ x: 500, z: -300, w: 4, pts: Array.from({ length: N }, (_, i) => { const a = dir * i / N * 2 * Math.PI; return [R * Math.cos(a), R * Math.sin(a)]; }) }, extra);
{ const T = Mx.build(circle(), () => 7);
  near('a circle is as long as a circle', T.len, 2 * Math.PI * R, 1);
  ok('it starts at its first point', Math.hypot(T.x[0] - 560, T.z[0] + 300) < 0.6);
  let bad = 0; for (let i = 0; i < T.n; i++) if (Math.abs(Math.abs(T.k[i]) - 1 / R) > 0.0012) bad++; ok('it bends the same all the way round', bad === 0, bad);
  const U = Mx.build(circle({}, -1), () => 7); ok('ridden the other way it bends the other way', Math.sign(T.k[5]) === -Math.sign(U.k[5]) && Math.abs(U.k[5]) > 0.01);
  // positive curvature is a left hand bend: yaw grows, and left is where v is positive
  const s = T.k[0] > 0 ? T : U, a = Mx.point(s, 10), b = Mx.point(s, 14); ok('positive bends left', wrap(b.yaw - a.yaw) > 0);
  const c = Mx.point(s, 10, 3); ok('metres left of the middle are inside a left hand bend', Math.hypot(c.x - 500, c.z + 300) < R - 2.5, Math.hypot(c.x - 500, c.z + 300));
  let worst = 0; for (let q = 1; q < T.len; q += 7.3) for (const v of [-3, 0, 2.5]) { const p = Mx.point(T, q, v), o = Mx.at(T, p.x, p.z, {}); worst = Math.max(worst, Math.abs(o.s - q), Math.abs(o.v - v)); } ok('where a point is and what point is there agree', worst < 0.15, worst);
  ok('off by itself there is no track', !Mx.at(T, 500, -300, {}).on && !Mx.at(T, 5000, 0, {}).on && Mx.shape(T, 500, -300, {}).k === 0);
  near('on the flat it is built at the height of the land', Mx.shape(T, 560, -300, {}).h, 7, 0.01); }

// ---- jumps --------------------------------------------------------------------------------------------------------------
{ const T = Mx.build(circle({ jumps: [{ kind: 'table', s: 40, h: 1.5, up: 6, top: 8, down: 8 }, { kind: 'double', s: 120, h: 1.8, up: 6, gap: 9, down: 7, dip: 0.2 }, { kind: 'whoops', s: 200, h: 0.6, n: 5, gap: 5 }, { kind: 'roller', s: 260, h: 0.8, len: 10 }] }), () => 0);
  const L = s => Mx.level(T, s), top = (a, b) => { let m = 0; for (let s = a; s < b; s += 0.25) m = Math.max(m, L(s)); return m; };
  near('a tabletop is as high as it says, flat on top', L(50), 1.5, 0.02); near('and the ground is the ground either side', L(38) + L(64), 0, 0.02);
  ok('a double has a hole between its two crests', L(120 + 6 + 4.5) < 0.6 && top(124, 127.5) > 1.7 && top(133, 137) > 1.6, [L(130.5), top(124, 127.5), top(133, 137)]);
  { let up = 0, was = false; for (let s = 199; s < 227; s += 0.25) { const h = L(s) > 0.4; if (h && !was) up++; was = h; } ok('five whoops are five bumps', up === 5, up); }
  near('a roller is a hump', top(258, 272), 0.8, 0.02);
  const p = Mx.point(T, 50, 0), q = Mx.point(T, 50, T.w + 3.6), e = {}; ok('off the side of a jump there is no jump', Mx.shape(T, p.x, p.z, e).h > 1.4 && Mx.shape(T, q.x, q.z, e).h < 0.2, Mx.shape(T, q.x, q.z, e).h);
  ok('the ground fades back to the land past the edge', (() => { const z = Mx.point(T, 50, T.w + 5.9); return Mx.shape(T, z.x, z.z, {}).k < 0.02; })());
  near('uphill is a positive slope, down is negative', Math.sign(Mx.slope(T, 43)) - Math.sign(Mx.slope(T, 59)), 2, 0);
  ok('jumps know where their lips are', T.jumps.find(j => j.kind === 'table').lip === 46 && T.jumps.find(j => j.kind === 'whoops').lip === null); }
{ const T = Mx.build(circle({ bank: 1.2, pts: Array.from({ length: 16 }, (_, i) => [12 * Math.cos(i / 16 * 2 * Math.PI), 12 * Math.sin(i / 16 * 2 * Math.PI)]) }), () => 0), e = {};
  const out = Mx.point(T, 20, (T.k[40] > 0 ? -1 : 1) * T.w * 0.95), inn = Mx.point(T, 20, (T.k[40] > 0 ? 1 : -1) * T.w * 0.95); const ho = Mx.shape(T, out.x, out.z, e).h, hi = Mx.shape(T, inn.x, inn.z, e).h; ok('the outside of a tight corner is built up, the inside is not', ho > 0.8 && hi < 0.05, [ho, hi]); }

// ---- the two circuits in the game ----------------------------------------------------------------------------------------
const MX = Mx.build(C.circuits.pindanMx, () => 0), TR = Mx.build(C.circuits.spinifex, () => 0);
ok('the motocross track is a proper one', MX.len > 600 && MX.len < 1100 && MX.jumps.length >= 7 && MX.w >= 4, [MX.len, MX.jumps.length]);
ok('the bush loop is longer, narrow and left as it lies', TR.len > MX.len && TR.flat && TR.top === 0 && TR.w < 3, TR.len);
{ let bad = []; for (const j of MX.jumps) { if (j.s < 0 || j.s + j.len > MX.len) bad.push(['past the line', j.s]); for (const o of MX.jumps) if (o !== j && o.s < j.s + j.len + 6 && j.s < o.s + o.len + 6) bad.push(['too close', j.s, o.s]); if (j.lip !== null) for (let s = j.s - 8; s < j.lip + 2; s += 2) if (Math.abs(MX.k[Math.round(s / MX.ds)]) > 0.03) { bad.push(['run-up in a corner', j.s, s]); break; } } ok('every jump has a straight run-up and room round it', bad.length === 0, bad); }
{ let m = 1e9; for (let i = 0; i < MX.n; i += 6) for (let j = i + 90; j < MX.n; j += 6) { if (MX.n - j + i < 90) continue; m = Math.min(m, Math.hypot(MX.x[i] - MX.x[j], MX.z[i] - MX.z[j])); } ok('the track never runs over itself', m > MX.w * 2 + 5, m); }
{ let m = 0; for (let i = 0; i < MX.n; i++) m = Math.max(m, Math.abs(MX.k[i])); ok('no corner is tighter than a bike can take', 1 / m > 6, 1 / m); }

// ---- the locals ------------------------------------------------------------------------------------------------------------
{ const O = (skill, top = 28, acc = 7) => ({ skill, top, acc }), t = [0.1, 0.4, 0.7, 0.95].map(s => Mx.lapTime(MX, O(s)));
  ok('the better the rider, the quicker the lap', t[0] > t[1] && t[1] > t[2] && t[2] > t[3], t); ok('a small bike is slower than a big one', Mx.lapTime(MX, O(0.6, 17, 3.6)) > Mx.lapTime(MX, O(0.6, 31, 7.5)));
  ok('lap times are lap times', t[3] > 40 && t[0] < 120, t); ok('the same rider does the same lap', Mx.lapTime(MX, O(0.5)) === Mx.lapTime(MX, O(0.5)));
  const P = Mx.pace(MX, 0.9, 30, 7.5), Q = Mx.pace(MX, 0.2, 30, 7.5), d = MX.jumps.find(j => j.kind === 'double'), i = Math.round(d.lip / MX.ds); ok('a good rider goes fast enough to clear the double, a learner rolls it', P[i] > Math.sqrt(9.81 * d.clear) && Q[i] < 7.6, [P[i], Q[i]]);
  let br = 0; for (let k = 0; k < MX.n; k++) br = Math.max(br, (P[k] * P[k] - P[(k + 1) % MX.n] * P[(k + 1) % MX.n]) / 2 / MX.ds); ok('nobody brakes harder than a dirt bike can', br < 6.2, br);
  const A = Mx.rider(MX, O(0.9, 31, 7.5)), B = Mx.rider(MX, O(0.9, 31, 7.5)); for (let k = 0; k < 120; k++) Mx.ride(A, 1 / 60); ok('they wait for the gate', A.s === 0 && A.v === 0); A.go = B.go = true;
  let air = 0, drop = 0, lat = 0; for (let k = 0; k < 60 * 60; k++) { Mx.ride(A, 1 / 60); Mx.ride(B, 1 / 60, 1); if (A.air) air = Math.max(air, A.air); drop = Math.min(drop, A.y - Mx.level(MX, A.s)); lat = Math.max(lat, Math.abs(A.lat)); }
  ok('they fly over the big jumps', air > 0.6, air); ok('and never through the ground', drop > -0.01, drop); ok('and stay on the track', lat < MX.w, lat); ok('someone in the way holds them up', B.s < A.s - 60, [A.s, B.s]); ok('a lap is counted every time round', A.lap === Math.floor(A.s / MX.len) && A.lap >= 1, [A.lap, A.s]); }

// ---- the boards against the riders ------------------------------------------------------------------------------------------
{ const K = C.comps; for (const id of ['mxOpen', 'joeyCup', 'spinifex']) { const L = K[id].locals; ok(id + ': the board is in order and somebody holds it', L.length >= 4 && L.every((l, i) => !i || l.time > L[i - 1].time), L.map(l => l.time)); ok(id + ': every racer has a bike that is in the shop', (K[id].racers || []).every(r => C.bikes[r.bike] && r.skill > 0 && r.skill <= 1)); }
  ok('the Joey Cup is for Joeys', K.joeyCup.bikes.join() === 'joey' && K.joeyCup.racers.every(r => r.bike === 'joey')); ok('and its riders take it easy', Math.max(...K.joeyCup.racers.map(r => r.skill)) < Math.min(...K.mxOpen.racers.map(r => r.skill)) + 0.01, [K.joeyCup.racers.map(r => r.skill), K.mxOpen.racers.map(r => r.skill)]);
  ok('a race is a sensible number of laps', cfg.mxLapsJunior.value >= 1 && cfg.mxLapsJunior.value <= 3); }

console.log(runs + ' checks, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
