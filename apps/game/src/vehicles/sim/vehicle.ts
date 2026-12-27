/**
 * One vehicle, simulated. A sprung body on wheels that each move up and down on their own (or tied together by a live
 * axle), tyres that share one grip budget between driving, braking and cornering, and an engine that reaches the
 * wheels through a real clutch or converter, gearbox, transfer case and differentials.
 *
 * Nothing here knows about Babylon or Havok. The world is a Ground: a height and a surface. Run `step(1/60)`; inside
 * it takes short steps of its own, because a tyre and a spring change faster than a frame.
 *
 * Axes: the body's x is its left, y up, z forward. Steering, yaw and lean are positive to the LEFT inside this file;
 * the driver's controls are positive to the RIGHT, and are turned round once, in `step`.
 */
import type { SurfaceData } from '../types';
import type { AxleSpec, Spec, WheelSpec } from '../spec';
import { G } from '../spec';
import type { Ground } from './ground';
import { cohesionGrip, peakGrip, shape, sinking, stiffnessAt, type Sinking } from './tyre';
import { boostAt, engineDrag, fullLoad, headline, RPM, type Tune } from './engine';

/** Steps inside each sixtieth of a second. */
export const SUBSTEPS = 8;
const D = Math.PI / 180;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

export interface V3 { x: number; y: number; z: number }
export interface Q4 { x: number; y: number; z: number; w: number }
const v3 = (): V3 => ({ x: 0, y: 0, z: 0 });
const dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: V3, b: V3, o: V3) => { const x = a.y * b.z - a.z * b.y, y = a.z * b.x - a.x * b.z, z = a.x * b.y - a.y * b.x; o.x = x; o.y = y; o.z = z; return o; };
const unit = (a: V3) => { const l = Math.hypot(a.x, a.y, a.z) || 1; a.x /= l; a.y /= l; a.z /= l; return a; };

/** What the driver is doing. steer: -1 full left to 1 full right. */
export interface Controls {
  throttle: number; brake: number; steer: number; hand: number;
  /** Rider's weight on a motorcycle: -1 back, 1 forward. */
  lean?: number;
}

export interface Wheel {
  spec: WheelSpec;
  /** m of travel up from full droop, and how fast it is closing. */
  travel: number; rate: number;
  /** rad/s, positive rolling forward, and the angle it has turned through. */
  spin: number; angle: number;
  /** rad, positive left. */
  steer: number;
  /** N pressing on the ground, driving forward, pushing left. */
  load: number; drive: number; side: number;
  /** Combined slip as a share of the slip at peak grip: past 1 it is sliding. */
  slip: number;
  /** m/s the tread slips against the ground. */
  slipSpeed: number;
  down: boolean;
  surface: SurfaceData | null;
  /** m it has settled into soft ground, and how much of that it dug for itself. */
  sink: number; dig: number;
  /** World position of the contact, and the ground's direction there. */
  at: V3; normal: V3;
  /** Degrees C of the brake. */
  heat: number;
  /** ABS's hold on this brake: 1 is all of the pedal. */
  abs: number;
  /** Set by the bump stop, for sound and damage: m/s of the last hit. */
  bottomed: number;
  psi: number;
  flat: boolean;
  /** N m of drive reaching it. */
  torque: number;
  stretchLong: number; stretchSide: number;
}

/** What broken or bent parts take away: damage.ts keeps this up to date. 1 is as new. */
export interface Condition {
  power: number; cooling: number; brakes: number;
  /** rad the steering pulls, positive left. */
  pull: number;
  /** Damping left at each wheel, and m of sag. */
  damper: number[]; sag: number[];
  /** Half shafts that have let go, by wheel. */
  shaft: boolean[];
}

export interface Drive {
  /** -1 reverse, 0 neutral, 1 up. */
  gear: number;
  auto: boolean;
  four: boolean; low: boolean;
  /** Front and rear lockers switched on (needs the part). */
  lockFront: boolean; lockRear: boolean;
}

export class Vehicle {
  readonly spec: Spec;
  readonly wheels: Wheel[];
  /** World position of the centre of gravity, and which way the body faces. */
  readonly pos = v3();
  readonly rot: Q4 = { x: 0, y: 0, z: 0, w: 1 };
  readonly vel = v3();
  readonly spinRate = v3();
  /** Body directions in the world, kept up to date. */
  readonly left: V3 = { x: 1, y: 0, z: 0 };
  readonly up: V3 = { x: 0, y: 1, z: 0 };
  readonly fwd: V3 = { x: 0, y: 0, z: 1 };

  readonly drive: Drive = { gear: 1, auto: true, four: false, low: false, lockFront: false, lockRear: false };
  readonly controls: Controls = { throttle: 0, brake: 0, steer: 0, hand: 0, lean: 0 };
  readonly condition: Condition;
  /** Driver aids, on or off; the vehicle has to have them in the first place. */
  aids = true;
  /** Hold still on a slope with no pedals pressed. */
  hillHold = true;

  running = true;
  /** rad/s of the crank. */
  crank: number;
  boost = 0;
  /** Coolant, degrees C. */
  temp = 85;
  fuel: number;
  /** Litres an hour now. */
  burn = 0;
  clutchHeat = 0;
  /** rad of the average front wheel, positive left. */
  steer = 0;
  /** N m the engine is making, N m into the gearbox, and kW. */
  engineTorque = 0; inputTorque = 0; power = 0;
  /** N m at each driven axle's differential, for damage. */
  readonly axleTorque: number[];
  /** m/s along the ground the body faces. */
  speed = 0;
  /** g the driver feels: forward and to the left. */
  readonly felt = { forward: 0, left: 0 };
  /** Lean of a motorcycle, rad, positive left; true once it is down. */
  lean = 0; down = false;
  shifting = 0;
  tractionCut = 0;
  stabilityOn = false;
  odometer = 0;
  /** N at the ball from a trailer. */
  hitch = 0;

  private readonly tune: Tune;
  private readonly upShift: number[] = [];
  private readonly coupling: number;
  private readonly clutchMax: number;
  private readonly peak: number;
  private locked = false;
  private sinceShift = 9;
  private nextGear = 0;
  private readonly force = v3();
  private readonly torque = v3();
  private readonly hubs: { r: V3; v: number; tyreUp: number; pair: number; sideForce: number }[];
  private readonly touch: { r: V3; h: number; n: V3 }[];
  private readonly yawKick: number[];
  /** Brake held on a spinning wheel by traction control, 0 to 1. */
  private readonly grab: number[];
  private readonly sunk: Sinking = { depth: 0, drag: 0, long: 0.3 };
  private readonly before: { vx: number; vz: number; vy: number } = { vx: 0, vy: 0, vz: 0 };

  constructor(spec: Spec) {
    this.spec = spec;
    this.wheels = spec.wheels.map((w) => ({
      spec: w, travel: spec.axles[w.axle]!.droop, rate: 0, spin: 0, angle: 0, steer: 0, load: 0, drive: 0, side: 0, slip: 0, slipSpeed: 0, down: false,
      surface: null, sink: 0, dig: 0, at: v3(), normal: { x: 0, y: 1, z: 0 }, heat: 40, abs: 1, bottomed: 0, psi: spec.build.psi ?? w.tyre.psi, flat: false, torque: 0, stretchLong: 0, stretchSide: 0,
    }));
    this.condition = { power: 1, cooling: 1, brakes: 1, pull: 0, damper: spec.wheels.map(() => 1), sag: spec.wheels.map(() => 0), shaft: spec.wheels.map(() => true) };
    this.hubs = spec.wheels.map(() => ({ r: v3(), v: 0, tyreUp: 0, pair: 0, sideForce: 0 }));
    this.touch = spec.contacts.map(() => ({ r: v3(), h: -1e9, n: { x: 0, y: 1, z: 0 } }));
    this.yawKick = spec.wheels.map(() => 0); this.grab = spec.wheels.map(() => 0);
    this.axleTorque = spec.axles.map(() => 0);
    this.crank = spec.engine.idle / RPM;
    this.fuel = spec.tank;
    this.tune = { power: spec.power, drag: spec.engineDrag, boost: spec.boost, extra: spec.boostBar };
    const top = headline(spec.engine, this.tune), box = spec.gearbox;
    this.peak = top.nm;
    this.clutchMax = box.rating * 1.35 * spec.clutch;
    const stall = box.converter?.stall ?? spec.engine.launch;
    this.coupling = fullLoad(spec.engine, stall, spec.boost ? boostAt(spec.boost, stall) : 0, this.tune) / (stall / 1000) ** 2;
    // change up where the next gear would make more power than this one
    const kw = (rpm: number) => fullLoad(spec.engine, rpm, spec.boost ? boostAt(spec.boost, rpm) : 0, this.tune) * rpm;
    box.ratios.forEach((r, i) => {
      const next = box.ratios[i + 1], end = spec.engine.redline * 0.975;
      let at = end;
      if (next) for (let rpm = spec.engine.idle * 1.5; rpm < end; rpm += 25) if (kw(rpm) < kw((rpm * next) / r)) { at = rpm; break; }
      this.upShift.push(at);
    });
  }

