/**
 * One vehicle in the world. The simulation owns how it drives and how it meets the ground. Havok owns what happens when
 * it meets anything else: other vehicles, posts, people. Each step the simulation says where it wants to be, Havok moves
 * the body there unless something is in the way, and whatever Havok changed is handed back as a knock.
 */
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { PhysicsMotionType, type IPhysicsCollisionEvent } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin';
import { PhysicsBody } from '@babylonjs/core/Physics/v2/physicsBody';
import { PhysicsShapeBox, PhysicsShapeContainer } from '@babylonjs/core/Physics/v2/physicsShape';
import type { Scene } from '@babylonjs/core/scene';
import type { Ground } from '../sim/ground';
import { Damage, type Point } from '../sim/damage';
import { Vehicle } from '../sim/vehicle';
import type { Spec } from '../spec';
import { Doors } from './doors';
import { Lamps } from './lamps';
import { LAYER } from './layers';
import type { Look } from './look';

/** m/s of sudden change before it counts as a knock. */
const KNOCK = 0.05;

export class Drivable {
  readonly sim: Vehicle;
  readonly damage: Damage;
  readonly lamps = new Lamps();
  /** What is open. */
  doors: Doors;
  readonly body: PhysicsBody;
  /** The centre of gravity in the world, as Havok has it. */
  readonly node: TransformNode;
  /** Somebody at the wheel. Nobody and standing still, it goes to sleep and costs nothing. */
  driven = false;
  asleep = false;
  /** m/s of the hardest knock in the last step, for sound. */
  knock = 0;
  private still = 0;
  /** Which shape of the bodywork is on screen. */
  private bent = 0;
  /** How far each door on screen is open. */
  private readonly swung = new Map<string, number>();
  private readonly was = { p: new Vector3(), q: new Quaternion(), travel: [] as number[], angle: [] as number[], steer: [] as number[] };
  private readonly is = { p: new Vector3(), q: new Quaternion() };
  private readonly set = { v: new Vector3(), w: new Vector3() };
  private readonly got = { v: new Vector3(), w: new Vector3() };
  private struck: { at: Vector3; hard: number } | null = null;

  constructor(readonly spec: Spec, private readonly ground: Ground, public look: Look, scene: Scene) {
    this.doors = new Doors(look.ways);
    this.sim = new Vehicle(spec); this.damage = new Damage(this.sim);
    this.node = new TransformNode(`${spec.id} body`, scene); this.node.rotationQuaternion = new Quaternion();
    this.body = new PhysicsBody(this.node, PhysicsMotionType.DYNAMIC, false, scene);
    this.body.shape = hull(spec, scene);
    this.body.setMassProperties({ mass: spec.mass, centerOfMass: Vector3.Zero(), inertia: new Vector3(spec.inertia.x, spec.inertia.y, spec.inertia.z), inertiaOrientation: Quaternion.Identity() });
    this.body.setGravityFactor(0); this.body.setLinearDamping(0); this.body.setAngularDamping(0);
    this.body.setCollisionCallbackEnabled(true); this.body.disablePreStep = false; // Havok starts every step from the simulation's own pose
    this.body.getCollisionObservable().add((e: IPhysicsCollisionEvent) => { if (e.point && e.impulse > (this.struck?.hard ?? 0)) this.struck = { at: e.point.clone(), hard: e.impulse }; });
  }

  /** Put it down at rest, facing `heading` degrees clockwise from south. */
  place(x: number, z: number, heading: number): void {
    this.sim.place(x, z, (-heading * Math.PI) / 180, this.ground);
    this.read(); this.was.p.copyFrom(this.is.p); this.was.q.copyFrom(this.is.q); this.remember();
    this.carry(); this.wake();
  }

  /** Change what it looks like: a finished model that has just arrived. The old one goes. */
  wear(look: Look): void {
    this.look.dispose(); this.look = look; this.doors = new Doors(look.ways); this.swung.clear(); this.bent = 0; this.draw(1);
  }

  /** Start simulating it again. */
  wake(): void { this.asleep = false; this.still = 0; this.body.disablePreStep = false; }

