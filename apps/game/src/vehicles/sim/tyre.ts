/**
 * The tyre: how much grip there is, how it builds with slip and falls once sliding, and what soft ground does.
 *
 * Grip in the two directions is one budget: a tyre that is braking or spinning has less left to corner with. Force
 * builds over a short roll (the relaxation length), which also lets a parked vehicle sit still on a slope.
 */
import type { SurfaceData, TyreData } from '../types';

/** Psi to pascals. */
const PSI = 6895;

/** Share of peak grip at a combined slip s, where s = 1 is the peak: rises like a brush, then falls to the sliding share. */
export function shape(s: number, slide: number): number {
  if (s <= 0) return 0;
  if (s < 1) { const u = 1 - s; return 1 - u * u * u; }
  const over = (s - 1) / 2.6;
  return slide + (1 - slide) / (1 + over * over);
}

/** Peak grip of a tyre on a surface under a load, as a share of that load. wet: 0 to 1. */
export function peakGrip(t: TyreData, s: SurfaceData, load: number, count: number, wet: number): number {
  const over = load / (t.load * count) - 1;
  const fade = Math.min(1.12, Math.max(0.55, 1 - t.loadFade * over));
  return s.mu * t.grip[s.kind] * fade * (1 - s.wet * wet);
}

/** N/m of a tyre at a pressure: the air carries most of the load, the sidewall the rest. */
export function stiffnessAt(t: TyreData, psi: number, count: number): number {
  return t.stiffness * count * (0.25 + 0.75 * (psi / t.psi));
}

export interface Sinking { /** m the tyre settles. */ depth: number; /** N holding the wheel back. */ drag: number; /** m of footprint. */ long: number }

/**
 * How far a wheel settles into ground that gives, and what it costs to push on. Pressure under the tyre is its load
 * over its footprint; the footprint grows as the tyre is let down, which is why 18 psi floats where 36 digs.
 * follow: the share of a fresh wheel's sinking left for one running in another's track.
 */
export function sinking(t: TyreData, s: SurfaceData, load: number, count: number, stiffness: number, dig: number, follow: number, out: Sinking): Sinking {
  const soft = s.soft;
  if (!soft || load <= 0) { out.depth = 0; out.drag = 0; out.long = 0.2; return out; }
  const squash = Math.min(0.25 * t.radius, load / stiffness), width = t.width * count;
  const long = 2 * Math.sqrt(2 * t.radius * squash);
  const kpa = load / (width * long) / 1000;
  const settle = Math.pow(kpa / soft.k, 1 / soft.n) * follow;
  const depth = Math.min(soft.max, settle + dig);
  // a hole the wheel has thrown out for itself is half paid for already
  const pack = Math.min(soft.max, settle + dig * 0.5);
  // work done packing the ground down under each metre of track, plus what the tread pushes ahead of it
  out.depth = depth; out.long = long;
  out.drag = Math.min(0.75 * load, (soft.drag * width * soft.k * 1000 * Math.pow(pack, soft.n + 1)) / (soft.n + 1));
  return out;
}

/** Extra grip soft ground gives a spread-out footprint: cohesion over contact pressure. */
export function cohesionGrip(t: TyreData, s: SurfaceData, psi: number): number {
  return s.soft ? (s.soft.cohesion * 1000) / (psi * PSI * 0.6 + 25000 * (t.width / 0.25)) : 0;
}
