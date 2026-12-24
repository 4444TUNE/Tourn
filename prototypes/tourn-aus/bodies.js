// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-25
//
// bodies.js: the car yards' vehicles, drawn in code (no generated model for them yet). The shell is one curved surface
// that runs from the middle of the nose, round the corner, along the side and round to the tail: guards, a crease,
// wheel arches cut by the arch's own circle, and real openings for the lamps, the grille and the windows. The cabin
// sits on it the same way, its windows cut out and glazed, with the seats, dash and wheel inside. Trims (bumpers, bars,
// flares, seals, gutters, steps) are swept along that surface, so they follow it. Everything is merged by material: a
// vehicle is about a dozen draws. The shell is dense enough that vehicle.js's dents crumple it. Sizes come from the
// vehicle's data.js dims and shape (the numbers the physics uses), so what you see is what hits the ground.
// The vehicles are the game's own designs, not copies of real ones.
// Frame: x to the vehicle's left, y up from the ground at stock ride height, z forward from the middle of the
// wheelbase. The rig places the group (vehicle.js applyBuild); anchors say where its lamps and snorkel go.
'use strict';

const Bodies = (() => {
  const R0 = 0.394, ARCH = 0.47;   // the stock tyre's radius; the wheel arch's radius about the axle (m)
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  /** Linear interpolation over [[x, value], ...], clamped at both ends. */
  function pw(keys, x) {
    if (x <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) if (x <= keys[i][0]) { const a = keys[i - 1], b = keys[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / Math.max(1e-6, b[0] - a[0]); }
    return keys[keys.length - 1][1];
  }
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const along = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];

  // ---- the kit: every triangle goes into a bin by material ---------------------------------------------------------
  /**
   * Collects geometry by material name. Its shapes work out which way is out for themselves, so nothing is drawn
   * inside out. both(fn) draws fn's shapes and their mirror image: a vehicle's left side is all that is described.
   */
  function Kit() {
    const bins = {}; let tint = [1, 1, 1];
    const bin = (k) => bins[k] || (bins[k] = { p: [], n: [], c: [], u: [], i: [] });
    const vert = (b, p, n, u) => { b.p.push(p[0], p[1], p[2]); b.n.push(n[0], n[1], n[2]); b.c.push(tint[0], tint[1], tint[2]); b.u.push(u ? u[0] : 0, u ? u[1] : 0); return b.p.length / 3 - 1; };
    const at = (b, i) => [b.p[i * 3], b.p[i * 3 + 1], b.p[i * 3 + 2]];
    /** A triangle, wound so that it faces the way its corners' normals do; slivers are left out. */
    function tri(b, i, j, k) {
      const c = cross(sub(at(b, j), at(b, i)), sub(at(b, k), at(b, i))); if (Math.hypot(c[0], c[1], c[2]) < 1e-9) return;
      const s = c[0] * (b.n[i * 3] + b.n[j * 3] + b.n[k * 3]) + c[1] * (b.n[i * 3 + 1] + b.n[j * 3 + 1] + b.n[k * 3 + 1]) + c[2] * (b.n[i * 3 + 2] + b.n[j * 3 + 2] + b.n[k * 3 + 2]);
      if (s >= 0) b.i.push(i, j, k); else b.i.push(i, k, j);
    }
    function both(fn) {
      const from = {}; for (const k in bins) from[k] = [bins[k].p.length / 3, bins[k].i.length];
      fn();
      for (const k in bins) {
        const b = bins[k], [v0, i0] = from[k] || [0, 0], v1 = b.p.length / 3, i1 = b.i.length, d = v1 - v0;
        for (let i = v0; i < v1; i++) { b.p.push(-b.p[i * 3], b.p[i * 3 + 1], b.p[i * 3 + 2]); b.n.push(-b.n[i * 3], b.n[i * 3 + 1], b.n[i * 3 + 2]); b.c.push(b.c[i * 3], b.c[i * 3 + 1], b.c[i * 3 + 2]); b.u.push(b.u[i * 2], b.u[i * 2 + 1]); }
        for (let i = i0; i < i1; i += 3) b.i.push(b.i[i] + d, b.i[i + 2] + d, b.i[i + 1] + d);
      }
    }
    /**
     * A surface through grid[j][i] (points; j up, i along). o.mat(i, j): the bin for that cell, or null for a hole.
     * o.from: a point (or a function of a cell's middle giving one) it faces away from; o.crease: rows with a sharp
     * edge; o.centre: its first column lies on the vehicle's middle, so its normals there stay in the middle.
     */
    function surf(grid, o) {
      const R = grid.length, C = grid[0].length, crease = new Set(o.crease || []), N = new Float64Array(R * C * 2 * 3), from = typeof o.from === 'function' ? o.from : () => o.from;
      const fn = []; let vote = 0;
      for (let j = 0; j < R - 1; j++) for (let i = 0; i < C - 1; i++) {
        const a = grid[j][i], b = grid[j][i + 1], c = grid[j + 1][i + 1], d = grid[j + 1][i], n = cross(sub(c, a), sub(d, b)); fn.push(n);
        const m = [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4, (a[2] + b[2] + c[2] + d[2]) / 4]; vote += dot(n, sub(m, from(m)));
      }
      const sg = vote < 0 ? -1 : 1, slot = (j, i, up) => (j * C + i) * 6 + (crease.has(j) && up ? 3 : 0);   // a creased row keeps its own normals above and below
      let q = 0;
      for (let j = 0; j < R - 1; j++) for (let i = 0; i < C - 1; i++) { const n = fn[q++]; for (const [jj, ii, up] of [[j, i, 1], [j, i + 1, 1], [j + 1, i, 0], [j + 1, i + 1, 0]]) { const s = slot(jj, ii, up); N[s] += n[0] * sg; N[s + 1] += n[1] * sg; N[s + 2] += n[2] * sg; } }
      const seen = new Map();
      const vtx = (name, j, i, up) => { const s = slot(j, i, up), key = name + s; let v = seen.get(key); if (v === undefined) { const n = unit([o.centre && i === 0 ? 0 : N[s], N[s + 1], N[s + 2]]); v = vert(bin(name), grid[j][i], n); seen.set(key, v); } return v; };
      for (let j = 0; j < R - 1; j++) for (let i = 0; i < C - 1; i++) {
        const m = o.mat(i, j); if (!m) continue; const b = bin(m);
        const v = [vtx(m, j, i, 1), vtx(m, j, i + 1, 1), vtx(m, j + 1, i + 1, 0), vtx(m, j + 1, i, 0)]; tri(b, v[0], v[1], v[2]); tri(b, v[0], v[2], v[3]);
      }
    }
    /** A profile [[u, v], ...] (a closed outline unless o.open) carried along path [{ p, a, b }]: each point is
     *  p + a*u + b*v. o.round: shade it as one round bar; o.nocap: leave the ends open; o.loop: joined end to end. */
    function sweep(name, path, prof, o = {}) {
      const b = bin(name), n = prof.length, K = path.length, cu = prof.reduce((s, q) => s + q[0], 0) / n, cv = prof.reduce((s, q) => s + q[1], 0) / n;
      const P = (k, e) => { const t = path[k], q = prof[e]; return [t.p[0] + t.a[0] * q[0] + t.b[0] * q[1], t.p[1] + t.a[1] * q[0] + t.b[1] * q[1], t.p[2] + t.a[2] * q[0] + t.b[2] * q[1]]; };
      for (let e = 0; e < (o.open ? n - 1 : n); e++) {
        const f = (e + 1) % n, q0 = prof[e], q1 = prof[f]; let nu = q1[1] - q0[1], nv = q0[0] - q1[0]; if (Math.hypot(nu, nv) < 1e-7) continue;
        if (nu * ((q0[0] + q1[0]) / 2 - cu) + nv * ((q0[1] + q1[1]) / 2 - cv) < 0) { nu = -nu; nv = -nv; }
        if (o.flip) { nu = -nu; nv = -nv; }
        const nd = (t, q) => { const u = o.round ? q[0] - cu : nu, v = o.round ? q[1] - cv : nv; return unit([t.a[0] * u + t.b[0] * v, t.a[1] * u + t.b[1] * v, t.a[2] * u + t.b[2] * v]); };
        const A = path.map((t, k) => [vert(b, P(k, e), nd(t, q0)), vert(b, P(k, f), nd(t, q1))]);
        for (let k = 0; k < (o.loop ? K : K - 1); k++) { const x = A[k], y = A[(k + 1) % K]; tri(b, x[0], y[0], y[1]); tri(b, x[0], y[1], x[1]); }
      }
      if (!o.nocap && !o.loop && !o.open) for (const [k, l] of [[0, 1], [K - 1, K - 2]]) {
        const d = unit(sub(path[k].p, path[l].p)), c = vert(b, along(along(path[k].p, path[k].a, cu), path[k].b, cv), d), r = prof.map((_, e) => vert(b, P(k, e), d));
        for (let e = 0; e < n; e++) tri(b, c, r[e], r[(e + 1) % n]);
      }
    }
    /** A round bar through points, its corners bent to radius bend. */
    function tube(name, pts, r, o = {}) {
      if (o.bend) pts = bend(pts, o.bend, o.steps || 5);
      const K = pts.length, path = []; let up = null;
      for (let k = 0; k < K; k++) {
        const d = unit(sub(pts[o.loop ? (k + 1) % K : Math.min(K - 1, k + 1)], pts[o.loop ? (k + K - 1) % K : Math.max(0, k - 1)]));
        if (!up) up = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])); else up = unit(sub(up, [d[0] * dot(up, d), d[1] * dot(up, d), d[2] * dot(up, d)]));
        path.push({ p: pts[k], a: up, b: cross(d, up) });
      }
      const s = o.seg || 8; sweep(name, path, Array.from({ length: s }, (_, i) => [r * Math.cos(i / s * 2 * Math.PI), r * Math.sin(i / s * 2 * Math.PI)]), { round: true, nocap: o.nocap, loop: o.loop });
    }
    /** A box, w across, h high, d deep, turned rx, ry, rz (radians) about its middle; r rounds its edges. */
    function box(name, w, h, d, p, r = 0, rx = 0, ry = 0, rz = 0) {
      const b = bin(name), cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
      const T = (v) => { let [x, y, z] = v; [y, z] = [y * cx - z * sx, y * sx + z * cx]; [x, z] = [x * cy + z * sy, -x * sy + z * cy]; [x, y] = [x * cz - y * sz, x * sz + y * cz]; return [x, y, z]; };
      const H = [w / 2, h / 2, d / 2], ks = r ? [0, 1, 2, 3] : [0, 3], co = (k, a) => [-H[a], -H[a] + r, H[a] - r, H[a]][k];
      for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
        const u = (a + 1) % 3, v = (a + 2) % 3, id = [];
        for (const kv of ks) for (const ku of ks) {
          const q = [0, 0, 0]; q[a] = s * H[a]; q[u] = co(ku, u); q[v] = co(kv, v); let n = [0, 0, 0]; n[a] = s;
          if (r) { const c = q.map((t, i) => clamp(t, -H[i] + r, H[i] - r)); n = unit(sub(q, c)); for (let i = 0; i < 3; i++) q[i] = c[i] + n[i] * r; }
          const t = T(q); id.push(vert(b, [t[0] + p[0], t[1] + p[1], t[2] + p[2]], T(n)));
        }
        const m = ks.length; for (let y = 0; y < m - 1; y++) for (let x = 0; x < m - 1; x++) { const i = y * m + x; tri(b, id[i], id[i + 1], id[i + m + 1]); tri(b, id[i], id[i + m + 1], id[i + m]); }
      }
    }
    /** A turned shape: prof [[radius, distance along the axis], ...] about axis dir from point p. Bends under 40 degrees
     *  shade smooth. The profile runs from the back outward and round to the front; a bowl's runs from its rim in to
     *  its middle, so it is seen from the front. */
    function lathe(name, prof, seg, p, dir) {
      const b = bin(name), d = unit(dir), a = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), c = cross(d, a), n = prof.length;
      const sn = []; for (let k = 0; k < n - 1; k++) { const dr = prof[k + 1][0] - prof[k][0], dh = prof[k + 1][1] - prof[k][1], l = Math.hypot(dr, dh) || 1; sn.push([dh / l, -dr / l]); }
      const avg = (x, y) => (y && x[0] * y[0] + x[1] * y[1] > 0.766 ? [x[0] + y[0], x[1] + y[1]] : x);
      for (let k = 0; k < n - 1; k++) {
        const e = [avg(sn[k], sn[k - 1]), avg(sn[k], sn[k + 1])], ring = [];
        for (let i = 0; i <= seg; i++) for (const w of [0, 1]) {
          const t = i / seg * 2 * Math.PI, ca = Math.cos(t), sa = Math.sin(t), q = prof[k + w], m = e[w], rd = [a[0] * ca + c[0] * sa, a[1] * ca + c[1] * sa, a[2] * ca + c[2] * sa];
          ring.push(vert(b, along(along(p, rd, q[0]), d, q[1]), unit([rd[0] * m[0] + d[0] * m[1], rd[1] * m[0] + d[1] * m[1], rd[2] * m[0] + d[2] * m[1]])));
        }
        for (let i = 0; i < seg; i++) { const j = i * 2; tri(b, ring[j], ring[j + 1], ring[j + 3]); tri(b, ring[j], ring[j + 3], ring[j + 2]); }
      }
    }
    /** A flat four-sided picture (badge, plate): corners in order from the bottom left, facing n, showing uv box [u0, v0, u1, v1]. */
    function decal(name, c, n, uv) { const b = bin(name), U = [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]], v = c.map((p, i) => vert(b, p, n, U[i])); tri(b, v[0], v[1], v[2]); tri(b, v[0], v[2], v[3]); }
    /** A flat strip along path [{ p, a }], wide across a. Its normals hold which way each edge lies, for the shut lines' shader. */
    function strip(name, path, wide) { const b = bin(name), v = path.map(q => [-1, 1].map(s => vert(b, along(q.p, q.a, s * wide / 2), [q.a[0] * s, q.a[1] * s, q.a[2] * s]))); for (let k = 0; k < v.length - 1; k++) b.i.push(v[k][0], v[k + 1][0], v[k + 1][1], v[k][0], v[k + 1][1], v[k][1]); }
    const paint = (hex) => { const c = new THREE.Color(hex); tint = [c.r, c.g, c.b]; };
    /** A bin as a geometry, or null when nothing is in it. keep(x of a triangle's middle): only those triangles. */
    function geo(name, keep) {
      const b = bins[name]; if (!b || !b.i.length) return null; const g = new THREE.BufferGeometry(); let ix = b.i;
      if (keep) { ix = []; for (let i = 0; i < b.i.length; i += 3) if (keep((b.p[b.i[i] * 3] + b.p[b.i[i + 1] * 3] + b.p[b.i[i + 2] * 3]) / 3)) ix.push(b.i[i], b.i[i + 1], b.i[i + 2]); if (!ix.length) return null; }
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      if (name === 'col' || name === 'man') g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
      if (name === 'art') g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2));
      g.setIndex(ix); return g;
    }
    return { bins, both, surf, sweep, strip, tube, box, lathe, decal, paint, geo };
  }
  /** Rounds a path's corners: each inner point becomes a short curve starting r before it and ending r after. */
  function bend(pts, r, steps) {
    const out = [pts[0]];
    for (let k = 1; k < pts.length - 1; k++) {
      const p = pts[k], a = sub(pts[k - 1], p), b = sub(pts[k + 1], p), la = Math.hypot(...a), lb = Math.hypot(...b), ra = Math.min(r, la * 0.45), rb = Math.min(r, lb * 0.45), s = along(p, a, ra / la), e = along(p, b, rb / lb);
      for (let i = 0; i <= steps; i++) { const t = i / steps; out.push([0, 1, 2].map(c => s[c] * (1 - t) * (1 - t) + 2 * p[c] * t * (1 - t) + e[c] * t * t)); }
    }
    out.push(pts[pts.length - 1]); return out;
  }

  // ---- outlines ----------------------------------------------------------------------------------------------------
  /**
   * The plan outline of half a body at each height: across the front, round the corner, down the side, round the back.
   * o: hw(y) half width, front(y) and back(y) the ends' z, D and m the front corner's depth and squareness (a
   * superellipse), Dr and mr the back's. A column is { k: 'f' front (f of the half width) | 'c' front corner (t from 1
   * at the front to 0 at the side) | 's' side (z, or a function of y) | 'd' back corner | 'r' back }.
   * at(c, y, e) is the point e metres in from the surface.
   */
  function outline(o) {
    const at = (c, y, e = 0) => {
      const w = o.hw(y) - e, zf = o.front(y) - e - o.D, zb = o.back(y) + e + o.Dr; let x, z;
      if (c.k === 'f') { x = c.f * w; z = zf + o.D * Math.pow(1 - Math.pow(c.f, o.m), 1 / o.m); }
      else if (c.k === 'c') { z = zf + c.t * o.D; x = w * Math.pow(1 - Math.pow(c.t, o.m), 1 / o.m); }
      else if (c.k === 's') { z = typeof c.z === 'function' ? c.z(y) : c.z; x = w; }
      else if (c.k === 'd') { z = zb - c.t * o.Dr; x = w * Math.pow(1 - Math.pow(c.t, o.mr), 1 / o.mr); }
      else { x = c.f * w; z = zb - o.Dr * Math.pow(1 - Math.pow(c.f, o.mr), 1 / o.mr); }
      if (o.wide) x += o.wide(z, y) * x / w;
      return [x, y, z];
    };
    /** The surface's direction at a column and height, and its two edges' directions (along, up). */
    const face = (c, y) => {
      const h = 0.004, n0 = mix(c, 0), n1 = mix(c, 1), p0 = at(n0, y), p1 = at(n1, y), t = unit(sub(p1, p0)), u = unit(sub(at(c, y + h), at(c, y - h)));
      let n = unit(cross(t, u)); const p = at(c, y); if (n[0] * p[0] + n[2] * (p[2] - clamp(p[2], o.back(y) + o.Dr, o.front(y) - o.D)) < 0) n = [-n[0], -n[1], -n[2]];
      return { p, n, t, u };
    };
    function mix(c, s) { const h = s ? 0.01 : -0.01; if (c.k === 'f' || c.k === 'r') return { k: c.k, f: clamp(c.f + h, 0, 0.999) }; if (c.k === 's') return { k: 's', z: (y) => (typeof c.z === 'function' ? c.z(y) : c.z) + h }; return { k: c.k, t: clamp(c.t + h, 0, 0.999) }; }
    return { at, face, D: o.D, m: o.m, Dr: o.Dr, mr: o.mr };
  }
  /** Where a front corner's columns start when the front face ends at fraction f: the matching t. */
  const turn = (f, m) => Math.pow(1 - Math.pow(f, m), 1 / m);

  // ---- the styles --------------------------------------------------------------------------------------------------
  /**
   * How each body differs. side, front: [[height, metres in], ...], the panel's shape seen from the front and the side.
   * nose, cowl: the guard's height at the front and at the windscreen. crown: how far the bonnet stands above the guards.
   * corner: [depth, squareness] of the front corners in plan. rows: the shell's levels, [height at the grille, at the
   * corner]. lamp, grille: [inner, outer, low row, high row] openings by column name and row number. cab: the
   * glasshouse: tuck (the sides' lean), wins (each window's back and front z; null follows the pillar), and so on.
   */
  const STYLES = {
    troopy: {
      side: [[0.4, 0.05], [0.52, 0.012], [0.62, 0], [0.88, 0], [0.9, 0.012], [1.05, 0.02]], front: [[0.5, 0], [1.1, 0.02]], nose: 1.05, cowl: 1.08, crown: 0.045, bonnetW: 0.56, corner: [0.2, 6], tail: [0.1, 7], round: 0.04, sill: 0.47,
      rows: [0.38, 0.47, 0.6, 0.735, 0.86, 0.985], crease: 0.89, gf: 0.55, lf: 0.55, lampEnd: 0, grille: [3, 5], lamps: 'round', bumper: 'steel', bar: true,
      cab: { tuck: [0.0, 0.075], D: 0.1, m: 6, Dr: 0.07, mr: 7, round: 0.05, low: 0.05, high: 0.13, wins: [[-2.27, -1.3], [-1.18, -0.2], [-0.08, null]], pillars: 'paint', r: 0.05, gutter: true, seal: 0.016, crown: 0.02 },
      doors: [[0.78, null], [-0.14, null]], seatZ: -0.02, hinges: true, rack: true, spare: true, flare: ['black', 0.055], step: 'black', rear: 'barn', back: [[0.55, 0], [2, 0.02]],
    },
    luxwagon: {
      side: [[0.4, 0.075], [0.5, 0.03], [0.62, 0.004], [0.875, 0], [0.895, 0.014], [0.98, 0.022], [1.05, 0.04]], front: [[0.5, 0.0], [0.75, 0], [1.1, 0.05]], nose: 1.03, cowl: 1.1, crown: 0.05, bonnetW: 0.6, corner: [0.5, 3], tail: [0.24, 4], round: 0.07, sill: 0.45,
      rows: [0.38, 0.45, 0.6, 0.7, [0.785, 0.82], [0.945, 0.97]], crease: 0.885, gf: 0.5, lf: 0.54, lampEnd: 0.3, grille: [3, 5], lamp: [4, 5], lamps: 'led', bumper: 'smooth', haunch: 0.018,
      cab: { tuck: [0.01, 0.15], D: 0.2, m: 3.4, Dr: 0.16, mr: 4, round: 0.09, low: 0.05, high: 0.1, wins: [[-2.02, -1.12], [-1.0, -0.16], [-0.06, null]], pillars: 'gloss', r: 0.045, seal: 0.01, crown: 0.035, rake: 0.2 },
      doors: [[0.84, null], [-0.11, null], [-1.06, 'arch']], seatZ: 0.0, rails: true, flare: ['paint', 0.03], step: 'alloy', clad: true, rear: 'gate', back: [[0.55, 0], [1.05, 0.03], [2, 0.05]], badge: 'chrome',
    },
    dual: {
      side: [[0.4, 0.07], [0.5, 0.03], [0.62, 0.006], [0.86, 0], [0.88, 0.016], [0.96, 0.024], [1.02, 0.04]], front: [[0.5, 0], [0.8, 0], [1.1, 0.045]], nose: 1.02, cowl: 1.08, crown: 0.055, bonnetW: 0.55, corner: [0.46, 3.2], tail: [0.12, 6], round: 0.055, sill: 0.44,
      rows: [0.38, 0.44, 0.58, 0.66, [0.765, 0.815], [0.925, 0.96]], crease: 0.87, gf: 0.5, lf: 0.54, lampEnd: 0.28, grille: [3, 5], lamp: [4, 5], lamps: 'led', bumper: 'smooth', haunch: 0.024,
      cab: { tuck: [0.01, 0.13], D: 0.17, m: 3.6, Dr: 0.1, mr: 5, round: 0.075, low: 0.05, high: 0.09, wins: [[-0.98, -0.16], [-0.06, null]], pillars: 'gloss', r: 0.04, seal: 0.01, crown: 0.03 },
      doors: [[1.0, null], [-0.11, null], [-1.04, 'arch']], seatZ: 0.12, tub: true, flare: ['black', 0.06], step: 'black', rear: 'tub', scoop: true, back: [[0.55, 0], [1.1, 0.015]], badge: 'dark',
    },
    single: {
      side: [[0.38, 0.055], [0.5, 0.018], [0.6, 0], [0.78, 0], [0.8, 0.012], [0.98, 0.03]], front: [[0.5, 0], [1.0, 0.035]], nose: 0.95, cowl: 1.0, crown: 0.03, bonnetW: 0.58, corner: [0.3, 4.5], tail: [0.05, 8], round: 0.05, sill: 0.42,
      rows: [0.36, 0.44, 0.56, 0.68, 0.72, 0.87], crease: 0.79, gf: 0.5, lf: 0.55, lampEnd: 0.62, grille: [4, 5], lamp: [4, 5], lamps: 'square', bumper: 'steel', bar: true,
      cab: { tuck: [0.0, 0.1], D: 0.12, m: 4.6, Dr: 0.06, mr: 6, round: 0.06, low: 0.05, high: 0.09, wins: [[0.17, null]], pillars: 'paint', r: 0.05, gutter: true, seal: 0.014, crown: 0.02 },
      doors: [[1.05, null], [0.1, null]], seatZ: 0.3, tray: true, flare: ['black', 0.035], rear: 'cab', back: [[0.4, 0], [2, 0]],
    },
  };
  const NAMES = { troopy: 'MULGA', luxwagon: 'MONARCH', dual: 'KESTREL', single: 'BANJO' }, PLATES = { troopy: 'MUL 604', luxwagon: 'MNR 816', dual: 'KST 219', single: 'BJO 498' };

  // ---- materials ---------------------------------------------------------------------------------------------------
  /** Reflections k times the scene's: the game keeps the sky's reflection low so the ground does not glow, which leaves
   *  glass and chrome black. Works with the vehicle's dust shading (vehicle.js dustMaterial keeps it). */
  function shine(m, k) {
    m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replace('return envMapColor.rgb * envMapIntensity;', 'return envMapColor.rgb * envMapIntensity * ' + k.toFixed(2) + ';')); };
    m.customProgramCacheKey = () => 'shine' + k.toFixed(2); m.userData.shine = k; return m;
  }
  const lineU = { value: 720 };   // the picture's height in pixels
  /** The shut lines' paint: a line is never drawn thinner than a pixel; as it gets further off it fades instead of
   *  breaking into dashes. */
  function lineMat(wide) {
    const m = new THREE.MeshBasicMaterial({ color: '#0b0c0d', side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    m.onBeforeCompile = (sh) => { sh.uniforms.uLineH = lineU;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uLineH;\nvarying float vLine;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec4 c0 = projectionMatrix * modelViewMatrix * vec4(position, 1.0), c1 = projectionMatrix * modelViewMatrix * vec4(position + normal * 0.01, 1.0);
          vec2 d = (c1.xy / max(0.01, c1.w) - c0.xy / max(0.01, c0.w)) * 0.5 * uLineH * vec2(projectionMatrix[1][1] / projectionMatrix[0][0], 1.0);   // pixels for a centimetre across the line
          float need = min(0.08, 1.3 * 0.01 / max(0.02, length(d))); transformed += normal * max(0.0, need - ${wide.toFixed(4)}) * 0.5; vLine = clamp(${wide.toFixed(4)} / need, 0.25, 1.0); }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLine;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vLine;'); };
    m.customProgramCacheKey = () => 'shut' + wide.toFixed(4); return m;
  }
  const art = {};   // each style's badge and plate picture, painted once
  function artOf(style, badge) {
    if (typeof document === 'undefined') return null; if (art[style]) return art[style];
    const c = document.createElement('canvas'); c.width = 512; c.height = 192; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.clearRect(0, 0, 512, 192); g.font = '900 72px "Arial Black", Arial, Helvetica, sans-serif'; const t = NAMES[style] || '', w = g.measureText(t).width; g.save(); g.translate(256, 48); g.scale(Math.min(1.3, 480 / w), 1); g.fillStyle = badge === 'dark' ? '#d7dadc' : '#eef1f3'; g.fillText(t, 0, 4); g.restore();
    g.fillStyle = '#f4f3ec'; g.fillRect(0, 96, 296, 96); g.strokeStyle = '#1d2c55'; g.lineWidth = 4; g.strokeRect(5, 101, 286, 86); g.fillStyle = '#1d2c55'; g.font = 'bold 58px Arial, Helvetica, sans-serif'; g.fillText(PLATES[style] || 'TRN 001', 148, 140); g.font = 'bold 14px Arial, Helvetica, sans-serif'; g.fillText("TOUR'N AUS", 148, 177);
    const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; return (art[style] = x);
  }
  const UV = { name: [0, 0.5, 1, 1], plate: [0, 0, 296 / 512, 0.5] };

  /**
   * The body of vehicle v (data.js) in a paint colour. S: its shape (vehicle.js shapeOf). opts.cheap: fewer shadows and
   * no cabin lining (a parked or yard car). Returns { group, mats (every material, the rig's own copies), paintMats,
   * anchors: { head, tail, beam, snork, eye }, lampGeo: { '-1', '1' }, tailGeo, driver } with anchors as [x (use +-x), y,
   * z] in the body frame; lampGeo and tailGeo are the lit parts, for the rig's own lamp materials; driver is a mesh the
   * game shows while someone is at the wheel.
   */
  function build(v, S, paint, opts = {}) {
    const style = v.body && STYLES[v.body.style] ? v.body.style : 'troopy', st = STYLES[style], K = Kit(), { both, surf, sweep, tube, box, lathe } = K;
    const L = v.dims.length, hw = v.dims.width / 2 - 0.01, wb = v.wheelbase, zN = L / 2, zT = st.tray ? S.cab[0] - 0.02 : -L / 2, belt = S.beltY, roof = S.roofY, cab0 = S.cab[0], cab1 = S.cab[1], C = st.cab;
    const axles = [wb / 2, -wb / 2], fine = !opts.cheap;

    // ---- the shell ----
    const hn = st.haunch || 0, swell = (z, y) => { let k = 0; for (const a of axles) k = Math.max(k, 1 - smooth(0.5, 0.95, Math.abs(z - a))); return -hn * (1 - k) * smooth(0.45, 0.62, y); };
    const nip = (z) => -0.03 * smooth(wb / 2 + 0.2, zN, z) - 0.012 * smooth(-wb / 2, zT, z);
    const H = outline({ hw: y => hw - pw(st.side, y), front: y => zN - pw(st.front, y), back: y => zT + pw(st.back, y), D: st.corner[0], m: st.corner[1], Dr: st.tail[0], mr: st.tail[1], wide: (z, y) => swell(z, y) + nip(z) });
    /** The guard line's height: the belt along the doors, up to the cowl, then down to the nose. */
    const top = (z) => { const a = smooth(cab1 - 0.45, cab1, z), b = clamp((z - cab1) / (zN - cab1), 0, 1); return lerp(belt, z > cab1 ? lerp(st.cowl, st.nose, b * b * 0.35 + b * 0.65) : st.cowl, z > cab1 ? 1 : a); };
    const low = (z) => { let y = st.sill; for (const a of axles) { const d = z - a; if (Math.abs(d) < ARCH) y = Math.max(y, R0 + Math.sqrt(ARCH * ARCH - d * d)); } return y; };
    const mF = st.corner[1], fs = 0.86, cols = [], id = {}, put = (n, c) => { id[n] = cols.length; cols.push(c); };
    put('mid', { k: 'f', f: 0 }); cols.push({ k: 'f', f: st.gf * 0.5 }); put('g', { k: 'f', f: st.gf }); if (st.lf > st.gf) put('l', { k: 'f', f: st.lf }); else id.l = id.g;
    for (const f of [0.68, 0.78]) cols.push({ k: 'f', f }); put('turn', { k: 'f', f: fs });
    const t0 = turn(fs, mF), ts = [0.78, 0.6, 0.45, 0.28, 0.14].map(k => k * t0 / 0.8); let endAt = -1;
    for (const t of ts) { if (endAt < 0 && t <= (st.lampEnd || 0) + 0.04) endAt = cols.length; cols.push({ k: 'c', t }); } put('side', { k: 'c', t: 0 }); if (endAt < 0) endAt = id.side; id.end = st.lampEnd ? endAt : id.side;
    const zc = zN - st.corner[0] - 0.09, zb = zT + st.tail[0] + 0.06, zs = new Set();
    for (const a of axles) { const s0 = Math.asin(clamp((st.sill - R0) / ARCH, 0, 0.9)); for (let i = 0; i <= 14; i++) zs.add(+(a + ARCH * Math.cos(lerp(s0, Math.PI - s0, i / 14))).toFixed(4)); for (const d of [-0.6, 0.6]) zs.add(+(a + d).toFixed(4)); }
    for (let z = zb; z < zc; z += 0.17) if (axles.every(a => Math.abs(z - a) > ARCH + 0.05)) zs.add(+z.toFixed(4));
    if (st.tub) { zs.add(cab0 - 0.03); zs.add(cab0 + 0.02); }
    for (const z of [...zs].filter(z => z > zb - 1e-6 && z < zc).sort((a, b) => b - a)) cols.push({ k: 's', z });
    put('back', { k: 'd', t: 0 }); { const f = 0.86, t = turn(f, st.tail[1]); for (const k of [0.45, 0.8]) cols.push({ k: 'd', t: t * k }); put('rear', { k: 'r', f }); for (const g of [0.6, 0.3, 0]) cols.push({ k: 'r', f: g }); }
    const shift = cols.map((c, i) => (i <= id.l ? 0 : i >= id.end ? 1 : (i - id.l) / (id.end - id.l)));   // how far along the lamp's sweep
    const ys = st.rows.concat([st.crease]).map(r => (Array.isArray(r) ? r : [r, r])), rowIx = st.rows.map((_, i) => i), rows = ys.map((r, i) => ({ r, i })).sort((a, b) => a.r[1] - b.r[1]);
    for (const h of st.side.map(k => k[0]).filter(h => h > 0.45 && h < 0.99).concat([0.8])) {   // a row at every bend of the side's shape, so the panel follows it exactly along the doors
      const lo = rows.filter(q => q.r[1] <= h).pop(), hi = rows.find(q => q.r[1] > h); if (rows.some(q => Math.abs(q.r[1] - h) < 0.004) || (h === 0.8 && rows.some(q => Math.abs(q.r[1] - h) < 0.05))) continue;
      const t = lo && hi ? (h - lo.r[1]) / (hi.r[1] - lo.r[1]) : 0; rows.push({ r: [lo && hi ? lerp(lo.r[0], hi.r[0], t) : h, h], i: -1 }); rows.sort((a, b) => a.r[1] - b.r[1]); }
    const rowOf = (i) => rows.findIndex(q => q.i === rowIx[i]), rT = st.round, arcs = [0, 30, 60, 90].map(a => a * Math.PI / 180);
    const zOf = cols.map(c => H.at(c, 0.75)[2]), edge = cols.map((c, i) => { let y = top(zOf[i]); for (let k = 0; k < 4; k++) y = top(H.at(c, y - rT, rT)[2]); return y; });   // the guard line where the bonnet meets it
    const yAt = (i, j) => clamp(lerp(rows[j].r[0], rows[j].r[1], shift[i]), low(zOf[i]), edge[i] - rT);
    const shell = [];
    for (let j = 0; j < rows.length; j++) shell.push(cols.map((c, i) => H.at(c, yAt(i, j))));
    for (const a of arcs) shell.push(cols.map((c, i) => { const y0 = edge[i] - rT, p = H.at(c, y0, rT * (1 - Math.cos(a))); p[1] = y0 + rT * Math.sin(a); return p; }));
    const holes = [];   // [first column, last, first row, last]
    { const r = st.grille.map(rowOf); holes.push([0, st.lamps === 'round' ? id.turn : id.g, r[0], r[1]]); }
    if (st.lamp) { const r = st.lamp.map(rowOf); holes.push([id.l, id.end, r[0], r[1]]); }
    const cr = rows.findIndex(q => q.r[0] === st.crease);
    both(() => surf(shell, { from: (m) => [0, 0.72, clamp(m[2], zT + 0.4, zN - 0.7)], centre: true, crease: [cr], mat: (i, j) => (holes.some(h => i >= h[0] && i < h[1] && j >= h[2] && j < h[3]) ? null : 'paint') }));
    /** Part of the shell's surface again, e metres in: a lamp's glass, the back of a recess. */
    const patch = (h, e, name, from) => { const g = []; for (let j = h[2]; j <= h[3]; j++) { const r = []; for (let i = h[0]; i <= h[1]; i++) r.push(H.at(cols[i], yAt(i, j), e)); g.push(r); } surf(g, { from: from || ((m) => [0, m[1], zN - 1]), centre: h[0] === 0, mat: () => name }); };
    /** The walls of a recess, from the surface to e deep. */
    const walls = (h, e, name) => { const ring = []; for (let i = h[0]; i <= h[1]; i++) ring.push([i, h[2]]); for (let j = h[2] + 1; j <= h[3]; j++) ring.push([h[1], j]); for (let i = h[1] - 1; i >= h[0]; i--) ring.push([i, h[3]]); if (h[0] > 0) for (let j = h[3] - 1; j >= h[2]; j--) ring.push([h[0], j]);
      const A = ring.map(([i, j]) => H.at(cols[i], yAt(i, j))), B = ring.map(([i, j]) => H.at(cols[i], yAt(i, j), e)), n = A.length, c = [0, 1, 2].map(k => A.reduce((s, p) => s + p[k], 0) / n); if (h[0] === 0) c[0] = 0;
      for (let k = 0; k < n - 1; k++) { const m = [0, 1, 2].map(q => (A[k][q] + A[k + 1][q]) / 2); surf([[A[k], A[k + 1]], [B[k], B[k + 1]]], { from: along(m, sub(m, c), 1), mat: () => name }); } };

    // ---- the bonnet and the cowl ----
    const last = cols.findIndex((c, i) => zOf[i] < cab1 - 0.22), bw = st.bonnetW, xe = (i) => shell[shell.length - 1][i][0], hood = (x, z, w) => {
      const f = smooth(zN - 0.03, zN - 0.4, z), k = (1 - smooth(bw - 0.05, bw + 0.03, Math.abs(x))) * clamp((w - Math.abs(x)) / 0.07, 0, 1);
      return top(z) + 0.012 * (1 - (x / Math.max(0.05, w)) ** 2) * Math.min(1, w / 0.5) + st.crown * f * k * (0.82 + 0.18 * Math.cos(x / bw * 1.4)) - (st.haunch ? 0.012 * f * k * (1 - smooth(0.16, 0.3, Math.abs(x))) : 0);
    };
    { const xs = [0, 0.16, 0.3, bw - 0.05, bw - 0.01, bw + 0.03, 9], g = []; for (let i = 0; i < last; i++) { const w = xe(i), z = shell[shell.length - 1][i][2]; g.push(xs.map(x => { const q = Math.min(x, w); return [q, hood(q, z, w), z]; })); }
      both(() => surf(g, { from: (m) => [m[0], 0, m[2]], centre: true, mat: (i, j) => (g[j][0][2] < cab1 - 0.02 ? 'black' : 'paint') })); }
    const onHood = (x, z, up = 0.003) => [x, hood(x, z, 0.8) + up, z];
    const line = (pts, wide, name = 'seam') => {   // a thin strip along points { p, n } on a surface
      const path = pts.map((q, k) => { const t = unit(sub(pts[Math.min(pts.length - 1, k + 1)].p, pts[Math.max(0, k - 1)].p)); return { p: along(q.p, q.n, 0.0035), a: unit(cross(t, q.n)) }; });
      if (name === 'seam') K.strip(name, path, wide); else surf([-1, 1].map(s => path.map(q => along(q.p, q.a, s * wide / 2))), { from: (m) => along(m, pts[0].n, -1), mat: () => name });
    };
    both(() => { const pts = [], zEnd = H.at({ k: 'f', f: bw / hw }, st.nose)[2] - rT - 0.07; for (let i = last - 1; i > 0; i--) { const z = shell[shell.length - 1][i][2]; if (z > cab1 + 0.01 && z < zEnd) pts.push({ p: onHood(bw + 0.03, z, 0.0025), n: [0, 1, 0] }); } const nz = (x) => H.at({ k: 'f', f: x / hw }, st.nose)[2] - rT - 0.045; for (const x of [bw + 0.03, bw * 0.8, bw * 0.6, bw * 0.4, bw * 0.2, 0]) pts.push({ p: onHood(x, nz(x), 0.0025), n: [0, 1, 0] }); line(pts, 0.009); });
    if (st.scoop) { box('paint', 0.42, 0.05, 0.3, onHood(0, cab1 + 0.62, 0.012), 0.022, 0.05); box('black', 0.35, 0.03, 0.04, onHood(0, cab1 + 0.765, 0.018), 0); }
    for (const x of [-0.25, 0.25]) box('black', 0.03, 0.012, 0.06, onHood(x, cab1 + 0.17, 0.004), 0);   // washer jets

    // ---- the glasshouse ----
    const cz0 = st.tray || st.tub ? cab0 : zT + pw(st.back, belt) + 0.02, rake = C.rake || 0.05, yb = belt - 0.012, hwB = hw - pw(st.side, belt) - rT * 0.8 - C.tuck[0] - hn, yR = (y) => clamp((y - belt) / (roof - belt), 0, 1), xr = S.roofZ[1];
    const zfront = (y) => lerp(cab1, xr, yR(y)) + 0.03 * Math.sin(yR(y) * Math.PI);
    const G = outline({ hw: y => hwB - (C.tuck[1] - C.tuck[0]) * yR(y), front: zfront, back: y => cz0 + rake * Math.pow(yR(y), C.rake ? 1.6 : 1), D: C.D, m: C.m, Dr: C.Dr, mr: C.mr });
    const gc = [], gi = {}, gput = (n, c) => { gi[n] = gc.length; gc.push(c); }, fe = 0.9, gt = turn(fe, C.m), wlo = belt + C.low, whi = roof - C.high;
    gput('mid', { k: 'f', f: 0 }); for (const f of [0.3, 0.55, 0.75]) gc.push({ k: 'f', f }); gput('screen', { k: 'f', f: fe }); for (const k of [0.7, 0.4]) gc.push({ k: 'c', t: gt * k }); gput('pillar', { k: 'c', t: 0 });
    const aEdge = (y) => zfront(y) - C.D - (st.haunch ? 0.012 : 0.03), wins = [];
    for (let w = C.wins.length - 1; w >= 0; w--) { const [a, b] = C.wins[w], zf = b === null ? aEdge : () => b, from = gc.length; for (let k = 0; k <= 3; k++) gc.push({ k: 's', z: (y) => lerp(zf(y), a, k / 3) }); wins.push([from, gc.length - 1]); }
    gput('back', { k: 'd', t: 0 }); { const f = 0.8, t = turn(f, C.mr); for (const k of [0.5, 0.85]) gc.push({ k: 'd', t: t * k }); gput('rear', { k: 'r', f }); for (const g of [0.55, 0.28, 0]) gc.push({ k: 'r', f: g }); }
    const gys = [yb, wlo, lerp(wlo, whi, 0.33), lerp(wlo, whi, 0.67), whi, roof - C.round], sag = (z) => 0.03 * Math.pow(Math.abs((z - (cz0 + xr) / 2) / Math.max(0.4, (xr - cz0) / 2)), 3), gz = gc.map(c => G.at(c, roof - C.round)[2]);
    const house = (e) => { const g = gys.map((y, j) => gc.map((c, i) => G.at(c, j === gys.length - 1 ? y - sag(gz[i]) : y, e))); for (const a of [30, 60, 90].map(a => a * Math.PI / 180)) g.push(gc.map((c, i) => { const y0 = roof - C.round - sag(gz[i]), p = G.at(c, y0, e + (C.round - e) * (1 - Math.cos(a))); p[1] = y0 + (C.round - e) * Math.sin(a); return p; })); return g; };
    const hs = house(0), wr0 = 1, wr1 = 4, rearGlass = st.rear !== 'none';
    const isGlass = (i, j) => { if (j >= wr1) return false; if (i < gi.screen) return true; if (j < wr0) return false; if (rearGlass && i >= gi.rear) return true; return wins.some(w => i >= w[0] && i < w[1]); };
    const between = (i, j) => C.pillars === 'gloss' && j >= wr0 && j < wr1 && i >= wins[0][1] && i < wins[wins.length - 1][0];
    const inner = (m) => [0, m[1] - 0.05, clamp(m[2], cz0 + 0.4, Math.max(cz0 + 0.41, xr - 0.4))];
    both(() => surf(hs, { from: inner, centre: true, mat: (i, j) => (isGlass(i, j) ? null : between(i, j) ? 'gloss' : 'paint') }));
    const crownY = (x, w, y) => y + C.crown * (1 - (x / Math.max(0.05, w)) ** 2) * Math.min(1, w / 0.4);   // the roof's crown over its edge at height y
    const roofGrid = (g, dy) => { const r = g[g.length - 1], out = []; for (let i = 0; i < r.length; i++) out.push([0, 0.3, 0.6, 0.85, 1].map(k => [r[i][0] * k, crownY(r[i][0] * k, r[i][0], r[i][1]) - dy, r[i][2]])); return out; };
    both(() => surf(roofGrid(hs, 0), { from: (m) => [m[0], 0, m[2]], centre: true, mat: () => 'paint' }));
    // glass a little inside the metal, and the cabin's lining behind the pillars and the roof
    both(() => { surf(house(0.012), { from: inner, centre: true, mat: (i, j) => (isGlass(i, j) ? 'glass' : null) }); });
    K.paint('#8d8a82'); if (fine) both(() => { const lin = house(0.03), away = (m) => along(m, sub(m, inner(m)), 1); surf(lin, { from: away, centre: true, mat: (i, j) => (isGlass(i, j) ? null : 'col') }); surf(roofGrid(lin, 0.03), { from: (m) => [m[0], 9, m[2]], centre: true, mat: () => 'col' }); });
    else both(() => surf(roofGrid(hs, 0.04), { from: (m) => [m[0], 9, m[2]], centre: true, mat: () => 'col' }));
    /** A window's rubber: rounded corners filled in, a seal round the edge, and its lip going in to the glass. */
    const seal = (cA, cB, y0, y1, half, fill, wide) => {
      const q = (a, b, e = 0) => { const y = lerp(y0, y1, b), z = (c) => (typeof c.z === 'function' ? c.z(y) : c.z), c = cA.k === 's' ? { k: 's', z: lerp(z(cA), z(cB), a) } : { k: cA.k, f: lerp(cA.f, cB.f, a) }; return G.at(c, y, e); };
      const pw0 = Math.hypot(...sub(q(half ? 0 : 0.05, 0.5), q(1, 0.5))) / (half ? 1 : 0.95), ph = Math.hypot(...sub(q(0.5, 0), q(0.5, 1))), ra = Math.min(0.45, C.r / pw0), rb = Math.min(0.45, C.r / ph), ring = [], corner = (ca, cb, sa, sb, a0) => { const arc = []; for (let i = 0; i <= 4; i++) { const t = a0 + i / 4 * Math.PI / 2; arc.push([ca + Math.cos(t) * ra, cb + Math.sin(t) * rb]); } if (fill) for (let i = 0; i < 4; i++) { const P = q(sa, sb), A = q(...arc[i]), B = q(...arc[i + 1]); surf([[P, P], [A, B]], { from: inner, mat: () => fill }); } ring.push(...arc); };
      if (!half) { corner(ra, rb, 0, 0, Math.PI); corner(1 - ra, rb, 1, 0, Math.PI * 1.5); } else { for (let k = 0; k < 5; k++) ring.push([k / 5 * (1 - ra), 0]); corner(1 - ra, rb, 1, 0, Math.PI * 1.5); }
      ring.push([1, 0.5]); corner(1 - ra, 1 - rb, 1, 1, 0); if (!half) { ring.push([0.5, 1]); corner(ra, 1 - rb, 0, 1, Math.PI / 2); ring.push([0, 0.5]); ring.push(ring[0]); } else for (let k = 4; k >= 0; k--) ring.push([k / 5 * (1 - ra), 1]);
      const o = ring.map(([a, b]) => q(half && a === 0 ? 0 : 0.5 + (a - 0.5) * (1 + 2 * wide / pw0), 0.5 + (b - 0.5) * (1 + 2 * wide / ph), -0.004)), m = ring.map(([a, b]) => q(a, b, -0.005)), n = ring.map(([a, b]) => q(half && a === 0 ? 0 : 0.5 + (a - 0.5) * (1 - 0.02), 0.5 + (b - 0.5) * 0.98, 0.014));
      surf([o, m, n], { from: inner, mat: () => 'black' });
    };
    if (fine) both(() => {
      for (const w of wins) seal(gc[w[0]], gc[w[1]], wlo, whi, false, C.pillars === 'gloss' ? 'gloss' : 'paint', C.seal);
      seal(gc[gi.mid], gc[gi.screen], st.cowl + 0.02, whi, true, null, C.seal); if (rearGlass) seal({ k: 'r', f: 0 }, gc[gi.rear], wlo, whi, true, 'paint', C.seal);
    });
    // the belt's weather strip, the gutter, the wipers
    { const strip = (y, from, to, name, prof) => sweep(name, gc.slice(from, to + 1).map(c => { const f = G.face(c, y); return { p: f.p, a: f.n, b: [0, 1, 0] }; }), prof);
      both(() => { strip(wlo - 0.02, gi.pillar, st.tray || st.tub ? gi.back : gi.back, st.badge === 'chrome' ? 'chrome' : 'black', [[-0.01, -0.012], [0.008, -0.01], [0.008, 0.01], [-0.01, 0.012]]); if (C.gutter) strip(roof - C.round - 0.012, gi.screen, gi.back, 'paint', [[-0.005, -0.008], [0.018, -0.008], [0.022, 0.008], [0.016, 0.008], [0.012, 0], [-0.005, 0]]); });
      for (const [f, g] of [[0.02, 0.7], [-0.72, -0.04]]) { const P = (u, y) => { const p = G.at({ k: 'f', f: Math.abs(u) }, y, -0.02); p[0] *= Math.sign(u) || 1; return p; }; tube('black', [0, 0.33, 0.67, 1].map(t => P(lerp(f, g, t), st.cowl + 0.055 + 0.05 * t)), 0.006, { seg: 5 }); const p = P(f, st.cowl + 0.05); tube('black', [[p[0], st.cowl + 0.01, p[2] + 0.03], P(lerp(f, g, 0.5), st.cowl + 0.085)], 0.007, { seg: 5 }); } }

    // ---- inside: floor, door cards, dash, wheel, seats, and someone to drive ----
    const inZ = st.tray || st.tub ? cab0 + 0.06 : cz0 + 0.12, sz = st.seatZ, sy = belt - 0.17, wx = hwB - 0.12;
    K.paint('#2c2b29'); box('col', wx * 2, 0.05, cab1 - inZ + 0.2, [0, st.sill + 0.1, (cab1 + inZ) / 2]);
    K.paint('#3a3835'); both(() => surf(Array.from({ length: 5 }, (_, j) => Array.from({ length: 13 }, (_, i) => [wx + 0.012, lerp(st.sill, belt - 0.03, j / 4), lerp(inZ, cab1, i / 12)])), { from: (m) => [m[0] + 1, m[1], m[2]], mat: () => 'col' }));   // door cards, in enough pieces to bend with the door if (st.tray || st.tub) box('col', wx * 2, belt - st.sill, 0.04, [0, (belt + st.sill) / 2, inZ]);
    { const dz = cab1 - 0.2, a = [1, 0, 0]; K.paint('#26282a'); sweep('col', [-wx, wx].map(x => ({ p: [x, 0, 0], a: [0, 0, 1], b: [0, 1, 0] })), [[dz + 0.24, belt + 0.03], [dz - 0.12, belt + 0.075], [dz - 0.22, belt + 0.03], [dz - 0.2, belt - 0.12], [dz - 0.1, belt - 0.3], [dz + 0.24, belt - 0.3]]); void a;
      box('col', 0.36, 0.09, 0.14, [-0.37, belt + 0.09, dz - 0.15], 0.03); K.paint('#101214'); box('col', 0.26, 0.15, 0.02, [0, belt - 0.05, dz - 0.225], 0); K.paint('#3f6f8f'); box('col', 0.2, 0.09, 0.012, [0, belt - 0.03, dz - 0.232], 0);
      K.paint('#17181a'); const wc = [-0.37, belt + 0.06, dz - 0.36], n = unit([0, 0.45, -1]), u = unit(cross([1, 0, 0], n)), rim = []; for (let i = 0; i < 18; i++) { const t = i / 18 * 2 * Math.PI; rim.push([wc[0] + 0.185 * Math.cos(t), wc[1] + 0.185 * Math.sin(t) * u[1], wc[2] + 0.185 * Math.sin(t) * u[2]]); }
      tube('col', rim, 0.016, { loop: true, seg: 6 }); box('col', 0.34, 0.035, 0.02, wc, 0, 0.42); lathe('col', [[0.055, -0.02], [0.05, 0.025], [0, 0.03]], 10, wc, n); tube('col', [wc, [-0.37, belt - 0.1, dz - 0.1]], 0.03, { seg: 6 }); }
    const seat = (x, z, w, head) => { K.paint(st.haunch ? '#2b2a2c' : '#55514a'); box('col', w, 0.16, 0.5, [x, sy, z + 0.12], 0.05, -0.08); box('col', w, 0.56, 0.15, [x, sy + 0.33, z - 0.18], 0.055, -0.2); if (head) for (const h of w > 0.7 ? [-w * 0.32, w * 0.32] : [0]) box('col', 0.26, 0.17, 0.1, [x + h, sy + 0.7, z - 0.27], 0.04, -0.12); };
    if (st.tray) seat(0.0, sz, 1.28, true); else { seat(-0.37, sz, 0.52, true); seat(0.37, sz, 0.52, true); if (!opts.cheap || st.haunch) seat(0, sz - 0.86, 1.26, true); if (style === 'luxwagon' && fine) seat(0, sz - 1.62, 1.1, true); }
    if (fine) { const x = -0.37, z = sz, M = 'man'; K.paint('#3e6b8c'); box(M, 0.4, 0.5, 0.22, [x, sy + 0.34, z - 0.02], 0.09, -0.16); for (const s of [-1, 1]) { K.paint('#3e6b8c'); tube(M, [[x + s * 0.2, sy + 0.5, z - 0.04], [x + s * 0.25, sy + 0.3, z + 0.1]], 0.055, { seg: 7 }); K.paint('#b98563'); tube(M, [[x + s * 0.25, sy + 0.31, z + 0.09], [x + s * 0.17, belt + 0.08, cab1 - 0.58]], 0.038, { seg: 7 }); box(M, 0.07, 0.07, 0.08, [x + s * 0.165, belt + 0.085, cab1 - 0.57], 0.025); K.paint('#4a4436'); tube(M, [[x + s * 0.1, sy + 0.1, z + 0.05], [x + s * 0.13, sy + 0.16, z + 0.45], [x + s * 0.12, sy - 0.2, z + 0.62]], 0.075, { bend: 0.1, seg: 7 }); }
      const hy = sy + 0.73, hz = z - 0.03; K.paint('#b98563'); tube(M, [[x, sy + 0.56, hz - 0.02], [x, hy - 0.05, hz]], 0.05, { seg: 8 }); lathe(M, [[0, -0.115], [0.055, -0.1], [0.082, -0.05], [0.09, 0.02], [0.08, 0.08], [0, 0.12]], 12, [x, hy, hz], [0, 1, 0]); box(M, 0.03, 0.04, 0.03, [x, hy - 0.015, hz + 0.09], 0.01); K.paint('#15171a'); box(M, 0.15, 0.036, 0.05, [x, hy + 0.018, hz + 0.066], 0.012);
      K.paint('#8a6a45'); lathe(M, [[0.165, 0.05], [0.17, 0.057], [0.095, 0.06], [0.088, 0.14], [0.05, 0.155], [0, 0.145]], 16, [x, hy, hz], [0, 1, -0.05]); lathe(M, [[0, 0.045], [0.165, 0.05]], 16, [x, hy, hz], [0, 1, -0.05]); }

    // ---- doors, handles, hinges, mirrors, filler ----
    const onSide = (z, y) => { const f = H.face({ k: 's', z }, y); return { p: f.p, n: f.n }; }, botY = st.sill + 0.05, topY = belt - rT, doorYs = [...new Set(rows.map(q => q.r[1]).concat(Array.from({ length: 10 }, (_, k) => lerp(botY, topY, k / 9))))].filter(y => y >= botY - 1e-6 && y <= topY + 1e-6).sort((a, b) => b - a);
    both(() => {
      for (const [z, kind] of st.doors) {
        const pts = []; if (kind === 'arch') { const a = -wb / 2, r = ARCH + 0.075; for (const y of doorYs) { const dy = y - R0, zz = Math.abs(dy) < r ? a + Math.sqrt(r * r - dy * dy) : a; pts.push(onSide(Math.max(z, zz), y)); } }
        else { const a = wb / 2 - ARCH - 0.05; for (const y of doorYs) pts.push(onSide(Math.min(z, a), y)); }
        line(pts, 0.009);
      }
      const zd0 = st.doors[st.doors.length - 1][0], zd1 = Math.min(st.doors[0][0], wb / 2 - ARCH - 0.05), arch = st.doors[st.doors.length - 1][1] === 'arch', zs0 = arch ? -wb / 2 + Math.sqrt(Math.max(0, (ARCH + 0.075) ** 2 - (botY - R0) ** 2)) : zd0;
      line(Array.from({ length: 9 }, (_, k) => onSide(lerp(zs0, zd1, k / 8), botY)), 0.009);
      for (let d = 1; d < st.doors.length; d++) { const z = st.doors[d][0] + (st.doors[d][1] === 'arch' ? 0.14 : 0.12), f = onSide(z, st.crease + 0.045); box(st.badge === 'chrome' ? 'chrome' : st.haunch ? 'paint' : 'black', 0.03, 0.028, 0.17, along(f.p, f.n, 0.024), 0.011); box('black', 0.012, 0.045, 0.12, along(f.p, f.n, 0.002), 0); }
      if (st.hinges) for (const y of [0.66, 0.94]) for (const z of [st.doors[0][0] + 0.02]) { const f = onSide(Math.min(z, wb / 2 - ARCH - 0.03), y); box('paint', 0.02, 0.05, 0.09, along(f.p, f.n, 0.008), 0.006); }
      const mp = G.at({ k: 's', z: aEdge(belt + 0.12) - 0.07 }, belt + 0.12), mk = st.haunch ? 'paint' : 'black'; tube('black', [mp, [mp[0] + 0.1, mp[1] + 0.01, mp[2] + 0.02]], 0.02, { seg: 6 }); box(mk, 0.17, st.haunch ? 0.15 : 0.21, 0.09, [mp[0] + 0.18, mp[1] + 0.06, mp[2] + 0.03], 0.035, 0, 0.12); box('gloss', 0.13, st.haunch ? 0.11 : 0.17, 0.006, [mp[0] + 0.175, mp[1] + 0.06, mp[2] - 0.017], 0, 0, 0.12); if (st.haunch) { K.paint('#e0861a'); box('col', 0.09, 0.012, 0.02, [mp[0] + 0.2, mp[1] + 0.03, mp[2] + 0.07], 0); }
    });
    if (!st.tray) { const f = onSide(-wb / 2 - 0.62, st.crease + 0.03); if (-wb / 2 - 0.62 > zb) line(Array.from({ length: 13 }, (_, k) => { const t = k / 12 * 2 * Math.PI; return onSide(-wb / 2 - 0.62 + 0.075 * Math.cos(t), f.p[1] + 0.075 * Math.sin(t)); }), 0.007); }
    { const a = G.at({ k: 's', z: aEdge(belt + 0.02) + 0.25 }, belt), p = [hw - 0.12, top(cab1 + 0.12) + 0.01, cab1 + 0.12]; void a; tube('black', [p, [p[0] + 0.02, p[1] + 0.85, p[2] - 0.22]], 0.004, { seg: 4 }); }

    // ---- wheel arches: liners and flares; the underside ----
    for (const a of axles) { if (st.tray && a < 0) continue;
      both(() => {
        const s0 = Math.asin(clamp((st.sill - R0) / ARCH, 0, 0.9)), N = 14, th = Array.from({ length: N + 1 }, (_, i) => lerp(s0, Math.PI - s0, i / N)), P = (t, r) => [a + r * Math.cos(t), R0 + r * Math.sin(t)];
        surf([0, 0.42].map(d => th.map(t => { const [z, y] = P(t, ARCH - 0.004); return [H.at({ k: 's', z }, y)[0] - 0.004 - d, y, z]; })), { from: (m) => [m[0], R0 + (m[1] - R0) * 3, a + (m[2] - a) * 3], mat: () => 'black' });
        surf([th.map(t => { const [z, y] = P(t, ARCH); return [hw - 0.45, y, z]; }), th.map(t => [hw - 0.45, st.sill - 0.02, a + ARCH * Math.cos(t)])], { from: (m) => [0, m[1], m[2]], mat: () => 'black' });
        const [fb, fw] = st.flare, out = fb === 'paint' ? 0.012 : 0.035; sweep(fb, th.map(t => { const [z, y] = P(t, ARCH); return { p: H.at({ k: 's', z }, y), a: [1, 0, 0], b: [0, Math.sin(t), Math.cos(t)] }; }), [[-0.03, -0.012], [out, -0.012], [out + 0.006, 0.004], [out * 0.8, fw * 0.55], [0.004, fw], [-0.03, fw]]);
      }); }
    box('black', hw * 1.5, 0.1, wb - ARCH * 2 - 0.02, [0, st.sill + 0.03, 0]); for (const x of [-0.42, 0.42]) box('black', 0.1, 0.12, L - 0.5, [x, st.sill + 0.06, st.tray ? 0.05 : 0]); box('black', hw * 1.4, 0.14, zN - wb / 2 - ARCH - 0.12, [0, st.sill + 0.1, (zN - 0.12 + wb / 2 + ARCH) / 2]); if (!st.tray) box('black', hw * 1.4, 0.14, wb * -0.5 - ARCH - zT - 0.06, [0, st.sill + 0.12, (zT + 0.06 - wb / 2 - ARCH) / 2]);

    // ---- the face: grille, lamps, badge ----
    const gh = holes[0], gy0 = yAt(0, gh[2]), gy1 = yAt(0, gh[3]), gw = st.gf * (hw - pw(st.side, 0.8)), at = (f, y, e = 0) => { const p = H.at({ k: 'f', f: Math.abs(f) }, y, e); if (f < 0) p[0] = -p[0]; return p; };
    const bar = (name, y, f0, f1, prof, e = 0) => sweep(name, Array.from({ length: 9 }, (_, k) => ({ p: at(lerp(f0, f1, k / 8), y, e), a: [0, 0, 1], b: [0, 1, 0] })), prof);
    both(() => { patch(gh, 0.07, 'black'); walls(gh, 0.07, 'black'); });
    const gfx = st.lamps === 'round' ? 0.5 : st.gf;
    if (st.lamps === 'round') { for (let i = 0; i < 6; i++) bar('alloy', gy0 + 0.02 + i * (gy1 - gy0 - 0.04) / 5, -gfx, gfx, [[-0.03, -0.006], [0, -0.006], [0, 0.006], [-0.03, 0.006]], 0.02); for (const f of [-gfx, gfx]) box('alloy', 0.014, gy1 - gy0, 0.035, along(at(f, (gy0 + gy1) / 2), [0, 0, 1], -0.03), 0); }
    else if (style === 'luxwagon') { for (let i = 0; i < 3; i++) bar('chrome', gy0 + 0.055 + i * (gy1 - gy0 - 0.11) / 2, -gfx, gfx, [[-0.03, -0.017], [0.006, -0.013], [0.01, 0], [0.006, 0.013], [-0.03, 0.017]], 0.008); for (let i = 0; i < 9; i++) bar('satin', gy0 + 0.014 + i * (gy1 - gy0 - 0.028) / 8, -gfx, gfx, [[-0.02, -0.003], [0, -0.003], [0, 0.003], [-0.02, 0.003]], 0.035); }
    else if (style === 'dual') { for (let i = 0; i < 2; i++) bar('satin', gy0 + 0.07 + i * 0.115, -gfx, gfx, [[-0.04, -0.03], [0, -0.026], [0.008, 0.012], [-0.04, 0.02]], 0.012); for (let i = -7; i <= 7; i++) box('black', 0.012, gy1 - gy0, 0.02, along(at(i / 8 * gfx, (gy0 + gy1) / 2), [0, 0, 1], -0.05), 0); }
    else for (let i = 0; i < 5; i++) bar('satin', gy0 + 0.018 + i * (gy1 - gy0 - 0.036) / 4, -gfx, gfx, [[-0.03, -0.007], [0, -0.007], [0, 0.007], [-0.03, 0.007]], 0.012);
    if (st.haunch) { const n = st.badge === 'chrome' ? 'chrome' : 'satin', pr = [[-0.02, -0.011], [0.008, -0.009], [0.008, 0.009], [-0.02, 0.011]]; bar(n, gy0, -gfx, gfx, pr); bar(n, gy1, -gfx, gfx, pr); both(() => sweep(n, [gy0, lerp(gy0, gy1, 0.5), gy1].map(y => ({ p: at(gfx, y), a: [0, 0, 1], b: [1, 0, 0] })), pr)); }
    { const y = lerp(gy0, gy1, 0.5), w = st.lamps === 'round' ? 0.2 : 0.17, h = w * 0.19 * 1.5, z = at(0, y)[2] + 0.014; box('black', w * 2 + 0.03, h * 1.6, 0.02, [0, y, z - 0.012], 0.006); K.decal('art', [[-w, y - h / 2, z], [w, y - h / 2, z], [w, y + h / 2, z], [-w, y + h / 2, z]], [0, 0, 1], UV.name); }
    let head, lamps = [];   // lamps: each lit disc's middle
    if (st.lamps === 'round') {
      const y = (gy0 + gy1) / 2, x = 0.665 * (hw - 0.01), f = x / (hw - pw(st.side, y)); head = at(f, y, -0.012); lamps.push([head, 0.092]);
      both(() => { const p = at(f, y, 0.0); lathe('chrome', [[0.118, -0.03], [0.121, 0.004], [0.11, 0.013], [0.1, 0.006], [0.098, -0.01]], 24, p, [0, 0, 1]); lathe('bowl', [[0.098, -0.01], [0.07, -0.05], [0.03, -0.068], [0, -0.07]], 20, p, [0, 0, 1]); lathe('lens', [[0.1, 0.003], [0.075, 0.015], [0.04, 0.022], [0, 0.024]], 20, p, [0, 0, 1]); K.paint('#fbf6e4'); lathe('col', [[0.016, -0.06], [0.016, -0.025], [0, -0.018]], 8, p, [0, 0, 1]); });
      both(() => { const c = H.at(cols[id.turn + 2], 0.95), a = id.turn + 1, b = id.side; K.paint('#d9861c'); surf([0.885, 0.955].map(yy => cols.slice(a, b + 1).map(q => H.at(q, yy, -0.012))), { from: (m) => [0, m[1], zN - 0.8], mat: () => 'col' }); void c; });
    } else {
      const lh = holes[1], i0 = lh[0], i1 = lh[1];
      both(() => { patch(lh, 0.075, st.lamps === 'led' ? 'gloss' : 'bowl'); walls(lh, 0.075, st.lamps === 'led' ? 'gloss' : 'bowl'); if (st.lamps === 'square') { const pr = [[-0.012, -0.009], [0.008, -0.009], [0.008, 0.007], [-0.012, 0.007]], q = (i, y) => ({ p: H.at(cols[i], y), a: [0, 0, 1], b: [0, 1, 0] }); for (const j of [lh[2], lh[3]]) sweep('black', cols.slice(i0, i1 + 1).map((_, k) => q(i0 + k, yAt(i0 + k, j))), pr); for (const i of [i0, i1]) sweep('black', [lh[2], lh[3]].map(j => { const e = q(i, yAt(i, j)); e.b = [1, 0, 0]; return e; }), pr); } patch(lh, 0.004, 'lens'); });
      const ymid = (i) => (yAt(i, lh[2]) + yAt(i, lh[3])) / 2, P = (i, e) => H.at(cols[i], ymid(i), e);
      if (st.lamps === 'led') {
        head = P(i0 + 1, 0.022); lamps.push([head, 0.043]); const h2 = P(i0 + 2, 0.022); lamps.push([h2, 0.043]);
        both(() => { for (const q of [head, h2]) { lathe('chrome', [[0.054, -0.03], [0.055, 0.0], [0.049, 0.006], [0.046, -0.004]], 16, q, [0.12, 0, 1]); lathe('lens', [[0.047, -0.006], [0.034, 0.012], [0, 0.02]], 14, q, [0.12, 0, 1]); lathe('bowl', [[0.047, -0.004], [0.026, -0.03], [0, -0.035]], 14, q, [0.12, 0, 1]); }
          const strip = []; for (let i = i0; i <= i1; i++) strip.push(H.at(cols[i], lerp(yAt(i, lh[2]), yAt(i, lh[3]), i === i1 ? 0.5 : 0.14), 0.02)); tube('glow', strip, 0.0065, { seg: 5 }); if (style === 'luxwagon') tube('glow', [strip[0], H.at(cols[i0], lerp(yAt(i0, lh[2]), yAt(i0, lh[3]), 0.86), 0.02)], 0.0065, { seg: 5 });
          K.paint('#d9861c'); { const a = i1 - 1, y0 = lerp(yAt(a, lh[2]), yAt(a, lh[3]), 0.74), y1 = lerp(yAt(a, lh[2]), yAt(a, lh[3]), 0.9); surf([y0, y1].map(yy => [a - 1, a, i1].map(i => H.at(cols[i], yy, 0.035))), { from: (m) => [0, m[1], zN - 1], mat: () => 'col' }); } });
      } else {
        head = P(i0 + 1, 0.012); lamps.push([head, 0.06]);
        both(() => { lathe('bowl', [[0.07, 0], [0.05, -0.04], [0, -0.055]], 16, head, [0.05, 0, 1]); K.paint('#fbf6e4'); lathe('col', [[0.014, -0.05], [0.014, -0.02], [0, -0.012]], 8, head, [0, 0, 1]);
          K.paint('#d9861c'); const y0 = yAt(id.turn + 1, lh[2]) + 0.005, y1 = yAt(id.turn + 1, lh[3]) - 0.005; surf([y0, y1].map(yy => cols.slice(i1, id.side + 1).map(q => H.at(q, yy, -0.008))), { from: (m) => [0, m[1], zN - 0.8], mat: () => 'col' }); });
      }
    }
    both(() => { for (const [p, r] of lamps) lathe('lamp', [[r, 0.006], [r * 0.7, 0.014], [0, 0.018]], 16, p, [0, 0, 1]); });

    // ---- bumpers and bars ----
    /** Points round the front of the shell at height y, from the middle to just ahead of the arch. */
    const round = (y, e, toZ) => { const pts = []; for (let i = 0; i < cols.length && (cols[i].k !== 's' || zOf[i] > toZ); i++) { const f = H.face(cols[i], y); pts.push({ p: along(f.p, f.n, -e), a: unit([f.n[0], 0, f.n[2]]), b: [0, 1, 0] }); } return pts; };
    const archF = wb / 2 + ARCH + 0.075, plateY = st.bumper === 'steel' ? 0.57 : 0.56; let plateZ;
    if (st.bumper === 'smooth') {
      both(() => { sweep('paint', round(0.62, 0.01, archF), [[0, -0.075], [0.055, -0.062], [0.066, -0.02], [0.062, 0.018], [0.03, 0.036], [0, 0.04]], { nocap: false });
        sweep('black', round(0.5, 0.02, archF), [[0, -0.1], [0.045, -0.09], [0.068, 0.03], [0.066, 0.048], [0, 0.05]]);
        { const pk = [0.62, 0.72, 0.82, 0.9, 0.955].map(f => { const q = H.face({ k: 'f', f }, 0.6); return { p: along(q.p, q.n, 0.058), a: unit([q.n[0], 0, q.n[2]]), b: [0, 1, 0] }; }); sweep('black', pk, [[-0.02, -0.09], [0.018, -0.085], [0.02, 0.0], [0.012, 0.022], [-0.02, 0.024]]); }
        const f = at(0.76, 0.565, -0.075); lathe('black', [[0.055, 0], [0.058, 0.02], [0.05, 0.025]], 14, f, [0.25, 0, 1]); lathe('lens', [[0.05, 0.012], [0.03, 0.022], [0, 0.026]], 12, f, [0.25, 0, 1]); lathe('bowl', [[0.05, 0.012], [0.03, -0.01], [0, -0.015]], 12, f, [0.25, 0, 1]); });
      { const pr = [[-0.02, -0.075], [0.066, -0.07], [0.07, 0.045], [-0.02, 0.05]]; bar('black', 0.565, -0.46, 0.46, pr); for (let i = 0; i < 4; i++) bar('satin', 0.51 + i * 0.03, -0.45, 0.45, [[0.06, -0.004], [0.078, -0.004], [0.078, 0.004], [0.06, 0.004]]); }
      bar(style === 'dual' ? 'alloy' : 'satin', 0.425, -0.5, 0.5, [[0.0, -0.03], [0.075, -0.012], [0.08, 0.02], [0.0, 0.03]]); plateZ = zN + 0.086;
    } else {
      const y = 0.55, out = zN + 0.1, half = [[0, y, out], [0.52, y, out], [hw - 0.12, y, out - 0.05], [hw + 0.005, y, zN - 0.2]], pr = [[-0.06, -0.085], [0.0, -0.085], [0.012, -0.07], [0.012, 0.07], [0.0, 0.085], [-0.06, 0.085]];
      both(() => { const pts = bend(half, 0.09, 4); sweep('satin', pts.map((p, k) => { const t = unit(sub(pts[Math.min(pts.length - 1, k + 1)], pts[Math.max(0, k - 1)])); return { p, a: unit(cross([0, 1, 0], t)).map(q => q * (cross([0, 1, 0], t)[2] < 0 || (Math.abs(cross([0, 1, 0], t)[2]) < 1e-6 && cross([0, 1, 0], t)[0] < 0) ? -1 : 1)), b: [0, 1, 0] }; }), pr);
        // the hoop: up from the bumper, bent back a little and across; a second pair of uprights, wings round the lamps
        const zz = out - 0.01, h = st.nose + 0.1; tube('satin', [[0.62, y + 0.07, zz], [0.6, h - 0.14, zz - 0.02], [0.52, h, zz - 0.06], [0, h, zz - 0.06]], 0.028, { bend: 0.12, steps: 6 }); tube('satin', [[0.3, y + 0.07, zz], [0.3, h - 0.015, zz - 0.055]], 0.022, {});
        tube('satin', [[0.62, h - 0.2, zz - 0.015], [hw - 0.12, h - 0.22, zz - 0.06], [hw + 0.01, h - 0.27, zN - 0.12], [hw + 0.005, y + 0.06, zN - 0.15]], 0.022, { bend: 0.1 }); tube('satin', [[0, (h + y) / 2 + 0.03, zz - 0.02], [0.61, (h + y) / 2 + 0.03, zz - 0.02]], 0.018, {});
        const sp = [0.17, h - 0.015, zz - 0.02]; sp[1] = h - 0.1; lathe('black', [[0, -0.07], [0.055, -0.055], [0.082, -0.015], [0.085, 0.012]], 18, sp, [0, 0, 1]); lathe('chrome', [[0.085, 0.012], [0.08, 0.02], [0.074, 0.012]], 18, sp, [0, 0, 1]); lathe('bowl', [[0.074, 0.012], [0.05, -0.025], [0, -0.04]], 16, sp, [0, 0, 1]); lathe('lens', [[0.076, 0.012], [0.05, 0.022], [0, 0.026]], 16, sp, [0, 0, 1]);
        const r = [hw - 0.2, y, out - 0.052]; box('black', 0.06, 0.03, 0.09, [0.44, 0.47, out - 0.02], 0.01); void r; });
      plateZ = out + 0.016;
    }
    K.decal('art', [[-0.186, plateY - 0.06, plateZ], [0.186, plateY - 0.06, plateZ], [0.186, plateY + 0.06, plateZ], [-0.186, plateY + 0.06, plateZ]], [0, 0, 1], UV.plate);

    // ---- sides: steps, cladding ----
    const z0 = -wb / 2 + ARCH + 0.05, z1 = wb / 2 - ARCH - 0.05;
    if (st.step) both(() => { const x = hw - 0.02, y = st.sill - 0.055; if (st.step === 'alloy') { box('alloy', 0.17, 0.035, z1 - z0 - 0.06, [x, y, (z0 + z1) / 2], 0.014); box('black', 0.11, 0.006, z1 - z0 - 0.2, [x + 0.01, y + 0.019, (z0 + z1) / 2], 0); } else { tube('black', [[x - 0.12, y + 0.04, z0 + 0.02], [x + 0.03, y, z0 + 0.12], [x + 0.03, y, z1 - 0.12], [x - 0.12, y + 0.04, z1 - 0.02]], 0.03, { bend: 0.1 }); for (const k of [0.25, 0.72]) box('black', 0.13, 0.008, 0.34, [x, y + 0.024, lerp(z0, z1, k)], 0); } });
    if (st.clad) both(() => sweep('satin', Array.from({ length: 9 }, (_, k) => { const f = onSide(lerp(z0 + 0.03, z1 - 0.03, k / 8), 0.56); return { p: f.p, a: f.n, b: [0, 1, 0] }; }), [[-0.01, -0.05], [0.014, -0.045], [0.018, 0.02], [0.008, 0.05], [-0.01, 0.05]]));

    // ---- the back ----
    let tail; const rearAt = (f, y, e = 0) => { const p = H.at({ k: 'r', f: Math.abs(f) }, y, e); if (f < 0) p[0] = -p[0]; return p; };
    if (st.tray) {
      // an alloy tray on the chassis: ribbed deck and drop sides, a headboard with a mesh guard, a toolbox under it
      const tz0 = -L / 2 + 0.02, tz1 = cab0 - 0.1, tl = tz1 - tz0, zm = (tz0 + tz1) / 2, deck = S.trayY - 0.26, tw = hw + 0.03, side = [[-0.018, 0], [0.018, 0], [0.018, 0.05], [0.026, 0.06], [0.026, 0.1], [0.018, 0.11], [0.018, 0.15], [0.026, 0.16], [0.026, 0.2], [0.018, 0.21], [0.02, 0.26], [-0.018, 0.26]];
      for (const x of [-0.42, 0.42]) box('satin', 0.09, 0.15, tl + 0.5, [x, deck - 0.16, zm + 0.22]); for (let i = 0; i < 6; i++) box('satin', tw * 1.9, 0.06, 0.05, [0, deck - 0.06, lerp(tz0 + 0.12, tz1 - 0.12, i / 5)]);
      box('alloy', tw * 2, 0.04, tl, [0, deck, zm]); for (let i = -6; i <= 6; i++) box('alloy', 0.02, 0.008, tl - 0.06, [i * 0.13, deck + 0.022, zm]);
      both(() => { sweep('alloy', [tz0, tz1].map(z => ({ p: [tw, deck + 0.01, z], a: [1, 0, 0], b: [0, 1, 0] })), side); tube('satin', [[tw + 0.03, deck - 0.03, tz0 + 0.06], [tw + 0.03, deck - 0.03, tz1 - 0.06]], 0.011, { seg: 6 }); for (const k of [0.12, 0.5, 0.88]) box('satin', 0.012, 0.05, 0.06, [tw + 0.03, deck + 0.02, lerp(tz0, tz1, k)]);
        box('satin', 0.05, 0.42, 0.05, [tw - 0.04, deck + 0.21, tz1 - 0.02]); });
      sweep('alloy', [-tw, tw].map(x => ({ p: [x, deck + 0.01, tz0], a: [0, 0, -1], b: [0, 1, 0] })), side);
      const top0 = roof - 0.02; tube('satin', [[tw - 0.05, deck + 0.4, tz1], [tw - 0.12, top0 - 0.04, tz1], [0, top0, tz1], [-tw + 0.12, top0 - 0.04, tz1], [-tw + 0.05, deck + 0.4, tz1]], 0.024, { bend: 0.1 }); for (let i = -7; i <= 7; i++) tube('satin', [[i * 0.1, deck + 0.3, tz1], [i * 0.1, top0 - 0.01, tz1]], 0.006, { seg: 4 }); for (let i = 0; i < 4; i++) tube('satin', [[-tw + 0.1, deck + 0.34 + i * 0.11, tz1 + 0.006], [tw - 0.1, deck + 0.34 + i * 0.11, tz1 + 0.006]], 0.006, { seg: 4 }); box('alloy', tw * 2, 0.34, 0.03, [0, deck + 0.17, tz1 - 0.005]);
      both(() => { box('satin', 0.32, 0.3, 0.46, [tw - 0.2, deck - 0.22, tz1 - 0.34], 0.02); const a = -wb / 2, th = Array.from({ length: 10 }, (_, i) => lerp(0.35, Math.PI - 0.2, i / 9)); surf([0, 0.27].map(d => th.map(t => [hw - 0.02 - d, R0 + 0.46 * Math.sin(t), a + 0.46 * Math.cos(t)])), { from: [hw - 0.15, R0, a], mat: () => 'black' }); surf([0, 0.27].map(d => th.map(t => [hw - 0.02 - d, R0 + 0.455 * Math.sin(t), a + 0.455 * Math.cos(t)])), { from: (m) => [m[0], R0 + (m[1] - R0) * 3, a + (m[2] - a) * 3], mat: () => 'black' }); box('black', 0.27, 0.32, 0.015, [hw - 0.155, 0.36, a - 0.5], 0, 0.06); });
      box('satin', tw * 1.5, 0.12, 0.04, [0, deck - 0.12, tz0 + 0.02]); K.decal('art', [[0.186, deck - 0.18, tz0 - 0.004], [-0.186, deck - 0.18, tz0 - 0.004], [-0.186, deck - 0.06, tz0 - 0.004], [0.186, deck - 0.06, tz0 - 0.004]], [0, 0, -1], UV.plate);
      const y = deck - 0.12; tail = [tw - 0.17, y, tz0 - 0.012]; both(() => { box('black', 0.32, 0.12, 0.05, [tail[0], y, tz0 + 0.01], 0.012); box('tail', 0.12, 0.085, 0.02, [tail[0] + 0.07, y, tz0 - 0.018], 0.006); K.paint('#d9861c'); box('col', 0.075, 0.085, 0.02, [tail[0] - 0.035, y, tz0 - 0.018], 0.006); K.paint('#e9ebec'); box('col', 0.05, 0.085, 0.02, [tail[0] - 0.105, y, tz0 - 0.018], 0.006); });
    } else {
      // tail lamps wrapped round the corner, proud of the panel
      const yl = st.rear === 'barn' ? [0.72, 1.0] : st.rear === 'tub' ? [0.68, belt - 0.05] : [0.79, 1.0], cor = cols.slice(id.back - 1, id.rear + 1), lampAt = (y0, y1, name, e, cc = cor) => surf([[y0, 0.002], [y0 + 0.006, e], [y1 - 0.006, e], [y1, 0.002]].map(([y, k]) => cc.map(c => H.at(c, y, -k))), { from: (m) => [0, m[1], zT + 0.7], mat: () => name });
      both(() => { const [a, b] = yl, h = b - a; lampAt(a - 0.012, b + 0.012, 'black', 0.01, cor); lampAt(a + h * 0.45, b, 'tail', 0.022); K.paint('#d9861c'); lampAt(a + h * 0.2, a + h * 0.43, 'col', 0.022); K.paint('#e4e7e9'); lampAt(a, a + h * 0.18, 'col', 0.022); });
      tail = [hw - 0.12, (yl[0] + yl[1]) / 2, zT - 0.02];
      const rb = (y, e, to) => { const p = []; for (let i = cols.length - 1; i >= 0 && (cols[i].k !== 's' || zOf[i] < to); i--) { const f = H.face(cols[i], y); p.push({ p: along(f.p, f.n, -e), a: unit([f.n[0], 0, f.n[2]]), b: [0, 1, 0] }); } return p; }, archR = -wb / 2 - ARCH - 0.075;
      if (st.rear === 'gate') { both(() => { sweep('paint', rb(0.6, 0.01, archR), [[0, -0.08], [0.06, -0.07], [0.075, -0.01], [0.07, 0.05], [0, 0.06]]); sweep('black', rb(0.49, 0.015, archR), [[0, -0.07], [0.05, -0.06], [0.07, 0.03], [0, 0.04]]); }); }
      else both(() => { const m = st.rear === 'tub' ? 'alloy' : 'satin'; sweep(m, rb(0.56, 0.0, archR), [[0, -0.07], [0.1, -0.07], [0.115, -0.05], [0.115, 0.045], [0.1, 0.06], [0, 0.06]]); sweep('black', rb(0.622, 0.0, archR), [[0, 0], [0.095, 0], [0.095, 0.008], [0, 0.008]]); });
      const yp = st.rear === 'barn' ? 0.8 : st.rear === 'gate' ? 0.86 : 0.8, xp = st.rear === 'barn' ? 0.36 : 0, zp = rearAt(0, yp)[2] - 0.014; box('black', 0.42, 0.15, 0.02, [xp, yp, zp + 0.008], 0.006); K.decal('art', [[xp + 0.186, yp - 0.06, zp - 0.004], [xp - 0.186, yp - 0.06, zp - 0.004], [xp - 0.186, yp + 0.06, zp - 0.004], [xp + 0.186, yp + 0.06, zp - 0.004]], [0, 0, -1], UV.plate);
      const seamAt = (f, y0, y1, n = 6) => line(Array.from({ length: n + 1 }, (_, k) => ({ p: rearAt(f, lerp(y0, y1, k / n)), n: [0, 0, -1] })), 0.009), across = (y, f0, f1) => line(Array.from({ length: 9 }, (_, k) => ({ p: rearAt(lerp(f0, f1, k / 8), y), n: [0, 0, -1] })), 0.009);
      box('satin', 0.09, 0.09, 0.26, [0, 0.45, zT - 0.02]); lathe('chrome', [[0, 0.0], [0.014, 0], [0.014, 0.05], [0.026, 0.06], [0.026, 0.085], [0, 0.1]], 12, [0, 0.48, zT - 0.12], [0, 1, 0]);
      if (st.rear === 'barn') { seamAt(0.02, 0.66, belt - 0.03); for (const f of [-0.83, 0.83]) seamAt(f, 0.66, belt - 0.03); across(0.66, -0.83, 0.83); line(Array.from({ length: 5 }, (_, k) => { const f = G.face({ k: 'r', f: 0.02 }, lerp(belt, roof - 0.08, k / 4)); return { p: f.p, n: f.n }; }), 0.05, 'paint'); box('satin', 0.04, 0.05, 0.12, [0.06, 0.95, zT - 0.02], 0.01, 0, Math.PI / 2); }
      if (st.rear === 'gate') { across(0.665, -0.8, 0.8); across(0.96, -0.72, 0.72); both(() => seamAt(0.8, 0.665, belt - 0.05)); bar0('chrome', 0.945, 0.5); K.decal('art', [[-0.34, 0.86, rearAt(0.6, 0.88)[2] - 0.006], [-0.66, 0.86, rearAt(0.6, 0.88)[2] - 0.006], [-0.66, 0.908, rearAt(0.6, 0.9)[2] - 0.006], [-0.34, 0.908, rearAt(0.6, 0.9)[2] - 0.006]], [0, 0, -1], UV.name); sweep('paint', Array.from({ length: 9 }, (_, k) => { const p = G.at({ k: 'r', f: Math.abs(-0.8 + 1.6 * k / 8) }, roof - 0.06); return { p: [k < 4 ? -p[0] : p[0], roof - 0.03, p[2]], a: [0, 0, -1], b: [0, 1, 0] }; }), [[-0.1, -0.01], [0.09, -0.018], [0.1, -0.004], [-0.02, 0.022], [-0.1, 0.02]]); }
      if (st.rear === 'tub') { across(0.665, -0.84, 0.84); both(() => seamAt(0.84, 0.665, belt - 0.04)); box('black', 0.26, 0.07, 0.02, [0, belt - 0.13, rearAt(0, belt - 0.13)[2] - 0.004], 0.01); const zd = rearAt(0, 0.73)[2] - 0.004; void zd; K.decal('art', [[-0.3, 0.7, rearAt(0.6, 0.72)[2] - 0.006], [-0.7, 0.7, rearAt(0.6, 0.72)[2] - 0.006], [-0.7, 0.76, rearAt(0.6, 0.76)[2] - 0.006], [-0.3, 0.76, rearAt(0.6, 0.76)[2] - 0.006]], [0, 0, -1], UV.name); }
    }
    function bar0(name, y, f) { sweep(name, Array.from({ length: 9 }, (_, k) => { const q = lerp(-f, f, k / 8); return { p: rearAt(q, y), a: [0, 0, -1], b: [0, 1, 0] }; }), [[-0.01, -0.016], [0.012, -0.013], [0.014, 0.01], [-0.01, 0.016]]); }
    if (st.tub) {   // the tub's rails, a soft tonneau with its bows, the cab's back lip, and a sports bar
      const r = shell[shell.length - 1], g = []; for (let i = 0; i < cols.length; i++) if (zOf[i] <= cab0 + 0.021) { const w = r[i][0], z = r[i][2], y = r[i][1], in0 = Math.max(0, w - 0.045), zi = z < zT + 0.2 ? Math.max(z, zT + 0.06) : z; g.push([[w, y, z], [in0, y + 0.002, zi], [Math.max(0, in0 - 0.02), y + 0.016, zi], [in0 * 0.5, y + 0.024, zi], [0, y + 0.026, zi]]); }
      both(() => surf(g, { from: (m) => [m[0], 0, m[2]], crease: [], mat: (i) => (i < 1 ? 'paint' : 'cloth') })); for (let i = 0; i < 4; i++) { const z = lerp(cab0 - 0.32, zT + 0.3, i / 3); tube('cloth', [[-hw + 0.17, belt + 0.012, z], [-hw * 0.4, belt + 0.024, z], [hw * 0.4, belt + 0.024, z], [hw - 0.17, belt + 0.012, z]], 0.014, { seg: 6 }); }
      const h = roof - 0.1, z = cab0 - 0.17; tube('satin', [[hw - 0.12, belt, z - 0.05], [hw - 0.2, h - 0.03, z], [hw - 0.34, h, z], [-hw + 0.34, h, z], [-hw + 0.2, h - 0.03, z], [-hw + 0.12, belt, z - 0.05]], 0.036, { bend: 0.12, seg: 10 }); both(() => tube('satin', [[hw - 0.17, h - 0.13, z - 0.02], [hw - 0.13, belt + 0.01, z - 0.62]], 0.03, { seg: 8 })); K.paint('#a01510'); box('col', 0.3, 0.02, 0.02, [0, h - 0.02, z - 0.036]);
    }
    if (st.spare) { const p = [-0.36, 1.13, zT - 0.05]; lathe('black', [[0.1, 0.0], [0.33, 0.0], [0.385, 0.03], [0.392, 0.09], [0.392, 0.17], [0.375, 0.215], [0.3, 0.232], [0.25, 0.215], [0.235, 0.19]], 28, p, [0, 0, -1]); lathe('paint', [[0.235, 0.17], [0.215, 0.2], [0.13, 0.205], [0.12, 0.225], [0.06, 0.23], [0, 0.232]], 20, p, [0, 0, -1]); for (let i = 0; i < 16; i++) { const t = i / 16 * 2 * Math.PI; box('black', 0.05, 0.05, 0.16, [p[0] + 0.385 * Math.cos(t), p[1] + 0.385 * Math.sin(t), p[2] - 0.12], 0, 0, 0, t); } box('satin', 0.1, 0.3, 0.05, [-0.36, 1.13, zT - 0.03]); }
    if (st.rack) {   // a flat steel rack on legs from the gutters
      const y = roof + 0.11, r0 = cz0 + 0.18, r1 = xr - 0.12, rw = hwB - C.tuck[1] - 0.03; tube('black', [[rw, y, r0], [rw, y, r1], [-rw, y, r1], [-rw, y, r0], [rw, y, r0]], 0.02, { bend: 0.1, seg: 6 }); both(() => { tube('black', [[rw, y + 0.09, r0 + 0.02], [rw, y + 0.09, r1 - 0.25], [rw, y + 0.01, r1 - 0.04]], 0.014, { seg: 6, bend: 0.08 }); for (let i = 0; i < 5; i++) { const z = lerp(r0 + 0.14, r1 - 0.2, i / 4); box('black', 0.02, 0.09, 0.03, [rw, y + 0.045, z]); box('black', 0.025, 0.15, 0.05, [rw + 0.012, y - 0.07, z]); } });
      for (let i = 0; i < 13; i++) box('black', rw * 2, 0.012, 0.045, [0, y + 0.004, lerp(r0 + 0.08, r1 - 0.08, i / 12)]);
    }
    if (st.rails) both(() => { const x = hwB - C.tuck[1] - 0.09, y = roof - 0.005, r0 = cz0 + 0.45, r1 = xr - 0.18; tube('alloy', [[x, y - 0.01, r0], [x, y + 0.045, r0 + 0.12], [x, y + 0.05, (r0 + r1) / 2], [x, y + 0.045, r1 - 0.12], [x, y - 0.01, r1]], 0.015, { bend: 0.08, seg: 7 }); });
    if (!st.tray) tube('chrome', [[-0.5, 0.42, zT + 0.35], [-0.5, 0.41, zT - 0.02]], 0.032, { seg: 10 });

    // ---- the meshes ----
    const std = (o) => new THREE.MeshStandardMaterial(o), M = {
      paint: shine(new THREE.MeshPhysicalMaterial({ color: paint || '#e8e2d2', roughness: 0.55, metalness: 0, specularIntensity: 0.25, clearcoat: 0.9, clearcoatRoughness: 0.05 }), 1.6),
      gloss: shine(std({ color: '#0c0d0f', roughness: 0.12, metalness: 0.2 }), 2), black: std({ color: '#1a1b1d', roughness: 0.82, metalness: 0.02 }), satin: shine(std({ color: '#25272a', roughness: 0.42, metalness: 0.35 }), 1.8), cloth: std({ color: '#1d1d1c', roughness: 0.95 }),
      chrome: shine(std({ color: '#d3d7da', roughness: 0.14, metalness: 0.72 }), 3), bowl: shine(std({ color: '#b4bcc2', roughness: 0.25, metalness: 0.55 }), 2.6), alloy: shine(std({ color: '#b9bec2', roughness: 0.34, metalness: 0.8 }), 2.4), col: std({ vertexColors: true, roughness: 0.7, metalness: 0 }),
      seam: lineMat(0.009), glow: new THREE.MeshBasicMaterial({ color: '#f2f7ff' }),
      art: shine(std({ map: artOf(style, st.badge), transparent: true, alphaTest: 0.3, roughness: 0.4, metalness: 0.1 }), 1.2),
      lens: shine(std({ color: '#dfe8ee', roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false }), 4), glass: shine(std({ color: st.haunch ? '#0d1418' : '#1a2529', roughness: 0.03, metalness: 0.1, transparent: true, opacity: st.haunch ? 0.55 : 0.45, depthWrite: false }), 4),
    };
    M.glass.userData.see = M.glass.opacity; M.lens.userData.see = M.lens.opacity; M.art.userData.see = 1; M.seam.userData.see = 0.999;
    const group = new THREE.Group(); group.name = 'body-code'; const mats = [];
    for (const k in M) { const g = K.geo(k); if (!g) { M[k].dispose(); continue; } const o = new THREE.Mesh(g, M[k]); o.name = k; const thin = k === 'glass' || k === 'lens' || k === 'seam' || k === 'art' || k === 'glow'; o.castShadow = !thin && !opts.cheap && k !== 'col'; o.receiveShadow = !opts.cheap && !thin; if (k === 'glass') o.renderOrder = 2; if (k === 'lens') o.renderOrder = 1; if (k === 'seam') { o.onBeforeRender = (r) => { lineU.value = r.domElement.height; }; o.userData.keepNormals = true; }   // its normals say which way the line is wide (lineMat)
      group.add(o); mats.push(M[k]); }
    let driver = null; { const g = K.geo('man'); if (g) { driver = new THREE.Mesh(g, M.col); driver.name = 'driver'; driver.visible = false; group.add(driver); } }
    const tb = K.bins.tail ? K.geo('tail') : null;
    return { group, mats, paintMats: [M.paint], lampGeo: { '1': K.geo('lamp', x => x > 0), '-1': K.geo('lamp', x => x < 0) }, tailGeo: tb, driver, kit: K,
      anchors: { head, tail, beam: [head[0], head[1], zN + 0.06], snork: [-(hw + 0.03), roof - 1.1, cab1 - 0.2], eye: [0, Math.max(st.cowl + st.crown + 0.28, st.bar ? st.nose + 0.33 : 0), cab1 + 0.12] } };
  }

  return { build, STYLES, Kit, outline, pw, bend, shine, R0, ARCH };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Bodies;