  /** Before Havok moves: run the simulation and ask Havok to follow it. */
  before(dt: number): void {
    const v = this.sim; this.knock = 0; this.doors.update(dt, v.kmh);
    this.was.p.copyFrom(this.is.p); this.was.q.copyFrom(this.is.q); this.remember();
    if (this.asleep) { this.set.v.setAll(0); this.set.w.setAll(0); return; }
    if (!this.driven) { const c = v.controls; c.throttle = 0; c.brake = 0; c.steer = 0; c.hand = 1; }
    v.step(dt, this.ground); this.damage.tick(dt);
    this.lamps.update(dt, { brake: this.driven && v.controls.brake > 0.02, reverse: v.drive.gear < 0, steer: v.controls.steer, power: this.driven || this.lamps.beam !== 'off' }, this.damage.wear.lights);
    // the speed that carries the body from where Havok has it to where the simulation wants it
    this.set.v.set((v.pos.x - this.is.p.x) / dt, (v.pos.y - this.is.p.y) / dt, (v.pos.z - this.is.p.z) / dt);
    turnRate(this.is.q, v.rot, dt, this.set.w);
    this.body.setLinearVelocity(this.set.v); this.body.setAngularVelocity(this.set.w);
  }

  /** After Havok has moved: take back whatever it did not allow. */
  after(dt: number): void {
    const v = this.sim;
    this.body.getLinearVelocityToRef(this.got.v); this.body.getAngularVelocityToRef(this.got.w);
    const dx = this.got.v.x - this.set.v.x, dy = this.got.v.y - this.set.v.y, dz = this.got.v.z - this.set.v.z, dv = Math.hypot(dx, dy, dz);
    const wx = this.got.w.x - this.set.w.x, wy = this.got.w.y - this.set.w.y, wz = this.got.w.z - this.set.w.z;
    if (dv > KNOCK || Math.hypot(wx, wy, wz) > KNOCK) {
      this.asleep = false; this.still = 0; this.knock = dv;
      v.vel.x += dx; v.vel.y += dy; v.vel.z += dz; v.spinRate.x += wx; v.spinRate.y += wy; v.spinRate.z += wz;
      const p = this.node.position, q = this.node.rotationQuaternion!;
      v.pos.x = p.x; v.pos.y = p.y; v.pos.z = p.z; v.rot.x = q.x; v.rot.y = q.y; v.rot.z = q.z; v.rot.w = q.w;
      if (this.struck && dv > 0.5) this.damage.hit(this.chassis(this.struck.at), this.toward(dx / dv, dy / dv, dz / dv), dv);
      this.body.disablePreStep = false;
    } else if (!this.asleep) this.carry();
    this.struck = null; this.read();
    const moving = Math.hypot(v.vel.x, v.vel.y, v.vel.z) + Math.hypot(v.spinRate.x, v.spinRate.y, v.spinRate.z);
    this.still = this.driven || moving > 0.06 ? 0 : this.still + dt;
    if (this.still > 1.2 && !this.asleep) { this.asleep = true; this.body.disablePreStep = true; this.body.setLinearVelocity(Vector3.Zero()); this.body.setAngularVelocity(Vector3.Zero()); }
  }

  /** Draw it part of the way between the last two steps. */
  draw(late: number): void {
    const s = this.spec, root = this.look.root, q = root.rotationQuaternion ?? (root.rotationQuaternion = new Quaternion());
    Quaternion.SlerpToRef(this.was.q, this.is.q, late, q);
    const down = new Vector3(0, -s.cgY, -s.cgZ).applyRotationQuaternionInPlace(q);
    root.position.set(this.was.p.x + (this.is.p.x - this.was.p.x) * late + down.x, this.was.p.y + (this.is.p.y - this.was.p.y) * late + down.y, this.was.p.z + (this.is.p.z - this.was.p.z) * late + down.z);
    const mix = (a: number[], i: number, now: number) => (a[i] ?? now) + (now - (a[i] ?? now)) * late;
    this.look.pose(this.sim, (i) => mix(this.was.travel, i, this.sim.wheels[i]!.travel), (i) => mix(this.was.angle, i, this.sim.wheels[i]!.angle), (i) => mix(this.was.steer, i, this.sim.wheels[i]!.steer));
    this.look.light(this.lamps.state);
    for (const w of this.look.ways) { const open = this.doors.share(w.id); if (open !== (this.swung.get(w.id) ?? 0)) { this.swung.set(w.id, open); this.look.open(w.id, open); } }
    if (this.bent !== this.damage.shape) { this.bent = this.damage.shape; this.look.bend(this.damage.wear.dents); }
  }

