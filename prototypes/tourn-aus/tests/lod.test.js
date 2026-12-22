// PROTOTYPE - NOT FOR PRODUCTION
// Unit tests for lod.js (the bush's cheaper stand-ins): run with `node tests/lod.test.js` from the game's folder.
// No framework, no browser: the meshes here are fixtures made in the test (a dense sphere, a two-patch quad).
'use strict';
const L = require('../lod.js');
let fails = 0, runs = 0;
function ok(name, cond, info) { runs++; if (!cond) { fails++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); } }

// ---- fixtures ------------------------------------------------------------------------------------------------
/** A UV sphere of radius r on a stalk-free base at y = 0: rings x segments quads, indexed, with normals and uvs. */
function sphere(r, rings, segs) {
  const pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= segs; j++) {
    const th = Math.PI * i / rings, ph = 2 * Math.PI * j / segs, nx = Math.sin(th) * Math.cos(ph), ny = Math.cos(th), nz = Math.sin(th) * Math.sin(ph);
    pos.push(nx * r, r + ny * r, nz * r); nor.push(nx, ny, nz); uv.push(j / segs, i / rings);
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a = i * (segs + 1) + j, b = a + segs + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), uv: Float32Array.from(uv), idx: Uint32Array.from(idx) };
}
const bounds = (pos) => { const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], pos[i + k]); b[k + 3] = Math.max(b[k + 3], pos[i + k]); } return b; };

// ---- clustering -----------------------------------------------------------------------------------------------
{
  const s = sphere(2, 40, 60), tris = s.idx.length / 3;
  const r = L.cluster(s.pos, s.nor, s.uv, s.idx, 8);
  ok('clustering a dense sphere keeps a small share of its triangles', r.tris > 20 && r.tris < tris * 0.25, [r.tris, tris]);
  let degenerate = 0, outOfRange = 0;
  for (let t = 0; t < r.idx.length; t += 3) { const a = r.idx[t], b = r.idx[t + 1], c = r.idx[t + 2]; if (a === b || b === c || a === c) degenerate++; if (Math.max(a, b, c) >= r.verts) outOfRange++; }
  ok('no triangle collapses to a line or a point', degenerate === 0, degenerate);
  ok('every index names a vertex', outOfRange === 0, outOfRange);
  const b0 = bounds(s.pos), b1 = bounds(r.pos);
  ok('the simplified sphere keeps its size (within a cell)', b1.every((v, k) => Math.abs(v - b0[k]) < 4 / 8 + 1e-6), [b0, b1]);
  let unit = true; for (let i = 0; i < r.nor.length; i += 3) if (Math.abs(Math.hypot(r.nor[i], r.nor[i + 1], r.nor[i + 2]) - 1) > 1e-4) unit = false;
  ok('its normals are unit length', unit);
  const again = L.cluster(s.pos, s.nor, s.uv, s.idx, 8);
  ok('clustering is the same every time', again.tris === r.tris && again.idx.every((v, i) => v === r.idx[i]));
  const fine = L.cluster(s.pos, s.nor, s.uv, s.idx, 24);
  ok('finer cells keep more triangles', fine.tris > r.tris, [fine.tris, r.tris]);
}
{
  // two patches of the texture laid on the same spot: a seam in the atlas, which must not be welded across
  const pos = Float32Array.from([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 0, 0, 1, 1, 0]);
  const uv = Float32Array.from([0.05, 0.05, 0.1, 0.05, 0.1, 0.1, 0.85, 0.85, 0.9, 0.85, 0.9, 0.9]);
  const r = L.cluster(pos, null, uv, null, 1);
  let lowU = false, highU = false; for (let i = 0; i < r.verts; i++) { if (r.uv[i * 2] < 0.5) lowU = true; if (r.uv[i * 2] > 0.5) highU = true; }
  ok('vertices from different patches of the texture stay apart', lowU && highU && r.verts >= 2, Array.from(r.uv));
  const welded = L.cluster(pos, null, null, null, 1);
  ok('without a texture the two copies weld into one triangle', welded.tris === 1, welded.tris);
}
{
  // the same triangle twice (one of each winding) is kept once
  const pos = Float32Array.from([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const r = L.cluster(pos, null, null, Uint32Array.from([0, 1, 2, 0, 2, 1]), 64);
  ok('a triangle drawn twice is kept once', r.tris === 1, r.tris);
}

{
  // the simplified model keeps every vertex's texture place within its own 1/8 patch of the atlas: an averaged uv
  // that wandered across patches is what turned the mid trees into chrome-like blotches
  // two leaf sheets on the same spot (a grid of 12 x 12 quads each), painted from two islands far apart in the atlas
  const grid = (u0) => { const pos = [], uv = [], idx = [], N = 12;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { pos.push(i / N, j / N, 0); uv.push(u0 + 0.1 * i / N, u0 + 0.1 * j / N); }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; idx.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); }
    return { pos, uv, idx }; };
  const g1 = grid(0.05), g2 = grid(0.8), off = g1.pos.length / 3;
  const s = { pos: Float32Array.from([...g1.pos, ...g2.pos]), nor: null, uv: Float32Array.from([...g1.uv, ...g2.uv]), idx: Uint32Array.from([...g1.idx, ...g2.idx.map(i => i + off)]) };
  const r = L.decimate(s.pos, s.nor, s.uv, s.idx, Math.round(s.idx.length / 3 * 0.15));
  const patches = new Set(); for (let i = 0; i < s.uv.length; i += 2) patches.add(Math.floor(s.uv[i] * 8) + ',' + Math.floor(s.uv[i + 1] * 8));
  let stray = 0; for (let i = 0; i < r.uv.length; i += 2) if (!patches.has(Math.floor(r.uv[i] * 8) + ',' + Math.floor(r.uv[i + 1] * 8))) stray++;
  ok('simplified texture places stay inside the atlas patches they came from', stray === 0, stray);
}

