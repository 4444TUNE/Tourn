/**
 * Trailers. A trailer is a vehicle with no engine, joined to whatever tows it at one point. The joint is solved with
 * the rest of the physics, many times a frame, so nose weight presses on the tow bar, a tail-heavy van starts to sway
 * at speed, and a heavy one shoves you down a hill, all without being told to.
 */
import trailers from '../data/vehicles/trailers.json';
import type { Ground } from './sim/ground';
import { SUBSTEPS, Vehicle, type V3 } from './sim/vehicle';
import { G, type AxleSpec, type Spec, type WheelSpec } from './spec';
import type { Axle, Catalogue, VehicleData } from './types';

export interface TrailerData {
  name: string; basis: string; coupling: 'ball' | 'turntable';
  /** kg empty, and the most it may weigh loaded. */
  tare: number; limit: number;
  /** [y, z] of the centre of gravity, empty. */
  cg: [number, number];
  dims: { length: number; width: number; height: number };
  /** [y, z] of the coupling. */
  ball: [number, number];
  track: number;
  /** z of each axle. */
  axles: number[];
  dual?: boolean; tyre: string;
  hz: number; damp: [number, number]; travel: [bump: number, droop: number]; suspension: Axle['suspension']; unsprung: number;
  /** Braking at full pedal as a share of its loaded weight; 0 for none. */
  brakes: number;
  cda: number;
  hull: { belly: number; tail: [number, number]; roof: [number, number, number]; halfWidth: number };
  /** [y, z] where a load sits by default. */
  load: [number, number];
}

export const TRAILERS = trailers.items as unknown as Record<string, TrailerData>;

/** An engine that is not there: the simulation needs the shape of one, never its torque. */
const NO_ENGINE = { name: 'None', layout: '', aspiration: 'natural', fuel: 'diesel', litres: 0, mass: 0, idle: 600, redline: 1000, launch: 700, torque: [[0, 0], [1000, 0]], drag: 0, inertia: 1, bsfc: 0, idleLph: 0, dims: { length: 0, width: 0, height: 0 }, mounts: '', bell: '', loom: '', exhaustMm: 0, sound: '', price: 0 } as const;
const NO_BOX = { name: 'None', kind: 'manual', ratios: [], reverse: 0, rating: 1, bell: '', efficiency: 1, shift: 0, mass: 0, length: 0, price: 0 } as const;

