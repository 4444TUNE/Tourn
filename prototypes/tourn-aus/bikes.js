// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-26
//
// bikes.js: how a dirt bike rides. Two wheels on real springs over the ground, an engine through a gearbox to the back
// one, a rider who shifts their weight, leans it into corners and stands up over the rough. It wheelies when the push at
// the back tyre lifts the front, flies when the ground drops away, answers the throttle and the brake in the air, and
// throws you off when you land it badly. Also what a build does to it, what it is worth, and what a fall costs. Pure: the
// ground comes in through env, so Node tests it (tests/bikes.test.js). Bikes and parts are CATALOGUE.bikes (data.js).
//
// Frames: yaw 0 faces +z, forward is (sin yaw, cos yaw), left is (cos yaw, -sin yaw). pitch: nose up. lean: to the left.
// x, z is the line the wheels run on and y the height of the bike and rider's middle when upright.
(function () {
  'use strict';
  const G = 9.81, cl = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), RPM = 60 / (2 * Math.PI), RIDER = 78;
  /** Reads a [[x, y], ...] table at x. */
  function curve(t, x) { if (x <= t[0][0]) return t[0][1] * Math.max(0, x / t[0][0]); for (let i = 1; i < t.length; i++) if (x <= t[i][0]) return mix(t[i - 1][1], t[i][1], (x - t[i - 1][0]) / (t[i][0] - t[i - 1][0])); return t[t.length - 1][1]; }

  /**
   * What a build comes to. def: a bike from the catalogue; P: CATALOGUE.bikeParts; b: { engine, susp, tyres, gearing (part
   * ids), clicks (-2 soft .. 2 firm), extras: { id: true }, cond (0..100) }.
   */
  function derive(def, P, b = {}) {
    const e = P.engine[b.engine] || P.engine.stock, s = P.susp[b.susp] || P.susp.stock, t = P.tyres[b.tyres] || P.tyres[def.tyres], g = P.gearing[b.gearing] || P.gearing.standard;
    let kg = def.kg + e.kg + s.kg; for (const k of Object.keys(b.extras || {})) if (b.extras[k] && P.extras[k]) kg += P.extras[k].kg;
    const m = kg + RIDER, cond = b.cond === undefined ? 100 : b.cond, power = e.power * (0.55 + 0.45 * ss(0, 60, cond)), clk = cl(b.clicks || 0, -2, 2);
    const travel = def.travel * s.travel, stiff = s.stiff * (1 + 0.11 * clk), k = m * G / 2 / (def.travel * 0.34) * stiff, crit = 2 * Math.sqrt(k * m / 2);
    let hp = 0, tqPeak = 0; for (let r = def.idle; r <= def.redline; r += 50) { const q = curve(def.torque, r) * power; hp = Math.max(hp, q * r / RPM / 745.7); tqPeak = Math.max(tqPeak, q); }
    const wb = def.wb, sag = m * G / 2 / k, ratios = def.gears.map(x => x * g.ratio);
    return { def, kg, m, power, k, travel, sag, cc: crit * 0.3 * s.damp * (1 + 0.12 * clk), cr: crit * 0.46 * s.damp * (1 + 0.12 * clk), kb: k * 11, hc: def.hc, r: def.r, wb, a: wb * 0.5, I: m * 0.42 * 0.42 * (wb / 1.48) * (wb / 1.48),
      ratios, hp, tqPeak, grip: t.grip, float: t.float, tyre: t, top: def.redline / ratios[ratios.length - 1] / RPM * def.r, tank: def.tank + (b.extras && b.extras.tank ? P.extras.tank.litres : 0), flick: 6.6 * Math.pow(188 / m, 0.6), guard: b.extras && b.extras.guards ? P.extras.guards.save : 0, tough: s.crash || 1 };
  }
  /** A bike in the world, standing on its wheels. o: { build, x, z, yaw, fuel }. */
  function create(def, P, o = {}) {
    const b = { def, P, build: o.build || {}, d: null, x: o.x || 0, y: 0, z: o.z || 0, vx: 0, vy: 0, vz: 0, yaw: o.yaw || 0, pitch: 0, q: 0, lean: 0, lq: 0, r: 0, cF: 0, cR: 0, gear: 0, rpm: def.idle, spin: 0, shift: 0, wt: 0, steer: 0,
      thr: 0, brk: 0, fuel: o.fuel === undefined ? def.tank : o.fuel, burnt: 0, air: 0, stand: 0, aF: 0, aR: 0, nF: 0, nR: 0, dug: 0, v: 0, kmh: 0, odo: 0, down: null, flat: null, foot: 0, surf: 'dirt', water: 0, slide: 0, mL: 0, mF: 0, wheelie: 0, land: 0, bump: 0, landAt: 0, events: [] };
    b.d = derive(def, P, b.build); return b;
  }
  const rebuild = b => { b.d = derive(b.def, b.P, b.build); return b; };
  /** Sets a bike on its wheels at a spot, still. h(x, z): the ground. */
  function place(b, x, z, yaw, h) {
    const d = b.d, fx = Math.sin(yaw), fz = Math.cos(yaw), gF = h(x + fx * d.a, z + fz * d.a), gR = h(x - fx * d.a, z - fz * d.a);
    Object.assign(b, { x, z, yaw, y: (gF + gR) / 2 + d.hc, vx: 0, vy: 0, vz: 0, pitch: Math.atan2(gF - gR, d.wb), q: 0, lean: 0, lq: 0, r: 0, cF: d.sag, cR: d.sag, spin: 0, gear: 0, rpm: b.def.idle, air: 0, down: null, dug: 0, v: 0, kmh: 0, thr: 0, brk: 0, wt: 0, shift: 0, slide: 0, wheelie: 0, bump: 0 }); return b;
  }

  const wh = { pen: 0, m: 0, f: 0, y: 0 };
  /** The ground under a wheel whose middle is f metres ahead of the bike's middle and at height y: how deep it is in, and the slope. */
  function touch(b, h, fx, fz, f, y, r) {
    const e = r * 0.55, x = b.x + fx * f, z = b.z + fz * f, g0 = h(x, z), g1 = h(x + fx * e, z + fz * e), g2 = h(x - fx * e, z - fz * e), lift = r - Math.sqrt(r * r - e * e);
    wh.pen = Math.max(g0, g1 - lift, g2 - lift) - (y - r); wh.m = cl((g1 - g2) / (2 * e), -2.5, 2.5); wh.f = f; wh.y = y; return wh;
  }
  /** One spring leg: its push for a squash c, squashing at cd. */
  function leg(d, c, cd) { if (c <= 0) return 0; const u = c / d.travel; let F = d.k * c * (1 + 0.55 * u * u) + (cd > 0 ? d.cc : d.cr) * cl(cd, -9, 9); if (c > d.travel) F += d.kb * (c - d.travel) + d.cc * 1.6 * Math.max(0, cd); return Math.max(0, F); }

  /**
   * Rides on by dt. inp: { gas 0..1, brake 0..1, steer -1..1 (left +), wt -1 (back) .. 1 (over the front), walk (paddle
   * back) }. env: { h(x, z), surf(x, z) -> { id, mu, rr, soft }, water(x, z) (m deep), T (tuning), assist 0..1 }.
   */
  function step(b, inp, env, dt) {
    const d = b.d, T = env.T, A = env.assist; b.events.length = 0; b.land = 0;
    if (b.down) return tumble(b, env, dt);
    const S = env.surf(b.x, b.z), fx0 = Math.sin(b.yaw), fz0 = Math.cos(b.yaw), lx0 = fz0, lz0 = -fx0; b.surf = S.id; b.water = env.water(b.x, b.z);
    b.mL = cl((env.h(b.x + lx0 * 0.35, b.z + lz0 * 0.35) - env.h(b.x - lx0 * 0.35, b.z - lz0 * 0.35)) / 0.7, -1.6, 1.6);
    const ease = (c, t, k) => c + (t - c) * (1 - Math.exp(-dt * k)); b.thr = ease(b.thr, b.fuel > 0 ? inp.gas : 0, inp.gas > b.thr ? 14 : 22); b.brk = ease(b.brk, inp.brake, 16); b.wt = ease(b.wt, inp.wt || 0, 9); b.steer = ease(b.steer, inp.steer, 10);
    // the box: up near the red line, down when the next gear down would pull harder. Never in the air, never while it spins
    b.shift = Math.max(0, b.shift - dt); const vf0 = b.vx * fx0 + b.vz * fz0, wheelRpm = g => Math.abs(vf0) / d.r * d.ratios[g] * RPM;
    if (!b.shift && b.nR > 1) { if (b.gear < d.ratios.length - 1 && wheelRpm(b.gear) > b.def.redline * (0.72 + 0.2 * b.thr)) { b.gear++; b.shift = 0.16; } else if (b.gear > 0 && wheelRpm(b.gear - 1) < b.def.redline * (0.5 + 0.22 * b.thr)) { b.gear--; b.shift = 0.12; } }
    if (b.air > 0.06) predict(b, env);
    const n = Math.max(2, Math.round(T.bikeSubsteps)), h = dt / n, x0 = b.x, z0 = b.z; for (let k = 0; k < n && !b.down; k++) sub(b, inp, env, S, h, A);
    b.v = Math.hypot(b.vx, b.vz); b.kmh = b.v * 3.6; b.odo += Math.hypot(b.x - x0, b.z - z0);
    const vf = b.vx * Math.sin(b.yaw) + b.vz * Math.cos(b.yaw); b.vf = vf; b.aF = (b.aF + (b.lockF ? 0 : vf) / d.r * dt) % (2 * Math.PI); b.aR = (b.aR + (vf + b.spin) / d.r * dt) % (2 * Math.PI);
    const rough = Math.min(1, Math.abs(b.bump) * 1.4 + (b.air > 0.04 ? 1 : 0) + Math.abs(b.wt) * 0.9 + (S.soft ? 0.5 : 0)); b.bump *= Math.exp(-dt * 2.2); b.stand = ease(b.stand, b.v > 2.5 && Math.abs(b.lean) < 0.45 ? rough : 0, 5); b.foot = ease(b.foot, b.v < 1.2 ? 1 : 0, 8);
    if (b.wheelie > 0 && (b.nF > 1 || b.air > 0)) { if (b.wheelie > 6) b.events.push({ wheelie: b.wheelie }); b.wheelie = 0; } if (b.nF <= 1 && b.nR > 1 && vf > 2) b.wheelie += b.v * dt;
    if (b.water > T.bikeDrown) { b.fuelled = false; fall(b, 'water'); }
    return b;
  }

  /** Where this jump comes down: the slope there, so a rider (or the help) can match it. */
  function predict(b, env) {
    const n = 14; let t = 0; for (let i = 1; i <= n; i++) { t = i * 0.12; const x = b.x + b.vx * t, z = b.z + b.vz * t, y = b.y + b.vy * t - 0.5 * G * t * t; if (y - b.d.hc < env.h(x, z)) { const s = Math.max(2, b.v), ux = b.vx / s, uz = b.vz / s, a = b.d.a; b.landAt = Math.atan2(env.h(x + ux * a, z + uz * a) - env.h(x - ux * a, z - uz * a), 2 * a); return; } }
    b.landAt = Math.atan2(b.vy - G * t, Math.max(4, b.v)) * 0.5;
  }

  function sub(b, inp, env, S, h, A) {
    const d = b.d, T = env.T, fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), lx = fz, lz = -fx, c = Math.cos(b.pitch), s = Math.sin(b.pitch), H = d.hc + d.sag - d.r;
    let vf = b.vx * fx + b.vz * fz, vl = b.vx * lx + b.vz * lz; const sh = b.wt * T.bikeShift, aF = d.a - sh, aR = -d.a - sh;
    // the wheels on the ground
    const pF = touch(b, env.h, fx, fz, aF * c + H * s, b.y + aF * s - H * c, d.r), mF = pF.m, qF = 1 / Math.sqrt(1 + mF * mF), cF = Math.max(0, pF.pen * qF / Math.max(0.5, (c + s * mF) * qF)), hF = pF.f, yF = pF.y - d.r - b.y;
    const pR = touch(b, env.h, fx, fz, aR * c + H * s, b.y + aR * s - H * c, d.r), mR = pR.m, qR = 1 / Math.sqrt(1 + mR * mR), cR = Math.max(0, pR.pen * qR / Math.max(0.5, (c + s * mR) * qR)), hR = pR.f, yR = pR.y - d.r - b.y;
    const nF = leg(d, cF, (cF - b.cF) / h), nR = leg(d, cR, (cR - b.cR) / h), was = b.air; b.bump = Math.max(Math.abs(b.bump), Math.min(2, (Math.abs(cF - b.cF) + Math.abs(cR - b.cR)) / h * 0.16)); b.cF = cF; b.cR = cR; b.nF = nF; b.nR = nR; b.mF = mF;
    const down = nF + nR > 0, N = nF + nR, base = d.m * G;
    if (!down) b.air += h; else if (was > 0) { touchdown(b, env, was, cF > 0 ? mF : mR, A); if (b.down) return; b.air = 0; }
    // the engine
    const R = d.ratios[b.gear], wr = Math.abs(vf + b.spin) / d.r * R * RPM, bite = mix(b.def.idle, b.def.launch, b.thr), slip = wr < bite, rpm = slip ? bite : wr; b.rpm += (Math.min(rpm, b.def.redline * 1.03) - b.rpm) * Math.min(1, h * 30);
    const rel = b.pitch - Math.atan(mR), lim = 0.26 + (0.34 + (b.build.extras && b.build.extras.seat ? 0.12 : 0)) * Math.max(0, -b.wt), hold = nF <= 1 && nR > 1 ? 1 - A * ss(lim - 0.2, lim + 0.12, rel + b.q * 0.16) : 1;   // the help eases the throttle before it loops you out
    const run = b.fuel > 0 && b.shift <= 0; let tq = run && rpm < b.def.redline ? curve(b.def.torque, rpm) * d.power * b.thr * hold : 0; if (b.thr < 0.08 && !slip) tq -= d.tqPeak * 0.16 * rpm / b.def.redline;
    const drive = tq * R * 0.92 / d.r, meff = (0.5 + b.def.crank * R * R) / (d.r * d.r); b.fuel = Math.max(0, b.fuel - Math.max(0, tq) * rpm / RPM / 1000 * 0.32 / 0.745 / 3600 * T.bikeFuelScale * h);
    // grip: what the back tyre has left after pushing is what holds the slide
    const soft = S.soft ? 1 : 0, wet = env.wet || 0, mu = S.mu * (d.grip[S.id] || d.grip.other) * (1 - (S.wet || 0) * wet), capR = mu * nR, capF = mu * nF; let Fx;
    if (b.spin > 0.05 || drive > capR) { Fx = Math.min(capR * 0.93, Math.max(drive, capR * 0.93)); b.spin = Math.max(0, b.spin + (drive - Fx) / meff * h); if (capR > 0 && b.spin <= 0) b.spin = 0; } else { Fx = Math.max(drive, -capR); if (nR > 0) b.spin *= Math.exp(-h * 20); }
    b.spin = Math.min(b.spin, Math.max(0, b.def.redline * 1.02 / R / RPM * d.r - Math.abs(vf)));
    let tau = 0; if (nR <= 0) tau += cl(drive, -600, 1800) * d.r * 0.5;                                    // in the air the wheel's push turns the bike instead
    const want = b.brk * d.m * G * T.bikeBrake, keep = nR < base * 0.1 && b.pitch - Math.atan(mF) < 0.02 ? 1 - A * 0.85 : 1, dir = vf >= 0 ? 1 : -1, stop = Math.min(1, Math.abs(vf) / 0.4), bF = Math.min(want * 0.62 * keep, capF), bR = Math.min(want * 0.42, Math.max(0, capR - Math.abs(Fx)));
    b.lockF = want * 0.62 > capF * 1.4 && nF > 0; if (nR <= 0 && b.brk > 0.1 && b.v > 3) tau -= b.brk * d.I * 2.1;
    const FF = -bF * dir * stop, FR = Fx - bR * dir * stop;
    // forces fore and aft, up, and what they do to the nose
    const upF = nF * qF + FF * mF * qF, upR = nR * qR + FR * mR * qR, onF = -nF * mF * qF + FF * qF, onR = -nR * mR * qR + FR * qR;
    tau += hF * upF - yF * onF + hR * upR - yR * onR;
    const slow = Math.abs(vf), sink = soft ? S.rr * d.float * (0.95 + 0.45 / (1 + vf * vf / 40)) * (1 + 0.7 * b.dug) : S.rr, drag = sink * N + 0.32 * b.v * Math.abs(vf) + (b.water > 0.05 ? 260 * b.water * slow : 0);
    let Ff = onF + onR - Math.sign(vf) * Math.min(drag, Math.abs(vf) * d.m / 0.05); const Fy = upF + upR - base;
    if (soft && b.spin > 2 && slow < 2.5) b.dug = Math.min(1, b.dug + h * 0.5); else b.dug = Math.max(0, b.dug - h * (0.1 + slow * 0.4));
    if (down && slow < 2 && b.thr > 0.2) Ff += T.bikeFeet * (1 - slow / 2);                                     // paddling it along with your boots
    if (down && inp.walk && vf > -0.9 && vf < 0.6) Ff -= 260;
    // steering: a bike turns by leaning; how far it can lean is what the tyres and the bank under them hold
    const capL = Math.max(0, capF - bF * 0.6) + Math.sqrt(Math.max(0, capR * capR - (FR * 0.75) * (FR * 0.75))), bank = -b.mL, sg = b.steer >= 0 ? 1 : -1; let r = b.r;
    if (down) {
      const muL = N > 1 ? capL / N : 0, t0 = bank * sg, hold2 = cl((muL * 0.96 + t0) / Math.max(0.25, 1 - muL * 0.9 * t0), 0.08, 1.7), amax = G * Math.min(hold2, Math.tan(T.bikeLean)), st = Math.pow(Math.abs(b.steer), 1.25);
      const kap = Math.min(Math.tan(0.62 * Math.abs(b.steer)) / d.wb, amax * st / Math.max(1, vf * vf)), rT = vf * kap * sg, leanT = cl(Math.atan(vf * rT / G), -T.bikeLean, T.bikeLean), w = d.flick;
      b.lq += (w * w * (leanT - b.lean) - 1.8 * w * b.lq) * h; b.lean += b.lq * h; const byLean = G * Math.tan(cl(b.lean, -1.2, 1.2)) / Math.max(2.5, slow) * (vf < 0 ? -1 : 1), k = ss(1.8, 4.5, slow);
      r = mix(rT, byLean, k); if (slow > 3) { const sa = Math.atan2(vl, slow); r += sa * 2.4 + (b.spin > 1 ? sg * Math.min(1, Math.abs(b.steer) * 1.5) * Math.min(1, b.spin / 7) * T.bikeSlide : 0); }
    } else { r *= Math.exp(-h * 0.7); const lt = b.steer * 0.5; b.lq += (14 * (lt - b.lean) - 6 * b.lq) * h; b.lean += b.lq * h; r += (b.steer * 0.6 - r) * h * 1.2; }
    b.r = r; const need = -d.m * vl / 0.07, side = -N * b.mL / Math.sqrt(1 + b.mL * b.mL), Fl = down ? cl(need - side, -capL, capL) + side : 0; b.slide = down && N > 1 ? Math.max(b.slide * Math.exp(-h * 6), Math.abs(need - side) > capL * 1.05 && slow > 4 ? Math.min(1, Math.abs(vl) / 4) : 0) : b.slide * Math.exp(-h * 3);
    // standing still: a boot on the ground holds it
    let ax = Ff / d.m; if (down && b.thr < 0.06 && !inp.walk && slow < 0.7 && Math.abs(mR) < 0.75) ax = -vf / 0.08;
    // the rider's own weight: over the front or the back, and in the air the nose where you want it
    if (!down) { const tp = cl(b.landAt, -0.75, 0.6) + 0.03 - b.wt * 0.5; tau += d.I * (A * (T.bikeAirHelp * (tp - b.pitch) - 5.2 * b.q) - (1 - A) * b.wt * 5.5); }
    else if (nF <= 1) tau += d.I * (-b.wt * 1.4 - A * ss(lim - 0.3, lim, rel) * (26 * Math.max(0, rel - lim + 0.1) + 7 * Math.max(0, b.q)));   // a dab of back brake, as a rider would
    b.q = cl(b.q + tau / d.I * h, -9, 9); b.pitch += b.q * h; b.yaw = wrap(b.yaw + r * h);
    vf += ax * h; vl += Fl / d.m * h; b.vx = fx * vf + lx * vl; b.vz = fz * vf + lz * vl; b.vy += Fy / d.m * h; b.x += b.vx * h; b.z += b.vz * h; b.y += b.vy * h;
    // the ways it goes wrong
    const over = b.pitch - Math.atan(nR > 0 ? mR : mF), back = b.pitch - Math.max(-0.35, Math.atan(nR > 0 ? mR : mF));   // back: a wheel on the lip of a drop feels the drop's face, which is no slope to have looped out on
    if (down && back > 1.25) return fall(b, 'loop'); if (down && over < -1.05) return fall(b, 'endo');
    if (b.y - env.h(b.x, b.z) < d.hc * 0.42) { if (b.vy < -6 || Math.abs(over) > 0.8) return fall(b, 'hard'); b.y = env.h(b.x, b.z) + d.hc * 0.42; b.vy = Math.max(0, b.vy); }
    if (A < 0.5 && down && Math.abs(vl) > 4.5 && slow > 3 && b.slide > 0.9) fall(b, 'slide');
  }
  /** Back on the ground after was seconds in the air, on a slope m: a clean landing, a rough one, or off you come. */
  function touchdown(b, env, was, m, A) {
    if (was < 0.12) return; const T = env.T, q = 1 / Math.sqrt(1 + m * m), vf = b.vx * Math.sin(b.yaw) + b.vz * Math.cos(b.yaw), hit = (vf * m - b.vy) * q, off = b.pitch - Math.atan(m), s = env.assist > 0.5 ? 1.3 : 1;
    b.land = hit; b.events.push({ land: hit, air: was, off, dist: was * b.v });
    if (hit > T.bikeCrashV * s * b.d.tough) fall(b, 'hard'); else if (off < -0.72 * s) fall(b, 'endo'); else if (off > 0.95 * s) fall(b, 'loop'); else if (hit > T.bikeCrashV * 0.7) b.vx *= 0.9, b.vz *= 0.9;
  }
  const WHY = { loop: 'Looped it out', endo: 'Over the bars', hard: 'Cased it', slide: 'Lost the front', hit: 'Ran into something solid', water: 'Drowned it', bump: 'Knocked off' };
  /** Off you come. The bike slides on by itself; the rider is thrown (dirt.js shows them). */
  function fall(b, why) { if (b.down) return; const v = Math.hypot(b.vx, b.vy, b.vz); b.down = { why, t: 0, v, side: b.lean > 0.02 ? 1 : b.lean < -0.02 ? -1 : why.length % 2 ? 1 : -1, vx: b.vx, vy: b.vy, vz: b.vz }; b.events.push({ crash: why, v }); }
  function tumble(b, env, dt) {
    const o = b.down, g = env.h(b.x, b.z); o.t += dt; b.vy -= G * dt; b.y += b.vy * dt; const floor = g + 0.36 * b.def.scale; if (b.y < floor) { b.y = floor; b.vy = Math.max(0, -b.vy * 0.25); const v = Math.hypot(b.vx, b.vz), k = Math.max(0, 1 - 7.5 * dt / Math.max(0.01, v)); b.vx *= k; b.vz *= k; b.pitch += (Math.atan2(env.h(b.x + Math.sin(b.yaw) * 0.5, b.z + Math.cos(b.yaw) * 0.5) - g, 0.5) - b.pitch) * Math.min(1, dt * 9); }
    b.x += b.vx * dt; b.z += b.vz * dt; b.lean += (o.side * 1.38 - b.lean) * Math.min(1, dt * 5); b.yaw = wrap(b.yaw + b.r * dt); b.r *= Math.exp(-dt * 3); b.spin *= Math.exp(-dt * 2); b.rpm += (0 - b.rpm) * Math.min(1, dt * 2); b.v = Math.hypot(b.vx, b.vz); b.kmh = b.v * 3.6; b.air = 0; b.cF = b.cR = 0; b.thr = b.brk = b.wt = 0; b.steer *= 0.9; return b;
  }
  /** Bumps into something solid at a spot: d metres in, the way out (nx, nz). Returns the speed it hit at. */
  function bump(b, nx, nz, deep, bounce = 0.2) { b.x += nx * deep; b.z += nz * deep; const v = b.vx * nx + b.vz * nz; if (v < 0) { b.vx -= v * nx * (1 + bounce); b.vz -= v * nz * (1 + bounce); return -v; } return 0; }

  // ---- What it costs -----------------------------------------------------------------------------------------------------------
  /** How many points of condition a fall at v m/s takes. */
  const crashWear = (v, d, T) => cl((v - 2) * T.bikeWearK * (1 - d.guard), 0, 45);
  /** The price of putting a bike right. */
  const repairCost = (def, cond, T) => (cond > 99.5 ? 0 : Math.max(T.bikeRepairMin, Math.round((100 - cond) * def.price * T.bikeRepair / 5) * 5));
  /** What a bike brings second hand: its age in km, its state, and half of what is bolted to it. */
  function value(def, P, r, T) {
    let v = def.price * T.bikeSell * (0.55 + 0.45 * r.cond / 100) * Math.max(0.55, 1 - (r.odo || 0) / 1000 * T.bikeKmLoss); for (const k of ['engine', 'susp', 'tyres']) { const p = P[k][r[k]]; if (p) v += p.price * 0.45; } for (const k of Object.keys(r.extras || {})) if (r.extras[k] && P.extras[k]) v += P.extras[k].price * 0.45; return Math.round(v / 10) * 10;
  }

  const api = { G, RIDER, WHY, curve, derive, create, rebuild, place, step, fall, bump, crashWear, repairCost, value, wrap };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.Bikes = api;
})();
