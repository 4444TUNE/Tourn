/** Where the player sees from while driving: a camera that trails behind, or the driver's own eyes on the right-hand side. */
import type { UniversalCamera } from '@babylonjs/core/Cameras/universalCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import tune from '../../data/driving.json';
import type { Drivable } from './drivable';

export type Seat = 'chase' | 'driver';
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
/** The short way round from one angle to another. */
export const swing = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export class Eyes {
  seat: Seat = 'chase';
  /** rad the player has turned their head, right and down, and how long ago they last moved it. */
  private turn = 0;
  private tilt = 0;
  private rested = 0;
  /** rad the trailing camera faces, clockwise from south, and its height over the vehicle, smoothed. */
  private way = 0;
  private rise = 0;
  private fresh = true;
  private readonly at = new Vector3();
  private readonly look = new Vector3();

  /** Standing back to look the vehicle over, as in the workshop: where from (rad round it, 0 is behind), and how much of the left of the screen is covered, in points. Null while driving. */
  show: { turn: number; panel: number } | null = null;
  private stood: number | null = null;

  constructor(private readonly camera: UniversalCamera, private readonly land: (x: number, z: number) => number) {}

  /** Jump straight to the right place instead of gliding there. */
  cut(): void { this.fresh = true; this.turn = 0; this.tilt = 0; }
  next(): Seat { this.seat = this.seat === 'chase' ? 'driver' : 'chase'; this.cut(); return this.seat; }

  /** Walk round it, far enough back for all of it to fit in what is left of the screen. */
  private stand(dt: number, d: Drivable, turn: number, tilt: number): void {
    const s = this.show!, t = tune.show, c = this.camera, { length, height } = d.spec.data.dims, middle = d.look.root.position, canvas = c.getEngine().getRenderingCanvas(), wide = canvas?.clientWidth || 1, high = canvas?.clientHeight || 1;
    s.turn += turn; this.tilt = clamp(this.tilt + tilt, -0.1, 0.9); this.stood ??= s.turn; this.stood += swing(this.stood, s.turn) * (1 - Math.exp(-dt / t.walk_s));
    const fwd = new Vector3(0, 0, 1).applyRotationQuaternionInPlace(d.look.root.rotationQuaternion!), a = Math.atan2(-fwd.x, fwd.z) + this.stood, half = Math.tan((t.view_deg * Math.PI) / 360), tall = height + d.spec.lift + t.over_roof_m;
    const back = Math.max((length * t.room) / (2 * half) / ((wide - s.panel) / high), (tall * t.room) / (2 * half)) + length * 0.25, flat = back * Math.cos(this.tilt), aside = (s.panel / high) * half * back, y = middle.y + tall * 0.46;
    this.at.set(middle.x + Math.sin(a) * flat, 0, middle.z - Math.cos(a) * flat); this.at.y = Math.max(y + t.eyes_up_m + back * Math.sin(this.tilt), this.land(this.at.x, this.at.z) + tune.chase.over_ground_m);
    c.upVector.set(0, 1, 0); c.fov = (t.view_deg * Math.PI) / 180; c.position.copyFrom(this.at); c.setTarget(this.look.set(middle.x + Math.cos(a) * aside, y, middle.z + Math.sin(a) * aside)); this.fresh = true;
  }

  /** Once a picture. `turn` and `tilt` are how far the player moved the view, in radians. */
  update(dt: number, d: Drivable, turn: number, tilt: number): void {
    const v = d.sim, s = d.spec, c = this.camera, root = d.look.root, q = root.rotationQuaternion!;
    if (this.show) { this.stand(dt, d, turn, tilt); return; }
    this.stood = null; this.rested = turn || tilt ? 0 : this.rested + dt;
    if (this.rested > tune.chase.look_returns_s && v.kmh > 8) { const k = 1 - Math.exp(-dt / 0.35); this.turn += swing(this.turn, 0) * k; this.tilt -= this.tilt * k; }
    const fwd = new Vector3(0, 0, 1).applyRotationQuaternionInPlace(q), rate = (deg: number) => (deg * Math.PI) / 180;
    if (this.seat === 'driver') {
      this.turn = clamp(this.turn + turn, -2.4, 2.4); this.tilt = clamp(this.tilt + tilt, -0.9, 0.9);
      const t = s.bike ? tune.rider : tune.driver, [x, y, z] = s.data.seats[0]!, sway = t.sway_m, lift = t.eyes_over_seat_m;
      const eye = new Vector3(x + clamp(-v.felt.left, -1, 1) * sway * -1, y + s.lift + lift, z - t.eyes_behind_seat_m - clamp(v.felt.forward, -1, 1) * sway);
      eye.applyRotationQuaternionInPlace(q); this.at.copyFrom(root.position).addInPlace(eye);
      const dir = new Vector3(-Math.sin(this.turn) * Math.cos(this.tilt), -Math.sin(this.tilt) - t.looks_down, Math.cos(this.turn) * Math.cos(this.tilt)).applyRotationQuaternionInPlace(q);
      c.position.copyFrom(this.at); c.upVector.set(0, 1, 0).applyRotationQuaternionInPlace(q); c.setTarget(this.look.copyFrom(this.at).addInPlace(dir)); c.fov = rate(t.view_deg); this.fresh = true;
      return;
    }
    c.upVector.set(0, 1, 0); this.turn += turn; this.tilt = clamp(this.tilt + tilt, -0.35, 1.1);
    const t = tune.chase, size = s.data.dims, fast = clamp(v.kmh / t.fast_kmh, 0, 1), sp = Math.hypot(v.vel.x, v.vel.z);
    // follow where it is going more than where it points, so a slide is something you can see
    const face = Math.atan2(-fwd.x, fwd.z), going = sp > 4 && v.speed > 0 ? Math.atan2(-v.vel.x, v.vel.z) : face, want = face + swing(face, going) * 0.45;
    const middle = root.position, top = middle.y + size.height * t.up_heights + t.up_m;
    if (this.fresh) { this.way = want; this.rise = top; this.fresh = false; }
    this.way += swing(this.way, want) * (1 - Math.exp(-dt / t.swing_s)); this.rise += (top - this.rise) * (1 - Math.exp(-dt / t.settle_s));
    const a = this.way + this.turn, back = size.length * t.back_lengths + t.back_m, flat = back * Math.cos(this.tilt);
    this.at.set(middle.x + Math.sin(a) * flat, this.rise + back * Math.sin(this.tilt), middle.z - Math.cos(a) * flat);
    let low = -Infinity; for (const k of [1, 0.75, 0.5]) low = Math.max(low, this.land(middle.x + (this.at.x - middle.x) * k, middle.z + (this.at.z - middle.z) * k));
    this.at.y = Math.max(this.at.y, low + t.over_ground_m);
    c.position.copyFrom(this.at); c.setTarget(this.look.set(middle.x - Math.sin(a) * size.length * 0.35, this.rise - t.up_m * 0.75, middle.z + Math.cos(a) * size.length * 0.35));
    c.fov = rate(t.view_deg + (t.view_fast_deg - t.view_deg) * fast);
  }
}
