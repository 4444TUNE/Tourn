// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-18
//
// Roos: mobs of red kangaroos that graze off the track, mostly at dusk and dawn, a few all night and almost
// none at midday. Each roo is plain data stepped in real seconds: it grazes, hops a few metres, stands up
// when a car comes, then flees, bolts across in front of it, or freezes in its headlights. A roo the car's
// front runs into above a closing speed is struck: the caller turns that into damage and a sound.
// This file touches no page, no world and no physics. The caller passes an env with ok(x, z) (can a roo
// stand there) and path(mob, x0, z0, x1, z1) (a walkable route, from Recast in the game, or null for a
// straight line), and the car as a position, a unit heading, a speed and its lights. It owns its own random
// stream (state.r), so the same seed and inputs give the same roos. Tested in tests/wildlife.test.js.
'use strict';

window.Wildlife = (() => {
  /** One step of mulberry32 on the state's own seed; returns 0..1. */
  function roll(s) {
    s.r = (s.r + 0x6D2B79F5) | 0;
    let t = Math.imul(s.r ^ (s.r >>> 15), s.r | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
  /** The signed gap from hour b to hour a on a 24 h clock, -12..12. */
  const hdiff = (a, b) => ((((a - b) % 24) + 36) % 24) - 12;

  /**
   * How busy the roos are, 0..1, at a game hour (any number: it wraps at 24). Peaks of 1 at rooDawnPeak and
   * rooDuskPeak, rooNight through the night, rooDay in the middle of the day. t: the tuning values.
   */
  function activity(hour, t) {
    const d = ((hour % 24) + 24) % 24;
    const night = d >= 12 ? smooth(19, 20.5, d) : 1 - smooth(4.5, 6, d);
    const base = t.rooDay + (t.rooNight - t.rooDay) * night;
    const peak = (c) => Math.exp(-Math.pow(hdiff(d, c) / t.rooPeakW, 2));
    return Math.max(base, peak(t.rooDawnPeak), peak(t.rooDuskPeak));
  }

  /** A new, empty bush: no roos yet. */
  function create(seed) { return { r: (seed ^ 0x2007) | 0, roos: [], next: 1, mob: 0, spawnT: 0, hits: 0 }; }

  /** The ids of the mobs that still have a roo, so the caller can let go of their navmesh patches. */
  function mobs(s) { const out = []; for (const r of s.roos) if (out.indexOf(r.mob) < 0) out.push(r.mob); return out; }

  /** The car in its own frame: f metres ahead of its centre, side metres to its right. */
  function local(car, x, z) {
    const dx = x - car.x, dz = z - car.z;
    return { f: dx * car.fx + dz * car.fz, side: dx * car.fz - dz * car.fx, d: Math.hypot(dx, dz) };
  }

  /** Sends a roo along a route to (tx, tz) at speed v: Recast's path if the env gives one, else straight. */
  function go(s, r, tx, tz, v, st, env, straight) {
    const p = !straight && env && env.path ? env.path(r.mob, r.x, r.z, tx, tz) : null;
    r.path = p && p.length ? p.map(q => [q[0], q[1]]) : [[tx, tz]];
    r.pi = 0; r.v = v; r.st = st;
  }

  /** Moves a roo along its path. Returns true when it has arrived. */
  function follow(r, dt) {
    if (!r.path || r.pi >= r.path.length) { r.v = 0; return true; }
    r.sp += clamp(r.v - r.sp, -14 * dt, 10 * dt);
    let left = r.sp * dt;
    while (r.pi < r.path.length) {
      const q = r.path[r.pi], dx = q[0] - r.x, dz = q[1] - r.z, d = Math.hypot(dx, dz);
      if (d > 1e-6) r.yaw = Math.atan2(dx, dz);
      if (d > left) { r.x += dx / d * left; r.z += dz / d * left; break; }
      r.x = q[0]; r.z = q[1]; left -= d; r.pi++;
    }
    if (r.pi >= r.path.length) { r.v = 0; return true; }
    return false;
  }

  /** Puts a mob of 1 to 3 roos down off to one side of the car's way, rooSpawnMin to rooSpawnMax away. */
  function spawn(s, car, env, t, room) {
    if (room <= 0) return 0;
    const head = Math.atan2(car.fx, car.fz);
    for (let tries = 0; tries < 4; tries++) {
      const u = roll(s), ang = head + (u < 0.75 ? (roll(s) - 0.5) * 1.6 : (roll(s) - 0.5) * 2 * Math.PI);
      const dist = t.rooSpawnMin + roll(s) * (t.rooSpawnMax - t.rooSpawnMin);
      const x = car.x + Math.sin(ang) * dist, z = car.z + Math.cos(ang) * dist;
      if (env && env.ok && !env.ok(x, z)) continue;
      const n = Math.min(room, 1 + Math.floor(roll(s) * 3)), mob = ++s.mob;
      for (let i = 0; i < n; i++) {
        let rx = x + (roll(s) - 0.5) * 7, rz = z + (roll(s) - 0.5) * 7;
        if (env && env.ok && !env.ok(rx, rz)) { rx = x; rz = z; }
        s.roos.push({ id: s.next++, mob, x: rx, z: rz, yaw: roll(s) * 2 * Math.PI, st: 'graze', t: 1 + roll(s) * 5, path: null, pi: 0,
          v: 0, sp: 0, vx: 0, vz: 0, ph: 0, sc: 0.85 + roll(s) * 0.25, calm: 0, lf: null });
      }
      return n;
    }
    return 0;
  }

  /** Stands a roo up facing the car; the rest of its mob follow it a moment later. */
  function alert(s, r, t) {
    for (const o of s.roos) {
      if (o.mob !== r.mob || o.calm > 0 || (o.st !== 'graze' && o.st !== 'hop')) continue;
      o.st = 'alert'; o.t = 0.4 + roll(s) * 0.8 + (o === r ? 0 : 0.25); o.v = 0;
    }
  }

  /** What an alerted roo does when it has looked: freeze in the lights, bolt across, or flee. */
  function decide(s, r, car, env, t) {
    const L = local(car, r.x, r.z);
    const lit = car.lights && L.f > 0 && L.f < 70 && Math.abs(L.side) < 2.5 + L.f * 0.12;
    if (lit && roll(s) < t.rooFreezeChance) { r.st = 'freeze'; r.t = 1.5 + roll(s) * 2.5; r.v = 0; return; }
    if (car.speed > t.rooCrossSpeed && L.f > 8 && Math.abs(L.side) < 30 && roll(s) < t.rooCrossChance) {
      // across the car's line, a little ahead of where it is now: the car may meet it there
      const sgn = L.side >= 0 ? -1 : 1, fa = L.f * 0.7, sa = sgn * (Math.abs(L.side) + 8 + roll(s) * 6);
      const tx = car.x + car.fx * fa + car.fz * sa, tz = car.z + car.fz * fa - car.fx * sa;
      go(s, r, tx, tz, t.rooFleeSpeed * 1.1, 'cross', env, true);
      return;
    }
    flee(s, r, car, env, t);
  }

  /** Hops away from the car, 25 to 45 m, along a walkable route. */
  function flee(s, r, car, env, t) {
    const dx = r.x - car.x, dz = r.z - car.z, d = Math.hypot(dx, dz) || 1;
    const a = Math.atan2(dx / d, dz / d) + (roll(s) - 0.5) * 1.0, k = 25 + roll(s) * 20;
    go(s, r, r.x + Math.sin(a) * k, r.z + Math.cos(a) * k, t.rooFleeSpeed, 'flee', env, false);
  }

  /**
   * Advances the bush by dt real seconds and returns the roos struck this step: [{ id, mob, rel, side, x, z }],
   * rel being the closing speed in m/s. ctx: { hour, density (0..1, how many roos this country holds),
   * car: { x, z, fx, fz (unit heading), speed (m/s, forward +), lights, front (m from centre to the bar),
   * halfW (m) }, env: { ok(x, z), path(mob, x0, z0, x1, z1) } }. t: the tuning values.
   */
  function step(s, dt, ctx, t) {
    const car = ctx.car, env = ctx.env, hits = [];
    // spawn towards the number the hour and the country hold
    s.spawnT -= dt;
    if (s.spawnT <= 0) {
      s.spawnT = t.rooSpawnEvery;
      const want = Math.round(t.rooMax * activity(ctx.hour, t) * clamp(ctx.density == null ? 1 : ctx.density, 0, 1));
      const live = s.roos.filter(r => r.st !== 'dead').length;
      if (live < want && s.roos.length < t.rooMax) spawn(s, car, env, t, Math.min(want - live, t.rooMax - s.roos.length));
    }
    for (let i = s.roos.length - 1; i >= 0; i--) {
      const r = s.roos[i];
      let L = local(car, r.x, r.z);
      if (L.d > t.rooDespawn) { s.roos.splice(i, 1); continue; }
      r.calm = Math.max(0, r.calm - dt);
      const near = r.calm <= 0 && L.d < t.rooAlert && (Math.abs(car.speed) > 1.5 || L.d < t.rooAlert * 0.4);
      switch (r.st) {
        case 'dead':
          r.sp = Math.max(0, r.sp - 9 * dt); r.x += Math.sin(r.yaw) * r.sp * dt; r.z += Math.cos(r.yaw) * r.sp * dt;
          break;
        case 'graze':
          r.sp = Math.max(0, r.sp - 10 * dt);
          if (near) { alert(s, r, t); break; }
          r.t -= dt;
          if (r.t <= 0) {
            const a = roll(s) * 2 * Math.PI, k = 5 + roll(s) * 10;
            const tx = r.x + Math.sin(a) * k, tz = r.z + Math.cos(a) * k;
            if (!env || !env.ok || env.ok(tx, tz)) go(s, r, tx, tz, t.rooHopSpeed, 'hop', env, false);
            else r.t = 1 + roll(s) * 3;
          }
          break;
        case 'hop':
          if (near) { alert(s, r, t); break; }
          if (follow(r, dt)) { r.st = 'graze'; r.t = 2 + roll(s) * 6; }
          break;
        case 'alert':
          r.sp = Math.max(0, r.sp - 12 * dt); r.yaw = Math.atan2(car.x - r.x, car.z - r.z);
          r.t -= dt;
          if (r.t <= 0) decide(s, r, car, env, t);
          break;
        case 'freeze':
          r.sp = 0; r.yaw = Math.atan2(car.x - r.x, car.z - r.z);
          r.t -= dt;
          if (r.t <= 0 || (L.d < 7 && Math.abs(car.speed) < 3)) flee(s, r, car, env, t);
          break;
        case 'cross': case 'flee':
          if (follow(r, dt)) { r.st = 'graze'; r.t = 3 + roll(s) * 5; r.calm = t.rooCalmSec; }
          break;
      }
      if (r.st !== 'dead' && r.st !== 'hop' && r.st !== 'cross' && r.st !== 'flee') r.v = 0;
      r.vx = Math.sin(r.yaw) * r.sp; r.vz = Math.cos(r.yaw) * r.sp;
      // the hop: one cycle a bound, faster when running; a roo that stops finishes the bound it is in
      if (r.sp > 0.3 || r.ph > 0) {
        r.ph += dt * (1.4 + 0.06 * r.sp);
        if (r.ph >= 1) r.ph = r.sp > 0.3 ? r.ph - 1 : 0;
      }
      // the strike: in the box ahead of the bar, or passed through it since the last step
      if (r.st === 'dead') { r.lf = null; continue; }
      L = local(car, r.x, r.z);
      const hw = car.halfW + 0.3, inSide = Math.abs(L.side) < hw;
      const inBox = inSide && L.f > car.front - 0.5 && L.f < car.front + 0.7;
      const swept = inSide && r.lf != null && r.lf >= car.front + 0.7 && L.f < car.front - 0.5;
      r.lf = L.f;
      if (!inBox && !swept) continue;
      const rel = car.speed - (r.vx * car.fx + r.vz * car.fz);
      if (rel >= t.rooHitMin) {
        r.st = 'dead'; r.t = 0; r.path = null; r.v = 0; r.sp = rel * 0.5; r.yaw = Math.atan2(car.fx, car.fz); r.lf = null; r.ph = 0;
        s.hits++;
        hits.push({ id: r.id, mob: r.mob, rel, side: L.side, x: r.x, z: r.z });
      } else if (r.st !== 'flee') flee(s, r, car, env, t);
    }
    return hits;
  }
  /** Puts one grazing roo at (x, z) in a mob of its own, or in `mob` (a test, or a probe). Returns it. */
  function place(s, x, z, mob) {
    const r = { id: s.next++, mob: mob || ++s.mob, x, z, yaw: 0, st: 'graze', t: 30, path: null, pi: 0, v: 0, sp: 0, vx: 0, vz: 0, ph: 0, sc: 1, calm: 0, lf: null };
    s.roos.push(r);
    return r;
  }
  return { create, step, activity, mobs, local, place, roll };
})();