  /** Engine revs a minute. */
  get rpm(): number { return this.crank * RPM; }
  get kmh(): number { return Math.abs(this.speed) * 3.6; }
  /** What the speedometer shows: read off the driven wheels, as a real one is, so wheelspin makes it lie. */
  get dial(): number {
    const d = this.driven(); let s = 0, n = 0;
    for (const a of d) for (const i of this.spec.axles[a]!.wheels) { s += Math.abs(this.wheels[i]!.spin) * this.wheels[i]!.spec.radius; n++; }
    return n ? (s / n) * 3.6 : this.kmh;
  }

  /** Axles the engine turns now. */
  driven(): number[] { return this.drive.four || this.spec.drive.layout !== 'part-time' ? this.spec.driven4 : this.spec.driven2; }

  /** Put it down at rest on the ground, facing `yaw` radians round to the left from +z. */
  place(x: number, z: number, yaw: number, ground: Ground): void {
    const s = this.spec, sin = Math.sin(yaw), cos = Math.cos(yaw), first = s.axles[0]!, last = s.axles[s.axles.length - 1]!;
    const under = (lx: number, lz: number) => ground.height(x + cos * lx + sin * (lz - s.cgZ), z - sin * lx + cos * (lz - s.cgZ));
    // lie along the slope it is put down on, so it does not drop on to one end and roll away
    const mean = (a: AxleSpec, side: number) => a.wheels.reduce((t, i) => t + (side === 0 || s.wheels[i]!.side === side ? under(s.wheels[i]!.x, s.wheels[i]!.z) : 0), 0) / (side === 0 ? a.wheels.length : 1);
    const long = first === last ? 1 : first.data.z - last.data.z, pitch = first === last ? 0 : Math.atan((mean(first, 0) - mean(last, 0)) / long);
    const roll = s.bike ? 0 : Math.atan(((mean(first, 1) - mean(first, -1)) / first.data.track + (mean(last, 1) - mean(last, -1)) / last.data.track) / 2);
    // turn to face yaw, then nose up by pitch, then left side up by roll
    const a = Math.sin(yaw / 2), b = Math.cos(yaw / 2), c = Math.sin(-pitch / 2), d = Math.cos(pitch / 2), e = Math.sin(roll / 2), f = Math.cos(roll / 2);
    const qx = b * c, qy = a * d, qz = -a * c, qw = b * d;
    this.rot.x = qx * f + qy * e; this.rot.y = qy * f - qx * e; this.rot.z = qz * f + qw * e; this.rot.w = qw * f - qz * e;
    this.pos.x = x; this.pos.y = 0; this.pos.z = z; this.axes();
    let y = -Infinity; const p = v3();
    for (const w of s.wheels) { this.point(w.x, 0, w.z, p); y = Math.max(y, ground.height(p.x, p.z) - p.y); }
    this.pos.y = y + 0.01;
    for (const v of [this.vel, this.spinRate]) { v.x = 0; v.y = 0; v.z = 0; }
    this.wheels.forEach((w) => { w.travel = s.axles[w.spec.axle]!.droop; w.rate = 0; w.spin = 0; w.sink = 0; w.dig = 0; w.stretchLong = 0; w.stretchSide = 0; });
    this.crank = s.engine.idle / RPM; this.boost = 0; this.drive.gear = 1; this.shifting = 0; this.lean = 0; this.down = false; this.locked = false; this.steer = 0;
    this.axes();
  }

  /** World position of a chassis point (x left, y up from the ground at rest, z forward). */
  point(x: number, y: number, z: number, out: V3): V3 {
    const { left: l, up: u, fwd: f, pos: p } = this, a = y - this.spec.cgY, b = z - this.spec.cgZ;
    out.x = p.x + l.x * x + u.x * a + f.x * b; out.y = p.y + l.y * x + u.y * a + f.y * b; out.z = p.z + l.z * x + u.z * a + f.z * b;
    return out;
  }

  /** Push on the body at a world point, N. Call before `step`; a trailer or a winch uses this. */
  push(fx: number, fy: number, fz: number, at: V3): void {
    const e = this.extra; e.f.x += fx; e.f.y += fy; e.f.z += fz;
    const rx = at.x - this.pos.x, ry = at.y - this.pos.y, rz = at.z - this.pos.z;
    e.t.x += ry * fz - rz * fy; e.t.y += rz * fx - rx * fz; e.t.z += rx * fy - ry * fx;
  }
  private readonly extra = { f: v3(), t: v3() };

  /** Change the velocity at a world point by an impulse, N s. */
  impulse(ix: number, iy: number, iz: number, at: V3): void {
    const m = this.spec.mass;
    this.vel.x += ix / m; this.vel.y += iy / m; this.vel.z += iz / m;
    const rx = at.x - this.pos.x, ry = at.y - this.pos.y, rz = at.z - this.pos.z;
    this.twist(ry * iz - rz * iy, rz * ix - rx * iz, rx * iy - ry * ix, 1);
  }

  /** How the velocity at a world point would change for an impulse there: what a joint needs to know. */
  reply(ix: number, iy: number, iz: number, at: V3, out: V3): V3 {
    const m = this.spec.mass, I = this.spec.inertia, L = this.left, U = this.up, f = this.fwd, rx = at.x - this.pos.x, ry = at.y - this.pos.y, rz = at.z - this.pos.z;
    const tx = ry * iz - rz * iy, ty = rz * ix - rx * iz, tz = rx * iy - ry * ix;
    const a = (tx * L.x + ty * L.y + tz * L.z) / I.x, b = (tx * U.x + ty * U.y + tz * U.z) / I.y, c = (tx * f.x + ty * f.y + tz * f.z) / I.z;
    const wx = L.x * a + U.x * b + f.x * c, wy = L.y * a + U.y * b + f.y * c, wz = L.z * a + U.z * b + f.z * c;
    out.x = ix / m + wy * rz - wz * ry; out.y = iy / m + wz * rx - wx * rz; out.z = iz / m + wx * ry - wy * rx;
    return out;
  }

  /** Velocity of the body at a world point. */
  velocityAt(at: V3, out: V3): V3 {
    const w = this.spinRate, rx = at.x - this.pos.x, ry = at.y - this.pos.y, rz = at.z - this.pos.z;
    out.x = this.vel.x + w.y * rz - w.z * ry; out.y = this.vel.y + w.z * rx - w.x * rz; out.z = this.vel.z + w.x * ry - w.y * rx;
    return out;
  }

  /** One frame. The controls are the driver's; everything else is worked out. */
  step(dt: number, ground: Ground): void {
    this.begin(dt, ground);
    const h = dt / SUBSTEPS;
    for (let i = 0; i < SUBSTEPS; i++) { this.forces(h, ground); this.integrate(h); this.move(h); }
    this.finish(dt);
  }

