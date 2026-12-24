// PROTOTYPE - NOT FOR PRODUCTION
// Unit tests for bodies.js (the code-drawn vehicle bodies) and the parts of vehicle.js that bend and place them: run with
// `node tests/bodies.test.js` from the game's folder. No framework, no browser: three.js runs in a Node context.
'use strict';
const load = require('./vehicle-ctx.js'), vm = require('vm');
const ctx = load(['damage.js', 'bodies.js', 'vehicle.js']); vm.runInContext('this.Bodies = Bodies; this.Damage = typeof Damage !== "undefined" ? Damage : undefined;', ctx);
const { THREE, Bodies, Vehicle, Damage, CATALOGUE } = ctx, IDS = ['banjo', 'troopy', 'kestrel', 'monarch'];
let fails = 0, runs = 0;
function ok(name, cond, info) { runs++; if (!cond) { fails++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); } }
const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
const meshes = (root) => { const out = []; root.traverse(o => { if (o.isMesh) out.push(o); }); return out; };
const ray = new THREE.Raycaster();
/** What a ray from a towards b meets first among the meshes: { name, d, p }, or null. */
function hit(ms, a, b) { const o = new THREE.Vector3(...a), t = new THREE.Vector3(...b); ray.set(o, t.sub(o).normalize()); const h = ray.intersectObjects(ms, false)[0]; return h ? { name: h.object.name, d: h.distance, p: h.point } : null; }

