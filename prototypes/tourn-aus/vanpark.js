// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-26
//
// vanpark.js: what stands at Pindan Caravan Park (World.VANPARK: the office, the camp kitchen, the amenities, seven sites with
// power and a slab, the fire pit, a jumping pillow, a clothesline, Norfolk pines and palms, the van yard) and at the two free
// camps in the bush (World.VANCAMPS). All drawn in code; the ground under it is world.js's. touring.js runs what you do there.
// Browser only. Everyone and every name here is fictional.
'use strict';

const VanPark = (() => {
  const V = World.VANPARK, H = V.h, HPI = Math.PI / 2, { Kit, P, sheet } = window.BikeKit, T = Park.tools, { pic, fit, mid, speck, iron, mBox, board, bunting, WOOD, STEEL, DARK, WHITE } = T;
  const wx_ = u => V.x + u, wz_ = v => V.z + v, at = (u, v) => ({ x: V.x + u, z: V.z + v });
  let near = null, far = null, resid = [], bushG = [], lampsOn = false;
  const CREAM = P('matte', '#e9e0c8'), TEAL = P('matte', '#2f6f78'), BRICK = P('matte', '#a8593c'), CONC = P('matte', '#b9b4a8'), TRUNK = P('matte', '#6f5a45'), GREEN = P('matte', '#35552f'), GREEN2 = P('matte', '#47693a'), PALM = P('matte', '#5d8a3c'), LOG = P('matte', '#8a6a49');
  const solid = (u, v, r, kind = 'post') => World.addCollider(wx_(u), wz_(v), r, kind);
  /** A wall you cannot walk or drive through: half sizes, about a park point. */
  function block(u, v, hx, hy, hz, kind = 'building') { const c = World.addCollider(wx_(u), wz_(v), Math.max(hx, hz), kind); if (c) Object.assign(c, { box: [hx, hy, hz], yaw: 0, y0: H - 0.2 }); return c; }
  const put = (k, name, to) => { const g = k.mesh(name); to.add(g); return g; };

  // ---- Trees ---------------------------------------------------------------------------------------------------------------------
  /** A Norfolk pine: a straight trunk with flat tiers of drooping branches, wide at the foot and narrow at the top. */
  function pine(k, x, y, z, tall, r0) {
    k.cyl(TRUNK, 0.05, 0.24, tall, x, y + tall / 2, z, { seg: 8 }); const n = Math.round(tall * 1.15);
    for (let i = 0; i < n; i++) {
      const t = i / n, yy = y + 1.5 + (tall - 1.7) * t, R = r0 * Math.pow(1 - t, 0.8) + 0.25, m = 6 + (i % 2);
      for (let j = 0; j < m; j++) { const a = j / m * Math.PI * 2 + i * 0.7 + wxRand() * 0.2, s = Math.sin(a), c = Math.cos(a), L = R * (0.88 + 0.24 * wxRand()), wd = 0.34 * (1 - t * 0.55); k.add(i % 3 ? GREEN : GREEN2, sheet(3, 2, (u, v) => { const q = (v - 0.5) * 2, w = wd * Math.sin(Math.min(1, 0.25 + u) * Math.PI) + 0.05, d = L * u; return [x + s * d + c * q * w, yy - 0.42 * R * 0.3 * u + 0.5 * u * u * 0.5 - 0.16 * Math.abs(q), z + c * d - s * q * w]; })); }
    }
  }
  /** A date palm. */
  function palm(k, x, y, z, tall) {
    const lean = (wxRand() - 0.5) * 0.8; k.tube(TRUNK, [[x, y - 0.1, z], [x + lean * 0.3, y + tall * 0.5, z], [x + lean, y + tall, z]], t => 0.25 - 0.09 * t, { n: 10, seg: 9 });
    for (let j = 0; j < 17; j++) { const a = j * 2.4 + wxRand() * 0.3, s = Math.sin(a), c = Math.cos(a), up = 0.75 - (j % 4) * 0.42, L = 2.3 + wxRand() * 0.5; k.add(j % 3 ? PALM : GREEN2, sheet(6, 2, (u, v) => { const q = (v - 0.5) * 2, w = 0.33 * Math.sin((0.08 + 0.92 * u) * Math.PI) ** 0.7, d = L * u * (1 - 0.1 * u), yy = up * u * 1.3 - 1.75 * u * u; return [x + lean + s * d + c * q * w, y + tall + yy - Math.abs(q) * w * 0.55, z + c * d - s * q * w]; })); }
    for (let j = 0; j < 5; j++) { const a = j * 1.26; k.add(P('matte', '#c98a2e'), new THREE.SphereGeometry(0.13, 7, 5), { x: x + lean + Math.sin(a) * 0.3, y: y + tall - 0.25, z: z + Math.cos(a) * 0.3, s: [1, 1.7, 1] }); }
  }

  // ---- The buildings ------------------------------------------------------------------------------------------------------------------
  function office(k, kf) {
    const O = V.office, x = wx_(O.u), z = wz_(O.v), w = O.w, d = O.d, h = 2.7, f = -1;   // its front looks at the road: -z
    const wall = pic(128, 128, (g, a, b) => { g.fillStyle = '#e8dec4'; g.fillRect(0, 0, a, b); for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(70,55,35,0.22)'; g.fillRect(0, i * 16 + 13, a, 3); g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(0, i * 16, a, 3); } speck(g, a, b, 200, 0.1); }, { rep: true }), roof = iron('#2f6f78'), roof2 = iron('#b9bdb8');
    kf.box(CONC, w + 0.4, 0.3, d + 3.4, x, H + 0.0, z - 1.5); kf.add(wall, mBox(w, h, d, 1.2), { x, y: H + 0.15 + h / 2, z }); for (const s of [1, -1]) for (const e of [1, -1]) kf.box(TEAL, 0.14, h, 0.14, x + s * w / 2, H + 0.15 + h / 2, z + e * d / 2);
    for (const s of [1, -1]) kf.add(roof, mBox(w + 0.9, 0.06, d / 2 + 0.75, 1.2), { x, y: H + h + 0.62, z: z + s * (d / 4 + 0.22), rx: s * 0.32 }); for (const s of [1, -1]) kf.add(wall, new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, 1.02)])), { x: x + s * w / 2, y: H + 0.15 + h, z, ry: s * HPI });
    kf.add(roof2, mBox(w + 0.5, 0.05, 3.0, 1.2), { x, y: H + 2.62, z: z - d / 2 - 1.45, rx: 0.1 }); for (const q of [-0.48, -0.17, 0.17, 0.48]) { kf.box(WHITE, 0.11, 2.35, 0.11, x + w * q, H + 1.3, z - d / 2 - 2.7); solid(O.u + w * q, O.v - d / 2 - 2.7, 0.1); } kf.box(WHITE, w, 0.12, 0.08, x, H + 2.44, z - d / 2 - 2.7);
    const zf = z - d / 2, glass = P('gloss', '#1d2f38'); for (const [q, ww] of [[-2.9, 2.3], [2.6, 1.4]]) { k.box(WHITE, ww + 0.16, 1.26, 0.05, x + q, H + 1.68, zf - 0.02); k.box(glass, ww, 1.1, 0.06, x + q, H + 1.68, zf - 0.03); } k.box(TEAL, 1.0, 2.1, 0.05, x + 0.4, H + 1.22, zf - 0.03); k.box(glass, 0.7, 0.9, 0.06, x + 0.4, H + 1.7, zf - 0.035); k.box(WOOD, 2.6, 0.08, 0.5, x - 2.9, H + 1.1, zf - 0.27); k.box(TEAL, 2.5, 0.9, 0.4, x - 2.9, H + 0.6, zf - 0.22);
    const sign = pic(1024, 160, (g, a, b) => { g.fillStyle = '#23555c'; g.fillRect(0, 0, a, b); g.strokeStyle = '#f0b25a'; g.lineWidth = 6; g.strokeRect(9, 9, a - 18, b - 18); mid(g); g.fillStyle = '#f7f1df'; fit(g, 'PINDAN CARAVAN PARK', a / 2, 62, a * 0.9, 70); g.fillStyle = '#f0b25a'; fit(g, 'OFFICE  .  KIOSK  .  VAN HIRE'.replace(/ \. /g, ' \u00b7 '), a / 2, 122, a * 0.8, 36, '700'); });
    k.box(DARK, 6.1, 0.98, 0.06, x, H + 3.12, z - d / 2 - 2.78); k.add(sign, board(6, 0.94), { x, y: H + 3.12, z: z - d / 2 - 2.82, ry: Math.PI }); for (const s of [1, -1]) k.box(STEEL, 0.05, 0.8, 0.05, x + s * 2.6, H + 2.7, z - d / 2 - 2.72);
    // the ice box, the gas cage, a bench, pots, the noticeboard
    const ice = pic(256, 256, (g, a, b) => { g.fillStyle = '#eef4f6'; g.fillRect(0, 0, a, b); mid(g); g.fillStyle = '#1f6fb8'; fit(g, 'ICE', a / 2, b * 0.42, 220, 130, 'italic 900'); fit(g, 'BAGS $5', a / 2, b * 0.76, 200, 38); }); k.box(WHITE, 1.5, 1.2, 0.8, x + 4.1, H + 0.78, zf - 0.5); k.add(ice, board(1.2, 0.95), { x: x + 4.1, y: H + 0.82, z: zf - 0.91, ry: Math.PI });
    { const X = x + w / 2 + 0.8, Z = z - 1; k.box(STEEL, 0.9, 0.06, 1.7, X, H + 1.5, Z); k.box(STEEL, 0.9, 0.06, 1.7, X, H + 0.1, Z); for (const a of [-0.42, 0.42]) for (let i = 0; i <= 8; i++) k.cyl(STEEL, 0.012, 0.012, 1.4, X + a, H + 0.8, Z - 0.82 + i * 0.205, { seg: 5 }); for (let i = 0; i < 6; i++) { k.cyl(P('gloss', '#d8dad6'), 0.15, 0.15, 0.45, X - 0.2 + (i % 2) * 0.4, H + 0.36, Z - 0.6 + Math.floor(i / 2) * 0.55); } block(O.u + w / 2 + 0.8, O.v - 1, 0.45, 1, 0.85); }
    for (const [q, c] of [[-4.6, '#c8502e'], [1.5, '#e0a32a'], [5, '#b8416a']]) { k.cyl(BRICK, 0.24, 0.17, 0.4, x + q, H + 0.35, z - d / 2 - 2.35, { seg: 12 }); for (let i = 0; i < 9; i++) { const a = i * 2.4; k.add(i % 3 ? GREEN2 : P('matte', c), new THREE.SphereGeometry(0.11, 6, 5), { x: x + q + Math.sin(a) * 0.15, y: H + 0.62 + (i % 3) * 0.07, z: z - d / 2 - 2.35 + Math.cos(a) * 0.15 }); } }
    k.box(WOOD, 1.7, 0.06, 0.42, x + 2.6, H + 0.6, zf - 0.55); k.box(WOOD, 1.7, 0.34, 0.05, x + 2.6, H + 0.95, zf - 0.33); for (const s of [0.7, -0.7]) k.box(DARK, 0.06, 0.45, 0.4, x + 2.6 + s, H + 0.36, zf - 0.53);
    block(O.u, O.v, w / 2, 2, d / 2);
  }
  function kitchen(k, kf) {
    const x = wx_(V.kitchen.u), z = wz_(V.kitchen.v), w = 8, d = 6, roof = iron('#a7aca8'); kf.box(CONC, w + 0.6, 0.16, d + 0.6, x, H + 0.02, z);
    for (const a of [-1, 0, 1]) for (const b of [-1, 1]) { kf.box(WOOD, 0.16, 2.5, 0.16, x + a * w * 0.47, H + 1.3, z + b * d * 0.46); solid(V.kitchen.u + a * w * 0.47, V.kitchen.v + b * d * 0.46, 0.12); } for (const s of [1, -1]) kf.add(roof, mBox(w + 1.2, 0.06, d / 2 + 0.9, 1.2), { x, y: H + 2.98, z: z + s * (d / 4 + 0.22), rx: s * 0.24 }); kf.box(TEAL, w + 1.2, 0.2, 0.08, x, H + 2.55, z - d / 2 - 0.62); kf.box(TEAL, w + 1.2, 0.2, 0.08, x, H + 2.55, z + d / 2 + 0.62);
    // the cooking bench: brick, two hot plates, a sink
    k.box(BRICK, 4.6, 0.8, 0.75, x - 0.6, H + 0.5, z + 1.9); k.box(CONC, 4.8, 0.07, 0.9, x - 0.6, H + 0.93, z + 1.9); for (const q of [-1.7, -0.5]) { k.box(P('metal', '#3c4043'), 0.85, 0.05, 0.6, x + q, H + 0.985, z + 1.88); k.box(DARK, 0.85, 0.3, 0.04, x + q, H + 1.12, z + 2.22); } k.box(P('metal', '#dfe3e6'), 0.7, 0.03, 0.5, x + 0.9, H + 0.97, z + 1.9); k.box(DARK, 0.5, 0.02, 0.36, x + 0.9, H + 0.98, z + 1.88); k.tube(STEEL, [[x + 0.9, H + 0.97, z + 2.2], [x + 0.9, H + 1.3, z + 2.18], [x + 0.9, H + 1.28, z + 1.98]], 0.018, { n: 8 }); block(V.kitchen.u - 0.6, V.kitchen.v + 1.9, 2.3, 1, 0.38);
    for (const q of [-1.9, 1.9]) picnic(k, x + q, H + 0.1, z - 1.1, 0, V.kitchen.u + q, V.kitchen.v - 1.1);
    const n = 15, L = w * 0.94; for (const b of [-1, 1]) { k.tube(DARK, Array.from({ length: 13 }, (_, i) => [x - L / 2 + L * i / 12, H + 2.42 - 0.1 * Math.abs(Math.sin(i / 12 * Math.PI * 3)), z + b * d * 0.46]), 0.008, { n: 30, seg: 4 }); }
    const sg = pic(512, 128, (g, a, b) => { g.fillStyle = '#23555c'; g.fillRect(0, 0, a, b); mid(g); g.fillStyle = '#f7f1df'; fit(g, 'CAMP KITCHEN', a / 2, 46, 470, 58); g.fillStyle = '#f0b25a'; fit(g, 'Leave it cleaner than you found it', a / 2, 98, 460, 26, '700'); }); k.add(sg, board(2.6, 0.62), { x, y: H + 2.92, z: z - d / 2 - 0.68, ry: Math.PI });
  }
  /** A picnic table with its benches. u, v: where its collider goes (park metres), or nothing. */
  function picnic(k, x, y, z, yaw = 0, u, v) {
    const s = Math.sin(yaw), c = Math.cos(yaw), b = (p, w, h, d, a, yy, e) => k.box(p, w, h, d, x + a * c + e * s, y + yy, z - a * s + e * c, { ry: yaw }); for (let i = -2; i <= 2; i++) b(WOOD, 1.9, 0.045, 0.15, 0, 0.74, i * 0.16); for (const q of [-0.72, 0.72]) { b(LOG, 1.9, 0.05, 0.28, 0, 0.44, q); } for (const a of [-0.7, 0.7]) { b(LOG, 0.08, 0.08, 1.7, a, 0.4, 0); b(LOG, 0.08, 0.72, 0.08, a, 0.37, 0.26); b(LOG, 0.08, 0.72, 0.08, a, 0.37, -0.26); }
    if (u !== undefined) solid(u, v, 0.7);
  }
  function amenities(k, kf) {
    const x = wx_(V.amenities.u), z = wz_(V.amenities.v), w = 9.4, d = 5.4, h = 2.5, roof = iron('#8f4a35');
    const br = pic(128, 128, (g, a, b) => { g.fillStyle = '#c9b89a'; g.fillRect(0, 0, a, b); for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) { g.fillStyle = ['#b5653f', '#a65a39', '#bb6e48', '#9c5233'][(i * 7 + j * 3 + 28) % 4]; g.fillRect(i * 32 + (j % 2) * 16 + 1, j * 16 + 1, 30, 14); } speck(g, a, b, 260, 0.12); }, { rep: true });
    kf.box(CONC, w + 1.6, 0.14, d + 2.2, x, H + 0.0, z); kf.add(br, mBox(w, h, d, 1.0), { x, y: H + h / 2, z }); for (const s of [1, -1]) kf.add(roof, mBox(w + 1.0, 0.06, d / 2 + 0.8, 1.2), { x, y: H + h + 0.5, z: z + s * (d / 4 + 0.2), rx: s * 0.28 }); for (const s of [1, -1]) kf.add(br, new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, 0.8)])), { x: x + s * w / 2, y: H + h, z, ry: s * HPI });
    const lab = (t, c) => pic(256, 96, (g, a, b) => { g.fillStyle = c; g.fillRect(0, 0, a, b); mid(g); g.fillStyle = '#fff'; fit(g, t, a / 2, b / 2 + 3, 236, 46); });
    for (const [q, t, c] of [[-3, 'SHOWERS', '#2f6f78'], [0, 'TOILETS', '#2f6f78'], [3, 'LAUNDRY', '#b8711c']]) for (const s of [1, -1]) { k.box(DARK, 1.0, 2.1, 0.05, x + q, H + 1.1, z + s * (d / 2 + 0.005)); k.box(P('matte', c), 0.9, 1.7, 0.05, x + q + 0.1, H + 1.05, z + s * (d / 2 + 0.03)); k.add(lab(t, c), board(1.1, 0.4), { x: x + q, y: H + 2.27, z: z + s * (d / 2 + 0.02), ry: s > 0 ? 0 : Math.PI }); k.box(P('gloss', '#c9d6d8'), 1.0, 0.36, 0.04, x + q + 1.4, H + 2.05, z + s * (d / 2 + 0.01)); }
    k.cyl(STEEL, 0.06, 0.06, 0.9, x - 1.4, H + 3.6, z); kf.cyl(P('matte', '#d9d4c4'), 0.95, 0.95, 2.1, x + w / 2 + 1.4, H + 1.05, z + 1.2, { seg: 18 }); block(V.amenities.u, V.amenities.v, w / 2, 2, d / 2); solid(V.amenities.u + w / 2 + 1.4, V.amenities.v + 1.2, 0.95, 'building');
  }
  /** The rotary clothesline, with somebody's towels on it. */
  function hoist(k, u, v) {
    const x = wx_(u), z = wz_(v), y = H, Q = 1.75; k.cyl(STEEL, 0.035, 0.04, 2.2, x, y + 1.1, z); k.box(DARK, 0.05, 0.05, 0.22, x, y + 1.05, z + 0.12); const c = [0, 1, 2, 3].map(i => i * HPI + 0.5), tip = (a, r) => [x + Math.sin(a) * r, y + 2.12, z + Math.cos(a) * r];
    for (const a of c) { k.tube(STEEL, [[x, y + 1.95, z], tip(a, Q)], 0.018, { n: 1, seg: 6 }); for (const r of [0.6, 1.0, 1.4, 1.75]) k.tube(P('matte', '#e8e6dc'), [tip(a, r), tip(a + HPI, r)], 0.006, { n: 1, seg: 4 }); }
    const cols = ['#c8502e', '#2f7fa3', '#e0a32a', '#f0ede2', '#5b8a5a', '#b8416a']; let q = 0; for (const [i, r] of [[0, 1.75], [0, 1.4], [1, 1.75], [2, 1.0], [2, 1.75], [3, 1.4]]) { const a = tip(c[i], r), b = tip(c[i] + HPI, r), n = cols[q++]; const t0 = 0.2, t1 = t0 + 0.75 / Math.hypot(b[0] - a[0], b[2] - a[2]); k.add(P('matte', n), sheet(4, 4, (t, s) => { const m = t0 + (t1 - t0) * t, w = 0.05 * Math.sin(t * 6 + s * 3) * s; return [a[0] + (b[0] - a[0]) * m + w, a[1] - s * (0.8 + 0.25 * (q % 2)), a[2] + (b[2] - a[2]) * m + w]; })); } solid(u, v, 0.1);
  }
  function pillow(k, u, v) {
    const x = wx_(u), z = wz_(v), w = 11, d = 6.6; k.add(P('matte', '#e6d3a4'), new THREE.CircleGeometry(1, 40), { x, y: H + 0.035, z, rx: -HPI, s: [w / 2 + 1.3, d / 2 + 1.3, 1] });
    const art = pic(512, 64, (g, a, b) => { const c = ['#d8432a', '#f0b22a', '#2f8fb0', '#f4efe2', '#3f9a5a']; for (let i = 0; i < 10; i++) { g.fillStyle = c[i % 5]; g.fillRect(i * a / 10, 0, a / 10 + 1, b); } g.fillStyle = 'rgba(0,0,0,0.10)'; for (let i = 0; i < 10; i++) g.fillRect(i * a / 10, 0, 3, b); });
    k.add(art, sheet(30, 14, (t, s) => { const a = t * 2 - 1, b = s * 2 - 1, e = Math.max(0, 1 - Math.pow(Math.abs(a), 4)) * Math.max(0, 1 - Math.pow(Math.abs(b), 3.4)); return [x + a * w / 2, H + 0.02 + 1.12 * Math.pow(e, 0.52) * (1 - 0.06 * Math.abs(Math.sin(t * Math.PI * 10))), z + b * d / 2]; }, (t, s) => [t, s])); block(u, v, w / 2 - 0.5, 0.9, d / 2 - 0.5);
  }
  /** One site: its slab, the power post and tap, and its number. */
  function site(k, s) {
    const x = wx_(s.u), z = wz_(s.v), num = pic(128, 128, (g, a, b) => { g.fillStyle = '#23555c'; g.beginPath(); g.arc(a / 2, b / 2, 62, 0, 7); g.fill(); g.strokeStyle = '#f0b25a'; g.lineWidth = 6; g.beginPath(); g.arc(a / 2, b / 2, 55, 0, 7); g.stroke(); mid(g); g.fillStyle = '#f7f1df'; fit(g, String(s.n), a / 2, b / 2 + 5, 90, 84); }, { m: { transparent: true, alphaTest: 0.5 } });
    k.box(over(CONC), 2.7, 0.08, 5.6, x + 2.75, H - 0.01, z + 0.2); k.box(over(P('matte', '#8f8a7e')), 0.02, 0.09, 5.6, x + 2.75, H - 0.01, z + 0.2); k.box(over(P('matte', '#cdb48a')), 2.7, 0.05, 7.6, x, H - 0.006, z + 0.4);
    const px = x - 3.3, pz = z - 3.4; k.box(P('matte', '#d9dcd8'), 0.24, 1.15, 0.2, px, H + 0.57, pz); k.box(P('gloss', '#2f7fa3'), 0.26, 0.09, 0.22, px, H + 1.12, pz); k.box(DARK, 0.15, 0.24, 0.02, px, H + 0.82, pz + 0.105); k.tube(STEEL, [[px + 0.28, H, pz], [px + 0.28, H + 0.55, pz], [px + 0.28, H + 0.58, pz + 0.12]], 0.016, { n: 8 }); k.box(WOOD, 0.1, 0.62, 0.1, px + 0.28, H + 0.28, pz - 0.08); solid(s.u - 3.3, s.v - 3.4, 0.2);
    k.box(WOOD, 0.1, 0.85, 0.1, x - 4.6, H + 0.42, z + 4.9); k.add(num, board(0.44, 0.44), { x: x - 4.6, y: H + 0.92, z: z + 4.96 }); k.add(num, board(0.44, 0.44), { x: x - 4.6, y: H + 0.92, z: z + 4.94, ry: Math.PI }); solid(s.u - 4.6, s.v + 4.9, 0.08);
  }
  function fence(k, pts) { for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 2.6)); for (let j = 0; j <= n; j++) { const u = a[0] + (b[0] - a[0]) * j / n, v = a[1] + (b[1] - a[1]) * j / n; k.cyl(LOG, 0.09, 0.1, 0.85, wx_(u), H + 0.38, wz_(v), { seg: 7 }); } k.box(LOG, 0.1, 0.1, L, wx_((a[0] + b[0]) / 2), H + 0.66, wz_((a[1] + b[1]) / 2), { ry: Math.atan2(b[0] - a[0], b[1] - a[1]) }); const c = World.addCollider(wx_((a[0] + b[0]) / 2), wz_((a[1] + b[1]) / 2), L / 2, 'post'); if (c) Object.assign(c, { box: [0.1, 0.5, L / 2], yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), y0: H - 0.2 }); } }

  /** The raked road, drawn over the ground so its edges are clean. */
  function roads() {
    const L = V.loop, D = V.drive, S = new THREE.Shape(), rect = (p, u, v0, v1, r) => { p.moveTo(-u + r, v0); p.lineTo(u - r, v0); p.quadraticCurveTo(u, v0, u, v0 + r); p.lineTo(u, v1 - r); p.quadraticCurveTo(u, v1, u - r, v1); p.lineTo(-u + r, v1); p.quadraticCurveTo(-u, v1, -u, v1 - r); p.lineTo(-u, v0 + r); p.quadraticCurveTo(-u, v0, -u + r, v0); }, W = L.w - 0.2;
    rect(S, L.u + W, L.v0 - W, L.v1 + W, 7); const hole = new THREE.Path(); rect(hole, L.u - W, L.v0 + W, L.v1 - W, 3); S.holes.push(hole); const m = pic(256, 256, (g, a, b) => { g.fillStyle = '#c0a183'; g.fillRect(0, 0, a, b); for (let i = 0; i < 5200; i++) { const q = wxRand(); g.fillStyle = q < 0.4 ? 'rgba(236,220,196,0.42)' : q < 0.75 ? 'rgba(120,82,58,0.34)' : 'rgba(150,140,128,0.4)'; g.fillRect(wxRand() * a, wxRand() * b, 1 + wxRand() * 2.4, 1 + wxRand() * 2.4); } }, { rep: true, m: { roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 } });
    const k = Kit(), flat = (sh, seg = 6) => { const g = new THREE.ShapeGeometry(sh, seg), A = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < A.count; i++) U.setXY(i, A.getX(i) / 3, A.getY(i) / 3); g.rotateX(HPI); const N = g.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, 1, 0); const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } return g; }, up = 0.045;
    const box = (u0, v0, u1, v1) => { const s = new THREE.Shape(); s.moveTo(u0, v0); s.lineTo(u1, v0); s.lineTo(u1, v1); s.lineTo(u0, v1); return s; };
    k.add(m, flat(S), { x: V.x, y: H + up, z: V.z }); k.add(m, flat(box(D.u - 3.1, L.v1 + W - 0.4, D.u + 3.1, V.hd - 1)), { x: V.x, y: H + up - 0.004, z: V.z }); k.add(m, flat(box(22, L.v1 + W - 0.4, D.u - 2.9, 25.6)), { x: V.x, y: H + up - 0.008, z: V.z }); k.add(m, flat(box(L.u + W - 0.4, -4.5, 66, 36)), { x: V.x, y: H + up - 0.012, z: V.z }); k.add(m, flat(box(L.u + W - 7.2, L.v1 + W - 7.2, L.u + W + 0.6, L.v1 + W + 0.6)), { x: V.x, y: H + up - 0.016, z: V.z });
    const g = k.mesh('park road'); g.traverse(o => { if (o.isMesh) o.castShadow = false; }); far.add(g);
  }

  /** The same paint, drawn over the lawn it lies on. */
  const lifted = new Map(); function over(p) { let q = lifted.get(p.c); if (!q) { q = new THREE.MeshStandardMaterial({ color: p.c, roughness: 0.95, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); lifted.set(p.c, q); } return q; }
  /** Watered lawn: the one green thing for a hundred kilometres. A grid with its colour and its soft edge at the corners. */
  function lawn() {
    const m = pic(512, 512, (g, a, b) => { g.fillStyle = '#738a4b'; g.fillRect(0, 0, a, b); g.lineCap = 'round'; for (let i = 0; i < 9500; i++) { const x = wxRand() * a, y = wxRand() * b, q = wxRand(), l = 5 + wxRand() * 11, d = wxRand() * 6.3; g.strokeStyle = q < 0.3 ? 'rgba(54,78,30,0.55)' : q < 0.62 ? 'rgba(134,164,86,0.5)' : q < 0.9 ? 'rgba(96,128,58,0.55)' : 'rgba(196,186,122,0.45)'; g.lineWidth = 1 + wxRand() * 1.3; for (const [ox, oy] of [[0, 0], [x < 16 ? a : x > a - 16 ? -a : 0, y < 16 ? b : y > b - 16 ? -b : 0]]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(d) * l, y + oy + Math.sin(d) * l); g.stroke(); } } }, { rep: true, m: { roughness: 1, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 } });
    const W = V.hw + 2, D = V.hd + 2, nx = 72, nz = 42, P_ = [], U = [], C = [], N = [], I = [], hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); }, ns = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, h = z - j, u = f * f * (3 - 2 * f), v = h * h * (3 - 2 * h), q = (a, b, t) => a + (b - a) * t; return q(q(hash(i, j), hash(i + 1, j), u), q(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = -W + 2 * W * i / nx, z = -D + 2 * D * j / nz, n = ns(x / 9 + 40, z / 9 + 40), n2 = ns(x / 3.2 + 90, z / 3.2 + 7), edge = Math.min(W - Math.abs(x), D - Math.abs(z)), dry = Math.max(0, n * 0.8 + n2 * 0.5 - 0.55); P_.push(V.x + x, H + 0.022, V.z + z); U.push(x / 2.6, z / 2.6); N.push(0, 1, 0); C.push(0.9 + dry * 0.9, 0.95 + dry * 0.32, 0.86 + dry * 0.1, Math.max(0, Math.min(1, (edge - 0.4 - n2 * 2.2) / 2.4)) * (1 - Math.max(0, n2 * 0.7 + n * 0.5 - 0.86) * 2.2)); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P_, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I);
    const o = new THREE.Mesh(g, m); o.name = 'lawn'; o.receiveShadow = true; o.renderOrder = -1; far.add(o);
  }

  // ---- The two free camps ---------------------------------------------------------------------------------------------------------------
  const grown = [];
  /** The tree models load after the world does: the camps' trees change over when they come. */
  function regrow() { for (const [o, kind] of grown) if (o.geometry !== World.vegGeo[kind]) { o.geometry = World.vegGeo[kind]; o.material = World.vegMats[kind] || World.vegMat; o.computeBoundingSphere(); } }
  function bush(c) {
    const k = Kit(), h = World.height, G = new THREE.Group(), river = c.id === 'paperbark'; bushG.push({ g: G, x: c.x, z: c.z }); World.root.add(G);
    const sg = pic(512, 256, (g, a, b) => { g.fillStyle = '#5b3d26'; g.fillRect(0, 0, a, b); for (let i = 0; i < 60; i++) { g.fillStyle = i % 2 ? 'rgba(255,225,180,0.05)' : 'rgba(0,0,0,0.08)'; g.fillRect(0, wxRand() * b, a, 2 + wxRand() * 5); } g.strokeStyle = '#e8d9b4'; g.lineWidth = 5; g.strokeRect(12, 12, a - 24, b - 24); mid(g); g.fillStyle = '#f6ecd2'; fit(g, c.name.toUpperCase(), a / 2, 84, 450, 56); g.fillStyle = '#f0b25a'; fit(g, river ? 'FREE CAMP' : 'FREE 24 HOUR REST AREA', a / 2, 146, 440, 38); g.fillStyle = '#e8d9b4'; fit(g, 'No bins: take it all with you', a / 2, 202, 440, 28, '700'); });
    const [a, b] = c.drive, yaw = Math.atan2(b[0] - a[0], b[1] - a[1]), sx = a[0] + (b[0] - a[0]) * 0.12 + Math.cos(yaw) * 4.6, sz = a[1] + (b[1] - a[1]) * 0.12 - Math.sin(yaw) * 4.6; T.sign(k, sg, sx, sz, yaw + Math.PI, 2.6, 1.3, 1.05);
    // a ring of stones with log seats round it, a table, a few big logs to keep you off the edge
    const f = { x: c.x + (river ? 8 : 6), z: c.z + (river ? 8 : 9) }; c.fire = f; const y = h(f.x, f.z); for (let i = 0; i < 9; i++) { const q = i / 9 * Math.PI * 2; k.add(P('matte', '#7d6a5a'), new THREE.IcosahedronGeometry(0.17, 0), { x: f.x + Math.sin(q) * 0.62, y: y + 0.07, z: f.z + Math.cos(q) * 0.62, ry: i, rx: i * 2 }); } k.cyl(P('matte', '#2a2622'), 0.5, 0.52, 0.03, f.x, y + 0.02, f.z, { seg: 14 });
    for (const q of [0.4, 2.3, 4.4]) { const X = f.x + Math.sin(q) * 2.2, Z = f.z + Math.cos(q) * 2.2; k.cyl(LOG, 0.2, 0.22, 1.7, X, h(X, Z) + 0.2, Z, { rz: HPI, ry: q, seg: 9 }); }
    { const X = c.x - 9, Z = c.z + (river ? 9 : -9); picnic(k, X, h(X, Z), Z, 0.5); World.addCollider(X, Z, 0.8, 'post'); if (!river) { for (const s of [1, -1]) for (const e of [1, -1]) { k.box(LOG, 0.13, 2.4, 0.13, X + s * 1.7, h(X, Z) + 1.2, Z + e * 1.7); World.addCollider(X + s * 1.7, Z + e * 1.7, 0.1, 'post'); } k.add(iron('#b9bdb8'), mBox(4.4, 0.05, 4.4, 1.2), { x: X, y: h(X, Z) + 2.5, z: Z, rx: 0.12 }); } }
    if (!river) { const X = c.x + 15, Z = c.z - 12, Y = h(X, Z); k.add(iron('#5f7a5a'), mBox(1.5, 2.2, 1.5, 1.2), { x: X, y: Y + 1.15, z: Z }); k.box(P('matte', '#b9bdb8'), 1.8, 0.06, 1.8, X, Y + 2.32, Z, { rx: 0.1 }); k.box(DARK, 0.72, 1.8, 0.04, X, Y + 1.0, Z + 0.765); k.cyl(STEEL, 0.06, 0.06, 1.4, X - 0.5, Y + 2.6, Z - 0.6); const cc = World.addCollider(X, Z, 1.05, 'building'); if (cc) Object.assign(cc, { box: [0.75, 1.3, 0.75], yaw: 0, y0: Y - 0.2 }); }
    for (let i = 0; i < 7; i++) { const q = 0.6 + i * 0.82; if (Math.abs(Boats.wrap(q - (yaw + Math.PI))) < 0.55) continue; const X = c.x + Math.sin(q) * (c.r - 1.5), Z = c.z + Math.cos(q) * (c.r - 1.5); k.cyl(LOG, 0.24, 0.28, 3.4, X, h(X, Z) + 0.2, Z, { rz: HPI, ry: q, seg: 9 }); const cc = World.addCollider(X, Z, 1.7, 'post'); if (cc) Object.assign(cc, { box: [1.7, 0.4, 0.24], yaw: q, y0: h(X, Z) - 0.3 }); }
    const g = k.mesh(c.id); G.add(g);
    // shade: river gums over the crossing, a couple of coastal gums and wattle out at the rest area
    const geo = World.vegGeo, mats = World.vegMats, plant = (kind, list, solidR) => { if (!geo[kind]) return; const o = new THREE.InstancedMesh(geo[kind], mats[kind] || World.vegMat, list.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0); list.forEach(([a, r, s], i) => { const X = c.x + Math.sin(a) * r, Z = c.z + Math.cos(a) * r; M.compose(new THREE.Vector3(X, h(X, Z) - 0.15, Z), Q.setFromAxisAngle(U, a * 7.3), new THREE.Vector3(s, s * (0.94 + 0.12 * ((i * 0.37) % 1)), s)); o.setMatrixAt(i, M); if (solidR) World.addCollider(X, Z, solidR * s, 'tree'); }); o.castShadow = o.receiveShadow = true; o.computeBoundingSphere(); G.add(o); grown.push([o, kind]); };
    if (river) { plant('gum', [[0.5, 23, 1.05], [1.15, 24.5, 0.86], [1.75, 22.5, 1.12], [2.35, 25, 0.9], [4.15, 23.5, 1.0], [4.75, 25, 0.8], [5.35, 23, 1.1], [5.85, 26, 0.88]], 0.5); plant('shrub', [[0.8, 26, 1.1], [1.45, 27, 0.9], [2.05, 27.5, 1.2], [4.45, 27, 1], [5.05, 27.5, 1.15], [5.6, 28, 0.9]]); }
    else { plant('tree', [[0.7, 25, 1], [1.5, 26, 0.85], [2.6, 25, 1.05], [5.5, 25.5, 0.9]], 0.4); plant('shrub', [[0.3, 27, 1.1], [1.1, 27, 1], [2.05, 27, 1.2], [3.1, 26.5, 1], [5.0, 27, 1.1], [5.9, 27, 0.9]]); }
  }

  function init() {
    near = new THREE.Group(); near.name = 'caravan park'; far = new THREE.Group(); far.name = 'caravan park, far'; World.root.add(near, far); const k = Kit(), kf = Kit();
    office(k, kf); kitchen(k, kf); amenities(k, kf); hoist(k, -13.5, 8.5); pillow(k, V.pillow.u, V.pillow.v); for (const s of V.sites) site(k, s); lawn(); roads();
    // the fire pit's seats (the fire itself is the camp kit's)
    { const F = V.fire, x = wx_(F.u), z = wz_(F.v); k.add(over(P('matte', '#cdb48a')), new THREE.CircleGeometry(3.4, 30), { x, y: H + 0.03, z, rx: -HPI }); for (let i = 0; i < 5; i++) { const a = 0.9 + i * 1.257; if (i === 2) continue; k.cyl(LOG, 0.22, 0.24, 1.8, x + Math.sin(a) * 3.0, H + 0.22, z + Math.cos(a) * 3.0, { rz: HPI, ry: a, seg: 9 }); } }
    // the way in, the van yard
    const way = pic(1024, 384, (g, a, b) => { g.fillStyle = '#23555c'; g.fillRect(0, 0, a, b); g.fillStyle = '#e8b264'; g.beginPath(); g.arc(a * 0.84, 150, 74, 0, 7); g.fill(); g.fillStyle = '#c8602e'; g.fillRect(0, 262, a, b); g.fillStyle = '#1c464c'; g.beginPath(); g.moveTo(0, 270); g.quadraticCurveTo(a * 0.3, 206, a * 0.6, 262); g.quadraticCurveTo(a * 0.8, 296, a, 240); g.lineTo(a, 300); g.lineTo(0, 300); g.fill(); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#f7f1df'; fit(g, 'PINDAN', 46, 76, 560, 104); fit(g, 'CARAVAN PARK', 46, 172, 640, 82); g.fillStyle = '#fff6e2'; fit(g, 'Powered sites \u00b7 hot showers \u00b7 vans for hire and sale', 46, 334, 930, 42, '700'); });
    T.sign(kf, way, wx_(V.drive.u + 15), wz_(45.5), -HPI - 0.62, 5.2, 1.95, 0.9);
    const sale = pic(768, 192, (g, a, b) => { g.fillStyle = '#b8711c'; g.fillRect(0, 0, a, b); g.strokeStyle = '#f7f1df'; g.lineWidth = 7; g.strokeRect(10, 10, a - 20, b - 20); mid(g); g.fillStyle = '#fff6e2'; fit(g, 'MARSUPIAL CARAVANS', a / 2, 70, 700, 70); fit(g, 'HIRE OR BUY: SEE JESS', a / 2, 138, 640, 40, '700'); }); T.sign(kf, sale, wx_(65.5), wz_(38.4), -HPI - 0.7, 3.8, 0.95, 1.7);
    const cols = ['#c8301f', '#f4efe2', '#2f6f78', '#f0b22a'].map(c => P('matte', c)), poles = [[52, 37.5], [67, 37.5], [67, 17], [67, -6], [52, -6]].map(([u, v]) => { kf.cyl(WHITE, 0.05, 0.07, 4.6, wx_(u), H + 2.3, wz_(v)); solid(u, v, 0.1); return [wx_(u), H + 4.5, wz_(v)]; }); for (let i = 0; i + 1 < poles.length; i++) bunting(k, poles[i], poles[i + 1], cols);
    // the trees that make it a holiday, and the fence round it
    for (const [u, v, t] of [[-66, -36, 13], [-49, -37.5, 11], [-33, -37, 14], [-17, -37.5, 12], [1, -37, 15], [17, -37.5, 11.5], [33, -37, 13.5], [52, -36.5, 12.5], [-67, -8, 12], [-66, 14, 14.5], [-64, 34, 11], [14, 35, 13], [66, -22, 14]]) { pine(kf, wx_(u), H - 0.1, wz_(v), t, t * 0.24); solid(u, v, 0.35, 'tree'); }
    for (const [u, v, t] of [[-33, -4.6, 5.2], [-34, 5.5, 6.1], [-17, -5.2, 5.6], [12, -4.8, 6.4], [9, 9.4, 5], [34, -5.4, 5.8], [21.5, 21.6, 5.4], [54.4, 41.5, 6.6], [37.6, 41.5, 6.2]]) { palm(kf, wx_(u), H, wz_(v), t); solid(u, v, 0.28, 'tree'); }
    fence(k, [[-69, 38.6], [-20, 38.6], [16, 38.6], [38.4, 38.6]]); fence(k, [[53.6, 38.6], [69, 38.6], [69, 0], [69, -38.6]]); fence(k, [[-69, 38.6], [-69, 0], [-69, -38.6]]); fence(k, [[-69, -38.6], [-20, -38.6], [30, -38.6], [69, -38.6]]);
    for (const [u, v] of [[-40, -20.6], [-8, -20.6], [24, -20.6], [-30, 21.4], [2, 21.4], [38.6, 30.5]]) { k.box(P('matte', '#2b3034'), 0.12, 0.9, 0.12, wx_(u), H + 0.45, wz_(v)); k.box(P('gloss', '#f6e4b8'), 0.14, 0.12, 0.14, wx_(u), H + 0.82, wz_(v)); solid(u, v, 0.08); }
    put(k, 'park', near); put(kf, 'park buildings', far); for (const c of World.VANCAMPS) bush(c);
    const L = (u, v, up) => ({ x: wx_(u), z: wz_(v), y: H + up, kind: 'canopy' }); Lamps.setExtra('vanpark', [L(V.kitchen.u - 2, V.kitchen.v, 2.5), L(V.kitchen.u + 2, V.kitchen.v, 2.5), L(V.office.u - 3, V.office.v - 4.4, 2.4), L(V.office.u + 3, V.office.v - 4.4, 2.4), L(V.amenities.u - 3, V.amenities.v - 3.4, 2.4), L(V.amenities.u + 3, V.amenities.v - 3.4, 2.4), L(V.amenities.u, V.amenities.v + 3.4, 2.4), L(-40, -20.6, 0.9), L(-8, -20.6, 0.9), L(24, -20.6, 0.9), L(-30, 21.4, 0.9), L(2, 21.4, 0.9), L(38.6, 30.5, 0.9)]);
  }
  /** Who is on the taken sites: built one at a time as you come near. */
  const GUEST = { 1: ['wombat', 1], 4: ['bandicoot', 3] };
  function guests() {
    for (const s of V.sites) { const g = GUEST[s.n]; if (!s.taken || !g || resid.some(r => r.n === s.n)) continue; const d = CATALOGUE.vans[g[0]], v = VanKit.build(d, { paint: d.colours[g[1] % d.colours.length] }), G = new THREE.Group(); v.userData.open(1); const lit = v.userData.glow; G.add(Trade.bake(v)); G.position.set(wx_(s.u), H, wz_(s.v)); G.rotation.y = s.yaw; near.add(G); resid.push({ n: s.n, g: G, glow: lit }); const D = v.userData.D; for (const z of [D.nose - 0.9, 0, -D.tail + 0.9]) solid(s.u, s.v + z, d.beam / 2, 'building'); return true; }
    return false;
  }
  function draw(px, pz, dark) {
    const d = Math.hypot(px - V.x, pz - V.z); near.visible = d < 330; far.visible = d < 1300; if (d < 260) guests(); if (near.visible) for (const r of resid) r.glow(dark); regrow(); for (const b of bushG) b.g.visible = Math.hypot(px - b.x, pz - b.z) < 420;
  }
  return { init, draw, at, V, H, picnic, get resid() { return resid; } };
})();
if (typeof window !== 'undefined') window.VanPark = VanPark;
