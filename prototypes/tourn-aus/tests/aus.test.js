// PROTOTYPE - NOT FOR PRODUCTION
// Unit tests for aus.js (the real continent): run with `node tests/aus.test.js` from the game's folder.
// No framework, no browser, no files: the height grids here are small synthetic ones made by the fixtures below,
// packed the same way tools/pack-dem.py packs (value 0 = sea, else round((h + 100) / scale) + 1, then the
// left + up - up-left predictor's residual mod 65536).
'use strict';
global.window = {};
require('../geo.js');
global.Geo = window.Geo;
let fails = 0, runs = 0;
function ok(name, cond, info) { runs++; if (!cond) { fails++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); } }
function near(name, got, want, tol) { ok(name + ' (' + want + ' +- ' + tol + ')', Math.abs(got - want) <= tol, got); }
/** A fresh copy of the module: aus.js keeps its grids in module state, so each block starts clean. */
function fresh() { delete require.cache[require.resolve('../aus.js')]; return require('../aus.js'); }

// ---- fixtures ----------------------------------------------------------------------------------------
/** Encodes heights (null = sea) the way pack-dem.py does. */
function encode(hs, scale) { return Uint16Array.from(hs, h => h === null ? 0 : Math.round((h + 100) / scale) + 1); }
/** The packer's residual: v - (left + up - up-left), mod 65536. */
function residual(v, w, h) {
  const r = new Uint16Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = y * w + x, a = x ? v[o - 1] : 0, u = y ? v[o - w] : 0, c = x && y ? v[o - w - 1] : 0;
    r[o] = (v[o] - a - u + c) & 0xffff;
  }
  return r;
}
/** A grid meta like a pack's: first sample's centre at (lat0, lon0), step degrees, offset -100 m. */
function meta(id, w, h, lat0, lon0, step, scale) { return { id, w, h, lat0, lon0, step, scale, offset: -100 }; }
/** A tilted plane of heights: h = a + bx * column + by * row (m). */
function plane(w, h, a, bx, by) { const out = []; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) out.push(a + bx * i + by * j); return out; }
/** A ground point like the one groundAt fills, with overrides. */
function pt(over) { return Object.assign({ lat: -25, lon: 133, h: 300, base: 300, slope: 0.01, sea: false, rain: 0.1, dune: 0, ridge: 0, ckm: 500, rock: 0, beach: 0 }, over); }

// ---- the packer's predictor round trip -------------------------------------------------------------------
{
  const A = fresh(), w = 13, h = 9;
  const hs = plane(w, h, 50, 7.3, -3.1).map((v, k) => (k % 17 === 0 ? null : v + (k % 5) * 0.75));
  const v = encode(hs, 0.25), back = A.unpredict(residual(v, w, h), w, h);
  ok('unpredict undoes the packer predictor exactly', back.every((x, k) => x === v[k]), Array.from(back.slice(0, 5)));
  const big = encode(plane(4, 4, 2100, 600, 600), 0.25);   // values near the u16 top: the mod-65536 wrap must hold
  ok('unpredict survives the mod 65536 wrap', A.unpredict(residual(big, 4, 4), 4, 4).every((x, k) => x === big[k]));
}

