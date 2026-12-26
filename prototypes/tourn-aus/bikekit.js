// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-26
//
// bikekit.js: what the dirt bikes and the riders' gear look like. All drawn in code at the size of the bike's own
// figures (CATALOGUE.bikes), with a fork that slides, a swingarm that swings, wheels that turn and bars that steer. A bike
// is a handful of meshes: colours are painted on the vertices, and only its graphics (plates, shrouds) are a picture.
// Fictional bikes and brand. Axes: +x left, +y up from the ground, +z ahead; the middle of the wheelbase at z = 0.
'use strict';

window.BikeKit = (() => {
  const T = () => window.THREE, cl = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // ---- Shared stuff the bikes are made of --------------------------------------------------------------------------------
  let mats = null; const art = new Map();
  function M() {
    if (mats) return mats; const S = o => new (T().MeshStandardMaterial)(Object.assign({ vertexColors: true, side: T().DoubleSide }, o));
    return (mats = { gloss: S({ roughness: 0.34 }), metal: S({ roughness: 0.36, metalness: 0.78 }), matte: S({ roughness: 0.9 }) });
  }
  const P = (m, c) => ({ m, c });   // a part's finish and its colour
  /** Gathers coloured parts into one mesh a finish. */
  function Kit() {
    const THREE = T(), by = new Map(), Mx = new THREE.Matrix4(), N = new THREE.Matrix3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), v = new THREE.Vector3(), col = new THREE.Color(), sc = new THREE.Vector3();
    const k = {
      /** o: { x, y, z, rx, ry, rz, s, both (and its mirror image on the other side) } */
      add(p, g, o = {}) {
        const mat = p.isMaterial ? p : M()[p.m]; col.set(p.isMaterial ? '#ffffff' : p.c);
        const put = side => {
          E.set(o.rx || 0, (o.ry || 0) * side, (o.rz || 0) * side); const s = Array.isArray(o.s) ? o.s : [o.s || 1, o.s || 1, o.s || 1]; Mx.compose(v.set((o.x || 0) * side, o.y || 0, o.z || 0), Q.setFromEuler(E), sc.set(s[0], s[1], s[2]));
          if (side < 0 && o.flip) { Mx.compose(v.set(o.x || 0, o.y || 0, o.z || 0), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0)), sc.set(s[0], s[1], s[2])); Mx.premultiply(new THREE.Matrix4().makeScale(-1, 1, 1)); }
          N.getNormalMatrix(Mx); let b = by.get(mat); if (!b) by.set(mat, b = { p: [], n: [], u: [], c: [], i: [] }); const G = g.attributes, at = b.p.length / 3, inv = Mx.determinant() < 0;
          for (let i = 0; i < G.position.count; i++) { v.fromBufferAttribute(G.position, i).applyMatrix4(Mx); b.p.push(v.x, v.y, v.z); v.fromBufferAttribute(G.normal, i).applyMatrix3(N).normalize(); b.n.push(v.x, v.y, v.z); b.u.push(G.uv ? G.uv.getX(i) : 0, G.uv ? G.uv.getY(i) : 0); b.c.push(col.r, col.g, col.b); }
          const n = g.index ? g.index.count : G.position.count, ix = i => at + (g.index ? g.index.getX(i) : i); for (let i = 0; i + 2 < n; i += 3) inv ? b.i.push(ix(i), ix(i + 2), ix(i + 1)) : b.i.push(ix(i), ix(i + 1), ix(i + 2));
        };
        put(1); if (o.both) put(-1); return k;
      },
      box: (p, w, h, d, x, y, z, o) => k.add(p, new THREE.BoxGeometry(w, h, d), Object.assign({ x, y, z }, o)),
      cyl: (p, a, b, h, x, y, z, o = {}) => k.add(p, new THREE.CylinderGeometry(a, b, h, o.seg || 12), Object.assign({ x, y, z }, o)),
      /** A bent tube; r may be a function of how far along it is (0..1), for exhausts. */
      tube(p, pts, r, o = {}) {
        const c = new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q)), !!o.closed, 'catmullrom', 0.5), n = o.n || pts.length * 5, seg = o.seg || 7, f = typeof r === 'function', g = new THREE.TubeGeometry(c, n, f ? 1 : r, seg, !!o.closed);
        if (f) { const A = g.attributes.position; for (let i = 0; i <= n; i++) { const q = c.getPointAt(i / n), w = r(i / n); for (let j = 0; j <= seg; j++) { const a = i * (seg + 1) + j; A.setXYZ(a, q.x + (A.getX(a) - q.x) * w, q.y + (A.getY(a) - q.y) * w, q.z + (A.getZ(a) - q.z) * w); } } g.computeVertexNormals(); }
        return k.add(p, g, o);
      },
      mesh(name) {
        const g = new THREE.Group(); g.name = name;
        for (const [m, b] of by) { const G = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', b.p, 3], ['normal', b.n, 3], ['uv', b.u, 2], ['color', b.c, 3]]) G.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); G.setIndex(b.i); const o = new THREE.Mesh(G, m); o.castShadow = o.receiveShadow = true; g.add(o); }
        return g;
      },
    };
    return k;
  }
  /** A smooth surface f(t, v) -> [x, y, z] over nt by nv squares. uv: [u0, v0, u1, v1] of the picture on it, u along t, or a function (t, v) -> [u, v]. */
  function sheet(nt, nv, f, uv = [0, 0, 1, 1], skip = null) {
    const THREE = T(), p = [], u = [], ix = []; for (let i = 0; i <= nt; i++) for (let j = 0; j <= nv; j++) { p.push(...f(i / nt, j / nv)); u.push(...(typeof uv === 'function' ? uv(i / nt, j / nv) : [mix(uv[0], uv[2], i / nt), mix(uv[1], uv[3], j / nv)])); }
    for (let i = 0; i < nt; i++) for (let j = 0; j < nv; j++) { if (skip && skip((i + 0.5) / nt, (j + 0.5) / nv)) continue; const a = i * (nv + 1) + j; ix.push(a, a + nv + 1, a + 1, a + 1, a + nv + 1, a + nv + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  /** Reads a list of points [[x, y, z], ...] at t (0..1), smoothly. */
  function along(pts) { const n = pts.length - 1; return t => { const u = cl(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(u)), k = u - i, a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(n, i + 2)]; return [0, 1, 2].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * k + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * k * k + (3 * b[j] - 3 * c[j] + d[j] - a[j]) * k * k * k)); }; }
  /** A panel between a top and a bottom edge, bulging out sideways. */
  const panel = (top, bot, bulge, uv, nt = 10, nv = 5) => { const a = along(top), b = along(bot); return sheet(nt, nv, (t, v) => { const A = a(t), B = b(t), q = bulge * Math.sin(v * Math.PI) * Math.min(1, t * 6, (1 - t) * 6 + 0.25); return [mix(B[0], A[0], v) + q, mix(B[1], A[1], v), mix(B[2], A[2], v)]; }, uv); };
  /** A block lofted along z through sections { z, y, w, h }: rounded rectangles, closed at both ends. */
  function bar(secs, sq = 4, n = 18) {
    const e = 2 / sq, m = secs.length - 1, pw = (c) => Math.sign(c) * Math.pow(Math.abs(c), e);
    return sheet(m + 2, n, (t, v) => { const i = Math.round(t * (m + 2)), s = secs[cl(i - 1, 0, m)], a = v * Math.PI * 2, k = i === 0 || i === m + 2 ? 0.001 : 1; return [pw(Math.cos(a)) * s.w / 2 * k, s.y + pw(Math.sin(a)) * s.h / 2 * k, s.z]; });
  }

  // ---- Graphics: number plates and shroud art, one picture a paint and number --------------------------------------------
  const INK = '#15171a';
  function lum(c) { const q = parseInt(c.slice(1), 16); return ((q >> 16) * 0.3 + ((q >> 8) & 255) * 0.59 + (q & 255) * 0.11) / 255; }
  /** The picture: front plate (left quarter), side plates (second quarter), left and right shrouds (the rest). */
  function decal(paint, num) {
    const key = paint + num; if (art.has(key)) return art.get(key); const THREE = T(), c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d'), light = lum(paint) > 0.6, two = light ? '#d9342b' : '#f3f1ea';
    const plate = x => { g.fillStyle = '#f6f5f0'; g.fillRect(x, 0, 256, 256); g.fillStyle = paint; g.fillRect(x, 0, 256, 26); g.fillRect(x, 230, 256, 26); g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic 900 ' + (String(num).length > 2 ? 118 : 168) + 'px Arial, Helvetica, sans-serif'; g.fillText(num, x + 124, 134); };
    plate(0); plate(256);
    for (const [x, dir] of [[512, 1], [768, -1]]) {
      g.save(); g.beginPath(); g.rect(x, 0, 256, 256); g.clip(); g.fillStyle = paint; g.fillRect(x, 0, 256, 256); g.translate(x + 128, 128); g.scale(dir, 1);
      g.fillStyle = two; g.beginPath(); g.moveTo(-128, 60); g.lineTo(60, -20); g.lineTo(128, -20); g.lineTo(128, 26); g.lineTo(70, 26); g.lineTo(-128, 128); g.fill(); g.fillStyle = INK; g.beginPath(); g.moveTo(-128, 116); g.lineTo(66, 34); g.lineTo(128, 34); g.lineTo(128, 128); g.lineTo(-128, 128); g.fill();
      g.scale(dir, 1); g.fillStyle = lum(paint) > 0.6 ? INK : '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic 900 54px Arial, Helvetica, sans-serif'; g.fillText('MAGPIE', 0, -62); g.restore();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.36, side: THREE.DoubleSide, vertexColors: true });
    // the back of a plate is bare plastic: wherever the picture would read backwards, leave it off
    m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  { vec2 px = dFdx(vMapUv), py = dFdy(vMapUv); if (px.x * py.y - px.y * py.x < 0.0) diffuseColor.rgb = vec3(0.022, 0.024, 0.027); }'); };
    m.customProgramCacheKey = () => 'bikeplate'; art.set(key, m); return m;
  }

  // ---- Wheels -----------------------------------------------------------------------------------------------------------------
  /** A spoked wheel about the x axis: R outside, w the tyre's width; rear ones carry a sprocket. lo: seen from a long way off. */
  function wheel(R, w, o) {
    const THREE = T(), k = Kit(), tr = w * 0.5, X = { ry: Math.PI / 2 }, rubber = P('matte', '#1b1a19'), Rt = R - tr * 0.92, n = o.lo ? 20 : 40; k.add(rubber, new THREE.TorusGeometry(Rt, tr * 0.9, o.lo ? 6 : 10, n), X);
    if (!o.lo) {   // blocks: a staggered pair down the middle and one on each shoulder
      const paddle = o.tyre === 'paddle' && o.rear, m = paddle ? 12 : o.tyre === 'hard' ? 42 : 34, tall = paddle ? 0.03 : o.tyre === 'trail' || o.tyre === 'hard' ? 0.011 : 0.017, len = 2 * Math.PI * R / m * (paddle ? 0.16 : 0.5), g = new THREE.BoxGeometry(paddle ? w * 0.9 : w * 0.2, tall * 2, len), g2 = new THREE.BoxGeometry(w * 0.16, tall * 1.8, len * 0.95), E = new THREE.Euler(), q = new THREE.Vector3();
      const knob = (geo, a, x, r, tilt) => { q.set(0, r, 0).applyEuler(E.set(a, 0, 0)); k.add(rubber, geo, { x, y: q.y, z: q.z, rx: a, rz: tilt }); };
      for (let i = 0; i < m; i++) { const a = i / m * Math.PI * 2, b = a + Math.PI / m; if (paddle) { knob(g, a, 0, R - tall * 0.9, 0); continue; } knob(g, a, w * 0.13, R - tall * 0.6, 0); knob(g, b, -w * 0.13, R - tall * 0.6, 0); knob(g2, b, w * 0.37, R - tr * 0.3, -0.75); knob(g2, a, -w * 0.37, R - tr * 0.3, 0.75); }
    }
    const rim = P('metal', o.rim), Rr = R - tr * 1.75; k.add(rim, new THREE.TorusGeometry(Rr, 0.011, 6, n), Object.assign({ s: [1, 1, w * 26] }, X));
    k.cyl(P('metal', '#c9ced2'), 0.032, 0.032, w * 0.95, 0, 0, 0, { rz: Math.PI / 2 }); for (const s of [1, -1]) k.cyl(P('metal', o.rim), 0.048, 0.048, 0.008, s * w * 0.38, 0, 0, { rz: Math.PI / 2, seg: o.lo ? 10 : 18 });
    const sp = o.lo ? 10 : 32, wire = P('metal', '#d6dade'), sg = new THREE.CylinderGeometry(o.lo ? 0.004 : 0.0022, o.lo ? 0.004 : 0.0022, 1, 3, 1, true);
    for (let i = 0; i < sp; i++) { const a = i / sp * Math.PI * 2, side = i % 2 ? 1 : -1, h = a + (i % 4 < 2 ? 0.55 : -0.55), A = new THREE.Vector3(side * w * 0.37, Math.cos(h) * 0.044, Math.sin(h) * 0.044), B = new THREE.Vector3(0, Math.cos(a) * Rr, Math.sin(a) * Rr), d = B.clone().sub(A), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); k.add(wire, sg, { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, z: (A.z + B.z) / 2, rx: e.x, ry: e.y, rz: e.z, s: [1, d.length(), 1] }); }
    const dR = o.rear ? 0.108 : 0.128, dx = o.rear ? -w * 0.5 : w * 0.6; k.add(P('metal', '#aeb4b8'), new THREE.RingGeometry(dR * 0.62, dR, o.lo ? 14 : 30), { x: dx, ry: Math.PI / 2 });
    if (o.rear) { k.add(P('metal', '#c8a13a'), new THREE.RingGeometry(0.052, 0.112, o.lo ? 14 : 30), { x: w * 0.56, ry: Math.PI / 2 }); if (!o.lo) for (let i = 0; i < 38; i++) { const a = i / 38 * Math.PI * 2; k.box(P('metal', '#b8932f'), 0.005, 0.009, 0.007, w * 0.56, Math.cos(a) * 0.115, Math.sin(a) * 0.115, { rx: a }); } }
    return k.mesh('wheel');
  }

  // ---- The bike -----------------------------------------------------------------------------------------------------------------
  const WRIST = [0.0, 0.035, -0.075], HEAD = [0, 0.98, 0.42], PIVOT = [0, 0.42, -0.12], BARS = [0.37, 1.165, 0.235], PEG = [0.215, 0.385, -0.05], SEAT = [0, 1.085, -0.13], STAND = [0, 1.24, -0.2];
  /**
   * A whole bike: def from CATALOGUE.bikes, o = { paint, num, tyres, engine, susp, extras, lo }. Returns a group standing on
   * the ground at its own sag, with userData { pose(state) to move its parts, grips, pegs, seat, stand (anchors), lamp }.
   */
  function build(def, o = {}) {
    const THREE = T(), root = new THREE.Group(), k = def.wb / 1.48, r = def.r / k, lo = !!o.lo, ex = o.extras || {}, two = def.stroke === 2, paint = o.paint || def.colours[0], trail = def.kind === 'Trail bike', kid = def.scale < 0.85; root.name = 'bike'; const S = new THREE.Group(); S.scale.setScalar(k); root.add(S);
    const A = decal(paint, o.num || 7), pl = P('gloss', paint), white = P('gloss', '#eeece4'), black = P('gloss', '#1a1c1f'), alu = P('metal', '#b9bfc4'), steel = P('metal', '#8b9196'), dark = P('metal', '#3b3f44'), gold = P('metal', o.susp === 'works' ? '#d8a72c' : '#c0c5c9'), rub = P('matte', '#1c1b1b'), seatC = P('matte', '#222326'), mag = P('metal', '#6f6658'), rim = o.engine === 'race' ? '#c8a13a' : kid ? '#c3c8cb' : '#2b2e33';
    // ---- the frame, the engine, the body
    const b = Kit(), fr = P('metal', kid || trail ? '#33373c' : '#c4c9cd');
    b.tube(fr, [[0.03, 0.95, 0.4], [0.1, 0.82, 0.22], [0.12, 0.6, -0.06], [0.095, 0.36, -0.14]], 0.021, { both: true, flip: true, seg: 6 }); b.tube(fr, [[0, 0.9, 0.42], [0, 0.66, 0.35], [0.03, 0.4, 0.27], [0.075, 0.275, 0.15], [0.085, 0.27, -0.04], [0.09, 0.36, -0.14]], 0.016, { both: true, flip: true, seg: 6 });
    b.tube(fr, [[0.095, 0.82, 0.08], [0.085, 0.885, -0.2], [0.075, 0.92, -0.62]], 0.012, { both: true, flip: true, seg: 6 }); b.tube(fr, [[0.11, 0.58, -0.1], [0.09, 0.78, -0.36], [0.075, 0.9, -0.55]], 0.011, { both: true, flip: true, seg: 6 }); b.cyl(fr, 0.034, 0.034, 0.17, 0, 0.955, 0.415, { rx: -0.46 });
    // crankcase, covers, barrel and head
    b.add(mag, bar([{ z: -0.13, y: 0.4, w: 0.17, h: 0.15 }, { z: -0.09, y: 0.41, w: 0.23, h: 0.22 }, { z: 0.06, y: 0.4, w: 0.25, h: 0.24 }, { z: 0.17, y: 0.39, w: 0.23, h: 0.2 }, { z: 0.22, y: 0.39, w: 0.16, h: 0.12 }], 3.4, lo ? 10 : 18));
    for (const [x, rr, y, z] of [[1, 0.062, 0.395, 0.12], [-1, 0.092, 0.415, -0.01], [-1, 0.056, 0.375, 0.13]]) { b.cyl(x > 0 ? dark : steel, rr, rr * 1.06, 0.03, x * 0.137, y, z, { rz: Math.PI / 2, seg: lo ? 10 : 20 }); if (!lo) for (let i = 0; i < 6; i++) b.cyl(steel, 0.0055, 0.0055, 0.01, x * 0.154, y + Math.cos(i * 1.047) * rr * 0.86, z + Math.sin(i * 1.047) * rr * 0.86, { rz: Math.PI / 2, seg: 6 }); }
    const tilt = -0.12, bh = two ? 0.13 : 0.12, by = y => [0.0, 0.5 + y, 0.075 + y * -tilt]; { const [, y, z] = by(bh / 2); b.box(dark, 0.125, bh, 0.125, 0, y, z, { rx: -tilt }); }
    for (let i = 0; i < (lo ? 3 : two ? 5 : 6); i++) { const [, y, z] = by(0.012 + i * bh / (lo ? 3 : two ? 5 : 6)); b.box(alu, 0.165, 0.006, 0.165, 0, y, z, { rx: -tilt }); }
    if (two) { const [, y, z] = by(bh + 0.02); b.cyl(alu, 0.055, 0.075, 0.04, 0, y, z, { rx: -tilt }); b.cyl(white, 0.012, 0.015, 0.05, 0, y + 0.04, z); } else { const [, y, z] = by(bh + 0.05); b.box(alu, 0.15, 0.09, 0.15, 0, y, z, { rx: -tilt }); b.box(o.engine === 'race' ? P('gloss', '#b8322a') : mag, 0.13, 0.035, 0.16, 0, y + 0.058, z + 0.006, { rx: -tilt }); }
    b.cyl(dark, 0.026, 0.026, 0.12, 0, 0.6, -0.05, { rx: 1.35 }); b.box(black, 0.17, 0.2, 0.2, 0, 0.7, -0.22, { rx: 0.15 });   // carby and airbox
    // the exhaust
    const pipe = o.engine === 'pipe' || o.engine === 'race' ? P('metal', '#cfd6da') : P('metal', '#8d8378'), can = o.engine === 'pipe' || o.engine === 'race' ? P('metal', '#dfe4e7') : steel;
    if (two) { b.tube(pipe, [[0, 0.58, 0.16], [0.01, 0.52, 0.34], [-0.04, 0.38, 0.4], [-0.1, 0.33, 0.24], [-0.135, 0.42, 0.06], [-0.14, 0.62, -0.1], [-0.13, 0.74, -0.24]], t => 0.021 + 0.043 * Math.pow(Math.sin(cl((t - 0.12) / 0.75, 0, 1) * Math.PI), 0.8), { n: lo ? 14 : 34, seg: lo ? 6 : 10 }); b.cyl(can, 0.034, 0.034, 0.28, -0.135, 0.8, -0.44, { rx: 1.28 }); b.cyl(dark, 0.012, 0.012, 0.06, -0.135, 0.848, -0.6, { rx: 1.28 }); }
    else { b.tube(pipe, [[-0.02, 0.62, 0.17], [-0.05, 0.6, 0.29], [-0.11, 0.5, 0.29], [-0.15, 0.44, 0.13], [-0.155, 0.52, -0.04], [-0.145, 0.68, -0.2], [-0.145, 0.75, -0.34]], 0.019, { n: lo ? 14 : 30, seg: 8 }); b.cyl(can, 0.049, 0.045, 0.32, -0.155, 0.812, -0.53, { rx: 1.3, seg: lo ? 8 : 14 }); b.cyl(black, 0.05, 0.038, 0.045, -0.155, 0.858, -0.7, { rx: 1.3, seg: lo ? 8 : 14 }); b.cyl(dark, 0.016, 0.016, 0.05, -0.155, 0.866, -0.725, { rx: 1.3 }); }
    // radiators, tank, seat, plastics
    if (!kid && !trail) { b.box(dark, 0.035, 0.22, 0.13, 0.135, 0.79, 0.35, { both: true, rx: -0.2 }); if (!lo) for (let i = 0; i < 7; i++) b.box(black, 0.04, 0.008, 0.15, 0.14, 0.71 + i * 0.026, 0.42 - i * 0.004, { both: true, rx: -0.7 }); }
    b.add(P('gloss', trail || kid ? paint : '#2a2c30'), bar([{ z: 0.02, y: 0.9, w: 0.15, h: 0.1 }, { z: 0.08, y: 0.905, w: 0.2, h: 0.15 }, { z: 0.2, y: 0.92, w: 0.23, h: 0.17 }, { z: 0.32, y: 0.935, w: 0.2, h: 0.14 }, { z: 0.385, y: 0.95, w: 0.12, h: 0.08 }], 2.8, lo ? 10 : 18)); b.cyl(black, 0.034, 0.036, 0.03, 0, 1.012, 0.24, { rx: 0.1 });
    b.add(seatC, bar([{ z: 0.21, y: 1.0, w: 0.09, h: 0.03 }, { z: 0.12, y: 0.985, w: 0.135, h: 0.06 }, { z: 0, y: 0.965, w: 0.155, h: 0.085 }, { z: -0.2, y: 0.95, w: 0.17, h: 0.09 }, { z: -0.42, y: 0.955, w: 0.18, h: 0.085 }, { z: -0.58, y: 0.975, w: 0.165, h: 0.06 }, { z: -0.63, y: 0.985, w: 0.13, h: 0.03 }], 3.6, lo ? 10 : 18));
    if (ex.seat && !lo) for (let i = 0; i < 8; i++) b.box(P('matte', paint), 0.172, 0.004, 0.008, 0, 0.997 + (i > 5 ? 0.006 : 0), 0.02 - i * 0.07);
    for (const s of [1, -1]) { const uv = s > 0 ? [0.5, 0, 0.75, 1] : [1, 0, 0.75, 1], sd = s > 0 ? {} : { s: [-1, 1, 1] };
      b.add(A, panel([[0.18, 0.885, 0.575], [0.165, 0.95, 0.38], [0.12, 0.955, 0.14], [0.095, 0.935, -0.06]], [[0.2, 0.755, 0.56], [0.195, 0.6, 0.42], [0.155, 0.665, 0.2], [0.115, 0.8, -0.05]], 0.022, uv, lo ? 6 : 14, lo ? 3 : 6), sd);
      b.add(A, panel([[0.115, 0.9, -0.2], [0.125, 0.915, -0.4], [0.115, 0.93, -0.62]], [[0.125, 0.6, -0.2], [0.14, 0.655, -0.38], [0.125, 0.8, -0.6]], 0.014, s > 0 ? [0.25, 0.02, 0.5, 0.98] : [0.5, 0.02, 0.25, 0.98], lo ? 4 : 8, 4), sd); }
    b.add(pl, sheet(lo ? 6 : 14, lo ? 4 : 8, (t, v) => { const q = v * 2 - 1, w = mix(0.1, 0.05, ss(0.35, 1, t)); return [q * w, 0.925 + 0.085 * Math.pow(t, 1.35) - 0.03 * q * q * (1 - t * 0.5) + 0.006 * Math.cos(q * 9), -0.48 - 0.49 * t]; }));
    if (trail) { b.box(P('gloss', '#c22a20'), 0.07, 0.035, 0.02, 0, 0.965, -0.94); b.box(black, 0.15, 0.1, 0.004, 0, 0.885, -0.95, { rx: 0.35 }); }
    // pegs, levers, a bash plate, the spring
    b.box(steel, 0.11, 0.012, 0.045, 0.205, 0.372, -0.05, { both: true }); if (!lo) for (let i = 0; i < 5; i++) b.box(steel, 0.006, 0.012, 0.045, 0.165 + i * 0.02, 0.383, -0.05, { both: true }); b.tube(steel, [[0.15, 0.37, 0.02], [0.17, 0.375, 0.1], [0.17, 0.4, 0.16]], 0.006, { seg: 5 }); b.tube(steel, [[-0.15, 0.35, -0.02], [-0.18, 0.345, 0.08], [-0.17, 0.365, 0.15]], 0.006, { seg: 5 });
    if (ex.guards) b.add(P('metal', '#aab0b4'), sheet(8, 4, (t, v) => { const q = v * 2 - 1; return [q * 0.12, mix(0.25, 0.44, ss(0.45, 1, t)) + 0.035 * q * q, mix(-0.12, 0.31, t)]; }));
    b.cyl(steel, 0.013, 0.013, 0.34, 0, 0.66, -0.16, { rx: 0.18 }); { const pts = [], turns = 7, n = lo ? 30 : 84; for (let i = 0; i <= n; i++) { const t = i / n, a = t * turns * Math.PI * 2, y = 0.53 + t * 0.21; pts.push([Math.cos(a) * 0.036, y, -0.185 + (y - 0.53) * 0.18 + Math.sin(a) * 0.036]); } b.tube(P('gloss', o.susp === 'works' ? '#d8a72c' : o.susp === 'revalve' ? '#d9342b' : '#e9e7e0'), pts, 0.0065, { n, seg: 5 }); }
    const body = b.mesh('body'); S.add(body);
    if (ex.tank) { const t = Kit(); t.add(P('gloss', '#e9e5d6'), bar([{ z: -0.02, y: 0.9, w: 0.16, h: 0.12 }, { z: 0.08, y: 0.88, w: 0.3, h: 0.22 }, { z: 0.24, y: 0.89, w: 0.33, h: 0.24 }, { z: 0.36, y: 0.93, w: 0.24, h: 0.16 }], 2.6, 16)); S.add(t.mesh('tank')); }
    // ---- the front end: everything here is drawn where it stands with the bars straight, then hung on the steering head
    const dz = 0.74 - HEAD[2], dy = HEAD[1] - r, rake = Math.atan2(dz, dy), steer = new THREE.Group(), yaw = new THREE.Group(), front = new THREE.Group(), slide = new THREE.Group(); steer.position.set(...HEAD); steer.rotation.x = -rake; steer.add(yaw); yaw.add(front); front.rotation.x = rake; front.position.set(0, -HEAD[1] * Math.cos(rake) + HEAD[2] * Math.sin(rake), -HEAD[1] * Math.sin(rake) - HEAD[2] * Math.cos(rake)); S.add(steer);
    const ax = [0, -Math.cos(rake), Math.sin(rake)], fk = (u, x = 0, f = 0.028) => [x, HEAD[1] + ax[1] * u + f * Math.sin(rake) * 0.6, HEAD[2] + ax[2] * u + f * Math.cos(rake)], tubeAt = (kit, p, u0, u1, x, rr, o2) => { const a = fk(u0, x), c = fk(u1, x); kit.cyl(p, rr, rr, u1 - u0, x, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2, Object.assign({ rx: -rake, both: true, seg: lo ? 8 : 14 }, o2)); }, L = Math.hypot(dz, dy);
    const f = Kit(), upper = o.susp === 'works' ? P('metal', '#d8a72c') : P('metal', kid ? '#9aa1a6' : '#23262a'); tubeAt(f, upper, -0.12, L * 0.56, 0.092, 0.027); for (const u of [-0.075, 0.1]) { const q = fk(u, 0, 0.012); f.box(alu, 0.245, 0.034, 0.075, 0, q[1], q[2], { rx: -rake }); }
    f.tube(black, [[0.4, 1.16, 0.205], [0.3, 1.165, 0.265], [0.17, 1.14, 0.33], [0.06, 1.085, 0.36], [-0.06, 1.085, 0.36], [-0.17, 1.14, 0.33], [-0.3, 1.165, 0.265], [-0.4, 1.16, 0.205]], 0.012, { n: lo ? 14 : 30 }); f.cyl(P('matte', paint), 0.027, 0.027, 0.2, 0, 1.142, 0.33, { rz: Math.PI / 2 });
    for (const s of [1, -1]) { f.cyl(rub, 0.0185, 0.0185, 0.125, s * 0.355, 1.163, 0.234, { rz: Math.PI / 2, ry: s * 0.52 }); f.tube(steel, [[s * 0.25, 1.168, 0.3], [s * 0.3, 1.165, 0.325], [s * 0.39, 1.155, 0.285]], 0.0055, { seg: 5 }); if (ex.guards) f.add(pl, sheet(8, 4, (t, v) => [s * mix(0.22, 0.42, t), 1.1 + v * 0.13, 0.38 - 0.1 * t * t + 0.02 * Math.sin(v * 3)])); }
    if (!lo) { f.tube(rub, [[0.24, 1.165, 0.3], [0.14, 1.12, 0.46], [0.05, 0.98, 0.52], [0.02, 0.9, 0.44]], 0.004, { seg: 4, n: 14 }); f.tube(rub, [[-0.24, 1.165, 0.3], [-0.15, 1.1, 0.45], [-0.12, 0.8, 0.6]], 0.004, { seg: 4, n: 14 }); }
    const lit = ex.light || trail; { const w = lit ? 0.115 : 0.11; f.add(lit ? pl : A, sheet(6, lo ? 4 : 8, (t, v) => { const q = v * 2 - 1, wd = mix(w, w * 0.66, t); return [q * wd, 1.155 - 0.25 * t, 0.5 + 0.075 * t - 0.04 * q * q]; }, lit ? undefined : (t, v) => [v * 0.25, 1 - t])); }
    f.add(pl, sheet(lo ? 8 : 18, lo ? 4 : 8, (t, v) => { const q = v * 2 - 1, w = 0.052 + 0.036 * Math.sin(cl(t * 1.05, 0, 1) * Math.PI) + 0.012 * (1 - t); return [q * w, 2 * r + 0.115 + 0.115 * Math.sin(t * 2.2) - 0.03 * q * q, 0.36 + 0.78 * t]; }));
    let lamp = null; if (lit) { const lens = new THREE.Mesh(new THREE.CircleGeometry(0.052, 20), new THREE.MeshStandardMaterial({ color: '#f5f3ea', roughness: 0.15, emissive: '#fff3d0', emissiveIntensity: 0 })); lens.position.set(0, 1.05, 0.562); lens.rotation.x = -0.28; front.add(lens); lamp = lens; f.cyl(black, 0.062, 0.05, 0.04, 0, 1.05, 0.54, { rx: Math.PI / 2 - 0.28 }); }
    front.add(f.mesh('bars'));
    const lw = Kit(); tubeAt(lw, gold, L * 0.44, L * 0.985, 0.092, 0.0215); { const q = fk(L, 0.092); lw.box(alu, 0.045, 0.075, 0.055, 0.092, q[1] + 0.01, q[2] - 0.012, { both: true, rx: -rake }); lw.cyl(steel, 0.0125, 0.0125, 0.21, 0, r, 0.74, { rz: Math.PI / 2 }); const g = fk(L * 0.72, 0.1, 0.055); lw.box(pl, 0.05, 0.27, 0.014, 0.096, g[1], g[2] + 0.01, { both: true, rx: -rake }); lw.box(dark, 0.028, 0.07, 0.05, 0.075, r + 0.085, 0.66, { rx: -rake }); }
    slide.add(lw.mesh('fork')); const wf = new THREE.Group(); wf.position.set(0, r, 0.74); wf.add(wheel(r, 0.082, { rim, tyre: o.tyres, lo })); slide.add(wf); front.add(slide);
    // ---- the back end
    const arm = new THREE.Group(); arm.position.set(...PIVOT); const a = Kit(), La = 0.74 + PIVOT[2], ay = r - PIVOT[1], len = Math.hypot(La, ay), pitch = Math.atan2(ay, La);
    a.box(alu, 0.03, 0.062, len * 0.98, 0.098, ay / 2, -La / 2, { both: true, rx: pitch }); a.box(alu, 0.17, 0.07, 0.06, 0, ay * 0.16, -La * 0.16, { rx: pitch }); a.box(dark, 0.04, 0.075, 0.08, 0.098, ay, -La, { both: true }); a.cyl(steel, 0.0125, 0.0125, 0.25, 0, ay, -La, { rz: Math.PI / 2 }); a.box(dark, 0.03, 0.05, 0.075, -0.07, ay + 0.1, -La + 0.05);
    const cx = 0.062, sr = 0.112, chain = P('metal', '#7b6a3c'); { const y1 = -0.02, z1 = 0.055; for (const [q0, q1] of [[[y1 + 0.03, z1], [ay + sr, -La]], [[y1 - 0.03, z1], [ay - sr, -La]]]) { const h = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]); a.box(chain, 0.011, 0.012, h, cx, (q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2, { rx: Math.atan2(q1[0] - q0[0], -(q1[1] - q0[1])) }); } a.cyl(chain, 0.034, 0.034, 0.012, cx, y1, z1, { rz: Math.PI / 2 }); }
    arm.add(a.mesh('arm')); const wr = new THREE.Group(); wr.position.set(0, ay, -La); wr.add(wheel(r, 0.112, { rim, rear: true, tyre: o.tyres, lo })); arm.add(wr); S.add(arm);
    const st = Kit(); st.tube(steel, [[0.1, 0.36, -0.12], [0.2, 0.16, -0.14], [0.27, 0.01, -0.15]], 0.011, { seg: 6 }); st.box(steel, 0.05, 0.01, 0.045, 0.275, 0.008, -0.15); const prop = st.mesh('stand'); S.add(prop);
    const anchor = (p, q) => { const n = new THREE.Object3D(); n.position.set(...q); p.add(n); return n; };
    const U = root.userData; U.grips = [1, -1].map(s => anchor(front, [s * (BARS[0] - WRIST[2] * -0.25), BARS[1] + WRIST[1], BARS[2] + WRIST[2]])); U.hands = null; U.gloves = (c1, c2) => { if (U.hands) front.remove(U.hands); if (c1) front.add(U.hands = gloves(c1, c2)); }; U.pegs = [1, -1].map(s => anchor(S, [s * (PEG[0] - 0.02), PEG[1] + 0.14, PEG[2] - 0.075])); U.seat = anchor(S, SEAT); U.stand = anchor(S, STAND); U.eye = anchor(S, [0, 1.6, -0.2]); U.lamp = lamp; U.k = k; U.prop = prop; U.front = wf; U.rear = wr; U.head = [0, HEAD[1] * k, 0.56 * k];
    /** Moves the working parts: { cF, cR (how far each end is squashed, m), sag, steer (rad), aF, aR (how far each wheel has turned), parked, light 0..1 }. */
    U.pose = p => { const uf = cl((p.cF - p.sag) / k, -0.14, 0.24), ur = cl((p.cR - p.sag) / k, -0.14, 0.24); slide.position.set(0, -ax[1] * uf, -ax[2] * uf); arm.rotation.x = Math.asin(cl(ur / len, -0.4, 0.5)); yaw.rotation.y = p.steer || 0; wf.rotation.x = p.aF || 0; wr.rotation.x = p.aR || 0; prop.visible = !!p.parked; if (lamp) lamp.material.emissiveIntensity = (p.light || 0) * 2.2; };
    U.pose({ cF: 0, cR: 0, sag: 0, parked: true }); return root;
  }

  // ---- What you wear ---------------------------------------------------------------------------------------------------------------
  /** A motocross helmet round a head at the origin, facing +z: shell, chin bar, peak and goggles. c, c2: its two colours. */
  function helmet(c = '#e8e6df', c2 = '#d9342b') {
    const THREE = T(), k = Kit(), A = P('gloss', c), B = P('gloss', c2), rx = 0.132, ry = 0.142, rz = 0.158, D = (t, v) => { const th = (t - 0.5) * 2 * Math.PI, ph = mix(-0.95, Math.PI / 2, v); return [Math.sin(th) * Math.cos(ph) * rx, Math.sin(ph) * ry + 0.01, Math.cos(th) * Math.cos(ph) * rz]; };
    const port = (t, v) => { const [x, y, z] = D(t, v); return z > 0.06 && y < 0.062 && y > -0.2 && Math.abs(x) < 0.108; };
    k.add(A, sheet(36, 18, D, undefined, port)); k.add(B, sheet(10, 4, (t, v) => { const q = (v * 2 - 1) * 0.034, a = mix(-0.35, 2.75, t); return [q, Math.sin(a) * (ry + 0.0035) + 0.01, Math.cos(a) * (rz + 0.0035)]; }, undefined, (t) => t < 0.24));
    k.add(A, sheet(22, 6, (t, v) => { const a = mix(-1.25, 1.25, t), w = v * Math.PI * 2, bulk = 0.026 + 0.012 * Math.cos(a), R = 1 + 0.2 * Math.cos(a) * Math.cos(a); return [Math.sin(a) * 0.112 * (1 + 0.13 * Math.cos(w)), -0.088 + Math.sin(w) * bulk * 1.35 + 0.012 * Math.cos(a), Math.cos(a) * 0.158 * R + Math.cos(w) * bulk * 0.55]; }));
    k.add(P('matte', '#17181a'), sheet(8, 3, (t, v) => [mix(-0.034, 0.034, t), -0.1 + v * 0.036, 0.2165 - 0.12 * Math.pow(t - 0.5, 2)]));
    k.add(B, sheet(10, 10, (t, v) => { const q = v * 2 - 1, w = mix(0.108, 0.07, ss(0.2, 1, t)); return [q * w, 0.082 + 0.058 * t - 0.014 * q * q - 0.03 * t * t, mix(0.088, 0.262, t) - 0.02 * q * q * t]; }));
    k.add(P('matte', '#1c1d20'), sheet(16, 4, (t, v) => { const a = mix(-1.0, 1.0, t); return [Math.sin(a) * 0.113, mix(-0.052, 0.058, v), Math.cos(a) * 0.141 - 0.016 * Math.cos(v * Math.PI) ** 2]; }));
    const g = k.mesh('helmet'), lens = new THREE.Mesh(sheet(14, 4, (t, v) => { const a = mix(-0.8, 0.8, t); return [Math.sin(a) * 0.114, mix(-0.036, 0.042, v) - 0.016 * (1 - Math.min(1, Math.abs(a) * 5)) * (1 - v), Math.cos(a) * 0.1505]; }), new THREE.MeshStandardMaterial({ color: '#6a5a8c', roughness: 0.08, metalness: 0.85, side: THREE.DoubleSide })); g.add(lens); return g;
  }
  /** Body armour round a chest at the origin, w wide and d deep (m), facing +z. */
  function armour(c = '#22252a', c2 = '#d9342b', w = 0.36, d = 0.26, h = 0.3) {
    const k = Kit(), A = P('gloss', c), B = P('gloss', c2), shell = (z0, a0, a1) => sheet(14, 8, (t, v) => { const a = mix(a0, a1, t), y = mix(-h * 0.55, h * 0.5, v), n = 1 - 0.16 * ss(0.65, 1, v) - 0.1 * ss(0.4, 0, v); return [Math.sin(a) * w / 2 * n, y, Math.cos(a) * d / 2 * n * (1 + 0.05 * Math.sin(v * 9))]; });
    k.add(A, shell(1, -1.05, 1.05)); k.add(A, shell(-1, Math.PI - 1.05, Math.PI + 1.05)); k.add(B, sheet(6, 4, (t, v) => { const a = mix(-0.5, 0.5, t); return [Math.sin(a) * w * 0.515, mix(-0.02, h * 0.3, v), Math.cos(a) * d * 0.515]; })); for (const s of [1, -1]) { k.add(A, new (T().SphereGeometry)(1, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), { x: s * w * 0.475, y: h * 0.3, z: -0.03, s: [0.078, 0.07, 0.086], rz: -s * 0.75 }); k.box(P('matte', '#17181a'), 0.012, 0.03, d * 0.8, s * w * 0.47, -h * 0.3, 0); }
    return k.mesh('armour');
  }

  /** A pair of gloves shut round the grips, in the bars' own frame, each ending in a cuff at the wrist. */
  function gloves(c = '#22252a', c2 = '#e8e6df') {
    const THREE = T(), k = Kit(), A = P('matte', c), B = P('matte', c2);
    for (const s of [1, -1]) {
      for (let i = 0; i < 4; i++) { const x = s * (BARS[0] - 0.045 + i * 0.023), z = BARS[2] + 0.012 - (i - 1.5) * 0.013, y = BARS[1], q = 0.0265; k.tube(i % 2 ? A : B, [[x, y + 0.03, z - 0.022], [x, y + q * 0.8, z + 0.02], [x, y - 0.004, z + 0.034], [x, y - q, z + 0.014], [x, y - q * 0.9, z - 0.014]], 0.0118, { n: 9, seg: 7 }); }
      k.add(A, new THREE.SphereGeometry(1, 12, 9), { x: s * (BARS[0] - 0.012), y: BARS[1] + 0.029, z: BARS[2] - 0.03, s: [0.05, 0.0205, 0.052], rx: 0.12 }); k.add(B, new THREE.SphereGeometry(1, 10, 7), { x: s * (BARS[0] - 0.012), y: BARS[1] + 0.041, z: BARS[2] - 0.022, s: [0.036, 0.013, 0.026] });
      k.tube(A, [[s * (BARS[0] - 0.05), BARS[1] + 0.022, BARS[2] - 0.034], [s * (BARS[0] - 0.068), BARS[1] - 0.006, BARS[2] - 0.018], [s * (BARS[0] - 0.066), BARS[1] - 0.026, BARS[2] + 0.004]], 0.0125, { n: 6 });
      k.add(A, new THREE.SphereGeometry(1, 12, 9), { x: s * (BARS[0] + WRIST[2] * 0.25), y: BARS[1] + WRIST[1], z: BARS[2] + WRIST[2], s: [0.035, 0.031, 0.036] });
    }
    return k.mesh('gloves');
  }
  /** One boot in two pieces, s = 1 for the left: { shaft } from the knee down the line d (m) to the ankle, { foot } about the ankle. */
  function boot(s, d, c = '#1c1d20', c2 = '#e8e6df') {
    const k = Kit(), A = P('gloss', c), B = P('gloss', c2), D = Math.hypot(...d), u = d.map(q => q / D), ring = (t, a) => { const h = mix(0.17, 1.04, t) * D, w = mix(0.069, 0.058, ss(0, 0.75, t)), q = mix(0.082, 0.07, ss(0, 0.8, t)); return [u[0] * h + Math.sin(a) * w, u[1] * h, u[2] * h + Math.cos(a) * q - 0.012 * (1 - t)]; };
    k.add(A, sheet(10, 16, (t, v) => ring(t, v * Math.PI * 2))); k.add(B, sheet(8, 6, (t, v) => { const p = ring(mix(0.02, 0.86, t), mix(-0.75, 0.75, v)); return [p[0], p[1], p[2] + 0.007]; })); for (const t of [0.3, 0.52, 0.74]) { const p = ring(t, s * Math.PI / 2); k.box(P('metal', '#b9bfc4'), 0.012, 0.02, 0.055, p[0] + s * 0.003, p[1], p[2]); }
    k.add(B, sheet(8, 6, (t, v) => { const a = mix(-1.15, 1.15, v), y = mix(-0.12, 0.045, t), r = 0.07 - 0.9 * y * y; return [Math.sin(a) * r * 0.95, y, Math.cos(a) * r + 0.012]; }));   // the knee guard
    const f = Kit(); f.add(A, bar([{ z: -0.092, y: -0.075, w: 0.05, h: 0.09 }, { z: -0.078, y: -0.07, w: 0.082, h: 0.128 }, { z: -0.01, y: -0.052, w: 0.102, h: 0.165 }, { z: 0.06, y: -0.077, w: 0.11, h: 0.115 }, { z: 0.15, y: -0.092, w: 0.112, h: 0.082 }, { z: 0.2, y: -0.096, w: 0.095, h: 0.07 }, { z: 0.226, y: -0.1, w: 0.055, h: 0.045 }], 3, 16), { ry: s * 0.18 });
    f.add(P('matte', '#101113'), bar([{ z: -0.095, y: -0.143, w: 0.085, h: 0.04 }, { z: 0.05, y: -0.145, w: 0.13, h: 0.04 }, { z: 0.225, y: -0.14, w: 0.1, h: 0.036 }], 5, 12), { ry: s * 0.18 }); f.box(P('metal', '#b9bfc4'), 0.118, 0.016, 0.03, 0.004 * s, -0.045, 0.045, { ry: s * 0.18, rx: 0.5 });
    return { shaft: k.mesh('boot'), foot: f.mesh('foot') };
  }
  /** Dresses a figure (chars.js) to ride: helmet, armour, boots. c = { shell, stripe } colours. The gloves go on the bike (userData.gloves). */
  function dress(ch, c = {}) {
    const C = Chars, R = n => C.rest(ch.K, ch.b[n].name).p.clone().multiplyScalar(ch.K.scale), sh = R('lArm'), rs = R('rArm'), sp = R('spine'), a = c.shell || '#eceae3', b = c.stripe || '#d9342b', dark = '#202328', mid = (sh.x + rs.x) / 2;
    ch.kit = { head: 0.8 }; const hm = helmet(a, b); ch.kit.helmet = C.wear(ch, 'head', hm, 0, 0.1 / 0.8, 0.018 / 0.8); hm.scale.setScalar(1 / 0.8); C.wear(ch, 'spine', armour(dark, b, sh.x - rs.x + 0.015, 0.33, 0.31), mid - sp.x, sh.y - sp.y - 0.125, sh.z - sp.z + 0.035);
    for (const [k, s] of [['l', 1], ['r', -1]]) { const kn = R(k + 'Shin'), an = R(k + 'Foot'), o = boot(s, an.clone().sub(kn).toArray(), dark, b); C.wear(ch, k + 'Shin', o.shaft, 0, 0, 0); C.wear(ch, k + 'Foot', o.foot, s * 0.012, 0, 0.0); }
    return ch;
  }

  return { build, helmet, armour, gloves, boot, dress, Kit, sheet, bar, along, panel, decal, mats: M, P };
})();
