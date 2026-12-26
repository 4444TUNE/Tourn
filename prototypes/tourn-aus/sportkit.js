// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-26
//
// sportkit.js: everything you see at Pindan Motorsport Ground. The finely drawn ground of the strip, the mud pit, the trial
// and the circuit; mud that opens up behind your wheels and slowly closes again; the start lights, the timing tower,
// the stand, the time boards, pegs that fall over, signs, tyres and bunting. World.SP (sport.js) is what it is all set out
// from, and the bits that stand round a track are park.js's. All drawn in code.
'use strict';

const SportKit = (() => {
  const W = World, SP = W.SP, D = SP.D, S = SP.strip, B = SP.bog, RACE = SP.race, TRY = SP.trial, { Kit, P, sheet, along } = BikeKit, K = Park.tools, { pic, fit, mid, speck, chequer, iron, mBox, board, peg, bunting, feather, sign } = K;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const h = (x, z) => W.height(x, z), root = new THREE.Group(), near = new THREE.Group(); root.name = 'sport'; near.name = 'sportNear'; root.add(near);
  const rnd = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(90210);   // looks only, the same every time
  /** A spot u metres up the strip (or the pit) and v metres left of its middle. */
  const at = (c, u, v) => SP.spot(c, u, v), std = o => { const m = new THREE.MeshStandardMaterial(o); m.onBeforeCompile = W.hazeFog; return m; };
  const over = o => std(Object.assign({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }, o));

  // ---- The ground ------------------------------------------------------------------------------------------------------------
  /** A strip of marks lying on a built piece of ground (world.js groundMesh), columns c0 to c1 of it. */
  function marks(G, mat, c0, c1, vRep, wrap, pieces) {
    const last = wrap ? G.rows : G.rows - 1, n = c1 - c0 + 1; for (let p = 0; p < pieces; p++) {
      const a = Math.floor(p * last / pieces), b = Math.floor((p + 1) * last / pieces), P3 = [], N = [], U = [], ix = []; for (let i = a; i <= b; i++) for (let j = c0; j <= c1; j++) { const o = ((i % G.rows) * G.cols + j) * 3; for (const q of [0, 1, 2]) { P3.push(G.pos[o + q] + G.nor[o + q] * 0.014); N.push(G.nor[o + q]); } U.push((j - c0) / (n - 1), i / last * vRep); if (i < b && j < c1) { const v = (i - a) * n + j - c0; G.flip ? ix.push(v, v + 1, v + n, v + 1, v + n + 1, v + n) : ix.push(v, v + n, v + 1, v + 1, v + n, v + n + 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P3, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(ix); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = 1; root.add(m);
    }
  }
  let ruts = null;
  function ground() {
    ruts = over({ map: W.rutTexture(), roughness: 0.94 });
    const ring = (T, V, row, pieces, line, rep) => {
      const n = Math.round(T.len / row), G = W.groundMesh({ rows: n, cols: V.length, wrap: true, pieces, at: (i, j) => Mx.point(T, i / n * T.len, V[j]), tint: (i, j) => 1.02 - line * (0.5 + 0.5 * Math.cos((V[j] + 0.8 * Math.sin(i * row / 26)) * 1.9)) * (1 - ss(T.w - 1, T.w + 1.5, Math.abs(V[j]))) }); root.add(G.group);
      marks(G, ruts, V.findIndex(v => v >= -T.w + 0.01), V.length - 1 - V.findIndex(v => v >= -T.w + 0.01), Math.round(T.len / rep), true, pieces); return G;
    };
    const sym = a => a.slice(1).reverse().map(v => -v).concat(a), wide = RACE.w + SP.skirt, tw = TRY.w + SP.skirt;
    ring(RACE, sym([0, 1.35, 2.7, 4.05, RACE.w, 6.7, 7.8, wide]), 1.5, 14, 0.12, 22);
    ring(TRY, sym([0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, TRY.w, 4.7, 5.4, 6.3, tw]), 0.5, 4, 0.06, 15);
    { const V = [], hw = B.hw + SP.bogSkirt; for (let v = -hw; v <= hw + 1e-6; v += 0.46) V.push(v); const u0 = -8, u1 = B.len + 16, n = Math.round((u1 - u0) / 0.6) + 1; root.add(W.groundMesh({ rows: n, cols: V.length, ends: true, at: (i, j) => at(B, u0 + (u1 - u0) * i / (n - 1), V[j]) }).group); }
    seal(); mudPit();
  }
  /** The strip itself: an old airfield's bitumen, patched and tarred, with the drags painted over the top. */
  function seal() {
    const tex = W.canvasTex(1024, 1024, (g, w, hh) => {
      const px = w / 16, id = () => rnd(); g.fillStyle = '#585350'; g.fillRect(0, 0, w, hh);
      for (let i = 0; i < 26000; i++) { const q = id(), a = 0.12 + id() * 0.3; g.fillStyle = q < 0.5 ? `rgba(24,22,21,${a})` : q < 0.85 ? `rgba(150,142,134,${a})` : `rgba(150,88,60,${a})`; const r = 1 + id() * 2.2; g.fillRect(id() * w, id() * hh, r, r); }
      for (let i = 0; i < 5; i++) { const x = id() * w, y = id() * hh, W2 = 60 + id() * 170, H2 = 50 + id() * 130; g.fillStyle = `rgba(30,28,27,${0.16 + id() * 0.14})`; g.fillRect(x, y, W2, H2); }   // patches
      g.lineCap = 'round'; for (let i = 0; i < 9; i++) { let x = id() * w, y = id() * hh; g.strokeStyle = 'rgba(16,15,14,0.75)'; g.lineWidth = 2.5 + id() * 3; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { x += (id() - 0.5) * 70; y += (id() - 0.3) * 60; g.lineTo(x, y); } g.stroke(); }   // cracks run with tar
      for (const x of [4, 12]) { g.fillStyle = 'rgba(18,17,16,0.5)'; g.fillRect(x * px - 2, 0, 4, hh); }
      for (const e of [0, 1]) { const q = g.createLinearGradient(e ? w : 0, 0, e ? w - 90 : 90, 0); q.addColorStop(0, 'rgba(152,74,46,0.85)'); q.addColorStop(0.5, 'rgba(152,74,46,0.28)'); q.addColorStop(1, 'rgba(152,74,46,0)'); g.fillStyle = q; g.fillRect(e ? w - 90 : 0, 0, 90, hh); }   // red dirt blown over the edges
      g.fillStyle = 'rgba(236,232,220,0.72)'; for (const x of [0.62, 15.38]) g.fillRect(x * px - 5, 0, 10, hh); g.fillRect(8 * px - 6, hh * 0.08, 12, hh * 0.5);
      for (let i = 0; i < 1500; i++) { g.fillStyle = 'rgba(70,64,60,0.7)'; const x = (id() < 0.5 ? (id() < 0.5 ? 0.62 : 15.38) : 8) * px; g.fillRect(x + (id() - 0.5) * 16, id() * hh, 1 + id() * 4, 1 + id() * 3); }
    }, true); tex.anisotropy = 8;
    const mat = std({ map: tex, roughness: 0.88, vertexColors: true }), u0 = -S.back, u1 = S.len + S.shut, rows = Math.round((u1 - u0) / 4), pieces = 6, C = [-S.hw, -7, -3.7, 0, 3.7, 7, S.hw];
    for (let p = 0; p < pieces; p++) {
      const a = Math.floor(p * rows / pieces), b = Math.floor((p + 1) * rows / pieces), pos = [], uv = [], col = [], ix = []; for (let i = a; i <= b; i++) for (let j = 0; j < C.length; j++) { const u = mix(u0, u1, i / rows), q = at(S, u, C[j]), edge = Math.abs(C[j]) === S.hw, t = 0.93 + 0.12 * Math.sin(u / 37) * Math.sin(u / 11 + j); pos.push(q.x, h(q.x, q.z) + (edge ? -0.04 : 0.03), q.z); uv.push((S.hw - C[j]) / 16, u / 16); col.push(t, t * 0.985, t * 0.97); if (i < b && j < C.length - 1) { const v = (i - a) * C.length + j; ix.push(v, v + 1, v + C.length, v + 1, v + C.length + 1, v + C.length); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); if (g.attributes.normal.getY(8) < 0) { const I = g.index.array; for (let q = 0; q < I.length; q += 3) { const t = I[q]; I[q] = I[q + 1]; I[q + 1] = t; } g.computeVertexNormals(); } g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; root.add(m);
    }
    // paint and rubber: flat pictures laid on it. [picture, from u, to u, from v, to v]
    const lay = (mat, a, b, v0, v1) => { const n = Math.max(1, Math.round((b - a) / 4)), g = sheet(n, 2, (t, v) => { const q = at(S, mix(a, b, t), mix(v1, v0, v)); return [q.x, h(q.x, q.z) + 0.045, q.z]; }, (t, v) => [v, t]); if (g.attributes.normal.getY(0) < 0) { const I = g.index.array; for (let q = 0; q < I.length; q += 3) { const t = I[q]; I[q] = I[q + 1]; I[q + 1] = t; } g.computeVertexNormals(); } const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = 2; root.add(m); };
    const paint = (w, hh, draw, wear = 0.35) => { const t = W.canvasTex(w, hh, (g, a, b) => { draw(g, a, b); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < a * b / 130; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * wear * 2})`; g.fillRect(rnd() * a, rnd() * b, 1 + rnd() * 5, 1 + rnd() * 3); } }); t.anisotropy = 8; return over({ map: t, roughness: 0.8, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }); };
    const white = 'rgba(244,241,232,0.95)', rubber = over({ map: W.canvasTex(256, 1024, (g, w, hh) => { for (let i = 0; i < 260; i++) { const side = rnd() < 0.5 ? 0.27 : 0.73, x = w * (side + (rnd() + rnd() + rnd() - 1.5) * 0.11), y1 = hh, len = hh * (0.15 + 0.85 * rnd() * rnd()), q = g.createLinearGradient(0, y1, 0, y1 - len), a = 0.1 + rnd() * 0.22; q.addColorStop(0, `rgba(10,9,9,${a})`); q.addColorStop(0.5, `rgba(10,9,9,${a * 0.7})`); q.addColorStop(1, 'rgba(10,9,9,0)'); g.fillStyle = q; g.fillRect(x, y1 - len, 5 + rnd() * 15, len); } }), roughness: 0.62, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    for (const v of S.lanes) lay(rubber, -7, 105, v - 1.9, v + 1.9);
    lay(paint(1024, 64, (g, w, hh) => { g.fillStyle = white; g.fillRect(0, 0, w, hh); }), -0.16, 0.16, -7.2, 7.2);
    lay(paint(1024, 64, (g, w, hh) => chequer(g, 0, 0, w, hh, 32)), S.len + 0.3, S.len + 1.2, -7.2, 7.2);
    S.lanes.forEach((v, i) => { lay(paint(256, 512, (g, w, hh) => { mid(g); g.fillStyle = white; g.translate(w / 2, hh / 2); g.scale(1, 1.9); fit(g, String(i + 1), 0, 8, 220, 230); }), -20, -12, v - 1.5, v + 1.5); lay(paint(256, 64, (g, w, hh) => { g.fillStyle = 'rgba(232,166,40,0.95)'; g.fillRect(0, 24, w, 16); }), -1.9, -1.5, v - 2.6, v + 2.6); });
    lay(paint(1024, 512, (g, w, hh) => { g.fillStyle = 'rgba(236,232,220,0.55)'; for (let i = 0; i < 8; i++) g.fillRect(40 + i * 122, 20, 70, hh - 40); }, 0.6), -44, -26, -6.6, 6.6);   // what is left of the runway's threshold
    lay(paint(512, 1024, (g, w, hh) => { mid(g); g.fillStyle = 'rgba(236,232,220,0.5)'; g.translate(w / 2, hh / 2); g.rotate(Math.PI); g.scale(1, 2); fit(g, '18', 0, 10, 460, 360); }, 0.6), S.len + S.shut - 34, S.len + S.shut - 20, -3.6, 3.6);
  }

  // ---- The mud ----------------------------------------------------------------------------------------------------------------
  const mud = { m: null, y0: null, d: null, rows: 0, cols: 0, st: 0.4, u0: -2, v0: 0, hot: 0 }; let mudMat = null, sky = null;
  function mudMaterial() {
    if (mudMat) return mudMat; const n = W.canvasTex(256, 256, (g, w, hh) => { g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, w, hh); for (let i = 0; i < 420; i++) { const x = rnd() * w, y = rnd() * hh, r = 5 + rnd() * 26, a = rnd() * 6.283, q = g.createLinearGradient(x - Math.cos(a) * r, y - Math.sin(a) * r, x + Math.cos(a) * r, y + Math.sin(a) * r), dx = Math.cos(a) * 60, dy = Math.sin(a) * 60; q.addColorStop(0, `rgba(${128 + dx | 0},${128 + dy | 0},235,0.35)`); q.addColorStop(1, `rgba(${128 - dx | 0},${128 - dy | 0},235,0.35)`); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }, true); n.colorSpace = THREE.NoColorSpace;
    mudMat = std({ color: '#ffffff', vertexColors: true, roughness: 0.52, metalness: 0, normalMap: n, normalScale: new THREE.Vector2(0.7, 0.7), envMapIntensity: 0.1 }); setEnv(sky); return mudMat;
  }
  /** The sky the mud reflects: its own faint copy, so wet red mud stays brown and not the colour of the sky. */
  function setEnv(tex) { sky = tex; if (mudMat && tex) { mudMat.envMap = tex; mudMat.needsUpdate = true; } }
  /** A pool of mud over rows by cols points; where(i, j) says where each one is. Sinks out of sight where there is no mud. */
  function pool(rows, cols, where) {
    const n = rows * cols, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2), ix = [], y0 = new Float32Array(n);
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const q = where(i, j), k = i * cols + j, s = W.sample(q.x, q.z), wob = 0.018 * Math.sin(q.x * 3.1 + q.z * 1.3) + 0.016 * Math.sin(q.x * 1.2 - q.z * 2.7), y = s.deep > 0.012 ? s.top + wob * Math.min(1, s.deep * 8) : s.h - 0.06; pos.set([q.x, y, q.z], k * 3); y0[k] = y; const t = 0.88 + 0.14 * Math.sin(q.x * 0.9) * Math.sin(q.z * 0.7); col.set([0.2 * t, 0.092 * t, 0.04 * t], k * 3); uv.set([q.x / 2.6, q.z / 2.6], k * 2); if (i < rows - 1 && j < cols - 1) ix.push(k, k + cols, k + 1, k + 1, k + cols, k + cols + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); if (g.attributes.normal.getY((n / 2) | 0) < 0) { for (let q = 0; q < ix.length; q += 3) { const t = ix[q]; ix[q] = ix[q + 1]; ix[q + 1] = t; } g.setIndex(ix); g.computeVertexNormals(); } g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mudMaterial()); m.receiveShadow = true; root.add(m); return { m, y0 };
  }
  function mudPit() {
    const st = mud.st, v0 = -(B.hw + 0.7), cols = Math.round(-2 * v0 / st) + 1, rows = Math.round((B.len + 12) / st) + 1; Object.assign(mud, pool(rows, cols, (i, j) => at(B, mud.u0 + i * st, v0 + j * st)), { rows, cols, v0, d: new Float32Array(rows * cols) });
    const f = SP.obs.find(o => o.kind === 'hole'); if (f) { const r = Math.round(f.len / 0.5) + 1, c = 21; pool(r, c, (i, j) => Mx.point(TRY, f.s + i * 0.5, -5 + j * 0.5)); }
  }
  /** Wheels in the pit push a trough through it and a lip up either side. wheels: [{ x, z, sink (m) }] in the mud now. */
  function plough(wheels, dt) {
    const M = mud, st = M.st, A = M.m.geometry.attributes.position, d = M.d; let lo = M.rows, hi = -1;
    for (const w of wheels) {
      const u = (SP.U(B, w.x, w.z) - M.u0) / st, v = (SP.V(B, w.x, w.z) - M.v0) / st; if (u < 1 || u > M.rows - 2 || v < 0 || v > M.cols - 1) continue;
      for (let i = Math.max(0, Math.floor(u - 2.4)); i <= Math.min(M.rows - 1, Math.ceil(u + 2.4)); i++) for (let j = Math.max(0, Math.floor(v - 2.6)); j <= Math.min(M.cols - 1, Math.ceil(v + 2.6)); j++) { const r = Math.hypot(i - u, j - v) * st, k = i * M.cols + j, to = r < 0.42 ? -w.sink : r < 0.95 ? w.sink * 0.3 * Math.sin((r - 0.42) / 0.53 * Math.PI) : 0; if (to < 0 ? to < d[k] : d[k] > -0.02 && to > d[k]) { d[k] += (to - d[k]) * Math.min(1, dt * 14); M.hot = 60; } lo = Math.min(lo, i); hi = Math.max(hi, i); }
    }
    if (M.hot > 0) { M.hot -= dt; M.t = (M.t || 0) + dt; if (M.t > 0.4) { const k = Math.exp(-M.t / tune.mudHealSec); for (let i = 0; i < d.length; i++) d[i] *= k; M.t = 0; lo = 0; hi = M.rows - 1; } }
    if (hi < lo) return; for (let i = lo; i <= hi; i++) for (let j = 0; j < M.cols; j++) { const k = i * M.cols + j; A.array[k * 3 + 1] = M.y0[k] + d[k]; } A.needsUpdate = true;
    const N = M.m.geometry.attributes.normal, y = A.array, c = M.cols, sx = [S.vx, S.vz]; for (let i = Math.max(1, lo - 1); i <= Math.min(M.rows - 2, hi + 1); i++) for (let j = 1; j < c - 1; j++) { const k = i * c + j, gu = (y[(k + c) * 3 + 1] - y[(k - c) * 3 + 1]) / (2 * st), gv = (y[(k + 1) * 3 + 1] - y[(k - 1) * 3 + 1]) / (2 * st), nx = -(gu * B.ux + gv * B.vx), nz = -(gu * B.uz + gv * B.vz), l = Math.hypot(nx, 1, nz); N.setXYZ(k, nx / l, 1 / l, nz / l); } N.needsUpdate = true;
  }

  // ---- What stands round it --------------------------------------------------------------------------------------------------
  const { WOOD, STEEL, DARK, WHITE, ORANGE, RED } = K, YEL = P('gloss', '#e8b322'), BLUE = P('gloss', '#1f6fb8'), CONC = P('matte', '#a39b8c'), BLACK = P('matte', '#17181a'), CREAM = P('matte', '#e9e2d0');
  const back = S.yaw + Math.PI, course = new THREE.Group(); course.name = 'sportCourse'; root.add(course);
  const put = (k, name, to = near) => { const g = k.mesh(name); to.add(g); return g; }, solid = (x, z, r, kind = 'post') => W.addCollider(x, z, r, kind);
  /** A solid box standing on the ground: half sizes, turned by yaw. */
  function block(x, z, hx, hy, hz, yaw, kind = 'building') { const c = W.addCollider(x, z, Math.max(hx, hz), kind); if (c) Object.assign(c, { box: [hx, hy, hz], yaw, y0: h(x, z) - 0.2 }); return c; }
  /** Words on a painted board. lines: [[text, px, colour]], evenly down it. */
  const words = (w, hh, bg, lines, o = {}) => pic(w, hh, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, hh); if (o.frame) { g.strokeStyle = o.frame; g.lineWidth = hh * 0.035; g.strokeRect(hh * 0.05, hh * 0.05, w - hh * 0.1, hh - hh * 0.1); } if (o.chq) { chequer(g, 0, 0, w, o.chq * 2, o.chq); chequer(g, 0, hh - o.chq * 2, w, o.chq * 2, o.chq); } mid(g); const t = lines.reduce((a, l) => a + l[1], 0); let y = (hh - t * 1.12) / 2; for (const [s, px, c] of lines) { g.fillStyle = c; fit(g, s, w / 2, y + px * 0.62, w * (o.fit || 0.88), px, o.wt || '900'); y += px * 1.12; } speck(g, w, hh, 260, 0.14); });
  const cap = (r, l, rx = 0, rz = 0) => { const g = new THREE.CapsuleGeometry(r, l, 2, 7); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); return g; };
  const SKIN = ['#b67f5c', '#8a5a3c', '#d9a47e', '#5f3d29', '#c98f6a'], TOPS = ['#c8501f', '#e9e2d0', '#1f6fb8', '#e8b322', '#5c6b3a', '#d9342b', '#38546b', '#efe9dc'], LEGS = ['#3b4654', '#6b5a42', '#2c2f36', '#8a7350'];
  /** Someone watching: sitting on a seat 0.44 m up, or standing. */
  function folk(k, x, y, z, yaw, sit, i) {
    const c = Math.cos(yaw), s = Math.sin(yaw), L = (a, u, f) => ({ x: x + c * a + s * f, y: y + u, z: z - s * a + c * f, ry: yaw }), m = q => P('matte', q), sk = m(SKIN[i % 5]), top = m(TOPS[(i * 5 + 2) % 8]), leg = m(LEGS[(i * 3) % 4]), H = sit ? 0 : 0.42, lean = sit ? 0.12 : 0;
    k.add(top, cap(0.165, 0.3, lean), Object.assign(L(0, 0.8 + H, 0.02), { s: [1.15, 1, 0.78] })).add(sk, new THREE.SphereGeometry(0.108, 9, 7), Object.assign(L(0, 1.24 + H, 0.07 * (sit ? 1 : 0.4)), { s: [0.92, 1.12, 1] }));
    if (i % 3) { k.add(m(['#c9a66b', '#5a3b22', '#d8d2c4'][i % 3]), new THREE.CylinderGeometry(0.2, 0.21, 0.018, 12), L(0, 1.31 + H, 0.05)); k.add(m(['#c9a66b', '#5a3b22', '#d8d2c4'][i % 3]), new THREE.CylinderGeometry(0.085, 0.112, 0.1, 10), L(0, 1.36 + H, 0.05)); } else k.add(m(TOPS[(i * 3) % 8]), new THREE.SphereGeometry(0.118, 9, 5, 0, 7, 0, 1.5), L(0, 1.27 + H, 0.05)).box(m(TOPS[(i * 3) % 8]), 0.15, 0.015, 0.12, L(0, 0, 0.18).x, y + 1.29 + H, L(0, 0, 0.18).z, { ry: yaw });
    for (const a of [-0.095, 0.095]) { if (sit) k.add(leg, cap(0.075, 0.3, Math.PI / 2), L(a, 0.52, 0.2)).add(leg, cap(0.056, 0.3), L(a * 1.1, 0.27, 0.41)).box(BLACK, 0.09, 0.07, 0.24, L(a * 1.1, 0, 0.46).x, y + 0.04, L(a * 1.1, 0, 0.46).z, { ry: yaw }); else k.add(leg, cap(0.078, 0.66), L(a, 0.5, 0)).box(BLACK, 0.1, 0.08, 0.26, L(a, 0, 0.04).x, y + 0.04, L(a, 0, 0.04).z, { ry: yaw }); }
    for (const a of [-1, 1]) k.add(top, cap(0.05, 0.17, sit ? -0.45 : 0.05, a * 0.12), L(a * 0.225, 0.93 + H, sit ? 0.07 : 0)).add(sk, cap(0.036, 0.2, sit ? -1.15 : -0.15 - (i % 4 === 1 ? 1.2 : 0)), L(a * 0.225, 0.74 + H + (i % 4 === 1 && !sit ? 0.08 : 0), sit ? 0.2 : i % 4 === 1 ? 0.12 : 0.03));
  }

  // ---- The start line's lights, and the boards at the far end ------------------------------------------------------------------
  let bulbs = null, glows = null, clocks = [], sock = null; const OFF = ['#3b3b38', '#40310f', '#40310f', '#40310f', '#0d2f17', '#3c100b'], LIT = ['#fff6dc', '#ffb31f', '#ffb31f', '#ffb31f', '#35ff70', '#ff2f1c'], _c = new THREE.Color(), _m = new THREE.Matrix4();
  function lights() {
    const k = Kit(), q = at(S, 7, 0), y = h(q.x, q.z), rows = [2.62, 2.32, 2.04, 1.76, 1.46, 1.16]; k.box(YEL, 0.75, 0.16, 0.75, q.x, y + 0.08, q.z).cyl(STEEL, 0.055, 0.055, 1.1, q.x, y + 0.6, q.z).box(DARK, 0.86, 1.86, 0.16, q.x, y + 1.88, q.z).box(YEL, 0.9, 0.05, 0.2, q.x, y + 2.84, q.z).box(YEL, 0.9, 0.05, 0.2, q.x, y + 0.94, q.z);
    const n = 12, dot = new THREE.CircleGeometry(0.118, 20), gl = W.canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,0.9)'); r.addColorStop(0.35, 'rgba(255,255,255,0.32)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
    bulbs = new THREE.InstancedMesh(dot, new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), n); glows = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.85, 0.85), new THREE.MeshBasicMaterial({ map: gl, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), n);
    S.lanes.forEach((v, i) => rows.forEach((up, j) => { const a = at(S, 6.9, Math.sign(v) * 0.21), b = at(S, 6.86, Math.sign(v) * 0.21); _m.makeRotationY(back).setPosition(a.x, y + up, a.z); bulbs.setMatrixAt(i * 6 + j, _m); _m.makeRotationY(back).setPosition(b.x, y + up, b.z); glows.setMatrixAt(i * 6 + j, _m); k.cyl(BLACK, 0.145, 0.145, 0.1, a.x, y + up, a.z + (a.z > q.z ? -0.02 : 0.02), { rx: Math.PI / 2, seg: 18 }); }));
    for (const m of [bulbs, glows]) { m.frustumCulled = false; near.add(m); } setTree([{}, {}]); put(k, 'lights'); solid(q.x, q.z, 0.35);
  }
  /** The start lights, one a lane: { stage, n } with n as comps.js dragStep's run.lights (1-3 ambers so far, 4 green, 5 red). */
  function setTree(L) { for (let i = 0; i < 2; i++) for (let j = 0; j < 6; j++) { const q = L[i] || {}, on = j === 0 ? !!q.stage : j <= 3 ? q.n >= 1 && q.n <= 3 && j === q.n : j === 4 ? q.n === 4 : q.n === 5; bulbs.setColorAt(i * 6 + j, _c.set(on ? LIT[j] : OFF[j])); glows.setColorAt(i * 6 + j, _c.set(on ? LIT[j] : '#000000')); } bulbs.instanceColor.needsUpdate = glows.instanceColor.needsUpdate = true; }
  /** The time board of lane i: two lines, and whether it won. */
  function setClock(i, a, b, win) {
    const C = clocks[i]; if (!C || C.now === a + b + win) return; C.now = a + b + win; const g = C.c.getContext('2d'); g.fillStyle = '#0d0f10'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#e8b322'; g.font = '900 34px Arial, Helvetica, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('LANE ' + (i + 1), 26, 34); if (win) { g.textAlign = 'right'; g.fillStyle = '#35ff70'; g.fillText('WINNER', 486, 34); }
    g.textAlign = 'right'; g.fillStyle = '#ffb648'; g.shadowColor = '#ff8a1c'; g.shadowBlur = 14; g.font = '900 104px "Courier New", monospace'; g.fillText(a, 488, 112); g.font = '900 72px "Courier New", monospace'; g.fillText(b, 488, 204); g.shadowBlur = 0; C.t.needsUpdate = true;
  }
  /** A steel truss across a track from (x, z), half m either side, its beam t m up, with a banner on both faces. */
  function gantry(k, x, z, yaw, half, t, banner) {
    const lx = Math.cos(yaw), lz = -Math.sin(yaw), y0 = h(x, z), fx = Math.sin(yaw), fz = Math.cos(yaw); for (const s of [1, -1]) {
      const X = x + lx * half * s, Z = z + lz * half * s, y = h(X, Z), H = t + y0 - y; for (const a of [-0.19, 0.19]) for (const b of [-0.19, 0.19]) k.box(STEEL, 0.055, H + 0.9, 0.055, X + a, y + (H + 0.9) / 2, Z + b); for (let i = 0; i < Math.floor(H / 0.55) + 1; i++) { const yy = y + 0.35 + i * 0.55, q = i % 2 ? 1 : -1; k.box(STEEL, 0.03, 0.64, 0.03, X + 0.19, yy, Z, { rx: 0.6 * q }); k.box(STEEL, 0.03, 0.64, 0.03, X - 0.19, yy, Z, { rx: -0.6 * q }); k.box(STEEL, 0.64, 0.03, 0.03, X, yy, Z + 0.19, { rz: 0.95 * q }); k.box(STEEL, 0.64, 0.03, 0.03, X, yy, Z - 0.19, { rz: -0.95 * q }); }
      k.box(CONC, 0.8, 0.14, 0.8, X, y + 0.05, Z); solid(X, Z, 0.34);
    }
    for (const [dy, d] of [[0, 0.19], [0, -0.19], [0.95, 0.19], [0.95, -0.19]]) k.box(STEEL, half * 2 + 0.4, 0.055, 0.055, x + fx * d, y0 + t - 0.05 + dy, z + fz * d, { ry: yaw }); for (const f of [1, -1]) k.add(banner, board(half * 2 - 0.5, 1.1), { x: x + fx * 0.24 * f, y: y0 + t + 0.42, z: z + fz * 0.24 * f, ry: yaw + (f > 0 ? 0 : Math.PI) });
  }
  function stripStuff() {
    const k = Kit(), f = Kit(), hw = S.hw;
    // barriers down both sides of the launch
    for (const sd of [1, -1]) for (let i = 0; i < 27; i++) { const q = at(S, -3 + i * 2.55, sd * (hw + 1.25)), y = h(q.x, q.z), c = i % 2 ? WHITE : RED; k.box(c, 0.56, 0.26, 2.4, q.x, y + 0.13, q.z).box(c, 0.4, 0.22, 2.4, q.x, y + 0.36, q.z).box(c, 0.26, 0.42, 2.36, q.x, y + 0.66, q.z).box(BLACK, 0.12, 0.1, 0.16, q.x, y + 0.88, q.z); if (i % 3 === 1) { const c2 = at(S, -3 + i * 2.55, sd * (hw + 1.25)); block(c2.x, c2.z, 0.28, 0.45, 3.75, 0); } }
    // the finish
    const F = at(S, S.len, 0); gantry(f, F.x, F.z, S.yaw, hw + 1.5, 5.6, words(1536, 128, '#17181a', [['PINDAN QUARTER      FINISH', 92, '#f7f3e8']], { chq: 12 }));
    S.lanes.forEach((v, i) => { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; clocks[i] = { c, t }; setClock(i, '--.--', '--- KM/H', false); const q = at(S, S.len + 26, Math.sign(v) * (hw + 4.6)); sign(f, new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.55, roughness: 0.6, vertexColors: true }), q.x, q.z, back + Math.sign(v) * 0.12, 5.2, 2.6, 1.5, null); });
    // distance boards: how far to go, then how much is left to stop in
    for (const [u, t, c] of [[S.len - 300, '300', '#1f6fb8'], [S.len - 200, '200', '#1f6fb8'], [S.len - 100, '100', '#1f6fb8'], [S.len + S.shut - 150, 'END 150', '#c8301f'], [S.len + S.shut - 75, 'END 75', '#c8301f']]) for (const sd of [1, -1]) { const q = at(S, u, sd * (hw + 3.4)); sign(f, words(256, 128, c, [[t, 84, '#ffffff']], { frame: '#ffffff' }), q.x, q.z, back, 1.7, 0.85, 0.8); }
    // the runway's old edge lights, and drums across the end
    for (let u = 80; u < S.len + S.shut; u += 40) for (const sd of [1, -1]) { const q = at(S, u, sd * (hw + 0.8)), y = h(q.x, q.z); f.cyl(CREAM, 0.11, 0.14, 0.24, q.x, y + 0.1, q.z, { seg: 10 }).cyl(BLUE, 0.07, 0.085, 0.1, q.x, y + 0.27, q.z, { seg: 10 }); }
    for (let i = 0; i < 7; i++) { const q = at(S, S.len + S.shut + 6, (i - 3) * 2.6), y = h(q.x, q.z); f.cyl(i % 2 ? WHITE : RED, 0.29, 0.29, 0.88, q.x, y + 0.42, q.z, { seg: 14 }); solid(q.x, q.z, 0.3); }
    put(k, 'barriers'); put(f, 'finish', course);
  }
  /** The timing tower, the stand, the pits and the way in. */
  function pits() {
    const k = Kit(), T = at(S, -5, 19), y = h(T.x, T.z), wall = iron('#c9c3b1'), red = iron('#8f3b26'), glass = P('gloss', '#1c2a33');
    // tower: a shipping container with a timing room on top, looking down both lanes
    k.add(red, mBox(2.5, 2.6, 6.1, 0.55), { x: T.x, y: y + 1.35, z: T.z }).box(DARK, 2.6, 0.12, 6.2, T.x, y + 0.06, T.z).box(DARK, 2.6, 0.12, 6.2, T.x, y + 2.68, T.z); k.add(wall, mBox(3.2, 0.95, 4.6, 1.4), { x: T.x + 0.2, y: y + 3.2, z: T.z }); k.box(glass, 3.12, 1.0, 4.5, T.x + 0.2, y + 4.15, T.z); for (const a of [-1.6, 1.6]) for (const b of [-2.3, -0.75, 0.75, 2.3]) k.box(WHITE, 0.08, 1.05, 0.09, T.x + 0.2 + a, y + 4.15, T.z + b); for (const b of [-2.27, 2.27]) for (const a of [-0.5, 0.55]) k.box(WHITE, 0.08, 1.05, 0.08, T.x + 0.2 + a, y + 4.15, T.z + b); k.add(red, mBox(4.2, 0.09, 5.8, 1.4), { x: T.x + 0.35, y: y + 4.76, z: T.z, rz: -0.06 });
    k.add(words(1024, 176, '#17181a', [['PINDAN MOTORSPORT', 104, '#f7f3e8']], { chq: 11 }), board(5.6, 0.96), { x: T.x + 1.83, y: y + 3.2, z: T.z, ry: Math.PI / 2, s: [0.8, 1, 1] }); for (let i = 0; i < 9; i++) k.box(STEEL, 0.8, 0.05, 0.24, T.x - 1.75, y + 0.3 + i * 0.3, T.z - 2.6 + i * 0.36); k.box(STEEL, 0.05, 0.05, 4.1, T.x - 2.15, y + 2.45, T.z - 1.15, { rx: -0.7 }); k.box(STEEL, 0.9, 0.06, 2.2, T.x - 1.8, y + 2.76, T.z + 1.4); block(T.x, T.z, 1.25, 1.4, 3.05, 0);
    for (const z of [-1.7, 1.7]) k.add(DARK, new THREE.CylinderGeometry(0.16, 0.24, 0.34, 12).rotateZ(-1.35), { x: T.x + 1.7, y: y + 4.95, z: T.z + z });   // the speakers
    // the stand: five rows under a roof, looking across the start line
    const G = at(S, 21, 16.5), gy = h(G.x, G.z), len = 17, X = r => G.x - r * 0.85, Y = r => gy + 0.44 + r * 0.42; let n = 3;
    for (let r = 0; r < 5; r++) { k.box(STEEL, 0.32, 0.05, len, X(r), Y(r), G.z).box(WOOD, 0.5, 0.05, len, X(r) + 0.42, Y(r) - 0.42, G.z); for (let j = 0; j < 4; j++) k.box(STEEL, 0.06, Y(r) - gy + 0.3, 0.06, X(r), gy + (Y(r) - gy) / 2 - 0.12, G.z - len / 2 + 0.6 + j * (len - 1.2) / 3); for (let j = 0; j < 17; j++) { n = (n * 37 + 11) % 101; if (n < 46) folk(k, X(r), Y(r) - 0.42, G.z - len / 2 + 0.7 + j * 0.97, Math.PI / 2 + (n % 9 - 4) * 0.06, true, n); } }
    for (let j = 0; j < 4; j++) { const z = G.z - len / 2 + 0.3 + j * (len - 0.6) / 3; k.box(STEEL, 0.1, 5, 0.1, X(4) - 0.5, gy + 2.4, z).box(STEEL, 0.1, 4.2, 0.1, X(0) + 0.75, gy + 2, z); } k.add(wall, mBox(5.6, 0.07, len + 1, 1.4), { x: X(2) - 0.1, y: gy + 4.5, z: G.z, rz: -0.16 }); k.box(RED, 0.08, 0.55, len + 1, X(0) + 1.95, gy + 4.02, G.z); block(X(2), G.z, 2.4, 1.4, len / 2, 0);
    // a rope and a few leaning on it
    for (let i = 0; i < 6; i++) { const q = at(S, 36 + i * 4, 12.6), yy = h(q.x, q.z); k.box(WOOD, 0.08, 1.1, 0.08, q.x, yy + 0.5, q.z); solid(q.x, q.z, 0.1); if (i) bunting(k, last, [q.x, yy + 1.0, q.z], [RED, WHITE, YEL, WHITE]); var last = [q.x, yy + 1.0, q.z]; if (i % 2 === 0) folk(k, q.x - 0.7, h(q.x - 0.7, q.z + 0.9), q.z + 0.9, Math.PI / 2 - 0.3 + i * 0.1, false, 5 + i * 4); }
    // the wind sock, off the old strip
    { const q = at(S, -34, -14), yy = h(q.x, q.z); k.cyl(STEEL, 0.045, 0.07, 6.4, q.x, yy + 3.2, q.z); solid(q.x, q.z, 0.15); const s = Kit(); for (let i = 0; i < 5; i++) s.add(i % 2 ? WHITE : ORANGE, new THREE.CylinderGeometry(0.34 - i * 0.05, 0.34 - (i + 1) * 0.05, 0.5, 14, 1, true).rotateZ(Math.PI / 2), { x: -(0.3 + i * 0.5) }); sock = s.mesh('sock'); sock.position.set(q.x, yy + 6.2, q.z); near.add(sock); }
    // shade over the scrutineering bay, tyres, drums, a wash-down slab with its hose
    const tent = (x, z, w, d, c, turn = 0) => { const yy = h(x, z), g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1, true).rotateY(Math.PI / 4), ca = Math.cos(turn), sa = Math.sin(turn); for (const a of [-1, 1]) for (const b of [-1, 1]) { const px = x + ca * a * w / 2 + sa * b * d / 2, pz = z - sa * a * w / 2 + ca * b * d / 2; k.box(STEEL, 0.05, 2.35, 0.05, px, yy + 1.15, pz); solid(px, pz, 0.08); } k.add(c, g, { x, y: yy + 2.75, z, ry: turn, s: [w * 1.04, 0.85, d * 1.04] }); for (const s of [1, -1]) { k.box(c, w * 1.03, 0.26, 0.02, x + sa * s * d * 0.515, yy + 2.24, z + ca * s * d * 0.515, { ry: turn }).box(c, 0.02, 0.26, d * 1.03, x + ca * s * w * 0.515, yy + 2.24, z - sa * s * w * 0.515, { ry: turn }); } };
    tent(752, 133, 5.4, 4.2, RED, 0.25); tent(745.5, 127, 3.6, 3.6, WHITE, 0.25); { const yy = h(752, 134); k.box(WOOD, 2.4, 0.06, 0.8, 752.4, yy + 0.78, 134.2, { ry: 0.25 }); for (const a of [-1, 1]) k.box(STEEL, 0.05, 0.76, 0.6, 752.4 + a, yy + 0.38, 134.2 - a * 0.25, { ry: 0.25 }); k.box(BLUE, 0.6, 0.38, 0.4, 750.6, yy + 0.2, 134.6).box(WHITE, 0.62, 0.05, 0.42, 750.6, yy + 0.41, 134.6); folk(k, 753.4, yy, 135, 2.8, false, 22); folk(k, 750.8, h(750.8, 131.5), 131.5, 0.4, false, 9); }
    const tyre = new THREE.TorusGeometry(0.29, 0.115, 8, 18).rotateX(Math.PI / 2); for (const [x, z, c] of [[757, 137.5, 4], [757.8, 137.9, 3], [757.3, 136.7, 2], [786.2, 101, 3], [786.9, 101.5, 2]]) for (let i = 0; i < c; i++) k.add(BLACK, tyre, { x: x + (i % 2) * 0.05, y: h(x, z) + 0.12 + i * 0.22, z });
    for (const [x, z, c] of [[787.8, 98, RED], [788.5, 98.4, BLUE], [787.9, 98.8, RED]]) { k.cyl(c, 0.29, 0.29, 0.88, x, h(x, z) + 0.44, z, { seg: 16 }); solid(x, z, 0.3); }
    { const x = WASH.x, z = WASH.z, yy = h(x, z); k.box(CONC, 4.4, 0.12, 6.6, x, yy, z).box(DARK, 0.3, 0.02, 6.2, x, yy + 0.065, z); k.box(STEEL, 0.08, 2.6, 0.08, x - 2.4, yy + 1.3, z - 1).box(STEEL, 1.1, 0.05, 0.05, x - 1.9, yy + 2.55, z - 1); k.tube(YEL, [[x - 1.4, yy + 2.5, z - 1], [x - 1.5, yy + 1.5, z - 0.8], [x - 2.3, yy + 1.0, z - 0.7], [x - 2.36, yy + 1.3, z - 0.9]], 0.022, { n: 16, seg: 6 }); k.cyl(P('matte', '#5c7a5a'), 1.0, 1.0, 1.9, x - 3.7, yy + 0.95, z + 1.4, { seg: 22 }).cyl(P('matte', '#506c4f'), 0.3, 1.03, 0.2, x - 3.7, yy + 2, z + 1.4, { seg: 22 }); solid(x - 3.7, z + 1.4, 1.02); solid(x - 2.4, z - 1, 0.1); sign(k, words(512, 192, '#1f6fb8', [['WASH BAY', 90, '#ffffff'], ['mud off before the road', 40, '#dfe9ef']], { frame: '#ffffff' }), x, z - 4.2, 0, 1.9, 0.71, 1.1); }
    // the sausage sizzle
    { const x = 764, z = 137, yy = h(x, z); tent(x, z, 3, 3, YEL, -0.3); k.box(DARK, 1.5, 0.12, 0.6, x, yy + 0.9, z, { ry: -0.3 }).box(P('metal', '#5b5f62'), 1.42, 0.02, 0.54, x, yy + 0.965, z, { ry: -0.3 }); for (let i = 0; i < 8; i++) k.add(P('matte', '#8a4a26'), cap(0.02, 0.1, 0, Math.PI / 2), { x: x - 0.5 + i * 0.14, y: yy + 0.99, z: z + 0.1 + (i % 2) * 0.1, ry: -0.3 }); for (const a of [-1, 1]) k.box(STEEL, 0.05, 0.86, 0.5, x + a * 0.65, yy + 0.43, z + a * 0.2, { ry: -0.3 }); folk(k, x + 0.2, yy, z + 0.95, 3.0, false, 14); folk(k, x - 1.0, h(x - 1, z - 1.4), z - 1.4, 0.4, false, 27); sign(k, words(512, 160, '#f3efe4', [['SAUSAGE SIZZLE', 74, '#c8301f'], ['for the flying doctor', 38, '#17181a']]), x + 2.4, z - 0.6, Math.PI - 0.3, 1.7, 0.53, 0.8); }
    // the way in: a timber arch over the drive, the pointer and the sign out on the highway
    { const x = 772, z = 188, w = 7, yy = h(x, z); for (const a of [-1, 1]) { k.cyl(WOOD, 0.2, 0.24, 5.4, x + a * w, h(x + a * w, z) + 2.6, z, { seg: 10 }); solid(x + a * w, z, 0.26); } k.add(WOOD, new THREE.CylinderGeometry(0.17, 0.19, w * 2 + 1.6, 10).rotateZ(Math.PI / 2), { x, y: yy + 5.05, z }); k.add(WOOD, new THREE.CylinderGeometry(0.13, 0.14, w * 2 + 0.4, 10).rotateZ(Math.PI / 2), { x, y: yy + 3.62, z }); const m = words(1536, 192, '#5a3b22', [['PINDAN MOTORSPORT GROUND', 112, '#f4dfae']], { frame: '#efd9a8' }); for (const f of [0, Math.PI]) k.add(m, board(9.6, 1.2), { x, y: yy + 4.34, z: z + (f ? -0.09 : 0.09), ry: f }); }
    sign(k, words(1024, 448, '#17181a', [['PINDAN MOTORSPORT', 92, '#f7f3e8'], ['DRAGS . MUD . TRIAL . RACING', 56, '#f0a04a'], ['VISITORS WELCOME     ' + String.fromCharCode(8592), 54, '#f7f3e8']], { chq: 22 }), 884.6, 206.5, 0, 4.2, 1.84, 1.1);
    sign(k, words(512, 160, '#e8b322', [['EVENTS ' + String.fromCharCode(8593), 100, '#17181a']], { frame: '#17181a' }), 781.6, 184.6, 0.35, 1.8, 0.56, 1.0);
    // lights for the evening
    const poles = [[789.5, 52, 1], [789.5, 88, 1], [757, 112, 1], [812.5, 60, -1]]; for (const [x, z, s] of poles) { const yy = h(x, z); k.cyl(STEEL, 0.07, 0.1, 7.6, x, yy + 3.8, z); k.box(STEEL, 0.08, 0.08, 1.9, x, yy + 7.5, z); for (const a of [-0.7, 0, 0.7]) k.box(DARK, 0.12, 0.3, 0.42, x + 0.1 * s, yy + 7.42, z + a, { rz: 0.5 * s }); solid(x, z, 0.16, 'pole'); }
    Lamps.setExtra('sport', poles.flatMap(([x, z, s]) => [{ x: x + 3.5 * s, z: z - 2.5, y: h(x, z) + 7.3, kind: 'canopy' }, { x: x + 3.5 * s, z: z + 2.5, y: h(x, z) + 7.3, kind: 'canopy' }]));
    put(k, 'pits');
  }
  const WASH = { x: 752, z: 118 };
  /** The results boards along the north side of the pits: [[comp id, heading, sub-heading]]. */
  function results(list) { const k = Kit(); list.forEach(([id, title, sub], i) => { sign(k, new THREE.MeshStandardMaterial({ map: W.addCompBoard(id, title, sub), roughness: 0.7, vertexColors: true }), 757.5 + i * 4.6, 95.5 + Math.abs(i - 2) * 0.35, (i - 2) * -0.09, 4, 2.5, 0.75, null); }); put(k, 'boards'); }

  // ---- The mud pit's edges, the trial's pegs and posts, the circuit's stakes -----------------------------------------------------
  let tractor = null; const TRACTOR = { u: B.len + 15, v: 9.5 };
  function bogStuff() {
    const k = Kit(), e = B.hw + 3.4; let l0 = {};
    for (const sd of [1, -1]) for (let u = -8; u <= B.len + 8; u += 5.5) { const q = at(B, u, sd * (B.hw + 4.6)), y = h(q.x, q.z); k.box(WOOD, 0.09, 1.2, 0.09, q.x, y + 0.5, q.z); solid(q.x, q.z, 0.12); const p = [q.x, y + 1.02, q.z]; if (l0[sd]) bunting(k, l0[sd], p, [YEL, BLACK, YEL, BLACK]); l0[sd] = p; }
    for (let m = 10; m <= B.len - 2; m += 10) for (const sd of [1, -1]) { const q = at(B, m, sd * e); sign(k, words(256, 160, m >= 50 ? '#c8301f' : '#e8b322', [[String(m), 128, m >= 50 ? '#ffffff' : '#17181a']]), q.x, q.z, B.yaw + Math.PI, 0.8, 0.5, 0.5); }
    const A = at(B, -1.5, 0), Z = at(B, B.len + 3, 0); gantry(k, A.x, A.z, B.yaw, B.hw + 1.9, 4.4, words(1024, 96, '#4a2c17', [['THE PINDAN MUD PIT', 78, '#f4dfae']])); for (const sd of [1, -1]) { const q = at(B, B.len + 3, sd * (B.hw + 1.4)); feather(k, FLAG(), q.x, q.z, B.yaw + (sd > 0 ? 0 : Math.PI), sd > 0); solid(q.x, q.z, 0.08); }
    let n = 7; for (let i = 0; i < 9; i++) { n = (n * 31 + 17) % 97; const q = at(B, 6 + i * 6.2 + (n % 5) * 0.5, B.hw + 5.6 + (n % 3) * 0.5); folk(k, q.x, h(q.x, q.z), q.z, Math.PI / 2 + (n % 7 - 3) * 0.12, false, n); } put(k, 'bog');
    tractor = tractorKit(); const q = at(B, TRACTOR.u, TRACTOR.v); tractor.position.set(q.x, h(q.x, q.z), q.z); tractor.rotation.y = B.yaw + 0.5; near.add(tractor); solid(q.x, q.z, 1.2, 'parked');
  }
  let flagM = null; const FLAG = () => flagM || (flagM = pic(96, 384, (g, w, hh) => { g.fillStyle = '#e8641f'; g.fillRect(0, 0, w, hh); chequer(g, 0, 0, w, 72, 24); chequer(g, 0, hh - 72, w, 72, 24); g.save(); g.translate(w / 2 + 4, hh / 2); g.rotate(-Math.PI / 2); mid(g); g.fillStyle = '#fff'; fit(g, 'PINDAN', 0, 0, 220, 70, 'italic 900'); g.restore(); }));
  /** Nev's old tractor, which pulls everybody out. */
  function tractorKit() {
    const k = Kit(), c = P('gloss', '#7d8a86'), r = P('gloss', '#b8452b'), big = (x, z, R, w) => { k.add(BLACK, new THREE.CylinderGeometry(R, R, w, 26).rotateZ(Math.PI / 2), { x, y: R, z }).add(r, new THREE.CylinderGeometry(R * 0.56, R * 0.56, w + 0.03, 18).rotateZ(Math.PI / 2), { x, y: R, z }).add(DARK, new THREE.CylinderGeometry(R * 0.16, R * 0.16, w + 0.12, 10).rotateZ(Math.PI / 2), { x, y: R, z }); for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; for (const s of [-1, 1]) k.add(BLACK, new THREE.BoxGeometry(w * 0.52, 0.05, 0.075).rotateY(s * 0.5).rotateX(a), { x: x + s * w * 0.23, y: R + Math.cos(a) * (R + 0.012), z: z + Math.sin(a) * (R + 0.012) }); } };
    big(0.78, -0.72, 0.72, 0.36); big(-0.78, -0.72, 0.72, 0.36); big(0.62, 1.12, 0.38, 0.17); big(-0.62, 1.12, 0.38, 0.17);
    k.box(c, 0.44, 0.42, 1.5, 0, 0.98, 0.72).add(c, new THREE.CylinderGeometry(0.22, 0.22, 1.5, 14, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), { x: 0, y: 1.19, z: 0.72 }).box(DARK, 0.4, 0.52, 0.05, 0, 1.0, 1.48).box(P('metal', '#6a6e70'), 0.36, 0.4, 2.2, 0, 0.66, 0.2).box(DARK, 1.2, 0.1, 0.1, 0, 0.44, 1.12).box(P('metal', '#6a6e70'), 1.3, 0.3, 0.34, 0, 0.74, -0.72);
    for (const s of [1, -1]) k.add(c, new THREE.CylinderGeometry(0.82, 0.82, 0.4, 20, 1, true, -1.2, 2.1).rotateZ(Math.PI / 2), { x: s * 0.78, y: 0.72, z: -0.72 }); k.box(BLACK, 0.44, 0.07, 0.4, 0, 1.16, -0.86).box(BLACK, 0.44, 0.34, 0.06, 0, 1.34, -1.06); k.add(BLACK, new THREE.TorusGeometry(0.2, 0.018, 6, 18).rotateX(1.0), { x: 0, y: 1.52, z: -0.2 }).tube(STEEL, [[0, 1.0, 0.1], [0, 1.5, -0.18]], 0.018, { n: 4, seg: 5 }).cyl(BLACK, 0.035, 0.035, 0.8, 0.17, 1.72, 0.95).cyl(BLACK, 0.05, 0.05, 0.3, 0.17, 1.6, 0.95).box(STEEL, 0.12, 0.06, 0.4, 0, 0.5, -1.4);
    folk(k, 0, 0.75, -0.84, 0, true, 16); return k.mesh('tractor');
  }
  /** The trial's pegs, two a gate: { x, z, s, v, down (0 up, 1 flat), hit }. The drawn ones follow it. */
  const pegs = []; let pegM = null;
  function trialStuff() {
    const k = Kit(), mark = (t, sub) => words(512, 224, '#f3efe4', [[t, 82, '#c8301f'], [sub, 44, '#17181a']], { frame: '#17181a' });
    SP.gates.forEach((g, i) => { for (const sd of [1, -1]) { const q = Mx.point(TRY, g.s, sd * g.half); pegs.push({ x: q.x, z: q.z, y: h(q.x, q.z), s: g.s, v: sd * g.half, yaw: q.yaw, i, down: 0, hit: false, dir: 0 }); } });
    const one = Kit(); one.cyl(WHITE, 0.034, 0.034, 1.15, 0, 0.55, 0, { seg: 8 }).cyl(ORANGE, 0.038, 0.038, 0.22, 0, 0.95, 0, { seg: 8 }).cyl(ORANGE, 0.038, 0.038, 0.22, 0, 0.45, 0, { seg: 8 }); pegM = one.mesh('peg').children.map(o => { const m = new THREE.InstancedMesh(o.geometry, o.material, pegs.length); m.castShadow = true; m.frustumCulled = false; near.add(m); return m; }); drawPegs(true);
    SP.obs.forEach((o, i) => { const q = Mx.point(TRY, o.s - 2, -(TRY.w + 2.1)); sign(k, mark(o.name.toUpperCase(), 'No. ' + (i + 1)), q.x, q.z, q.yaw + Math.PI - 0.25, 1.7, 0.74, 0.7); });
    for (const l of SP.logs) { const y = h(l.x, l.z), g = new THREE.CylinderGeometry(l.r, l.r * 0.93, l.half * 2, 14).rotateZ(Math.PI / 2); k.add(P('matte', '#6d4a30'), g, { x: l.x, y: y + l.r * 0.72, z: l.z, ry: l.yaw + l.skew }); for (const s of [1, -1]) { const e = l.half * s, a = l.yaw + l.skew; k.add(P('matte', '#c39a68'), new THREE.CircleGeometry(l.r * 0.9, 14).rotateY(s * Math.PI / 2), { x: l.x + Math.cos(a) * (e + 0.005 * s), y: y + l.r * 0.72, z: l.z - Math.sin(a) * (e + 0.005 * s), ry: a }); } }
    // stout posts to winch from, one past each place you might need it
    for (const s of [SP.obs.find(o => o.kind === 'climb').s + 20, SP.obs.find(o => o.kind === 'rocks').s + 22, SP.obs.find(o => o.kind === 'hole').s + 25]) { const q = Mx.point(TRY, s, TRY.w + 0.9), y = h(q.x, q.z); k.cyl(WOOD, 0.17, 0.2, 1.7, q.x, y + 0.7, q.z).cyl(YEL, 0.185, 0.185, 0.22, q.x, y + 1.25, q.z); W.addCollider(q.x, q.z, 0.2, 'tree'); }
    // the edges: low white stakes, and the start
    for (let i = 0, n = Math.round(TRY.len / 6); i < n; i++) for (const sd of [1, -1]) { const q = Mx.point(TRY, i / n * TRY.len, sd * (TRY.w + 0.5)); peg(k, q.x, q.z, i % 2 ? YEL : WHITE, 0.6); }
    const L = Mx.point(TRY, 0, 0); gantry(k, L.x, L.z, L.yaw, TRY.w + 1.1, 4.2, words(1024, 144, '#17181a', [['PINDAN 4WD TRIAL', 96, '#f7f3e8']], { chq: 10 })); k.add(LINE(), sheet(2, 12, (t, v) => { const q = Mx.point(TRY, t * 0.5, (v - 0.5) * TRY.w * 2); return [q.x, h(q.x, q.z) + 0.035, q.z]; }, (t, v) => [v, t])); put(k, 'trial');
  }
  let lineM = null; const LINE = () => lineM || (lineM = pic(512, 32, (g, w, hh) => { chequer(g, 0, 0, w, hh, 16); speck(g, w, hh, 700, 0.5); }, { m: { transparent: true, opacity: 0.86, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide } }));
  const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _ax = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1);
  function drawPegs(all) { let moved = all; pegs.forEach((p, i) => { if (!all && p.was === p.down) return; moved = true; p.was = p.down; _ax.set(Math.cos(p.dir), 0, -Math.sin(p.dir)); _q.setFromAxisAngle(_ax, p.down * 1.5); _m.compose(_p.set(p.x, p.y, p.z), _q, _one); for (const m of pegM) m.setMatrixAt(i, _m); }); if (moved) for (const m of pegM) m.instanceMatrix.needsUpdate = true; }
  /** The circuit: its start, stakes, arrows on the corners and flags on the jumps. */
  function raceStuff() {
    const parts = Array.from({ length: 6 }, Kit), part = s => parts[Math.min(5, Math.floor((((s % RACE.len) + RACE.len) % RACE.len) / RACE.len * 6))], e = RACE.w + 1.5, curve = s => RACE.k[((Math.round(s / RACE.ds) % RACE.n) + RACE.n) % RACE.n];
    const arrow = pic(256, 128, (g, w, hh) => { g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, w, hh); g.fillStyle = '#c8301f'; for (let i = 0; i < 3; i++) { const x = 22 + i * 78; g.beginPath(); g.moveTo(x, 12); g.lineTo(x + 34, 12); g.lineTo(x + 70, 64); g.lineTo(x + 34, 116); g.lineTo(x, 116); g.lineTo(x + 36, 64); g.fill(); } }), tyre = new THREE.TorusGeometry(0.33, 0.12, 7, 11, Math.PI);
    for (let i = 0, n = Math.round(RACE.len / 13); i < n; i++) for (const sd of [1, -1]) { const s = i / n * RACE.len, out = Math.sign(curve(s)) !== sd && Math.abs(curve(s)) > 0.012, q = Mx.point(RACE, s, sd * (e + (out ? 0.9 : 0))); if (i === 0) continue; peg(part(s), q.x, q.z, i % 2 ? ORANGE : WHITE, 1.05); }
    let run = 0, runS = 0, t = 0; for (let i = 0; i <= RACE.n; i++) {
      const s = i * RACE.ds, c = curve(s), tight = Math.abs(c) > 0.017 && i < RACE.n; if (tight) { if (!run) runS = s; run++; if (i % Math.max(1, Math.round(2.1 / RACE.ds)) === 0) { const q = Mx.point(RACE, s, Math.sign(c) * (RACE.w + 0.55)); part(s).add(t++ % 2 ? WHITE : BLACK, tyre, { x: q.x, y: h(q.x, q.z) - 0.02, z: q.z, ry: q.yaw + Math.PI / 2 }); } }
      else if (run) { const len = run * RACE.ds, sd = Math.sign(curve(runS + len / 2)); if (len > 12) for (const f of len > 40 ? [0.05, 0.3, 0.55] : [0.1, 0.5]) { const a = runS + len * f, q = Mx.point(RACE, a, -sd * (RACE.w + 4.4)), k = part(a), y = h(q.x, q.z), face = q.yaw + Math.PI - sd * 0.4; for (const w of [-0.8, 0.8]) k.box(WOOD, 0.08, 1.7, 0.08, q.x + Math.cos(face) * w, y + 0.75, q.z - Math.sin(face) * w); k.box(DARK, 2.04, 1.04, 0.03, q.x + Math.sin(face) * 0.05, y + 1.35, q.z + Math.cos(face) * 0.05, { ry: face }); k.add(arrow, board(2, 1), { x: q.x + Math.sin(face) * 0.08, y: y + 1.35, z: q.z + Math.cos(face) * 0.08, ry: face, s: [sd > 0 ? 1 : -1, 1, 1], rz: 0 }); solid(q.x, q.z, 0.3); } run = 0; }
    }
    for (const j of RACE.jumps) { const at0 = j.lip || j.s, k = part(at0); for (const sd of [1, -1]) { if (j.kind === 'table') { const q = Mx.point(RACE, at0, sd * (RACE.w + 1.9)); feather(k, FLAG(), q.x, q.z, q.yaw + (sd > 0 ? 0 : Math.PI), sd > 0); solid(q.x, q.z, 0.08); } } if (j.kind !== 'roller') { const q = Mx.point(RACE, j.s - 45, -(RACE.w + 3.4)); sign(k, words(256, 256, '#e8b322', [[j.kind === 'table' ? 'JUMP' : 'WHOOPS', 62, '#17181a'], [String.fromCharCode(8593), 90, '#17181a']], { frame: '#17181a' }), q.x, q.z, q.yaw + Math.PI, 1.1, 1.1, 0.8); } }
    const L = Mx.point(RACE, 0, 0), k = part(1); gantry(k, L.x, L.z, L.yaw, RACE.w + 1.8, 5.4, words(1280, 128, '#17181a', [['BUTTE DASH      START', 88, '#f7f3e8']], { chq: 12 })); k.add(LINE(), sheet(3, 24, (t2, v) => { const q = Mx.point(RACE, t2 * 1, (v - 0.5) * RACE.w * 2.02); return [q.x, h(q.x, q.z) + 0.04, q.z]; }, (t2, v) => [v, t2])); SLOTS.forEach((_, i) => { const q = slot(i); k.add(WHITE, sheet(1, 4, (t2, v) => { const p = Mx.point(RACE, q.s + 2.5 + t2 * 0.14, q.v + (v - 0.5) * 2.4); return [p.x, h(p.x, p.z) + 0.035, p.z]; })); });
    parts.forEach((q, i) => put(q, 'edge' + i, course));
  }
  /** Smithy's buggy: a tube frame, one seat, a big V8 hung out the back and tyres off a tractor. Returns { g, wheels }. */
  function buggy() {
    const k = Kit(), T = P('gloss', '#e0562a'), MET = P('metal', '#8d9194'), r = 0.028, tb = pts => { for (const s of [1, -1]) k.tube(T, pts.map(p => [p[0] * s, p[1], p[2]]), r, { n: Math.max(4, pts.length * 4), seg: 6 }); };
    tb([[0.42, 0.42, 1.3], [0.5, 0.42, 0.5], [0.56, 0.44, -0.5], [0.5, 0.52, -1.35]]); tb([[0.4, 0.5, 1.3], [0.46, 0.92, 0.72], [0.52, 1.62, 0.02], [0.52, 1.66, -0.5], [0.5, 1.02, -1.25], [0.46, 0.56, -1.4]]); tb([[0.46, 0.92, 0.72], [0.56, 0.9, 0], [0.56, 0.95, -0.6], [0.5, 1.02, -1.25]]); tb([[0.56, 0.44, -0.5], [0.52, 1.66, -0.5]]); tb([[0.5, 0.42, 0.5], [0.46, 0.92, 0.72]]);
    for (const [y, z, w] of [[1.64, 0.02, 0.52], [1.66, -0.5, 0.52], [0.92, 0.72, 0.46], [0.42, 0.5, 0.5], [0.44, -0.5, 0.56], [0.5, 1.3, 0.4], [1.02, -1.25, 0.5]]) k.add(T, new THREE.CylinderGeometry(r, r, w * 2, 7).rotateZ(Math.PI / 2), { x: 0, y, z });
    k.box(DARK, 1.0, 0.03, 1.9, 0, 0.42, 0.1).box(T, 0.94, 0.03, 0.66, 0, 1.68, -0.24).box(BLACK, 0.5, 0.12, 0.5, 0, 0.58, -0.18).box(BLACK, 0.5, 0.66, 0.12, 0, 0.94, -0.44); k.add(T, new THREE.BoxGeometry(0.8, 0.03, 0.72).rotateX(0.55), { x: 0, y: 0.74, z: 1.0 }); folk(k, 0, 0.16, -0.22, 0, true, 4);
    k.box(MET, 0.46, 0.42, 0.66, 0, 0.78, -0.98); for (const s of [1, -1]) { k.add(P('gloss', '#c8301f'), new THREE.BoxGeometry(0.2, 0.16, 0.62).rotateZ(-0.7 * s), { x: s * 0.27, y: 1.02, z: -0.98 }); for (let i = 0; i < 4; i++) k.tube(MET, [[s * 0.33, 0.94, -0.74 - i * 0.16], [s * 0.5, 0.9, -0.78 - i * 0.16], [s * 0.5, 1.12, -1.5]], 0.022, { n: 6, seg: 6 }); k.cyl(MET, 0.055, 0.07, 0.5, s * 0.5, 1.28, -1.6, { rx: -0.5, seg: 10 }); }
    k.cyl(MET, 0.13, 0.13, 0.14, 0, 1.2, -0.94, { seg: 16 }).box(DARK, 0.3, 0.14, 0.44, 0, 1.08, -0.96); for (const s of [1, -1]) { k.tube(DARK, [[s * 0.45, 0.5, 1.2], [s * 0.78, 0.42, 1.28]], 0.03, { n: 3, seg: 6 }).tube(DARK, [[s * 0.5, 0.52, -1.1], [s * 0.76, 0.48, -1.3]], 0.04, { n: 3, seg: 6 }).cyl(P('gloss', '#e8b322'), 0.045, 0.045, 0.5, s * 0.62, 0.78, 1.2, { rz: 0.35 * s, seg: 10 }).cyl(P('gloss', '#e8b322'), 0.05, 0.05, 0.54, s * 0.62, 0.86, -1.24, { rz: 0.35 * s, seg: 10 }); }
    const g = k.mesh('buggy'), wheels = [], num = words(128, 128, '#f4f1e8', [['1', 112, '#17181a']]); for (const s of [1, -1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), num); q.position.set(s * 0.575, 0.68, -0.2); q.rotation.y = s * Math.PI / 2; g.add(q); }
    for (const [x, z, R, w] of [[0.86, 1.28, 0.42, 0.28], [-0.86, 1.28, 0.42, 0.28], [0.88, -1.3, 0.49, 0.4], [-0.88, -1.3, 0.49, 0.4]]) {
      const t = Kit(), rim = P('metal', '#b9bcbe'); t.add(BLACK, new THREE.CylinderGeometry(R, R, w, 24).rotateZ(Math.PI / 2), {}).add(rim, new THREE.CylinderGeometry(R * 0.55, R * 0.55, w + 0.02, 18).rotateZ(Math.PI / 2), {}).add(DARK, new THREE.CylinderGeometry(R * 0.4, R * 0.4, w + 0.03, 6).rotateZ(Math.PI / 2), {}); for (let i = 0; i < 16; i++) for (const s of [-1, 1]) { const a = (i + (s > 0 ? 0.5 : 0)) / 16 * Math.PI * 2; t.add(BLACK, new THREE.BoxGeometry(w * 0.5, 0.045, 0.07).rotateX(a), { x: s * w * 0.25, y: Math.cos(a) * (R + 0.01), z: Math.sin(a) * (R + 0.01) }); }
      const m = t.mesh('wheel'); m.position.set(x, R, z); g.add(m); wheels.push(m);
    }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return { g, wheels };
  }
  // the race start's lights: three over the grid, on the banner's beam
  let grid = null; function gridLights() { const L = Mx.point(RACE, 0, 0), y = h(L.x, L.z) + 5.1, fx = Math.sin(L.yaw), fz = Math.cos(L.yaw), k = Kit(); k.box(DARK, 2.3, 0.62, 0.18, L.x - fx * 0.3, y, L.z - fz * 0.3, { ry: L.yaw }); put(k, 'gridbox'); grid = new THREE.InstancedMesh(new THREE.CircleGeometry(0.25, 20), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), 3); for (let i = 0; i < 3; i++) { const s = (i - 1) * 0.72; _m.makeRotationY(L.yaw + Math.PI).setPosition(L.x - fx * 0.41 + Math.cos(L.yaw) * s, y, L.z - fz * 0.41 - Math.sin(L.yaw) * s); grid.setMatrixAt(i, _m); } grid.frustumCulled = false; near.add(grid); setGrid(''); }
  /** The race lights: 'red', 'green' or '' for off. */
  function setGrid(c) { for (let i = 0; i < 3; i++) grid.setColorAt(i, _c.set(c === 'red' ? '#ff2f1c' : c === 'green' ? '#35ff70' : '#2a1210')); grid.instanceColor.needsUpdate = true; }
  const SLOTS = [[-14.5, 2.3], [-7, 2.3], [-7, -2.3], [-14.5, -2.3]];
  /** Grid slot i (0 is yours): { x, z, yaw, s, v }. */
  const slot = i => { const [s, v] = SLOTS[i]; return Object.assign(Mx.point(RACE, s, v), { s, v }); };

  /** Builds it all, once, with the world. boards: [[comp id, heading, sub-heading]]. */
  function init(boards) { ground(); lights(); stripStuff(); pits(); results(boards); bogStuff(); trialStuff(); raceStuff(); gridLights(); W.root.add(root); }
  /** Every frame: what is near enough to bother with, the wind sock, pegs falling. wind: { x, z } m/s. */
  function draw(dt, px, pz, wind) {
    const b = SP.box, d = Math.hypot(px - cl(px, b.x0, b.x1), pz - cl(pz, b.z0, b.z1)); root.visible = d < tune.sportViewM; if (!root.visible) return false;
    course.visible = d < tune.sportNearM * 1.5; near.visible = Math.hypot(px - 790, pz - 60) < tune.sportNearM; if (!near.visible) return true;
    const v = Math.hypot(wind.x, wind.z), yaw = Math.atan2(wind.z, -wind.x); let e = yaw - sock.rotation.y; e = Math.atan2(Math.sin(e), Math.cos(e)); sock.rotation.y += e * Math.min(1, dt * 1.5) + 0.02 * Math.sin(state.t * 3.1) * dt * 8; sock.rotation.z = 1.25 * Math.exp(-v / 4.5) + 0.03 * Math.sin(state.t * 5.3); for (const p of pegs) if (p.down > 0 && p.down < 1) p.down = Math.min(1, p.down + dt * 3.4); drawPegs(false); return true;
  }
  return { init, draw, setEnv, plough, setTree, setClock, setGrid, buggy, slot, pegs, root, mud, at, folk, WASH, TRACTOR, get tractor() { return tractor; } };
})();