// ---- sampling: through the nodes, coarse under fine, sea and the land floor ---------------------------------
{
  const A = fresh(), w = 21, h = 21, step = 0.01, lat0 = -20, lon0 = 120;
  const hs = plane(w, h, 100, 4, -2);
  const g = A.addGrid(meta('t', w, h, lat0, lon0, step, 0.25), encode(hs, 0.25));
  for (const [i, j] of [[3, 4], [10, 10], [17, 2]]) near('sampleGrid passes through node ' + i + ',' + j, A.sampleGrid(g, lat0 - j * step, lon0 + i * step), hs[j * w + i], 0.13);
  near('sampleGrid is linear on a plane between nodes', A.sampleGrid(g, lat0 - 10.5 * step, lon0 + 6.5 * step), 100 + 4 * 6.5 - 2 * 10.5, 0.2);
  near('heightLL deep inside a lone grid is that grid', A.heightLL(lat0 - 10 * step, lon0 + 10 * step), 100 + 40 - 20, 0.13);
}
{
  const A = fresh();
  A.addGrid(meta('coarse', 41, 41, -20, 120, 0.01, 1), encode(plane(41, 41, 500, 0, 0), 1));          // 500 m everywhere
  A.addGrid(meta('fine', 41, 41, -20.1, 120.1, 0.005, 0.25), encode(plane(41, 41, 300, 0, 0), 0.25)); // 300 m in a smaller box
  ok('grids are kept finest first', A.grids[0].id === 'fine' && A.grids[1].id === 'coarse', A.grids.map(g => g.id));
  near('inside the fine grid the fine heights win', A.heightLL(-20.2, 120.2), 300, 0.2);
  near('outside the fine grid the coarse heights stand', A.heightLL(-20.35, 120.35), 500, 0.6);
  const edge = A.heightLL(-20.2, 120.1 + 0.005 * 4);   // 4 cells in from the fine grid's west edge: in its fade
  ok('at the fine grid edge the two blend', edge > 310 && edge < 490, edge);
}
{
  const A = fresh(), w = 41, h = 41;   // big enough that the test points sit well inside the grid's edge fade
  const hs = plane(w, h, -20, 0, 0).map((v, k) => (k % w < 20 ? null : v));   // west half sea, east half land below sea level
  A.addGrid(meta('s', w, h, -20, 120, 0.01, 0.25), encode(hs, 0.25));
  near('a sea cell sits on the sea floor', A.heightLL(-20.2, 120.1), -9, 0.01);
  near('land below sea level is held at the land floor', A.heightLL(-20.2, 120.3), 0.3, 0.01);
  ok('seaLL says sea over sea cells', A.seaLL(-20.2, 120.105) === true);
  ok('seaLL says land over land cells', A.seaLL(-20.2, 120.305) === false);
}

// ---- climate and dunes --------------------------------------------------------------------------------------
{
  const A = fresh();
  ok('the Top End coast is wet', A.rainAt(-12.5, 131, 10) > 0.6, A.rainAt(-12.5, 131, 10));
  ok('the centre is dry', A.rainAt(-25, 133, 800) < 0.2, A.rainAt(-25, 133, 800));
  ok('the Ningaloo coast stays dry', A.rainAt(-22.3, 113.8, 2) <= 0.3, A.rainAt(-22.3, 113.8, 2));
  ok('the Blue Mountains are wet', A.rainAt(-33.7, 150.3, 60) > 0.6, A.rainAt(-33.7, 150.3, 60));
  ok('Tasmania is wet', A.rainAt(-42, 146, 50) >= 0.9, A.rainAt(-42, 146, 50));
  let inRange = true; for (let lat = -10; lat > -44; lat -= 3.3) for (let lon = 113; lon < 154; lon += 4.1) for (const c of [0, 100, 900]) { const r = A.rainAt(lat, lon, c); if (!(r >= 0 && r <= 1)) inRange = false; }
  ok('rain stays in 0..1 everywhere', inRange);
  near('the Simpson Desert is a dunefield', A.dunefield(-25.8, 137.4), 1, 1e-9);
  near('Sydney is not', A.dunefield(-33.87, 151.2), 0, 1e-9);
}