  /** Everything decided once a frame: steering, gears, aids, what is near the body. Then forces, integrate and move, then finish. */
  begin(dt: number, ground: Ground): void {
    const c = this.controls, s = this.spec;
    this.axes();
    this.before.vx = this.vel.x; this.before.vy = this.vel.y; this.before.vz = this.vel.z;
    const lock = s.data.steering.lock * D;
    if (s.bike) this.ride(dt, lock);
    else {
      const want = -clamp(c.steer, -1, 1) * lock + this.condition.pull;
      const most = 1.9 * dt * (0.5 + 0.5 * lock);   // hands can only turn a wheel so fast
      this.steer += clamp(want - this.steer, -most, most);
    }
    this.ackermann();
    if (this.drive.auto && this.running) this.shift(dt);
    this.aid(dt);
    // the ground under each part of the body that could touch, as a flat patch for this frame
    const p = v3();
    s.contacts.forEach((q, i) => {
      const t = this.touch[i]!; this.point(q.x, q.y, q.z, p);
      t.h = ground.height(p.x, p.z);
      if (p.y - t.h > 1.2) { t.n.x = 0; t.n.y = 1; t.n.z = 0; return; }
      const e = 0.25; t.n.x = (ground.height(p.x - e, p.z) - ground.height(p.x + e, p.z)) / (2 * e); t.n.z = (ground.height(p.x, p.z - e) - ground.height(p.x, p.z + e)) / (2 * e); t.n.y = 1;
      unit(t.n);
    });
    for (const w of this.wheels) { w.surface = ground.surface(w.at.x || this.pos.x, w.at.z || this.pos.z); w.bottomed = 0; }
  }

  finish(dt: number): void {
    const s = this.spec, e = s.engine;
    this.extra.f.x = this.extra.f.y = this.extra.f.z = this.extra.t.x = this.extra.t.y = this.extra.t.z = 0;
    this.axes();
    this.speed = dot(this.vel, this.fwd);
    const ax = (this.vel.x - this.before.vx) / dt, ay = (this.vel.y - this.before.vy) / dt + G, az = (this.vel.z - this.before.vz) / dt;
    const smooth = Math.min(1, dt * 12);
    this.felt.forward += ((ax * this.fwd.x + ay * this.fwd.y + az * this.fwd.z) / G - this.felt.forward) * smooth;
    this.felt.left += ((ax * this.left.x + ay * this.left.y + az * this.left.z) / G - this.felt.left) * smooth;
    this.odometer += Math.hypot(this.vel.x, this.vel.z) * dt;
    this.shifting = Math.max(0, this.shifting - dt); this.sinceShift += dt;
    if (this.shifting === 0 && this.nextGear !== 0) { this.drive.gear = this.nextGear; this.nextGear = 0; }
    // fuel, coolant and brakes
    this.power = Math.max(0, this.engineTorque) * this.crank / 1000;
    if (this.running) {
      const load = this.engineTorque / Math.max(1, this.peak);
      this.burn = Math.max(e.idleLph * (this.rpm / e.idle) * 0.6, this.power * e.bsfc * (1 + 0.35 * Math.max(0, 0.6 - load)));
      this.fuel = Math.max(0, this.fuel - (this.burn * dt) / 3600);
      if (this.fuel === 0) this.running = false;
    } else this.burn = 0;
    const air = 0.35 + 0.65 * Math.min(1, this.kmh / 60), heat = this.running ? 2.5 + this.power * 0.42 : 0;
    const open = clamp((this.temp - 80) / 12, 0.04, 1), shed = s.cooling * this.condition.cooling * air * open * Math.max(0, (this.temp - 28) / 65);
    this.temp += ((heat - shed) * dt) / (0.055 * (e.mass + 60));
    for (const w of this.wheels) w.heat += ((-(w.heat - 28) * (0.35 + Math.abs(this.speed) * 0.05)) / (w.spec.count * (s.bike ? 1.4 : 9))) * dt;
    this.clutchHeat = Math.max(0, this.clutchHeat - this.clutchHeat * dt / 14);
  }

  private axes(): void {
    const { x, y, z, w } = this.rot, l = this.left, u = this.up, f = this.fwd;
    l.x = 1 - 2 * (y * y + z * z); l.y = 2 * (x * y + z * w); l.z = 2 * (x * z - y * w);
    u.x = 2 * (x * y - z * w); u.y = 1 - 2 * (x * x + z * z); u.z = 2 * (y * z + x * w);
    f.x = 2 * (x * z + y * w); f.y = 2 * (y * z - x * w); f.z = 1 - 2 * (x * x + y * y);
  }

  /** The inside front wheel turns tighter than the outside one. */
  private ackermann(): void {
    const s = this.spec, d = this.steer, L = s.wheelbase;
    s.axles.forEach((a) => {
      for (const i of a.wheels) {
        const w = this.wheels[i]!;
        if (!a.data.steer) { w.steer = 0; continue; }
        if (Math.abs(d) < 1e-4 || !a.data.track) { w.steer = d; continue; }
        const R = L / Math.tan(d);   // to the left when positive
        w.steer = Math.atan(L / (R - w.spec.x * 0.8));
        if (R < 0 !== w.steer < 0) w.steer = d;
      }
    });
  }

  /** The rider: picks the lean that makes the turn asked for, and steers to suit the lean the bike actually has. */
  private ride(dt: number, lock: number): void {
    const v = Math.abs(this.speed), s = this.spec, up = this.up, l = this.left;
    // lean measured about the direction it is travelling, positive to the left
    this.lean = Math.atan2(-l.y, up.y < 0.05 ? 0.05 : up.y);
    if (Math.abs(this.lean) > 68 * D || up.y < 0.2) this.down = true;
    const w = this.wheels[1]!, grip = w.surface ? w.surface.mu * w.spec.tyre.grip[w.surface.kind] : 1;
    const most = Math.atan(0.86 * grip) * clamp(v / 9, 0, 1);
    this.leanWant += (-clamp(this.controls.steer, -1, 1) * most - this.leanWant) * Math.min(1, dt * 5.5);
    const slow = clamp((v - 2) / 4, 0, 1), balance = Math.atan((s.wheelbase * G * Math.tan(this.lean)) / Math.max(4, v * v));
    const want = (1 - slow) * -this.controls.steer * lock * 0.75 + slow * clamp(balance, -lock, lock);
    this.steer += clamp(want - this.steer, -5 * dt, 5 * dt);
    // the right hand: ease off before the front goes over the top, let go of the lever before the back does.
    // Sitting back asks for the wheelie and holds it at its balance.
    const pitch = Math.asin(clamp(this.fwd.y, -1, 1)), rate = -dot(this.spinRate, l), back = Math.max(0, -(this.controls.lean ?? 0));
    const nose = pitch - this.slopeNow, soon = nose + 0.28 * rate, limit = 0.05 + 0.43 * back;   // where the nose will be in a moment, and how high is wanted
    this.gasHand = this.wheels[1]!.down || nose > 0.9 ? 1 - clamp((soon - limit) * 4, 0, 1) : 1;
    this.brakeHand = this.wheels[0]!.down ? 1 - clamp((-nose - 0.07) * 9 - rate * 0.9, 0, 0.95) : 1;
    // weight over the bars as it rears, and a dab of back brake if that is not enough
    this.shuffle = clamp((soon - limit) * 4 + 1.2 * this.controls.throttle * (1 - back) * clamp((v - 2) / 3, 0, 1), -1, 2);   // up over the tank when hard on the gas
    this.dab = clamp((soon - limit - 0.18) * 4, 0, 1);
    if (this.wheels[0]!.down && this.wheels[1]!.down) {
      const a = this.wheels[0]!.at, b = this.wheels[1]!.at; this.slopeNow += (Math.atan2(a.y - b.y, Math.hypot(a.x - b.x, a.z - b.z)) - this.slopeNow) * Math.min(1, dt * 10);
    }
  }
  private leanWant = 0;
  private slopeNow = 0;
  private gasHand = 1;
  private brakeHand = 1;
  private shuffle = 0;
  private dab = 0;

  /** Change gear, by hand or from the box's own logic. Returns false when it will not go. */
  select(gear: number): boolean {
    const box = this.spec.gearbox, d = this.drive;
    if (gear < (box.reverse ? -1 : 0) || gear > box.ratios.length || gear === d.gear) return false;
    if (gear === this.nextGear && this.shifting > 0) return true;   // already on its way: asking again must not start it over
    if (gear < 0 && this.speed > 1.5) return false;
    if (gear > 0 && this.speed < -1.5) return false;
    if (gear > 0 && Math.abs(this.syncRpm(gear)) > this.spec.engine.redline * 1.06) return false;   // it would buzz the engine
    this.nextGear = gear; if (gear === 0) { d.gear = 0; this.nextGear = 0; }
    this.shifting = box.shift; this.sinceShift = 0;
    if (box.kind !== 'auto' && box.kind !== 'dct') this.locked = false;
    return true;
  }

