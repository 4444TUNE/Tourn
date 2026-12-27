/** Turns what a driver wants into pedals and steering on a simulated vehicle. */
import { steerTo } from '../vehicles/sim/driver';
import type { Vehicle } from '../vehicles/sim/vehicle';
import type { Body, Order } from './motorist';
import type { Indicator } from '../vehicles/play/lamps';

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/** The feet and hands of one driver. They learn how much pedal this vehicle needs, so a truck and a hatch both keep up. */
export class Pedals {
  private gas = 0;
  private was = 0;

  /** Every step of dt seconds. */
  press(v: Vehicle, want: Order, dt: number): void {
    const c = v.controls, now = (v.speed - this.was) / dt; this.was = v.speed;
    const real = clamp(now, -12, 8);
    if (want.push < -0.35) {
      this.gas = 0; c.throttle = 0; c.brake = clamp(-want.push / 8.5 + (Math.abs(v.speed) < 0.6 ? 0.25 : 0), 0, 1);
    } else {
      this.gas = clamp(this.gas + (want.push - real) * dt * 0.55, 0, 1); c.brake = v.speed < 0.25 && want.push <= 0 ? 0.35 : 0;
      c.throttle = c.brake ? 0 : clamp(this.gas + want.push * 0.12, 0, 1);
    }
    c.hand = 0; c.steer = steerTo(v, want.aim.x, want.aim.z);
  }
}

/** A vehicle as other drivers see it. */
export function seen(v: Vehicle, indicator: Indicator): Body {
  const h = v.spec.data.hull, l = Math.hypot(v.fwd.x, v.fwd.z) || 1;
  // measured from the middle of the wheelbase, not from the centre of gravity
  const fx = v.fwd.x / l, fz = v.fwd.z / l;
  return { x: v.pos.x - fx * v.spec.cgZ, z: v.pos.z - fz * v.spec.cgZ, fx, fz, speed: v.speed, nose: h.nose[1], tail: -h.tail[1], half: h.halfWidth, indicator };
}