/** A trailer with a load on it, worked out for the simulation. */
export function trailerSpec(id: string, c: Catalogue, load = 0, at?: [number, number]): Spec {
  const t = TRAILERS[id]; if (!t) throw new Error(`No trailer called "${id}"`);
  const tyre = c.tyres[t.tyre]; if (!tyre) throw new Error(`No tyre called "${t.tyre}"`);
  const [ly, lz] = at ?? t.load, mass = t.tare + load, cgY = (t.tare * t.cg[0] + load * ly) / mass, cgZ = (t.tare * t.cg[1] + load * lz) / mass;
  const middle = t.axles.reduce((a, b) => a + b, 0) / t.axles.length, arm = t.ball[1] - middle, n = t.axles.length, count = t.dual ? 2 : 1;
  const nose = (mass * G * (cgZ - middle)) / arm, onAxle = (mass * G - nose) / n;
  const wheels: WheelSpec[] = [], axles: AxleSpec[] = [], axleMass = t.unsprung + tyre.mass * 2 * count;
  // springs are chosen for the trailer at its limit, so an empty one rides hard and skips, as they do
  const full = ((t.limit * G * 0.9) / n / G - axleMass) / 2, rate = full * (2 * Math.PI * t.hz) ** 2, critical = 2 * Math.sqrt(rate * full), now = (onAxle / G - axleMass) / 2;
  const radius = tyre.radius - onAxle / 2 / (tyre.stiffness * count);
  t.axles.forEach((z, i) => {
    const data: Axle = { z, track: t.track, suspension: t.suspension, hz: t.hz, damp: t.damp, bump: t.travel[0], droop: t.travel[1], bar: 0, rollCentre: 0.5, spread: 0.6, anti: 0, unsprung: t.unsprung, tyre: t.tyre, ...(t.dual ? { dual: true } : {}) };
    const axle: AxleSpec = { data, wheels: [], mass: axleMass, roll: tyre.mass * 2 * count * (t.track / 2) ** 2 + (t.unsprung * t.track ** 2) / 14, rate, bump: critical * t.damp[0], rebound: critical * t.damp[1], bar: rate * 0.2, travel: t.travel[0] + t.travel[1], droop: t.travel[1], preload: (now * G) / rate - t.travel[1], share: 0, diff: { kind: 'open' } };
    for (const side of [1, -1]) {
      axle.wheels.push(wheels.length);
      wheels.push({ axle: i, side, x: (side * t.track) / 2, y: radius, z, tyre, count, radius, stiffness: tyre.stiffness * count, inertia: 0.72 * tyre.mass * count * tyre.radius ** 2 + 0.15 * count, brake: (t.brakes * mass * G * tyre.radius) / (2 * n), park: 0 });
    }
    axles.push(axle);
  });
  const { length: L, width: W } = t.dims, h = t.hull, contacts: Spec['contacts'] = [];
  for (const x of [-1, 1]) {
    contacts.push({ what: 'tail', x: x * h.halfWidth * 0.85, y: h.tail[0], z: h.tail[1] }, { what: 'belly', x: x * h.halfWidth * 0.7, y: h.belly, z: arm * 0.35 }, { what: 'roof', x: x * h.halfWidth * 0.85, y: h.roof[0], z: h.roof[1] }, { what: 'roof', x: x * h.halfWidth * 0.85, y: h.roof[0], z: h.roof[2] });
  }
  const yaw = (mass * (L * L * 0.52 + W * W)) / 12;   // L counts the drawbar, which weighs next to nothing
  const data = {
    name: t.name, category: 'tow', year: 0, blurb: '', basis: t.basis, kerb: t.tare, front: 0, cg: cgY, dims: t.dims, axles: axles.map((a) => a.data),
    drive: { layout: 'none', final: 1, shaft: 1e9 }, engine: '', gearbox: '', steering: { lock: 0, ratio: 1 }, brakes: { g: t.brakes, bias: 0.5, park: 0, abs: t.coupling === 'turntable' }, aids: { traction: false, stability: false },
    aero: { cda: t.cda }, hull: { belly: h.belly, nose: [h.belly, arm], tail: h.tail, roof: h.roof, halfWidth: h.halfWidth }, bay: {}, seats: [], tank: 0, colours: [], parts: [], class: { g: [0, 1], top: [0, 0] },
  } as unknown as VehicleData;
  return {
    id, build: { vehicle: id, parts: [] }, data, engine: NO_ENGINE as unknown as Spec['engine'], gearbox: NO_BOX as unknown as Spec['gearbox'], drive: data.drive, bike: false, mass, sprung: mass - axleMass * n, cgY, cgZ,
    inertia: { x: yaw, y: yaw, z: mass * (0.36 * W) ** 2 * (t.dims.height > 2 ? 1.6 : 1) }, wheelbase: arm, wheels, axles, driven2: [], driven4: [], centre: { kind: 'open' }, axleLoads: t.axles.map(() => onAxle),
    power: 1, engineDrag: 1, cooling: 1, clutch: 1, flywheel: 1, boost: undefined, boostBar: 0, shaft: 1e9, boxRating: 1, cda: t.cda, down: [0, 0], intake: 9, lift: 0, tank: 0, guard: 0, light: 1, exhaustMm: 0, contacts, fitted: [], ball: { y: t.ball[0], z: t.ball[1] },
  };
}

/** kg pressing down on the tow ball with the trailer standing level. 8 to 12 per cent of its weight tows straight. */
export function noseWeight(s: Spec): number {
  const zs = s.axles.map((a) => a.data.z), middle = zs.reduce((a, b) => a + b, 0) / zs.length;
  return (s.mass * (s.cgZ - middle)) / (s.ball!.z - middle);
}

export type Coupling = { ok: boolean; why: string };
/** Whether a vehicle may tow a trailer: the right coupling, and no more than it is rated for. */
export function canTow(tow: Spec, trailer: Spec, kind: TrailerData['coupling']): Coupling {
  if (!tow.ball || !tow.data.tow) return { ok: false, why: `The ${tow.data.name} has no tow bar` };
  const turntable = tow.data.tow.kg > 12000;
  if (turntable !== (kind === 'turntable')) return { ok: false, why: turntable ? 'It has a turntable, not a tow ball' : 'That needs a turntable' };
  if (trailer.mass > tow.data.tow.kg) return { ok: false, why: `${Math.round(trailer.mass)} kg is more than its ${tow.data.tow.kg} kg limit` };
  return { ok: true, why: '' };
}

const v = (): V3 => ({ x: 0, y: 0, z: 0 });
const pa = v(), pb = v(), va = v(), vb = v(), ra = v(), rb = v();

/** A tow vehicle and its trailer, stepped together. */
export class Rig {
  readonly trailer: Vehicle;
  /** N at the ball: down on the tow bar, and pulling back. */
  readonly pull = { down: 0, back: 0 };
  /** rad between the two, positive when the trailer's nose points left of the tow vehicle's. */
  angle = 0;
  /** True once the joint has folded past where the bodies touch. */
  jackknifed = false;