  /** Part-time four-wheel drive and low range, with the rules a transfer case has. Returns why not, or ''. */
  transfer(four: boolean, low: boolean): string {
    const t = this.spec.drive.transfer;
    if (four && this.spec.driven4.length === this.spec.driven2.length && this.spec.drive.layout !== 'awd') return 'This one is two-wheel drive';
    if (low && !t) return 'No low range';
    if (low !== this.drive.low && Math.abs(this.speed) > 1.4) return 'Slow to a crawl first';
    if (low && !four && this.spec.drive.layout === 'part-time') return 'Low range needs 4WD';
    if (four !== this.drive.four && Math.abs(this.speed) > 22) return 'Under 80 to lock the hubs';
    this.drive.four = four; this.drive.low = low;
    return '';
  }

  /** Overall reduction in a gear: engine turns for one turn of the driven wheels, negative in reverse. */
  reduction(gear: number): number {
    if (gear === 0) return 0;
    const s = this.spec, t = s.drive.transfer;
    return (gear < 0 ? -s.gearbox.reverse : s.gearbox.ratios[gear - 1]!) * s.drive.final * (t ? (this.drive.low ? t.low : t.high) : 1);
  }

  /** Engine revs this road speed would need in a gear. */
  syncRpm(gear: number): number {
    const a = this.driven()[0]; if (a === undefined) return 0;
    return (this.speed / this.wheels[this.spec.axles[a]!.wheels[0]!]!.spec.radius) * this.reduction(gear) * RPM;
  }

  private shift(dt: number): void {
    void dt;
    const d = this.drive, box = this.spec.gearbox, e = this.spec.engine, g = d.gear;
    if (g <= 0 || this.shifting > 0) return;
    const t = this.controls.throttle, n = box.ratios.length;
    const easy = e.idle + (e.redline - e.idle) * (e.fuel === 'diesel' ? 0.42 : 0.3);
    const point = (gear: number) => easy + (this.upShift[gear - 1]! - easy) * Math.pow(clamp((t - 0.15) / 0.65, 0, 1), 1.2);
    const rpm = this.syncRpm(g), skip = box.kind === 'amt';
    const wait = box.kind === 'auto' || box.kind === 'amt' ? 0.5 : 0.25;
    const climbing = this.fwd.y > 0.2 && (d.low || this.speed < 7);   // half way up a hill is no place to change gear
    if (climbing) { if (g > 1 && rpm < e.idle * 1.8 && this.sinceShift > wait) this.select(g - 1); return; }
    if (g < n && rpm > point(g) && this.sinceShift > wait && this.controls.brake < 0.1) {
      let to = g + 1;
      if (skip) while (to < n && this.syncRpm(to + 1) > e.launch * (1.02 + 0.12 * t) && to < g + 3) to++;
      this.select(to); return;
    }
    // sitting on the limiter with the wheels turning faster than the road: take the next gear if it will still pull
    if (g < n && this.rpm > e.redline * 0.965 && this.sinceShift > 0.8 && rpm > point(g) * 0.55 && this.syncRpm(g + 1) > e.idle * 1.6) { this.select(g + 1); return; }
    if (g > 1 && this.sinceShift > wait) {
      let to = g;
      while (to > 1 && this.syncRpm(to - 1) < point(to - 1) * (skip ? 0.72 : 0.8)) to--;
      if (to < g && (this.syncRpm(g) < e.idle * 1.35 || t > 0.35 || this.controls.brake > 0.05 || this.syncRpm(g) < easy * 0.6)) this.select(Math.max(to, box.kind === 'auto' || skip || box.kind === 'dct' ? 1 : g - 1));
    }
  }

  /** Traction and stability control, where it is fitted. */
  private aid(dt: number): void {
    const a = this.spec.data.aids, v = Math.abs(this.speed);
    let spin = 0;
    for (const i of this.driven()) for (const j of this.spec.axles[i]!.wheels) { const w = this.wheels[j]!; if (w.down) spin = Math.max(spin, (w.spin * w.spec.radius - this.speed) * Math.sign(this.drive.gear || 1) - Math.max(1.6, v * 0.08) * (w.surface?.spread ?? 1)); }
    const wants = this.aids && a.traction && !this.drive.low && spin > 0;
    this.tractionCut = clamp(this.tractionCut + (wants ? 5 * spin * dt : -2.4 * dt), 0, 0.85);
    this.stabilityOn = false; this.yawKick.fill(0);
    // off road it brakes whichever wheel of a pair is spinning, so the one with grip gets the drive
    for (const i of this.driven()) {
      const [l, r] = this.spec.axles[i]!.wheels; if (r === undefined || l === undefined) continue;
      const apart = (this.wheels[l]!.spin - this.wheels[r]!.spin) * this.wheels[l]!.spec.radius, over = this.aids && a.traction && v < 12 && this.controls.throttle > 0.02 ? Math.abs(apart) - 0.5 - v * 0.12 : -1;
      const fast = apart * Math.sign(this.drive.gear || 1) > 0 ? l : r;
      for (const w of [l, r]) this.grab[w] = clamp(this.grab[w]! + (w === fast && over > 0 ? over * 1.6 : -3) * dt, 0, 0.45);
    }
    if (!this.aids || !a.stability || this.spec.bike || v < 8 || this.speed < 0 || this.drive.low) return;
    const L = this.spec.wheelbase, mu = this.wheels[0]!.surface?.mu ?? 1, yaw = dot(this.spinRate, this.up);
    const most = (0.95 * mu * G) / v, want = clamp((v * this.steer) / (L * (1 + (v / 27) ** 2)), -most, most), off = yaw - want;
    if (Math.abs(off) < 0.1 + 0.6 / v) return;
    this.stabilityOn = true;
    const k = clamp((Math.abs(off) - 0.1) * 1.6, 0, 0.7), turningLeft = off > 0;
    // yawing too far left: hold the right front; not turning left enough: hold the left rear
    const over = Math.sign(off) === Math.sign(yaw), front = this.spec.axles[0]!.wheels, rear = this.spec.axles[1]!.wheels;
    if (over) this.yawKick[turningLeft ? front[1]! : front[0]!] = k;
    else this.yawKick[turningLeft ? rear[1]! : rear[0]!] = k * 0.6;
    this.tractionCut = Math.max(this.tractionCut, k * 0.9);
  }

