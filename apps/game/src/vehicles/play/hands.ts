/**
 * Turns what the player presses into what a driver's hands and feet do. A key is on or off; a steering wheel is not. So
 * keys ease on, full lock is only there at parking speed, and in a slide the wheel follows the slide the way it does in
 * your hands. A stick, a trigger or a thumb already moves smoothly: the steering only gets the lock limit and the pedal is left
 * alone. A pedal that is only on or off, a key or a button on the glass, also backs off when a wheel starts to dig.
 */
import tune from '../../data/driving.json';
import { G } from '../spec';
import type { Vehicle } from '../sim/vehicle';

/** What is being pressed, 0 to 1, with steer -1 left to 1 right. `smooth` when the steering comes from a stick or a thumb, `buttons` when the pedals are only on or off. */
export interface Press { go: number; stop: number; steer: number; hand: number; smooth: boolean; buttons: boolean }

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const toward = (now: number, want: number, most: number) => now + clamp(want - now, -most, most);

/** The most steering worth asking for at this speed, as a share of full lock. */
export function lockAt(v: Vehicle): number {
  if (v.spec.bike) return 1;
  const lock = (v.spec.data.steering.lock * Math.PI) / 180, s = Math.max(3, Math.abs(v.speed));
  const grip = v.wheels[0]!.surface?.mu ?? 1, slip = 0.1 / Math.max(0.5, Math.sqrt(grip));
  return clamp((Math.atan((v.spec.wheelbase * G * tune.hands.corner_g * grip) / (s * s)) + slip) / lock, 0.05, 1);
}

/**
 * How much of a held key's throttle a driver would leave on, 0 to 1: a key is all or nothing, but a foot feels a wheel
 * start to dig in soft ground and backs off it. Only on ground that gives, only while the wheels outrun the vehicle.
 */
export function feather(v: Vehicle): number {
  const h = tune.hands; let over = 0;
  for (const w of v.wheels) if (w.down && w.surface?.soft) over = Math.max(over, Math.abs(w.spin) * w.spec.radius - Math.abs(v.speed) * (1 + h.feather_free));
  return clamp(1 - (over - h.feather_from) / (h.feather_full - h.feather_from), h.feather_least, 1);
}

export class Hands {
  private feel = 1;
  private steer = 0;
  private go = 0;
  private stop = 0;

  /** Let go of everything. */
  reset(): void { this.feel = 1; this.steer = 0; this.go = 0; this.stop = 0; }

  /** Work the controls for one step of dt seconds. */
  drive(p: Press, dt: number, v: Vehicle): void {
    const h = tune.hands, c = v.controls, d = v.drive, kmh = Math.abs(v.speed) * 3.6, most = lockAt(v);
    // brake to a stop, then keep pressing to go the other way
    let go = p.go, stop = p.stop;
    if (d.auto) {
      const still = kmh < h.swap_direction_kmh;
      if (d.gear < 0) { if (go > 0.1 && stop < 0.1 && (still || v.speed > 0)) v.select(1); else [go, stop] = [stop, go]; }
      else if (stop > 0.1 && go < 0.1 && (still || v.speed < 0)) { if (v.select(-1)) { go = stop; stop = 0; } }
    }
    const slower = 1 + (h.steer_fast_slower - 1) * clamp(kmh / h.steer_fast_kmh, 0, 1);
    if (p.smooth) this.steer = p.steer * most;
    else {
      const want = p.steer * most, off = p.steer === 0 || want * this.steer < 0;
      this.steer = toward(this.steer, want, dt / ((off ? h.steer_off_s : h.steer_on_s) * (off ? 1 : slower)));
    }
    this.go = !p.buttons ? go : toward(this.go, go, dt / (go > this.go ? h.gas_on_s : h.gas_off_s));
    this.stop = !p.buttons ? stop : toward(this.stop, stop, dt / (stop > this.stop ? h.brake_on_s : h.brake_off_s));
    this.feel = !p.buttons ? 1 : toward(this.feel, feather(v), dt / h.gas_off_s);
    c.throttle = clamp(this.go, 0, 1) * this.feel; c.brake = clamp(this.stop, 0, 1); c.hand = p.hand;
    // caster turns the front wheels into a slide; the player only has to let it
    let help = 0;
    if (!v.spec.bike && v.speed > 5) {
      const side = v.vel.x * v.left.x + v.vel.y * v.left.y + v.vel.z * v.left.z, slide = Math.atan2(side, v.speed);
      help = Math.abs(slide) > 0.05 ? (-Math.sign(slide) * (Math.abs(slide) - 0.05) * h.slide_help) / ((v.spec.data.steering.lock * Math.PI) / 180) : 0;
    }
    c.steer = clamp(this.steer + help, -1, 1);
  }
}
