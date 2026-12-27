/** What the simulation asks of the world: how high the ground is, and what it is made of. */
import type { SurfaceData } from '../types';

export interface Ground {
  /** Height in metres at a point, bumps and all. */
  height(x: number, z: number): number;
  /** What the ground is there. */
  surface(x: number, z: number): SurfaceData;
  /** 0 dry to 1 soaked. */
  wet?: number;
  /** Height of standing water there, or -Infinity. */
  water?(x: number, z: number): number;
}

/** Small repeatable bumps for a surface, in metres either side of level. Cheap: two waves crossed with a third. */
export function rough(x: number, z: number, s: SurfaceData): number {
  const { height, every } = s.rough;
  if (height === 0) return 0;
  const k = (2 * Math.PI) / every;
  return height * (0.5 * Math.sin(k * (x * 0.83 + z * 0.56)) * Math.sin(k * 0.71 * (z * 0.91 - x * 0.42)) + 0.5 * Math.sin(k * 0.37 * (x - z * 1.31) + 1.7));
}

/** Endless level ground of one kind, with that kind's own roughness: what the bench tests drive on. */
export function level(surface: SurfaceData, wet = 0, grade = 0): Ground {
  return { height: (x, z) => rough(x, z, surface) + z * grade, surface: () => surface, wet };
}