for (const id of IDS) {
  const v = CATALOGUE.vehicles[id], S = Vehicle.shapeOf(v), B = Bodies.build(v, S, '#b72d24'), ms = meshes(B.group), by = Object.fromEntries(ms.map(m => [m.name, m]));
  for (const m of ms) { m.material.side = THREE.DoubleSide; m.updateMatrixWorld(true); }
  const L = v.dims.length, W = v.dims.width, solid = ms.filter(m => !/^(glass|lens|seam|art|driver)$/.test(m.name));

  // ---- the meshes themselves
  ok(id + ': paint, glass, seals, lamps and a driver are all there', ['paint', 'glass', 'black', 'seam', 'lens', 'art', 'driver'].every(k => by[k]), Object.keys(by));
  let nan = 0, wind = 0, at = null;
  for (const m of ms) { const P = m.geometry.attributes.position.array, N = m.geometry.attributes.normal.array, I = m.geometry.index.array; if (![...P].every(Number.isFinite) || ![...N].every(Number.isFinite)) nan++;
    if (m.name === 'seam') continue;   // its normals are not directions (bodies.js lineMat)
    for (let i = 0; i < I.length; i += 3) { const q = [0, 1, 2].map(k => I[i + k] * 3), e = (a, b) => [0, 1, 2].map(k => P[q[b] + k] - P[q[a] + k]), a = e(0, 1), b = e(0, 2), c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], n = [0, 1, 2].map(k => N[q[0] + k] + N[q[1] + k] + N[q[2] + k]);
      const A = Math.hypot(...c), M = Math.hypot(...n); if (A > 1e-7 && (c[0] * n[0] + c[1] * n[1] + c[2] * n[2]) / A / M < -0.05) { wind++; at = at || [m.name, [0, 1, 2].map(k => +P[q[0] + k].toFixed(2))]; } } }
  ok(id + ': no missing numbers', nan === 0, nan);
  ok(id + ': every face is wound to face the way its light does', wind === 0, [wind, at]);
  const total = ms.reduce((n, m) => n + tris(m.geometry), 0), cheap = meshes(Bodies.build(v, S, '#b72d24', { cheap: true }).group).reduce((n, m) => n + tris(m.geometry), 0);
  ok(id + ': at most 20,500 triangles in at most 16 meshes', total <= 20500 && ms.length <= 16, [total, ms.length]);
  ok(id + ': a parked copy costs less', cheap < total * 0.97, [cheap, total]);
  const box = new THREE.Box3().setFromBufferAttribute(by.paint.geometry.attributes.position), low = new THREE.Box3(), q3 = new THREE.Vector3();
  { const A = by.paint.geometry.attributes.position; for (let i = 0; i < A.count; i++) if (A.getY(i) < S.beltY - 0.02) low.expandByPoint(q3.fromBufferAttribute(A, i)); }   // below the windows, so without the door mirrors
  ok(id + ': the paint is as wide as the vehicle, the same on both sides', Math.abs(box.max.x + box.min.x) < 1e-4 && low.max.x > W / 2 - 0.06 && low.max.x < W / 2 + 0.05, [box.min.x, box.max.x, low.max.x, W / 2]);
  ok(id + ': its nose is where the vehicle ends', Math.abs(box.max.z - L / 2) < 0.12, [box.max.z, L / 2]);
  ok(id + ': its roof is at the height data.js gives', Math.abs(box.max.y - S.roofY) < 0.09, [box.max.y, S.roofY]);

  // ---- what is drawn is what hits the ground (data.js shape: roofZ, cab)
  const roofed = (z) => { const h = hit([by.paint], [0.1, 4, z], [0.1, 0, z]); return !!h && h.p.y > S.roofY - 0.12; };
  ok(id + ': the roof is drawn over the length that lands on it', roofed(S.roofZ[0] + 0.06) && roofed((S.roofZ[0] + S.roofZ[1]) / 2) && !roofed(S.cab[1] + 0.1) && !roofed(S.cab[0] - 0.2), S);

  // ---- openings and edges
  const ws = [0, 0.3, 0.6].map(x => hit(ms.filter(m => m.name !== 'seam'), [x, (S.beltY + S.roofY) / 2, L / 2 + 3], [x, (S.beltY + S.roofY) / 2, 0]));
  ok(id + ': the windscreen is glass, not painted over', ws.every(h => h && h.name === 'glass'), ws);
  ok(id + ': and you can see a cabin through it', !!hit(ms.filter(m => m.name === 'cloth' || m.name === 'col' || m.name === 'satin' || m.name === 'black' || m.name === 'man' || m.name === 'driver'), [-0.37, 1.35, L / 2 + 3], [-0.37, 1.25, 0]));
  // from in front and a little above, sweep up over the nose's top edge: every ray lands on paint, on the nose or the bonnet
  let slit = 0, seen = 0, where = null; const nose = Bodies.STYLES[v.body.style].nose;
  for (let x = -0.6; x <= 0.601; x += 0.05) for (let y = nose - 0.06; y < nose + 0.12; y += 0.002) { seen++; const h = hit([by.paint], [x, 1.9, L / 2 + 4], [x, y, L / 2 - 0.12]); if (!h || h.p.z < L / 2 - 1.4 || h.p.y < nose - 0.16) { slit++; where = where || [+x.toFixed(2), +y.toFixed(3), h && [+h.p.y.toFixed(2), +h.p.z.toFixed(2)]]; } }
  ok(id + ': no slit between the bonnet and the nose', seen > 2000 && slit === 0, [slit, where]);

  // ---- lamps, plates and lines
  const side = (g, s) => { const P = g.attributes.position.array, I = g.index.array; for (const i of I) if (P[i * 3] * s <= 0) return false; return I.length > 0; };
  ok(id + ': each front lamp is on its own side', side(B.lampGeo['1'], 1) && side(B.lampGeo['-1'], -1) && tris(B.lampGeo['1']) === tris(B.lampGeo['-1']));
  const tb = new THREE.Box3().setFromBufferAttribute(B.tailGeo.attributes.position); ok(id + ': the tail lamps are at the back, one each side', tb.max.z < -L / 2 + 0.5 && Math.abs(tb.min.x + tb.max.x) < 1e-4 && tb.max.x > 0.5, tb);
  { const P = by.art.geometry.attributes.position.array, U = by.art.geometry.attributes.uv.array, I = by.art.geometry.index.array; let bad = 0, n = 0;   // text reads from the reader's left: -x to +x on the front, +x to -x on the back
    for (let i = 0; i < I.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const p = I[i + a], q = I[i + b], dx = P[q * 3] - P[p * 3], du = U[q * 2] - U[p * 2]; if (Math.abs(dx) < 0.02 || Math.abs(du) < 0.02) continue; n++; if (dx * du * Math.sign(P[p * 3 + 2]) < 0) bad++; }
    ok(id + ': plates and badges are not mirrored', n > 6 && bad === 0, [bad, n]); }
  { const P = by.seam.geometry.attributes.position.array, tight = []; for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; if (Math.abs(x) < 0.6 || y < 0.5 || y > S.beltY - 0.05 || z > S.cab[1] || z < S.cab[0]) continue; const s = Math.sign(x), h = hit([by.paint], [s * 3, y, z], [0, y, z]); if (h) tight.push(Math.abs(x) - Math.abs(h.p.x)); }
    const under = tight.filter(d => d < 0.0005).length;   // the Mulga's outside hinges cover a little of its line
    ok(id + ': the door lines lie on the doors, not under the paint', tight.length > 20 && under <= tight.length * (id === 'troopy' ? 0.05 : 0) && Math.max(...tight) < 0.012, [tight.length, under, Math.max(...tight)]); }
  const e = B.anchors.eye, eye = hit(solid, [e[0], e[1], e[2]], [e[0], e[1] - 0.12, L / 2 + 20]);
  ok(id + ': nothing solid is in front of the bonnet camera', !eye, eye);
}