{
  const s = sphere(2, 40, 60), r = L.cluster(s.pos, s.nor, null, s.idx, 6);   // no uvs: its pole merges with the rings above it
  ok('a simplified plant still stands on the ground (its lowest point stays put)', Math.abs(bounds(r.pos)[1] - bounds(s.pos)[1]) < 1e-6, [bounds(r.pos)[1], bounds(s.pos)[1]]);
}

// ---- decimate to a budget -------------------------------------------------------------------------------------
{
  const s = sphere(3, 50, 70), tris = s.idx.length / 3;
  for (const share of [0.1, 0.2, 0.35]) {
    const target = Math.round(tris * share), r = L.decimate(s.pos, s.nor, s.uv, s.idx, target);
    ok(`decimating to ${share * 100}% stays within the budget`, r.tris <= target, [r.tris, target]);
    ok(`and uses a fair part of it (${share * 100}%)`, r.tris >= target * 0.4, [r.tris, target]);
  }
}

// ---- thinning the leaves --------------------------------------------------------------------------------------
/** A tree fixture: a trunk (an open box 0.6 m square, 6 m tall, 4 x 24 quads) and 300 loose leaves (0.3 m quads
 *  scattered by a fixed formula over a crown from 3.5 to 7 m), each its own part, as a ForgeGUI gum is made. */