// ---- surfaces, layer weights, tints, plants -----------------------------------------------------------------
{
  const A = fresh();
  ok('sea is water', A.surfaceOf(pt({ sea: true })) === 'water');
  ok('a low beach is wet sand', A.surfaceOf(pt({ beach: 0.9, h: 0.5 })) === 'wetsand');
  ok('a higher beach is soft sand', A.surfaceOf(pt({ beach: 0.9, h: 2 })) === 'sand');
  ok('steep ground is rock', A.surfaceOf(pt({ rock: 0.8 })) === 'rock');
  ok('a dune is sand', A.surfaceOf(pt({ dune: 0.6 })) === 'sand');
  ok('wet country is grass', A.surfaceOf(pt({ rain: 0.7 })) === 'grass');
  ok('dry country is dirt', A.surfaceOf(pt({ rain: 0.1 })) === 'dirt');
  ok('the layer order is world.js\'s', A.LAYERS.join() === 'pindan,rock,sand,wetsand,grass,mud,gravel,creekbed');
  const w = new Float32Array(8), sum = a => a.reduce((s, v) => s + v, 0);
  for (const [name, p] of [['dry', pt({})], ['wet', pt({ rain: 0.9 })], ['dune crest', pt({ dune: 1, ridge: 1 })], ['rocky', pt({ rock: 0.7 })], ['beach', pt({ beach: 0.9, h: 2 })]]) {
    A.weightsOf(p, 1234.5, -987.25, w); near('layer weights sum to 1 on ' + name + ' ground', sum(w), 1, 1e-5);
    ok('layer weights are never negative on ' + name + ' ground', w.every(v => v >= 0), Array.from(w));
  }
  A.weightsOf(pt({ rock: 0.9 }), 10, 10, w); ok('rocky ground is mostly the rock layer', w[1] > 0.85, Array.from(w));
  A.weightsOf(pt({ dune: 1, ridge: 1, lat: -25.9 }), 10, 10, w); ok('an inland dune crest is all sand: pale sand and red pindan', w[0] + w[2] > 0.99 && w[0] > 0.5 && w[2] > 0.3, Array.from(w));
  A.weightsOf(pt({ dune: 1, ridge: 1, lat: -35 }), 10, 10, w); ok('a southern dune crest is pale sand', w[2] > 0.9, Array.from(w));
  A.weightsOf(pt({ rain: 0.95 }), 10, 10, w); ok('wet ground hides most of the red soil', w[0] < 0.35 && w[4] > 0.6, Array.from(w));
  // under a city's paving and along a main street: grey crushed rock, right up to the asphalt; in the suburbs, not
  const G = [0.34, 0.134, 0.07];   // the gravel photograph's average, linear
  for (const [name, over, grey] of [['between a city\'s paving', { built: 1, paved: 0.85, road: 0 }, true], ['on a main street\'s road shoulder', { built: 1, paved: 0.6, road: 1, roadCls: 'bitumen' }, true], ['on a highway shoulder out of town', { built: 0, paved: 0, road: 1, roadCls: 'bitumen' }, false]]) {
    A.weightsOf(pt(over), 10, 10, w); const k = A.tintOf(pt(over), [0, 0, 0]), c = G.map((v, i) => v * k[i]), sat = (Math.max(...c) - Math.min(...c)) / Math.max(...c);
    ok('the gravel ' + name + (grey ? ' is grey' : ' stays red'), w[6] > 0.6 && (grey ? w[6] > 0.95 && sat < 0.15 : sat > 0.5), [w[6], c]);
  }
  const wetSea = A.weightsOf(pt({ sea: true, h: -5 }), 10, 10, w); ok('the sea floor is sand and wet sand, and wet', wetSea === 1 && Math.abs(w[2] - 0.6) < 1e-6 && Math.abs(w[3] - 0.4) < 1e-6);
  const t = A.tintOf(pt({}), [0, 0, 0]); ok('dry red country is untinted', t.every(v => Math.abs(v - 1) < 1e-9), t);
  const tw = A.tintOf(pt({ rain: 0.95 }), [0, 0, 0]); ok('the wet country is tinted green', tw[1] > tw[0] && tw[1] > tw[2], tw);
  const one = new Float32Array(8); one[2] = 1;
  const means = [[0.1, 0.1, 0.1], [0.2, 0.2, 0.2], [0.5, 0.4, 0.3], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const c = A.mixMeans(means, one, [2, 1, 0.5], false); ok('a far colour is the layer mean times the tint', Math.abs(c[0] - 1) < 1e-9 && Math.abs(c[1] - 0.4) < 1e-9 && Math.abs(c[2] - 0.15) < 1e-9, c);
  ok('wet forest hides most of the ground from afar', A.treeCover(pt({ rain: 0.95 })) > 0.7, A.treeCover(pt({ rain: 0.95 })));
  ok('the desert hides almost none', A.treeCover(pt({ rain: 0.1 })) < 0.1 && A.treeCover(pt({ sea: true })) === 0);
  ok('nothing grows in the sea', A.plantOf(pt({ sea: true }), 0.01) === null);
  ok('spinifex on the dry plains', A.plantOf(pt({ rain: 0.1 }), 0.1) === 'spinifex');
  ok('gums in the wet forest', A.plantOf(pt({ rain: 0.9 }), 0.3) === 'gum');
  ok('dune crests stay bare', A.plantOf(pt({ dune: 1, ridge: 0.9 }), 0.5) === null);
  ok('no gums on the dry Ningaloo coast', [0.05, 0.15, 0.3, 0.33, 0.35, 0.5, 0.8].every(r => A.plantOf(pt({ rain: 0.3 }), r) !== 'gum'));
}

// ---- the layers' wrapped ground position ----------------------------------------------------------------------
{
  const A = fresh();
  ok('wrapTP leaves the 4 km map as it is', [-2048, -1210.5, 0, 917.25, 2047.9].every(x => Math.abs(A.wrapTP(x) - x) < 1e-9));
  ok('wrapTP repeats every 7168 m', [-90000, -3000, 5000, 2000000].every(x => Math.abs(A.wrapTP(x + 7168) - A.wrapTP(x)) < 1e-6));
  let mid = true; for (let k = -40000; k < 40000; k++) { const x0 = k * 128, a = A.wrapTP(x0); if (a + 128 > 3584 + 1e-9 || a < -3584) mid = false; }
  ok('no 128 m or 256 m tile wraps in its middle', mid);
}

// ---- the terrain quadtree ---------------------------------------------------------------------------------------
{
  const A = fresh(), px = 1000.5, pz = -700.25, view = 9000;
  const L = A.leaves(px, pz, [], view, 1.1);
  ok('every leaf is within the view', L.every(t => t.d <= view), L.filter(t => t.d > view).length);
  ok('leaves run from 128 m to the root size', L.every(t => t.size >= 128 && t.size <= 32768 && Math.log2(t.size) % 1 === 0));
  const under = L.filter(t => px >= t.x0 && px < t.x0 + t.size && pz >= t.z0 && pz < t.z0 + t.size);
  ok('the leaf under the player is the finest', under.length === 1 && under[0].size === 128, under);
  let overlaps = 0;
  for (let k = 0; k < 400; k++) {
    const x = px + (k % 20 - 10) * 437.1, z = pz + (Math.floor(k / 20) - 10) * 391.7;
    const n = L.filter(t => x >= t.x0 && x < t.x0 + t.size && z >= t.z0 && z < t.z0 + t.size).length;
    if (n > 1) overlaps++;
  }
  ok('no two leaves overlap', overlaps === 0, overlaps);
  ok('a finer split makes more tiles', A.leaves(px, pz, [], view, 1.6).length > L.length);
}

// ---- the hand-built map's place in Australia ------------------------------------------------------------------
{
  const A = fresh(), g = A.toGeoHero(0, 0);
  near('the map centre is on the Ningaloo coast (latitude)', g.lat, -22.27, 0.01);
  near('the map centre is on the Ningaloo coast (longitude)', g.lon, 113.84, 0.01);
  for (const [x, z] of [[0, 0], [-1210, 1500], [250000, -90000]]) {
    const ll = A.toGeoHero(x, z), b = A.toHero(ll.lat, ll.lon);
    near('hero frame round trip x at ' + x + ',' + z, b.x, x, 0.001); near('hero frame round trip z at ' + x + ',' + z, b.z, z, 0.001);
  }
  const u = A.toHero(-25.3444, 131.0369);   // Uluru
  ok('Uluru is east and south of the map, about 1800 km away', u.x > 1.6e6 && u.z > 0 && Math.hypot(u.x, u.z) > 1.7e6 && Math.hypot(u.x, u.z) < 1.9e6, u);
}

// ---- the building queue: a job half built, dropped, and asked for again ---------------------------------
{
  const A = fresh(), made = [], done = []; let t = 0; const now = () => t++;
  function* make(j) { for (let i = 0; i < 3; i++) yield; j.mesh = 'built'; }
  const mk = j => { made.push(j.id); return make(j); }, fin = j => done.push([j.id, j.mesh]);
  const first = { key: 'a', id: 1 }, again = { key: 'a', id: 2 }, other = { key: 'b', id: 3 };
  A.work([first], mk, fin, 3, now); ok('time runs out: half built, nothing handed over', made.length === 1 && done.length === 0, [made, done]);
  A.work([again, other], mk, fin, 100, now);
  ok('the new job of the same name is built itself, not handed over empty', JSON.stringify(done) === '[[2,"built"],[3,"built"]]', done);
  const q = [{ key: 'c', id: 4 }]; for (let i = 0; i < 9 && q.length; i++) A.work(q, mk, fin, 2, now);
  ok('a job left waiting carries on where it was', !q.length && made.filter(i => i === 4).length === 1 && done[2][1] === 'built', [made, done]);
}

console.log((fails ? 'FAILED ' : 'ok ') + (runs - fails) + '/' + runs + ' aus checks');
process.exit(fails ? 1 : 0);
