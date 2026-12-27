/** Shared helpers for the vehicle tests. */
import { CATALOGUE } from '../../../../apps/game/src/vehicles/catalogue';
import { ready } from '../../../../apps/game/src/vehicles/sim/bench';
import { hold } from '../../../../apps/game/src/vehicles/sim/driver';
import { level, type Ground } from '../../../../apps/game/src/vehicles/sim/ground';
import type { Vehicle } from '../../../../apps/game/src/vehicles/sim/vehicle';
import { specOf } from '../../../../apps/game/src/vehicles/spec';
import type { Build, SurfaceData } from '../../../../apps/game/src/vehicles/types';

export const C = CATALOGUE;
export const IDS = Object.keys(C.vehicles);
export const DT = 1 / 60;
export const flat = (id: string, wet = 0, grade = 0): Ground => level(C.surfaces[id]!, wet, grade);
/** Level ground with no texture at all, so a reading is not blurred by pebbles. */
export const smooth = (id = 'asphalt'): Ground => { const s: SurfaceData = { ...C.surfaces[id]!, rough: { height: 0, every: 1 } }; return level(s); };
export const make = (id: string, more: Partial<Build> = {}, ground = smooth()): Vehicle => ready(specOf({ vehicle: id, parts: [], ...more }, C), ground);
/** Step for some seconds, with the controls set by `drive` each frame. */
export const run = (v: Vehicle, ground: Ground, seconds: number, drive?: (v: Vehicle, t: number) => void): Vehicle => {
  for (let t = 0; t < seconds; t += DT) { drive?.(v, t); v.step(DT, ground); }
  return v;
};
export const cruise = (kmh: number) => (v: Vehicle): void => hold(v, kmh / 3.6);
export const total = (ns: number[]): number => ns.reduce((a, b) => a + b, 0);
/** A repeatable stand-in for chance. */
export const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
