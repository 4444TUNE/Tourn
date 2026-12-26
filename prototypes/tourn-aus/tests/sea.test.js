// PROTOTYPE - NOT FOR PRODUCTION
// Unit tests for sea.js (the waves, the seabed offshore, where the fish are): run with `node tests/sea.test.js` from the
// game's folder. No framework, no browser: only the pure parts, which the boats and the shader both use.
'use strict';
const Sea = require('../sea.js');
let fails = 0, runs = 0;
function ok(name, cond, info) { runs++; if (!cond) { fails++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); } }
const near = (a, b, e) => Math.abs(a - b) <= e;
/** The significant height of what at() gives: four standard deviations over a wide patch and a while. */
function measure(depth) { let s = 0, s2 = 0, n = 0; for (let i = 0; i < 9000; i++) { const h = Sea.at((i * 37.3) % 4000, (i * 91.7) % 4000, i * 0.37, depth).h; s += h; s2 += h * h; n++; } return 4 * Math.sqrt(s2 / n - (s / n) ** 2); }

// ---- waves ------------------------------------------------------------------------------------------------------
{ const H = []; for (const u of [0, 3.5, 8.5, 14]) { Sea.setWind(u); H.push(Sea.hs); ok('at ' + u + ' m/s the sea measures what it says', near(measure(), Sea.hs, 0.08 * Sea.hs + 0.02), [measure(), Sea.hs]); }
  ok('more wind, more sea', H[0] < H[1] && H[1] < H[2] && H[2] < H[3], H);
  ok('a normal morning is calm for a tinny, a storm is rough', H[1] < 0.45 && H[3] > 1.1 && H[3] < 2.5, H);
  ok('the words follow', Sea.describe(H[1]) === 'calm' && /rough/.test(Sea.describe(H[3])), [Sea.describe(H[1]), Sea.describe(H[3])]);
  Sea.setWind(60); ok('no wind makes it bigger than the game can handle', Sea.hs < 3, Sea.hs); }
{ Sea.setWind(12); const e = 1e-3; let worst = 0, wv = 0;
  for (let i = 0; i < 400; i++) { const x = i * 13.7, z = i * 7.1, t = i * 0.9, o = Object.assign({}, Sea.at(x, z, t)); worst = Math.max(worst, Math.abs((Sea.height(x + e, z, t) - Sea.height(x - e, z, t)) / 2 / e - o.sx), Math.abs((Sea.height(x, z + e, t) - Sea.height(x, z - e, t)) / 2 / e - o.sz)); wv = Math.max(wv, Math.abs((Sea.height(x, z, t + e) - Sea.height(x, z, t - e)) / 2 / e - o.v)); }
  ok('the slopes and the rise it reports are the slopes and the rise of the surface', worst < 1e-4 && wv < 1e-4, [worst, wv]);
  ok('no wave is steep enough to have broken', Sea.WAVES.reduce((a, w, i) => a + w.k * Sea.amps[i], 0) < 0.9); }
ok('nothing laps up the beach: flat at the edge, half gone by 2 m, whole past 4 m', Sea.at(10, 10, 3, 0).h === 0 && Sea.shoal(0) === 0 && near(Sea.shoal(2.025), 0.5, 0.02) && Sea.shoal(4) === 1 && Sea.shoal(-1) === 0);
ok('and the waves get smaller coming in', measure(1) < measure(2) && measure(2) < measure(4));
{ const g = Sea.glsl(); ok('the picture is drawn from the same six waves', Sea.WAVES.every(w => g.includes(w.kx.toFixed(6)) && g.includes(w.kz.toFixed(6)))); }

// ---- the seabed ------------------------------------------------------------------------------------------------
{ let reef = 0, n = 0, bad = 0, deepest = 0, shallowReef = 9; for (let x = -9000; x < 0; x += 61) for (let z = -3000; z < 3000; z += 67) { const d = Sea.bedDepth(x, z, 9.5), r = Sea.reefAt(x, z, d); n++; if (r > 0.32) { reef++; shallowReef = Math.min(shallowReef, d); } if (!(r >= 0 && r <= 1) || !(d > 0)) bad++; deepest = Math.max(deepest, d); }
  ok('reef is in patches: some of the bottom, not most of it', reef / n > 0.02 && reef / n < 0.35, reef / n);
  ok('it is deep past the drop-off, never bottomless', deepest > 25 && deepest < 75, deepest); ok('and never dry or nonsense', bad === 0, bad); ok('no reef rises to hole a boat out of deep water', shallowReef > 3, shallowReef); }
{ let same = true, jump = 0; for (let x = -4000; x < 0; x += 97) { for (const c of [-3, 0, 0.5, 1.1]) if (Math.abs(Sea.bedDepth(x, x * 0.3, c) - c) > 1e-9) same = false; let p = null; for (let c = 0; c < 12; c += 0.05) { const d = Sea.bedDepth(x, 50, c); if (p !== null) jump = Math.max(jump, Math.abs(d - p)); p = d; } }
  ok('the beach and the paddling water are left as they were', same); ok('the drop-off is steep but not a cliff', jump < 4, jump); }

// ---- fish ------------------------------------------------------------------------------------------------------------
{ const mark = [{ x: 500, z: 500, r: 46 }]; let lo = 9, hi = 0, sum = 0, n = 0; for (let i = 0; i < 3000; i++) { const k = Sea.fishAt(i * 31, i * 17, 20, i * 0.1); lo = Math.min(lo, k); hi = Math.max(hi, k); sum += k; n++; }
  ok('there are always some fish and never too many', lo > 0 && hi <= 1.5 && sum / n > 0.15 && sum / n < 0.9, [lo, hi, sum / n]);
  ok('a FAD holds them wherever the schools are', [0, 5, 11, 23].every(t => Sea.fishAt(505, 498, 36, t, mark) >= 1.2)); ok('and lets go of them further off', Sea.fishAt(500 + 46 * 1.7, 500, 36, 5, mark) === Sea.fishAt(500 + 46 * 1.7, 500, 36, 5)); ok('none on dry sand', Sea.fishAt(500, 500, 0.4, 5, mark) === 0); }

console.log(fails ? fails + ' of ' + runs + ' FAILED' : 'all ' + runs + ' passed'); process.exit(fails ? 1 : 0);