  /** All the forces at this instant, added up on the body and on each wheel. */
  forces(h: number, ground: Ground): void {
    const s = this.spec, F = this.force, T = this.torque, U = this.up, Lf = this.left, Fw = this.fwd, vel = this.vel, W = this.spinRate, wet = ground.wet ?? 0;
    this.axes();
    F.x = this.extra.f.x; F.y = this.extra.f.y; F.z = this.extra.f.z; T.x = this.extra.t.x; T.y = this.extra.t.y; T.z = this.extra.t.z;
    const f = tf, a = ta, u = tu, n = tn, fg = tfg, lg = tlg, c = tc, cp = tcp, vh = tvh, vc = tvc, Fc = tFc;

    for (let i = 0; i < this.wheels.length; i++) {
      const w = this.wheels[i]!, ws = w.spec, ax = s.axles[ws.axle]!, hub = this.hubs[i]!, tyre = ws.tyre;
      const y = ws.y + (w.travel - ax.droop) - s.cgY, z = ws.z - s.cgZ, r = hub.r;
      r.x = Lf.x * ws.x + U.x * y + Fw.x * z; r.y = Lf.y * ws.x + U.y * y + Fw.y * z; r.z = Lf.z * ws.x + U.z * y + Fw.z * z;
      c.x = this.pos.x + r.x; c.y = this.pos.y + r.y; c.z = this.pos.z + r.z;
      vh.x = vel.x + W.y * r.z - W.z * r.y + U.x * w.rate; vh.y = vel.y + W.z * r.x - W.x * r.z + U.y * w.rate; vh.z = vel.z + W.x * r.y - W.y * r.x + U.z * w.rate;
      hub.v = dot(vh, U); hub.tyreUp = 0; hub.pair = 0; hub.sideForce = 0;
      // wheel plane
      const cs = Math.cos(w.steer), sn = Math.sin(w.steer);
      f.x = Fw.x * cs + Lf.x * sn; f.y = Fw.y * cs + Lf.y * sn; f.z = Fw.z * cs + Lf.z * sn;
      a.x = Lf.x * cs - Fw.x * sn; a.y = Lf.y * cs - Fw.y * sn; a.z = Lf.z * cs - Fw.z * sn;
      if (ax.data.suspension === 'solid') { const o = this.wheels[ax.wheels[ws.side > 0 ? 1 : 0]!]!, tilt = ((w.travel - o.travel) * ws.side) / ax.data.track; a.x += U.x * tilt; a.y += U.y * tilt; a.z += U.z * tilt; unit(a); }
      cross(f, a, u);
      const rad = tyre.radius - (w.flat ? tyre.radius * 0.17 : 0), crown = tyre.crown ?? 0;
      // where the tread meets the ground: seven points round the bottom of the tyre, then the best fit between them
      let best = -1e9, bi = 0;
      if (u.y > 0.12) {
        for (let k = 0; k < 7; k++) {
          const dd = (k - 3) * 0.27 * rad, dn = Math.sqrt(rad * rad - dd * dd) - crown;
          const px = c.x + f.x * dd - u.x * dn, py = c.y + f.y * dd - u.y * dn - crown, pz = c.z + f.z * dd - u.z * dn;
          const p = ground.height(px, pz) - w.sink - py; pens[k] = p;
          if (p > best) { best = p; bi = k; }
        }
      }
      if (best <= 0) {
        w.down = false; w.load = 0; w.drive = 0; w.side = 0; w.slip = 0; w.slipSpeed = 0; w.stretchLong = 0; w.stretchSide = 0;
        w.at.x = c.x - U.x * rad; w.at.y = c.y - U.y * rad; w.at.z = c.z - U.z * rad;
        w.sink = Math.max(0, w.sink - h * 0.5);
        continue;
      }
      let dStar = (bi - 3) * 0.27 * rad;
      if (bi > 0 && bi < 6) {
        const l0 = pens[bi - 1]!, r0 = pens[bi + 1]!, bend = l0 - 2 * best + r0;
        if (bend < -1e-6) { const t = clamp((0.5 * (l0 - r0)) / bend, -0.5, 0.5); dStar += t * 0.27 * rad; best -= 0.25 * (l0 - r0) * t; }
      }
      const dn = Math.sqrt(Math.max(0.01, rad * rad - dStar * dStar)) - crown;
      cp.x = c.x + f.x * dStar - u.x * dn; cp.y = c.y + f.y * dStar - u.y * dn - crown; cp.z = c.z + f.z * dStar - u.z * dn;
      // which way the ground pushes: back through the wheel's middle, tipped by any side slope
      const flat = Math.hypot(a.x, a.z) || 1, hx = a.x / flat, hz = a.z / flat, half = tyre.width * 0.5;
      const slope = (ground.height(cp.x + hx * half, cp.z + hz * half) - ground.height(cp.x - hx * half, cp.z - hz * half)) / tyre.width;
      const sinD = dStar / rad, cosD = Math.sqrt(1 - sinD * sinD), u0 = Math.sqrt(1 - f.y * f.y) || 1;
      n.x = ((-f.x * f.y) / u0) * cosD - f.x * sinD - hx * slope; n.y = ((1 - f.y * f.y) / u0) * cosD - f.y * sinD; n.z = ((-f.z * f.y) / u0) * cosD - f.z * sinD - hz * slope;
      unit(n); if (n.y < 0.15) { n.y = 0.15; unit(n); }
      const pen = Math.min(best * n.y, rad * 0.4), kt = stiffnessAt(tyre, w.flat ? tyre.psi * 0.12 : w.psi, ws.count);
      const N = clamp(kt * pen - 0.012 * kt * h * 12 * dot(vh, n), 0, tyre.load * ws.count * 9);
      const surf = w.surface!;
      cross(a, n, fg); unit(fg); cross(n, fg, lg);
      const cx = cp.x - this.pos.x, cy = cp.y - this.pos.y, cz = cp.z - this.pos.z;
      vc.x = vel.x + W.y * cz - W.z * cy; vc.y = vel.y + W.z * cx - W.x * cz; vc.z = vel.z + W.x * cy - W.y * cx;
      const vx = dot(vh, fg), vy = dot(vc, lg), roll = rad - pen * 0.35, tread = w.spin * roll, vsx = vx - tread, av = Math.abs(vx);
      // slip stretches the tyre; rolling lets it go again
      const relax = 1 + (av * h) / tyre.relax;
      w.stretchLong = (w.stretchLong - vsx * h) / relax; w.stretchSide = (w.stretchSide - vy * h) / relax;
      const spread = surf.spread, kPeak = tyre.peak.slip * spread, aPeak = Math.tan(tyre.peak.angle * D) * (1 + (spread - 1) * 0.6);
      const calm = 0.012 / (1 + vx * vx * 0.25), mu = Math.max(0.05, (peakGrip(tyre, surf, N, ws.count, wet) + cohesionGrip(tyre, surf, w.psi)) * (w.flat ? 0.6 : 1));
      let sx = (w.stretchLong - calm * vsx) / tyre.relax / kPeak, sy = (w.stretchSide - calm * vy) / tyre.relax / aPeak;
      const lean = -dot(a, n);   // the wheel's own lean to the left of the ground's straight-up
      sy += (crown ? 0.8 : 0.1) * (lean / Math.sqrt(Math.max(0.1, 1 - lean * lean))) / (3 * mu);
      let sl = Math.hypot(sx, sy);
      const most = 1 + 5 * Math.min(1, Math.max(av, Math.abs(tread)) / 3);
      if (sl > most) { const k = most / sl; w.stretchLong *= k; w.stretchSide *= k; sx *= k; sy *= k; sl = most; }
      const grip = sl > 1e-6 ? (mu * N * shape(sl, surf.slide)) / sl : 0, fx = grip * sx, fy = grip * SIDE * sy;
      // soft ground: settle, dig in when spinning, and drag
      const spinning = Math.abs(vsx), soft = surf.soft;
      let drag = 0;
      if (soft) {
        w.dig = clamp(w.dig + h * soft.dig * clamp(spinning - 0.4, 0, 3) * Math.min(1.6, N / (tyre.load * ws.count)) - (w.dig * av * h) / (4.5 * this.sunk.long), 0, soft.max);
        sinking(tyre, surf, N, ws.count, kt, w.dig, ws.axle > 0 && this.speed > 0.5 ? 0.6 : 1, this.sunk);
        w.sink += (this.sunk.depth - w.sink) * Math.min(1, h * (2.5 + av / 0.3)); drag = this.sunk.drag;
      } else { w.sink = Math.max(0, w.sink - h * (0.3 + av * 0.5)); w.dig = w.sink; }
      drag *= clamp(vx / 0.3, -1, 1);
      w.down = true; w.load = N; w.drive = fx; w.side = fy; w.slip = sl; w.slipSpeed = Math.hypot(vsx, vy);
      w.at.x = cp.x; w.at.y = cp.y; w.at.z = cp.z; w.normal.x = n.x; w.normal.y = n.y; w.normal.z = n.z;
      const long = fx - drag;
      Fc.x = n.x * N + fg.x * long + lg.x * fy; Fc.y = n.y * N + fg.y * long + lg.y * fy; Fc.z = n.z * N + fg.z * long + lg.z * fy;
      const upward = dot(Fc, U); hub.tyreUp = upward;
      Fc.x -= U.x * upward; Fc.y -= U.y * upward; Fc.z -= U.z * upward;
      hub.sideForce = dot(Fc, Lf);
      // the links carry part of the dive under brakes and the squat under power straight to the tyre
      hub.pair = ((ws.z > s.cgZ ? 1 : -1) * ax.data.anti * dot(Fc, Fw) * s.cgY) / s.wheelbase;
      F.x += Fc.x; F.y += Fc.y; F.z += Fc.z;
      T.x += cy * Fc.z - cz * Fc.y; T.y += cz * Fc.x - cx * Fc.z; T.z += cx * Fc.y - cy * Fc.x;
    }

    for (const ax of s.axles) this.suspend(ax, h);
    this.driveline(h);
    this.rest(h, ground);
  }

