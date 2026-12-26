// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-26
//
// hulls.js: what the boats, their engines, their trailers and the marks on the water look like. All drawn in code from
// the boat's own figures (CATALOGUE.boats): the hull is lofted from its length, beam, depth and deadrise, so what you
// see is what boats.js floats. Everything of one material is one mesh, so a whole boat is about a dozen draws.
// Fictional boats and brands. Axes: +x left (port), +y up from the keel, +z ahead; the middle of the boat at z = 0.
'use strict';

window.Hulls = (() => {
  const T = () => window.THREE, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // ---- Gathering geometry by material -----------------------------------------------------------------------------
  /** A bag of parts: add(material, geometry, place) and mesh() them, one mesh a material. */
  function Bag() {
    const THREE = T(), by = new Map(), M = new THREE.Matrix4(), N = new THREE.Matrix3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), v = new THREE.Vector3();
    const bag = {
      /** o: { x, y, z, rx, ry, rz, s (scale, or [x, y, z]), sides (mirror it across the middle too) } */
      add(mat, geo, o = {}) {
        const put = m => {
          E.set(o.rx || 0, (o.ry || 0) * m, (o.rz || 0) * m); const s = Array.isArray(o.s) ? o.s : [o.s || 1, o.s || 1, o.s || 1];
          M.compose(v.set((o.x || 0) * m, o.y || 0, o.z || 0), Q.setFromEuler(E), new THREE.Vector3(s[0], s[1], s[2])); N.getNormalMatrix(M);
          let b = by.get(mat); if (!b) by.set(mat, b = { p: [], n: [], u: [], i: [] });
          const P = geo.attributes.position, A = geo.attributes.normal, U = geo.attributes.uv, at = b.p.length / 3, flip = M.determinant() < 0;
          for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); b.p.push(v.x, v.y, v.z); v.fromBufferAttribute(A, i).applyMatrix3(N).normalize(); b.n.push(v.x, v.y, v.z); b.u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); }
          const n = geo.index ? geo.index.count : P.count, ix = i => at + (geo.index ? geo.index.getX(i) : i);
          for (let i = 0; i + 2 < n; i += 3) { if (flip) b.i.push(ix(i), ix(i + 2), ix(i + 1)); else b.i.push(ix(i), ix(i + 1), ix(i + 2)); }
        };
        put(1); if (o.sides) put(-1); return bag;
      },
      box(mat, w, h, d, x, y, z, o = {}) { return bag.add(mat, new THREE.BoxGeometry(w, h, d), Object.assign({ x, y, z }, o)); },
      cyl(mat, r0, r1, h, x, y, z, o = {}) { return bag.add(mat, new THREE.CylinderGeometry(r0, r1, h, o.seg || 10), Object.assign({ x, y, z }, o)); },
      ball(mat, r, x, y, z, o = {}) { return bag.add(mat, new THREE.SphereGeometry(r, 14, 10), Object.assign({ x, y, z }, o)); },
      /** A bent tube through points [[x, y, z], ...]. */
      tube(mat, pts, r, o = {}) { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), !!o.closed, 'catmullrom', o.tight === undefined ? 0.5 : o.tight); return bag.add(mat, new THREE.TubeGeometry(c, o.n || pts.length * 5, r, o.seg || 7, !!o.closed), o); },
      mesh(name) {
        const g = new THREE.Group(); g.name = name || 'boat';
        for (const [m, b] of by) { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); G.setIndex(b.i);
          const o = new THREE.Mesh(G, m); o.castShadow = !m.transparent; o.receiveShadow = true; o.renderOrder = m.transparent ? 4 : 0; g.add(o); }
        return g;
      },
    };
    return bag;
  }
  /** A surface between two edges, a(t) and b(t) -> [x, y, z], t from 0 to 1. uv(t, v). Smooth along and across. */
  function strip(a, b, nt, nv = 1, uv = null, bulge = 0) {
    const THREE = T(), p = [], u = [], ix = [];
    for (let i = 0; i <= nt; i++) { const t = i / nt, A = a(t), B = b(t); for (let j = 0; j <= nv; j++) { const v = j / nv, q = bulge * Math.sin(v * Math.PI) * smooth(0, 0.04, Math.abs(B[0]) + Math.abs(A[0])); p.push(lerp(A[0], B[0], v) + q * Math.sign(A[0] + B[0] || 1), lerp(A[1], B[1], v), lerp(A[2], B[2], v)); const w = uv ? uv(t, v) : [t, v]; u.push(w[0], w[1]); } }
    for (let i = 0; i < nt; i++) for (let j = 0; j < nv; j++) { const k = i * (nv + 1) + j; ix.push(k, k + nv + 1, k + 1, k + 1, k + nv + 1, k + nv + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  /** Turns a geometry inside out (for the far side of a mirrored strip). */
  function flip(g) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } g.computeVertexNormals(); return g; }
  /** A rounded block lofted up through sections { y, w, d, z }: superellipse rings of the given squareness, capped top and bottom. */
  function loft(secs, sq = 4, n = 28) {
    const THREE = T(), p = [], ix = [], e = 2 / sq, ring = s => { for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); p.push(Math.sign(c) * Math.pow(Math.abs(c), e) * s.w / 2 + (s.x || 0), s.y, Math.sign(q) * Math.pow(Math.abs(q), e) * s.d / 2 + (s.z || 0)); } };
    secs.forEach(ring);
    for (let i = 0; i < secs.length - 1; i++) for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + (k + 1) % n; ix.push(a, a + n, b, b, a + n, b + n); }
    const cap = (i, up) => { const s = secs[i], c = p.length / 3; p.push(s.x || 0, s.y, s.z || 0); const base = p.length / 3; for (let k = 0; k < n; k++) p.push(p[(i * n + k) * 3], p[(i * n + k) * 3 + 1], p[(i * n + k) * 3 + 2]); for (let k = 0; k < n; k++) { const a = base + k, b = base + (k + 1) % n; if (up) ix.push(c, b, a); else ix.push(c, a, b); } };
    cap(0, false); cap(secs.length - 1, true);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }

  // ---- Materials ------------------------------------------------------------------------------------------------------
  let mats = null; const paints = new Map();
  function canvas(w, h, draw) { const THREE = T(), c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
  function M() {
    if (mats) return mats; const THREE = T(), S = o => new THREE.MeshStandardMaterial(o);
    let s = 9; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const skid = canvas(128, 128, (g, w, h) => { g.fillStyle = '#d3d5d1'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(90,95,95,0.25)'; g.fillRect(rnd() * w, rnd() * h, 1.6, 1.6); } }); skid.wrapS = skid.wrapT = THREE.RepeatWrapping; skid.repeat.set(3, 3);
    const brushed = canvas(256, 64, (g, w, h) => { g.fillStyle = '#c3c8cb'; g.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(70,78,84,0.10)'; g.fillRect(rnd() * w, rnd() * h, 20 + rnd() * 70, 1); } }); brushed.wrapS = brushed.wrapT = THREE.RepeatWrapping;
    mats = {
      gel: S({ color: '#f3f4f1', roughness: 0.32 }), deck: S({ map: skid, roughness: 0.9 }), alu: S({ map: brushed, roughness: 0.46, metalness: 0.72 }), aluDark: S({ color: '#8d9499', roughness: 0.6, metalness: 0.6 }),
      steel: S({ color: '#dfe3e6', roughness: 0.2, metalness: 0.95 }), rubber: S({ color: '#1f2225', roughness: 0.8 }), black: S({ color: '#14161a', roughness: 0.28, metalness: 0.15 }), grey: S({ color: '#4a5057', roughness: 0.55, metalness: 0.3 }),
      vinyl: S({ color: '#e9e6df', roughness: 0.6 }), navy: S({ color: '#26323d', roughness: 0.65 }), red: S({ color: '#b8321f', roughness: 0.5 }), wood: S({ color: '#8a6440', roughness: 0.75 }), rope: S({ color: '#e8e0c8', roughness: 0.95 }),
      glass: S({ color: '#1b2c34', roughness: 0.06, metalness: 0.2, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }), tint: S({ color: '#0e161b', roughness: 0.1, metalness: 0.4 }),
      portL: S({ color: '#ff3b2f', emissive: '#ff2a1a', emissiveIntensity: 0.6 }), starL: S({ color: '#2fd06a', emissive: '#18c25a', emissiveIntensity: 0.6 }), white: S({ color: '#ffffff', emissive: '#fff4d8', emissiveIntensity: 0.5 }),
      galv: S({ color: '#a9b0b4', roughness: 0.5, metalness: 0.75 }), tyre: S({ color: '#191a1c', roughness: 0.92 }), tail: S({ color: '#c0261a', roughness: 0.4, emissive: '#5a0a04' }), yellow: S({ color: '#f0b62a', roughness: 0.5 }), orange: S({ color: '#ff6a1e', roughness: 0.45 }),
      screen: S({ color: '#0a1216', roughness: 0.2, emissive: '#1f5f6f', emissiveIntensity: 0.5 }),
    };
    return mats;
  }
  /** The painted topsides: colour, a pale boot stripe sweeping up to the bow and the boat's name; one canvas, port on top, starboard below. */
  function sideMat(def, paint, name) {
    const key = def.draw + paint + name; if (paints.has(key)) return paints.get(key);
    const THREE = T(), tin = def.draw === 'tinny';
    const map = canvas(1024, 256, (g, w, h) => {
      for (const side of [0, 1]) {   // side 0: port, the bow at the left; 1: starboard, the bow at the right
        g.save(); g.beginPath(); g.rect(0, side * h / 2, w, h / 2); g.clip(); g.translate(0, side * h / 2); if (!side) { g.translate(w, 0); g.scale(-1, 1); }
        const H = h / 2; g.fillStyle = tin ? '#c4c9cc' : paint; g.fillRect(0, 0, w, H);
        if (tin) { for (let i = 0; i < 90; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(60,70,76,0.08)'; g.fillRect((i * 97) % w, (i * 41) % H, 150, 1.5); } g.fillStyle = paint; g.beginPath(); g.moveTo(0, H * 0.30); g.lineTo(w * 0.72, H * 0.26); g.lineTo(w, H * 0.06); g.lineTo(w, H * 0.34); g.lineTo(w * 0.7, H * 0.62); g.lineTo(0, H * 0.62); g.closePath(); g.fill(); }
        else {
          g.fillStyle = 'rgba(255,255,255,0.94)'; g.beginPath(); g.moveTo(0, H); g.lineTo(0, H * 0.80); g.lineTo(w * 0.62, H * 0.78); g.quadraticCurveTo(w * 0.86, H * 0.74, w, H * 0.42); g.lineTo(w, H); g.closePath(); g.fill();
          g.fillStyle = 'rgba(12,16,20,0.75)'; g.beginPath(); g.moveTo(0, H * 0.76); g.lineTo(w * 0.62, H * 0.74); g.quadraticCurveTo(w * 0.86, H * 0.70, w, H * 0.37); g.lineTo(w, H * 0.42); g.quadraticCurveTo(w * 0.86, H * 0.74, w * 0.62, H * 0.78); g.lineTo(0, H * 0.80); g.closePath(); g.fill();
        }
        g.restore(); g.save(); g.translate(0, side * H); g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = tin ? '#fdfdf8' : '#ffffff'; g.font = 'italic 800 ' + (tin ? 34 : 46) + 'px Arial, Helvetica, sans-serif'; g.fillText(name.toUpperCase(), w * 0.5, H * (tin ? 0.45 : 0.42), w * 0.42); g.restore();
      }
    });
    const m = new THREE.MeshStandardMaterial({ map, roughness: tin ? 0.42 : 0.24, metalness: tin ? 0.45 : 0.05 }); paints.set(key, m); return m;
  }

  // ---- The hull -----------------------------------------------------------------------------------------------------
  /** The boat's lines: every edge as a function of t, 0 at the stern to 1 at the bow. */
  function lines(def) {
    const L = def.len, B = def.beam, D = def.depth, tin = def.draw === 'tinny', dk = D * (tin ? 0.2 : 0.42), cap = tin ? 0.055 : 0.15;
    const half = t => B / 2 * (t < 0.45 ? 0.94 + 0.06 * smooth(0, 0.45, t) : Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.45) / 0.55, tin ? 2.9 : 2.5))));
    const z = t => (t - 0.5) * L, sheer = t => D * (0.96 + (tin ? 0.16 : 0.24) * Math.pow(t, 2.4)), ky = t => D * 0.8 * Math.pow(clamp((t - 0.6) / 0.4, 0, 1), 2.4);
    const ch = t => half(t) * (0.86 - 0.36 * smooth(0.5, 1, t)), cy = t => Math.min(sheer(t) - 0.1 * D, ky(t) + ch(t) * def.deadrise * (1 + 1.9 * smooth(0.45, 0.95, t)));
    const rk = t => L * 0.085 * smooth(0.62, 1, t);
    const inn = t => Math.max(0, half(t) - cap);
    /** Half the hull's width inside at a height, and how far back the raked stem puts it: what is in the boat stays in it. */
    const wide = (t, y) => { const k = ky(t), c = cy(t), s = sheer(t); return Math.max(0, (y >= c ? lerp(ch(t), half(t), clamp((y - c) / Math.max(1e-3, s - c), 0, 1)) : ch(t) * clamp((y - k) / Math.max(1e-3, c - k), 0, 1)) - 0.045); };
    const back = (t, y) => { const k = ky(t), c = cy(t), s = sheer(t); return rk(t) * (y >= c ? 0.7 * (1 - clamp((y - c) / Math.max(1e-3, s - c), 0, 1)) : 1 - 0.3 * clamp((y - k) / Math.max(1e-3, c - k), 0, 1)); };
    const deck = t => Math.max(dk + (tin ? 0 : 0.2 * smooth(0.7, 0.74, t)), Math.min(sheer(t) - 0.06, ky(t) + 0.05));
    const inside = (t, y) => Math.min(inn(t), wide(t, y));
    /** The hull's outline where the water meets it, the water standing at y0 - slope * z in the hull's own frame: how far
     *  forward it reaches (f), its half width aft (w) and how full the bow is (n): half width = w * (1 - k^n), k from 0 at
     *  -0.05 L to 1 at f. The sea is cut away inside this and nowhere else, so the bottom never shows through it. */
    const waterline = (y0, slope) => {
      const at = t => { const y = y0 - slope * z(t); return [wide(t, y), z(t) - back(t, y)]; }, u0 = -0.05 * L, w = Math.min(at(0.12)[0], at(0.4)[0]); let f = u0, last = 0.45;
      for (let t = 0.45; t <= 1.0001; t += 0.025) { if (at(Math.min(1, t))[0] <= 0.03) break; last = t; f = at(Math.min(1, t))[1]; }
      const mid = at((0.45 + last) / 2)[0]; return { f, w, n: clamp(Math.log(Math.max(0.02, 1 - Math.min(0.98, mid / Math.max(0.01, w)))) / Math.log(0.5), 0.8, 5) };
    };
    return { L, B, D, tin, dk, cap, half, z, sheer, ky, ch, cy, deck, inn, inside, waterline,
      keel: s => t => [0, ky(t), z(t) - rk(t)], chine: s => t => [s * ch(t), cy(t), z(t) - rk(t) * 0.7], chineO: s => t => [s * Math.min(half(t), ch(t) + 0.045 * smooth(1, 0.8, t)), cy(t) + 0.012, z(t) - rk(t) * 0.7],
      gun: s => t => [s * half(t), sheer(t), z(t)], capI: s => t => [s * inn(t), sheer(t) + 0.004, Math.min(z(t), L / 2 - cap)], deckE: s => t => [s * Math.max(0, inside(t, deck(t)) - 0.02), deck(t), Math.min(z(t) - back(t, deck(t)), L / 2 - cap - 0.05)] };
  }

  /**
   * A boat. def: CATALOGUE.boats entry; eng: its engine; o: { paint, name, opts: { box, holders, lights, sounder } }.
   * userData: { L (lines), helm (where the driver stands), motor (turns with the wheel), prop, wheel, anchor (where the rode
   * leaves the bow), holders [rod positions], lamps, fishBox, screen (its material) }.
   */
  function build(def, eng, o = {}) {
    const THREE = T(), m = M(), b = Bag(), l = lines(def), { L, B, D, tin, dk } = l, opts = o.opts || {}, name = o.name || def.name, side = sideMat(def, o.paint || def.colours[0], name), n = 30;
    const bottom = tin ? m.alu : m.gel, shell = tin ? m.alu : m.gel, floor = tin ? m.aluDark : m.deck;
    for (const s of [1, -1]) {
      const out = g => (s > 0 ? flip(g) : g), inside = g => (s > 0 ? g : flip(g));
      b.add(bottom, out(strip(l.keel(s), l.chine(s), n, 3, (t, v) => [t * 3, v]))); b.add(bottom, out(strip(l.chine(s), l.chineO(s), n)));
      b.add(side, out(strip(l.chineO(s), l.gun(s), n, 5, (t, v) => [s > 0 ? 1 - t : t, s > 0 ? 0.5 + v * 0.5 : v * 0.5], tin ? 0.012 : 0.03)));
      b.add(shell, out(strip(l.gun(s), l.capI(s), n))); b.add(shell, out(strip(l.capI(s), l.deckE(s), n, 2, (t, v) => [t * 3, v])));
      b.add(floor, out(strip(l.deckE(s), t => [0, l.deck(t), l.deckE(s)(t)[2]], n, 1, (t, v) => [t * L * 0.5, v * B * 0.25])));
      const rail = []; for (let i = 0; i <= 14; i++) { const t = i / 14, g = l.gun(s)(t); rail.push([g[0] + s * 0.012 * (t < 1 ? 1 : 0), g[1] - 0.025, g[2] + (t === 1 ? 0.015 : 0)]); }
      b.tube(tin ? m.alu : m.rubber, rail, tin ? 0.026 : 0.032, { n: 34, seg: 6 });
    }
    { // the transom: closed below, cut down in the middle for the engine
      const sh = new THREE.Shape(), g = l.gun(1)(0), c = l.chine(1)(0), cut = 0.3, low = g[1] - D * 0.2;
      sh.moveTo(0, 0); sh.lineTo(c[0], c[1]); sh.lineTo(g[0], g[1]); sh.lineTo(cut + 0.1, g[1]); sh.lineTo(cut, low); sh.lineTo(-cut, low); sh.lineTo(-cut - 0.1, g[1]); sh.lineTo(-g[0], g[1]); sh.lineTo(-c[0], c[1]); sh.closePath();
      b.add(tin ? m.alu : m.gel, new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: false }), { z: -L / 2 - 0.005 });
    }
    const top = l.sheer(0), st = -L / 2, U = { L: l, holders: [], lamps: [] };
    // ---- fittings every boat has: cleats, nav lights, the anchor on the bow
    for (const t of [0.05, 0.86]) { const g = l.gun(1)(t); b.box(m.steel, 0.03, 0.03, 0.17, g[0] - l.cap * 0.5, g[1] + 0.045, g[2], { sides: true }); b.cyl(m.steel, 0.012, 0.012, 0.05, g[0] - l.cap * 0.5, g[1] + 0.025, g[2], { sides: true }); }
    { const g = l.gun(1)(0.9); U.nav = [[g[0] - 0.02, g[1] + 0.05, g[2]], [-g[0] + 0.02, g[1] + 0.05, g[2]], [0, top + (def.draw === 'tinny' ? 0.95 : 1.95), def.draw === 'tinny' ? st + 0.3 : -L * 0.12]]; b.box(m.portL, 0.03, 0.045, 0.09, g[0] - 0.02, g[1] + 0.03, g[2]); b.box(m.starL, 0.03, 0.045, 0.09, -g[0] + 0.02, g[1] + 0.03, g[2]); }
    const by = l.sheer(1); U.anchor = [0, by + 0.05, L / 2 - 0.02];
    b.box(m.steel, 0.12, 0.02, 0.5, 0, by + 0.02, L / 2 - 0.16); b.cyl(m.steel, 0.02, 0.02, 0.62, 0, by + 0.06, L / 2 - 0.12, { rx: Math.PI / 2 - 0.08 }); b.box(m.steel, 0.34, 0.03, 0.09, 0, by - 0.02, L / 2 + 0.12, { rx: 0.5 });
    const holder = (x, y, z, lean = 0.3) => { b.cyl(m.steel, 0.026, 0.024, 0.26, x, y, z, { rx: -lean }); U.holders.push([x, y + 0.1, z]); };
    if (opts.holders || tin) for (const s of [1, -1]) { const g = l.gun(s)(0.12); holder(g[0] - s * l.cap * 0.45, g[1] + (tin ? 0.05 : -0.02), g[2]); if (opts.holders) { const q = l.gun(s)(0.3); holder(q[0] - s * l.cap * 0.45, q[1] + (tin ? 0.05 : -0.02), q[2]); } }
    const wheel = new THREE.Group(), esky = (x, y, z, w, ry = 0) => { b.add(m.vinyl, loft([{ y: 0, w: w * 0.94, d: 0.44 }, { y: 0.3, w, d: 0.48 }], 7), { x, y, z, ry }); b.add(m.gel, loft([{ y: 0, w: w * 1.03, d: 0.51 }, { y: 0.07, w: w * 1.02, d: 0.5 }, { y: 0.085, w: w * 0.95, d: 0.44 }], 7), { x, y: y + 0.31, z, ry }); b.box(m.steel, 0.1, 0.03, 0.02, x, y + 0.3, z + 0.25, { ry }); U.fishBox = [x, y + 0.4, z]; };
    const seat = (x, z, y, ped = 0.42) => { b.cyl(m.steel, 0.045, 0.045, ped, x, y + ped / 2, z); b.cyl(m.steel, 0.17, 0.19, 0.03, x, y + 0.015, z); b.add(m.navy, loft([{ y: 0, w: 0.46, d: 0.44 }, { y: 0.05, w: 0.52, d: 0.5 }, { y: 0.12, w: 0.5, d: 0.47 }], 5), { x, y: y + ped, z }); b.add(m.vinyl, loft([{ y: 0, w: 0.46, d: 0.1 }, { y: 0.28, w: 0.5, d: 0.12 }, { y: 0.44, w: 0.4, d: 0.08 }], 5), { x, y: y + ped + 0.12, z: z - 0.22, rx: -0.14 }); };
    const helmWheel = (x, y, z, tilt) => { const w = Bag(); w.add(m.black, new THREE.TorusGeometry(0.19, 0.017, 8, 26)); for (let k = 0; k < 3; k++) w.box(m.steel, 0.022, 0.19, 0.016, Math.sin(k * 2.094) * 0.09, Math.cos(k * 2.094) * 0.09, 0, { rz: -k * 2.094 }); w.cyl(m.black, 0.045, 0.045, 0.035, 0, 0, 0, { rx: Math.PI / 2 }); const g = w.mesh('wheel'); const tiltG = new THREE.Group(); tiltG.position.set(x, y, z); tiltG.rotation.x = tilt; tiltG.add(g); wheel.add(tiltG); U.wheel = g; };
    const dash = (x, y, z, w, tilt) => { b.box(m.black, w, 0.26, 0.05, x, y, z, { rx: tilt }); U.screenAt = [x, y, z, w, tilt]; };
    let screenW = 0.3;
    if (tin) {
      const ry = dk + 0.24;   // three benches, ribs, a tiller, a fuel tote, oars and a tackle box
      for (const [t, d] of [[0.17, 0.3], [0.46, 0.28], [0.73, 0.28]]) { const w = l.inside(t, ry) * 2 - 0.02; b.box(m.alu, w, 0.035, d, 0, ry, l.z(t)); b.box(m.aluDark, w * 0.94, 0.2, 0.03, 0, ry - 0.11, l.z(t)); }
      for (let k = 1; k < 9; k++) { const t = 0.06 + k * 0.095, g = l.capI(1)(t), f = l.deckE(1)(t); b.tube(m.alu, [[f[0] - 0.012, f[1], f[2]], [(f[0] + g[0]) / 2 - 0.012, (f[1] + g[1]) / 2, (f[2] + g[2]) / 2], [g[0] - 0.012, g[1] - 0.03, g[2]]], 0.016, { n: 2, seg: 4, sides: true }); }
      for (const s of [1, -1]) { const g = l.gun(s)(0.03); b.box(m.alu, 0.24, 0.02, 0.24, g[0] - s * 0.12, g[1] + 0.006, g[2] + 0.1); }
      b.add(m.red, loft([{ y: 0, w: 0.4, d: 0.3 }, { y: 0.2, w: 0.42, d: 0.32 }, { y: 0.25, w: 0.3, d: 0.22 }], 5), { x: -0.42, y: dk + 0.01, z: st + 0.42 }); b.cyl(m.black, 0.04, 0.04, 0.05, -0.42, dk + 0.28, st + 0.42);
      b.tube(m.wood, [[0.66, ry + 0.05, -1.3], [0.6, ry + 0.06, 0.4]], 0.02, { n: 4 }); b.box(m.wood, 0.13, 0.02, 0.4, 0.59, ry + 0.06, 0.58);
      b.box(m.navy, 0.42, 0.2, 0.24, 0.1, dk + 0.1, 0.25); b.box(m.grey, 0.43, 0.03, 0.25, 0.1, dk + 0.21, 0.25);
      if (opts.box) esky(-0.1, dk + 0.01, l.z(0.6), 0.9); else esky(-0.25, ry + 0.02, l.z(0.46), 0.62);
      if (opts.sounder) { b.box(m.black, 0.05, 0.22, 0.05, -0.62, ry + 0.1, st + 0.86); dash(-0.62, ry + 0.3, st + 0.86, 0.26, -0.1); }
      U.helm = [0.16, dk, st + 0.98]; screenW = 0.22;
    } else if (def.draw === 'console') {
      const cz = -L * 0.02, cw = Math.min(0.86, B * 0.36);
      b.add(m.gel, loft([{ y: 0, w: cw * 1.05, d: 0.78, z: 0.04 }, { y: 0.62, w: cw, d: 0.72, z: 0.02 }, { y: 0.98, w: cw * 0.94, d: 0.5, z: 0.1 }, { y: 1.04, w: cw * 0.84, d: 0.4, z: 0.1 }], 6), { y: dk, z: cz });
      { const W = cw * 0.92, g = strip(t => [lerp(-W / 2, W / 2, t), 0, -0.12 * Math.pow(2 * t - 1, 2)], t => [lerp(-W / 2, W / 2, t) * 0.9, 0.46, -0.24 - 0.12 * Math.pow(2 * t - 1, 2)], 12, 2); b.add(m.glass, g, { y: dk + 1.0, z: cz + 0.36 }); b.tube(m.steel, [[-W * 0.45, dk + 1.46, cz], [0, dk + 1.47, cz + 0.12], [W * 0.45, dk + 1.46, cz]], 0.012); }
      dash(-0.16, dk + 0.95, cz - 0.21, 0.4, -0.35); helmWheel(0.2, dk + 0.86, cz - 0.38, -0.3); b.box(m.black, 0.06, 0.16, 0.06, -cw * 0.42, dk + 0.98, cz - 0.24); b.ball(m.black, 0.035, -cw * 0.42, dk + 1.09, cz - 0.24);
      // the leaning post, its rod holders, and the T-top on bent pipe
      b.add(m.vinyl, loft([{ y: 0, w: cw * 1.15, d: 0.34 }, { y: 0.09, w: cw * 1.2, d: 0.4 }, { y: 0.15, w: cw * 1.12, d: 0.34 }], 5), { y: dk + 0.82, z: cz - 0.95 }); for (const s of [1, -1]) b.tube(m.steel, [[s * cw * 0.52, dk, cz - 0.86], [s * cw * 0.52, dk + 0.5, cz - 0.94], [s * cw * 0.52, dk + 0.84, cz - 0.96]], 0.022);
      esky(0, dk + 0.01, cz - 0.95, cw * 0.98);
      const Hh = dk + 2.04, hw = cw * 0.78; for (const s of [1, -1]) for (const [z0, z1] of [[cz + 0.42, cz + 0.62], [cz - 0.3, cz - 0.62]]) b.tube(m.steel, [[s * cw * 0.6, dk, z0], [s * cw * 0.62, dk + 1.1, z0], [s * hw, Hh, z1]], 0.024, { n: 12 });
      b.add(m.gel, loft([{ y: 0, w: B * 0.74, d: 1.92 }, { y: 0.05, w: B * 0.78, d: 2.02 }, { y: 0.09, w: B * 0.7, d: 1.85 }], 7), { y: Hh, z: cz });
      for (let k = 0; k < 4; k++) { const x = (k - 1.5) * 0.36; b.cyl(m.steel, 0.026, 0.024, 0.26, x, Hh + 0.1, cz - 1.0, { rx: -0.5 }); if (opts.holders) U.holders.push([x, Hh + 0.2, cz - 1.02]); }
      b.cyl(m.gel, 0.012, 0.008, 1.9, B * 0.3, Hh + 1.0, cz + 0.4, { rx: -0.12 }); b.cyl(m.white, 0.03, 0.03, 0.05, 0, Hh + 0.13, cz - 0.7);
      b.add(m.vinyl, loft([{ y: 0, w: 0.66, d: 0.52 }, { y: 0.42, w: 0.66, d: 0.52 }, { y: 0.52, w: 0.6, d: 0.46 }], 5), { y: dk, z: cz + 0.78 });   // the seat ahead of the console
      const rail = s => [0.52, 0.66, 0.8, 0.92].map(t => { const g = l.gun(s)(t); return [g[0] - s * 0.06, g[1] + 0.2 * smooth(0.5, 0.62, t), g[2]]; });
      for (const s of [1, -1]) { b.tube(m.steel, rail(s), 0.014, { n: 16 }); for (const t of [0.66, 0.8]) { const g = l.gun(s)(t); b.cyl(m.steel, 0.011, 0.011, 0.2, g[0] - s * 0.06, g[1] + 0.1, g[2]); } }
      b.add(m.navy, strip(t => [lerp(-1, 1, t) * l.inn(0.8) * 0.75, 0.05, l.z(0.76)], t => [lerp(-1, 1, t) * l.inn(0.92) * 0.6, 0.05, l.z(0.92)], 6), { y: l.deck(0.9) });
      if (opts.box) esky(0, dk + 0.01, st + 0.62, 1.1);
      if (opts.lights) { b.box(m.black, 0.9, 0.06, 0.07, 0, Hh + 0.02, cz + 1.02); b.box(m.white, 0.84, 0.035, 0.01, 0, Hh + 0.02, cz + 1.06); U.lamps.push([0, Hh, cz + 1.05]); }
      U.helm = [0.16, dk, cz - 0.62];
    } else {
      // the cuddy: a raised foredeck and a cabin house ahead of the wheel, a hardtop over it on pillars
      const t0 = 0.55, z0 = l.z(t0), gy = l.sheer(t0), hw = B * 0.35, zf = l.z(0.86);
      for (const s of [1, -1]) { const g = strip(t => { const q = lerp(t0, 1, t), e = l.capI(s)(q); return [e[0], e[1], e[2]]; }, t => { const q = lerp(t0, 1, t); return [0, l.sheer(q) + 0.09 * (1 - Math.pow(t, 3)), l.capI(s)(q)[2]]; }, 16, 3); b.add(m.gel, s > 0 ? flip(g) : g); }
      b.box(m.gel, l.inn(t0) * 2, gy + 0.09 - dk, 0.05, 0, (gy + 0.09 + dk) / 2, z0); b.box(m.tint, 0.5, 0.78, 0.02, -0.42, dk + 0.44, z0 - 0.035);
      { const sh = new THREE.Shape(); sh.moveTo(-z0, 0); sh.lineTo(-zf, 0.04); sh.lineTo(-zf + 0.5, 0.22); sh.lineTo(-(z0 + 0.5), 0.4); sh.lineTo(-z0, 0.42); sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, { depth: hw * 2 - 0.1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3 }); b.add(m.gel, g, { x: -hw + 0.05, y: gy + 0.02, z: 0, ry: Math.PI / 2 }); }
      for (const s of [1, -1]) b.box(m.tint, 0.012, 0.15, 0.95, s * (hw + 0.006), gy + 0.24, z0 + 0.62, { rx: 0.07 });
      b.cyl(m.tint, 0.2, 0.2, 0.03, 0, gy + 0.33, z0 + 0.95, { rx: 0.16, seg: 20 }); b.cyl(m.steel, 0.215, 0.215, 0.02, 0, gy + 0.325, z0 + 0.95, { rx: 0.16, seg: 20 });
      const Hh = dk + 2.06, W0 = hw * 1.96, base = gy + 0.42;   // the screen: a raked, wrapped pane from the house to the hardtop
      b.add(m.glass, strip(t => [lerp(-W0 / 2, W0 / 2, t), base, z0 + 0.42 - 0.3 * Math.pow(2 * t - 1, 4)], t => [lerp(-W0 / 2, W0 / 2, t) * 0.93, Hh, z0 + 0.02 - 0.3 * Math.pow(2 * t - 1, 4)], 16, 2)); 
      for (const s of [1, -1]) { b.add(m.glass, strip(t => [s * W0 / 2, base - 0.1 * t, lerp(z0 + 0.1, z0 - 0.75, t)], t => [s * W0 * 0.465, Hh, lerp(z0 - 0.3, z0 - 0.85, t)], 4)); b.tube(m.gel, [[s * W0 / 2, base, z0 + 0.12], [s * W0 * 0.465, Hh, z0 - 0.28]], 0.032, { n: 4 }); b.tube(m.gel, [[s * W0 / 2, gy, z0 - 0.8], [s * W0 * 0.465, Hh, z0 - 0.92]], 0.032, { n: 4 }); b.tube(m.steel, [[s * W0 * 0.49, gy, z0 - 1.55], [s * W0 * 0.48, gy + 0.6, z0 - 1.6], [s * W0 * 0.45, Hh, z0 - 1.7]], 0.024, { n: 8 }); }
      b.add(m.gel, loft([{ y: 0, w: B * 0.72, d: 2.3 }, { y: 0.05, w: B * 0.77, d: 2.44 }, { y: 0.1, w: B * 0.72, d: 2.26 }, { y: 0.13, w: B * 0.55, d: 1.9 }], 7), { y: Hh, z: z0 - 0.78 });
      b.add(m.gel, loft([{ y: 0, w: W0 * 0.96, d: 0.42 }, { y: 0.3, w: W0 * 0.96, d: 0.4 }, { y: 0.36, w: W0 * 0.92, d: 0.32 }], 8), { y: dk + 0.72, z: z0 - 0.18 });
      dash(-0.02, dk + 1.12, z0 - 0.34, 0.52, -0.3); helmWheel(-0.5, dk + 1.0, z0 - 0.46, -0.42); b.box(m.black, 0.07, 0.15, 0.09, -0.86, dk + 1.12, z0 - 0.3); b.ball(m.black, 0.035, -0.86, dk + 1.22, z0 - 0.3);
      seat(-0.5, z0 - 1.08, dk, 0.5); seat(0.55, z0 - 1.08, dk, 0.5);
      b.cyl(m.gel, 0.3, 0.32, 0.18, 0, Hh + 0.24, z0 - 0.42, { seg: 24 }); b.cyl(m.gel, 0.13, 0.17, 0.1, 0, Hh + 0.12, z0 - 0.42);   // the radar dome
      for (const s of [1, -1]) b.cyl(m.gel, 0.014, 0.008, 2.4, s * B * 0.31, Hh + 1.25, z0 - 1.3, { rx: -0.14 }); b.cyl(m.white, 0.03, 0.03, 0.05, 0, Hh + 0.46, z0 - 1.2); b.cyl(m.steel, 0.012, 0.012, 0.35, 0, Hh + 0.28, z0 - 1.2);
      for (let k = 0; k < 6; k++) { const x = (k - 2.5) * 0.33; b.cyl(m.steel, 0.026, 0.024, 0.28, x, Hh + 0.12, z0 - 1.98, { rx: -0.45 }); if (opts.holders) U.holders.push([x, Hh + 0.22, z0 - 2.0]); }
      const rail = s => [0.58, 0.7, 0.82, 0.92, 0.985].map(t => { const g = l.gun(s)(t); return [g[0] - s * 0.07 * (t < 0.95 ? 1 : 0.3), g[1] + 0.42 * smooth(0.55, 0.68, t), g[2] - (t > 0.95 ? 0.05 : 0)]; });
      for (const s of [1, -1]) { b.tube(m.steel, rail(s), 0.016, { n: 22 }); for (const t of [0.7, 0.82, 0.92]) { const g = l.gun(s)(t); b.cyl(m.steel, 0.012, 0.012, 0.42, g[0] - s * 0.07, g[1] + 0.21, g[2]); } }
      b.add(m.vinyl, loft([{ y: 0, w: B * 0.62, d: 0.42 }, { y: 0.36, w: B * 0.62, d: 0.42 }, { y: 0.42, w: B * 0.58, d: 0.38 }], 6), { y: dk, z: st + 0.55 }); U.fishBox = [0, dk + 0.42, st + 0.55]; b.box(m.gel, B * 0.4, 0.05, 0.36, 0, dk + 0.94, st + 0.5); b.cyl(m.steel, 0.025, 0.025, 0.5, B * 0.15, dk + 0.68, st + 0.5, { sides: true });   // the kill tank and the bait board
      if (opts.box) esky(0.55, dk + 0.01, z0 - 1.95, 0.9, Math.PI / 2);
      if (opts.lights) { b.box(m.black, 1.1, 0.07, 0.07, 0, Hh + 0.02, z0 + 0.42); b.box(m.white, 1.02, 0.04, 0.01, 0, Hh + 0.02, z0 + 0.46); U.lamps.push([0, Hh, z0 + 0.45]); b.box(m.white, 0.3, 0.05, 0.02, 0, Hh - 0.03, z0 - 1.9); }
      U.helm = [-0.5, dk, z0 - 0.86];
    }
    const root = b.mesh(def.id || 'boat'); root.add(wheel);
    if (U.screenAt) { const [x, y, z, w, tilt] = U.screenAt, mat = m.screen.clone(), s = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.86, 0.21), mat); s.position.set(x, y, z - 0.03); s.rotation.set(-tilt, Math.PI, 0); root.add(s); U.screen = mat; }
    const mo = outboard(eng, tin); mo.group.position.set(0, top - D * 0.2, st - 0.03); root.add(mo.group); U.motor = mo.group; U.leg = mo.leg; U.prop = mo.prop;
    root.userData = U; return root;
  }
  /** An outboard: its clamp stays, the leg turns with the wheel and tilts up clear of the ground. y = 0 is the top of the transom. */
  function outboard(e, tiller) {
    const THREE = T(), m = M(), s = 0.6 + 0.4 * Math.pow(e.hp / 300, 0.55), cl = Bag(), b = Bag();
    cl.box(m.grey, 0.22 * s + 0.06, 0.34 * s, 0.07, 0, -0.08, 0.02); cl.box(m.grey, 0.05, 0.3 * s, 0.24 * s, 0.1 * s, -0.04, -0.08, { sides: true });
    const z = -0.3 * s;
    b.add(m.black, loft([{ y: 0.12 * s, w: 0.4 * s, d: 0.62 * s, z: z }, { y: 0.24 * s, w: 0.52 * s, d: 0.8 * s, z: z - 0.02 }, { y: 0.55 * s, w: 0.54 * s, d: 0.84 * s, z: z - 0.03 }, { y: 0.78 * s, w: 0.47 * s, d: 0.72 * s, z: z - 0.05 }, { y: 0.88 * s, w: 0.28 * s, d: 0.42 * s, z: z - 0.08 }], 3.4, 32));
    b.add(m.steel, loft([{ y: 0.3 * s, w: 0.545 * s, d: 0.845 * s, z: z - 0.02 }, { y: 0.335 * s, w: 0.55 * s, d: 0.85 * s, z: z - 0.022 }], 3.4, 32));
    b.add(m.grey, loft([{ y: -0.72 * s - 0.12, w: 0.09 * s, d: 0.28 * s, z }, { y: -0.3 * s, w: 0.14 * s, d: 0.36 * s, z }, { y: 0.14 * s, w: 0.3 * s, d: 0.5 * s, z }], 2.6));
    const gy = -0.86 * s - 0.12; b.box(m.grey, 0.26 * s, 0.018, 0.5 * s, 0, gy + 0.24 * s, z - 0.1 * s);   // the plate over the propeller
    b.add(m.grey, loft([{ y: -0.3 * s, w: 0.02, d: 0.02, z: 0 }, { y: -0.2 * s, w: 0.1 * s, d: 0.1 * s, z: 0 }, { y: 0.16 * s, w: 0.12 * s, d: 0.12 * s, z: 0 }, { y: 0.26 * s, w: 0.09 * s, d: 0.09 * s, z: 0 }], 2, 14), { y: gy, z, rx: -Math.PI / 2 });
    b.add(m.grey, new THREE.CylinderGeometry(0.2 * s, 0.05 * s, 0.2 * s, 3, 1), { y: gy - 0.13 * s, z: z - 0.02, s: [0.09, 1, 1] });
    if (tiller) { b.tube(m.grey, [[0, 0.2 * s, 0.05], [0.04, 0.28 * s, 0.4], [0.06, 0.3 * s, 0.72]], 0.02); b.cyl(m.black, 0.03, 0.03, 0.16, 0.06, 0.3 * s, 0.76, { rx: Math.PI / 2 }); }
    const tex = canvas(256, 96, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#ff7a3c'; g.font = 'italic 900 54px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e.name.toUpperCase(), w / 2, h / 2 + 3, w - 16); });
    const dec = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), leg = b.mesh('leg');
    for (const sd of [1, -1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(0.52 * s, 0.2 * s), dec); q.position.set(sd * 0.274 * s, 0.56 * s, z - 0.03); q.rotation.y = sd * Math.PI / 2; q.renderOrder = 5; leg.add(q); }
    const pb = Bag(); pb.cyl(m.steel, 0.05 * s, 0.035 * s, 0.13 * s, 0, 0, 0, { rx: Math.PI / 2 }); for (let k = 0; k < 3; k++) { const a = k * 2.094; pb.add(m.steel, new THREE.SphereGeometry(0.085 * s, 10, 6), { x: Math.cos(a) * 0.1 * s, y: Math.sin(a) * 0.1 * s, rz: a, rx: 0.5, s: [1, 0.72, 0.14] }); }
    const prop = pb.mesh('prop'); prop.position.set(0, gy, z - 0.33 * s); leg.add(prop);
    const group = cl.mesh('motor'); group.add(leg); return { group, leg, prop };
  }

  // ---- The trailer ------------------------------------------------------------------------------------------------------
  /** Metres from the ball to the axle for a boat's trailer, and how high its keel rides. */
  const TOW = def => ({ len: def.len * 0.5 + 0.9, keel: def.draw === 'tinny' ? 0.42 : 0.5, off: def.len * 0.09 });   // off: the boat's middle ahead of the axle
  /** A boat trailer: the axle at the origin on the ground, the ball ahead at z = TOW(def).len. */
  function trailer(def) {
    const m = M(), b = Bag(), t = TOW(def), W = Math.min(2.1, def.beam * 0.86), big = def.mass > 600, r = big ? 0.33 : 0.27, back = -def.len * 0.4, front = def.len * 0.24, y = r + 0.02;
    for (const s of [1, -1]) { b.box(m.galv, 0.06, 0.11, front - back, s * W * 0.32, y, (front + back) / 2); b.tube(m.galv, [[s * W * 0.32, y, front], [s * W * 0.16, y, front + (t.len - front) * 0.45], [s * 0.03, y, t.len - 0.16]], 0.04, { n: 8, tight: 0.2 }); }
    for (const z of [back + 0.1, back * 0.5, 0, front]) b.box(m.galv, W * 0.64, 0.07, 0.06, 0, y - 0.04, z);
    for (const s of [1, -1]) { b.box(m.navy, 0.1, 0.05, (front - back) * 0.85, s * W * 0.24, t.keel + W * 0.24 * def.deadrise - 0.03, (front + back) / 2, { rz: def.deadrise }); for (const z of [back * 0.7, front * 0.6]) b.box(m.galv, 0.04, t.keel - y, 0.04, s * W * 0.24, (t.keel + y) / 2, z); }
    for (let k = 0; k < 5; k++) b.cyl(m.rubber, 0.045, 0.045, 0.14, 0, t.keel - 0.05, lerp(back + 0.1, front, k / 4), { rz: Math.PI / 2 });
    for (const z of big ? [0.36, -0.36] : [0]) for (const s of [1, -1]) { const x = s * (W / 2 + 0.03); b.add(m.tyre, new (T().TorusGeometry)(r - 0.085, 0.09, 10, 22), { x, y: r, z, ry: Math.PI / 2, s: [1, 1, 1.15] }); b.cyl(m.galv, r - 0.12, r - 0.12, 0.13, x, r, z, { rz: Math.PI / 2, seg: 16 }); b.cyl(m.grey, 0.05, 0.05, 0.16, x, r, z, { rz: Math.PI / 2 }); }
    const gl = big ? 0.95 : 0.45; b.box(m.galv, 0.24, 0.03, gl * 2, W / 2 + 0.03, r * 2 + 0.06, 0, { sides: true }); for (const z of [gl, -gl]) b.box(m.galv, 0.24, 0.2, 0.03, W / 2 + 0.03, r * 2 - 0.03, z, { sides: true });
    b.cyl(m.galv, 0.03, 0.03, 0.75, 0.16, y + 0.05, t.len - 0.75); b.cyl(m.rubber, 0.1, 0.1, 0.05, 0.16, 0.1 + (y - 0.32), t.len - 0.75, { rz: Math.PI / 2 }); b.box(m.black, 0.1, 0.09, 0.22, 0, y + 0.02, t.len - 0.1);
    const wz = def.len * 0.5 + t.off - 0.02; b.box(m.galv, 0.07, t.keel + def.depth * 0.86 - y, 0.07, 0, (t.keel + def.depth * 0.86 + y) / 2, wz + 0.1); b.cyl(m.rubber, 0.05, 0.05, 0.16, 0, t.keel + def.depth * 0.8, wz + 0.02, { rz: Math.PI / 2 }); b.cyl(m.grey, 0.07, 0.07, 0.1, 0, t.keel + def.depth * 0.62, wz + 0.16, { rz: Math.PI / 2 });
    b.box(m.galv, W, 0.09, 0.05, 0, y, back - 0.04); b.box(m.tail, 0.22, 0.1, 0.03, W * 0.4, y + 0.08, back - 0.07, { sides: true });
    const g = b.mesh('trailer'); g.userData = t; return g;
  }

  // ---- Marks on the water ----------------------------------------------------------------------------------------------
  /** A big spar buoy with a flag and a light: { fad: true } trails a string of floats behind it. */
  function buoy(o = {}) {
    const m = M(), b = Bag(), body = o.fad ? m.orange : m.yellow;
    b.add(body, loft([{ y: -0.7, w: 0.5, d: 0.5 }, { y: -0.4, w: 1.1, d: 1.1 }, { y: 0.35, w: 1.16, d: 1.16 }, { y: 0.52, w: 0.7, d: 0.7 }], 2, 22)); b.add(m.rubber, loft([{ y: 0.0, w: 1.2, d: 1.2 }, { y: 0.12, w: 1.2, d: 1.2 }], 2, 22));
    for (let k = 0; k < 3; k++) { const a = k * 2.094; b.tube(m.galv, [[Math.cos(a) * 0.4, 0.5, Math.sin(a) * 0.4], [Math.cos(a) * 0.12, 1.9, Math.sin(a) * 0.12]], 0.022, { n: 2 }); }
    b.cyl(m.galv, 0.02, 0.02, 1.1, 0, 2.4, 0); b.cyl(m.white, 0.07, 0.09, 0.14, 0, 1.98, 0); b.box(body, 0.02, 0.42, 0.42, 0, 2.7, 0, { rx: Math.PI / 4 });
    if (o.fad) for (let k = 1; k < 9; k++) { b.ball(k % 2 ? m.yellow : m.orange, 0.17, Math.sin(k * 0.5) * 0.5, 0.02, -0.7 - k * 0.72); if (k < 8) b.cyl(m.rope, 0.02, 0.02, 0.74, Math.sin(k * 0.5 + 0.25) * 0.5, 0.02, -1.06 - k * 0.72, { rx: Math.PI / 2 }); }
    return b.mesh('buoy');
  }

  return { build, trailer, outboard, buoy, lines, TOW, Bag, loft, strip, canvas, mats: M };
})();
