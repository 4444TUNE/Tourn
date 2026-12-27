/** A driver who can hold a line and a speed: used by the bench tests and by traffic close to the player. */
import { G } from '../spec';
import type { Vehicle } from './vehicle';

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/** Steering (-1 left to 1 right) that curves the vehicle towards a point. */
export function steerTo(v: Vehicle, x: number, z: number): number {
  const dx = x - v.pos.x, dz = z - v.pos.z, side = dx * v.left.x + dz * v.left.z, d2 = Math.max(1, dx * dx + dz * dz);
  return bend(v, (2 * side) / d2);
}

/** Steering that holds a curve of 1/radius, positive to the left. */
export function bend(v: Vehicle, curve: number): number {
  const sp = Math.max(0, v.speed), s = v.spec, lock = (s.data.steering.lock * Math.PI) / 180;
  if (s.bike) {
    const grip = v.wheels[1]!.surface ? v.wheels[1]!.surface.mu * v.wheels[1]!.spec.tyre.grip[v.wheels[1]!.surface.kind] : 1;
    const most = Math.atan(0.86 * grip) * clamp(sp / 9, 0.05, 1);
    if (sp < 3) return clamp(-curve * s.wheelbase / (lock * 0.75), -1, 1);
    return clamp(-Math.atan((sp * sp * curve) / G) / most, -1, 1);
  }
  return clamp((-Math.atan(s.wheelbase * curve) * (1 + (sp / 45) ** 2)) / lock, -1, 1);
}

/** Pedals for a target speed in m/s: brakes only when well over it. */
export function hold(v: Vehicle, want: number, gentle = 1): void {
  const c = v.controls, off = want - v.speed;
  c.throttle = clamp(off * 0.45 * gentle + (want > 0.5 ? 0.12 : 0), 0, 1);
  c.brake = off < -1 ? clamp((-off - 1) * 0.22, 0, 1) : 0;
  if (want <= 0) { c.throttle = 0; c.brake = Math.max(c.brake, 0.4); }
}