  /** Springs, dampers, bump stops and bars of one axle: push the body up, press the wheels down. */
  private suspend(ax: AxleSpec, h: number): void {
    const U = this.up, d = ax.data, g = G * U.y, ids = ax.wheels, two = ids.length === 2;
    const li = ids[0]!, ri = two ? ids[1]! : li, wl = this.wheels[li]!, wr = this.wheels[ri]!, hl = this.hubs[li]!, hr = this.hubs[ri]!, cond = this.condition;
    const solid = two && d.suspension === 'solid', mid = (wl.travel + wr.travel) / 2, midRate = (wl.rate + wr.rate) / 2;
    const at = solid ? d.spread : 1;
    const push = (w: Wheel, i: number, other: Wheel) => {
      const x = (solid ? mid + (w.travel - mid) * at : w.travel) - cond.sag[i]!, v = solid ? midRate + (w.rate - midRate) * at : w.rate;
      let k = Math.max(0, ax.rate * (x + ax.preload));
      const c = (v > 0 ? ax.bump : ax.rebound) * cond.damper[i]!, sp = Math.abs(v);
      k += Math.sign(v) * c * (sp < 0.45 ? sp : 0.45 + (sp - 0.45) * 0.5);
      const over = w.travel - (ax.travel - 0.025);
      if (over > 0) { k += (ax.rate * 22 * over * over) / 0.025 + (w.rate > 0 ? ax.bump * 1.5 * w.rate : 0); if (over > 0.025 && w.rate > 0.4) w.bottomed = Math.max(w.bottomed, w.rate); }
      if (w.travel < 0) k += ax.rate * 10 * w.travel;
      return [k, ax.bar * (w.travel - other.travel)] as const;
    };
    const [sl, bl] = push(wl, li, wr), [sr, br] = two ? push(wr, ri, wl) : [0, 0];
    // side force acts at the roll centre: the share below it goes through the links, pressing one tyre and lifting the other
    const side = hl.sideForce + (two ? hr.sideForce : 0), geo = two ? (side * d.rollCentre) / d.track : 0;
    const linkL = hl.pair + geo, linkR = two ? hr.pair - geo : 0;
    const half = d.track / 2, inner = half * at;
    this.lift(sl * 1, inner, ax, U); this.lift(bl - linkL, half, ax, U);
    if (two) { this.lift(sr, -inner, ax, U); this.lift(br - linkR, -half, ax, U); }
    // the wheels' own up and down
    if (solid) {
      const heave = (hl.tyreUp + hr.tyreUp - sl - sr - bl - br + linkL + linkR) / ax.mass - g;
      const roll = (half * (hl.tyreUp - hr.tyreUp - bl + br + linkL - linkR) - inner * (sl - sr)) / ax.roll;
      hl.v += (heave + roll * half) * h; hr.v += (heave - roll * half) * h;
    } else {
      const m = ax.mass / ids.length;
      hl.v += ((hl.tyreUp - sl - bl + linkL) / m - g) * h;
      if (two) hr.v += ((hr.tyreUp - sr - br + linkR) / m - g) * h;
    }
  }

  /** An upward push of n newtons on the body, x metres left on an axle. */
  private lift(n: number, x: number, ax: AxleSpec, U: V3): void {
    const F = this.force, T = this.torque, L = this.left, Fw = this.fwd, z = ax.data.z - this.spec.cgZ;
    const rx = L.x * x + Fw.x * z, ry = L.y * x + Fw.y * z, rz = L.z * x + Fw.z * z, fx = U.x * n, fy = U.y * n, fz = U.z * n;
    F.x += fx; F.y += fy; F.z += fz;
    T.x += ry * fz - rz * fy; T.y += rz * fx - rx * fz; T.z += rx * fy - ry * fx;
  }

