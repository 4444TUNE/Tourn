// PROTOTYPE - NOT FOR PRODUCTION
// Unit tests for facades.js (how the towns' buildings are drawn): run with `node tests/facades.test.js` from the
// game's folder. No framework, no browser: three.js is a small stand-in, the ground a gentle slope.
'use strict';
global.THREE = {
  Color: class { setStyle(s) { const v = parseInt(s.slice(1), 16); if (!/^#[0-9a-f]{6}$/i.test(s)) throw new Error('colour ' + s); this.r = (v >> 16) / 255; this.g = (v >> 8 & 255) / 255; this.b = (v & 255) / 255; return this; } },
  BufferAttribute: class { constructor(a, n) { this.array = a; this.itemSize = n; } },
  BufferGeometry: class { constructor() { this.attributes = {}; this.groups = []; } setAttribute(k, v) { this.attributes[k] = v; } setIndex(i) { this.index = i; } addGroup(s, c, m) { this.groups.push({ start: s, count: c, materialIndex: m }); } computeBoundingSphere() {} },
  Mesh: class { constructor(g, m) { this.geometry = g; this.material = m; } },
};
const F = require('../facades.js'), T = require('../towns.js'), Roads = require('../roads.js');
let fails = 0, runs = 0;
function ok(name, cond, info) { runs++; if (!cond) { fails++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); } }

const toGame = (lat, lon) => ({ x: lon * 1000, z: -lat * 1000 }), slope = (x, z) => 20 + 0.02 * x + 0.03 * z;
const roads = Roads.create(4000, 1500); roads.init([{ id: 'h', name: 'Test Hwy', kind: 'highway', sealed: true, pts: [[0, -20], [0.004, 20]] }], toGame);
const env = { ground: (X, Z) => ({ h: slope(X, Z), sea: false, slope: 0.03, water: -Infinity }), roads, others: [], skip: null, opt: {}, toGame };
const plans = [T.plan({ id: 'ridge', name: 'Ridge', kind: 'town', state: 'WA', lat: 0.1, lon: 0 }, env), T.plan({ id: 'big', name: 'Big', kind: 'capital', state: 'WA', lat: 3, lon: 3 }, env)];
/** Every item of a plan with the ground under its corners, as towns.js's itemsOf fills it in. */
function items(pl, max = 1e9) {
  const out = [], first = { cbd: 0, mid: 1, main: 2 }, B = [...pl.blocks.values()].sort((p, q) => (first[p.zone] ?? 3) - (first[q.zone] ?? 3)); for (const bl of B) { for (const o of T.blockItems(pl, bl)) { let lo = 1e9, hi = -1e9; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) { const A = o.a + a * o.w / 2, B = o.b + b * o.d / 2, h = slope(pl.ox + A * pl.ux + B * pl.vx, pl.oz + A * pl.uz + B * pl.vz); lo = Math.min(lo, h); hi = Math.max(hi, h); } o.lo = lo; o.hi = hi; out.push(o); } if (out.length > max) break; } return out;
}
const draw = (pl, o, level) => { const b = F.Buf(pl.ox, pl.oz);
  if (level === 'near') { if (o.t === 'house') F.houseNear(b, pl, o, slope); else if (o.t === 'shop') F.shopNear(b, pl, o, slope); else if (o.t === 'tree') F.treeNear(b, pl, o, slope); }
  else { const d = level === 'detail'; if (o.t === 'office' || o.t === 'tower') F.office(b, pl, o, d); else if (o.t === 'slab') F.slab(b, pl, o, slope); else if (o.t === 'tree') F.tree(b, pl, o, slope); else if (o.t === 'fence') F.fence(b, pl, o); else if (o.t === 'carport') F.carport(b, pl, o, slope); else F[o.t](b, pl, o, d, slope); }
  return b.mesh('t', []); };
const tris = (m) => (m ? m.geometry.index.array.length / 3 : 0);
/** Goes over a mesh's faces: fn(corner points, their normals, their (u, v, layer), group). */
function faces(m, fn) {
  const g = m.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.aT.array, I = g.index.array;
  for (const gr of g.groups) for (let i = gr.start; i < gr.start + gr.count; i += 3) { const v = [I[i], I[i + 1], I[i + 2]], at = (A) => v.map(k => [A[k * 3], A[k * 3 + 1], A[k * 3 + 2]]); fn(at(P), at(N), at(U), gr.materialIndex); }
}

// ---- the layers ---------------------------------------------------------------------------------------------
ok('every layer has its own name, a size and a kind', new Set(F.LAYERS.map(l => l.id)).size === F.LAYERS.length && F.LAYERS.every(l => l.tile[0] > 0 && l.tile[1] > 0 && l.kind >= 0 && l.kind <= 3 && l.rough > 0 && l.rough <= 1));
ok('sixteen signs fill the sign layer, no two alike', F.SIGNS.length === 16 && new Set(F.SIGNS.map(s => s[0])).size === 16);
{ const seen = new Set(); let inside = true; for (let k = 0; k < 16; k++) { const [a, b, c, d] = F.signUV(k); seen.add(a.toFixed(2) + b.toFixed(2)); if (!(a >= 0 && b >= 0 && c <= 1 && d <= 1 && c > a && d > b)) inside = false; } ok('each sign has a place of its own in it', seen.size === 16 && inside); }

// ---- every building of a town and a city, at every level ------------------------------------------------------
const kinds = {}; let bad = { nan: 0, wind: 0, layer: 0, under: 0, down: 0 }, budget = {}, first = null;
for (const pl of plans) for (const o of items(pl, 9000)) for (const level of ['far', 'detail', 'near']) {
  const m = draw(pl, o, level); if (!m) continue; const k = o.t + ' ' + level; kinds[k] = (kinds[k] || 0) + 1; budget[k] = Math.max(budget[k] || 0, tris(m));
  if (kinds[k] > 220) continue;   // enough of each kind for the slow checks
  faces(m, (p, n, u, gi) => {
    if (![...p, ...n, ...u].every(v => v.every(Number.isFinite))) { bad.nan++; return; }
    const c = F.triNormal(p), area = Math.hypot(...[0, 1, 2].map(i => (p[1][i] - p[0][i]))) * Math.hypot(...[0, 1, 2].map(i => (p[2][i] - p[0][i])));
    const mean = [0, 1, 2].map(i => n[0][i] + n[1][i] + n[2][i]); if (area > 1e-6 && c[0] * mean[0] + c[1] * mean[1] + c[2] * mean[2] <= 0) { bad.wind++; first = first || [k, p.map(q => q.map(v => +v.toFixed(2)))]; }
    for (const t of u) { const L = Math.floor(t[2] + 0.02), f = t[2] - L; if (!(L >= 0 && L < F.LAYERS.length && (Math.abs(f) < 1e-3 || Math.abs(f - 0.25) < 1e-3))) bad.layer++; if (f > 0.1 && F.LAYERS[L].kind !== 1) bad.layer++; }
    if (gi === 1 && c[1] < 0.9) bad.down++;
  });
}
ok('houses, shops, towers and all that goes with them were drawn', ['house far', 'house detail', 'house near', 'shop detail', 'shop near', 'tower far', 'office far', 'garage detail', 'shed detail', 'fence detail', 'slab detail', 'tree detail', 'tree near', 'carport detail'].every(k => kinds[k] > 5), kinds);
ok('no face has a missing number', bad.nan === 0, bad.nan);
ok('every face is wound to face the way its light does', bad.wind === 0, [bad.wind, first]);
ok('every face names a layer that exists, and only glass is lit at night', bad.layer === 0, bad.layer);
ok('what is laid on the ground faces up', bad.down === 0, bad.down);
if (process.argv.includes('-v')) console.log(budget);
for (const [k, max] of [['house far', 30], ['house detail', 120], ['house near', 600], ['shop detail', 90], ['shop near', 150], ['tower far', 32], ['tower detail', 45], ['garage detail', 25], ['shed detail', 20], ['tree detail', 40], ['fence detail', 4]]) ok('a ' + k + ' costs at most ' + max + ' triangles', budget[k] <= max, budget[k]);

// ---- a house and its lot ----------------------------------------------------------------------------------------
{
  const pl = plans[0], houses = items(pl).filter(o => o.t === 'house' && o.set); let drive = 0, path = 0, out = 0, eaves = 0, same = 0, front = 0, checked = 0;
  for (const o of houses) {
    checked++; const fr = F.houseFrame(pl, o), ds = F.driveS(fr, o), m = draw(pl, o, 'near'), inv = (p) => { const x = p[0], z = p[2], a = x * pl.ux + z * pl.uz, b = x * pl.vx + z * pl.vz, k = fr.k; return fr.alongU ? { s: a - o.a, out: k * (b - o.b) - fr.hd } : { s: b - o.b, out: k * (a - o.a) - fr.hd }; };
    const lotMid = ds - Math.sign(ds) * (o.F / 2 - 1.9); let d0 = 0, p0 = 0, o0 = 0;
    if (m) faces(m, (p, n, u) => { for (const q of p) { const l = inv(q), g = slope(q[0] + pl.ox, q[2] + pl.oz); if (q[1] < g + 0.12) continue;
      if (l.out > 0.15 && Math.abs(l.s - ds) < 1.45) d0 = 1;
      if (l.out > 0.2 && l.out < o.set && Math.abs(l.s) < 0.6) p0 = 1;
      if (l.out > o.set || l.out < o.set - o.D || Math.abs(l.s - lotMid) > o.F / 2 + 0.05) o0 = 1; } });
    drive += d0; path += p0; out += o0;
    const A = draw(pl, o, 'detail').geometry, B = draw(pl, o, 'detail').geometry; if (JSON.stringify([...A.attributes.position.array]) === JSON.stringify([...B.attributes.position.array]) && JSON.stringify([...A.attributes.color.array]) === JSON.stringify([...B.attributes.color.array])) same++;
    // from below the eaves no sky shows between wall and roof: a lining at the wall's top reaches out past it all round
    let lined = [0, 0, 0, 0]; faces({ geometry: draw(pl, o, 'far').geometry }, (p, n) => { if (n[0][1] < -0.9) for (const q of p) { const l = inv(q); if (l.out > 0.3) lined[0] = 1; if (l.out < -fr.D - 0.3) lined[1] = 1; if (l.s > fr.hw + 0.3) lined[2] = 1; if (l.s < -fr.hw - 0.3) lined[3] = 1; } }); if (lined.every(Boolean)) eaves++;
    // its door faces the street
    let door = 0; faces({ geometry: draw(pl, o, 'detail').geometry }, (p, n, u) => { if (Math.floor(u[0][2] + 0.02) === F.ID.door && n[0][0] * fr.n[0] + n[0][2] * fr.n[2] > 0.99) door++; }); if (door === 2) front++;
  }
  ok('there are houses to look at', checked > 100, checked);
  ok('nothing close by stands on a driveway', drive === 0, drive); ok('nor in front of a door', path === 0, path); ok('nor outside its own lot', out === 0, out);
  ok('a house looks the same every time you pass', same === checked, [same, checked]); ok('its eaves are lined all round, so no sky shows through', eaves === checked, [eaves, checked]); ok('its door faces the street', front === checked, [front, checked]);
  const looks = new Set(houses.map(o => { const s = F.styleOf(o); return [s.wallL, s.roofL, s.gable, s.front, o.wall, o.roof].join(); })); ok('few houses in a town are alike', looks.size > houses.length * 0.6, [looks.size, houses.length]);
}
// ---- writing reads the right way round ---------------------------------------------------------------------------
{
  let mirrored = 0, upside = 0, signs = 0;
  for (const pl of plans) for (const o of items(pl, 4000)) { if (o.t !== 'shop') continue; faces(draw(pl, o, 'detail'), (p, n, u) => { if (Math.floor(u[0][2] + 0.02) !== F.ID.signs) return; signs++;
    const right = [n[0][2], 0, -n[0][0]];   // up x normal: to the right for someone facing the sign
    for (let i = 1; i < 3; i++) { const dx = (p[i][0] - p[0][0]) * right[0] + (p[i][2] - p[0][2]) * right[2], du = u[i][0] - u[0][0], dy = p[i][1] - p[0][1], dv = u[i][1] - u[0][1]; if (dx * du < -1e-9) mirrored++; if (dy * dv < -1e-9) upside++; } }); }
  ok('there are shop signs', signs > 20, signs); ok('no sign is mirrored', mirrored === 0, mirrored); ok('or upside down', upside === 0, upside);
}
console.log((fails ? 'FAILED ' + fails + ' of ' : 'all ') + runs + ' facades tests' + (fails ? '' : ' pass'));
process.exit(fails ? 1 : 0);
