/**
 * The proving-ground tests, run with no game attached: how fast, how short, how hard round a bend. The same figures a
 * magazine would print, so they can be held against what that class of vehicle really does.
 */
import { G, type Spec } from '../spec';
import { bend, steerTo } from './driver';
import type { Ground } from './ground';
import { Vehicle } from './vehicle';

const DT = 1 / 60;

/** A vehicle at rest and settled on its springs. */
export function ready(spec: Spec, ground: Ground, x = 0, z = 0, yaw = 0): Vehicle {
  const v = new Vehicle(spec);
  v.place(x, z, yaw, ground);
  for (let i = 0; i < 120; i++) v.step(DT, ground);
  return v;
}

/** Already rolling at a speed, in the right gear, wheels turning to match. */
export function rolling(spec: Spec, ground: Ground, kmh: number): Vehicle {
  const v = ready(spec, ground), sp = kmh / 3.6;
  v.vel.x = v.fwd.x * sp; v.vel.z = v.fwd.z * sp; v.speed = sp;
  for (const w of v.wheels) w.spin = sp / w.spec.radius;
  let g = spec.gearbox.ratios.length; while (g > 1 && v.syncRpm(g) < spec.engine.idle * 1.7) g--;
  v.drive.gear = g; v.crank = Math.max(spec.engine.idle, v.syncRpm(g)) * Math.PI / 30;
  return v;
}

export interface Sprint { /** s to each speed, or null if it never got there. */ to: Record<number, number | null>; top: number; /** m covered. */ far: number }

/** Flat out from rest. */
export function sprint(spec: Spec, ground: Ground, marks: number[], seconds: number, set?: (v: Vehicle) => void): Sprint {
  const v = ready(spec, ground); set?.(v);
  const to: Record<number, number | null> = {}; for (const m of marks) to[m] = null;
  let top = 0;
  for (let t = DT; t <= seconds; t += DT) {
    v.controls.throttle = 1; v.controls.brake = 0; v.controls.steer = steerTo(v, 0, v.pos.z + 12 + v.speed);
    v.step(DT, ground);
    const k = v.speed * 3.6; top = Math.max(top, k);
    for (const m of marks) if (to[m] === null && k >= m) to[m] = t;
    if (marks.every((m) => to[m] !== null) && marks.length && seconds < 60) break;
  }
  return { to, top, far: v.pos.z };
}

/** m to stop from a speed with the pedal hard down. */
export function stop(spec: Spec, ground: Ground, kmh: number, set?: (v: Vehicle) => void): { metres: number; drift: number } {
  const v = rolling(spec, ground, kmh); set?.(v);
  for (let i = 0; i < 20; i++) { v.controls.throttle = 0.1; v.step(DT, ground); }
  const z0 = v.pos.z, from = v.speed;
  for (let i = 0; i < 60 * 40 && v.speed > 0.2; i++) { v.controls.throttle = 0; v.controls.brake = 1; v.controls.steer = steerTo(v, 0, v.pos.z + 10 + v.speed); v.step(DT, ground); }
  return { metres: (v.pos.z - z0) * ((kmh / 3.6) / from) ** 2, drift: Math.abs(v.pos.x) };
}

/** Most sideways g it can hold: a steady bend wound up slowly until it will not turn any harder. */
export function corner(spec: Spec, ground: Ground, kmh = 60, set?: (v: Vehicle) => void): { g: number; lean: number; tipped: boolean; slide: number } {
  const v = rolling(spec, ground, kmh); set?.(v);
  let best = 0, sum = 0, n = 0, lean = 0, tipped = false, slide = 0;
  const sp = kmh / 3.6, window: number[] = []; let heading = Math.atan2(v.vel.x, v.vel.z);
  for (let t = 0; t < 16; t += DT) {
    const want = Math.min(1.5, t * 0.11), curve = (want * G) / (sp * sp);
    v.controls.steer = bend(v, curve);
    v.controls.throttle = Math.max(0, Math.min(1, (sp - v.speed) * 0.5 + 0.15)); v.controls.brake = 0;
    v.step(DT, ground);
    // how fast its path is bending, not how fast it is spinning: a car going backwards into the scrub is not cornering
    const now = Math.atan2(v.vel.x, v.vel.z), turn = Math.atan2(Math.sin(now - heading), Math.cos(now - heading)) / DT; heading = now;
    const a = Math.abs(turn * Math.hypot(v.vel.x, v.vel.z)) / G, back = Math.abs(v.vel.x * v.left.x + v.vel.z * v.left.z);
    window.push(back < Math.abs(v.speed) * 0.2 ? a : 0); sum += window[window.length - 1]!; n++;
    if (window.length > 45) { sum -= window.shift()!; n--; }
    if (n >= 45 && sum / n > best && v.speed > sp * 0.8) { best = sum / n; lean = Math.asin(Math.max(-1, Math.min(1, v.left.y))) * (180 / Math.PI); }
    slide = Math.max(slide, back);
    if (v.up.y < 0.5 && !spec.bike) { tipped = true; break; }
    if (v.down) { tipped = true; break; }
  }
  return { g: best, lean, tipped, slide };
}

export interface Crossing { /** It came out the far side. */ through: boolean; seconds: number; /** m along when it stopped getting anywhere. */ far: number; /** Most tyres clear of the ground at once. */ lifted: number; /** Most spring travel used between two wheels of one axle, in m. */ twist: number; /** Times the body or frame touched down. */ scrapes: number; /** Furthest it leaned or pitched, degrees. */ lean: number; tipped: boolean; /** Water got into the engine. */ drowned: boolean }

/** Drive a straight line along +x at a crawl, the way a careful driver would: steady throttle, more if it bogs. */
export function cross(spec: Spec, ground: Ground, from: [number, number], to: number, kmh: number, set?: (v: Vehicle) => void, limit = 60): Crossing {
  const v = ready(spec, ground, from[0], from[1], Math.PI / 2); set?.(v);
  const out: Crossing = { through: false, seconds: 0, far: 0, lifted: 0, twist: 0, scrapes: 0, lean: 0, tipped: false, drowned: false };
  let best = v.pos.x, since = 0, push = 0.2, touching = false;
  for (let t = 0; t < limit; t += DT) {
    const want = kmh / 3.6, off = want - v.speed;
    push = Math.max(0, Math.min(1, push + off * 0.9 * DT));
    v.controls.throttle = Math.max(0, Math.min(1, push + off * 0.35)); v.controls.brake = off < -0.6 ? Math.min(0.6, (-off - 0.6) * 0.4) : 0;
    v.controls.steer = steerTo(v, v.pos.x + 7 + Math.max(0, v.speed), from[1]);
    v.step(DT, ground);
    out.seconds = t; out.far = v.pos.x - from[0];
    out.lifted = Math.max(out.lifted, v.wheels.filter((w) => !w.down).length);
    for (let i = 0; i + 1 < v.wheels.length; i += 2) if (!spec.bike) out.twist = Math.max(out.twist, Math.abs(v.wheels[i]!.travel - v.wheels[i + 1]!.travel));
    if (v.scraped > 0 && !touching) out.scrapes++; touching = v.scraped > 0; v.scraped = 0;
    out.lean = Math.max(out.lean, (Math.acos(Math.max(-1, Math.min(1, v.up.y))) * 180) / Math.PI);
    if (!v.running) out.drowned = true;
    if (v.up.y < 0.45 && !spec.bike || v.down) { out.tipped = true; break; }
    if (v.pos.x > to) { out.through = true; break; }
    if (v.pos.x > best + 0.25) { best = v.pos.x; since = 0; } else if ((since += DT) > 9) break;
  }
  return out;
}