  /**
   * Engine to wheels. The crank and every wheel are free to spin; clutch, differentials and brakes are links between
   * them, each able to pass only so much torque. Solving the links together each step is what makes an open diff spin
   * its light wheel, a locker drag both, a clutch slip and a part-time transfer case bind on bitumen.
   */
  private driveline(h: number): void {
    const s = this.spec, e = s.engine, box = s.gearbox, d = this.drive, c = this.controls, ws = this.wheels, cond = this.condition;
    for (let i = 0; i < ws.length; i++) { spin0[i] = ws[i]!.spin; if (ws[i]!.down) ws[i]!.spin -= (ws[i]!.drive * (ws[i]!.spec.tyre.radius * 0.985) * h) / ws[i]!.spec.inertia; }
    let axles = this.driven();
    // a snapped shaft: an open diff spins the broken end and drives nothing, and so does an open centre with one axle gone
    if (!cond.shaft.every(Boolean)) {
      const all = axles.length; axles = axles.filter((a) => { const ax = s.axles[a]!, good = ax.wheels.filter((i) => cond.shaft[i]).length; return good === ax.wheels.length || (good > 0 && ax.diff.kind !== 'open'); });
      if (axles.length < all && s.centre.kind === 'open') axles = [];
    }
    const engaged = box.ratios.length > 0 && axles.length > 0;
    // ---- the engine's own torque
    const Ie = e.inertia * s.flywheel, rpm = this.crank * RPM, hold = this.shifting > 0 && box.kind !== 'auto' && box.kind !== 'dct';
    let thr = clamp(c.throttle * (1 - this.tractionCut) * this.gasHand, 0, 1);
    if (hold) thr = 0;
    const limit = s.data.limiter; if (limit && d.gear > 0) thr = Math.min(thr, clamp((limit - this.speed * 3.6) / 3, 0, 1));
    let te = 0;
    if (this.running) {
      const b = this.tune.boost;
      if (b) { const want = boostAt(b, rpm) * (0.1 + 0.9 * thr); this.boost += (want - this.boost) * Math.min(1, h / (want > this.boost ? b.lag : 0.15)); }
      te = rpm < e.redline ? thr * fullLoad(e, rpm, this.boost, this.tune) * cond.power : 0;
      te -= engineDrag(e, rpm, thr, c.throttle < 0.02 && (c.brake > 0.05 || d.low) ? 1 : 0, this.tune);
      if (rpm < e.idle) te += Math.min(0.4 * this.peak, ((e.idle - rpm) / 120) * 0.35 * this.peak) + e.drag * 0.3;
    } else te = this.crank > 0 ? -e.drag * 1.5 : 0;
    this.engineTorque = te;
    this.crank = Math.max(0, this.crank + (te / Ie) * h);

    const gear = this.shifting > 0 && this.nextGear !== 0 && !hold ? this.nextGear : d.gear, Gr = hold || !engaged ? 0 : this.reduction(gear);
    let total = 0; for (const a of axles) total += s.axles[a]!.share;
    let slow = 0, inv = 1 / Ie;
    for (const a of axles) { const ax = s.axles[a]!, k = ax.share / total / ax.wheels.length; for (const i of ax.wheels) { slow += k * ws[i]!.spin; inv += (Gr * k) ** 2 / ws[i]!.spec.inertia; } }
    // ---- how much the clutch or the converter can pass
    const sync = slow * Gr * RPM;
    let cap = 0, extra = 1;
    if (Gr !== 0) {
      if (box.converter) {
        const sr = clamp(sync / Math.max(1, rpm), 0, 1.2);
        cap = this.coupling * (rpm / 1000) ** 2 * clamp((1 - sr) / 0.12 + 0.3, 0.3, 1) * (thr < 0.04 ? 0.4 : 1);
        extra = 1 + (box.converter.multiply - 1) * clamp(1 - sr / 0.86, 0, 1);
        const lock = gear >= 2 && sr > 0.86 && rpm > e.idle * 1.25;
        if (lock) { cap = this.clutchMax; extra = 1; }
        if (this.shifting > 0) cap = Math.min(cap, this.peak * 1.1);
      } else {
        const launch = e.idle * 1.05 + (e.launch - e.idle * 1.05) * Math.sqrt(thr);
        if (this.locked) { if (sync < e.idle * 0.72) this.locked = false; } else if (sync > (thr > 0.02 ? Math.min(launch * 0.96, rpm * 0.985) : e.idle * 1.02)) this.locked = true;
        cap = this.locked ? this.clutchMax : clamp(1 + (rpm - launch) / (e.launch * 0.12), 0, 1.7) * Math.max(0, te, thr * 0.6 * this.peak * (rpm > launch ? 1 : 0));   // a spinning flywheel pushes even when the limiter cuts in
        if (c.brake > 0.25 && c.throttle < 0.02 && !d.low && sync < e.idle * 1.35) { this.locked = false; cap = 0; }   // clutch in before it stalls against the brakes
        cap = Math.min(cap, this.clutchMax) * (this.clutchHeat > 1 ? clamp(1.6 - 0.6 * this.clutchHeat, 0.25, 1) : 1);
      }
    }
    if (s.bike) cap *= 1 - 0.95 * this.dab;   // clutch in with the back brake
    if (hold && this.nextGear > 0) this.crank += (Math.max(e.idle, this.syncRpm(this.nextGear)) / RPM - this.crank) * Math.min(1, h * 11);

    // ---- solve the links together
    let through = 0; const most = cap * h, eff = box.efficiency;
    for (let i = 0; i < ws.length; i++) {
      const w = ws[i]!, sp = w.spec, hot = w.heat > 420 ? clamp(1 - (w.heat - 420) / 700, 0.35, 1) : 1;
      const pedal = Math.max(c.brake * this.brakeHand, s.bike && i === 1 ? this.dab : 0, this.hillHold && Math.abs(this.speed) < 0.35 && c.throttle < 0.03 && this.running ? 0.5 : 0);
      // ABS: let go as the wheel starts to lock, take hold again as it spins back up
      if (s.data.brakes.abs && pedal > 0.02 && w.down && Math.abs(this.speed) > 1.6) {
        const slip = (this.speed - w.spin * sp.radius) / Math.abs(this.speed), limitSlip = sp.tyre.peak.slip * (w.surface?.spread ?? 1) * 1.15;
        w.abs = clamp(w.abs + (slip > limitSlip ? -26 : 9) * h, 0.08, 1);
      } else w.abs = 1;
      brakes[i] = (pedal * sp.brake * w.abs + (this.yawKick[i]! + this.grab[i]!) * sp.brake + c.hand * sp.park) * hot * cond.brakes * h;
      if (w.down) brakes[i]! += (w.surface?.roll ?? 0.012) * (1 + (this.speed / 48) ** 2) * (1 + (w.surface?.kind === 'road' ? 0.4 * Math.max(0, 1 - w.psi / sp.tyre.psi) : -0.25 * Math.max(0, 1 - w.psi / sp.tyre.psi)) + (w.flat ? 5 : 0)) * w.load * sp.radius * h;
      used[i] = 0;
    }
    let axleGiven = 0;
    for (let it = 0; it < 7; it++) {
      if (cap > 0) {
        let now = 0; for (const a of axles) { const ax = s.axles[a]!, k = ax.share / total / ax.wheels.length; for (const i of ax.wheels) now += k * ws[i]!.spin; }
        const want = clamp(through + (this.crank - Gr * now) / inv, -most, most), j = want - through; through = want;
        this.crank -= j / Ie;
        for (const a of axles) { const ax = s.axles[a]!, k = ax.share / total / ax.wheels.length; for (const i of ax.wheels) if (cond.shaft[i]) ws[i]!.spin += (j * Gr * k * (j > 0 ? eff : 1)) / ws[i]!.spec.inertia; }
        if (it === 0 && extra > 1 && through > 0) for (const a of axles) { const ax = s.axles[a]!, k = ax.share / total / ax.wheels.length; for (const i of ax.wheels) if (cond.shaft[i]) ws[i]!.spin += (through * (extra - 1) * Gr * k * eff) / ws[i]!.spec.inertia; }
        axleGiven = Math.abs(through * Gr * extra) / h;
      }
      // between the axles
      if (axles.length > 1 && s.centre.kind !== 'open') {
        const A = s.axles[axles[0]!]!, B = s.axles[axles[1]!]!; let wa = 0, wb = 0, ia = 0, ib = 0;
        for (const i of A.wheels) { wa += ws[i]!.spin / A.wheels.length; ia += 1 / ws[i]!.spec.inertia / A.wheels.length ** 2; }
        for (const i of B.wheels) { wb += ws[i]!.spin / B.wheels.length; ib += 1 / ws[i]!.spec.inertia / B.wheels.length ** 2; }
        const lim = this.link(s.centre, axleGiven) * h, want = clamp(across + (wa - wb) / (ia + ib), -lim, lim), j = want - across; across = want;
        for (const i of A.wheels) ws[i]!.spin -= j / A.wheels.length / ws[i]!.spec.inertia;
        for (const i of B.wheels) ws[i]!.spin += j / B.wheels.length / ws[i]!.spec.inertia;
      }
      // between the wheels of an axle
      for (const a of axles) {
        const ax = s.axles[a]!; if (ax.wheels.length < 2 || !cond.shaft[ax.wheels[0]!] || !cond.shaft[ax.wheels[1]!]) continue;
        const on = a === 0 ? d.lockFront : d.lockRear, diff = ax.diff;
        if (diff.kind === 'open' || (diff.kind === 'locker' && !on)) { if (diff.kind === 'open') { /* gears and bearings drag a little */ } }
        const lim = (diff.kind === 'locker' ? (on ? 1e6 : 25) : diff.kind === 'lsd' ? this.link(diff, (axleGiven * ax.share) / total) : 20) * h;
        const l = ws[ax.wheels[0]!]!, r = ws[ax.wheels[1]!]!, want = clamp(diffs[a]! + (l.spin - r.spin) / (1 / l.spec.inertia + 1 / r.spec.inertia), -lim, lim), j = want - diffs[a]!; diffs[a] = want;
        l.spin -= j / l.spec.inertia; r.spin += j / r.spec.inertia;
      }
      // brakes and rolling drag
      for (let i = 0; i < ws.length; i++) { const w = ws[i]!, I = w.spec.inertia, want = clamp(used[i]! - w.spin * I, -brakes[i]!, brakes[i]!), j = want - used[i]!; used[i] = want; w.spin += j / I; }
    }
    across = 0; diffs.fill(0);
    this.inputTorque = through / h;
    for (let a = 0; a < s.axles.length; a++) this.axleTorque[a] = axles.includes(a) ? ((through * Gr * extra) / h) * (s.axles[a]!.share / total) : 0;
    if (!box.converter && Gr !== 0) this.clutchHeat += (Math.abs(this.crank - slow * Gr) * Math.abs(through)) / (75000 * (box.rating / 400) * s.clutch);
    // what the wheels were given, the body feels the other way
    let kick = 0;
    for (let i = 0; i < ws.length; i++) {
      const w = ws[i]!; kick += (w.spec.inertia * (w.spin - spin0[i]!)) / h; w.angle += w.spin * h; w.torque = axles.includes(w.spec.axle) ? this.axleTorque[w.spec.axle]! / s.axles[w.spec.axle]!.wheels.length : 0;
      w.heat += (Math.abs(used[i]! * w.spin) / (480 * w.spec.count * (s.bike ? 1.6 : s.mass > 5000 ? 22 : 8)));
    }
    const L = this.left; this.torque.x -= L.x * kick; this.torque.y -= L.y * kick; this.torque.z -= L.z * kick;
  }

  /** N m a limited-slip or locked differential can hold across itself. */
  private link(d: { kind: string; preload?: number; bias?: number }, torque: number): number {
    return d.kind === 'locker' ? 1e6 : (d.preload ?? 0) + (d.bias ?? 0) * torque;
  }