  constructor(readonly tow: Vehicle, trailer: Spec) {
    if (!tow.spec.ball) throw new Error(`The ${tow.spec.data.name} has nothing to hitch to`);
    this.trailer = new Vehicle(trailer); this.trailer.running = false; this.trailer.crank = 0; this.trailer.hillHold = false;
  }

  /** Stand the trailer straight behind the tow vehicle, coupled up. */
  hitch(ground: Ground): void {
    const t = this.tow, b = t.spec.ball!, s = this.trailer.spec, reach = s.ball!.z - s.cgZ;
    t.point(0, b.y, b.z, pa);
    const f = Math.hypot(t.fwd.x, t.fwd.z) || 1, yaw = Math.atan2(t.fwd.x, t.fwd.z);
    this.trailer.place(pa.x - (t.fwd.x / f) * reach, pa.z - (t.fwd.z / f) * reach, yaw, ground);
    const wasX = this.trailer.vel, tv = t.vel; wasX.x = tv.x; wasX.y = 0; wasX.z = tv.z;
    for (const w of this.trailer.wheels) w.spin = t.speed / w.spec.radius;
  }

  /** One frame of both. The trailer's brakes follow the pedal. */
  step(dt: number, ground: Ground): void {
    const a = this.tow, b = this.trailer, h = dt / SUBSTEPS;
    b.controls.brake = Math.max(a.controls.brake, a.controls.hand * 0.6); b.controls.throttle = 0;
    a.begin(dt, ground); b.begin(dt, ground);
    let down = 0, back = 0;
    for (let i = 0; i < SUBSTEPS; i++) {
      a.forces(h, ground); b.forces(h, ground); a.integrate(h); b.integrate(h);
      const j = this.join(h); down -= j.y / dt; back -= (j.x * a.fwd.x + j.y * a.fwd.y + j.z * a.fwd.z) / dt;
      a.move(h); b.move(h);
    }
    this.pull.down += (down - this.pull.down) * 0.2; this.pull.back += (back - this.pull.back) * 0.2; a.hitch = this.pull.back;
    a.finish(dt); b.finish(dt);
    this.angle = Math.atan2(a.fwd.z * b.fwd.x - a.fwd.x * b.fwd.z, a.fwd.x * b.fwd.x + a.fwd.z * b.fwd.z);
    this.jackknifed = Math.abs(this.angle) > 1.25;
  }

  /** The impulse that keeps ball and socket together, on the tow vehicle. */
  private join(h: number): V3 {
    const a = this.tow, b = this.trailer, A = a.spec.ball!, B = b.spec.ball!;
    a.point(0, A.y, A.z, pa); b.point(0, B.y, B.z, pb);
    a.velocityAt(pa, va); b.velocityAt(pb, vb);
    // how both ends answer a push of 1 N s along each axis: a 3x3 to solve
    const k = 0.18 / h, m = K, e = E;
    for (let i = 0; i < 3; i++) {
      const x = i === 0 ? 1 : 0, y = i === 1 ? 1 : 0, z = i === 2 ? 1 : 0;
      a.reply(x, y, z, pa, ra); b.reply(x, y, z, pb, rb);
      m[i] = ra.x + rb.x; m[3 + i] = ra.y + rb.y; m[6 + i] = ra.z + rb.z;
    }
    e[0] = vb.x - va.x + k * (pb.x - pa.x); e[1] = vb.y - va.y + k * (pb.y - pa.y); e[2] = vb.z - va.z + k * (pb.z - pa.z);
    const det = (p: number, q: number, r: number, s: number, t: number, u: number, w: number, x: number, y: number) => p * (t * y - u * x) - q * (s * y - u * w) + r * (s * x - t * w);
    const d = det(m[0]!, m[1]!, m[2]!, m[3]!, m[4]!, m[5]!, m[6]!, m[7]!, m[8]!) || 1e-9;
    const ix = det(e[0]!, m[1]!, m[2]!, e[1]!, m[4]!, m[5]!, e[2]!, m[7]!, m[8]!) / d, iy = det(m[0]!, e[0]!, m[2]!, m[3]!, e[1]!, m[5]!, m[6]!, e[2]!, m[8]!) / d, iz = det(m[0]!, m[1]!, e[0]!, m[3]!, m[4]!, e[1]!, m[6]!, m[7]!, e[2]!) / d;
    a.impulse(ix, iy, iz, pa); b.impulse(-ix, -iy, -iz, pb);
    J.x = ix; J.y = iy; J.z = iz; return J;
  }
}
const K = new Float64Array(9), E = new Float64Array(3), J = v();