// ---- the drawing kit -----------------------------------------------------------------------------------------------
{ const K = Bodies.Kit(); K.lathe('black', [[0, -0.1], [0.2, -0.1], [0.2, 0.1], [0, 0.1]], 12, [0, 0, 0], [0, 1, 0]); const g = K.geo('black'), P = g.attributes.position.array, N = g.attributes.normal.array; let out = 0; for (let i = 0; i < P.length; i += 3) if (P[i] * N[i] + P[i + 1] * N[i + 1] + P[i + 2] * N[i + 2] > 0) out++;
  ok('a turned shape faces outward all round', P.length > 0 && out === P.length / 3, [out, P.length / 3]); }

// ---- dents ----------------------------------------------------------------------------------------------------
{ const w = Vehicle.weldNormals(new Float32Array([1, 0, 0, 1, 0, 0, 2, 0, 0]), new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1])), r = Math.SQRT1_2;
  ok('corners at one point move one way: the middle of their normals', [r, r, 0, r, r, 0, 0, 0, 1].every((v, i) => Math.abs(w[i] - v) < 1e-6), [...w]);
  const o = Vehicle.weldNormals(new Float32Array([0, 0, 0, -0, 0, 0]), new Float32Array([1, 0, 0, -1, 0, 0])); ok('normals that cancel out leave no missing number', [...o].every(Number.isFinite), [...o]); }
for (const id of IDS) {
  const car = Vehicle.create(Vehicle.newBuild(id), 0, 0, 0), rig = Vehicle.buildRig(car, { body: null, wheel: null }, {}), z = car.d.v.dims.length / 2 - car.d.cgZ, seam = rig.bodyModel.children.find(o => o.name === 'seam'), n0 = seam.geometry.attributes.normal.array.slice();
  Vehicle.syncRig(rig, { x: 0, z: 0 }, 1); Vehicle.hitAt(car, [0.5, 0.8 - car.d.cgH, z], [0, 0, -1], 11, 'ground'); Vehicle.hitAt(car, [0.9, 0.8 - car.d.cgH, 0.4], [-1, 0, 0], 10, 'ground'); Vehicle.syncRig(rig, { x: 0, z: 0 }, 1);
  const m = rig.dentMeshes.find(q => q.o.name === 'paint'), P0 = m.P0, P = m.g.attributes.position.array, first = new Map(); let shared = 0, torn = 0, moved = 0;
  for (let j = 0; j < P.length; j += 3) { if (Math.hypot(P[j] - P0[j], P[j + 1] - P0[j + 1], P[j + 2] - P0[j + 2]) > 0.02) moved++; const k = [0, 1, 2].map(i => Math.round(P0[j + i] * 1e4) + 0).join(), q = first.get(k); if (q === undefined) { first.set(k, j); continue; } shared++; if (Math.hypot(P[j] - P[q], P[j + 1] - P[q + 1], P[j + 2] - P[q + 2]) > 0.002) torn++; }
  ok(id + ': two hard hits dent the paint', car.dmg.dents.length === 2 && moved > 40, [car.dmg.dents.length, moved]);
  ok(id + ': and no shared edge tears open', shared > 500 && torn === 0, [torn, shared]);
  ok(id + ': the shut lines keep the directions their shader needs', seam.geometry.attributes.normal.array.every((v, i) => v === n0[i]));
}

// ---- somebody else's ute (Dazza's) ------------------------------------------------------------------------------
{ const a = Vehicle.buildUte(null, '#2f5b7c', { driver: true }), b = Vehicle.buildUte(null, '#2f5b7c'), names = (r) => meshes(r).map(o => o.name), w = a.userData.wheels;
  ok('a ute with a driver has one, and a parked one does not', meshes(a).some(o => o.name === 'driver' && o.visible) && !names(b).includes('driver'));
  ok('it stands on four wheels under its corners', w.length === 4 && w.every(g => Math.abs(g.position.y - 0.39) < 1e-9) && new Set(w.map(g => Math.sign(g.position.x) + ',' + Math.sign(g.position.z))).size === 4);
  ok('it is painted the colour asked for', meshes(a).find(o => o.name === 'paint').material.color.getHexString() === '2f5b7c');
  ok('its glass and lines throw no shadow, its paint does', meshes(a).every(o => (/^(glass|lens|seam|art|glow)$/.test(o.name) ? !o.castShadow : true)) && meshes(a).find(o => o.name === 'paint').castShadow); }

console.log(fails ? fails + ' of ' + runs + ' FAILED' : 'all ' + runs + ' passed'); process.exit(fails ? 1 : 0);
