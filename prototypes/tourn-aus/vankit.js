// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-26
//
// vankit.js: what the caravans and camper trailers look like, shut for the road and set up in camp. All drawn in code from each
// van's own figures (CATALOGUE.vans): the body is a side profile pulled across its width, its sides are one painted picture, and
// everything of one finish is one mesh. userData.open(k) sets it up: k = 0 on the road, 1 in camp (legs down, roof up, awning
// out, canvas standing, chairs on the mat); userData.glow(n) lights it, 0 to 1. Fictional vans and brand.
// Axes: +x left (the kerb side: the door and the awning), +y up from the ground, +z ahead; the axle at z = 0.
'use strict';

window.VanKit = (() => {
  const T = () => window.THREE, cl = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const { Kit, P, sheet } = window.BikeKit, HPI = Math.PI / 2;
  const WHITE = P('gloss', '#efefe9'), PALE = P('gloss', '#d9dad4'), GREY = P('gloss', '#7d8387'), INK = P('gloss', '#1b1d20'), DARK = P('matte', '#232528'), RUBBER = P('matte', '#17181a'), GALV = P('metal', '#aab1b5'), ALU = P('metal', '#cfd4d6'), STEEL = P('metal', '#8d9499'), PLATE = P('metal', '#5d6367'),
    AMBER = P('gloss', '#ff9a2a'), TAIL = P('gloss', '#c0261a'), GAS = P('gloss', '#e8e9e6'), WOOD = P('matte', '#9a7348');
  const R = { camper: 0.37, pop: 0.335, van: 0.335, offroad: 0.4 }, Y0 = { camper: 0.6, pop: 0.47, van: 0.47, offroad: 0.64 };

  // ---- Pictures -------------------------------------------------------------------------------------------------------------
  const pics = new Map();
  // tinted glass: the sky across the top of it, a gleam corner to corner, curtains tied back behind. [by day, lit from inside]
  let panes = null;
  function paneTex() {
    if (panes) return panes; const make = draw => { const c = document.createElement('canvas'); c.width = 128; c.height = 96; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
    const curtain = (g, a, b) => { for (const s of [0, 1]) { g.save(); if (s) { g.translate(128, 0); g.scale(-1, 1); } g.beginPath(); g.moveTo(0, 0); g.lineTo(34, 0); g.quadraticCurveTo(26, 52, 11, 62); g.quadraticCurveTo(17, 78, 19, 96); g.lineTo(0, 96); g.closePath(); g.fillStyle = a; g.fill(); g.strokeStyle = b; g.lineWidth = 1.6; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(i * 7, 0); g.quadraticCurveTo(i * 5, 50, i * 2.4, 62); g.lineTo(i * 3.8, 96); g.stroke(); } g.restore(); } };
    panes = [make(g => { const q = g.createLinearGradient(0, 0, 0, 96); q.addColorStop(0, '#4c6473'); q.addColorStop(0.42, '#2a3a44'); q.addColorStop(0.55, '#182228'); q.addColorStop(1, '#11181c'); g.fillStyle = q; g.fillRect(0, 0, 128, 96); curtain(g, 'rgba(196,186,164,0.2)', 'rgba(20,26,30,0.35)'); g.fillStyle = 'rgba(190,214,226,0.16)'; g.beginPath(); g.moveTo(58, 0); g.lineTo(84, 0); g.lineTo(44, 96); g.lineTo(18, 96); g.fill(); g.beginPath(); g.moveTo(93, 0); g.lineTo(101, 0); g.lineTo(61, 96); g.lineTo(53, 96); g.fill(); }),
      make(g => { const q = g.createRadialGradient(64, 34, 6, 64, 48, 84); q.addColorStop(0, '#ffffff'); q.addColorStop(1, '#9a8468'); g.fillStyle = q; g.fillRect(0, 0, 128, 96); curtain(g, 'rgba(120,84,46,0.55)', 'rgba(70,44,22,0.5)'); })];
    return panes;
  }
  /** A picture as a material, kept: draw(g, w, h) once for each key. */
  function pic(key, w, h, draw, o = {}) {
    if (pics.has(key)) return pics.get(key); const THREE = T(), c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (o.rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...o.rep); }
    const m = new THREE.MeshStandardMaterial(Object.assign({ map: t, roughness: 0.42 }, o.m)); pics.set(key, m); return m;
  }
  function shade(c, k) { const q = parseInt(c.slice(1), 16), f = v => cl(Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k), 0, 255); return 'rgb(' + f(q >> 16) + ',' + f((q >> 8) & 255) + ',' + f(q & 255) + ')'; }
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  function word(g, t, x, y, max, px, wt) { do { g.font = wt + ' ' + px + 'px Arial, Helvetica, sans-serif'; px -= 2; } while (g.measureText(t).width > max && px > 10); g.fillText(t, x, y); }
  /** Both sides of a van: right side on top, left below; each covers the body from tail to nose and y0 to the roof. */
  function sideArt(def, paint) {
    const off = def.draw === 'offroad', short = def.name.split(' ')[0].toUpperCase(), num = (def.name.match(/\d+/) || [''])[0];
    return pic('side' + def.draw + paint, 2048, 1024, (g, w, h) => {
      const H = h / 2; seed = 11;
      for (const s of [0, 1]) {
        g.save(); g.beginPath(); g.rect(0, s * H, w, H); g.clip(); g.translate(0, s * H);
        g.save(); if (s) { g.translate(w, 0); g.scale(-1, 1); }   // the shapes: tail on the left, nose on the right; mirrored for the left side
        const base = g.createLinearGradient(0, 0, 0, H); base.addColorStop(0, off ? '#e3e3dd' : '#f6f6f1'); base.addColorStop(1, off ? '#cfcfc8' : '#e6e6de'); g.fillStyle = base; g.fillRect(0, 0, w, H);
        if (def.draw === 'pop') for (let y = 10; y < H; y += 21) { g.fillStyle = 'rgba(60,64,66,0.10)'; g.fillRect(0, y, w, 3); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(0, y + 3, w, 3); }   // ribbed aluminium
        else for (const x of [0.2, 0.42, 0.66, 0.86]) { g.fillStyle = 'rgba(40,44,48,0.16)'; g.fillRect(w * x, 0, 3, H); }
        const band = (y0, y1, a0, a1, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, H * y0); g.bezierCurveTo(w * 0.36, H * (y0 + 0.02), w * 0.56, H * (y1 + 0.12), w, H * y1); g.lineTo(w, H * (y1 + a1)); g.bezierCurveTo(w * 0.56, H * (y1 + 0.12 + a1 * 1.2), w * 0.36, H * (y0 + 0.02 + a0), 0, H * (y0 + a0)); g.fill(); };
        if (def.draw === 'pop') { g.fillStyle = paint; g.fillRect(0, H * 0.58, w, H * 0.42); g.fillStyle = shade(paint, -0.35); g.fillRect(0, H * 0.555, w, H * 0.025); for (let y = 10; y < H; y += 21) { g.fillStyle = 'rgba(0,0,0,0.13)'; g.fillRect(0, y, w, 3); } }
        else if (off) { band(0.5, 0.1, 0.34, 0.16, '#2b2e31'); band(0.6, 0.22, 0.2, 0.1, paint); band(0.86, 0.36, 0.035, 0.02, paint); g.fillStyle = '#34373a'; g.fillRect(0, H * 0.8, w, H * 0.2); for (let x = 0; x < w; x += 16) for (let y = 0; y < 7; y++) { g.save(); g.translate(x + (y % 2) * 8, H * 0.81 + y * 14); g.rotate((x / 16 + y) % 2 ? 0.7 : -0.7); g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(-5, -1.5, 10, 3); g.restore(); } }
        else { band(0.68, 0.2, 0.16, 0.05, paint); band(0.86, 0.29, 0.07, 0.03, shade(paint, 0.45)); band(0.95, 0.36, 0.03, 0.015, '#8b9094'); }
        // red dust thrown up from the wheels, and the shade under the roof's edge
        const d = g.createLinearGradient(0, H * 0.72, 0, H); d.addColorStop(0, 'rgba(150,80,45,0)'); d.addColorStop(1, 'rgba(150,80,45,0.32)'); g.fillStyle = d; g.fillRect(0, H * 0.72, w, H * 0.28); for (let i = 0; i < 500; i++) { g.fillStyle = 'rgba(140,72,40,' + (0.16 * rnd()).toFixed(3) + ')'; g.beginPath(); g.arc(rnd() * w * 0.62, H * (0.99 - rnd() * rnd() * 0.42), 1 + rnd() * 5, 0, 7); g.fill(); }
        const t = g.createLinearGradient(0, 0, 0, H * 0.1); t.addColorStop(0, 'rgba(30,34,38,0.28)'); t.addColorStop(1, 'rgba(30,34,38,0)'); g.fillStyle = t; g.fillRect(0, 0, w, H * 0.1); g.restore();
        // the words read the right way round on both sides
        g.textBaseline = 'middle'; g.textAlign = s ? 'right' : 'left'; const x0 = s ? w * 0.965 : w * 0.035, dir = s ? -1 : 1; g.fillStyle = def.draw === 'pop' ? '#f6f2e6' : off ? '#f4f4ee' : '#2b3034';
        const wy = def.draw === 'pop' ? 0.72 : off ? 0.66 : 0.5; const mw = w * (s ? (def.draw === 'pop' ? 0.145 : 0.125) : def.draw === 'pop' ? 0.24 : off ? 0.17 : 0.115); word(g, short, x0, H * wy, mw, off ? 74 : 82, 'italic 900'); g.fillStyle = def.draw === 'pop' ? 'rgba(246,242,230,0.75)' : off ? paint : shade(paint, -0.1); word(g, (num ? num + '  ' : '') + (off ? 'OUTBACK' : 'TOURER'), x0 + dir * 4, H * (wy + 0.085), mw * 0.8, 30, '700');
        g.restore();
      }
    }, { m: { roughness: 0.36 } });
  }
  const stripes = paint => pic('awn' + paint, 256, 256, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#e9e3d2' : paint; g.fillRect(i * w / 8, 0, w / 8 + 1, h); } g.fillStyle = 'rgba(0,0,0,0.12)'; for (let i = 0; i < 8; i++) g.fillRect(i * w / 8, 0, 2, h); for (let i = 0; i < 700; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(60,40,20,0.06)'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 14, 1); } }, { m: { roughness: 0.92, side: 2 } });
  const mat = paint => pic('mat' + paint, 512, 256, (g, w, h) => {
    g.fillStyle = '#2d3f4a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e8e2cf'; g.lineWidth = 6; g.strokeRect(12, 12, w - 24, h - 24); g.lineWidth = 3; g.strokeRect(24, 24, w - 48, h - 48);
    for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) { const x = 58 + i * 66, y = 56 + j * 72; g.fillStyle = (i + j) % 2 ? paint : '#e8e2cf'; g.beginPath(); g.moveTo(x, y - 26); g.lineTo(x + 26, y); g.lineTo(x, y + 26); g.lineTo(x - 26, y); g.fill(); g.fillStyle = '#2d3f4a'; g.beginPath(); g.moveTo(x, y - 11); g.lineTo(x + 11, y); g.lineTo(x, y + 11); g.lineTo(x - 11, y); g.fill(); }
    for (let i = 0; i < 1500; i++) { g.fillStyle = 'rgba(150,85,50,' + (0.2 * rnd()).toFixed(3) + ')'; g.fillRect(rnd() * w, rnd() * h, 2, 1); }
  }, { m: { roughness: 0.95 } });
  const cloth = () => pic('canvas', 128, 128, (g, w, h) => { g.fillStyle = '#c3ad85'; g.fillRect(0, 0, w, h); for (let i = 0; i < 128; i += 2) { g.fillStyle = 'rgba(90,70,40,0.09)'; g.fillRect(i, 0, 1, h); g.fillRect(0, i, w, 1); } for (let i = 0; i < 500; i++) { g.fillStyle = i % 2 ? 'rgba(255,245,215,0.10)' : 'rgba(80,60,34,0.10)'; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 6, 1 + rnd() * 3); } }, { rep: [1, 1], m: { roughness: 0.94, side: 2 } });
  const solarM = () => pic('solar', 256, 128, (g, w, h) => { g.fillStyle = '#101b2c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) for (let j = 0; j < 6; j++) { const q = g.createLinearGradient(i * w / 12, j * h / 6, (i + 1) * w / 12, (j + 1) * h / 6); q.addColorStop(0, '#1c3153'); q.addColorStop(1, '#132341'); g.fillStyle = q; g.fillRect(i * w / 12 + 1.5, j * h / 6 + 1.5, w / 12 - 3, h / 6 - 3); } g.strokeStyle = '#c4c9cc'; g.lineWidth = 5; g.strokeRect(2, 2, w - 4, h - 4); }, { m: { roughness: 0.34, metalness: 0 } });
  const plateM = () => pic('plate', 256, 96, (g, w, h) => { g.fillStyle = '#f3efe2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#20344a'; g.lineWidth = 5; g.strokeRect(5, 5, w - 10, h - 10); g.fillStyle = '#20344a'; g.textAlign = 'center'; g.textBaseline = 'middle'; word(g, 'TOUR 30', w / 2, h / 2 + 3, 220, 58, '900'); });

  // ---- Shapes -----------------------------------------------------------------------------------------------------------------
  /** Corners [[z, y, radius], ...] to a rounded outline [[z, y], ...]. */
  function round(cs, n = 6) {
    const out = []; for (let i = 0; i < cs.length; i++) {
      const a = cs[(i + cs.length - 1) % cs.length], b = cs[i], c = cs[(i + 1) % cs.length], r = b[2] || 0, la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]); if (!r) { out.push([b[0], b[1]]); continue; }
      const q = Math.min(r, la * 0.49, lc * 0.49), A = [b[0] + (a[0] - b[0]) / la * q, b[1] + (a[1] - b[1]) / la * q], C = [b[0] + (c[0] - b[0]) / lc * q, b[1] + (c[1] - b[1]) / lc * q]; for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; out.push([u * u * A[0] + 2 * u * t * b[0] + t * t * C[0], u * u * A[1] + 2 * u * t * b[1] + t * t * C[1]]); }
    }
    return out;
  }
  /** An outline walked in even steps, so a tube along it does not swing wide at the corners. */
  function even(pts, step = 0.07, open = false) { const out = [], n = pts.length; for (let i = 0; i < n - (open ? 1 : 0); i++) { const a = pts[i], b = pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(l / step)); for (let k = 0; k < m; k++) out.push([mix(a[0], b[0], k / m), mix(a[1], b[1], k / m)]); } if (open) out.push(pts[n - 1]); return out; }
  /** A flat shape from an outline [[a, b], ...] facing +z, with uv(a, b). */
  function flat(pts, uv, holes = []) { const THREE = T(), s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); for (const h of holes) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1])))); const g = new THREE.ShapeGeometry(s), A = g.attributes.position, U = g.attributes.uv; if (uv) for (let i = 0; i < A.count; i++) { const q = uv(A.getX(i), A.getY(i)); U.setXY(i, q[0], q[1]); } return g; }
  const rr = (w, h, r) => flat(round([[-w / 2, -h / 2, r], [w / 2, -h / 2, r], [w / 2, h / 2, r], [-w / 2, h / 2, r]], 4), (a, b) => [a / w + 0.5, b / h + 0.5]);
  /** The outline pulled across the width: closed strip with its edges kept sharp where it turns hard. col(z, y) -> a finish. */
  function skin(k, pts, W, col) {
    const THREE = T(), n = pts.length, N = []; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; N.push([(b[1] - a[1]) / l, -(b[0] - a[0]) / l, l]); }
    const avg = (i, j) => { const a = N[i], b = N[j]; if (a[0] * b[0] + a[1] * b[1] < 0.75) return null; const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y); return [x / l, y / l]; };
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n]; if (N[i][2] < 1e-4) continue; const na = avg((i + n - 1) % n, i) || N[i], nb = avg(i, (i + 1) % n) || N[i], g = new THREE.BufferGeometry(), w = W / 2;
      g.setAttribute('position', new THREE.Float32BufferAttribute([-w, a[1], a[0], w, a[1], a[0], w, b[1], b[0], -w, b[1], b[0]], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, na[1], na[0], 0, na[1], na[0], 0, nb[1], nb[0], 0, nb[1], nb[0]], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      const c = col((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); if (c) k.add(c, g);
    }
  }
  function wheel(k, x, z, r, off) {
    const THREE = T(), s = Math.sign(x); k.add(RUBBER, new THREE.TorusGeometry(r - 0.095, 0.1, 10, 26), { x, y: r, z, ry: HPI, s: [1, 1, 1.12] }); k.cyl(RUBBER, r - 0.1, r - 0.1, 0.15, x, r, z, { rz: HPI, seg: 20 });
    k.cyl(off ? INK : ALU, r - 0.13, r - 0.13, 0.17, x + s * 0.012, r, z, { rz: HPI, seg: 20 }); k.cyl(DARK, r - 0.17, r - 0.17, 0.175, x + s * 0.014, r, z, { rz: HPI, seg: 18 }); const n = off ? 8 : 6;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; k.box(off ? GREY : ALU, 0.03, 0.05, r - 0.16, x + s * 0.09, r + Math.cos(a) * (r - 0.15) / 2, z + Math.sin(a) * (r - 0.15) / 2, { rx: a - HPI }); } k.cyl(off ? AMBER : STEEL, 0.05, 0.05, 0.03, x + s * 0.11, r, z, { rz: HPI, seg: 12 });
    if (off) for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; for (const t of [-0.055, 0.055]) k.box(RUBBER, 0.07, 0.035, 0.05, x + t, r + Math.cos(a) * (r + 0.004), z + Math.sin(a) * (r + 0.004), { rx: a }); }
  }
  /** The drawbar: an A-frame to the coupling, gas bottles, a tap, the jockey wheel. front: the body's nose; tow: the coupling. */
  function drawbar(k, def, W, y, front, tow, off) {
    for (const s of [1, -1]) k.tube(GALV, [[s * W * 0.34, y, front - 0.5], [s * W * 0.3, y, front - 0.05], [s * 0.07, y - 0.02, tow - 0.3]], 0.05, { n: 6, seg: 6 }); k.box(GALV, 0.12, 0.09, 0.36, 0, 0.47, tow - 0.14); k.box(INK, 0.1, 0.1, 0.17, 0, 0.48, tow - 0.02); k.box(GALV, W * 0.42, 0.05, 0.06, 0, y, front + (tow - front) * 0.3);
    for (const s of def.draw === 'camper' ? [] : [1, -1]) { k.cyl(GAS, 0.15, 0.15, 0.4, s * 0.17, y + 0.29, front + 0.26, { seg: 18 }); k.ball(GAS, 0.15, s * 0.17, y + 0.49, front + 0.26); k.cyl(STEEL, 0.07, 0.08, 0.1, s * 0.17, y + 0.64, front + 0.26); }
    if (off) { k.box(PLATE, W * 0.72, 0.42, 0.34, 0, y + 0.27, front + 0.64 * Math.min(1, (tow - front) * 0.36) + 0.22); }
  }
  const kitBall = k => { const THREE = T(); k.ball = (p, r, x, y, z, o = {}) => k.add(p, new THREE.SphereGeometry(r, 14, 9), Object.assign({ x, y, z }, o)); return k; };
  const K = () => kitBall(Kit());

  // ---- Camp: what comes out when you stop ---------------------------------------------------------------------------------------
  /** A folding camp chair facing +z. */
  function chair(k, x, z, yaw, c) {
    const p = P('matte', c), s = Math.sin(yaw), q = Math.cos(yaw), at = (a, y, b) => [x + a * q + b * s, y, z - a * s + b * q];
    for (const e of [-0.27, 0.27]) { k.tube(STEEL, [at(e, 0.02, 0.26), at(e, 0.44, -0.2), at(e, 0.98, -0.34)], 0.013, { n: 8, seg: 5 }); k.tube(STEEL, [at(e, 0.02, -0.24), at(e, 0.44, 0.22), at(e, 0.62, 0.25)], 0.013, { n: 8, seg: 5 }); k.tube(DARK, [at(e, 0.63, 0.27), at(e, 0.62, -0.26)], 0.024, { n: 2, seg: 6 }); }
    k.add(p, sheet(5, 4, (t, v) => at(mix(-0.26, 0.26, v), 0.44 - 0.05 * Math.sin(v * Math.PI) - 0.03 * t, mix(0.24, -0.2, t)))); k.add(p, sheet(5, 4, (t, v) => { const b = 0.05 * Math.sin(v * Math.PI); return at(mix(-0.26, 0.26, v), mix(0.42, 0.98, t), mix(-0.2, -0.34, t) - b); }));
  }
  /** The table under the awning, with what is on it: two mugs, a lantern, a loaf and the stove. */
  function table(k, x, z, stove) {
    k.box(ALU, 0.62, 0.03, 1.2, x, 0.72, z); for (const a of [-0.26, 0.26]) for (const b of [-0.52, 0.52]) k.cyl(STEEL, 0.014, 0.014, 0.72, x + a, 0.36, z + b); k.cyl(P('gloss', '#2f6ea3'), 0.042, 0.038, 0.09, x + 0.12, 0.78, z + 0.36); k.cyl(P('gloss', '#c8502e'), 0.042, 0.038, 0.09, x - 0.08, 0.78, z + 0.46);
    k.cyl(DARK, 0.06, 0.07, 0.04, x - 0.18, 0.755, z + 0.2); k.cyl(P('gloss', '#c8a53a'), 0.05, 0.05, 0.04, x - 0.18, 0.9, z + 0.2); k.box(WOOD, 0.2, 0.02, 0.3, x + 0.1, 0.745, z + 0.08);
    if (stove) cooker(k, x, 0.735, z - 0.3);
  }
  /** A two-burner stove with a pan on it: its middle at (x, z), standing at y. */
  function cooker(k, x, y, z) { k.box(P('gloss', '#3b6b52'), 0.36, 0.1, 0.56, x, y + 0.05, z); k.box(P('gloss', '#3b6b52'), 0.02, 0.26, 0.56, x - 0.19, y + 0.22, z, { rz: 0.2 }); for (const s of [0.13, -0.13]) { k.cyl(DARK, 0.09, 0.09, 0.02, x, y + 0.11, z + s, { seg: 14 }); k.cyl(STEEL, 0.035, 0.035, 0.03, x, y + 0.115, z + s); } k.cyl(INK, 0.125, 0.105, 0.045, x + 0.01, y + 0.145, z - 0.13, { seg: 20 }); k.box(DARK, 0.24, 0.018, 0.03, x + 0.24, y + 0.155, z - 0.13); k.cyl(STEEL, 0.095, 0.095, 0.13, x, y + 0.185, z + 0.14, { seg: 16 }); }

  // ---- The vans --------------------------------------------------------------------------------------------------------------------
  /** Everything of a van. def: CATALOGUE.vans' entry; o: { paint, opts }. */
  function build(def, o = {}) {
    const THREE = T(), g = new THREE.Group(), paint = o.paint || def.colours[0], opts = o.opts || {}, D = window.Vans.derive(def), off = def.draw === 'offroad', W = def.beam, w = W / 2, H = def.h, y0 = Y0[def.draw], r = R[def.draw], F = D.nose, B = -D.tail; g.name = 'van';
    const pane = paneTex(), glass = new THREE.MeshStandardMaterial({ map: pane[0], emissiveMap: pane[1], roughness: 0.09, metalness: 0.3, emissive: '#ffb257', emissiveIntensity: 0 }), bulb = new THREE.MeshStandardMaterial({ color: '#fff1cf', roughness: 0.3, emissive: '#ffc978', emissiveIntensity: 0.05 }), glows = [[glass, 0.62], [bulb, 3]];
    const legs = new THREE.Group(), camp = new THREE.Group(), U = g.userData = { D, r, spots: {}, k: -1 }; g.add(legs, camp);
    if (def.draw === 'camper') camper(); else caravan();
    /** Sets it up: k 0..1. */
    U.awnIn = false; U.open = k => { const key = k + (U.awnIn ? 10 : 0); if (key === U.k) return; U.k = key; U.pose(cl(k, 0, 1)); };
    /** Its lights: n 0..1. */
    U.glow = n => { if (n === U.n) return; U.n = n; for (const [m, a] of glows) m.emissiveIntensity = m === bulb ? 0.05 + n * a : n * a; };
    U.drop = () => { glass.dispose(); bulb.dispose(); for (const m of U.mine || []) m.dispose(); g.traverse(q => { if (q.isMesh) q.geometry.dispose(); }); };
    U.open(0); U.glow(0); return g;

    /** The awning: a roll on the side that winds out over the mat. x, y: the roll; out: how far; drop: how much lower the front is. */
    function awning(x, y, zc, L, out, drop) {
      const roll = K(); roll.cyl(P('gloss', '#c9ccc8'), 0.075, 0.075, L, x, y, zc, { rx: HPI, seg: 14 }); for (const s of [1, -1]) roll.cyl(GREY, 0.082, 0.082, 0.08, x, y, zc + s * L / 2, { rx: HPI, seg: 14 }); const rollM = roll.mesh('roll'); (def.draw === 'camper' ? camp : g).add(rollM);
      const fab = new THREE.Mesh(sheet(8, 10, (t, v) => [t, -t * drop - 0.05 * Math.sin(t * Math.PI) * (0.6 + 0.4 * Math.sin(v * Math.PI)), mix(-L / 2, L / 2, v) * 0.985], (t, v) => [v * Math.max(1, Math.round(L / 1.6)), t]), stripes(paint).clone()); fab.material.map = stripes(paint).map.clone(); fab.material.map.wrapS = THREE.RepeatWrapping; fab.material.map.needsUpdate = true; fab.castShadow = fab.receiveShadow = true; fab.position.set(x + 0.03, y + 0.05, zc); camp.add(fab); U.mine = (U.mine || []).concat(fab.material);
      const val = new THREE.Mesh(sheet(24, 1, (t, v) => [0, -v * (0.15 + 0.035 * Math.abs(Math.sin(t * Math.PI * Math.round(L / 0.4)))), mix(-L / 2, L / 2, t)], (t, v) => [t * Math.max(1, Math.round(L / 1.6)), v * 0.2]), fab.material); camp.add(val);
      const bar = K(); bar.cyl(ALU, 0.035, 0.035, L, 0, 0, 0, { rx: HPI }); const barM = bar.mesh('bar'); camp.add(barM);
      const post = K(); for (const s of [1, -1]) { post.cyl(ALU, 0.022, 0.022, 1, 0, -0.5, s * (L / 2 - 0.05)); } const posts = post.mesh('posts'); camp.add(posts);
      const rope = K(); for (const s of [1, -1]) { rope.tube(P('matte', '#e8e0c8'), [[0, 0, s * (L / 2 - 0.05)], [0.85, -(y - drop), s * (L / 2 + 0.75)]], 0.007, { n: 1, seg: 4 }); rope.box(GALV, 0.02, 0.12, 0.02, 0.87, -(y - drop) + 0.04, s * (L / 2 + 0.76), { rz: 0.4 }); } const ropes = rope.mesh('ropes'); camp.add(ropes);
      const str = Kit(), n = Math.round(L / 0.42); for (let i = 0; i <= n; i++) str.add(bulb, new THREE.SphereGeometry(0.036, 8, 6), { y: -0.1 - 0.05 * Math.sin(i / n * Math.PI * 3) ** 2, z: mix(-L / 2 + 0.1, L / 2 - 0.1, i / n) }); str.tube(DARK, Array.from({ length: 13 }, (_, i) => [0, -0.06 - 0.05 * Math.sin(i / 12 * Math.PI * 3) ** 2, mix(-L / 2 + 0.1, L / 2 - 0.1, i / 12)]), 0.006, { n: 24, seg: 4 }); const strM = str.mesh('string'); camp.add(strM);
      return k => { const q = out * k, yb = y + 0.05 - drop * k; rollM.visible = def.draw !== 'camper' || k > 0.02; fab.scale.set(Math.max(0.01, q), k, 1); fab.visible = val.visible = barM.visible = k > 0.02; barM.position.set(x + 0.03 + q, yb - 0.02, zc); val.position.set(x + 0.05 + q, yb, zc); posts.position.set(x + 0.03 + q, yb, zc); posts.scale.y = yb; posts.visible = k > 0.3; ropes.position.copy(posts.position); ropes.visible = k > 0.97; strM.position.set(x + 0.02 + q, yb, zc); strM.visible = k > 0.9; };
    }
    /** The mat, the table and the chairs, on the ground beside it. U.ground(fn) sits each on the ground as it lies there. */
    function lounge(x, z, L, opt = {}) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(L, 2.1, 6, 3), mat(paint)); m.geometry.rotateX(-HPI); m.geometry.rotateY(HPI); m.receiveShadow = true; const gm = new THREE.Group(); gm.add(m); gm.position.set(x + 1.15, 0.025, z); camp.add(gm);
      const t = K(); table(t, 0, 0, opt.stove !== false); const tm = t.mesh('table'); tm.position.set(x + 0.62, 0, z - L * 0.24); camp.add(tm); const c = K(); chair(c, 0, 0.42, HPI + 0.25, shade6(paint)); chair(c, 0.12, -0.5, HPI - 0.35, '#31506b'); const cm = c.mesh('chairs'); cm.position.set(x + 1.35, 0, z + L * 0.2); camp.add(cm);
      U.spots.stove = [x + 0.62, 0.9, z - L * 0.24 - 0.3]; U.spots.sit = [x + 1.4, z + L * 0.2]; U.spots.fire = [x + 4.3, z + 0.2];
      U.loose = [gm, tm, cm]; const y = [0.025, 0, 0]; U.ground = fn => { U.loose.forEach((q, i) => { q.position.y = y[i] + fn(q.position.x, q.position.z); }); const a = fn(x + 1.15, z + L * 0.45), b = fn(x + 1.15, z - L * 0.45), e = fn(x + 2.1, z), f = fn(x + 0.2, z); gm.rotation.set(-Math.atan2(a - b, L * 0.9), 0, Math.atan2(e - f, 1.9)); };
      return k => { for (const q of U.loose) { q.visible = k > 0.8; const s = ss(0.8, 1, k); q.scale.setScalar(0.4 + 0.6 * s); } };
    }
    /** Corner legs and the jockey wheel, wound down as it is set up. */
    function stands(zs, x, y) {
      const l = K(); for (const z of zs) for (const s of [1, -1]) { l.box(GALV, 0.05, y - 0.04, 0.05, s * x, (y - 0.04) / 2, z); l.box(DARK, 0.2, 0.03, 0.2, s * x, 0.015, z); } const m = l.mesh('legs'); legs.add(m); const j = K(); j.cyl(GALV, 0.03, 0.03, 0.72, 0.17, 0.52, D.tow - 0.62); j.cyl(RUBBER, 0.1, 0.1, 0.06, 0.17, 0.1, D.tow - 0.62, { rz: HPI, seg: 16 }); j.box(STEEL, 0.02, 0.02, 0.16, 0.17, 0.9, D.tow - 0.7); const jm = j.mesh('jockey'); g.add(jm);
      U.jockey = jm; return k => { m.visible = k > 0.02; m.scale.y = 0.35 + 0.65 * ss(0, 0.4, k); m.position.y = (y - 0.04) * (1 - m.scale.y); };
    }

    function caravan() {
      const pop = def.draw === 'pop', top = pop ? H - 0.17 : H, two = def.axles > 1, gap = r * 2 + 0.09, zs = two ? [gap / 2, -gap / 2] : [0], A = (two ? gap / 2 : 0) + r + 0.1, ay = r * 2 + 0.07;
      const cs = pop ? [[B, y0 + 0.06, 0.05], [F - 0.12, y0, 0.08], [F, top - 0.95, 0.3], [F - 0.36, top, 0.34], [B, top, 0.2]] : off ? [[B + 0.62, y0, 0], [F - 0.36, y0, 0], [F, y0 + 0.4, 0.05], [F, top - 0.86, 0.16], [F - 0.86, top, 0.2], [B, top, 0.09], [B, y0 + 0.4, 0.04]] : [[B, y0 + 0.02, 0.06], [F - 0.3, y0, 0.05], [F, y0 + 0.34, 0.1], [F - 0.02, top - 1.02, 0.42], [F - 0.72, top, 0.52], [B, top, 0.16]];
      const out = round(cs), uv = s => (z, y) => { const u = (z - B) / (F - B), v = (y - y0) / (top - y0); return s > 0 ? [1 - u, v * 0.5] : [u, 0.5 + v * 0.5]; };
      // the sides, with the wheel arches cut out of the bottom edge
      const low = [], arch = [[-A, y0 - 0.01], [-A, ay - 0.16], [-A + 0.05, ay - 0.05], [-A + 0.16, ay], [A - 0.16, ay], [A - 0.05, ay - 0.05], [A, ay - 0.16], [A, y0 - 0.01]];
      let done = false; for (let i = 0; i < out.length; i++) { const a = out[i], b = out[(i + 1) % out.length]; low.push(a); if (!done && a[1] < y0 + 0.12 && b[1] < y0 + 0.12 && a[0] < -A && b[0] > A) { low.push(...arch); done = true; } }
      const art = sideArt(def, paint), k = K(), yb = y0 - 0.05;
      k.add(art, flat(low, (z, y) => uv(-1)(z, y)), { x: -w, ry: -HPI }); { const q = flat(low.map(p => [-p[0], p[1]]).reverse(), (z, y) => uv(1)(-z, y)); k.add(art, q, { x: w, ry: HPI }); }
      skin(k, out, W, (z, y) => (y < y0 + 0.02 && Math.abs(z) < A + 0.02 ? null : y < y0 + 0.05 ? DARK : off && y < y0 + 0.46 ? PLATE : pop && y < y0 + (top - y0) * 0.43 ? P('gloss', paint) : z > F - 0.02 - (pop ? 0.1 : 0) && y < y0 + 0.55 ? (off ? PLATE : PALE) : WHITE));
      k.box(DARK, W - 0.02, 0.04, F - B - (off ? 0.9 : 0.3), 0, y0 + 0.02, (F + B) / 2); for (const s of [1, -1]) k.tube(off ? INK : pop ? ALU : GREY, even(out).map(p => [s * (w + 0.004), p[1], p[0]]), 0.017, { n: 130, seg: 5, closed: true });
      for (const s of [1, -1]) { k.tube(off ? INK : GREY, arch.slice(1, 7).map(p => [s * (w + 0.012), p[1], p[0]]), off ? 0.045 : 0.026, { n: 26, seg: 6 }); k.box(DARK, 0.02, ay - y0 + 0.02, A * 2, s * (w - 0.3), (ay + y0) / 2, 0); k.box(DARK, 0.3, 0.02, A * 2, s * (w - 0.15), ay + 0.005, 0); for (const e of [1, -1]) k.box(DARK, 0.3, ay - y0, 0.02, s * (w - 0.15), (ay + y0) / 2, e * A); }
      for (const z of zs) for (const s of [1, -1]) wheel(k, s * (w - 0.13), z, r, off); for (const z of zs) k.cyl(DARK, 0.045, 0.045, W - 0.3, 0, r, z, { rz: HPI });
      for (const s of [1, -1]) k.box(GALV, 0.07, 0.12, F - B - 0.3, s * W * 0.3, yb - 0.04, (F + B) / 2); drawbar(k, def, W, yb - 0.02, F, D.tow, off);
      // windows, the door, hatches
      const mid = (y0 + top) / 2 + 0.2, wz = (F + B) / 2, win = (s, z, y, a, b, e = 0.07) => { k.add(INK, rr(a + 0.07, b + 0.07, e + 0.03), { x: s * (w + 0.012), y, z, ry: s * HPI }); k.add(glass, rr(a, b, e), { x: s * (w + 0.026), y, z, ry: s * HPI }); k.box(GREY, 0.03, 0.018, a + 0.1, s * (w + 0.03), y + b / 2 + 0.045, z); };
      const doorZ = pop ? B + 1.15 : B + 1.25, dw = 0.62, dh = Math.min(1.72, top - y0 - 0.2), dy = y0 + 0.06 + dh / 2;
      if (pop) { win(1, F - 1.05, mid, 0.95, 0.5); win(-1, F - 1.05, mid, 0.95, 0.5); win(-1, B + 1.0, mid, 0.95, 0.5); } else { win(1, F - 1.25, mid + 0.1, 0.85, 0.56); win(1, wz + 0.42, mid + 0.1, 0.8, 0.5); win(-1, F - 1.25, mid + 0.1, 0.85, 0.56); win(-1, B + 1.6, mid + 0.1, 1.15, 0.56); if (def.beds > 2) win(-1, B + 0.5, mid + 0.36, 0.52, 0.28, 0.05); }
      k.add(GREY, rr(dw + 0.08, dh + 0.08, 0.08), { x: w + 0.01, y: dy, z: doorZ, ry: HPI }); k.add(WHITE, rr(dw, dh, 0.06), { x: w + 0.022, y: dy, z: doorZ, ry: HPI }); k.add(DARK, rr(dw - 0.14, dh * 0.5, 0.04), { x: w + 0.027, y: dy + dh * 0.19, z: doorZ, ry: HPI }); k.add(glass, rr(dw - 0.2, dh * 0.46, 0.03), { x: w + 0.032, y: dy + dh * 0.19, z: doorZ, ry: HPI }); k.box(INK, 0.03, 0.12, 0.05, w + 0.045, dy - 0.12, doorZ + dw / 2 - 0.08); k.tube(ALU, [[w + 0.02, dy - 0.2, doorZ + dw / 2 + 0.14], [w + 0.07, dy - 0.1, doorZ + dw / 2 + 0.14], [w + 0.07, dy + 0.3, doorZ + dw / 2 + 0.14], [w + 0.02, dy + 0.4, doorZ + dw / 2 + 0.14]], 0.012, { n: 10, seg: 5 });
      const hatch = (s, z, y, a, b, c = PALE) => { k.add(GREY, rr(a + 0.03, b + 0.03, 0.04), { x: s * (w + 0.007), y, z, ry: s * HPI }); k.add(c, rr(a, b, 0.03), { x: s * (w + 0.013), y, z, ry: s * HPI }); k.cyl(INK, 0.02, 0.02, 0.02, s * (w + 0.02), y, z + a / 2 - 0.06, { rz: HPI, seg: 8 }); };
      for (const s of [1, -1]) hatch(s, F - 0.72, y0 + 0.28, 0.6, 0.3, off ? PLATE : PALE); hatch(-1, wz - 0.1, y0 + 0.72, 0.22, 0.16); hatch(-1, F - 1.5, y0 + 0.2, 0.24, 0.2); for (const y of [0.34, 0.72]) { k.add(GREY, rr(0.42, 0.2, 0.03), { x: -w - 0.01, y: y0 + y + 0.2, z: A + 0.42 < F - 1.8 ? A + 0.55 : wz + 0.65, ry: -HPI }); for (let i = 0; i < 4; i++) k.box(DARK, 0.012, 0.012, 0.36, -w - 0.016, y0 + y + 0.14 + i * 0.04, A + 0.42 < F - 1.8 ? A + 0.55 : wz + 0.65); }
      for (const s of [1, -1]) { for (const z of [B + 0.25, wz, F - 0.55]) k.box(z > wz ? AMBER : z < wz ? TAIL : AMBER, 0.02, 0.03, 0.07, s * (w + 0.014), pop ? y0 + 0.14 : top - 0.11, z); }
      // the nose and the tail
      const rake = pop ? 0 : 1, nY = top - (off ? 0.44 : 0.52), nZ = F - (off ? 0.44 : 0.3), nr = off ? Math.atan2(0.86, 0.86) : 0.62; if (!pop) { k.add(INK, rr(1.2, 0.56, 0.08), { y: nY, z: nZ + 0.015, rx: -nr }); k.add(glass, rr(1.12, 0.48, 0.06), { y: nY + 0.01, z: nZ + 0.03, rx: -nr }); } else { k.add(INK, rr(1.3, 0.5, 0.08), { y: top - 0.6, z: F + 0.002 - 0.05, rx: -0.12 }); k.add(glass, rr(1.22, 0.42, 0.06), { y: top - 0.6, z: F + 0.014 - 0.05, rx: -0.12 }); }
      for (const s of [1, -1]) { k.box(P('gloss', '#e9e9e4'), 0.05, 0.4, 0.02, s * (w - 0.08), y0 + 0.72, F + 0.003); k.ball(AMBER, 0.03, s * (w - 0.1), top - (pop ? 0.4 : 1.0), F - 0.02); }
      const by = off ? y0 + 0.36 : y0 + 0.03; k.box(off ? INK : GREY, W - 0.06, 0.14, 0.12, 0, by, B - 0.05); for (const s of [1, -1]) { k.box(INK, 0.17, 0.42, 0.04, s * (w - 0.17), y0 + 0.62, B - 0.015); k.box(TAIL, 0.13, 0.17, 0.02, s * (w - 0.17), y0 + 0.72, B - 0.04); k.box(AMBER, 0.13, 0.09, 0.02, s * (w - 0.17), y0 + 0.58, B - 0.04); k.box(WHITE, 0.13, 0.07, 0.02, s * (w - 0.17), y0 + 0.485, B - 0.04); k.box(TAIL, 0.08, 0.03, 0.02, s * (w - 0.2), top - 0.1, B - 0.012); }
      k.add(plateM(), new THREE.PlaneGeometry(0.37, 0.13), { x: 0.52, y: y0 + 0.36 + (off ? 0.12 : 0), z: B - 0.02, ry: Math.PI });
      { const z = B - 0.14, y = off ? y0 + 0.88 : y0 + 0.62, x = off ? -0.36 : 0; k.add(RUBBER, new THREE.TorusGeometry(r - 0.095, 0.1, 10, 26), { x, y, z }); k.cyl(off ? INK : WHITE, r - 0.08, r - 0.08, 0.16, x, y, z, { rx: HPI, seg: 24 }); if (!off) { k.cyl(P('gloss', paint), r - 0.14, r - 0.14, 0.165, x, y, z, { rx: HPI, seg: 24 }); k.cyl(WHITE, r - 0.2, r - 0.2, 0.17, x, y, z, { rx: HPI, seg: 24 }); } k.box(DARK, 0.1, 0.5, 0.08, x, y - 0.2, B - 0.04); }
      if (!pop) { k.add(INK, rr(1.0, 0.44, 0.07), { x: off ? 0.42 : 0, y: top - 0.55, z: B - 0.008, ry: Math.PI }); k.add(glass, rr(0.93, 0.37, 0.05), { x: off ? 0.42 : 0, y: top - 0.55, z: B - 0.02, ry: Math.PI }); }
      if (off) { for (const s of [1, -1]) { k.box(P('gloss', '#3f5236'), 0.17, 0.46, 0.33, s * 0.74, y0 + 0.44, F + 0.24); k.box(INK, 0.04, 0.08, 0.1, s * 0.74, y0 + 0.7, F + 0.24); } k.box(INK, 0.5, 0.1, 0.1, 0.42, y0 + 0.62, B - 0.1); k.cyl(P('gloss', paint), 0.045, 0.045, 1.05, 0.45, y0 + 0.72, B - 0.12, { rz: HPI }); }
      // the roof: lid, hatches, the cooler, solar
      const roof = K(), ry = pop ? 0 : top, rz0 = B + 0.12, rz1 = pop ? F - 0.42 : F - (off ? 0.9 : 0.8), n = cl(Math.round((def.solar + (opts.solar ? 200 : 0)) / 200), 0, 5);
      if (pop) { roof.add(WHITE, window.BikeKit.bar([{ z: B + 0.02, y: 0.06, w: W - 0.02, h: 0.1 }, { z: B + 0.1, y: 0.085, w: W + 0.05, h: 0.17 }, { z: F - 0.5, y: 0.085, w: W + 0.05, h: 0.17 }, { z: F - 0.36, y: 0.05, w: W - 0.1, h: 0.08 }], 9, 34)); }
      const ty = ry + (pop ? 0.17 : 0.01), spots = []; for (let i = 0; i < n; i++) spots.push([i % 2 ? -0.52 : 0.52, rz1 - 0.55 - Math.floor(i / 2) * 1.45]); for (const [x, z] of spots) { roof.box(ALU, 0.72, 0.03, 1.34, x, ty + 0.035, z); roof.add(solarM(), new THREE.PlaneGeometry(0.7, 1.32), { x, y: ty + 0.053, z, rx: -HPI }); }
      const az = mix(rz0, rz1, n > 2 ? 0.2 : 0.42); if (!pop) { roof.add(PALE, window.BikeKit.bar([{ z: az - 0.42, y: ty + 0.08, w: 0.5, h: 0.1 }, { z: az - 0.36, y: ty + 0.12, w: 0.66, h: 0.2 }, { z: az + 0.3, y: ty + 0.12, w: 0.66, h: 0.2 }, { z: az + 0.44, y: ty + 0.08, w: 0.5, h: 0.09 }], 6, 22)); for (let i = 0; i < 5; i++) roof.box(DARK, 0.4, 0.02, 0.02, 0, ty + 0.17, az - 0.38 + i * 0.012); }
      roof.box(P('gloss', '#3a4046'), 0.42, 0.06, 0.42, n > 2 ? 0 : 0.35, ty + 0.03, rz0 + 0.42); roof.cyl(ALU, 0.018, 0.018, 0.34, -0.8, ty + 0.17, rz0 + 0.28); roof.box(ALU, 0.5, 0.02, 0.05, -0.8, ty + 0.34, rz0 + 0.28); const roofM = roof.mesh('roof'); roofM.position.y = pop ? top : 0; g.add(roofM);
      let skirt = null; if (pop) { const c = K(), m = cloth(); const a = rz0 + 0.04, b = rz1 - 0.06; for (const s of [1, -1]) { c.add(m, sheet(1, 1, (t, v) => [s * (w - 0.06), v, mix(a, b, t)], (t, v) => [t * 7, v])); for (const q of [0.25, 0.72]) c.add(glass, new THREE.PlaneGeometry(0.8, 0.56), { x: s * (w - 0.05), y: 0.5, z: mix(a, b, q), ry: s * HPI }); } for (const [z, q] of [[a, Math.PI], [b, 0]]) c.add(m, sheet(1, 1, (t, v) => [mix(-w + 0.06, w - 0.06, t), v, z], (t, v) => [t * 4, v])); skirt = c.mesh('skirt'); skirt.position.y = top - 0.01; g.add(skirt); }
      g.add(k.mesh('body'));
      const aL = Math.min(F - B - 1.0, pop ? 3.3 : 4.3), az2 = pop ? F - 0.75 - aL / 2 : F - 0.95 - aL / 2, aw = awning(w + 0.07, top - (pop ? 0.02 : 0.13), az2, aL, 2.35, 0.32), lg = lounge(w + 0.1, az2, Math.min(aL, 3.7)), st = stands([B + 0.35, F - 0.5], w - 0.25, y0 - 0.02);
      const step = K(); step.box(PLATE, 0.3, 0.04, 0.6, w + 0.2, y0 * 0.5, doorZ); for (const s of [1, -1]) step.box(GALV, 0.03, y0 * 0.5, 0.03, w + 0.32, y0 * 0.25, doorZ + s * 0.27); const stepM = step.mesh('step'); camp.add(stepM); U.spots.door = [w + 0.75, 0, doorZ]; U.spots.power = [-w - 0.1, y0 + 0.5, B + 0.45]; U.top = top; U.awn = { x: w, z: az2, L: aL, out: 2.35 };
      U.pose = k => { st(k); aw(U.awnIn ? 0 : ss(0.35, 0.95, k)); lg(k); stepM.visible = k > 0.25; if (pop) { const u = ss(0.05, 0.5, k); roofM.position.y = top + 0.5 * u; skirt.visible = u > 0.02; skirt.scale.y = Math.max(0.01, 0.52 * u); } };
    }

    function camper() {
      const k = K(), tw = 0.72, y1 = 1.12, z0 = B, z1 = F, side = pic('tub' + paint, 512, 128, (q, a, b) => { q.fillStyle = paint; q.fillRect(0, 0, a, b); for (let i = 0; i < 9; i++) { const x = 12 + i * 56, l = q.createLinearGradient(x, 0, x + 30, 0); l.addColorStop(0, 'rgba(0,0,0,0.32)'); l.addColorStop(0.35, 'rgba(255,255,255,0.12)'); l.addColorStop(1, 'rgba(0,0,0,0.05)'); q.fillStyle = l; q.fillRect(x, 12, 30, b - 24); } q.fillStyle = 'rgba(150,80,45,0.35)'; for (let i = 0; i < 240; i++) { q.beginPath(); q.arc(rnd() * a, b - rnd() * rnd() * b * 0.7, 1 + rnd() * 4, 0, 7); q.globalAlpha = rnd() * 0.5; q.fill(); } q.globalAlpha = 1; });
      k.box(P('gloss', shade6(paint)), tw * 2, y1 - y0, z1 - z0, 0, (y0 + y1) / 2, (z0 + z1) / 2); for (const s of [1, -1]) { k.add(side, new THREE.PlaneGeometry(z1 - z0, y1 - y0), { x: s * (tw + 0.004), y: (y0 + y1) / 2, z: (z0 + z1) / 2, ry: s * HPI }); k.box(INK, 0.05, 0.05, z1 - z0 + 0.06, s * tw, y1, (z0 + z1) / 2); }
      for (const s of [1, -1]) { wheel(k, s * (tw + 0.17), 0, r, true); k.add(INK, sheet(12, 1, (t, v) => { const a = mix(-0.1, Math.PI + 0.1, t); return [s * mix(tw - 0.02, tw + 0.32, v), r + Math.sin(a) * (r + 0.1), Math.cos(a) * (r + 0.15)]; })); k.tube(INK, Array.from({ length: 15 }, (_, i) => { const a = mix(-0.1, Math.PI + 0.1, i / 14); return [s * (tw + 0.32), r + Math.sin(a) * (r + 0.1), Math.cos(a) * (r + 0.15)]; }), 0.03, { n: 28, seg: 6 }); k.box(TAIL, 0.12, 0.1, 0.03, s * (tw + 0.18), y0 + 0.2, B - 0.03); k.box(AMBER, 0.12, 0.06, 0.03, s * (tw + 0.18), y0 + 0.1, B - 0.03); k.box(INK, 0.28, 0.06, 0.05, s * (tw + 0.1), y0 + 0.04, B - 0.01); }
      k.cyl(DARK, 0.045, 0.045, tw * 2, 0, r, 0, { rz: HPI }); for (const s of [1, -1]) k.box(GALV, 0.06, 0.1, z1 - z0, s * 0.5, y0 - 0.06, (z0 + z1) / 2); drawbar(k, def, W, y0 - 0.06, F, D.tow, false);
      k.box(PLATE, 1.3, 0.5, 0.5, 0, y0 + 0.24, F + 0.32); k.box(INK, 1.32, 0.04, 0.52, 0, y0 + 0.5, F + 0.32); for (const s of [1, -1]) { k.box(P('gloss', '#3f5236'), 0.17, 0.44, 0.33, s * 0.8, y0 + 0.24, F + 0.3); } k.cyl(GAS, 0.14, 0.14, 0.38, 0, y0 + 0.2, F + 0.76, { seg: 16 }); k.box(GALV, 0.5, 0.03, 0.34, 0, y0 - 0.02, F + 0.76);
      k.add(RUBBER, new THREE.TorusGeometry(r - 0.095, 0.1, 10, 26), { x: -0.2, y: y0 + 0.36, z: B - 0.16 }); k.cyl(INK, r - 0.13, r - 0.13, 0.16, -0.2, y0 + 0.36, B - 0.16, { rx: HPI, seg: 20 }); k.add(plateM(), new THREE.PlaneGeometry(0.37, 0.13), { x: 0.52, y: y0 + 0.14, z: B - 0.012, ry: Math.PI }); g.add(k.mesh('body'));
      // the lid, folding over to the far side as the bed base, with the canvas under it
      const lid = K(), L = z1 - z0 + 0.04; lid.box(P('gloss', '#e4e5df'), tw * 2 + 0.06, 0.13, L, tw + 0.03, 0.065, 0); lid.box(GREY, tw * 2 + 0.08, 0.03, L + 0.02, tw + 0.03, 0.0, 0); if (def.solar || opts.solar) { lid.box(ALU, 0.72, 0.03, 1.34, tw, 0.15, 0); lid.add(solarM(), new THREE.PlaneGeometry(0.7, 1.32), { x: tw, y: 0.168, rx: -HPI }); } for (const s of [1, -1]) lid.box(INK, 0.1, 0.05, 0.08, tw * 2 + 0.05, 0.04, s * 0.7); const lidM = lid.mesh('lid'); lidM.position.set(-tw - 0.03, y1 + 0.03, (z0 + z1) / 2); g.add(lidM);
      const c = cloth().clone(); c.emissive = new THREE.Color('#ffa84e'); U.mine = [c]; glows.push([c, 0.25]); const t = Kit(), zc = (z0 + z1) / 2, zl = 1.34, X = [[-2.1, y1 + 0.05], [-2.16, 1.95], [-1.2, 2.58], [0.1, 2.78], [1.5, 2.5], [2.95, 2.06], [3.06, 0.02]], bed = -tw, fl = 0.02, trim = P('matte', shade6(paint, -0.15));
      t.add(c, sheet(X.length - 1, 5, (u, v) => { const i = Math.round(u * (X.length - 1)), q = 0.06 * Math.sin(v * Math.PI * 3) ** 2 * (i > 0 && i < X.length - 1 ? 1 : 0.3); return [X[i][0], X[i][1] - q, zc + mix(-zl, zl, v)]; }, (u, v) => [u * 9, v * 4]));
      const end = [[X[0][0], X[0][1]], [bed, y1 + 0.05], [bed + 1.46, y1 + 0.05], [bed + 1.46, fl], [X[6][0], fl], ...X.slice(1, 6).reverse()]; for (const s of [1, -1]) {
        const q = flat(end, (a, b) => [a * 1.6, b * 1.6]); t.add(c, q, { z: zc + s * zl, ry: 0 }); const o = s * 0.012; t.add(DARK, rr(0.8, 0.52, 0.06), { x: -1.25, y: 1.95, z: zc + s * zl + o }); t.add(DARK, rr(0.82, 0.56, 0.06), { x: 1.75, y: 1.45, z: zc + s * zl + o }); t.box(trim, 0.86, 0.08, 0.05, -1.25, 2.24, zc + s * (zl + 0.02)); t.box(trim, 0.88, 0.08, 0.05, 1.75, 1.76, zc + s * (zl + 0.02));
        t.tube(trim, even(X, 0.1, true).map(p => [p[0], p[1], zc + s * zl]), 0.025, { n: 80, seg: 5 }); }
      t.add(DARK, rr(0.8, 1.72, 0.1), { x: 3.03, y: 0.92, z: zc + 0.4, ry: HPI }); t.add(trim, sheet(6, 3, (u, v) => [3.07 + 0.05 * Math.sin(u * Math.PI * 3), mix(0.06, 1.78, u), zc + 0.84 + v * 0.16])); t.add(DARK, rr(0.7, 0.56, 0.06), { x: 3.015, y: 1.42, z: zc - 0.72, ry: HPI }); t.box(trim, 0.05, 0.08, 0.76, 3.04, 1.73, zc - 0.72); const tent = t.mesh('tent'); camp.add(tent); const props = K(); for (const s of [1, -1]) props.tube(STEEL, [[-2.05, y1, zc + s * 1.0], [-0.95, 0.62, zc + s * 1.0]], 0.02, { n: 1, seg: 6 }); const propM = props.mesh('props'); camp.add(propM);
      // the kitchen slides out of the tailgate; the awning over the door
      const kt = K(); kt.box(ALU, 0.62, 0.05, 1.5, 0, 0.83, 0); kt.box(P('gloss', shade6(paint)), 0.6, 0.2, 1.46, 0, 0.71, 0); kt.box(STEEL, 0.4, 0.02, 0.42, 0, 0.862, 0.46); kt.box(DARK, 0.32, 0.03, 0.34, 0, 0.862, 0.46); cooker(kt, 0, 0.855, -0.36); for (const s of [0.64, -0.64]) kt.cyl(STEEL, 0.016, 0.016, 0.62, 0.22, 0.31, s); const kM = kt.mesh('kitchen'); kM.position.set(tw - 0.2, 0, B - 0.9); kM.rotation.y = 0; camp.add(kM);
      const aw = awning(3.0, 2.06, zc, zl * 2 + 0.2, 1.9, 0.1), lg = lounge(3.05, zc, 2.7, { stove: false }), st = stands([B + 0.1, F - 0.1], tw - 0.1, y0 - 0.02); U.spots.stove = [tw - 0.2, 0.98, B - 1.26]; U.spots.door = [3.6, 0, zc + 0.4]; U.spots.power = [-tw, y0 + 0.3, B + 0.3]; U.top = 2.78; U.awn = { x: 3.0, z: zc, L: zl * 2, out: 1.9 }; U.wide = 3.1;
      U.pose = k => { st(k); const f = ss(0.05, 0.45, k), u = ss(0.35, 0.8, k); lidM.rotation.z = f * Math.PI; lidM.position.y = y1 + 0.03 + Math.sin(f * Math.PI) * 0.06; tent.visible = u > 0.02; tent.scale.set(0.55 + 0.45 * u, 0.4 + 0.6 * u, 1); propM.visible = f > 0.95; aw(U.awnIn ? 0 : ss(0.75, 1, k)); lg(k); kM.visible = k > 0.15; kM.position.z = B - 0.9 + 0.75 * (1 - ss(0.15, 0.4, k)); };
    }
  }
  function shade6(c, k = 0) { const q = parseInt(c.slice(1), 16), f = v => cl(Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k), 0, 255); return '#' + ((1 << 24) | (f(q >> 16) << 16) | (f((q >> 8) & 255) << 8) | f(q & 255)).toString(16).slice(1); }

  return { build, chair, table, cooker, round, flat, rr, pic, mat, stripes, K, shade: shade6, colours: { WHITE, PALE, GREY, INK, DARK, RUBBER, GALV, ALU, STEEL, PLATE, AMBER, TAIL, GAS, WOOD } };
})();