  /** A world point in chassis axes. */
  chassis(p: { x: number; y: number; z: number }): Point {
    const v = this.sim, x = p.x - v.pos.x, y = p.y - v.pos.y, z = p.z - v.pos.z, t = this.toward(x, y, z);
    return [t[0], t[1] + this.spec.cgY, t[2] + this.spec.cgZ];
  }
  private toward(x: number, y: number, z: number): Point {
    const { left: l, up: u, fwd: f } = this.sim;
    return [x * l.x + y * l.y + z * l.z, x * u.x + y * u.y + z * u.z, x * f.x + y * f.y + z * f.z];
  }

  /** Take it out of the world. */
  dispose(): void { this.body.dispose(); this.node.dispose(); this.look.dispose(); }

  private remember(): void { this.sim.wheels.forEach((w, i) => { this.was.travel[i] = w.travel; this.was.angle[i] = w.angle; this.was.steer[i] = w.steer; }); }
  private read(): void { const v = this.sim; this.is.p.set(v.pos.x, v.pos.y, v.pos.z); this.is.q.set(v.rot.x, v.rot.y, v.rot.z, v.rot.w); }
  /** Move Havok's body to exactly where the simulation has it. */
  private carry(): void {
    const v = this.sim; this.node.position.set(v.pos.x, v.pos.y, v.pos.z); this.node.rotationQuaternion!.set(v.rot.x, v.rot.y, v.rot.z, v.rot.w); this.node.computeWorldMatrix(true);
  }
}

/** The body as plain boxes: the lower half its full size, the cabin on top. */
function hull(s: Spec, scene: Scene): PhysicsShapeContainer {
  const all = new PhysicsShapeContainer(scene), h = s.data.hull, waist = h.belly + (s.data.dims.height - h.belly) * 0.55, flat = Quaternion.Identity();
  const box = (y0: number, y1: number, z0: number, z1: number, half: number) => {
    const b = new PhysicsShapeBox(new Vector3(0, (y0 + y1) / 2 - s.cgY + s.lift, (z0 + z1) / 2 - s.cgZ), flat, new Vector3(half * 2, y1 - y0, z1 - z0), scene);
    b.material = { friction: 0.45, restitution: 0.08 }; b.filterMembershipMask = LAYER.vehicle; b.filterCollideMask = LAYER.thing | LAYER.vehicle; all.addChild(b);
  };
  box(h.belly, waist, h.tail[1], h.nose[1], h.halfWidth);
  box(waist, h.roof[0], h.roof[1], h.roof[2], h.halfWidth * 0.86);
  all.filterMembershipMask = LAYER.vehicle; all.filterCollideMask = LAYER.thing | LAYER.vehicle;
  return all;
}

/** The turning rate that takes one direction to another in dt seconds. */
export function turnRate(from: Quaternion, to: { x: number; y: number; z: number; w: number }, dt: number, out: Vector3): Vector3 {
  // to * conjugate(from)
  let x = -to.w * from.x + to.x * from.w - to.y * from.z + to.z * from.y, y = -to.w * from.y + to.x * from.z + to.y * from.w - to.z * from.x, z = -to.w * from.z - to.x * from.y + to.y * from.x + to.z * from.w, w = to.w * from.w + to.x * from.x + to.y * from.y + to.z * from.z;
  if (w < 0) { x = -x; y = -y; z = -z; w = -w; }
  const s = Math.hypot(x, y, z), k = s < 1e-9 ? 2 / dt : (2 * Math.atan2(s, w)) / (s * dt);
  return out.set(x * k, y * k, z * k);
}
