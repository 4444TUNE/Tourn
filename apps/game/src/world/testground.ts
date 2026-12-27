/**
 * The driving test ground as numbers: how high it is, what it is made of and where the water stands at any point. The
 * simulation drives on this and the game draws this, so a result from the bench is a result in the game.
 */
import type { SurfaceData } from '../vehicles/types';
import { rough, type Ground } from '../vehicles/sim/ground';
import { noise } from './ground';

export type Rect = [west: number, north: number, east: number, south: number];
export interface RoadData {
  id: string; width: number; surface: string; /** km/h. */ limit: number;
  loop?: { half: [number, number]; corner: number };
  from?: [number, number]; to?: [number, number];
}
export interface PadData { id: string; name: string; surface: string; rect: Rect; roll?: { height: number; every: number } }
export interface FeatureData {
  id: string; name: string; kind: 'moguls' | 'ruts' | 'slope' | 'hill' | 'steps' | 'ford'; pad: string; rect: Rect;
  height?: number; every?: number; degrees?: number; heights?: number[]; gauge?: number; water?: number;
  surface?: string; /** From and to in x where the feature's own surface lies. */ soft?: [number, number];
}
export interface TestGroundData {
  size: [number, number]; base: string;
  land: { seed: number; height: number; every: number; /** m the land climbs at its edges. */ rim: number };
  roads: RoadData[]; pads: PadData[]; features: FeatureData[];
  spawn: { x: number; z: number; heading: number };
  /** Which of the set times it opens at, and how far you can see. */
  time: string; visibility_km: number;
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const ease = (t: number) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
/** m inside a rectangle; negative outside. */
export const inside = (x: number, z: number, r: Rect): number => Math.min(x - r[0], r[2] - x, z - r[1], r[3] - z);

/** m from the middle of a road. */
export function fromRoad(x: number, z: number, r: RoadData): number {
  if (r.loop) {
    const [hx, hz] = r.loop.half, c = r.loop.corner, dx = Math.abs(x) - (hx - c), dz = Math.abs(z) - (hz - c);
    return Math.abs(Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - c);
  }
  const [ax, az] = r.from!, [bx, bz] = r.to!, ux = bx - ax, uz = bz - az, t = clamp(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz), 0, 1);
  return Math.hypot(x - ax - ux * t, z - az - uz * t);
}

/** One hump from 0 to 1 over 0..1, flat at both ends. */
const ramp = (t: number, up: number) => ease(t / up) * ease((1 - t) / up);

export class TestGround implements Ground {
  wet = 0;
  private readonly base: SurfaceData;
  constructor(readonly data: TestGroundData, private readonly surfaces: Record<string, SurfaceData>) {
    this.base = this.named(data.base);
    for (const p of data.pads) this.named(p.surface);
    for (const r of data.roads) this.named(r.surface);
  }

  private named(id: string): SurfaceData { const s = this.surfaces[id]; if (!s) throw new Error(`The test ground uses a surface called "${id}" that is not in the catalogue`); return s; }

  /** The road a point is on, if any. */
  road(x: number, z: number): RoadData | undefined { return this.data.roads.find((r) => fromRoad(x, z, r) <= r.width / 2); }

  surface(x: number, z: number): SurfaceData { return this.surfaces[this.surfaceId(x, z)] ?? this.base; }

  surfaceId(x: number, z: number): string {
    const road = this.road(x, z); if (road) return road.surface;
    for (const f of this.data.features) if (f.surface && inside(x, z, f.rect) > 0 && (!f.soft || (x > f.soft[0] && x < f.soft[1]))) return f.surface;
    for (const p of this.data.pads) if (inside(x, z, p.rect) > 0) return p.surface;
    return this.data.base;
  }

  /** Height with the fine roughness of the surface on top: what a tyre feels. */
  height(x: number, z: number): number { return this.shape(x, z) + rough(x, z, this.surface(x, z)); }