  /** Air, water, body on ground, and a rider's balance. */
  private rest(h: number, ground: Ground): void {
    void h;
    const s = this.spec, F = this.force, T = this.torque, v = this.vel, W = this.spinRate, U = this.up, sp = Math.hypot(v.x, v.y, v.z);
    const air = 0.6 * s.cda * sp; F.x -= v.x * air; F.y -= v.y * air; F.z -= v.z * air;
    if (s.down[0] || s.down[1]) { const q = this.speed * this.speed; this.lift(-s.down[0] * q, 0, s.axles[0]!, U); this.lift(-s.down[1] * q, 0, s.axles[s.axles.length - 1]!, U); }
    if (ground.water) {
      const wl = ground.water(this.pos.x, this.pos.z), base = this.pos.y - s.cgY, deep = Math.min(wl - base, 1.8);
      if (deep > 0.05) {
        const area = s.data.dims.width * Math.max(0, deep - 0.15), flat = Math.hypot(v.x, v.z);
        F.x -= 620 * area * flat * v.x; F.z -= 620 * area * flat * v.z;
        const under = Math.max(0, deep - (s.contacts.find((q) => q.what === 'belly')?.y ?? 0.3));
        F.y += Math.min(1.25 * s.mass * G, 1000 * G * s.data.dims.width * s.data.dims.length * 0.62 * under * 0.55) - (under > 0 ? v.y * s.mass * 1.2 : 0);
        const nose = tcp; this.point(0, s.intake, s.data.hull.nose[1] * 0.8, nose);
        if (this.running && wl > nose.y) this.running = false;
      }
    }
    // bumpers, belly and roof
    const k0 = (s.mass * G) / 0.045, p = tc;
    for (let i = 0; i < s.contacts.length; i++) {
      const q = s.contacts[i]!, t = this.touch[i]!; if (t.h < -1e8) continue;
      this.point(q.x, q.y, q.z, p);
      const deep = (t.h - p.y) * t.n.y; if (deep <= 0) continue;
      const rx = p.x - this.pos.x, ry = p.y - this.pos.y, rz = p.z - this.pos.z;
      const vx = v.x + W.y * rz - W.z * ry, vy = v.y + W.z * rx - W.x * rz, vz = v.z + W.x * ry - W.y * rx, vn = vx * t.n.x + vy * t.n.y + vz * t.n.z;
      const N = Math.max(0, k0 * Math.min(deep, 0.3) - 0.09 * k0 * vn), sx = vx - t.n.x * vn, sy = vy - t.n.y * vn, sz = vz - t.n.z * vn, vt = Math.hypot(sx, sy, sz);
      const fr = vt > 1e-3 ? (0.55 * N * Math.min(1, vt / 0.15)) / vt : 0;
      const fx = t.n.x * N - sx * fr, fy = t.n.y * N - sy * fr, fz = t.n.z * N - sz * fr;
      F.x += fx; F.y += fy; F.z += fz; T.x += ry * fz - rz * fy; T.y += rz * fx - rx * fz; T.z += rx * fy - ry * fx;
      if (N > 0 && vn < -0.4) this.scraped = Math.max(this.scraped, -vn);
    }
    if (s.bike && !this.down) {
      // the rider's hands, knees and the gyroscopes hold the lean asked for; there is only so much of that
      const f = this.fwd, l = this.left, lean = Math.atan2(-l.y, Math.max(0.05, U.y)), rate = -dot(W, f), most = s.mass * G * 0.42;
      const slow = Math.abs(this.speed) < 2 ? 1.6 : 1, t = clamp(s.inertia.z * (240 * (this.leanWant - lean) - 27 * rate) * slow, -most * slow, most * slow);
      T.x -= f.x * t; T.y -= f.y * t; T.z -= f.z * t;
      const sway = clamp((this.controls.lean ?? 0) + this.shuffle, -1, 1) * DRIVER_PUSH; T.x += l.x * sway; T.y += l.y * sway; T.z += l.z * sway;
      // keeping it in line: the rider steers into a slide and works the bars to turn at the rate the lean asks for
      const v0 = Math.abs(this.speed), slide = v0 > 2 ? Math.atan2(dot(v, l), v0) : 0, yr = dot(W, U);
      const turn = v0 > 2 ? (G * Math.tan(clamp(lean, -1, 1))) / v0 : (this.speed * Math.tan(this.steer)) / s.wheelbase;
      const some = this.wheels[0]!.load + this.wheels[1]!.load > 0 ? s.mass * G * s.wheelbase * 0.3 : 0;
      const yd = clamp(s.inertia.y * (9 * (turn - yr) + 22 * slide), -some, some); T.x += U.x * yd; T.y += U.y * yd; T.z += U.z * yd;
    }
  }
  /** m/s of the hardest body-on-ground hit since it was last read; read it and set it back to 0. */
  scraped = 0;

  /** Forces into speeds. */
  integrate(h: number): void {
    const s = this.spec, F = this.force, U = this.up, v = this.vel, rise = dot(F, U) * (1 / s.sprung - 1 / s.mass);
    v.x += (F.x / s.mass + U.x * rise) * h; v.y += (F.y / s.mass + U.y * rise - G) * h; v.z += (F.z / s.mass + U.z * rise) * h;
    this.twist(this.torque.x, this.torque.y, this.torque.z, h);
  }

  /** Turn a world torque into spin, about the body's own axes. */
  private twist(tx: number, ty: number, tz: number, h: number): void {
    const I = this.spec.inertia, L = this.left, U = this.up, f = this.fwd, w = this.spinRate;
    let a = w.x * L.x + w.y * L.y + w.z * L.z, b = w.x * U.x + w.y * U.y + w.z * U.z, c = w.x * f.x + w.y * f.y + w.z * f.z;
    const ta0 = tx * L.x + ty * L.y + tz * L.z, tb = tx * U.x + ty * U.y + tz * U.z, tc0 = tx * f.x + ty * f.y + tz * f.z, gy = h === 1 ? 0 : 1;
    const na = a + ((ta0 - gy * (I.z - I.y) * b * c) / I.x) * h, nb = b + ((tb - gy * (I.x - I.z) * c * a) / I.y) * h, nc = c + ((tc0 - gy * (I.y - I.x) * a * b) / I.z) * h;
    a = clamp(na, -14, 14); b = clamp(nb, -14, 14); c = clamp(nc, -14, 14);
    w.x = L.x * a + U.x * b + f.x * c; w.y = L.y * a + U.y * b + f.y * c; w.z = L.z * a + U.z * b + f.z * c;
  }

  /** Speeds into places. */
  move(h: number): void {
    const s = this.spec, U = this.up, v = this.vel, w = this.spinRate, p = this.pos, q = this.rot;
    for (let i = 0; i < this.wheels.length; i++) {
      const wh = this.wheels[i]!, r = this.hubs[i]!.r, ax = s.axles[wh.spec.axle]!;
      const body = (v.x + w.y * r.z - w.z * r.y) * U.x + (v.y + w.z * r.x - w.x * r.z) * U.y + (v.z + w.x * r.y - w.y * r.x) * U.z;
      wh.rate = clamp(this.hubs[i]!.v - body, -12, 12); wh.travel += wh.rate * h;
      if (wh.travel > ax.travel + 0.035) { wh.travel = ax.travel + 0.035; if (wh.rate > 0) wh.rate = 0; } else if (wh.travel < -0.04) { wh.travel = -0.04; if (wh.rate < 0) wh.rate = 0; }
    }
    p.x += v.x * h; p.y += v.y * h; p.z += v.z * h;
    const k = h * 0.5, x = q.x + k * (w.x * q.w + w.y * q.z - w.z * q.y), y = q.y + k * (w.y * q.w + w.z * q.x - w.x * q.z), z = q.z + k * (w.z * q.w + w.x * q.y - w.y * q.x), ww = q.w - k * (w.x * q.x + w.y * q.y + w.z * q.z);
    const l = Math.hypot(x, y, z, ww); q.x = x / l; q.y = y / l; q.z = z / l; q.w = ww / l;
  }
}

/** Peak grip sideways as a share of peak grip under brakes: a tyre is a little better at one than the other. */
const SIDE = 0.93;
/** N m a rider can put into the pitch by moving their weight. */
const DRIVER_PUSH = 190;
// scratch: one vehicle steps at a time, so these can be shared
const tf = v3(), ta = v3(), tu = v3(), tn = v3(), tfg = v3(), tlg = v3(), tc = v3(), tcp = v3(), tvh = v3(), tvc = v3(), tFc = v3();
const pens = new Float64Array(7), brakes = new Float64Array(12), used = new Float64Array(12), spin0 = new Float64Array(12), diffs = new Float64Array(6);
let across = 0;
