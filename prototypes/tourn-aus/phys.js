// PROTOTYPE - NOT FOR PRODUCTION
// Rigid-body physics for the wagon on Jolt Physics (vendor/jolt.js: JoltPhysics.js, MIT, Jorrit Rouwe).
// Jolt owns the wagon's body: it integrates it and collides the chassis, bumpers and cabin with the
// ground, boulders, trees and buildings, so you can drag a bumper down a washout, sit it on a rock or
// roll it. Each wheel also sweeps a tyre-sized sphere down its strut against the boulders and rock
// steps, so a tyre meets the edge of a rock and climbs it instead of reading one height under its
// centre. The springs, tyres, drivetrain, sand and water stay the game's own model (vehicle.js),
// which hands this module a total force and torque each substep. World coordinates throughout.
'use strict';

const Phys = (() => {
  let J = null, iface = null, sys = null, bi = null, npq = null;
  const L_OBST = 0, L_MOVING = 1, L_GROUND = 2;   // obstacles (rocks, trees, buildings), the wagon, the ground patch
  const UD_ROCK = 1, UD_BUILDING = 2, UD_GROUND = 3, UD_TREE = 4, UD_POLE = 5;  // body user data: what a contact was with
  const KIND = { [UD_ROCK]: 'rock', [UD_BUILDING]: 'building', [UD_GROUND]: 'ground', [UD_TREE]: 'tree', [UD_POLE]: 'pole' };
  const stats = { ready: false, error: '', patches: 0, lastPatchMs: 0, statics: 0, casts: 0, stepMs: 0, origins: 0 };
  // The physics origin. Jolt works in 32-bit floats, which step 0.25 m apart two thousand km out, so it only ever sees
  // positions near this point: subtracted on the way in, added back on the way out. It follows the wagon (recentre).
  const po = { x: 0, z: 0 };
  const cars = new Set();      // wagons with a Jolt body, moved with the origin
  let tmp = null;
  const statics = new Map();   // collider object -> BodyID
  const patch = { id: null, cx: 1e9, cz: 1e9, N: 0, sp: 0, next: null };
  const hits = new Map();      // body index -> accumulator of this step's contacts on the wagon
  // Jolt hands back a BodyID by value in one shared scratch slot, so keep a copy of each, and free it.
  const keep = id => new J.BodyID(id.GetIndexAndSequenceNumber());
  const drop = id => { bi.RemoveBody(id); bi.DestroyBody(id); J.destroy(id); };

  /** Loads the wasm and builds the physics system. Resolves false (the classic sim carries on) if it cannot. */
  async function init() {
    try {
      if (typeof window.Jolt !== 'function') throw new Error('vendor/jolt.js is not loaded');
      J = await window.Jolt();
      const settings = new J.JoltSettings();
      const pairs = new J.ObjectLayerPairFilterTable(3);
      pairs.EnableCollision(L_OBST, L_MOVING); pairs.EnableCollision(L_GROUND, L_MOVING); pairs.EnableCollision(L_MOVING, L_MOVING);
      const bpStatic = new J.BroadPhaseLayer(0), bpMoving = new J.BroadPhaseLayer(1);
      const bpi = new J.BroadPhaseLayerInterfaceTable(3, 2);
      bpi.MapObjectToBroadPhaseLayer(L_OBST, bpStatic); bpi.MapObjectToBroadPhaseLayer(L_GROUND, bpStatic); bpi.MapObjectToBroadPhaseLayer(L_MOVING, bpMoving);
      settings.mObjectLayerPairFilter = pairs; settings.mBroadPhaseLayerInterface = bpi;
      settings.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(settings.mBroadPhaseLayerInterface, 2, settings.mObjectLayerPairFilter, 3);
      iface = new J.JoltInterface(settings); J.destroy(settings);
      sys = iface.GetPhysicsSystem(); bi = sys.GetBodyInterface(); npq = sys.GetNarrowPhaseQuery();
      sys.SetGravity(new J.Vec3(0, -9.81, 0));
      const cs = new J.ShapeCastSettings(); cs.mReturnDeepestPoint = true;
      tmp = {
        v: new J.Vec3(0, 0, 0), v2: new J.Vec3(0, 0, 0), r: new J.RVec3(0, 0, 0), zero: new J.RVec3(0, 0, 0), q: new J.Quat(0, 0, 0, 1),
        one: new J.Vec3(1, 1, 1), cs, hit: new J.CastShapeClosestHitCollisionCollector(),
        bp: new J.BroadPhaseLayerFilter(), obst: new J.SpecifiedObjectLayerFilter(L_OBST), sf: new J.ShapeFilter(), spheres: new Map(),
      };
      // Contacts on the wagon: how hard it hit and whether it is dragging on something
      const cl = new J.ContactListenerJS();
      cl.OnContactValidate = () => J.ValidateResult_AcceptAllContactsForThisBodyPair;
      const onContact = (b1p, b2p, mp, added) => {
        const b1 = J.wrapPointer(b1p, J.Body), b2 = J.wrapPointer(b2p, J.Body);
        let acc = hits.get(b1.GetID().GetIndex()), me = b1, other = b2;
        if (!acc) { acc = hits.get(b2.GetID().GetIndex()); me = b2; other = b1; }
        if (!acc) return;
        const m = J.wrapPointer(mp, J.ContactManifold), n = m.mWorldSpaceNormal, lv = me.GetLinearVelocity();
        // where it touched (the middle of the contact patch), and the velocity of that point of the wagon (spin counts:
        // a roll lands on the roof fast)
        const np = Math.max(1, Math.min(8, (me === b1 ? m.mRelativeContactPointsOn1 : m.mRelativeContactPointsOn2).size()));
        let px = 0, py = 0, pz = 0;
        for (let i = 0; i < np; i++) { const cp = me === b1 ? m.GetWorldSpaceContactPointOn1(i) : m.GetWorldSpaceContactPointOn2(i); px += cp.GetX() / np; py += cp.GetY() / np; pz += cp.GetZ() / np; }
        const c = me.GetCenterOfMassPosition(), av = me.GetAngularVelocity();
        const rx = px - c.GetX(), ry = py - c.GetY(), rz = pz - c.GetZ(), wx = av.GetX(), wy = av.GetY(), wz = av.GetZ();
        const vx = lv.GetX() + wy * rz - wz * ry, vy = lv.GetY() + wz * rx - wx * rz, vz = lv.GetZ() + wx * ry - wy * rx;
        const vn = Math.abs(vx * n.GetX() + vy * n.GetY() + vz * n.GetZ());
        const ud = other.GetUserData();
        acc.touch = true; acc.pen = Math.max(acc.pen, m.mPenetrationDepth);
        if (ud === UD_GROUND) acc.ground = true;
        if (added && vn > acc.impact) {
          // the normal points from body 1 to body 2: the push on the wagon is against it if the wagon is body 1
          const sg = me === b1 ? -1 : 1;
          acc.impact = vn; acc.kind = KIND[ud] || 'something';
          acc.px = px + po.x; acc.py = py; acc.pz = pz + po.z; acc.nx = sg * n.GetX(); acc.ny = sg * n.GetY(); acc.nz = sg * n.GetZ();
        }
      };
      cl.OnContactAdded = (a, b, m) => onContact(a, b, m, true);
      cl.OnContactPersisted = (a, b, m) => onContact(a, b, m, false);
      cl.OnContactRemoved = () => {};
      sys.SetContactListener(cl);
      stats.ready = true;
      return true;
    } catch (e) { stats.error = e.message || String(e); stats.ready = false; return false; }
  }

  // ---- Ground: a heightfield patch around the wagon, built ahead of it a few rows a frame ---------------
  function startPatch(cx, cz) {
    const N = Math.max(16, Math.round(tune.joltPatchSamples / 8) * 8), sp = tune.joltPatchSpacing, half = (N - 1) * sp / 2;
    cx = Math.round(cx / sp) * sp; cz = Math.round(cz / sp) * sp;
    patch.next = { N, sp, cx, cz, x0: cx - half, z0: cz - half, row: 0, h: new Float32Array(N * N), ms: 0 };
  }
  function fillRows(n) {
    const p = patch.next, t0 = performance.now();
    for (let k = 0; k < n && p.row < p.N; k++, p.row++) {
      const z = p.z0 + p.row * p.sp, o = p.row * p.N;
      for (let i = 0; i < p.N; i++) p.h[o + i] = World.height(p.x0 + i * p.sp, z);
    }
    p.ms += performance.now() - t0;
    return p.row >= p.N;
  }
  function swapPatch() {
    const p = patch.next, t0 = performance.now(), NN = p.N * p.N;
    const hs = new J.HeightFieldShapeSettings();
    tmp.v.Set(p.x0 - po.x, 0, p.z0 - po.z); hs.mOffset = tmp.v; tmp.v.Set(p.sp, 1, p.sp); hs.mScale = tmp.v;
    hs.mSampleCount = p.N; hs.mBlockSize = 4;
    hs.mHeightSamples.resize(NN);
    new Float32Array(J.HEAPF32.buffer, J.getPointer(hs.mHeightSamples.data()), NN).set(p.h);
    const res = hs.Create();
    if (res.HasError()) { stats.error = 'heightfield: ' + res.GetError().c_str(); J.destroy(hs); patch.next = null; return; }
    const bcs = new J.BodyCreationSettings(res.Get(), tmp.zero, tmp.q, J.EMotionType_Static, L_GROUND);
    bcs.mFriction = 0.7; bcs.mUserData = UD_GROUND;
    const id = keep(bi.CreateAndAddBody(bcs, J.EActivation_DontActivate));
    J.destroy(bcs); J.destroy(hs);
    if (patch.id) drop(patch.id);
    patch.id = id; patch.cx = p.cx; patch.cz = p.cz; patch.N = p.N; patch.sp = p.sp; patch.next = null;
    stats.patches++; stats.lastPatchMs = p.ms + performance.now() - t0;
  }
  /** Keeps a patch of ground under the wagon. A new one starts ahead of it once it drifts off-centre and
   *  is built a few rows a frame; `now` builds it at once (after a tow or a placement). */
  function groundAround(x, z, vx, vz, now) {
    const half = (patch.N - 1) * patch.sp / 2, off = Math.max(Math.abs(x - patch.cx), Math.abs(z - patch.cz));
    if (now || !patch.id) { startPatch(x, z); fillRows(1e9); swapPatch(); return; }
    if (!patch.next && off > half * 0.25) {
      const lead = Math.min(half * 0.3, Math.hypot(vx, vz) * 1.2), sp = Math.hypot(vx, vz) || 1;
      startPatch(x + vx / sp * lead, z + vz / sp * lead);
    }
    if (patch.next) {
      const urgent = off > half * 0.45;
      if (fillRows(urgent ? 1e9 : tune.joltPatchRowsPerFrame)) swapPatch();
    }
  }

  // ---- Boulders, trees and buildings near the wagon as static bodies -----------------------------------
  /** The boulder's convex hull, from whatever geometry the world is drawing boulders with. */
  const hulls = new Map();   // rock geometry -> its convex hull (one per rock shape, shared by every rock of it)
  function hullOf(g) {
    if (!g) return null;
    if (hulls.has(g)) return hulls.get(g);
    const pos = g.attributes.position, hs = new J.ConvexHullShapeSettings(), stride = Math.max(1, Math.floor(pos.count / 600));
    for (let i = 0; i < pos.count; i += stride) { tmp.v.Set(pos.getX(i), pos.getY(i), pos.getZ(i)); hs.mPoints.push_back(tmp.v); }
    hs.mMaxConvexRadius = 0.03;
    const res = hs.Create();
    if (res.HasError()) { J.destroy(hs); hulls.set(g, null); return null; }
    const h = res.Get(); h.AddRef(); J.destroy(hs); hulls.set(g, h);
    return h;
  }
  function boulderHull() { return hullOf(World.vegGeo && World.vegGeo.boulder); }
  const _seen = new Set();
  let lastHull = null;
  /** Keeps a static body for each solid thing in `list` ({x, z, r, kind, y?, sc?, yaw?}); drops the rest. */
  function syncStatics(list) {
    _seen.clear();
    const hull = boulderHull();
    if (hull !== lastHull) {      // the boulder model arrived: rebuild the rocks with it
      for (const [c, id] of statics) if (c.kind === 'rock' || c.kind === 'stone') { drop(id); statics.delete(c); }
      lastHull = hull;
    }
    for (const c of list) {
      const rocky = c.kind === 'rock' || c.kind === 'stone';
      if (!rocky && c.kind !== 'tree' && c.kind !== 'building' && c.kind !== 'pole') continue;
      _seen.add(c);
      if (statics.has(c)) continue;
      const h = c.y !== undefined ? c.y : c.y0 !== undefined ? c.y0 : World.height(c.x, c.z);
      let shape, y = h, settings = null;
      const rh = rocky && c.sc ? (c.v !== undefined && World.vegGeo.rocks ? hullOf(World.vegGeo.rocks[c.v]) : hull) : null;
      if (rh) {
        tmp.v.Set(c.sc, c.sc, c.sc);
        shape = new J.ScaledShape(rh, tmp.v);
        if (c.q) tmp.q.Set(c.q[0], c.q[1], c.q[2], c.q[3]);
        else { const yaw = c.yaw || 0; tmp.q.Set(0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)); }
      } else if (rocky) { const R = c.r * 1.02; settings = new J.SphereShapeSettings(R); y = h + c.r * 1.06 - R; }
      else if (c.box) {   // a town's building: a box turned to its street grid, from below its lowest corner to its roof
        tmp.v.Set(c.box[0], c.box[1], c.box[2]); settings = new J.BoxShapeSettings(tmp.v, 0.05);
        y = (c.y0 !== undefined ? c.y0 : h - 0.5) + c.box[1];
        const yaw = c.yaw || 0; tmp.q.Set(0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2));
      }
      else { const hh = c.kind === 'tree' ? 3 : c.kind === 'pole' ? 4 : 2.5; settings = new J.CylinderShapeSettings(hh, c.r, 0.05); y = h + hh - 0.4; }   // a street light: a 0.16 m post
      if (settings) shape = settings.Create().Get();
      tmp.r.Set(c.x - po.x, y, c.z - po.z);
      const bcs = new J.BodyCreationSettings(shape, tmp.r, tmp.q, J.EMotionType_Static, L_OBST);
      tmp.q.Set(0, 0, 0, 1);
      bcs.mFriction = rocky ? 0.95 : 0.5; bcs.mUserData = rocky ? UD_ROCK : c.kind === 'tree' ? UD_TREE : c.kind === 'pole' ? UD_POLE : UD_BUILDING;
      statics.set(c, keep(bi.CreateAndAddBody(bcs, J.EActivation_DontActivate)));
      J.destroy(bcs); if (settings) J.destroy(settings);
    }
    for (const [c, id] of statics) if (!_seen.has(c)) { drop(id); statics.delete(c); }
    stats.statics = statics.size;
  }

  /** Extra static solids a feature registers itself (rock steps, ledges, logs). f: {shape: 'box'|'sphere'|'hull',
   *  x, y, z, hx, hy, hz | r | points:[[x,y,z]...], yaw, pitch, roll, friction}. Returns false if Jolt is off. */
  const features = new Map();
  function addFeature(key, f) {
    if (!stats.ready) return false;
    if (features.has(key)) return true;
    let settings;
    if (f.shape === 'sphere') settings = new J.SphereShapeSettings(f.r);
    else if (f.shape === 'hull') { settings = new J.ConvexHullShapeSettings(); for (const p of f.points) { tmp.v.Set(p[0], p[1], p[2]); settings.mPoints.push_back(tmp.v); } settings.mMaxConvexRadius = 0.03; }
    else { tmp.v.Set(f.hx, f.hy, f.hz); settings = new J.BoxShapeSettings(tmp.v, Math.min(0.05, f.hx, f.hy, f.hz) * 0.5); }
    const res = settings.Create(); if (res.HasError()) { J.destroy(settings); return false; }
    const e = new THREE.Quaternion().setFromEuler(new THREE.Euler(f.pitch || 0, f.yaw || 0, f.roll || 0, 'YXZ'));
    tmp.r.Set(f.x - po.x, f.y, f.z - po.z); tmp.q.Set(e.x, e.y, e.z, e.w);
    const bcs = new J.BodyCreationSettings(res.Get(), tmp.r, tmp.q, J.EMotionType_Static, L_OBST);
    tmp.q.Set(0, 0, 0, 1);
    bcs.mFriction = f.friction || 0.95; bcs.mUserData = UD_ROCK;
    features.set(key, keep(bi.CreateAndAddBody(bcs, J.EActivation_DontActivate))); J.destroy(bcs); J.destroy(settings);
    return true;
  }
  function removeFeature(key) { const id = features.get(key); if (id) { drop(id); features.delete(key); } }

  // ---- The wagon's body --------------------------------------------------------------------------------
  /** Builds the chassis from boxes placed relative to the centre of gravity the sim uses, and adds it. */
  function addCar(car) {
    if (car.jb) removeCar(car);
    const d = car.d, v = d.v, L = v.dims.length, lift = d.liftH, cgZ = d.cgZ;
    // heights above the ground at rest (stock), lifted by the kit and the tyres, in the CG's frame
    const up = lift + (d.r - 0.394) - d.cgH, belly = 0.30 + up, sill = 0.44 + up, bumpF = 0.54 + up, bumpR = 0.50 + up;
    const belt = 0.95 + lift - d.cgH, roof = 1.86 + lift - d.cgH;
    const zF = v.wheelbase / 2 - cgZ, zR = -v.wheelbase / 2 - cgZ, zNose = L / 2 - 0.06 - cgZ, zTail = -(L / 2 - 0.06) - cgZ;
    const comp = new J.StaticCompoundShapeSettings();
    const box = (hx, hy, hz, x, y, z) => { tmp.v.Set(hx, hy, hz); const b = new J.BoxShapeSettings(tmp.v, 0.05); tmp.v2.Set(x, y, z); comp.AddShape(tmp.v2, tmp.q, b, 0); };
    const span = (y0, y1, z0, z1, hx) => box(hx, (y1 - y0) / 2, (z1 - z0) / 2, 0, (y0 + y1) / 2, (z0 + z1) / 2);
    span(belly, belly + 0.2, zR + 0.25, zF - 0.25, 0.42);   // rails, floor pan and transfer case between the axles
    span(sill, belt, zR, zF, 0.86);                         // sills to the belt line between the axles
    span(bumpF, belt, zF, zNose, 0.86);                     // front overhang: bar and bumper (approach angle)
    span(bumpR, belt, zTail, zR, 0.86);                     // rear overhang: bar and spare (departure angle)
    span(belt, roof, -cgZ - 1.6, -cgZ + 1.0, 0.78);         // cabin and roof
    const inner = comp.Create().Get(), com = inner.GetCenterOfMass();
    tmp.v.Set(-com.GetX(), -com.GetY(), -com.GetZ());
    const off = new J.OffsetCenterOfMassShapeSettings(tmp.v, comp);                                // centre of mass on the sim's CG
    recentre(car.pos.x, car.pos.z);
    tmp.r.Set(car.pos.x - po.x, car.pos.y, car.pos.z - po.z); tmp.q.Set(car.quat.x, car.quat.y, car.quat.z, car.quat.w);
    const bcs = new J.BodyCreationSettings(off.Create().Get(), tmp.r, tmp.q, J.EMotionType_Dynamic, L_MOVING);
    tmp.q.Set(0, 0, 0, 1);
    bcs.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia;
    bcs.mMassPropertiesOverride.mMass = d.mass;
    bcs.mAllowSleeping = false; bcs.mFriction = 0.45; bcs.mRestitution = 0; bcs.mLinearDamping = 0; bcs.mAngularDamping = 0.15;
    bcs.mGravityFactor = 0;   // the sim adds gravity with the rest of its forces
    bcs.mMotionQuality = J.EMotionQuality_LinearCast;
    const body = bi.CreateBody(bcs); J.destroy(bcs); J.destroy(off);
    const id = keep(body.GetID());
    bi.AddBody(id, J.EActivation_Activate);
    tmp.v.Set(car.vel.x, car.vel.y, car.vel.z); tmp.v2.Set(car.angVel.x, car.angVel.y, car.angVel.z);
    bi.SetLinearAndAngularVelocity(id, tmp.v, tmp.v2);
    const acc = { touch: false, ground: false, pen: 0, impact: 0, kind: '', px: 0, py: 0, pz: 0, nx: 0, ny: 0, nz: 0 };
    hits.set(id.GetIndex(), acc);
    car.jb = {
      body, id, acc, filter: new J.IgnoreSingleBodyFilter(id),
      pos: car.pos.clone(), quat: car.quat.clone(), vel: car.vel.clone(), ang: car.angVel.clone(),
    };
    cars.add(car);
    groundAround(car.pos.x, car.pos.z, 0, 0, true);
  }
  function removeCar(car) {
    const jb = car.jb; if (!jb) return;
    hits.delete(jb.id.GetIndex()); J.destroy(jb.filter); drop(jb.id); car.jb = null; cars.delete(car);
  }
  /** Moves the physics origin to the wagon once it is physOriginRecentre metres away:
   *  every body slides by the same step, so nothing in the world moves; only the numbers Jolt keeps stay small. */
  function recentre(x, z) {
    const R = tune.physOriginRecentre;
    if (!(R > 0)) return;                                  // 0: no shifting, Jolt keeps the world's own numbers
    if (Math.abs(x - po.x) <= R && Math.abs(z - po.z) <= R) return;
    const nx = Math.round(x / 64) * 64, nz = Math.round(z / 64) * 64, dx = nx - po.x, dz = nz - po.z;
    const move = (id, act) => { const p = bi.GetPosition(id); tmp.r.Set(p.GetX() - dx, p.GetY(), p.GetZ() - dz); bi.SetPosition(id, tmp.r, act ? J.EActivation_Activate : J.EActivation_DontActivate); };
    for (const id of statics.values()) move(id, false);
    for (const id of features.values()) move(id, false);
    if (patch.id) move(patch.id, false);
    for (const c of cars) move(c.jb.id, true);
    po.x = nx; po.z = nz; stats.origins++;
  }
  /** Start of a frame: if the game moved the wagon itself (a tow, a placement, a push), tell Jolt; keep the
   *  ground built under it; clear the contact record. */
  function syncIn(car) {
    const jb = car.jb;
    const moved = jb.pos.distanceToSquared(car.pos) > 1e-10 || Math.abs(jb.quat.dot(car.quat)) < 0.9999999;
    const pushed = jb.vel.distanceToSquared(car.vel) > 1e-10 || jb.ang.distanceToSquared(car.angVel) > 1e-10;
    const jump = jb.pos.distanceToSquared(car.pos) > 25;
    recentre(car.pos.x, car.pos.z);
    if (moved) {
      tmp.r.Set(car.pos.x - po.x, car.pos.y, car.pos.z - po.z); tmp.q.Set(car.quat.x, car.quat.y, car.quat.z, car.quat.w);
      bi.SetPositionAndRotation(jb.id, tmp.r, tmp.q, J.EActivation_Activate); tmp.q.Set(0, 0, 0, 1);
    }
    if (moved || pushed) {
      tmp.v.Set(car.vel.x, car.vel.y, car.vel.z); tmp.v2.Set(car.angVel.x, car.angVel.y, car.angVel.z);
      bi.SetLinearAndAngularVelocity(jb.id, tmp.v, tmp.v2);
    }
    groundAround(car.pos.x, car.pos.z, car.vel.x, car.vel.z, jump);
    const a = jb.acc; a.touch = false; a.ground = false; a.pen = 0; a.impact = 0; a.kind = '';
  }
  /** One substep: the sim's total force and torque (about the CG, world frame) on the body, then Jolt steps. */
  function stepCar(car, F, T, h) {
    const jb = car.jb, b = jb.body, t0 = performance.now();
    tmp.v.Set(F.x, F.y, F.z); b.AddForce(tmp.v);
    tmp.v.Set(T.x, T.y, T.z); b.AddTorque(tmp.v);
    iface.Step(h, 1);
    const p = b.GetCenterOfMassPosition(), q = b.GetRotation(), lv = b.GetLinearVelocity(), av = b.GetAngularVelocity();
    car.pos.set(p.GetX() + po.x, p.GetY(), p.GetZ() + po.z); car.quat.set(q.GetX(), q.GetY(), q.GetZ(), q.GetW());
    car.vel.set(lv.GetX(), lv.GetY(), lv.GetZ()); car.angVel.set(av.GetX(), av.GetY(), av.GetZ());
    jb.pos.copy(car.pos); jb.quat.copy(car.quat); jb.vel.copy(car.vel); jb.ang.copy(car.angVel);
    stats.stepMs = stats.stepMs * 0.95 + (performance.now() - t0) * 0.05;
  }

  // ---- Casts against the boulders, rock steps and logs (not the ground) ------------------------------------
  /** A cached cast shape: a tyre (cylinder whose axis is its local y) or, with halfW 0, a ball. */
  function castShape(r, halfW) {
    const key = r.toFixed(3) + ':' + halfW.toFixed(3);
    let sh = tmp.spheres.get(key);
    if (!sh) {
      const st = halfW > 0 ? new J.CylinderShapeSettings(halfW, r, Math.min(0.05, halfW * 0.5)) : new J.SphereShapeSettings(r);
      sh = st.Create().Get(); sh.AddRef(); J.destroy(st); tmp.spheres.set(key, sh);
    }
    return sh;
  }
  /** Sweeps a tyre (radius r, half width halfW, oriented by quaternion rot so its axle is the cylinder's
   *  axis) or a ball (halfW 0) from `from` along unit `dir` for `len` m, ignoring the wagon and the ground.
   *  Fills out {f (0..1), pen, px, py, pz, nx, ny, nz} and returns whether it hit. */
  function cast(car, r, halfW, rot, from, dir, len, out) {
    const sph = castShape(r, halfW);
    tmp.r.Set(from.x - po.x, from.y, from.z - po.z);
    if (rot) tmp.q.Set(rot.x, rot.y, rot.z, rot.w);
    const m = J.RMat44.prototype.sRotationTranslation(tmp.q, tmp.r);
    tmp.q.Set(0, 0, 0, 1);
    tmp.v.Set(dir.x * len, dir.y * len, dir.z * len);
    const sc = new J.RShapeCast(sph, tmp.one, m, tmp.v);
    const col = tmp.hit; col.Reset();
    npq.CastShape(sc, tmp.cs, tmp.zero, col, tmp.bp, tmp.obst, car.jb.filter, tmp.sf);
    J.destroy(sc); stats.casts++;
    if (!col.HadHit()) return false;
    const hit = col.mHit, cp = hit.mContactPointOn2, ax = hit.mPenetrationAxis;
    out.f = hit.mFraction; out.pen = hit.mPenetrationDepth;
    out.px = cp.GetX() + po.x; out.py = cp.GetY(); out.pz = cp.GetZ() + po.z;
    const al = Math.hypot(ax.GetX(), ax.GetY(), ax.GetZ()) || 1;
    out.nx = -ax.GetX() / al; out.ny = -ax.GetY() / al; out.nz = -ax.GetZ() / al;
    return true;
  }

  return {
    init, stats, syncStatics, addFeature, removeFeature, addCar, removeCar, syncIn, stepCar, cast,
    origin: po,
    get ready() { return stats.ready; },
  };
})();
