// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-14
//
// vehicle.js: the 4WD. A rigid body on four raycast suspension wheels (spring, damper, bump stop,
// anti-roll bars), tyres with a friction circle that read the surface and the tyre pressure, sand
// sinkage, an engine with a torque curve, turbo boost and lag, heat and fuel, a 5-speed with an
// auto clutch, high and low range, part-time 4WD, water and intake height, a winch, body contact
// for rollovers and high-centring. Then its three.js rig: the ForgeGUI body and wheels, code-drawn
// axles and engines (seen in the workshop cutaway), lights, snorkel, and red dust caking the panels.
// Every tuning value is read from config.js through `tune`; every catalogue value from data.js.
'use strict';

const Vehicle = (() => {
  const G = 9.81, RPM = 60 / (Math.PI * 2);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  /** Linear interpolation over [[x, y], ...] pairs, clamped at both ends. */
  function curve(t, x) {
    if (x <= t[0][0]) return t[0][1];
    for (let i = 1; i < t.length; i++) if (x < t[i][0]) { const a = t[i - 1], b = t[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }
    return t[t.length - 1][1];
  }

  /** What is fitted to a vehicle. The workshop changes this; derive() turns it into numbers. vehicle: its catalogue
   *  id (data.js vehicles; the Gibber Wagon when left out, as in every save before the car yards); paint: its colour. */
  function newBuild(vehicle = 'brumby', paint) {
    const v = CATALOGUE.vehicles[vehicle] || CATALOGUE.vehicles.brumby;
    const b = { engine: v.stockEngine, tyres: 'at31', lift: false, snorkel: false, compressor: false, radiatorHD: false, fuelScrew: false };
    if (vehicle !== 'brumby') { b.vehicle = vehicle; b.paint = paint || (v.colours || ['#e8e2d2'])[0]; }
    return b;
  }

  /** Where a body is, for its contact points and its collision boxes (heights from the ground at stock ride height,
   *  lengths from the middle of the wheelbase, half-widths from the centre line; m). The Gibber Wagon's numbers are
   *  the defaults; a vehicle's data.js `shape` overrides any of them. roofZ and cab are [rear, front] spans. */
  const SHAPE0 = {
    bellyY: 0.30, bellyX: 0.72, bellyZ: 1.45,          // the sprung belly's clearance and its corners
    bumpX: 0.62, bumpDY: 0.12,                         // bumper corners: how far out, how far above the belly
    roofY: 1.86, roofX: 0.78, roofZ: [-1.4, 1.4],      // roof corners
    beltY: 0.95, beltX: 0.95,                          // the door belt line, at the middle of each flank
    sill: 0.44, bumpF: 0.54, bumpR: 0.50,              // collision boxes: sills, front and rear bar heights
    halfW: 0.86, railW: 0.42, cabHalfW: 0.78, cab: [-1.6, 1.0],
    trayY: 0,                                          // a ute's tray rail height (0: no tray)
    intakeX: 0.55, intakeZ: 1.75, intakeDY: 0,         // the stock air intake (its height is tune.intakeStock + intakeDY)
    snorkelX: -0.86, snorkelZ: 0.9,
    winchY: 0.55, diffDrop: 0.174, tyreR0: 0.394,      // winch on the bar; diff below the axle; the stock tyre's radius
    pushZ: 1.55,                                       // the push-out circles along the body (people, stuck vehicles)
  };
  function shapeOf(v) { return v.shape ? Object.assign({}, SHAPE0, v.shape) : SHAPE0; }

  /** The vehicle a build is for (data.js). */
  function vehicleOf(build) { return CATALOGUE.vehicles[build.vehicle || 'brumby'] || CATALOGUE.vehicles.brumby; }

  /** Everything the physics needs, from the catalogue and the build: mass, CG, axle loads, springs. */
  function derive(build) {
    const C = CATALOGUE, v = vehicleOf(build), S = shapeOf(v), e = C.engines[build.engine], gb = C.gearboxes[build.gearbox || v.gearbox], t = C.tyres[build.tyres];
    const wheelMass = t.mass + 16;
    const mass = v.chassisMass + e.mass + 4 * wheelMass;
    const cgZ = (e.mass * v.engineBayZ) / mass;                 // engine mass pulls the CG forward
    const r = t.radius, liftH = build.lift ? 0.05 : 0, R0 = S.tyreR0;
    const cgH = v.cgHeightBase + (build.lift ? 0.045 : 0) + (r - R0) + (e.dims.height - C.engines[v.stockEngine].dims.height) * 0.12;   // a taller engine than stock sits the weight higher
    const frontShare = 0.5 + cgZ / v.wheelbase;
    const kS = tune.springScale * (build.lift ? 1.22 : 1), cS = tune.damperScale * (build.lift ? 1.3 : 1);
    const k = [v.springFront * kS, v.springFront * kS, v.springRear * kS, v.springRear * kS];
    const c = [v.damperFront * cS, v.damperFront * cS, v.damperRear * cS, v.damperRear * cS];
    const load = [frontShare, frontShare, 1 - frontShare, 1 - frontShare].map(s => mass * G * s / 2);
    const wheels = [0, 1, 2, 3].map(i => {
      const front = i < 2, left = i % 2 === 0, c0 = load[i] / k[i];
      return {
        front, left, k: k[i], c: c[i], c0, staticLoad: load[i],
        mount: new THREE.Vector3(left ? v.track / 2 : -v.track / 2, r + v.susRest - c0 - cgH, (front ? v.wheelbase / 2 : -v.wheelbase / 2) - cgZ),
      };
    });
    const L = v.dims.length, W = v.dims.width, H = v.dims.height;
    const inertia = new THREE.Vector3(mass / 12 * (H * H + L * L) * 0.8, mass / 12 * (W * W + L * L) * 0.8, mass / 12 * (W * W + H * H) * 0.8);
    const bellyY = S.bellyY + liftH + (r - R0) - cgH;         // sprung belly clearance (the wagon's: 0.30 m stock)
    const contacts = [];
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        contacts.push(new THREE.Vector3(sx * S.bellyX, bellyY, sz * S.bellyZ - cgZ));                      // belly corners
        contacts.push(new THREE.Vector3(sx * S.bumpX, bellyY + S.bumpDY, sz * (L / 2 - 0.1) - cgZ));         // bumpers
        contacts.push(new THREE.Vector3(sx * S.roofX, S.roofY + liftH - cgH, S.roofZ[sz < 0 ? 0 : 1] - cgZ)); // roof corners
      }
      contacts.push(new THREE.Vector3(sx * S.beltX, S.beltY + liftH - cgH, -cgZ));                          // door belt line
    }
    if (S.trayY) for (const sx of [-1, 1]) contacts.push(new THREE.Vector3(sx * S.halfW, S.trayY + liftH - cgH, -(L / 2 - 0.15) - cgZ));   // a ute's tray corners
    return {
      v, e, gb, t, mass, cgZ, cgH, r, liftH, frontShare, wheels, inertia, contacts, shape: S, gears: gb.ratios.length,
      tank: v.tank || tune.tankSize,
      frontAxleKg: mass * frontShare, rearAxleKg: mass * (1 - frontShare),
      Iw: v.wheelInertia * (wheelMass / 40) * (r / R0) * (r / R0),
      intake: new THREE.Vector3(build.snorkel ? S.snorkelX : S.intakeX, (build.snorkel ? tune.intakeSnorkel : tune.intakeStock + S.intakeDY) + liftH + (r - R0) - cgH, build.snorkel ? S.snorkelZ - cgZ : S.intakeZ - cgZ),
      winchPt: new THREE.Vector3(0, S.winchY + liftH - cgH, L / 2 - cgZ),
      radiator: build.radiatorHD ? tune.radiatorHD : tune.radiatorStock,
      diffDrop: S.diffDrop,                                    // diff pumpkin below the axle centre: solid axles, so a lift does not raise it
      peakTorque: Math.max(...e.torque.map(p => p[1])) * (e.boost ? 1 + e.boost.torqueGain : 1) * (build.fuelScrew && e.boost ? tune.fuelScrewDetune : 1),
    };
  }

  /** The body's collision boxes for Jolt (phys.js addCar), in the CG's frame: [half x, half y, half z, x, y, z] each.
   *  Rails and floor pan between the axles; sills to the belt line; the front and rear overhangs (approach and
   *  departure angles); the cabin to the roof; a ute's tray rails behind the cab. */
  function bodyBoxes(d) {
    const v = d.v, S = d.shape, L = v.dims.length, lift = d.liftH, cgZ = d.cgZ, out = [];
    const up = lift + (d.r - S.tyreR0) - d.cgH, belly = S.bellyY + up, sill = S.sill + up, bumpF = S.bumpF + up, bumpR = S.bumpR + up;
    const belt = S.beltY + lift - d.cgH, roof = S.roofY + lift - d.cgH;
    const zF = v.wheelbase / 2 - cgZ, zR = -v.wheelbase / 2 - cgZ, zNose = L / 2 - 0.06 - cgZ, zTail = -(L / 2 - 0.06) - cgZ;
    const span = (y0, y1, z0, z1, hx) => out.push([hx, (y1 - y0) / 2, (z1 - z0) / 2, 0, (y0 + y1) / 2, (z0 + z1) / 2]);
    span(belly, belly + 0.2, zR + 0.25, zF - 0.25, S.railW);
    span(sill, belt, zR, zF, S.halfW);
    span(bumpF, belt, zF, zNose, S.halfW);
    span(bumpR, belt, zTail, zR, S.halfW);
    span(belt, roof, S.cab[0] - cgZ, S.cab[1] - cgZ, S.cabHalfW);
    if (S.trayY) span(belt, S.trayY + lift - d.cgH, zTail, S.cab[0] - cgZ, S.halfW);
    return out;
  }

  // ---- scratch vectors (no allocation in the step) ----
  const _up = new THREE.Vector3(), _fw = new THREE.Vector3(), _lf = new THREE.Vector3(), _F = new THREE.Vector3(), _T = new THREE.Vector3();
  const _mw = new THREE.Vector3(), _ap = new THREE.Vector3(), _cp = new THREE.Vector3(), _vc = new THREE.Vector3(), _r = new THREE.Vector3();
  const _wf = new THREE.Vector3(), _ws = new THREE.Vector3(), _f = new THREE.Vector3(), _q = new THREE.Quaternion(), _qi = new THREE.Quaternion();
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _qs = new THREE.Quaternion(), _qc = new THREE.Quaternion();
  // Jolt (phys.js): the tyre is swept down its strut from CAST_UP above the mount against rocks and logs
  const CAST_UP = 0.3, HIT = { f: 0, pen: 0, px: 0, py: 0, pz: 0, nx: 0, ny: 1, nz: 0 };
  const Q_AXLE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2); // cylinder axis onto the axle
  const joltOn = () => tune.joltPhysics > 0.5 && typeof Phys !== 'undefined' && Phys.ready;
  // what damage does to the drive when nothing is wrong (damage.js effects())
  const NOFX = { cool: 1, pull: 0, damp: [1, 1, 1, 1], sag: [0, 0, 0, 0], wobble: [0, 0, 0, 0], beams: [1, 1], leak: 0 };
  const _ip = new THREE.Vector3(), _iq = new THREE.Quaternion();

  /** A new wagon at (x, z) facing yaw (0 faces +z). */
  function create(build, x, z, yaw) {
    const d = derive(build);
    const car = {
      build, d, pos: new THREE.Vector3(), vel: new THREE.Vector3(), quat: new THREE.Quaternion(), angVel: new THREE.Vector3(),
      prevPos: new THREE.Vector3(), prevQuat: new THREE.Quaternion(),
      wheels: d.wheels.map(() => ({ comp: 0, w: 0, steer: 0, sink: 0, deep: 0, top: 0, Fz: 0, surf: 'dirt', ground: false, slip: 0, lat: 0, n: new THREE.Vector3(0, 1, 0), gn: new THREE.Vector3(0, 1, 0), rock: false, spin: 0, L: 0, sliding: false, gh: 0, wasRock: false, stop: false, bottom: 0, strike: 0 })),
      cgh: d.contacts.map(() => -1e9), diffGh: [-1e9, -1e9],
      gear: 1, auto: tune.autoShift > 0.5, shiftT: 0, revT: 0, drive4: false, low: false, clutchHeat: 0,
      rpm: d.e.idle, boost: 0, temp: 84, engineWear: 0, gearboxWear: 0, running: true, failure: '',
      fuel: tune.startFuel, fuelUsed: 0, psi: tune.roadPsi, tyreHeat: 0, flat: -1, spares: 1,
      steer: 0, throttle: 0, brake: 0, handbrake: 0, winch: null, dust: 0, sideT: 0, odo: 0, kW: 0, inputTorque: 0,
      speed: 0, fwdSpeed: 0, kmh: 0, surface: 'bitumen', waterDepth: 0, mudDeep: 0, mudOver: 0, bogT: 0, bogged: false, slipping: false,
      lights: false, events: [], sumFz: d.mass * G, _drv: { T: [0, 0, 0, 0], reflI: 0, locked: false, kW: 0, Te: 0 },
      jb: null, impact: 0, impactKind: '', scrape: 0, impactP: new THREE.Vector3(), impactN: new THREE.Vector3(), impactW: new THREE.Vector3(),
      // damage.js: what is bent or broken, the messages it is worth this frame, and a count the rig watches to re-dent
      dmg: typeof Damage !== 'undefined' ? Damage.create() : null, dmgMsgs: [], dentGen: 0, fx: NOFX, oilLost: 0,
    };
    place(car, x, z, yaw);
    return car;
  }

  /** Put the wagon down on the ground at rest (after a tow, a respawn, or leaving the workshop). */
  function place(car, x, z, yaw) {
    const d = car.d;
    car.pos.set(x, World.height(x, z) + d.cgH + 0.02, z);
    car.quat.setFromAxisAngle(_a.set(0, 1, 0), yaw);
    car.vel.set(0, 0, 0); car.angVel.set(0, 0, 0);
    car.prevPos.copy(car.pos); car.prevQuat.copy(car.quat);
    car.wheels.forEach((w, i) => { w.comp = d.wheels[i].c0; w.w = 0; w.sink = 0; w.L = car.d.v.susRest - w.comp; w.ground = true; });
    car.winch = null; car.sideT = 0; car.bogT = 0; car.bogged = false;
  }

  /** Re-derive after the workshop changes the build; keeps fuel, cash-side state and position. */
  function rebuild(car) {
    car.d = derive(car.build); car.rpm = car.d.e.idle; car.boost = 0;
    if (car.cgh.length !== car.d.contacts.length) car.cgh = car.d.contacts.map(() => -1e9);   // a ute has more contact points than a wagon
    if (car.jb) Phys.addCar(car);
  }

  function yawOf(car) { _fw.set(0, 0, 1).applyQuaternion(car.quat); return Math.atan2(_fw.x, _fw.z); }

  /** Raw driver input (keys, pad or touch) to throttle, brake and steering, with auto reverse. */
  function control(car, raw, dt) {
    const up = raw.up, dn = raw.down;
    if (!car.running) { car.throttle = 0; car.brake = Math.max(up, dn); }
    else if (car.auto) {
      if (car.gear === 0) car.gear = 1;
      if (car.gear > 0) {
        car.throttle = up; car.brake = dn;
        if (dn > 0.1 && up < 0.1 && car.fwdSpeed < 0.8) { car.revT += dt; if (car.revT > 0.25) { car.gear = -1; car.revT = 0; } } else car.revT = 0;
      } else {
        car.throttle = dn; car.brake = up;
        if (up > 0.1 && dn < 0.1 && car.fwdSpeed > -0.8) { car.revT += dt; if (car.revT > 0.25) { car.gear = 1; car.revT = 0; } } else car.revT = 0;
      }
    } else { car.throttle = up; car.brake = dn; }
    car.handbrake = raw.hand ? 1 : 0;
    if (car.speed < 0.3 && car.throttle < 0.05 && tune.hillHold > 0.5) car.brake = Math.max(car.brake, 0.6);
    const maxSteer = tune.steerMaxDeg * Math.PI / 180 * (1 - tune.steerSpeedReduce * clamp(car.speed / 30, 0, 1));
    const target = clamp(raw.steer, -1, 1) * maxSteer, rate = tune.steerRate * dt;
    car.steer += clamp(target - car.steer, -rate, rate);
  }

  /** Q/E in manual. Low range and 4WD: F and L, with the rules a part-time 4WD has. */
  function shift(car, dir) {
    if (car.auto) { car.auto = false; }
    car.gear = clamp(car.gear + dir, -1, car.d.gears); car.shiftT = tune.shiftTime;
  }
  function toggle4wd(car) {
    if (car.drive4 && car.low) return 'Shift out of low range first';
    car.drive4 = !car.drive4; return car.drive4 ? '4WD high (4H)' : '2WD high (2H)';
  }
  function toggleLow(car) {
    if (!car.drive4) return 'Low range needs 4WD: press F first';
    if (car.speed > 2) return 'Slow to a crawl to shift the transfer case';
    car.low = !car.low; car.shiftT = tune.shiftTime * 2; return car.low ? '4WD low range (4L)' : '4WD high range (4H)';
  }

  // ---- The drivetrain, per substep ----------------------------------------------------------
  function drivetrain(car, h) {
    const d = car.d, e = d.e, gb = d.gb, out = car._drv;
    out.T[0] = out.T[1] = out.T[2] = out.T[3] = 0; out.reflI = 0; out.locked = false; out.kW = 0; out.Te = 0;
    if (!car.running) { car.rpm = Math.max(0, car.rpm - 2500 * h); car.boost = Math.max(0, car.boost - h); return out; }
    const ratio = car.gear === 0 ? 0 : car.gear < 0 ? -gb.reverse : gb.ratios[car.gear - 1];
    const Gr = ratio * (car.low ? gb.transferLow : gb.transferHigh) * gb.finalDrive;
    const n = car.drive4 ? 4 : 2, first = car.drive4 ? 0 : 2;
    let wAvg = 0; for (let i = first; i < 4; i++) wAvg += car.wheels[i].w; wAvg /= n;
    const wheelRpm = wAvg * Gr * RPM;                         // positive when rolling the way the gear drives
    car.clutchHeat = Math.max(0, car.clutchHeat - car.clutchHeat * h / tune.clutchCoolSec);
    const thr = car.throttle;
    if (e.boost) {
      const target = e.boost.maxBar * smooth(e.boost.startRpm, e.boost.fullRpm, car.rpm) * (0.12 + 0.88 * thr);
      car.boost += (target - car.boost) * Math.min(1, h / e.boost.lag);
    }
    const screw = car.build.fuelScrew && e.boost ? tune.fuelScrewDetune : 1;
    const boostMult = e.boost ? (1 + (car.boost / e.boost.maxBar) * e.boost.torqueGain) * screw : 1;
    if (car.shiftT > 0 || Gr === 0) {                          // clutch in: the engine revs free
      const target = e.idle + thr * (e.redline * 0.92 - e.idle);
      car.rpm += (target - car.rpm) * Math.min(1, h * 5);
      return out;
    }
    let Te;
    if (wheelRpm < e.launch) {                                 // auto clutch slipping: launch or crawl
      const target = lerp(e.idle, e.launch * 1.15, thr);
      car.rpm += (target - car.rpm) * Math.min(1, h * 6);
      Te = thr > 0.02 ? curve(e.torque, car.rpm) * thr * boostMult : 0;
      // the slip turns into heat in the clutch: crawling a climb in high range cooks it, low range barely warms it
      const slipW = Math.max(0, Te) * Math.max(0, car.rpm - Math.max(0, wheelRpm)) / RPM;
      car.clutchHeat += slipW * h / (tune.clutchHeatCap * 1000);
      if (car.clutchHeat > 1) Te *= clamp(1 - (car.clutchHeat - 1) * 1.5, 0.3, 1);   // a hot clutch fades and slips more
    } else {                                                   // clutch locked: engine speed follows the wheels
      out.locked = true;
      car.rpm = wheelRpm;
      Te = thr > 0.02 && car.rpm < e.redline ? curve(e.torque, car.rpm) * thr * boostMult : 0;
      Te -= e.engineBrake * (car.rpm / e.redline) * (1 - thr);
      out.reflI = e.inertia * Gr * Gr / n;
    }
    out.Te = Te;
    const Tw = Te * Gr * gb.efficiency / n;
    for (let i = first; i < 4; i++) out.T[i] = Tw;
    out.kW = Math.max(0, Te) * car.rpm / RPM / 1000;
    if (Te > gb.torqueRating) car.gearboxWear += h * tune.gearboxStress * (Te / gb.torqueRating - 1);
    car.inputTorque = Te;
    return out;
  }

  // ---- One substep of the rigid body ---------------------------------------------------------
  function substep(car, h) {
    const d = car.d, v = d.v, q = car.quat, jb = car.jb;
    _up.set(0, 1, 0).applyQuaternion(q); _fw.set(0, 0, 1).applyQuaternion(q); _lf.set(1, 0, 0).applyQuaternion(q);
    _F.set(0, -G * d.mass, 0); _T.set(0, 0, 0);
    const drv = drivetrain(car, h);
    const S = CATALOGUE.surfaces;
    const lowFrac = clamp((tune.roadPsi - car.psi) / (tune.roadPsi - 18), 0, 1.25);
    const wetK = clamp((car.wet || 0) * tune.wetGrip, 0, 1.5);   // how soaked the ground is, set by the weather each frame
    const assist = clamp(car.assist || 0, 0, 1);                  // the easy first run: set by the game each frame, 0 for the full sim
    const comps = [0, 0, 0, 0];
    // pass 1: suspension compression per wheel
    for (let i = 0; i < 4; i++) {
      const w = car.wheels[i], dw = d.wheels[i];
      _mw.copy(dw.mount).applyQuaternion(q).add(car.pos);
      const s = World.sample(_mw.x, _mw.z);
      w.surf = s.surf; w.water = s.water; w.chop = s.surf === 'sand' ? s.chop : 0; w.deep = s.deep || 0; w.top = s.top || 0;
      const r = d.r - (car.flat === i ? 0.07 : 0);
      w.gh = s.h - w.sink;
      let comp = -1;
      if (_up.y > 0.2) { const dist = (_mw.y - w.gh) / _up.y; comp = v.susRest - (dist - r); }
      w.n.copy(w.gn); w.wasRock = w.rock; w.rock = false;
      if (jb) {   // the tyre swept down its strut: it meets a rock's edge before its centre is over it, and climbs
        _b.copy(_mw).addScaledVector(_up, CAST_UP); _a.copy(_up).negate();
        _qc.copy(q).multiply(_qs.setFromAxisAngle(_ws.set(0, 1, 0), w.steer)).multiply(Q_AXLE);
        if (Phys.cast(car, r, d.t.width / 2, _qc, _b, _a, v.susRest + CAST_UP, HIT) && HIT.ny > tune.joltEdgeMinCos) {
          const L = HIT.f > 0 ? HIT.f * (v.susRest + CAST_UP) - CAST_UP : -CAST_UP - HIT.pen;
          const cr = v.susRest - L;
          if (cr > comp) { comp = cr; w.rock = true; w.deep = 0; w.surf = 'rock'; w.gh = HIT.py; w.n.set(HIT.nx, HIT.ny, HIT.nz); }
        }
      }
      comps[i] = comp;
    }
    let sumFz = 0;
    for (let i = 0; i < 4; i++) {
      const w = car.wheels[i], dw = d.wheels[i];
      _mw.copy(dw.mount).applyQuaternion(q).add(car.pos);
      _r.copy(_mw).sub(car.pos);
      const r = d.r - (car.flat === i ? 0.07 : 0);
      let comp = comps[i];
      if (comp <= 0) {                                         // wheel in the air: hangs at full droop
        w.ground = false; w.Fz = 0; w.comp = 0; w.L = v.susRest; w.sliding = false; w.stop = false;
        w.w *= 1 - 0.3 * h;
        if (drv.T[i]) w.w += drv.T[i] / (d.Iw + drv.reflI * 0.2) * h;
        continue;
      }
      comp = Math.min(comp, v.susTravel + 0.12);
      const cv = (comp - w.comp) / h;
      w.comp = comp; w.L = v.susRest - comp; w.ground = true;
      const other = comps[i ^ 1] > 0 ? Math.min(comps[i ^ 1], v.susTravel + 0.12) : 0;
      // a bent shock sags its corner and lets it float (damage.js)
      const dfx = car.fx;
      let Fs = dw.k * (comp - dfx.sag[i]) + dw.c * dfx.damp[i] * cv + (dw.front ? tune.antiRollFront : tune.antiRollRear) * (comp - other);
      if (comp > v.susTravel) {
        Fs += tune.bumpStopK * (comp - v.susTravel) + dw.c * 2 * Math.max(0, cv);
        if (!w.stop) {    // just slammed into the bump stop: how fast the body was coming down on this corner
          _vc.copy(car.angVel).cross(_r).add(car.vel);
          w.bottom = Math.max(w.bottom, -_vc.dot(_up));
        }
        w.stop = true;
      } else if (comp < v.susTravel - 0.02) w.stop = false;
      const Fz = Math.max(0, Fs); w.Fz = Fz; sumFz += Fz;
      // on rock the ground pushes along the face's normal: the spring carries its upward part, the arms the rest,
      // so a tyre against a ledge is pushed back until the drive torque walks it up the face
      const Fn = w.rock ? Fz / Math.max(tune.joltEdgeMinCos, w.n.dot(_up)) : Fz;
      if (w.rock) _f.copy(w.n).multiplyScalar(Fn); else _f.copy(_up).multiplyScalar(Fz);
      _F.add(_f); _T.add(_a.copy(_r).cross(_f));
      // tyre contact
      const n = w.n;
      _cp.copy(_mw).addScaledVector(_up, -w.L).addScaledVector(n, -r);
      _ap.copy(_cp).addScaledVector(_up, _b.copy(car.pos).sub(_cp).dot(_up) * tune.tyreForceLift);
      _vc.copy(car.angVel).cross(_a.copy(_cp).sub(car.pos)).add(car.vel);
      const st = w.steer, cs = Math.cos(st), sn = Math.sin(st);
      _wf.copy(_fw).multiplyScalar(cs).addScaledVector(_lf, sn);
      _wf.addScaledVector(n, -_wf.dot(n)).normalize();
      _ws.copy(n).cross(_wf);
      const vLong = _vc.dot(_wf), vLat = _vc.dot(_ws);
      if (w.rock && !w.wasRock) w.strike = Math.max(w.strike, -_vc.dot(n));   // the tyre met a rock face: how fast into it
      const sf = S[w.surf] || S.dirt;
      const sandy = w.surf === 'sand' || w.surf === 'wetsand';
      let mu = sf.mu * tune.gripScale * (1 - Math.min(0.55, w.sink * 1.6));
      mu *= 1 - (sf.wet || 0) * wetK;                      // rain: slick bitumen and greasy red dirt, firmer sand
      if (sf.soft || sandy) mu *= d.t.sandGrip * (1 + tune.sandGripLowPsi * lowFrac) * (1 + 0.5 * assist);
      const chop = w.rock ? 0 : (w.chop || 0);              // churned sand: looser and deeper, it drags at the tyres
      mu *= 1 - tune.chopGrip * chop;
      if (car.flat === i) mu *= 0.6;
      let rr;
      if (w.surf === 'sand') rr = Math.max(0.06, lerp(tune.sandRR36, tune.sandRR18, lowFrac)) * (d.t.sandGrip > 1 ? 0.85 : 1) * (1 - 0.35 * wetK);
      else if (w.surf === 'mud') rr = sf.rr * (1 - 0.3 * Math.min(1, lowFrac));
      else rr = sf.rr * (1 + 0.6 * lowFrac);
      rr *= 1 + tune.chopRR * chop;
      if (sandy || sf.soft) rr *= 1 - assist;              // easy first run: the sand barely drags
      rr += w.sink * 2.2 + (car.flat === i ? 0.08 : 0);
      if (w.surf === 'water') rr += 0.04;
      // deep mud over a firm floor: a wheel that throws it bites, but pushing through it and stirring it both cost, by how much of the tyre is under
      const under = w.deep > 0 ? w.deep / r : 0;
      if (under) { mu *= 1 + tune.mudPaddle * Math.min(1, Math.abs(w.w) * r / tune.mudPaddleV) * Math.min(1, under * 2); rr += tune.mudDrag * Math.pow(under, 1.5) * (1 - assist); }
      // wheel spin: drive, then brakes, then the force that cancels slip, clamped by the friction circle
      const I = d.Iw + (drv.T[i] ? drv.reflI : 0);
      w.w += drv.T[i] / I * h;
      if (under) { const stir = tune.mudStir * Math.min(1.4, under) * Fz * r / I * h * (1 - assist); w.w = Math.abs(w.w) <= stir ? 0 : w.w - Math.sign(w.w) * stir; }
      const Tb = car.brake * v.brakeTorque + (dw.front ? 0 : car.handbrake * v.handbrakeTorque);
      if (Tb > 0) { const dwb = Tb / I * h; if (Math.abs(w.w) <= dwb) w.w = 0; else w.w -= Math.sign(w.w) * dwb; }
      const slipV = w.w * r - vLong;
      const ms = d.mass * Fz / Math.max(1, car.sumFz);
      const fxNeed = slipV * I / (r * r * h);
      const fyNeed = -vLat * ms / h * tune.lateralGrip;
      const fmax = mu * Fn, tot = Math.hypot(fxNeed, fyNeed);
      let fx = fxNeed, fy = fyNeed;
      w.sliding = tot > fmax;
      if (w.sliding) { const k = fmax * tune.slideFactor / tot; fx *= k; fy *= k; }
      w.w -= fx * r * h / I;
      const frr = Math.min(rr * Fz, Math.abs(vLong) * ms / h);
      fx -= Math.sign(vLong) * frr;
      w.slip = slipV; w.lat = vLat;
      _f.copy(_wf).multiplyScalar(fx).addScaledVector(_ws, fy);
      _F.add(_f); _T.add(_a.copy(_ap).sub(car.pos).cross(_f));
      // sinkage: wheelspin digs into soft ground, low pressure floats, rolling climbs out
      if (sf.soft || w.surf === 'sand') {
        const dig = Math.max(0, Math.abs(slipV) - 0.35) * tune.sinkRate * (0.35 + 0.65 * car.psi / tune.roadPsi) * (Fz / 5500) * (1 - 0.4 * wetK) * (1 - assist);
        w.sink = clamp(w.sink + h * (dig - tune.sinkRecover * Math.min(Math.abs(vLong), 3) * 0.35), 0, w.deep > 0.04 ? tune.mudFloorSink : tune.sinkMax);
      } else w.sink = Math.max(0, w.sink - h * 0.5);
    }
    car.sumFz = Math.max(1, sumFz);
    // diffs couple the driven wheels a little (open diffs, a touch of friction)
    if (drv.locked || drv.T[2]) {
      const first = car.drive4 ? 0 : 2; let avg = 0;
      for (let i = first; i < 4; i++) avg += car.wheels[i].w; avg /= 4 - first;
      for (let i = first; i < 4; i++) car.wheels[i].w += (avg - car.wheels[i].w) * tune.diffCoupling * 0.5;
    }
    // body, bumper and roof contact with the ground (heights cached per frame), and the diffs
    // (with Jolt the body is a solid there, so only the diffs, which ride on the axles, are done here)
    if (!jb) for (let k = 0; k < d.contacts.length; k++) contact(car, _a.copy(d.contacts[k]).applyQuaternion(q).add(car.pos), car.cgh[k], h, 0.55);
    for (let ax = 0; ax < 2; ax++) {
      const wl = car.wheels[ax * 2], wr = car.wheels[ax * 2 + 1], ml = d.wheels[ax * 2].mount, mr = d.wheels[ax * 2 + 1].mount;
      _b.set(0, (ml.y - wl.L + mr.y - wr.L) / 2 - d.diffDrop, ml.z).applyQuaternion(q).add(car.pos);
      contact(car, _b, car.diffGh[ax], h, 0.7);
      if (jb) {   // a diff hung up on a rock: the classic way to get stuck on a rocky track
        _cp.copy(_b).addScaledVector(_up, 0.13 + 0.45); _a.copy(_up).negate();
        if (Phys.cast(car, 0.13, 0, null, _cp, _a, 0.45, HIT)) push(car, _b, HIT.f > 0 ? 0.45 * (1 - HIT.f) : 0.45 + HIT.pen, HIT.nx, HIT.ny, HIT.nz, h, 0.6);
      }
    }
    // aero and water
    const sp = car.vel.length();
    _F.addScaledVector(car.vel, -0.6 * tune.aeroCdA * sp);
    // a trailer on the ball pulls and leans on it: car.towF = { f: force (N, world), at: where on the body } (marine.js)
    if (car.towF) { _F.add(car.towF.f); _T.add(_a.copy(car.towF.at).applyQuaternion(q).cross(car.towF.f)); }
    // deep mud: it holds back anything pushed through it, and once it is over the belly the car is dragging its floor along on top
    let mudOver = 0, mudDeep = 0;
    for (let ax = 0; ax < 2; ax++) { const wl = car.wheels[ax * 2], wr = car.wheels[ax * 2 + 1]; if (!(wl.deep > 0 || wr.deep > 0)) continue; const a = wl.deep >= wr.deep ? wl : wr; _b.set(0, d.contacts[0].y, d.wheels[ax * 2].mount.z).applyQuaternion(q); mudDeep += a.deep / 2; mudOver += clamp(a.top - car.pos.y - _b.y, 0, 0.5) / 2; }
    car.mudDeep = mudDeep; car.mudOver = mudOver;
    if (mudDeep > 0) { const vh = Math.hypot(car.vel.x, car.vel.z), f = (tune.mudWade * mudDeep * vh * vh + tune.mudBelly * mudOver * d.mass * G * Math.min(1, vh / 0.4)) * (1 - assist) / Math.max(vh, 0.05); _F.x -= car.vel.x * f; _F.z -= car.vel.z * f; }
    // afloat: only the water above its belly holds it up, so it bobs at the surface instead of climbing out of it
    const up = car.waterDepth > 0.6 ? Math.max(0, car.pos.y - car.waterBed - d.cgH - 0.2) : 0, wet = car.waterDepth - up;
    if (wet > 0.05) {
      const dep = clamp(wet / 0.8, 0, 1.6);
      _F.x -= car.vel.x * Math.hypot(car.vel.x, car.vel.z) * tune.waterDrag * dep;
      _F.z -= car.vel.z * Math.hypot(car.vel.x, car.vel.z) * tune.waterDrag * dep;
      _F.y += 1000 * G * 1.8 * 4.4 * Math.max(0, wet - 0.45) * 0.3; if (up > 0) _F.y -= car.vel.y * 6000;
    }
    // winch line: pulls the front toward the anchor tree once the line is tight
    if (car.winch) {
      const wp = _b.copy(d.winchPt).applyQuaternion(q).add(car.pos), wv = car.winch;
      _a.set(wv.x - wp.x, wv.y - wp.y, wv.z - wp.z); const dist = _a.length();
      if (dist > wv.len) {
        const f = Math.min(tune.winchForce, 220000 * (dist - wv.len));
        _f.copy(_a).multiplyScalar(f / dist); _F.add(_f); _T.add(_r.copy(wp).sub(car.pos).cross(_f));
        wv.load = f;
      } else wv.load = 0;
    }
    // integrate: Jolt moves the body and keeps it out of the ground, rocks and trees; or the classic way
    if (jb) { Phys.stepCar(car, _F, _T, h); return; }
    car.vel.addScaledVector(_F, h / d.mass);
    _qi.copy(q).invert();
    _a.copy(_T).applyQuaternion(_qi); _a.x /= d.inertia.x; _a.y /= d.inertia.y; _a.z /= d.inertia.z; _a.applyQuaternion(q);
    car.angVel.addScaledVector(_a, h).multiplyScalar(1 - 0.15 * h);
    car.pos.addScaledVector(car.vel, h);
    const wx = car.angVel.x, wy = car.angVel.y, wz = car.angVel.z;
    _q.set(wx * h * 0.5, wy * h * 0.5, wz * h * 0.5, 0).multiply(q);
    q.set(q.x + _q.x, q.y + _q.y, q.z + _q.z, q.w + _q.w).normalize();
  }

  /** Penalty contact between a body point and the ground below it, with friction. */
  function contact(car, p, gh, h, mu) { const pen = gh - p.y; if (pen > 0) push(car, p, pen, 0, 1, 0, h, mu); }
  /** Penalty contact at body point p pressed pen metres into a surface with unit normal n, with friction. */
  function push(car, p, pen, nx, ny, nz, h, mu) {
    _vc.copy(car.angVel).cross(_r.copy(p).sub(car.pos)).add(car.vel);
    const vn = _vc.x * nx + _vc.y * ny + _vc.z * nz;
    const fn = Math.max(0, tune.bodyContactK * Math.min(pen, 0.4) - 9000 * vn);
    const tx = _vc.x - nx * vn, ty = _vc.y - ny * vn, tz = _vc.z - nz * vn, vt = Math.hypot(tx, ty, tz), ms = car.d.mass / 4;
    const ft = vt > 1e-4 ? Math.min(mu * fn, vt * ms / h) / vt : 0;
    _f.set(nx * fn - tx * ft, ny * fn - ty * ft, nz * fn - tz * ft);
    _F.add(_f); _T.add(_r.cross(_f));
    car.scrape = Math.max(car.scrape || 0, Math.min(1, pen * 8));
  }

  // ---- One fixed step: substeps, then everything slower --------------------------------------
  /** On ground that carries the wheels: not sand, mud or water. */
  const firm = (car) => !(CATALOGUE.surfaces[car.surface] || {}).soft && car.surface !== 'water';

  function step(car, dt) {
    const d = car.d, q = car.quat, assist = clamp(car.assist || 0, 0, 1);
    // Jolt on or off (it loads a moment after the page, and the tweak panel can switch it)
    const want = joltOn();
    if (want && !car.jb) Phys.addCar(car); else if (!want && car.jb) Phys.removeCar(car);
    if (car.jb) Phys.syncIn(car);                 // a tow, a placement or a push moved it: tell Jolt
    car.prevPos.copy(car.pos); car.prevQuat.copy(car.quat);
    car.scrape = 0;
    // per-frame ground normals and contact heights
    for (let i = 0; i < 4; i++) {
      _mw.copy(d.wheels[i].mount).applyQuaternion(q).add(car.pos);
      World.normalAt(_mw.x, _mw.z, car.wheels[i].gn);
    }
    if (!car.jb) for (let k = 0; k < d.contacts.length; k++) { _a.copy(d.contacts[k]).applyQuaternion(q).add(car.pos); car.cgh[k] = World.height(_a.x, _a.z); }
    for (let ax = 0; ax < 2; ax++) { _a.set(0, 0, d.wheels[ax * 2].mount.z).applyQuaternion(q).add(car.pos); car.diffGh[ax] = World.height(_a.x, _a.z) - (car.wheels[ax * 2].sink + car.wheels[ax * 2 + 1].sink) * 0.5; }
    // what is bent or broken changes the drive this step (damage.js)
    car.fx = car.dmg ? Damage.effects(car.dmg, tune) : NOFX;
    // steering with Ackermann; a bent tie rod holds the wheels off-centre
    const st = car.steer + car.fx.pull, wb = d.v.wheelbase, tr = d.v.track;
    if (Math.abs(st) > 1e-4) {
      const R = wb / Math.tan(Math.abs(st)), inner = Math.atan(wb / (R - tr / 2)), outer = Math.atan(wb / (R + tr / 2));
      const sg = Math.sign(st);
      car.wheels[0].steer = sg * (st > 0 ? inner : outer); car.wheels[1].steer = sg * (st > 0 ? outer : inner);
    } else car.wheels[0].steer = car.wheels[1].steer = 0;
    car.wheels[2].steer = car.wheels[3].steer = 0;
    for (let i = 0; i < 4; i++) if (car.fx.wobble[i]) car.wheels[i].steer += car.fx.wobble[i] * Math.sin(car.wheels[i].spin);  // a bent rim
    // water depth under the car
    const gh = World.height(car.pos.x, car.pos.z), wl = World.waterAt(car.pos.x, car.pos.z);
    car.waterDepth = Math.max(0, wl - gh); car.waterBed = gh;
    if (car.shiftT > 0) car.shiftT -= dt;
    if (car.holdT > 0) car.holdT -= dt;           // changed down flat out, on a hill: the automatic keeps that gear for a bit
    let kW = 0;
    const n = Math.max(1, Math.round(tune.substeps)), h = dt / n;
    for (let s = 0; s < n; s++) { substep(car, h); kW += car._drv.kW / n; }
    car.kW = kW;
    // what the body touched this step (Jolt): dragging a bumper or sill scrapes; a hit is reported once
    car.impact = 0; car.impactKind = '';
    if (car.jb) {
      const a = car.jb.acc, sp = car.vel.length();
      if (a.touch && sp > 0.4) car.scrape = Math.max(car.scrape, Math.min(1, 0.3 + a.pen * 12));
      car.impact = a.impact; car.impactKind = a.kind;
      if (a.impact > 0) {   // where on the wagon, and which way it was pushed, in the wagon's own frame
        _iq.copy(q).invert();
        car.impactP.set(a.px, a.py, a.pz).sub(car.pos).applyQuaternion(_iq);
        car.impactN.set(a.nx, a.ny, a.nz).applyQuaternion(_iq);
        car.impactW.set(a.px, a.py, a.pz);
      }
    }
    if (car.dmg) damageStep(car);
    // auto gearbox
    const e = d.e;
    if (car.auto && car.running && car.shiftT <= 0 && car.gear > 0) {
      const gb = d.gb, tr = (car.low ? gb.transferLow : gb.transferHigh) * gb.finalDrive;
      const rpmAt = g => Math.max(0, car.fwdSpeed) / d.t.radius * gb.ratios[g - 1] * tr * RPM;   // what the wagon's own speed turns the engine at in gear g
      // flat out and losing speed (a climb, soft sand): hold the gear rather than shift up and kick down again, and kick
      // down early, while the engine is still in its torque, as long as the lower gear will not over-rev
      const climbing = car.throttle > 0.9 && (car.acc || 0) < tune.autoHoldAcc;
      const kick = e.shiftDown + (e.shiftUp - e.shiftDown) * tune.autoKickFrac;
      const held = car.holdT > 0, kickDown = car.gear > 1 && climbing && rpmAt(car.gear) < kick && rpmAt(car.gear - 1) < e.shiftUp * 0.95;
      if (car._drv.locked) {
        // in low range, up only when the wagon's own speed (not a spinning wheel) would still hold the next gear off the clutch
        const rpmNext = car.gear < d.gears ? rpmAt(car.gear + 1) : 0;
        // on firm ground or in the mud pit, wheels lit up are no reason to change up: it would only have to come straight back down
        const spun = (!!(CATALOGUE.surfaces[car.surface] || {}).hard || car.mudDeep > 0.05) && rpmNext < e.shiftDown * 1.05;
        if (car.rpm > e.shiftUp && car.gear < d.gears && car.throttle > 0.15 && !climbing && !held && !spun && (!car.low || rpmNext > e.launch * 1.1)) { car.gear++; car.shiftT = tune.shiftTime; }
        else if (car.gear > 1 && (car.rpm < e.shiftDown || kickDown)) { if (car.throttle > 0.9 && firm(car)) car.holdT = tune.autoHoldSec; car.gear--; car.shiftT = tune.shiftTime * 0.7; }
      } else if (car.gear > 1 && (car.speed < 1.2 || rpmAt(car.gear) < e.shiftDown || kickDown)) {
        // clutch slipping (lugging up a climb, or stopped): judge the gear by the road, not the engine
        if (car.throttle > 0.9 && firm(car)) car.holdT = tune.autoHoldSec;
        car.gear--; car.shiftT = tune.shiftTime * 0.7;
      }
    }
    // speeds and what is under the wheels
    _fw.set(0, 0, 1).applyQuaternion(q); _up.set(0, 1, 0).applyQuaternion(q);
    const fs0 = car.fwdSpeed || 0;
    car.speed = Math.hypot(car.vel.x, car.vel.z); car.fwdSpeed = car.vel.dot(_fw); car.kmh = car.speed * 3.6;
    // smoothed, m/s/s. Held while the gearbox is between gears: that gap in the drive is not a hill, and read as one it sent the
    // automatic straight back down a gear, so flat out on gravel it hunted between first and second at 30 km/h.
    // In soft sand and mud the drag in that gap is real, and going straight back down is what keeps you moving.
    if (!(car.shiftT > 0 && firm(car))) car.acc = (car.acc || 0) + ((car.fwdSpeed - fs0) / dt - (car.acc || 0)) * Math.min(1, dt * 4);
    car.odo += car.speed * dt;
    const counts = {}; let best = 'dirt', bc = 0, sinkSum = 0, spin = false;
    for (const w of car.wheels) {
      w.spin += w.w * dt;
      if (!w.ground) continue;
      counts[w.surf] = (counts[w.surf] || 0) + 1; if (counts[w.surf] > bc) { bc = counts[w.surf]; best = w.surf; }
      sinkSum += w.sink; if (Math.abs(w.slip) > 1.2) spin = true;
    }
    car.surface = best; car.slipping = spin;
    if (car.throttle > 0.5 && car.speed < 0.5 && spin && (sinkSum > 0.3 || car.mudDeep > 0.12)) car.bogT += dt; else car.bogT = Math.max(0, car.bogT - dt * 2);
    car.bogged = car.bogT > 2;
    if (car.running) {
      // fuel: idle plus brake-specific use, scaled so one short trip stands in for a touring day
      const lps = (e.idleLph / 3600 + e.bsfc * kW / 3600) * tune.fuelScale;
      car.fuel -= lps * dt; car.fuelUsed += lps * dt;
      if (car.fuel <= 0) { car.fuel = 0; fail(car, 'empty'); }
      // heat: in from work, out through the radiator with airflow
      const airflow = clamp(car.speed / 15, 0, 1);
      const qin = kW * e.heatFrac + 2.5;
      const qout = d.radiator * car.fx.cool * Math.max(0, car.temp - 80) * (0.35 + 0.65 * airflow);
      car.temp = Math.max(84, car.temp + (qin - qout) / tune.thermalMass * dt);
      if (assist > 0) car.temp = Math.min(car.temp, tune.damageTemp - 2);   // the easy first run never cooks the engine
      if (car.temp > tune.damageTemp) car.engineWear += (car.temp - tune.damageTemp) * 0.004 * dt;
      if (car.temp > tune.seizeTemp) fail(car, 'cooked');
      if (car.gearboxWear >= 1) fail(car, 'gearbox');
      car.oilLost = Math.min(1, car.oilLost + car.fx.leak * dt);   // a split sump bleeds the oil away; dry, it seizes
      if (car.oilLost >= 1) fail(car, 'oil');
      // intake: deep water plus a bow wave above walking pace floods the engine
      _a.copy(d.intake).applyQuaternion(q).add(car.pos);
      const wave = car.speed > tune.splashSpeed ? tune.splashRise * (car.speed - tune.splashSpeed) * (1 - assist) : 0;   // easy run: no bow wave
      if (car.waterDepth > 0.05 && wl + wave > _a.y && assist < 0.5) fail(car, 'flooded');   // only in the water: a creek under a causeway, or the sea below the beach, is no bow wave. The easy first run never drowns the engine
    } else car.temp = Math.max(30, car.temp - 0.05 * dt);
    // rollover
    if (_up.y < 0.3) { car.sideT += dt; if (car.sideT > tune.rolloverSec && car.speed < 2) fail(car, 'rolled'); } else car.sideT = 0;
    // tyres: low pressure, fast, on hard ground heats them until one lets go
    const hard = (CATALOGUE.surfaces[car.surface] || {}).hard;
    const lowFrac = clamp((tune.roadPsi - car.psi) / (tune.roadPsi - 18), 0, 1.25);
    if (hard && lowFrac > 0.15) car.tyreHeat += tune.tyreHeatRate * Math.max(0, car.speed - 10) * lowFrac * dt;
    car.tyreHeat = Math.max(0, car.tyreHeat - 0.006 * dt * (lowFrac < 0.15 ? 3 : 1));
    if (car.tyreHeat >= 1 && car.flat < 0) { car.flat = 0; car.tyreHeat = 0; car.events.push('flat'); }
    // dust cakes the lower panels; water washes it
    const sf = CATALOGUE.surfaces[car.surface];
    if (sf && sf.dust) car.dust = Math.min(1, car.dust + tune.dustCake * sf.dust * Math.min(1, car.speed / 15) * dt);
    if (car.waterDepth > 0.3) car.dust = Math.max(0, car.dust - 0.15 * dt);
    // winch reels in while held
    if (car.winch && car.winch.reeling && car.running) car.winch.len = Math.max(3, car.winch.len - tune.winchSpeed * dt);
  }

  /**
   * This step's hits turned into damage (damage.js): the body from Jolt's strongest new contact (where on the wagon and
   * which way it was pushed), each wheel from slamming its bump stop and from striking a rock face. Messages go to
   * car.dmgMsgs for the game to show; a torn tyre goes flat; a new dent bumps car.dentGen so the rig re-dents the body.
   */
  /**
   * A hit the game works out itself rather than Jolt (a roo on the bar): damage and a dent exactly as a contact
   * would give. p: where on the wagon, n: which way it was pushed, both in the wagon's own frame; sp: m/s.
   */
  function hitAt(car, p, n, sp) {
    const D = car.dmg, d = car.d, rnd = typeof rng === 'function' ? rng : () => 0.5;
    car.dmgMsgs.push(...Damage.hit(D, { speed: sp, p, n, zF: d.wheels[0].mount.z, zR: d.wheels[2].mount.z }, tune, rnd));
    const b = bodyAt(d, _ip);
    if (Damage.dent(D, [p[0] - b.x, p[1] - b.y, p[2] - b.z], n, sp, tune)) car.dentGen++;
  }
  function damageStep(car) {
    const D = car.dmg, d = car.d, rnd = typeof rng === 'function' ? rng : () => 0.5;
    // the ground gives a little where it is soft: a belly landing on a dune is not one on hardpan (data.js cushion)
    const ez = clamp(car.assist || 0, 0, 1) * tune.assistDamage;   // the easy first run: bumps count for less
    const sp = car.impact * (1 - ez) * (car.impactKind === 'ground' ? ((CATALOGUE.surfaces[World.sample(car.impactW.x, car.impactW.z).surf] || {}).cushion || 1) : 1);
    if (sp > tune.dmgMinSpeed && car.impactN.lengthSq() > 0.5) {
      const p = [car.impactP.x, car.impactP.y, car.impactP.z], n = [car.impactN.x, car.impactN.y, car.impactN.z];
      car.dmgMsgs.push(...Damage.hit(D, { speed: sp, p, n, zF: d.wheels[0].mount.z, zR: d.wheels[2].mount.z }, tune, rnd));
      const b = bodyAt(d, _ip);                          // dents are kept from the body model's origin
      if (Damage.dent(D, [p[0] - b.x, p[1] - b.y, p[2] - b.z], n, sp, tune)) car.dentGen++;
    }
    for (let i = 0; i < 4; i++) {
      const w = car.wheels[i];
      if (w.bottom > 0) { car.dmgMsgs.push(...Damage.wheelHit(D, i, 'bottom', w.bottom, tune, rnd).msgs); w.bottom = 0; }
      if (w.strike > 0) {
        const r = Damage.wheelHit(D, i, 'rock', w.strike, tune, rnd); w.strike = 0;
        if (r.puncture) { r.msgs.shift(); if (car.flat < 0) { car.flat = i; car.events.push('puncture'); } }
        car.dmgMsgs.push(...r.msgs);
      }
    }
  }

  function fail(car, why) {
    if (car.failure) return;
    car.failure = why; car.running = false; car.events.push('fail:' + why);
  }

  /** Hook the winch to the nearest anchor tree in front, within range. Returns the tree or null. */
  function winchHook(car, anchors) {
    const d = car.d;
    _fw.set(0, 0, 1).applyQuaternion(car.quat);
    const wp = _b.copy(d.winchPt).applyQuaternion(car.quat).add(car.pos);
    let best = null, bd = tune.winchRange;
    for (const a of anchors) {
      const dx = a.x - wp.x, dz = a.z - wp.z, dist = Math.hypot(dx, dz);
      if (dist < bd && (dx * _fw.x + dz * _fw.z) / dist > 0.35) { bd = dist; best = a; }
    }
    if (!best) return null;
    const y = World.height(best.x, best.z) + 0.8;
    car.winch = { x: best.x, y, z: best.z, len: Math.hypot(best.x - wp.x, y - wp.y, best.z - wp.z), reeling: false, load: 0 };
    return best;
  }

  // ---- The three.js rig ---------------------------------------------------------------------------
  const mats = {};
  function mat(hex, rough = 0.7, metal = 0) {
    const k = hex + rough + metal;
    return mats[k] || (mats[k] = new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal }));
  }
  function mesh(geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; return o;
  }
  const box = (w, h, l) => new THREE.BoxGeometry(w, h, l);
  const cyl = (r1, r2, hgt, seg = 14) => new THREE.CylinderGeometry(r1, r2, hgt, seg);

  /** Code-drawn engines for the cutaway: the petrol six and the turbo-diesel six have their own shapes. */
  function buildEngine(id) {
    const g = new THREE.Group(); g.name = 'engine-' + id;
    if (id === 'ironbark59') {
      const paint = mat('#d8d1bf', 0.55), alloy = mat('#9a9ca0', 0.35, 0.8), dark = mat('#2b2b2d', 0.6, 0.3);
      g.add(mesh(box(0.44, 0.5, 1.08), paint, 0, 0, 0));
      g.add(mesh(box(0.36, 0.16, 1.0), paint, 0, 0.33, 0));
      g.add(mesh(box(0.3, 0.08, 0.96), mat('#a39b88', 0.5, 0.2), 0, 0.45, 0));
      g.add(mesh(box(0.38, 0.14, 0.9), mat('#6a665d', 0.7), 0, -0.32, 0.02));                         // sump
      for (let i = 0; i < 6; i++) g.add(mesh(cyl(0.025, 0.025, 0.12, 8), dark, 0.1, 0.5, -0.42 + i * 0.168)); // injectors
      const snail = mesh(new THREE.TorusGeometry(0.11, 0.055, 10, 18), alloy, -0.32, 0.18, -0.32, 0, Math.PI / 2, 0); g.add(snail);
      g.add(mesh(cyl(0.09, 0.09, 0.14), alloy, -0.32, 0.18, -0.32, 0, 0, Math.PI / 2));
      g.add(mesh(cyl(0.06, 0.06, 0.7), dark, -0.3, 0.3, 0.05, Math.PI / 2, 0, 0));                  // intake pipe forward
      g.add(mesh(box(0.14, 0.24, 0.38), dark, 0.29, -0.02, 0.12));                                     // injection pump
      g.add(mesh(cyl(0.2, 0.2, 0.05, 20), mat('#1c1c1c', 0.8), 0, 0.05, 0.6, Math.PI / 2, 0, 0));      // fan
      g.add(mesh(cyl(0.07, 0.07, 0.1), alloy, 0.22, 0.12, 0.56, Math.PI / 2, 0, 0));                    // pulley
    } else if (id === 'coastline42') {
      const blue = mat('#3c4e63', 0.5, 0.2), red = mat('#8b2a20', 0.45, 0.3), dark = mat('#242424', 0.7);
      g.add(mesh(box(0.36, 0.42, 0.98), blue, 0, 0, 0));
      g.add(mesh(box(0.28, 0.12, 0.92), red, 0, 0.27, 0));                                            // rocker cover
      g.add(mesh(cyl(0.2, 0.2, 0.1, 22), dark, 0, 0.42, -0.05));                                       // air cleaner
      g.add(mesh(cyl(0.06, 0.06, 0.12), mat('#6d6d6d', 0.4, 0.7), 0, 0.33, -0.05));                    // carburettor
      g.add(mesh(box(0.1, 0.1, 0.8), mat('#6b5442', 0.8, 0.3), -0.23, 0.02, 0));                       // exhaust manifold
      g.add(mesh(box(0.3, 0.12, 0.85), mat('#2f3d4d', 0.6), 0, -0.27, 0.03));
      g.add(mesh(cyl(0.19, 0.19, 0.04, 20), dark, 0, 0.05, 0.55, Math.PI / 2, 0, 0));                   // fan
      g.add(mesh(cyl(0.05, 0.05, 0.16, 10), dark, 0.2, 0.18, 0.12, 0, 0, 0.4));                         // distributor
    } else {
      const m = mat('#2a2a2a', 0.5, 0.4);
      g.add(mesh(box(0.72, 0.42, 0.75), m, 0, 0, 0));
      g.add(mesh(box(0.2, 0.12, 0.7), mat('#b0281f', 0.4), 0.2, 0.26, 0, 0, 0, -0.5));
      g.add(mesh(box(0.2, 0.12, 0.7), mat('#b0281f', 0.4), -0.2, 0.26, 0, 0, 0, 0.5));
    }
    return g;
  }

  /** Code-drawn wagon body, used only if the ForgeGUI body cannot load. Labelled a placeholder. */
  function fallbackBody() {
    const g = new THREE.Group(); g.name = 'body-placeholder';
    const white = mat('#e6e1d4', 0.45, 0.1), teal = mat('#5b7f7c', 0.5), glass = mat('#1b2630', 0.1, 0.4), black = mat('#1d1d1d', 0.8);
    g.add(mesh(box(1.8, 0.62, 4.5), white, 0, 0.75, -0.1));
    g.add(mesh(box(1.82, 0.12, 4.52), teal, 0, 0.66, -0.1));
    g.add(mesh(box(1.68, 0.62, 2.6), glass, 0, 1.36, -0.55));
    g.add(mesh(box(1.7, 0.08, 2.62), white, 0, 1.69, -0.55));
    g.add(mesh(box(1.86, 0.3, 0.2), black, 0, 0.55, 2.28));
    return g;
  }

  const MUD_NOISE = `
    float mudH(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float mudN(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(mudH(i), mudH(i + vec3(1, 0, 0)), f.x), mix(mudH(i + vec3(0, 1, 0)), mudH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(mudH(i + vec3(0, 0, 1)), mudH(i + vec3(1, 0, 1)), f.x), mix(mudH(i + vec3(0, 1, 1)), mudH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;
  /** The red-dust cake: the body's lower panels shift toward pindan red as car.dust rises; mud: how much wet mud is on it, 0..1. */
  function dustMaterial(m, u, lo, hi, mud) {
    const own = m.userData.shine ? m.onBeforeCompile : null;   // a code-drawn body's paint reflects the sky more (bodies.js shine)
    m.onBeforeCompile = sh => {
      if (own) own(sh);
      sh.uniforms.uDust = u; sh.uniforms.uMud = mud;
      // aDent (applyDents): how crumpled this vertex is; the paint there is scraped back to grey primer and bare steel
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDustP;\nvarying float vDustY;\nattribute float aDent;\nvarying float vDent;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDustY = position.y; vDustP = position; vDent = aDent;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vDustP;\nvarying float vDustY;\nvarying float vDent;\nuniform float uDust;\nuniform float uMud;' + MUD_NOISE)
        .replace('#include <map_fragment>', `#include <map_fragment>
        { float k = uDust * (1.0 - smoothstep(${lo.toFixed(3)}, ${hi.toFixed(3)}, vDustY));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.21, 0.11), clamp(k, 0.0, 0.85));
          if (uMud > 0.004) {   // wet mud: thick below, thrown up the sides in splats, thinning towards the roof
            float up = (vDustY - (${lo.toFixed(3)})) / ${(hi - lo).toFixed(3)}, n = mudN(vDustP * ${(2.4 / (hi - lo)).toFixed(2)}) * 0.6 + mudN(vDustP * ${(6.4 / (hi - lo)).toFixed(2)}) * 0.4;
            float cover = smoothstep(0.0, 0.16, uMud * 1.5 + (n - 0.5) * 1.5 - 0.1 - max(0.0, up) * 0.85);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.105, 0.052, 0.027) * (0.75 + 0.6 * n), cover * 0.95);
          }
          float sc = clamp(vDent, 0.0, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.46, 0.46, 0.44), vec3(0.62, 0.61, 0.58), step(0.75, sc)), sc * 0.7); }`);
    };
    m.customProgramCacheKey = () => 'dust' + lo + hi + (m.userData.shine || '');
  }

  /**
   * Build the wagon's rig. models: { body, wheel } three.js scenes from the ForgeGUI GLBs, or null.
   * Returns an object the game syncs every frame.
   */
  function buildRig(car, models, opts = {}) {
    const d = car.d, v = d.v, root = new THREE.Group(); root.name = 'brumby';
    const rig = { root, car, wheels: [], dust: { value: 0 }, mud: { value: 0 }, bodyMats: [], cut: false };
    // body
    const bodyG = new THREE.Group(); root.add(bodyG); rig.bodyG = bodyG; let code = null;
    if (!v.model3d && v.body && typeof Bodies !== 'undefined') {   // a code-drawn body (bodies.js), in the build's paint
      const B = Bodies.build(v, d.shape, car.build.paint, opts);
      for (const m of B.paintMats) dustMaterial(m, rig.dust, 0.42, 0.82, rig.mud);
      rig.bodyModel = B.group; rig.anchors = B.anchors; rig.driver = B.driver; bodyG.add(B.group); rig.bodyMats.push(...B.mats); code = B;
    } else if (models && models.body) {
      const b = models.body.clone(true), M = v.model;
      b.scale.setScalar(M.scale); b.rotation.y = M.rotY;
      b.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = !opts.cheap;
        o.material = o.material.clone(); o.material.side = THREE.FrontSide;
        dustMaterial(o.material, rig.dust, -0.17, -0.02, rig.mud);
        rig.bodyMats.push(o.material);
      });
      rig.bodyModel = b; bodyG.add(b);
    } else { const b = fallbackBody(); rig.bodyModel = b; bodyG.add(b); b.traverse(o => { if (o.isMesh) rig.bodyMats.push(o.material = o.material.clone()); }); }
    // lights: lenses always, beams on H
    const lens = new THREE.MeshStandardMaterial({ color: '#fff6dc', emissive: '#ffe9b0', emissiveIntensity: 0.2 });
    rig.lensSide = { '-1': lens.clone(), '1': lens.clone() };   // each side its own, so one can be smashed (damage.js)
    const tail = new THREE.MeshStandardMaterial({ color: '#5a0d0a', emissive: '#ff2010', emissiveIntensity: 0.1 });
    rig.lens = lens; rig.tail = tail;
    for (const sx of [-1, 1]) {
      const l = mesh(code ? code.lampGeo[sx] : new THREE.CircleGeometry(0.1, 18), rig.lensSide[sx], sx * 0.58, 0, 0); bodyG.add(l); l.userData.front = true; l.userData.sx = sx;
      if (!code) { const t = mesh(box(0.1, 0.21, 0.03), tail, sx * 0.815, 0, 0); bodyG.add(t); t.userData.rear = true; }
    }
    if (code) { tail.color.set('#8e1410'); tail.roughness = 0.18; const t = mesh(code.tailGeo, tail, 0, 0, 0); t.castShadow = false; bodyG.add(t); t.userData.rear = true; }   // both tail lamps, shaped to the body
    rig.beams = [];
    for (const sx of [-1, 1]) {
      const s = new THREE.SpotLight('#ffeccc', 0, 70, 0.42, 0.5, 1.4); s.castShadow = false;
      const tgt = new THREE.Object3D(); bodyG.add(tgt); s.target = tgt; bodyG.add(s); rig.beams.push({ s, tgt, sx });
    }
    // snorkel (code-drawn: a black pipe up the right A-pillar)
    const snork = new THREE.Group(); snork.name = 'snorkel';
    const pipe = mat('#1a1a1a', 0.6);
    snork.add(mesh(cyl(0.055, 0.055, 1.0, 10), pipe, 0, 0.5, 0));
    snork.add(mesh(box(0.16, 0.14, 0.22), pipe, 0, 1.04, 0.05));
    bodyG.add(snork); rig.snorkel = snork;
    // engine (seen in the cutaway)
    rig.engines = {};
    for (const id of new Set([v.stockEngine, car.build.engine, 'ironbark59'])) { const eg = buildEngine(id); eg.visible = false; root.add(eg); rig.engines[id] = eg; }
    // axles: solid beam axles with diff pumpkins
    rig.axles = [0, 1].map(() => {
      const g = new THREE.Group(), steel = mat('#2a2826', 0.6, 0.5);
      g.add(mesh(cyl(0.05, 0.05, v.track - 0.25, 10), steel, 0, 0, 0, 0, 0, Math.PI / 2));
      g.add(mesh(new THREE.SphereGeometry(0.16, 12, 8), steel, 0.1, -0.02, 0));
      root.add(g); return g;
    });
    // wheels
    for (let i = 0; i < 4; i++) {
      const wg = new THREE.Group(), spin = new THREE.Group(); wg.add(spin);
      if (models && models.wheel) {
        const m = models.wheel.clone(true);
        m.rotation.y = d.wheels[i].left ? Math.PI / 2 : -Math.PI / 2;
        m.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
        spin.add(m); spin.userData.model = m;
      } else {
        const t = mesh(new THREE.CylinderGeometry(1, 1, 1, 24), mat('#1b1b1b', 0.9), 0, 0, 0, 0, 0, Math.PI / 2);
        spin.add(t); spin.userData.model = t;
      }
      root.add(wg); rig.wheels.push({ g: wg, spin });
    }
    // winch line
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    rig.line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: '#e8e0c8' })); rig.line.frustumCulled = false; rig.line.visible = false;
    applyBuild(rig);
    return rig;
  }

  /**
   * Where the body model's origin sits in the wagon's frame (from the CG), for this build. Dents are kept relative to
   * it, so a lift or new tyres move them with the panels.
   */
  function bodyAt(d, out) {
    const M = d.v.model;
    if (!d.v.model3d || !M) return out.set(0, (d.r - d.shape.tyreR0) + d.liftH - d.cgH, -d.cgZ);   // a code body: its origin on the ground at stock ride height
    return out.set(0, (d.r - d.cgH) + d.liftH - M.wheelY * M.scale, -d.cgZ + M.axleMidX * M.scale);
  }

  /** One direction for all the corners that share a point (panels meeting at an edge have their own normals there), so
   *  that a dent moves them together and no edge tears open. P, N: flat arrays of positions and normals. */
  function weldNormals(P, N) {
    let R = 1e-6; for (const q of P) R = Math.max(R, Math.abs(q));
    const st = R / 8000, first = new Map(), to = new Uint32Array(P.length / 3), W = new Float32Array(N.length), q = (v) => Math.round(v / st) + 9000;
    for (let k = 0, j = 0; j < P.length; k++, j += 3) {
      const key = (q(P[j]) * 20000 + q(P[j + 1])) * 20000 + q(P[j + 2]); let f = first.get(key); if (f === undefined) first.set(key, f = k); to[k] = f;
      W[f * 3] += N[j]; W[f * 3 + 1] += N[j + 1]; W[f * 3 + 2] += N[j + 2];
    }
    for (let k = 0, j = 0; j < P.length; k++, j += 3) { const f = to[k] * 3; if (to[k] === k) { const l = Math.hypot(W[f], W[f + 1], W[f + 2]) || 1; W[f] /= l; W[f + 1] /= l; W[f + 2] /= l; } W[j] = W[f]; W[j + 1] = W[f + 1]; W[j + 2] = W[f + 2]; }
    return W;
  }

  /**
   * Press the damage's dents into the body mesh. The first time, each body mesh gets its own copy of the geometry (the
   * GLB's is shared) and keeps its original positions and normals; every call starts again from those and applies all
   * the dents, so a rebuild, a load or a panel repair all give the right shape. A dent moves the panel along the push,
   * most at its centre, with a ripple so it reads as crumpled steel; aDent marks it for the scraped-paint shading. The
   * normals change only by what the dents changed, so the model's own smoothing (and its seams) stays as it was.
   */
  function applyDents(rig) {
    const car = rig.car, D = car.dmg; rig.dentGen = car.dentGen;
    if (!D || !rig.bodyModel || rig.bodyModel.name === 'body-placeholder') return;
    if (!rig.dentMeshes) {
      if (!D.dents.length) return;
      rig.dentMeshes = [];
      rig.bodyModel.traverse(o => {
        if (!o.isMesh) return;
        const g = o.geometry = o.geometry.clone();
        for (const k of Object.keys(g.attributes)) {   // the GLB interleaves position, normal and uv: give each its own array
          const a = g.attributes[k]; if (!a.isInterleavedBufferAttribute) continue;
          const n = a.itemSize, arr = new Float32Array(a.count * n), get = ['getX', 'getY', 'getZ', 'getW'];
          for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) arr[i * n + c] = a[get[c]](i);
          g.setAttribute(k, new THREE.BufferAttribute(arr, n, a.normalized));
        }
        if (!g.attributes.normal) g.computeVertexNormals();
        const N0 = g.attributes.normal.array.slice(), P0 = g.attributes.position.array.slice();
        g.computeVertexNormals(); const C0 = g.attributes.normal.array.slice(); g.attributes.normal.array.set(N0);
        g.setAttribute('aDent', new THREE.BufferAttribute(new Float32Array(P0.length / 3), 1));
        rig.dentMeshes.push({ o, g, P0, N0, C0, W0: weldNormals(P0, N0) });
      });
    }
    // mesh space -> the body frame (wagon axes, origin at the body model's origin) and back
    rig.root.updateMatrixWorld(true);
    const toBody = new THREE.Matrix4().copy(rig.bodyG.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(rig.bodyModel.position)).invert();
    const v = new THREE.Vector3(), nb = new THREE.Vector3(), nm = new THREE.Matrix3(), dents = D.dents, nd = dents.length, dmax = Math.max(1e-6, tune.dentMax);
    for (const m of rig.dentMeshes) {
      const rel = new THREE.Matrix4().multiplyMatrices(toBody, m.o.matrixWorld), inv = rel.clone().invert(); nm.getNormalMatrix(rel);
      const pos = m.g.attributes.position.array, dn = m.g.attributes.aDent.array, P0 = m.P0;
      for (let k = 0, j = 0; j < P0.length; k++, j += 3) {
        v.set(P0[j], P0[j + 1], P0[j + 2]).applyMatrix4(rel);
        let dx = 0, dy = 0, dz = 0, sc = 0, nbSet = false;
        for (let i = 0; i < nd; i++) {
          const t = dents[i], p = t.p, ex = v.x - p[0], ey = v.y - p[1], ez = v.z - p[2], d2 = ex * ex + ey * ey + ez * ez, r2 = t.r * t.r;
          if (d2 >= r2) continue;
          if (!nbSet) { nb.set(m.W0[j], m.W0[j + 1], m.W0[j + 2]).applyMatrix3(nm).normalize(); nbSet = true; }
          const u = 1 - d2 / r2, f = u * u * (0.72 + 0.28 * Math.sin(v.x * 23.1 + v.y * 17.7) * Math.sin(v.z * 19.3 - v.y * 11.9));
          // pushed in along the hit, and buckled in and out along the panel's own normal: crumpled steel, not a dimple
          const wr = m.o.userData.keepNormals ? 0 : t.depth * u * 0.35 * Math.sin(v.x * 41 + v.z * 37) * Math.sin(v.y * 43 - v.x * 29);
          dx += t.n[0] * t.depth * f + nb.x * wr; dy += t.n[1] * t.depth * f + nb.y * wr; dz += t.n[2] * t.depth * f + nb.z * wr;
          sc += u * u * (0.4 + 1.2 * t.depth / dmax);
        }
        dn[k] = Math.min(1, sc);
        if (sc === 0) { pos[j] = P0[j]; pos[j + 1] = P0[j + 1]; pos[j + 2] = P0[j + 2]; continue; }
        v.x += dx; v.y += dy; v.z += dz; v.applyMatrix4(inv);
        pos[j] = v.x; pos[j + 1] = v.y; pos[j + 2] = v.z;
      }
      const g = m.g, N = g.attributes.normal.array, keep = m.o.userData.keepNormals;   // a shut line's normals are not directions the paint faces (bodies.js)
      if (!keep) g.computeVertexNormals();
      for (let j = 0; j < N.length && !keep; j += 3) {     // the model's normal, turned by what the dents changed
        const x = m.N0[j] + N[j] - m.C0[j], y = m.N0[j + 1] + N[j + 1] - m.C0[j + 1], z = m.N0[j + 2] + N[j + 2] - m.C0[j + 2], l = Math.hypot(x, y, z) || 1;
        N[j] = x / l; N[j + 1] = y / l; N[j + 2] = z / l;
      }
      g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true; g.attributes.aDent.needsUpdate = true;
      g.computeBoundingSphere(); g.computeBoundingBox();
    }
  }

  /** Re-place the parts of the rig that depend on the build (lift, tyres, snorkel, engine). */
  function applyBuild(rig) {
    const car = rig.car, d = car.d, v = d.v, M = v.model;
    const bodyY = bodyAt(d, _a).y;
    if (rig.anchors) {   // a code body: its lamps, beams and snorkel where bodies.js says, the body on its origin
      rig.bodyModel.position.copy(_a);
      const A = rig.anchors, put = (p, o, sx) => o.set(sx * p[0], bodyY + p[1], -d.cgZ + p[2]);
      rig.bodyG.children.filter(o => o.userData.front || o.userData.rear).forEach(o => o.position.copy(_a));   // drawn in the body's own frame
      rig.beams.forEach(b => { put(A.beam, b.s.position, b.sx); b.tgt.position.copy(b.s.position).add(_a.set(b.sx * 0.5, -1.2, 18)); });
      rig.snorkel.visible = car.build.snorkel; put(A.snork, rig.snorkel.position, 1);
      for (const id in rig.engines) rig.engines[id].position.set(0, 0.62 + d.liftH + (d.r - d.shape.tyreR0) - d.cgH, v.engineBayZ - d.cgZ);
      const ty = d.t, ws = (2 * ty.radius) / 0.9526, wz = ty.width / 0.265;
      rig.wheels.forEach(w => { const m = w.spin.userData.model; if (m.isMesh && !m.geometry.parameters.depth) { m.scale.set(ty.radius, ty.width, ty.radius); } else m.scale.set(ws, ws, ws * wz * 0.95); });
      setCutaway(rig, rig.cut);
      return;
    }
    if (rig.bodyModel && rig.bodyModel.name !== 'body-placeholder') rig.bodyModel.position.copy(_a);
    else if (rig.bodyModel) rig.bodyModel.position.set(0, d.liftH + d.r - d.cgH - 0.394 + 0.05, -d.cgZ);
    const modelTo = (mx, my, mz, out) => out.set(mz * M.scale, bodyY + my * M.scale, -d.cgZ + M.axleMidX * M.scale - mx * M.scale);
    // headlight lenses face forward from the grille; tail lamps sit on the rear corners
    // (measured on the model: the round headlights' faces sit at model x -0.435, y -0.0575, z +-0.1155, behind the bullbar)
    rig.bodyG.children.filter(o => o.userData.front).forEach(o => { modelTo(-0.437, -0.0575, 0, o.position); o.position.x = o.userData.sx * 0.578; });
    // (the rear corner panels are 0.26 m in front of the spare wheel, and the model has its lamps painted there: these sit on them)
    rig.bodyG.children.filter(o => o.userData.rear).forEach((o, i) => { modelTo(0.468, -0.065, 0, o.position); o.position.x = (i ? 1 : -1) * 0.815; o.position.z += 0.257; });
    rig.beams.forEach(b => { modelTo(-0.47, -0.0575, 0, b.s.position); b.s.position.x = b.sx * 0.578; b.tgt.position.copy(b.s.position).add(_a.set(b.sx * 0.5, -1.2, 18)); });
    rig.snorkel.visible = car.build.snorkel;
    modelTo(-0.25, -0.1, -0.17, rig.snorkel.position); rig.snorkel.position.x = -0.92;
    for (const id in rig.engines) rig.engines[id].position.set(0, 0.62 + d.liftH + (d.r - 0.394) - d.cgH, v.engineBayZ - d.cgZ);
    const ty = d.t, ws = (2 * ty.radius) / 0.9526, wz = ty.width / 0.265;
    rig.wheels.forEach(w => { const m = w.spin.userData.model; if (m.isMesh && !m.geometry.parameters.depth) { m.scale.set(ty.radius, ty.width, ty.radius); } else m.scale.set(ws, ws, ws * wz * 0.95); });
    setCutaway(rig, rig.cut);
  }

  /** Workshop X-ray: the body goes see-through so the engine, axles and mounts show. */
  function setCutaway(rig, on) {
    rig.cut = on;
    for (const m of rig.bodyMats) { const see = m.userData.see; m.transparent = on || !!see; m.opacity = on ? Math.min(0.16, see || 1) : see || 1; m.depthWrite = !on && !(see < 1); m.needsUpdate = true; }   // see: glass is always see-through
    for (const id in rig.engines) rig.engines[id].visible = on && rig.car.build.engine === id && !rig.engineOut;
  }

  const _p = new THREE.Vector3(), _qq = new THREE.Quaternion();
  /** Place the rig for drawing: interpolate between the last two steps, shift by the floating origin. */
  function syncRig(rig, origin, alpha) {
    const car = rig.car, d = car.d;
    _p.lerpVectors(car.prevPos, car.pos, alpha); _qq.slerpQuaternions(car.prevQuat, car.quat, alpha);
    rig.root.position.set(_p.x - origin.x, _p.y, _p.z - origin.z); rig.root.quaternion.copy(_qq);
    for (let i = 0; i < 4; i++) {
      const w = car.wheels[i], dw = d.wheels[i], rw = rig.wheels[i];
      const L = w.ground ? w.L : car.d.v.susRest;
      rw.g.position.set(dw.mount.x, dw.mount.y - L - (car.flat === i ? 0.07 : 0), dw.mount.z);
      rw.g.rotation.set(0, w.steer, 0);
      rw.spin.rotation.x = w.spin;
    }
    for (let ax = 0; ax < 2; ax++) {
      const a = rig.wheels[ax * 2].g.position, b = rig.wheels[ax * 2 + 1].g.position, g = rig.axles[ax];
      g.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      g.rotation.z = Math.atan2(a.y - b.y, a.x - b.x);
    }
    rig.dust.value = car.dust; rig.mud.value = car.mud || 0;
    // headlights: a cracked lens dims its beam, a smashed one is dark (damage.js beams: [left, right], left is +x)
    // the glow disc shows over the model's own headlight only while it is lit, or as dark broken glass once smashed
    const bm = car.fx.beams;
    for (const o of rig.bodyG.children) if (o.userData.front) {
      const k = bm[o.userData.sx > 0 ? 0 : 1], m = rig.lensSide[o.userData.sx];
      o.visible = (car.lights && k > 0) || k === 0;
      m.emissiveIntensity = 3 * k; m.color.set(k > 0 ? '#fff6dc' : '#1c1d1e');
    }
    if (rig.dentGen !== car.dentGen) applyDents(rig);
    rig.tail.emissiveIntensity = car.brake > 0.1 && car.speed > 0.2 ? 2.5 : car.lights ? 0.8 : 0.1;
    rig.beams.forEach(b => { b.s.intensity = car.lights ? 60 * bm[b.sx > 0 ? 0 : 1] : 0; });
    // winch line
    if (car.winch) {
      rig.line.visible = true;
      const p = rig.line.geometry.attributes.position;
      _a.copy(d.winchPt).applyQuaternion(car.quat).add(car.pos);
      p.setXYZ(0, _a.x - origin.x, _a.y, _a.z - origin.z); p.setXYZ(1, car.winch.x - origin.x, car.winch.y, car.winch.z - origin.z); p.needsUpdate = true;
    } else rig.line.visible = false;
  }

  /** Somebody else's ute (Dazza's, a parked one, one that is stuck): the Banjo's body in a colour, on the ForgeGUI
   *  wheels. opts.driver: someone is at the wheel. userData.wheels: the four wheel groups, to spin. */
  function buildUte(models, colour = '#b8562c', opts = {}) {
    const v = CATALOGUE.vehicles.banjo, root = new THREE.Group(), wheels = [], x = v.track / 2, z = v.wheelbase / 2; root.name = 'bot-ute';
    const B = Bodies.build(v, shapeOf(v), colour, { cheap: !opts.driver }), lens = mat('#e9e4d4', 0.15, 0.1), tail = mat('#8e1410', 0.18, 0);
    if (B.driver) B.driver.visible = true; root.add(B.group);
    for (const [g, m] of [[B.lampGeo['1'], lens], [B.lampGeo['-1'], lens], [B.tailGeo, tail]]) if (g) root.add(mesh(g, m, 0, 0, 0));
    for (const [wx, wz] of [[x, z], [-x, z], [x, -z], [-x, -z]]) {
      const g = new THREE.Group(); g.position.set(wx, 0.39, wz);
      if (models && models.wheel) { const m = models.wheel.clone(true); m.scale.setScalar(0.788 / 0.9526); m.rotation.y = wx > 0 ? Math.PI / 2 : -Math.PI / 2; g.add(m); }
      else g.add(mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.26, 20), mat('#1e1e1e', 0.7), 0, 0, 0, 0, 0, Math.PI / 2));
      root.add(g); wheels.push(g);
    }
    root.traverse(o => { if (o.isMesh) o.castShadow = !/^(glass|lens|seam|art|glow)$/.test(o.name); });
    root.userData.wheels = wheels;
    return root;
  }

  return { newBuild, vehicleOf, shapeOf, bodyBoxes, derive, create, place, rebuild, control, step, shift, toggle4wd, toggleLow, winchHook, buildRig, applyBuild, setCutaway, syncRig, buildEngine, buildUte, yawOf, curve, hitAt, weldNormals, applyDents };
})();
