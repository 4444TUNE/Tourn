// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-26
//
// park.js: everything standing round the motocross track and the bush loop. The start gate that drops, the gantry with its
// banner and lights, pegs and bunting, half-buried tyres, arrows on the tight corners, hay bales, the club shed with its
// bike stands, the results boards, shade tents and the sign on the highway. All drawn in code, a few meshes a corner of the
// track. World.MX and World.TRAIL (mx.js) are the lines everything is set out from.
'use strict';

const Park = (() => {
  const W = World, PIT = W.PLACES.mxPits, MX = W.MX, TR = W.TRAIL, { Kit, P, sheet, along } = BikeKit;
  const h = (x, z) => W.height(x, z), root = new THREE.Group(); root.name = 'park';
  /** Spots others need: the slots under the gate, where the shed's stands are, where a loan bike waits, the counter. */
  const SHED = { x: 884, z: 428, w: 11, d: 6.4, h: 3.5 }, FRONT = SHED.z - SHED.d / 2;
  const STANDS = [0, 1, 2, 3].map(i => ({ x: 879.2 + i * 2.9, z: FRONT - 3.4, yaw: Math.PI + 0.55 }));
  const HOME = { x: 874.6, z: FRONT - 2.2, yaw: Math.PI + 0.2 }, GATE_S = -9, SLOTS = [1.1, -1.1, 3.2, -3.2];
  /** Slot i under the gate: { x, z, yaw, s, v }. */
  function slot(i, back = 1.35) { const s = GATE_S - back, v = SLOTS[i]; return Object.assign(Mx.point(MX, s, v), { s, v }); }
  let bars = null, lamps = null, drop = 1, dropV = 0, dropTo = 1;

  // ---- Paint and pictures ----------------------------------------------------------------------------------------------------
  const pic = (w, hh, draw, o = {}) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; draw(c.getContext('2d'), w, hh); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (o.rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return new THREE.MeshStandardMaterial(Object.assign({ map: t, roughness: 0.7, vertexColors: true }, o.m)); };
  function fit(g, t, x, y, max, px, wt = '900') { do { g.font = wt + ' ' + px + 'px Arial, Helvetica, sans-serif'; px -= 2; } while (g.measureText(t).width > max && px > 9); g.fillText(t, x, y); }
  const mid = g => { g.textAlign = 'center'; g.textBaseline = 'middle'; };
  const speck = (g, w, hh, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = 'rgba(' + (wxRand() > 0.5 ? '255,240,215,' : '30,18,8,') + (a * wxRand()).toFixed(3) + ')'; g.fillRect(wxRand() * w, wxRand() * hh, 1 + wxRand() * 3, 1 + wxRand() * 2); } };
  function chequer(g, x, y, w, hh, n) { for (let i = 0; i * n < w; i++) for (let j = 0; j * n < hh; j++) { g.fillStyle = (i + j) % 2 ? '#f4f1e8' : '#17181a'; g.fillRect(x + i * n, y + j * n, n, n); } }
  /** Corrugated iron in a colour, by the metre. */
  const iron = c => pic(128, 64, (g, w, hh) => { g.fillStyle = c; g.fillRect(0, 0, w, hh); for (let k = 0; k < 5; k++) { const x = k * w / 5, q = g.createLinearGradient(x, 0, x + w / 5, 0); q.addColorStop(0, 'rgba(0,0,0,0.3)'); q.addColorStop(0.3, 'rgba(255,255,255,0.13)'); q.addColorStop(0.7, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(0,0,0,0.3)'); g.fillStyle = q; g.fillRect(x, 0, w / 5, hh); } speck(g, w, hh, 160, 0.12); }, { rep: true, m: { roughness: 0.55 } });
  /** A box whose picture runs by the metre: k metres to a repeat on every face. */
  function mBox(w, hh, d, k) { const g = new THREE.BoxGeometry(w, hh, d), U = g.attributes.uv, S = [[d, hh], [d, hh], [w, d], [w, d], [w, hh], [w, hh]]; for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const q = f * 4 + i; U.setXY(q, U.getX(q) * S[f][0] / k, U.getY(q) * S[f][1] / k); } return g; }
  const board = (w, hh) => new THREE.PlaneGeometry(w, hh);

  // ---- Bits that stand round a track ---------------------------------------------------------------------------------------------
  const WOOD = P('matte', '#8d7250'), STEEL = P('metal', '#9aa0a4'), DARK = P('matte', '#1d1c1b'), WHITE = P('matte', '#eeeae0'), ORANGE = P('gloss', '#e8641f'), RED = P('gloss', '#c8301f');
  /** A stake with a painted top at (x, z). */
  function peg(k, x, z, c, tall = 0.85) { const y = h(x, z); k.box(WOOD, 0.045, tall, 0.045, x, y + tall / 2 - 0.06, z); k.box(c, 0.05, 0.17, 0.05, x, y + tall - 0.13, z); return y + tall - 0.09; }
  /** A string of little flags between two points, sagging. */
  function bunting(k, a, b, cols) {
    const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(2, Math.round(L / 0.55)), p = [], c = new THREE.Color(), at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 0.9 * t * (1 - t) * Math.min(0.55, L * 0.06), a[2] + (b[2] - a[2]) * t];
    for (let i = 0; i < n; i++) { const A = at((i + 0.12) / n), B = at((i + 0.88) / n), y = 0.2, m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - y, (A[2] + B[2]) / 2], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...A, ...B, ...m], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); k.add(cols[i % cols.length], g); }
  }
  /** A flag on a bent pole, facing across yaw. */
  function feather(k, mat, x, z, yaw, flip = false, tall = 3.3) {
    const y = h(x, z), sx = Math.cos(yaw), sz = -Math.sin(yaw), line = along([[0, 0, 0], [0, tall * 0.55, 0], [0.05, tall * 0.85, 0], [0.42, tall, 0]]); k.tube(DARK, [0, 0.3, 0.6, 0.85, 1].map(t => { const q = line(t); return [x + sx * q[0], y + q[1] - 0.1, z + sz * q[0]]; }), 0.022, { n: 12, seg: 5 });
    k.add(mat, sheet(8, 2, (t, v) => { const q = line(0.2 + 0.8 * t), w = 0.72 * Math.sqrt(1 - Math.pow(Math.max(0, t - 0.55) / 0.45, 2) * 0.86), o = q[0] + 0.02 + (w - (t > 0.9 ? 0.2 : 0)) * v, bow = 0.07 * Math.sin(v * 3 + t * 5); return [x + sx * o + sz * bow, y + q[1] - 0.1, z + sz * o - sx * bow]; }, (t, v) => [flip ? 1 - v : v, t]));
  }
  /** A sign on two posts, readable from both sides: faces yaw and its back. */
  function sign(k, mat, x, z, yaw, w, hh, up, back = mat) {
    const y = h(x, z), sx = Math.cos(yaw), sz = -Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw); for (const s of [1, -1]) { k.box(WOOD, 0.1, up + hh + 0.4, 0.1, x + sx * s * (w / 2 - 0.12), y + (up + hh) / 2 - 0.2, z + sz * s * (w / 2 - 0.12), { ry: yaw }); }
    k.box(DARK, w + 0.06, hh + 0.06, 0.05, x + fx * 0.07, y + up + hh / 2, z + fz * 0.07, { ry: yaw }); k.add(mat, board(w, hh), { x: x + fx * 0.1, y: y + up + hh / 2, z: z + fz * 0.1, ry: yaw }); if (back) k.add(back, board(w, hh), { x: x - fx * 0.055, y: y + up + hh / 2, z: z - fz * 0.055, ry: yaw + Math.PI });
    for (const s of [1, -1]) W.addCollider(x + sx * s * (w / 2 - 0.12), z + sz * s * (w / 2 - 0.12), 0.12, 'post');
  }
  const put = (k, name) => { const g = k.mesh(name); root.add(g); return g; };

  // ---- The track's edges --------------------------------------------------------------------------------------------------------
  function edges() {
    const straw = pic(128, 128, (g, w, hh) => { g.fillStyle = '#c9a24e'; g.fillRect(0, 0, w, hh); for (let i = 0; i < 900; i++) { g.strokeStyle = ['#e2c275', '#a37d34', '#d6b160', '#8d6a2b'][i % 4]; g.beginPath(); const x = wxRand() * w, y = wxRand() * hh; g.moveTo(x, y); g.lineTo(x + (wxRand() - 0.5) * 26, y + (wxRand() - 0.5) * 7); g.stroke(); } g.fillStyle = '#d8452a'; g.fillRect(0, 34, w, 4); g.fillRect(0, 90, w, 4); });
    const arrow = pic(256, 128, (g, w, hh) => { g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, w, hh); g.fillStyle = '#c8301f'; for (let i = 0; i < 3; i++) { const x = 22 + i * 78; g.beginPath(); g.moveTo(x, 12); g.lineTo(x + 34, 12); g.lineTo(x + 70, 64); g.lineTo(x + 34, 116); g.lineTo(x, 116); g.lineTo(x + 36, 64); g.fill(); } });
    const flag = pic(96, 384, (g, w, hh) => { g.fillStyle = '#e8641f'; g.fillRect(0, 0, w, hh); g.fillStyle = '#17181a'; g.fillRect(0, hh - 60, w, 60); g.fillRect(0, 0, 12, hh); g.save(); g.translate(w / 2 + 6, hh / 2); g.rotate(-Math.PI / 2); mid(g); g.fillStyle = '#fff'; fit(g, 'MAGPIE', 0, 0, 250, 66, 'italic 900'); g.restore(); }, { m: { side: THREE.DoubleSide } });
    const parts = [Kit(), Kit(), Kit()], part = s => parts[Math.min(2, Math.floor((((s % MX.len) + MX.len) % MX.len) / MX.len * 3))], cols = [ORANGE, WHITE, P('gloss', '#1f6fb8'), WHITE], e = MX.w + 0.95;
    const curve = s => MX.k[((Math.round(s / MX.ds) % MX.n) + MX.n) % MX.n], gap = (s, side) => side < 0 && (s < 21 || s > MX.len - 1);   // the way in from the pits, after the line
    // stakes down both sides; flags on strings along the start straight and round the outside of the corners
    const n = Math.round(MX.len / 7.5);
    for (const side of [1, -1]) {
      let last = null;
      for (let i = 0; i <= n; i++) {
        const s = i / n * MX.len, k = part(s), c = curve(s), out = Math.sign(c) !== side && Math.abs(c) > 0.035, v = side * (e + (out ? 1.6 : 0)), q = Mx.point(MX, s, v); if (gap(s, side) || (i === n && !gap(0, side))) { last = null; continue; }
        const top = peg(k, q.x, q.z, i % 2 ? ORANGE : WHITE), want = s < 92 || s > MX.len - 34 || out; if (last && want) bunting(k, last, [q.x, top, q.z], cols); last = [q.x, top, q.z];
      }
    }
    // the inside of each tight corner: tyres on edge, half in the ground; the outside: arrows and bales
    let run = 0, runS = 0; const tyre = new THREE.TorusGeometry(0.27, 0.1, 6, 9, Math.PI); let t = 0;
    for (let i = 0; i <= MX.n; i++) {
      const s = i * MX.ds, c = curve(s), tight = Math.abs(c) > 0.062, side = Math.sign(c);
      if (tight) { if (!run) runS = s; run++; if (i % Math.round(1.25 / MX.ds || 1) === 0) { const q = Mx.point(MX, s, side * (MX.w + 0.3)); part(s).add(t++ % 2 ? WHITE : DARK, tyre, { x: q.x, y: h(q.x, q.z) - 0.02, z: q.z, ry: q.yaw + Math.PI / 2 }); } }
      if (run && (!tight || i === MX.n)) {
        const len = run * MX.ds, sd = Math.sign(curve(runS + len / 2)); if (len > 6) for (const f of [0.12, 0.42, 0.72]) {
          const at = runS + len * f, q = Mx.point(MX, at, -sd * (MX.w + 4.6)), k = part(at), y = h(q.x, q.z), face = q.yaw + Math.PI - sd * 0.5; k.box(WOOD, 0.07, 1.5, 0.07, q.x, y + 0.7, q.z); k.add(arrow, board(1.3, 0.65), { x: q.x + Math.sin(face) * 0.05, y: y + 1.15, z: q.z + Math.cos(face) * 0.05, ry: face, s: [sd > 0 ? 1 : 1, 1, 1], rz: sd > 0 ? Math.PI : 0 });
          k.box(DARK, 1.34, 0.69, 0.03, q.x, y + 1.15, q.z, { ry: face }); W.addCollider(q.x, q.z, 0.1, 'post');
        }
        run = 0;
      }
    }
    const bale = (s, v, turn = 0, up = 0) => { const q = Mx.point(MX, s, v); part(s).add(straw, new THREE.BoxGeometry(1, 0.46, 0.5, 1, 1, 1), { x: q.x, y: h(q.x, q.z) + 0.21 + up, z: q.z, ry: q.yaw + Math.PI / 2 + turn }); if (!up) W.addCollider(q.x, q.z, 0.45, 'bale'); };
    for (const s of [-1.2, 1.2]) for (const v of [1, -1]) bale(s, v * (MX.w + 1.5), 0.08 * s);
    for (const j of MX.jumps) if (j.kind === 'table' || j.kind === 'double') {   // flags and bales mark the lip of the big ones
      for (const v of [1, -1]) { const q = Mx.point(MX, j.lip, v * (MX.w + 1.5)); feather(part(j.lip), flag, q.x, q.z, q.yaw + (v > 0 ? 0 : Math.PI), v > 0); W.addCollider(q.x, q.z, 0.08, 'post'); bale(j.lip - 3, v * (MX.w + 1.7), 0.1); bale(j.lip - 4.2, v * (MX.w + 1.75), -0.05); }
    }
    parts.forEach((k, i) => put(k, 'edge' + i)); return { straw, flag, bale };
  }

  // ---- The start ------------------------------------------------------------------------------------------------------------------
  function start() {
    const k = Kit(), L = Mx.point(MX, 0, 0), yaw = L.yaw, lx = Math.cos(yaw), lz = -Math.sin(yaw), y0 = h(L.x, L.z), half = MX.w + 1.3, T = 4.6;
    const banner = pic(1024, 128, (g, w, hh) => { g.fillStyle = '#17181a'; g.fillRect(0, 0, w, hh); chequer(g, 0, 0, 96, hh, 32); chequer(g, w - 96, 0, 96, hh, 32); g.fillStyle = '#e8641f'; g.fillRect(96, hh - 12, w - 192, 12); mid(g); g.fillStyle = '#f7f3e8'; fit(g, 'PINDAN MOTOCROSS PARK', w / 2, 60, w - 240, 78); });
    for (const s of [1, -1]) {
      const x = L.x + lx * half * s, z = L.z + lz * half * s, y = h(x, z); for (const a of [-0.17, 0.17]) for (const b of [-0.17, 0.17]) k.box(STEEL, 0.05, T + y0 - y, 0.05, x + a, (T + y0 + y) / 2, z + b);
      for (let q = 0; q < 9; q++) { const yy = y + 0.3 + q * 0.5; k.box(STEEL, 0.03, 0.6, 0.03, x + 0.17, yy, z, { rx: q % 2 ? 0.6 : -0.6 }); k.box(STEEL, 0.03, 0.6, 0.03, x - 0.17, yy, z, { rx: q % 2 ? -0.6 : 0.6 }); k.box(STEEL, 0.6, 0.03, 0.03, x, yy, z + 0.17, { rz: q % 2 ? 0.95 : -0.95 }); k.box(STEEL, 0.6, 0.03, 0.03, x, yy, z - 0.17, { rz: q % 2 ? -0.95 : 0.95 }); }
      k.box(DARK, 0.7, 0.1, 0.7, x, y + 0.04, z); W.addCollider(x, z, 0.3, 'post');
    }
    for (const [dy, dz] of [[0, 0.16], [0, -0.16], [0.95, 0.16], [0.95, -0.16]]) k.box(STEEL, half * 2 + 0.4, 0.05, 0.05, L.x + Math.sin(yaw) * dz, y0 + T - 0.75 + dy, L.z + Math.cos(yaw) * dz, { ry: yaw });
    for (const f of [1, -1]) k.add(banner, board(half * 2 - 0.2, 1.06), { x: L.x + Math.sin(yaw) * 0.2 * f, y: y0 + T - 0.28, z: L.z + Math.cos(yaw) * 0.2 * f, ry: yaw + (f > 0 ? 0 : Math.PI) });
    // the line itself, painted across the dirt
    const line = pic(512, 32, (g, w, hh) => { chequer(g, 0, 0, w, hh, 16); speck(g, w, hh, 700, 0.5); }, { m: { transparent: true, opacity: 0.86, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide } });
    k.add(line, sheet(3, 24, (t, v) => { const q = Mx.point(MX, t * 0.7, (v - 0.5) * MX.w * 2.02); return [q.x, h(q.x, q.z) + 0.03, q.z]; }, (t, v) => [v, t]));
    // the gate: a steel sill, eight bars that stand up in front of you and fall back flat when it drops
    const G = Mx.point(MX, GATE_S, 0), gy = h(G.x, G.z), bar = Kit(); k.box(STEEL, MX.w * 2 + 0.4, 0.05, 0.3, G.x, gy + 0.02, G.z, { ry: yaw });
    for (let i = 0; i < 8; i++) { const x = (i - 3.5) * 1.12; bar.box(i % 2 ? WHITE : RED, 1.02, 0.05, 0.05, x, 0.5, 0).box(STEEL, 1.02, 0.04, 0.04, x, 0.27, 0); for (const q of [-0.46, 0, 0.46]) bar.box(STEEL, 0.035, 0.5, 0.035, x + q, 0.25, 0); }
    bars = bar.mesh('gate'); bars.position.set(G.x, gy + 0.05, G.z); bars.rotation.order = 'YXZ'; bars.rotation.y = yaw; root.add(bars);
    // a red and a green light on the right-hand leg, where you look from the gate
    const lm = (c) => new THREE.MeshBasicMaterial({ color: c }), box = [L.x - lx * (half - 0.75), y0 + 2.6, L.z - lz * (half - 0.75)], back = yaw + Math.PI; k.box(DARK, 0.42, 0.95, 0.14, box[0], box[1], box[2], { ry: yaw });
    lamps = ['#3a0d08', '#0b2a12'].map((c, i) => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.165, 18), lm(c)); m.position.set(box[0] + Math.sin(back) * 0.08, box[1] + (i ? -0.22 : 0.22), box[2] + Math.cos(back) * 0.08); m.rotation.y = back; root.add(m); return m; });
    put(k, 'start'); setGate(1, true);
  }

  // ---- The club -----------------------------------------------------------------------------------------------------------------------
  function club(straw) {
    const k = Kit(), wall = iron('#8f3b26'), roof = iron('#d6d0c0'), S = SHED, y0 = h(S.x, S.z) + 0.02, x0 = S.x - S.w / 2, x1 = S.x + S.w / 2, zf = FRONT, zb = S.z + S.d / 2, conc = P('matte', '#a39b8c');
    k.box(conc, S.w + 1, 0.16, S.d + 3.4, S.x, y0 + 0.02, S.z - 1.2);
    k.add(wall, mBox(S.w, S.h, 0.1, 1.4), { x: S.x, y: y0 + S.h / 2, z: zb }); for (const x of [x0, x1]) k.add(wall, mBox(0.1, S.h, S.d, 1.4), { x, y: y0 + S.h / 2, z: S.z });
    const face = (a, b, lo, hi) => k.add(wall, mBox(b - a, hi - lo, 0.1, 1.4), { x: (a + b) / 2, y: y0 + (lo + hi) / 2, z: zf }); face(x0, x0 + 0.5, 0, S.h); face(x0 + 5.2, x0 + 5.9, 0, S.h); face(x1 - 0.7, x1, 0, S.h); face(x0 + 0.5, x0 + 5.2, 2.7, S.h); face(x0 + 5.9, x1 - 0.7, 0, 0.98); face(x0 + 5.9, x1 - 0.7, 2.35, S.h);
    k.add(roof, mBox(S.w + 0.9, 0.07, S.d + 3.6, 1.4), { x: S.x, y: y0 + S.h + 0.2, z: S.z - 1.3, rx: -0.085 }); for (const x of [x0 + 0.2, S.x, x1 - 0.2]) { k.cyl(STEEL, 0.05, 0.05, S.h - 0.15, x, y0 + (S.h - 0.15) / 2, zf - 2.7); W.addCollider(x, zf - 2.7, 0.12, 'post'); }
    k.box(DARK, S.w - 0.3, S.h - 0.2, 0.04, S.x, y0 + S.h / 2, zb - 0.1); k.box(conc, S.w - 0.2, 0.05, S.d - 0.2, S.x, y0 + 0.11, S.z);
    // the counter window, and what hangs behind it
    k.box(WOOD, 4.6, 0.07, 0.6, x0 + 8.1, y0 + 1.02, zf - 0.12); k.box(P('matte', '#d8d2c4'), 4.4, 0.9, 0.05, x0 + 8.1, y0 + 1.8, zb - 0.2); for (let i = 0; i < 5; i++) { const x = x0 + 6.3 + i * 0.88, c = ['#d9342b', '#1f6fb8', '#e8b322', '#f3f1ea', '#2f9e54'][i]; k.add(P('gloss', c), new THREE.SphereGeometry(0.15, 12, 9), { x, y: y0 + 2.02, z: zb - 0.42, s: [1, 1, 1.18] }); k.box(DARK, 0.2, 0.09, 0.06, x, y0 + 2.02, zb - 0.6); }
    // the bay: bench, tool chest, tyres on the wall
    k.box(WOOD, 3.2, 0.08, 0.7, x0 + 2.8, y0 + 0.95, zb - 0.55); for (const x of [x0 + 1.35, x0 + 4.25]) k.box(WOOD, 0.08, 0.92, 0.6, x, y0 + 0.5, zb - 0.55); k.box(RED, 0.7, 1.0, 0.45, x0 + 0.62, y0 + 0.6, zb - 1.7); for (let i = 0; i < 4; i++) k.add(DARK, new THREE.TorusGeometry(0.27, 0.075, 7, 18), { x: x0 + 1.5 + i * 0.75, y: y0 + 2.25, z: zb - 0.22 });
    const name = pic(1024, 128, (g, w, hh) => { g.fillStyle = '#f3efe4'; g.fillRect(0, 0, w, hh); g.fillStyle = '#17181a'; g.fillRect(0, hh - 16, w, 16); chequer(g, 0, 0, 64, hh - 16, 16); chequer(g, w - 64, 0, 64, hh - 16, 16); mid(g); g.fillStyle = '#c8301f'; fit(g, 'PINDAN DIRT BIKES', w / 2, 58, w - 180, 84, 'italic 900'); });
    k.box(DARK, 8.4, 1.05, 0.05, S.x, y0 + S.h - 0.02, zf - 3.02); k.add(name, board(8.3, 0.98), { x: S.x, y: y0 + S.h - 0.02, z: zf - 3.055, ry: Math.PI });
    for (const dx of [-3.6, 0, 3.6]) W.addCollider(S.x + dx, S.z + 0.4, 2.5, 'building');
    for (const q of STANDS) { const y = h(q.x, q.z); k.box(STEEL, 0.05, 0.05, 0.9, q.x + 0.16, y + 0.03, q.z, { ry: q.yaw }); }
    // out the side: water tank, tyre stack, a loo
    k.cyl(P('matte', '#c9c3b1'), 1.05, 1.05, 2, x1 + 1.6, y0 + 1.05, S.z + 1.2, { seg: 20 }); k.cyl(P('matte', '#b5ae9b'), 0.4, 1.08, 0.22, x1 + 1.6, y0 + 2.16, S.z + 1.2, { seg: 20 }); W.addCollider(x1 + 1.6, S.z + 1.2, 1.05, 'building');
    for (let i = 0; i < 4; i++) k.add(DARK, new THREE.TorusGeometry(0.29, 0.1, 7, 16), { x: x0 - 0.8, y: y0 + 0.12 + i * 0.19, z: zf + 0.3 + (i % 2) * 0.06, rx: Math.PI / 2 });
    { const x = x0 - 1.4, z = S.z + 2.3, y = h(x, z); k.box(P('matte', '#2f7fa3'), 1.1, 2.15, 1.1, x, y + 1.08, z); k.box(WHITE, 1.2, 0.12, 1.2, x, y + 2.2, z); k.box(P('matte', '#d9e6ea'), 0.8, 1.85, 0.03, x, y + 1.0, z - 0.56); W.addCollider(x, z, 0.7, 'building'); }
    // the shelter where riders leave their bikes (dirt.js stands them in it): a skillion roof on four posts, a wheel rail for each
    { const x = 892, z = 411.4, y = h(x, z), top = [2.75, 2.35]; for (const a of [0, 1]) for (const b of [-3.9, 0, 3.9]) { const X = x + (a ? 1.75 : -1.75), Z = z + b; k.box(WOOD, 0.1, top[a] + 0.3, 0.1, X, y + top[a] / 2 - 0.15, Z); W.addCollider(X, Z, 0.1, 'post'); }
      k.add(roof, mBox(4.4, 0.06, 8.6, 1.4), { x, y: y + 2.62, z, rz: -0.114 }); k.box(WOOD, 0.07, 0.16, 8.2, x - 1.75, y + 2.66, z); k.box(WOOD, 0.07, 0.16, 8.2, x + 1.75, y + 2.27, z);
      for (let i = 0; i < 4; i++) k.box(STEEL, 0.9, 0.05, 0.05, x - 0.95, y + 0.05, 408.8 + i * 1.75 + 0.13);
      const s = pic(768, 96, (g, w, hh) => { g.fillStyle = '#17181a'; g.fillRect(0, 0, w, hh); mid(g); g.fillStyle = '#f0a04a'; fit(g, "RIDERS' BIKES", w / 2, hh / 2 + 3, w - 60, 66); }); k.box(DARK, 0.04, 0.46, 3.5, x - 1.81, y + 2.86, z); k.add(s, board(3.4, 0.42), { x: x - 1.84, y: y + 2.86, z, ry: -Math.PI / 2 }); }
    // shade tents for the locals, with an esky, a table and a jerry can each
    [['#1f6fb8', 877.6], ['#e8b322', 883.4]].forEach(([c, x], i) => {
      const z = 393.2, y = h(x, z), top = P('matte', c), e = 1.5; for (const a of [1, -1]) for (const b of [1, -1]) k.box(STEEL, 0.045, 2.15, 0.045, x + a * e, y + 1.07, z + b * e);
      k.add(top, sheet(8, 1, (t, v) => { const a = (t * 4 + 0.5) * Math.PI / 2, r = v ? 0.02 : e * 1.46; return [x + Math.cos(a) * r, y + (v ? 2.95 : 2.12), z + Math.sin(a) * r]; })); for (const a of [0, 1, 2, 3]) k.box(top, 3.05, 0.22, 0.02, x + (a % 2 ? (a - 2) * e : 0), y + 2.05, z + (a % 2 ? 0 : (a - 1) * e), { ry: a % 2 ? Math.PI / 2 : 0 });
      k.box(P('matte', '#e2ded2'), 1.5, 0.04, 0.6, x - 0.4, y + 0.74, z - 0.9); for (const q of [-1.05, 0.25]) k.box(STEEL, 0.03, 0.72, 0.5, x + q, y + 0.36, z - 0.9); k.box(P('gloss', i ? '#c8301f' : '#2d6fa8'), 0.6, 0.36, 0.36, x + 0.95, y + 0.2, z - 0.95); k.box(WHITE, 0.62, 0.07, 0.38, x + 0.95, y + 0.41, z - 0.95); k.box(P('gloss', '#c8301f'), 0.3, 0.36, 0.15, x - 1.1, y + 0.18, z + 0.9);
    });
    // a rail between the pits and the track, with bunting, open where you ride in
    for (let z = 384.5; z < 434; z += 9) { const L = Math.min(9, 434 - z), c = W.addCollider(867.4, z + L / 2, 0.3, 'building'), g = [0, L / 2, L].map(d => h(867.4, z + d)); c.box = [0.08, (Math.max(...g) - Math.min(...g) + 1.6) / 2, L / 2]; c.yaw = 0; c.y0 = Math.min(...g) - 0.5; c.top = 1.1; }   // solid to wheels: go round it
    let last = null; for (let z = 383; z <= 434; z += 3) { const x = 867.4, y = h(x, z); k.box(WOOD, 0.1, 1.2, 0.1, x, y + 0.5, z); W.addCollider(x, z, 0.14, 'post'); const p = [x, y + 1.02, z]; if (last) { k.box(WOOD, 0.05, 0.12, Math.hypot(3, y - last[1] + 1.02), x, (p[1] + last[1]) / 2 - 0.02, z - 1.5, { rx: Math.atan2(last[1] - p[1], 3) * -1 * -1 }); bunting(k, [x - 0.04, last[1] - 0.2, z - 3], [x - 0.04, p[1] - 0.2, z], [ORANGE, WHITE, P('gloss', '#1f6fb8'), WHITE]); } last = p; }
    const inn = pic(512, 160, (g, w, hh) => { g.fillStyle = '#1e7a3c'; g.fillRect(0, 0, w, hh); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, hh - 16); mid(g); g.fillStyle = '#fff'; fit(g, 'RIDERS THIS WAY', w / 2, hh / 2 + 4, w - 60, 72); }); sign(k, inn, 866.2, 449.6, Math.PI / 2, 2.2, 0.69, 1.0);
    // lights for the evening
    const poles = [[868.6, 436.6], [868.6, 389]]; for (const [x, z] of poles) { const y = h(x, z); k.cyl(STEEL, 0.07, 0.1, 7.2, x, y + 3.6, z); k.box(STEEL, 0.08, 0.08, 1.9, x, y + 7.1, z); for (const a of [-0.7, 0, 0.7]) k.box(DARK, 0.12, 0.3, 0.42, x - 0.1, y + 7.02, z + a, { rz: -0.5 }); W.addCollider(x, z, 0.16, 'pole'); }
    Lamps.setExtra('park', poles.flatMap(([x, z]) => [{ x: x - 2.4, z, y: h(x, z) + 6.9, kind: 'canopy' }, { x: x + 4, z, y: h(x, z) + 6.9, kind: 'canopy' }]).concat([{ x: S.x - 2.6, z: zf - 1.4, y: y0 + S.h - 0.2, kind: 'canopy' }, { x: S.x + 2.6, z: zf - 1.4, y: y0 + S.h - 0.2, kind: 'canopy' }]));
    for (const [x, z, r] of [[873, 432.5, 0.3], [874.1, 432.9, -0.2], [873.6, 431.4, 1.2]]) { k.add(straw, new THREE.BoxGeometry(1, 0.46, 0.5), { x, y: h(x, z) + 0.22, z, ry: r }); W.addCollider(x, z, 0.45, 'bale'); }
    put(k, 'club');
  }
  /** The results boards along the rail: comp ids and their headings. */
  function results(list) {
    const k = Kit(); list.forEach(([id, title, sub], i) => { const x = 869.4, z = 397 + i * 4.5, m = new THREE.MeshStandardMaterial({ map: W.addCompBoard(id, title, sub), roughness: 0.7, vertexColors: true }); sign(k, m, x, z, Math.PI / 2, 3.5, 2.19, 0.75, null); });
    put(k, 'boards');
  }
  /** The sign on the highway, and the bush loop: its trailhead, its pegs, arrows where it turns. */
  function bush() {
    const k = Kit(), big = pic(1024, 420, (g, w, hh) => { g.fillStyle = '#17181a'; g.fillRect(0, 0, w, hh); chequer(g, 0, 0, w, 48, 24); chequer(g, 0, hh - 48, w, 48, 24); mid(g); g.fillStyle = '#f7f3e8'; fit(g, 'PINDAN MOTOCROSS PARK', w / 2, 142, w - 70, 90); g.fillStyle = '#f0a04a'; fit(g, 'BIKES . RACING . VISITORS WELCOME', w / 2, 232, w - 120, 52); g.fillStyle = '#e8641f'; g.fillRect(w / 2 - 260, 286, 520, 66); g.fillStyle = '#fff'; fit(g, 'TURN IN HERE', w / 2, 321, 480, 50); });
    sign(k, big, 897.6, 394.6, 0, 3.9, 1.6, 1.1);
    const A = Mx.point(TR, 2, 3.2), t = pic(768, 384, (g, w, hh) => { g.fillStyle = '#5a3b22'; g.fillRect(0, 0, w, hh); g.strokeStyle = '#efd9a8'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, hh - 28); mid(g); g.fillStyle = '#efd9a8'; fit(g, 'SPINIFEX LOOP', w / 2, 110, w - 80, 96); fit(g, (TR.len / 1000).toFixed(1) + ' KM BIKE TRAIL', w / 2, 210, w - 160, 60); g.fillStyle = '#f0a04a'; fit(g, 'FOLLOW THE ORANGE PEGS', w / 2, 300, w - 160, 48); });
    sign(k, t, A.x, A.z, A.yaw + Math.PI, 2.2, 1.1, 0.9);
    const n = Math.round(TR.len / 19); for (let i = 1; i < n; i++) { const s = i / n * TR.len, side = i % 2 ? 1 : -1, q = Mx.point(TR, s, side * 1.75); if (W.waterAt(q.x, q.z) > h(q.x, q.z)) continue; peg(k, q.x, q.z, ORANGE, 0.7); }
    const arr = pic(128, 128, (g, w, hh) => { g.fillStyle = '#e8641f'; g.fillRect(0, 0, w, hh); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(20, 24); g.lineTo(60, 24); g.lineTo(108, 64); g.lineTo(60, 104); g.lineTo(20, 104); g.lineTo(64, 64); g.fill(); });
    let was = 0; for (let i = 0; i < TR.n; i++) { const c = TR.k[i], s = i * TR.ds; if (Math.abs(c) > 0.045 && s - was > 45) { was = s; const sd = Math.sign(c), q = Mx.point(TR, s, -sd * 2.6), y = h(q.x, q.z), f = q.yaw + Math.PI; k.box(WOOD, 0.06, 1.1, 0.06, q.x, y + 0.5, q.z); k.add(arr, board(0.42, 0.42), { x: q.x + Math.sin(f) * 0.05, y: y + 0.92, z: q.z + Math.cos(f) * 0.05, ry: f, rz: sd > 0 ? Math.PI : 0 }); } }
    put(k, 'bush');
  }

  /** Builds it all, once, with the world. boards: [[comp id, heading, sub-heading]]. */
  function init(boards) { const e = edges(); start(); club(e.straw); results(boards); bush(); W.root.add(root); }

  // ---- What moves ---------------------------------------------------------------------------------------------------------------------
  /** The gate: 0 stands up across the track, 1 lies flat. It falls in a blink and is lifted by hand. */
  function setGate(to, now) { dropTo = to; if (now) { drop = to; dropV = 0; } }
  /** The lights: 'red', 'green' or '' for off. */
  function setLights(s) { if (!lamps) return; lamps[0].material.color.set(s === 'red' ? '#ff3a24' : '#3a0d08'); lamps[1].material.color.set(s === 'green' ? '#38f07a' : '#0b2a12'); }
  /** Every frame. px, pz: where you are. */
  function draw(dt, px, pz) {
    root.visible = Math.hypot(px - 780, pz - 420) < tune.parkViewM; if (!root.visible) return;
    if (dropTo > drop) { dropV += 26 * dt; drop = Math.min(1, drop + dropV * dt); } else if (dropTo < drop) { dropV = 0; drop = Math.max(0, drop - dt * 1.6); } bars.rotation.x = -drop * 1.52;
  }

  return { init, draw, setGate, setLights, slot, root, SHED, FRONT, STANDS, HOME, SLOTS, GATE_S, Kit, peg, tools: { pic, fit, mid, speck, chequer, iron, mBox, board, peg, bunting, feather, sign, WOOD, STEEL, DARK, WHITE, ORANGE, RED }, get drop() { return drop; } };
})();