function tree() {
  const pos = [], nor = [], uv = [], idx = [];
  const quad = (a, b, c, d, n, u0) => { const v = pos.length / 3; for (const p of [a, b, c, d]) pos.push(...p); for (let k = 0; k < 4; k++) nor.push(...n); uv.push(u0, 0.1, u0 + 0.1, 0.1, u0 + 0.1, 0.2, u0, 0.2); idx.push(v, v + 1, v + 2, v, v + 2, v + 3); };
  const sides = [[[-0.3, -0.3], [0.3, -0.3], [0, 0, -1]], [[0.3, -0.3], [0.3, 0.3], [1, 0, 0]], [[0.3, 0.3], [-0.3, 0.3], [0, 0, 1]], [[-0.3, 0.3], [-0.3, -0.3], [-1, 0, 0]]];
  for (const [p0, p1, n] of sides) for (let k = 0; k < 24; k++) { const y0 = k * 0.25, y1 = y0 + 0.25; quad([p0[0], y0, p0[1]], [p1[0], y0, p1[1]], [p1[0], y1, p1[1]], [p0[0], y1, p0[1]], n, 0.05); }
  for (let k = 0; k < 300; k++) {
    const a = k * 2.399, r = 0.4 + 2.2 * ((k * 0.618) % 1), cx = Math.cos(a) * r, cz = Math.sin(a) * r, cy = 3.5 + 3.5 * ((k * 0.381) % 1);
    quad([cx - 0.15, cy - 0.15, cz], [cx + 0.15, cy - 0.15, cz], [cx + 0.15, cy + 0.15, cz], [cx - 0.15, cy + 0.15, cz], [0, 0, 1], 0.6);
  }
  return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), uv: Float32Array.from(uv), idx: Uint32Array.from(idx) };
}
/** Total area of the triangles whose vertices all lie above y (the crown, for the fixture). */
function areaAbove(m, y) {
  let A = 0; const P = m.pos, I = m.idx;
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [I[t], I[t + 1], I[t + 2]].map(i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]);
    if (a[1] <= y || b[1] <= y || c[1] <= y) continue;
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    A += Math.hypot(e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]) / 2;
  }
  return A;
}
{
  const t = tree(), tris = t.idx.length / 3, target = Math.round(tris * 0.25);
  const r = L.thin(t.pos, t.nor, t.uv, t.idx, target);
  ok('thinning a tree stays within its budget', r.tris <= target, [r.tris, target]);
  ok('and keeps a fair part of it', r.tris >= target * 0.5, [r.tris, target]);
  const leafArea = areaAbove(t, 6.01) , keptArea = areaAbove(r, 6.01);
  // leaves above the trunk's top: the kept ones, grown, cover about what all of them did
  ok('the thinned crown covers about as much as the full one', keptArea > leafArea * 0.7 && keptArea < leafArea * 1.4, [keptArea, leafArea]);
  const b0 = bounds(t.pos), b1 = bounds(r.pos);
  ok('the thinned tree is about the same size', b1.every((v, k) => Math.abs(v - b0[k]) < 0.6), [b0, b1]);
  ok('the trunk is still there, from the ground up', r.pos.some((v, i) => i % 3 === 1 && v < 0.01) && areaAbove(r, -1) - areaAbove(r, 3.4) > 1, areaAbove(r, -1) - areaAbove(r, 3.4));
  const again = L.thin(t.pos, t.nor, t.uv, t.idx, target);
  ok('thinning is the same every time', again.tris === r.tris && again.pos.every((v, i) => v === r.pos[i]));
  ok('its uvs stay those of the leaves and the bark', r.uv.every(v => v >= 0.05 - 1e-6 && v <= 0.7 + 1e-6));
  let degenerate = 0; for (let k = 0; k < r.idx.length; k += 3) if (r.idx[k] === r.idx[k + 1] || r.idx[k + 1] === r.idx[k + 2] || r.idx[k] === r.idx[k + 2]) degenerate++;
  ok('no thinned triangle collapses', degenerate === 0, degenerate);
}
{
  // a clump of tall blades (spinifex): each blade as tall as the plant; thinned blades widen, they do not grow taller
  const pos = [], idx = [];
  for (let k = 0; k < 120; k++) { const a = k * 2.399, x = Math.cos(a) * 0.3, z = Math.sin(a) * 0.3, v = pos.length / 3;
    pos.push(x - 0.02, 0, z, x + 0.02, 0, z, x * 1.8, 0.75, z * 1.8); idx.push(v, v + 1, v + 2); }
  const m = { pos: Float32Array.from(pos), idx: Uint32Array.from(idx) }, r = L.thin(m.pos, null, null, m.idx, 40);
  const b0 = bounds(m.pos), b1 = bounds(r.pos);
  ok('thinned blades keep the clump its height', Math.abs(b1[4] - b0[4]) < 0.02 && b1[1] > -0.02, [b0, b1]);
  ok('and a clump of blades is thinned to its budget', r.tris <= 40 && r.tris >= 20, r.tris);
  // the same clump on a mound (a flat disc of 8 triangles across the whole clump, as the spinifex model has): the
  // mound is not a leaf, and must not be grown wider than the clump
  const disc = [], dv = pos.length / 3; disc.push(0, 0.01, 0); for (let k = 0; k < 8; k++) disc.push(Math.cos(k * Math.PI / 4) * 0.55, 0.01, Math.sin(k * Math.PI / 4) * 0.55);
  const di = []; for (let k = 0; k < 8; k++) di.push(dv, dv + 1 + (k + 1) % 8, dv + 1 + k);
  const m2 = { pos: Float32Array.from([...pos, ...disc]), idx: Uint32Array.from([...idx, ...di]) }, r2 = L.thin(m2.pos, null, null, m2.idx, 48);
  const bm = bounds(m2.pos), b2 = bounds(r2.pos);
  // (0.06 m of slack: a blade's foot, 4 cm wide, may itself widen)
  ok('a thinned clump keeps its spread: the mound is not grown like a leaf, nor the blades\' lean', b2[0] >= bm[0] - 0.06 && b2[3] <= bm[3] + 0.06 && b2[2] >= bm[2] - 0.06 && b2[5] <= bm[5] + 0.06, [bm, b2]);
}