  /** Height of the land itself, without the pebbles: what is drawn. */
  shape(x: number, z: number): number {
    const d = this.data, l = d.land;
    let near = Infinity; for (const r of d.roads) near = Math.min(near, fromRoad(x, z, r) - r.width / 2);
    if (near <= 0) return 0;
    const pad = d.pads.find((p) => inside(x, z, p.rect) > 0);
    if (pad) {
      const edge = inside(x, z, pad.rect);
      let y = pad.roll ? ease(edge / 12) * pad.roll.height * (noise(x / pad.roll.every, z / pad.roll.every, l.seed) * 1.5 - 0.25) : 0;
      for (const f of d.features) if (f.pad === pad.id) { const e = inside(x, z, f.rect); if (e > 0) y += feature(f, x, z, e); }
      return y;
    }
    const rolling = ease(near / 14) * l.height * (noise(x / l.every, z / l.every, l.seed + 3) - 0.35);
    const out = Math.max(Math.abs(x) - d.size[0] / 2 + 60, Math.abs(z) - d.size[1] / 2 + 60);
    const between = d.pads.reduce((m, p) => Math.min(m, -inside(x, z, p.rect)), Infinity);
    return rolling * ease(between / 8) + ease(out / 60) * l.rim * (0.4 + noise(x / 60, z / 60, l.seed + 4));
  }

  /** Height of standing water, or -Infinity. */
  water(x: number, z: number): number {
    for (const f of this.data.features) if (f.water && inside(x, z, f.rect) > 0) return -(f.height ?? 0) + f.water;
    return -Infinity;
  }
}

/** What one obstacle adds to the ground. Every one runs along x, west to east, and fades out at its edges. */
function feature(f: FeatureData, x: number, z: number, edge: number): number {
  const [w, n, e, s] = f.rect, mid = (n + s) / 2, along = (x - w) / (e - w), off = z - mid, soft = ease(edge / 2.5);
  switch (f.kind) {
    case 'moguls': // humps under one wheel with a hollow under the other, swapping sides as you go
      return soft * f.height! * Math.sin((2 * Math.PI * (x - w)) / f.every!) * clamp(off / 0.55, -1, 1);
    case 'ruts': { // two wheel tracks worn in, wandering, deeper through the soft part
      const wander = 0.5 * Math.sin((2 * Math.PI * (x - w)) / f.every!), a = Math.abs(Math.abs(off - wander) - f.gauge! / 2);
      const deep = f.height! * (0.55 + 0.45 * Math.sin((2 * Math.PI * (x - w)) / 7.3));
      return -ease((x - w) / 6) * ease((e - x) / 6) * deep * Math.exp(-((a / 0.24) ** 2));
    }
    case 'slope': return ramp(along, 0.22) * clamp(off, -5, 5) * Math.tan((f.degrees! * Math.PI) / 180) * ease(edge / 2);
    case 'hill': { // straight up, a flat top long enough to stop on, straight down
      const run = f.height! / Math.tan((f.degrees! * Math.PI) / 180), d = Math.min(x - w - 5, e - 5 - x);
      return f.height! * soften(d / run) * ease(edge / 3);
    }
    case 'steps': { // rock ledges to climb one after another, then a long run back down
      const h = f.heights!, each = 7.5; let y = 0;
      h.forEach((k, i) => { y += k * ease((x - w - 8 - i * each) / 0.18); });
      const down = w + 8 + h.length * each + 4, top = h.reduce((a, b) => a + b, 0);
      return (y - top * ease((x - down) / (e - down - 3))) * ease(edge / 1.5) + (x < down ? 0.05 * (noise(x / 0.9, z / 0.9, 5) - 0.5) * soft : 0);
    }
    case 'ford': return -f.height! * ease((x - w) / 10) * ease((e - x) / 10) * ease((z - n) / 5) * ease((s - z) / 5);
  }
}

/** A straight ramp from 0 to 1 with its top and bottom corners rounded off. */
function soften(t: number): number {
  const r = 0.14, k = clamp(t, 0, 1);
  if (t < -r || t > 1 + r) return k;
  if (t < r) return ((t + r) ** 2) / (4 * r);
  if (t > 1 - r) return 1 - ((1 + r - t) ** 2) / (4 * r);
  return t;
}
