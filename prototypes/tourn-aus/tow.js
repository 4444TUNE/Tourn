// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-26
//
// tow.js: whatever is on the tow ball. The ball itself, a trailer swinging in behind it, the pull it puts on the vehicle, backing
// it up the easy way, and what it catches on. marine.js tows boats with it and touring.js tows vans; the rules it runs are
// boats.js's (follow, backSteer, towPull). One trailer at a time. Browser only: it reads the running game's car and world.
const Tow = (() => {
  'use strict';
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), G = 9.81;
  const _v = new THREE.Vector3(), towF = { f: new THREE.Vector3(), at: new THREE.Vector3() }, ball = { x: 0, y: 0, z: 0 }, near = [], seen = {};
  /** The tow ball in the world, and where it is on the body. */
  function ballAt() {
    const d = car.d, up = d.liftH + (d.r - d.shape.tyreR0) - d.cgH; towF.at.set(0, 0.46 + up, -(d.v.dims.length / 2 + 0.1) - d.cgZ);
    _v.copy(towF.at).applyQuaternion(car.quat); ball.x = car.pos.x + _v.x; ball.y = car.pos.y + _v.y; ball.z = car.pos.z + _v.z; return ball;
  }
  /** Puts a trailer on the ball, lying along yaw. */
  function lineUp(t, yaw = Vehicle.yawOf(car)) { ballAt(); t.yaw = yaw; t.x = ball.x - Math.sin(yaw) * t.len; t.z = ball.z - Math.cos(yaw) * t.len; t.v = t.a = 0; t.hx = ball.x; t.hz = ball.z; t.block = null; }
  /** Hitches a trailer standing on its own: it keeps the way it is lying if that is near enough straight. */
  function catchOn(t) { ballAt(); const yaw = Math.atan2(ball.x - t.x, ball.z - t.z), mine = Vehicle.yawOf(car); lineUp(t, Math.abs(Boats.wrap(yaw - mine)) < 0.6 ? yaw : mine); }
  /**
   * One step of what is hitched. t: the trailer (boats.js); o: { kg() all up now, beam (m), ball (share of the weight on the ball),
   * side (N across the trailer at the ball), tail (m from the axle to the back of it, if that is to catch on things too), drag (N of air), name (what to call it), hit(v): it caught on something }. Sets car.towF.
   */
  function step(dt, t, o) {
    const b = ballAt();
    if (Math.hypot(b.x - t.hx, b.z - t.hz) > 6) lineUp(t);   // a tow, a trip or a new day put the vehicle somewhere else
    t.hx = b.x; t.hz = b.z; Boats.follow(t, b.x, b.z, Vehicle.yawOf(car));
    const s = Math.sin(t.yaw), c = Math.cos(t.yaw), v = car.vel.x * s + car.vel.z * c, a = (v - t.v) / dt; t.v = v; t.a += (cl(a, -12, 12) - t.a) * Math.min(1, dt / 0.25);
    if (!(t.n++ % 6)) {
      const q = World.sample(t.x, t.z), ground = q.h; t.surf = q.surf; t.water = Math.max(0, World.waterAt(t.x, t.z) - ground); t.soft = q.surf === 'sand' || q.surf === 'mud' || q.surf === 'wetsand' ? 1 : q.surf === 'bitumen' || q.surf === 'ramp' ? 0 : 0.3; t.slope = (b.y - 0.46 - ground) / t.len;
      // a tree, a post or a wall it has caught on
      t.block = null; World.collidersNear(t.x, t.z, near); const R = o.beam * 0.42 + 0.1, tl = o.tail ? o.tail - o.beam * 0.42 : 0, bx = t.x - s * tl, bz = t.z - c * tl;
      for (const k of near.concat(extraColliders)) if (k.kind !== 'stone' && k.kind !== 'boat') { let g = Boats.gapTo(k, t.x, t.z); if (tl) { const q = Boats.gapTo(k, bx, bz); if (q.d < g.d) g = q; } if (g.d < R) { t.block = { x: g.x, z: g.z }; if (!seen.caught && Math.abs(v) > 0.5) { seen.caught = 1; msg('The ' + (o.name || 'trailer') + ' has caught on something. Go back the way you came and swing wider.', 'warn', 6); if (o.hit) o.hit(Math.abs(v)); } break; } }
      if (!t.block) seen.caught = 0;
    }
    const kg = o.kg(), F = Boats.towPull(kg, t.a, t.slope, v, t.soft, t.water, tune) - (o.drag || 0), S = o.side || 0;
    towF.f.set(s * F + c * S, -kg * (o.ball === undefined ? 0.07 : o.ball) * G, c * F - s * S);
    if (t.block) { const vn = car.vel.x * t.block.x + car.vel.z * t.block.z; if (vn < 0) { const k = Math.min(-vn * 26000, car.d.mass * 22); towF.f.x += t.block.x * k; towF.f.z += t.block.z * k; } }
    if (t.jack && car.fwdSpeed < -0.2) { towF.f.x -= Math.sin(Vehicle.yawOf(car)) * car.fwdSpeed * 9000; towF.f.z -= Math.cos(Vehicle.yawOf(car)) * car.fwdSpeed * 9000; if (!seen.jack) { seen.jack = 1; msg('Folded right up. Pull forward to straighten it out.', 'warn', 5); } } else if (!t.jack) seen.jack = 0;
    car.towF = towF;
  }
  const ped = { up: 0, down: 0, v: 0, on: false };
  /** The pedals while backing a trailer at walking pace (backHelp); ped.on says that is what is happening. */
  function pedals(up, down) {
    ped.up = up; ped.down = down; ped.on = false; if (!tune.backHelp || !(car.gear < 0) || up > 0.1) return ped;
    const v = -car.fwdSpeed * 3.6, over = v - tune.backMaxKmh; ped.v = v; ped.on = true;
    ped.down = down * cl(-over / 2, 0, 1); if (over > 0) ped.up = Math.min(0.7, over / 6); return ped;
  }
  /** The wheel for the vehicle while towing: backing up, you steer the trailer and it works out the rest. */
  function steer(t, want) { return !tune.backHelp || !(car.gear < 0 || car.fwdSpeed < -0.3) ? want : Boats.backSteer(t, want, car.d.v.wheelbase, tune.steerMaxDeg * Math.PI / 180); }
  const coupling = t => ({ x: t.x + Math.sin(t.yaw) * t.len, z: t.z + Math.cos(t.yaw) * t.len });
  /** What is on the ball now: 'boat', 'van' or null. */
  const hauling = () => (Marine.towing() ? 'boat' : Touring.towing() ? 'van' : null);
  /** Why nothing can go on the ball, or '' when it is free. */
  const why = () => { const h = hauling(); return h ? 'There is a ' + (h === 'van' ? 'van' : 'boat trailer') + ' on the back already: unhitch it first.' : Dirt.racked ? 'The bike rack is in the way: lift the bike off first.' : ''; };
  return { ball, ballAt, lineUp, catchOn, step, pedals, steer, coupling, hauling, why };
})();
if (typeof window !== 'undefined') window.Tow = Tow;