// ---- crossed cards ----------------------------------------------------------------------------------------------
{
  const c = L.crossCards(4, 3, 10);
  ok('the far card is 8 triangles', c.tris === 8, c.tris);
  const b = bounds(c.pos);
  ok('the cards stand on the ground and are as tall as the plant', Math.abs(b[1]) < 1e-6 && Math.abs(b[4] - 10) < 1e-6, b);
  ok('the front card is as wide as the plant and the side card as deep', Math.abs(b[0] + 2) < 1e-6 && Math.abs(b[3] - 2) < 1e-6 && Math.abs(b[2] + 1.5) < 1e-6 && Math.abs(b[5] - 1.5) < 1e-6, b);
  let front = true, side = true;
  for (let i = 0; i < 8; i++) { const u = c.uv[i * 2]; if (u < -1e-6 || u > 0.5 + 1e-6) front = false; }
  for (let i = 8; i < 16; i++) { const u = c.uv[i * 2]; if (u < 0.5 - 1e-6 || u > 1 + 1e-6) side = false; }
  ok('the front card shows the left half of the picture', front);
  ok('the side card shows the right half', side);
  // every face points the way its normal leans (front faces +z, back faces -z, and so on), so none is lit from behind
  let facing = true;
  for (let t = 0; t < c.idx.length; t += 3) {
    const [a, bb, cc] = [c.idx[t], c.idx[t + 1], c.idx[t + 2]].map(i => [c.pos[i * 3], c.pos[i * 3 + 1], c.pos[i * 3 + 2]]);
    const e1 = [bb[0] - a[0], bb[1] - a[1], bb[2] - a[2]], e2 = [cc[0] - a[0], cc[1] - a[1], cc[2] - a[2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    if (Math.abs(n[1]) > 1e-6) facing = false;   // the cards are upright
    void n;
  }
  ok('the cards are upright', facing);
  // each face's normal is straight out of the side it faces (the baked normal map does the rest), so a card seen
  // from behind is lit as its own back face, not as the front
  let outward = true;
  for (let t = 0; t < c.idx.length; t += 3) {
    const [a, bb, cc] = [c.idx[t], c.idx[t + 1], c.idx[t + 2]].map(i => [c.pos[i * 3], c.pos[i * 3 + 1], c.pos[i * 3 + 2]]);
    const e1 = [bb[0] - a[0], bb[1] - a[1], bb[2] - a[2]], e2 = [cc[0] - a[0], cc[1] - a[1], cc[2] - a[2]];
    const fn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], fl = Math.hypot(...fn);
    for (const i of [c.idx[t], c.idx[t + 1], c.idx[t + 2]]) if ((c.nor[i * 3] * fn[0] + c.nor[i * 3 + 1] * fn[1] + c.nor[i * 3 + 2] * fn[2]) / fl < 0.999) outward = false;
  }
  ok('each face\'s normal points straight out of its own side', outward);
  // each card has a face each way
  const faceDirs = new Set();
  for (let t = 0; t < c.idx.length; t += 6) {
    const [a, bb, cc] = [c.idx[t], c.idx[t + 1], c.idx[t + 2]].map(i => [c.pos[i * 3], c.pos[i * 3 + 1], c.pos[i * 3 + 2]]);
    const e1 = [bb[0] - a[0], bb[1] - a[1], bb[2] - a[2]], e2 = [cc[0] - a[0], cc[1] - a[1], cc[2] - a[2]];
    const nx = e1[1] * e2[2] - e1[2] * e2[1], nz = e1[0] * e2[1] - e1[1] * e2[0];
    faceDirs.add(Math.abs(nx) > Math.abs(nz) ? (nx > 0 ? '+x' : '-x') : (nz > 0 ? '+z' : '-z'));
  }
  ok('the two cards face all four ways between them', faceDirs.size === 4, [...faceDirs]);
}

// ---- reading a model's vertices ----------------------------------------------------------------------------------
{
  // an interleaved attribute as glTF and three.js keep it: position, normal and uv share one array, 8 floats a vertex
  const verts = [[1, 2, 3], [4, 5, 6], [7, 8, 9]], data = new Float32Array(verts.length * 8);
  verts.forEach((v, i) => data.set([v[0], v[1], v[2], 0, 1, 0, i / 2, 1 - i / 2], i * 8));
  const view = (off) => ({ count: verts.length, array: data, getX: i => data[i * 8 + off], getY: i => data[i * 8 + off + 1], getZ: i => data[i * 8 + off + 2] });
  const geo = { attributes: { position: view(0), normal: view(3), uv: view(6) }, index: null };
  const a = L.arraysOf(geo);
  ok('an interleaved model reads as its own positions, not the shared array', a.pos.length === 9 && verts.flat().every((v, i) => a.pos[i] === v), Array.from(a.pos));
  ok('its normals and uvs come out packed too', a.nor[1] === 1 && a.nor.length === 9 && a.uv.length === 6 && a.uv[2] === 0.5, [Array.from(a.nor), Array.from(a.uv)]);
  ok('no index reads as none', a.idx === null);
}

console.log(fails ? `FAILED ${fails} of ${runs} lod tests` : `all ${runs} lod tests pass`);
process.exit(fails ? 1 : 0);
