/** Shape of the proving ground's land. */
export interface GroundShape {
  size: number;
  cells: number;
  seed: number;
  /** Height of the small rises near the road, in metres. */
  near: number;
  /** Height of the big rises at the edge of the land, in metres. */
  far: number;
  /** Distance from the road's middle that stays level enough to park on. */
  level_to: number;
}

/** A repeatable pseudo-random number from 0 to 1 for a whole-number grid point. */
function grain(x: number, z: number, seed: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(seed | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth noise from 0 to 1 with lumps about one unit across. */
export function noise(x: number, z: number, seed: number): number {
  const i = Math.floor(x);
  const j = Math.floor(z);
  const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const u = ease(x - i);
  const v = ease(z - j);
  const top = grain(i, j, seed) * (1 - u) + grain(i + 1, j, seed) * u;
  const low = grain(i, j + 1, seed) * (1 - u) + grain(i + 1, j + 1, seed) * u;
  return top * (1 - v) + low * v;
}

const smooth = (a: number, b: number, t: number) => {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** Height of the land in metres. Level beside the road, rolling away from it, and rising to low ridges at the edge. */
export function heightAt(x: number, z: number, g: GroundShape): number {
  const off = Math.abs(x);
  const rolling = smooth(2.5, g.level_to, off) * g.near * (noise(x / 11, z / 11, g.seed) - 0.5) * 2;
  const reach = smooth(g.level_to, g.size / 2, off);
  const ridges = reach * g.far * (0.35 + 0.65 * noise(x / 90, z / 130, g.seed + 1));
  return rolling + ridges;
}
