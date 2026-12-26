// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-26
//
// boats.js: how a boat moves, and how a trailer follows. Pure: the sea, the seabed, the wind and the current are handed
// in, so Node tests it. The boats are CATALOGUE.boats (data.js); every figure is simulated.
//   - the hull is a grid of patches: each one under the surface pushes up by the water it moves aside, so the boat heaves,
//     pitches and rolls with the waves, sits lower with more aboard, and flies and lands when it is driven off a crest
//   - the engine pushes at the stern, less the faster you go; the hull has to climb over its own bow wave (the hump) and
//     then planes; too much weight or too little power and it never gets on top
//   - it carves when it turns, slides sideways a little, drifts with the wind and the current, and swings to an anchor
//   - it can run aground: on sand it scrapes, on reef it breaks things
// Body axes as the vehicles': +x left (port), +y up, +z ahead. y is the height of the keel at the stern half.
// Loads in the browser as window.Boats and in Node as module.exports.
(function () {
  'use strict';
  const RHO = 1000, G = 9.81, KN = 1.94384;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };

  // the hull's patches: how far along (share of the length from the middle), its share of the beam, how far the bow's keel rises
  const ROWS = [[-0.42, 1, 0], [-0.21, 1, 0], [0.0, 1, 0], [0.21, 0.88, 0.05], [0.4, 0.5, 0.3]], COLS = [-0.34, 0, 0.34];

  /** What a build of a boat works out to. opts: { engine (id in def.engines), crew (kg), load (kg) }. */
  function derive(def, engines, opts = {}) {
    const e = engines[opts.engine || def.engine], L = def.len, B = def.beam;
    const dry = def.mass + e.kg, mass = dry + (opts.crew === undefined ? 85 : opts.crew) + (opts.load || 0);
    const pts = []; let A = 0;
    for (const [zf, w, rise] of ROWS) for (const xf of COLS) { const a = L * 0.21 * B * w * 0.32; pts.push({ x: xf * B * w, z: zf * L, y: Math.abs(xf) * B * w * def.deadrise + rise * def.depth, a }); A += a; }
    const P = e.hp * 745.7 * 0.5, u1 = def.topKn / KN * Math.pow(e.hp / engines[def.engine].hp, 0.42), T0 = e.hp * 50;   // half the engine's power reaches the water
    const uh = 0.52 * Math.sqrt(G * L), ref = (def.mass + engines[def.engine].kg + 85 + (def.tank || 0) * 0.37) * G;
    const kq = Math.max(0.5, (Math.min(T0, P / u1) - along(u1, uh, ref, B) - 0.21 * def.windage * u1 * u1) / (u1 * u1)) * Math.pow(mass * G / ref, 0.6);   // the drag that stops it at its top speed: more of it with more aboard
    const d = { def, e, L, B, dry, mass, pts, A, P, T0, u1, uh, kq, k: RHO * G * A, Iz: dry * L * L / 11, Ix: mass * Math.pow(0.27 * L, 2), Ir: mass * Math.pow(0.36 * B, 2), sit: 0, zb: 0, Kp: 0, Kr: 0 };
    for (const p of pts) { d.Kp += RHO * G * p.a * p.z * p.z; d.Kr += RHO * G * p.a * p.x * p.x; }   // how hard it is to tip, end for end and side to side
    d.sit = draftOf(d); let V = 0, M = 0; for (const p of pts) { const v = p.a * Math.max(0, d.sit - p.y); V += v; M += v * p.z; } d.zb = V ? M / V - 0.012 * L : 0;   // the weight sits over the hull's lift, a touch aft
    return d;
  }
  /** What holds the hull back going ahead at u (m/s), before the part that grows with the square of the speed: its own wash, the bow wave, the skin. */
  function along(u, uh, weight, B) { const q = (u / uh) * (u / uh); return 0.012 * weight * Math.min(1, u / 0.4) + 0.15 * q * Math.exp(1 - q) * weight + 26 * B * u + weight * 0.022 * u / (1 + u * u * 0.6); }
  function draftOf(d) { const want = d.mass / RHO; let lo = 0, hi = 1.5; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; let V = 0; for (const p of d.pts) V += p.a * Math.max(0, m - p.y); if (V > want) hi = m; else lo = m; } return (lo + hi) / 2; }

  /** A boat afloat. fuel in litres. */
  function create(def, engines, o = {}) {
    const b = { def, engines, engine: o.engine || def.engine, x: o.x || 0, z: o.z || 0, y: 0, yaw: o.yaw || 0, pitch: 0, roll: 0, u: 0, v: 0, w: 0, r: 0, p: 0, q: 0,
      thr: 0, steer: 0, rpm: 0, running: true, fuel: o.fuel === undefined ? def.tank : o.fuel, hull: o.hull === undefined ? 100 : o.hull, motor: o.motor === undefined ? 100 : o.motor, hours: o.hours || 0,
      load: o.load || 0, crew: o.crew || 0, anchor: null, wet: 1, plane: 0, ground: 0, hit: null, depth: 0, airT: 0, slam: 0, lph: 0, odo: o.odo || 0 };
    b.d = derive(def, engines, { engine: b.engine, crew: b.crew, load: b.load + b.fuel * 0.74 });
    b.y = -draft(b); return b;
  }
  /** Puts new weight or a new engine to work. */
  function rebuild(b) { b.d = derive(b.def, b.engines, { engine: b.engine, crew: b.crew, load: b.load + b.fuel * 0.74 }); return b; }
  /** How deep it sits at rest (m of keel under the surface). */
  const draft = b => b.d.sit;

  const axes = { fx: 0, fy: 0, fz: 1, lx: 1, ly: 0, lz: 0, ux: 0, uy: 1, uz: 0 };
  /** The boat's axes in the world from its heading, pitch (bow up) and roll (port side up). */
  function frame(b, o = axes) {
    const sy = Math.sin(b.yaw), cy = Math.cos(b.yaw), sp = Math.sin(b.pitch), cp = Math.cos(b.pitch), sr = Math.sin(b.roll), cr = Math.cos(b.roll);
    o.fx = sy * cp; o.fy = sp; o.fz = cy * cp;
    const ux = -sy * sp, uy = cp, uz = -cy * sp;   // up before the roll
    o.lx = cy * cr + ux * sr; o.ly = uy * sr; o.lz = -sy * cr + uz * sr;
    o.ux = ux * cr - cy * sr; o.uy = uy * cr; o.uz = uz * cr + sy * sr; return o;
  }
  /** A point of the boat (x left, y up, z ahead) in the world. */
  function point(b, x, y, z, o = {}) { const a = frame(b); o.x = b.x + a.lx * x + a.ux * y + a.fx * z; o.y = b.y + a.ly * x + a.uy * y + a.fy * z; o.z = b.z + a.lz * x + a.uz * y + a.fz * z; return o; }

  /**
   * One fixed step. input: { up, dn (0..1: ahead, astern), steer (-1..1, + turns left), hold (m/s to hold, or 0) }.
   * env: { wave(x, z, out) -> { h, sx, sz, v }, bed(x, z) -> height of the seabed, reef(x, z) -> 0..1, wind {x, z}, cur {x, z},
   * T (tuning: boatFuelScale, boatGroundSand, boatGroundReef, boatHitMin) }.
   */
  const W = {}, _f = {};
  function step(b, input, env, dt) {
    const d = b.d, T = env.T, n = 2, h = dt / n, def = b.def, e = d.e;
    // the lever: it moves like a hand on it, quicker coming off than going on
    let want = (input.up || 0) - (input.dn || 0);
    if (input.hold > 0 && !want) want = clamp(b.thrHold = clamp((b.thrHold || 0.15) + (input.hold - b.u) * dt * 0.35, 0, 0.8), 0, 0.8); else b.thrHold = 0.15;
    if (!b.running || b.fuel <= 0 || b.anchor) want = b.anchor ? 0 : want * 0;
    const limp = b.motor < 25 ? 0.2 : 1; want = clamp(want, -1, limp);
    b.thr += clamp(want - b.thr, -dt * 2.6, dt * 1.7); if (Math.abs(b.thr) < 0.002 && !want) b.thr = 0;
    b.steer += clamp(clamp(input.steer || 0, -1, 1) - b.steer, -dt * 2.6, dt * 2.6);
    const c = env.cur || { x: 0, z: 0 }, wi = env.wind || { x: 0, z: 0 };
    // the ground under five places, once a step: it changes slowly beside the waves
    const g = b.gh || (b.gh = [0, 0, 0, 0, 0]), GP = [[0, 0.42], [0.34, -0.42], [-0.34, -0.42], [0, 0], [0, -0.42]]; frame(b, _f);
    for (let i = 0; i < 5; i++) { const x = GP[i][0] * d.B, z = GP[i][1] * d.L; g[i] = env.bed(b.x + _f.lx * x + _f.fx * z, b.z + _f.lz * x + _f.fz * z); }
    b.depth = -g[3]; b.ground = 0; b.slam = 0;
    for (let s = 0; s < n; s++) {
      frame(b, _f); const f = _f;
      // up: each patch of the hull that is under the water
      let Fy = -G * d.mass, Mp = 0, Mr = 0, wet = 0;
      for (const p of d.pts) {
        const px = b.x + f.lx * p.x + f.ux * p.y + f.fx * p.z, pz = b.z + f.lz * p.x + f.uz * p.y + f.fz * p.z, py = b.y + f.ly * p.x + f.uy * p.y + f.fy * p.z;
        env.wave(px, pz, W); const sub = W.h - py; if (sub <= 0) continue;
        const vy = b.w + b.q * p.z + b.p * p.x - W.v - (W.sx * (f.fx * b.u + f.lx * b.v) + W.sz * (f.fz * b.u + f.lz * b.v)) * 0.55;   // how fast this patch goes down into the water
        const dep = Math.min(sub, def.depth), kc = RHO * G * p.a, cd = 2 * 0.42 * Math.sqrt(kc * d.mass / d.pts.length);
        let F = kc * dep - cd * vy * Math.min(1, sub / 0.12); if (F < 0) F = 0;
        if (vy < -2.2 && sub < 0.4) b.slam = Math.max(b.slam, -vy);
        Fy += F; Mp += F * (p.z - d.zb); Mr += F * p.x; wet += p.a * Math.min(1, sub / 0.1);
      }
      wet /= d.A; b.wet = wet; b.airT = wet < 0.02 ? b.airT + h : 0;
      // over the hump and onto the plane: part of the weight rides on speed
      const u = b.u, au = Math.abs(u), on = smooth(d.uh * 1.05, d.uh * 2.1, u); b.plane = on;
      const lift = 0.52 * on * wet * d.mass * G; Fy += lift * Math.max(0, f.uy);
      const hump = Math.pow(u / d.uh, 2) * Math.exp(1 - Math.pow(u / d.uh, 2)), dir = Math.sign(u) || 1;
      Mp += d.Kp * Math.min(1, wet * 2) * (0.034 * (u > 0 ? hump : 0) + 0.027 * on) - b.q * d.Ix * 2.2;
      Mr -= b.p * d.Ir * 2.4;
      // along: the propeller against the bow wave, the skin of the hull and the air
      const water = wet > 0.05 ? Math.min(1, wet * 2.2) : 0;
      let thrust = 0; if (b.thr > 0) thrust = b.thr * Math.min(d.T0, d.P / Math.max(0.5, u)); else if (b.thr < 0) thrust = b.thr * d.T0 * 0.42; thrust *= water;
      const ang = b.steer * 0.55;
      const weight = d.mass * G; let Fx = thrust * Math.cos(ang) - dir * water * (along(au, d.uh, weight, d.B) + (u > 0 ? 0 : 0.5 * RHO * 0.09 * d.B * u * u) + d.kq * u * u + (u > 0 && b.thr < 0.02 ? 0.075 * weight * Math.min(1, u / 2.5) : 0));   // the last: a still propeller drags
      // across: the keel holds it; the wind and the swing of the stern push it
      const Sv = RHO * 0.5 * d.L * 0.16 * 1.1; let Fl = -water * (Sv * b.v * Math.abs(b.v) + d.mass * 1.15 * b.v) - thrust * Math.sin(ang) * 0.35;
      // wind on the topsides, relative to how it is already moving
      const vwx = f.fx * u + f.lx * b.v + c.x, vwz = f.fz * u + f.lz * b.v + c.z, rx = wi.x - vwx, rz = wi.z - vwz, rs = Math.hypot(rx, rz), kw = 0.5 * 1.2 * def.windage * rs;
      Fx += kw * (rx * f.fx + rz * f.fz) * 0.35; Fl += kw * (rx * f.lx + rz * f.lz); let Mz = kw * (rx * f.lx + rz * f.lz) * d.L * 0.05;
      // turning: the leg swings the stern; on the plane it carves, held to about half a g
      const Rm = d.L * (1.5 + 2.6 * on), grip = 0.5 * G * (0.75 + 0.25 * on);
      let rWant = clamp(u * b.steer / Rm, -grip / Math.max(1, au), grip / Math.max(1, au)) + 0.42 * b.steer * b.thr * (1 - smooth(1.5, d.uh * 1.4, au)) * (b.running ? 1 : 0);
      if (!b.thr && !b.anchor) rWant *= 0.55;   // no push over the leg: it hardly answers
      Mz += d.Iz * (rWant - b.r) * (2.3 + 1.6 * on) * Math.max(0.08, water);
      // it leans into the turn
      Mr -= d.Kr * 0.15 * clamp(u * b.r / G, -0.6, 0.6) * water;
      // the anchor: a rode that only pulls when it is tight, from the bow
      if (b.anchor) {
        const bx = b.x + f.fx * d.L * 0.48, bz = b.z + f.fz * d.L * 0.48, ax = b.anchor.x - bx, az = b.anchor.z - bz, D = Math.hypot(ax, az), over = D - b.anchor.rode;
        if (over > 0) { const pull = Math.min(d.mass * 2.5, d.mass * 1.1 * over) / D, pf = pull * (ax * f.fx + az * f.fz), pl = pull * (ax * f.lx + az * f.lz); Fx += pf; Fl += pl; Mz += pl * d.L * 0.48; }
        Mz -= b.r * d.Iz * 0.9; Fx -= u * d.mass * 0.35;
      }
      // the bottom
      let Fgx = 0, Fgl = 0;
      for (let i = 0; i < 5; i++) {
        const lx = GP[i][0] * d.B, lz = GP[i][1] * d.L, ly = i === 0 ? 0.26 * def.depth : i === 4 ? 0 : i === 3 ? 0 : 0.34 * d.B * def.deadrise, py = b.y + f.ly * lx + f.uy * ly + f.fy * lz, pen = g[i] - py;
        if (pen <= 0) continue;
        const vy = b.w + b.q * lz + b.p * lx, Fn = Math.max(0, d.mass * G * 2.4 * Math.min(pen, 0.5) / 0.1 / 5 - d.mass * 2.2 * vy); b.ground = Math.max(b.ground, pen);
        Fy += Fn; Mp += Fn * lz; Mr += Fn * lx; const mu = 0.8 * Fn, sp = Math.hypot(u, b.v) || 1; Fgx -= mu * u / Math.max(sp, 0.25); Fgl -= mu * b.v / Math.max(sp, 0.25);
        if (!b.aground && Math.hypot(b.u, b.v) > T.boatHitMin) { const rf = env.reef ? env.reef(b.x + f.lx * lx + f.fx * lz, b.z + f.lz * lx + f.fz * lz) : 0; b.hit = { what: rf > 0.3 ? 'reef' : 'sand', sp: Math.hypot(b.u, b.v) }; }
      }
      // steady the ground's drag so it can stop the boat but never throw it back
      const lim = d.mass / h; Fgx = clamp(Fgx, -Math.abs(u) * lim, Math.abs(u) * lim); Fgl = clamp(Fgl, -Math.abs(b.v) * lim, Math.abs(b.v) * lim);
      if (b.ground) b.r *= 1 - Math.min(1, h * 3);
      // integrate, in the boat's own turning frame
      const du = (Fx + Fgx) / d.mass + b.r * b.v * 0.9, dv = (Fl + Fgl) / d.mass - b.r * u * 0.9;
      b.u += du * h; b.v += dv * h; b.w += Fy / d.mass * h; b.r += Mz / d.Iz * h; b.q += Mp / d.Ix * h; b.p += Mr / d.Ir * h;
      b.v = clamp(b.v, -8, 8); b.q = clamp(b.q, -2.5, 2.5); b.p = clamp(b.p, -3, 3); b.w = clamp(b.w, -9, 9);
      const hx = Math.sin(b.yaw), hz = Math.cos(b.yaw);
      b.x += (hx * b.u + hz * b.v + c.x * (b.ground ? 0 : 1)) * h; b.z += (hz * b.u - hx * b.v + c.z * (b.ground ? 0 : 1)) * h; b.y += b.w * h;
      b.yaw = wrap(b.yaw + b.r * h); b.pitch = clamp(b.pitch + b.q * h, -0.6, 0.6); b.roll = clamp(b.roll + b.p * h, -0.75, 0.75);
    }
    // a knock on the bottom counts once until it floats free
    if (b.hit && !b.aground) { const k = b.hit.what === 'reef' ? T.boatGroundReef : T.boatGroundSand, o = b.hit.sp - T.boatHitMin; b.hit.dmg = Math.min(60, k * o * o * 0.12 + k * o * 0.25); harm(b, b.hit.dmg); } else if (b.aground) b.hit = null;
    b.aground = b.ground > 0.01 || (b.aground && b.groundT > 0); b.groundT = b.ground > 0.01 ? 0.6 : Math.max(0, (b.groundT || 0) - dt);
    // the engine: revs follow the lever and the load; fuel by power
    const slip = 1 - 0.35 * clamp(b.u / d.u1, 0, 1), top = e.redline; b.rpm += ((b.running && b.fuel > 0 ? e.idle + (top - e.idle) * Math.pow(Math.abs(b.thr), 0.8) * (0.62 + 0.38 * (1 - slip) / 0.35 + (b.wet < 0.05 ? 0.25 : 0)) : 0) - b.rpm) * Math.min(1, dt * 6);
    b.lph = b.running && b.fuel > 0 ? e.idleLph + e.lph * Math.pow(Math.abs(b.thr), 1.7) : 0;
    b.fuel = Math.max(0, b.fuel - b.lph / 3600 * T.boatFuelScale * dt); if (b.running) b.hours += dt / 3600 * T.boatFuelScale; if (b.fuel <= 0) b.running = false;
    b.odo += Math.hypot(b.u, b.v) * dt; b.kn = b.u * KN; b.sog = Math.hypot(b.u, b.v) * KN;
    return b;
  }
  /** Hurts a boat: the hull takes it, and the engine's leg a share of a hard one. */
  function harm(b, k) { b.hull = Math.max(0, b.hull - k); if (k > 8) b.motor = Math.max(0, b.motor - (k - 8) * 0.8); if (b.motor <= 0) b.running = false; }

  /** Pushes a boat's hull (three circles) out of solids: [{ x, z, hw, hd } level boxes, { x, z, r } posts]. Returns the speed it hit at, or 0. */
  function collide(b, solids) {
    let hit = 0; const R = b.d.B * 0.46;
    for (const zf of [0.34, 0, -0.34]) for (const s of solids) {
      const px = b.x + Math.sin(b.yaw) * zf * b.d.L, pz = b.z + Math.cos(b.yaw) * zf * b.d.L; let nx, nz, pen;
      if (s.r !== undefined) { nx = px - s.x; nz = pz - s.z; const D = Math.hypot(nx, nz) || 1e-6; pen = s.r + R - D; nx /= D; nz /= D; }
      else {
        const cx = clamp(px, s.x - s.hw, s.x + s.hw), cz = clamp(pz, s.z - s.hd, s.z + s.hd); nx = px - cx; nz = pz - cz; const D = Math.hypot(nx, nz);
        if (D > 1e-6) { pen = R - D; nx /= D; nz /= D; } else { const ex = s.hw - Math.abs(px - s.x), ez = s.hd - Math.abs(pz - s.z); if (ex < ez) { nx = Math.sign(px - s.x) || 1; nz = 0; pen = ex + R; } else { nx = 0; nz = Math.sign(pz - s.z) || 1; pen = ez + R; } }
      }
      if (pen <= 0) continue;
      b.x += nx * pen; b.z += nz * pen; const sy = Math.sin(b.yaw), cy = Math.cos(b.yaw), vx = sy * b.u + cy * b.v, vz = cy * b.u - sy * b.v, vn = vx * nx + vz * nz;
      if (vn < 0) { hit = Math.max(hit, -vn); const wx = vx - 1.15 * vn * nx, wz = vz - 1.15 * vn * nz; b.u = wx * sy + wz * cy; b.v = wx * cy - wz * sy; b.r += (nx * cy - nz * sy) * zf * Math.min(1.2, -vn) * 0.5; }
    }
    return hit;
  }

  // ---- The trailer ----------------------------------------------------------------------------------------------------
  /** A trailer behind a hitch: len is hitch to axle (m), kg all up. The axle trails the hitch; x, z is the axle. */
  function trailer(len, kg, o = {}) { return { len, kg, x: o.x || 0, z: o.z || 0, yaw: o.yaw || 0, art: 0, vx: 0, fx: 0, fz: 0, fy: 0, jack: false }; }
  /**
   * One step of the trailer being towed: hitch (x, z) is where the ball is now, tow its yaw. The axle rolls and does not
   * slide sideways, so the trailer swings in behind; past maxArt it cannot fold further and is dragged round.
   */
  function follow(t, hx, hz, towYaw, maxArt = 1.05) {
    let dx = hx - t.x, dz = hz - t.z; const D = Math.hypot(dx, dz) || 1e-6;
    // rolling: move the axle along the trailer's own heading by as much as the hitch moved along it, then point at the hitch
    const sy = Math.sin(t.yaw), cy = Math.cos(t.yaw), along = dx * sy + dz * cy - t.len; t.x += sy * along; t.z += cy * along; dx = hx - t.x; dz = hz - t.z;
    let yaw = D > 1e-3 ? Math.atan2(dx, dz) : t.yaw; let art = wrap(yaw - towYaw); t.jack = Math.abs(art) > maxArt;
    if (t.jack) { art = clamp(art, -maxArt, maxArt); yaw = wrap(towYaw + art); }
    t.yaw = yaw; t.art = art; t.x = hx - Math.sin(yaw) * t.len; t.z = hz - Math.cos(yaw) * t.len; return t;
  }
  /**
   * Backing a trailer the easy way: steer the trailer and let the tow vehicle work out its own wheel. want: -1..1 (+ sends the
   * trailer's tail to the driver's left as they look ahead, as the car itself would go). Returns the steer to hand the car, -1..1.
   */
  function backSteer(t, want, wheelbase, maxSteer, over = 1.1) {
    const target = -want * 0.62, err = target - t.art;   // the fold that swings the tail that way
    // the fold that holds itself at this angle needs this much wheel; the error adds to it
    const hold = -Math.atan(wheelbase * Math.sin(t.art) / (t.len + over * Math.cos(t.art)));
    return clamp((hold + err * 1.9) / maxSteer, -1, 1);
  }

  /**
   * How far a point is off a solid thing, and which way is out: { d (m, less than 0 inside it), x, z }. A tree or a post is round
   * (x, z, r); a wall or a fence is a box (box: [half width, , half length], yaw), and its r is only the circle round the lot.
   */
  function gapTo(k, x, z) {
    const dx = x - k.x, dz = z - k.z;
    if (!k.box) { const D = Math.hypot(dx, dz) || 1e-6; return { d: D - k.r, x: dx / D, z: dz / D }; }
    const c = Math.cos(k.yaw || 0), s = Math.sin(k.yaw || 0), a = dx * c - dz * s, b = dx * s + dz * c, ea = Math.abs(a) - k.box[0], eb = Math.abs(b) - k.box[2], sa = a < 0 ? -1 : 1, sb = b < 0 ? -1 : 1;
    let na, nb, d; if (ea <= 0 && eb <= 0) { d = Math.max(ea, eb); na = ea > eb ? sa : 0; nb = ea > eb ? 0 : sb; } else { const pa = Math.max(0, ea), pb = Math.max(0, eb); d = Math.hypot(pa, pb); na = sa * pa / d; nb = sb * pb / d; }
    return { d, x: na * c + nb * s, z: nb * c - na * s };
  }

  // ---- Rules the marina and the helm go by ----------------------------------------------------------------------------------
  /** What kind of water this is to a fish: near a mark ('fad', 'ship'), over 'reef', out 'deep', or the open 'flats'. marks: [{ x, z, r, kind }]. */
  function habitat(x, z, depth, reef, marks) {
    for (const m of marks || []) if ((m.kind === 'fad' || m.kind === 'ship') && Math.hypot(m.x - x, m.z - z) < m.r) return m.kind;
    return reef > 0.32 ? 'reef' : depth > 24 ? 'deep' : 'flats';
  }
  /** How far from its anchor a boat can swing (m), from the depth: enough to hold, not so much that it leaves the spot. */
  const rode = (depth, T) => 3 + Math.max(0, depth) * (T.boatScope - 1) * 0.5;
  /**
   * What a trailer does to the vehicle pulling it, along the trailer's own heading (N, + pushes the vehicle ahead).
   * kg; a: how fast the vehicle is speeding up (m/s2, smoothed); slope: rise over run, + uphill ahead; v: m/s ahead;
   * soft 0..1; water: m at the wheels.
   */
  function towPull(kg, a, slope, v, soft, water, T) {
    const s = clamp(slope, -0.5, 0.5), roll = T.towDrag + (T.towDragSoft - T.towDrag) * clamp(soft, 0, 1), dir = clamp(v / 0.4, -1, 1);
    return -kg * T.towAccel * a - kg * G * s / Math.hypot(1, s) - dir * kg * G * roll - 420 * clamp(water, 0, 0.8) * v * Math.abs(v);
  }
  /** What a boat would sell for now: its price as built, less its hours, its knocks and the dealer's share. */
  function value(def, engines, opts, b, T) {
    let p = def.price + engines[b.engine].price - engines[def.engine].price; for (const k of Object.keys(b.opts || {})) if (b.opts[k] && opts[k]) p += opts[k].price * 0.6;
    return Math.round(p * T.boatSell * (0.55 + 0.45 * Math.min(b.hull, b.motor) / 100) * Math.exp(-b.hours / 900) / 10) * 10;
  }
  /** What it costs to make good: the hull by the boat's price, the engine by its own. */
  function repairCost(def, eng, b, T) {
    const h = 100 - b.hull, m = 100 - b.motor; if (h < 0.5 && m < 0.5) return 0;
    return Math.ceil((h * Math.max(T.boatRepairMin, def.price * T.boatRepair) + m * Math.max(T.boatRepairMin, eng.price * T.boatRepair * 2)) / 5) * 5;
  }
  /** Marine rescue: volunteers. { bill, pay }: they take what you have when it is less. */
  function rescue(km, cash, T) { const bill = Math.round((T.rescueBase + T.rescueKm * km) / 5) * 5; return { bill, pay: Math.min(bill, Math.max(0, Math.floor(cash))) }; }
  /** The nearest berth to a boat within reach: berths [{ id, x, z }], taken: ids in use. Or null. */
  function berthNear(x, z, berths, taken, r) { let best = null, bd = r; for (const q of berths) { if (taken.includes(q.id)) continue; const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; best = q; } } return best; }

  const api = { habitat, rode, towPull, value, repairCost, rescue, berthNear, ROWS, KN, derive, create, rebuild, draft, frame, point, step, harm, collide, trailer, follow, backSteer, gapTo, wrap };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.Boats = api;
})();
