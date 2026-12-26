// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-26
//
// mx.js: circuits for bikes. A circuit is a closed line round some points; a motocross track also has a width, jumps
// along it and banked corners, which world.js builds into the ground. From the same line come how far round you are, how
// far off the middle, and the locals: riders who brake for corners, clear what they can clear and land it. Pure: no
// page, no world, no randomness. The layouts are CATALOGUE.circuits (data.js). Tested in tests/mx.test.js.
(function () {
  'use strict';
  const G = 9.81, cl = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const CELL = 5;

  /** A closed Catmull-Rom line through pts ([x, z]), as points ds metres apart: { x, z, len }. */
  function ring(pts, ds) {
    const n = pts.length, fx = [], fz = [], P = i => pts[(i + n) % n];
    for (let i = 0; i < n; i++) {
      const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
      for (let k = 0; k < 40; k++) {
        const t = k / 40, t2 = t * t, t3 = t2 * t, f = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - 3 * c[j] + d[j] - a[j]) * t3);
        fx.push(f(0)); fz.push(f(1));
      }
    }
    const m = fx.length, al = [0]; for (let i = 1; i <= m; i++) al.push(al[i - 1] + Math.hypot(fx[i % m] - fx[i - 1], fz[i % m] - fz[i - 1]));
    const len = al[m], N = Math.round(len / ds), x = new Float64Array(N), z = new Float64Array(N);
    for (let i = 0, j = 0; i < N; i++) { const s = i * len / N; while (al[j + 1] < s) j++; const t = (s - al[j]) / (al[j + 1] - al[j] || 1); x[i] = mix(fx[j], fx[(j + 1) % m], t); z[i] = mix(fz[j], fz[(j + 1) % m], t); }
    return { x, z, len, n: N };
  }
  /** Averages a ring of values over r either side (Gaussian). */
  function blur(a, r) {
    const n = a.length, o = new Float64Array(n), w = []; let W = 0; for (let k = -r; k <= r; k++) { const q = Math.exp(-k * k / (r * r * 0.5)); w.push(q); W += q; }
    for (let i = 0; i < n; i++) { let s = 0; for (let k = -r; k <= r; k++) s += a[((i + k) % n + n) % n] * w[k + r]; o[i] = s / W; }
    return o;
  }

  // ---- What the dirt is shaped into. Each takes u, metres past where it starts, and gives a height ---------------------
  const up = (u, a) => Math.pow(cl(u / a, 0, 1), 1.45);          // a take-off: steepest at its lip
  const down = (u, d) => 1 - ss(0, 1, u / d);                       // a landing
  const SHAPES = {
    roller: { len: f => f.len, h: (f, u) => f.h * 0.5 * (1 - Math.cos(u / f.len * 2 * Math.PI)) },
    whoops: { len: f => f.n * f.gap, h: (f, u) => f.h * 0.5 * (1 - Math.cos(u / f.gap * 2 * Math.PI)) },
    table: { len: f => f.up + f.top + f.down, lip: f => f.up, clear: f => f.top + f.down * 0.35, h: (f, u) => f.h * (u < f.up ? up(u, f.up) : u < f.up + f.top ? 1 : down(u - f.up - f.top, f.down)) },
    double: { len: f => f.up + f.gap + f.down, lip: f => f.up, clear: f => f.gap + f.down * 0.3,
      h: (f, u) => f.h * (u < f.up ? up(u, f.up) : u < f.up + f.gap ? f.dip + (1 - f.dip) * (0.5 + 0.5 * Math.cos((u - f.up) / f.gap * 2 * Math.PI)) : down(u - f.up - f.gap, f.down)) },
  };

  /**
   * A circuit from its definition: def = { x, z (its middle), pts ([x, z] from the middle, in riding order; the first is
   * the start line), w (half its width, m), bank (m a tight corner's outside is built up), jumps ([{ kind, s, ... }], s in
   * metres round from the line), flat (true: laid on the ground as it is) }. ground(x, z): the land before it was built.
   */
  function build(def, ground) {
    const ds = def.flat ? 2 : 0.5, r = ring(def.pts.map(p => [p[0] + (def.x || 0), p[1] + (def.z || 0)]), ds), n = r.n, D = r.len / n;
    const T = { def, n, ds: D, len: r.len, x: r.x, z: r.z, w: def.w, flat: !!def.flat, fx: new Float64Array(n), fz: new Float64Array(n), k: null, base: null, f: new Float64Array(n), bank: new Float64Array(n), jumps: [] };
    const I = i => (i % n + n) % n, q = Math.max(1, Math.round(2 / D));
    for (let i = 0; i < n; i++) { const a = I(i - q), b = I(i + q), dx = r.x[b] - r.x[a], dz = r.z[b] - r.z[a], l = Math.hypot(dx, dz) || 1; T.fx[i] = dx / l; T.fz[i] = dz / l; }
    const k0 = new Float64Array(n); for (let i = 0; i < n; i++) { const a = I(i - q), b = I(i + q); let d = Math.atan2(T.fx[b], T.fz[b]) - Math.atan2(T.fx[a], T.fz[a]); d = Math.atan2(Math.sin(d), Math.cos(d)); k0[i] = d / (2 * q * D); }
    T.k = blur(k0, Math.round(5 / D));                                  // per metre; positive turns left
    const g0 = new Float64Array(n); for (let i = 0; i < n; i++) g0[i] = ground ? ground(r.x[i], r.z[i]) : 0; T.base = def.flat ? g0 : blur(g0, Math.round(26 / D));
    for (const j of def.jumps || []) {
      const S = SHAPES[j.kind], L = S.len(j); T.jumps.push(Object.assign({ len: L, lip: S.lip ? j.s + S.lip(j) : null, clear: S.clear ? S.clear(j) : 0 }, j));
      for (let i = Math.floor(j.s / D); i <= Math.ceil((j.s + L) / D); i++) { const u = i * D - j.s; if (u >= 0 && u <= L) T.f[I(i)] = Math.max(T.f[I(i)], S.h(j, u)); }
    }
    if (def.bank) for (let i = 0; i < n; i++) T.bank[i] = def.bank * ss(0.022, 0.07, Math.abs(T.k[i])) * Math.sign(T.k[i]);
    T.bank = blur(T.bank, Math.round(3 / D));
    // a lookup of which points are near a spot
    const R = def.w + 6, grid = T.grid = new Map(), st = Math.max(1, Math.round(1 / D)); let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < n; i += st) {
      const x = r.x[i], z = r.z[i]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
      for (let a = Math.floor((x - R) / CELL); a <= Math.floor((x + R) / CELL); a++) for (let b = Math.floor((z - R) / CELL); b <= Math.floor((z + R) / CELL); b++) { const key = a * 100003 + b; let l = grid.get(key); if (!l) grid.set(key, l = []); l.push(i); }
    }
    T.st = st; T.reach = R; T.box = { x0: x0 - R, x1: x1 + R, z0: z0 - R, z1: z1 + R }; T.top = def.flat ? 0 : Math.max(...T.f) + (def.bank || 0);
    return T;
  }

  const NO = { on: false, s: 0, v: 0, d: Infinity, i: 0, t: 0 };
  /** Where (x, z) is on a circuit: { on (within reach of it), s (m round from the line), v (m left of the middle), d, i, t }. */
  function at(T, x, z, o = {}) {
    const B = T.box; if (x < B.x0 || x > B.x1 || z < B.z0 || z > B.z1) return Object.assign(o, NO);
    const l = T.grid.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL)); if (!l) return Object.assign(o, NO);
    let bi = -1, bd = Infinity; for (let q = 0; q < l.length; q++) { const i = l[q], dx = x - T.x[i], dz = z - T.z[i], d = dx * dx + dz * dz; if (d < bd) { bd = d; bi = i; } }
    const n = T.n; let along = (x - T.x[bi]) * T.fx[bi] + (z - T.z[bi]) * T.fz[bi], u = bi + along / T.ds; u = (u % n + n) % n;
    let i = Math.floor(u), t = u - i; if (i >= n) { i = 0; t = 0; } const j = (i + 1) % n;
    const cx = mix(T.x[i], T.x[j], t), cz = mix(T.z[i], T.z[j], t); let fx = mix(T.fx[i], T.fx[j], t), fz = mix(T.fz[i], T.fz[j], t); const m = Math.hypot(fx, fz) || 1; fx /= m; fz /= m;
    o.v = (x - cx) * fz - (z - cz) * fx; o.d = Math.hypot(x - cx, z - cz); o.on = o.d <= T.reach; o.s = u * T.ds; o.i = i; o.t = t; return o;
  }
  const lerpAt = (a, o, n) => mix(a[o.i], a[(o.i + 1) % n], o.t);
  /**
   * The built ground at a spot: { k (0 none of it here .. 1 all of it), h (its height), on, s, v, d }. Flat across the
   * track, battered down off its sides, the outside of a corner built up into a bank you can lean on.
   */
  const _o = {};
  function shape(T, x, z, out = _o) {
    at(T, x, z, out); out.k = 0; out.h = 0; if (!out.on || T.flat) return out;
    const n = T.n, w = T.w, e = out.d, b = lerpAt(T.bank, out, n), side = b === 0 ? 0 : -Math.sign(b) * out.v;   // side: metres towards the outside of the corner
    let h = lerpAt(T.base, out, n) + lerpAt(T.f, out, n) * (1 - ss(w - 0.2, w + 3.4, e));
    if (side > 0) h += Math.abs(b) * Math.pow(cl((side - 0.8) / (w - 0.4), 0, 1), 1.5) * (1 - ss(w + 1, w + 5, side));
    out.k = 1 - ss(w + 1.6, w + 5.6, e); out.h = h; return out;
  }
  /** The slope along a circuit's middle at s (rise over run). */
  function slope(T, s) { const n = T.n, u = ((s / T.ds) % n + n) % n, i = Math.floor(u), a = (i - 1 + n) % n, b = (i + 2) % n; return (T.base[b] + T.f[b] - T.base[a] - T.f[a]) / (3 * T.ds); }
  const level = (T, s) => { const n = T.n, u = ((s / T.ds) % n + n) % n, i = Math.floor(u), j = (i + 1) % n, t = u - i; return mix(T.base[i] + T.f[i], T.base[j] + T.f[j], t); };
  /** The point s metres round, v metres left of the middle: { x, z, yaw }. */
  function point(T, s, v = 0) { const n = T.n, u = ((s / T.ds) % n + n) % n, i = Math.floor(u), j = (i + 1) % n, t = u - i, fx = mix(T.fx[i], T.fx[j], t), fz = mix(T.fz[i], T.fz[j], t); return { x: mix(T.x[i], T.x[j], t) + fz * v, z: mix(T.z[i], T.z[j], t) - fx * v, yaw: Math.atan2(fx, fz) }; }

  // ---- The locals -----------------------------------------------------------------------------------------------------------
  /**
   * How fast a rider of a skill (0..1) takes every part of a circuit, m/s: held to what a corner, the whoops and the
   * jumps allow, braked for in time and driven out of. top and acc: what the bike has (m/s, m/s2).
   */
  function pace(T, skill, top, acc) {
    const n = T.n, D = T.ds, v = new Float64Array(n), br = 3.6 + 2.2 * skill, grip = 0.34 + 0.28 * skill;
    for (let i = 0; i < n; i++) { const a = G * (grip + 0.36 * Math.min(1, Math.abs(T.bank[i]) / 1.2) * skill); v[i] = Math.min(top, Math.sqrt(a / Math.max(1e-4, Math.abs(T.k[i])))); }
    for (const j of T.jumps) {
      if (j.kind === 'whoops') for (let u = 0; u < j.len; u += D) { const i = Math.round((j.s + u) / D) % n; v[i] = Math.min(v[i], 6 + (j.gap > 9 ? 11 : 5.5) * skill); }
      else if (j.lip !== null) {   // clear it if this rider can, else roll it
        const i = Math.round(j.lip / D) % n, sl = Math.max(0.05, 1.45 * j.h / j.up), a = Math.atan(sl), fly = Math.sqrt(G * j.clear / Math.sin(2 * a)), c = skill >= (j.skill || 0.5) ? fly * 1.03 : Math.min(7.5, fly * 0.6);
        for (let q = -2; q <= 2; q++) { const p = (i + q + n) % n; v[p] = Math.min(v[p], c); }
      }
    }
    for (let lap = 0; lap < 2; lap++) for (let i = n - 1; i >= 0; i--) { const j = (i + 1) % n; v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * br * D)); }
    for (let lap = 0; lap < 2; lap++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = acc * (0.55 + 0.45 * skill) * Math.max(0.05, 1 - Math.pow(v[i] / top, 2)); v[j] = Math.min(v[j], Math.sqrt(v[i] * v[i] + 2 * a * D)); }
    return v;
  }
  /** A local on the start line: o = { skill, top, acc, v (m left of the middle of their gate) }. */
  function rider(T, o) { return { T, o, pace: pace(T, o.skill, o.top, o.acc), s: o.s0 || 0, lap: 0, v: 0, lat: o.v || 0, want: o.v || 0, y: level(T, o.s0 || 0), vy: 0, air: 0, lean: 0, pitch: 0, go: false, t: 0, held: 0 }; }
  /**
   * Rides a local on by dt. slow: 0..1, someone right in front of them. They leave the ground when it falls away
   * faster than they do, and come down where they come down.
   */
  function ride(R, dt, slow = 0) {
    const T = R.T, n = T.n, i = Math.floor((R.s / T.ds) % n + n) % n; if (!R.go) { R.v = 0; R.y = level(T, R.s); R.pitch = Math.atan(slope(T, R.s)); return R; }
    R.t += dt; const want = R.pace[i] * (1 - 0.35 * slow), a = want > R.v ? R.o.acc * (0.6 + 0.4 * R.o.skill) * Math.max(0.08, 1 - Math.pow(R.v / R.o.top, 2)) : -7.5;
    if (!R.air) R.v = want > R.v ? Math.min(want, R.v + a * dt) : Math.max(want, R.v + a * dt);
    const s1 = R.s + R.v * dt, g0 = level(T, R.s), g1 = level(T, s1); R.s = s1; while (R.s >= T.len * (R.lap + 1)) R.lap++;
    if (R.air) { R.vy -= G * dt; R.y += R.vy * dt; R.air += dt; if (R.y <= g1) { R.land = -R.vy; R.y = g1; R.air = 0; R.vy = (g1 - g0) / dt; } }
    else { const vg = (g1 - g0) / Math.max(1e-4, dt), fall = R.vy - G * dt; if (vg < fall - 0.6 && R.v > 4) { R.vy = fall; R.y += R.vy * dt; R.air = dt; } else { R.y = g1; R.vy = mix(R.vy, vg, Math.min(1, dt * 40)); } }
    const k = T.k[i], ease = 1 - Math.exp(-dt * 1.6); R.want = cl((R.o.line || 0) - Math.sign(k) * -1.5 * ss(0.02, 0.06, Math.abs(k)) * (R.o.wide || 0) + (R.pass || 0), -T.w * 0.75, T.w * 0.75); R.lat += (R.want - R.lat) * ease;
    const lean = Math.atan(R.v * R.v * k / G); R.lean += ((R.air ? 0 : cl(lean, -0.95, 0.95)) - R.lean) * (1 - Math.exp(-dt * 6));
    const p = R.air ? Math.atan2(R.vy, Math.max(3, R.v)) * 0.6 : Math.atan(slope(T, R.s)); R.pitch += (p - R.pitch) * (1 - Math.exp(-dt * (R.air ? 3 : 14))); return R;
  }
  /** Seconds a local takes for one flying lap of a circuit. */
  function lapTime(T, o) { const R = rider(T, o); R.go = true; let t0 = 0, t = 0; const dt = 1 / 60; while (R.lap < 2 && t < 900) { ride(R, dt); t += dt; if (R.lap === 1 && !t0) t0 = t; } return t - t0; }

  const api = { build, at, shape, slope, level, point, pace, rider, ride, lapTime, SHAPES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.Mx = api;
})();
