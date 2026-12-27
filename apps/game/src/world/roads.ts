/**
 * Roads as lines you can travel along: where a point so many metres down the road is, which way it runs, and how far a
 * vehicle is from its middle. Paint, posts and traffic all come from this. x is east, z is south; "right" is the right
 * hand of someone facing along the road.
 */
import type { RoadData } from './testground';

export interface Spot { x: number; z: number; /** Unit vector along the road. */ tx: number; tz: number; /** 1/m, positive bending to the left. */ curve: number }

interface Piece { from: number; length: number; at(s: number): Spot; near(x: number, z: number): number }

const TAU = Math.PI * 2;

function line(from: number, ax: number, az: number, bx: number, bz: number): Piece {
  const length = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / length, tz = (bz - az) / length;
  return { from, length, at: (s) => ({ x: ax + tx * s, z: az + tz * s, tx, tz, curve: 0 }), near: (x, z) => Math.max(0, Math.min(length, (x - ax) * tx + (z - az) * tz)) };
}

/** A quarter turn to the right, from `start` (rad, measured from east towards south). */
function bend(from: number, cx: number, cz: number, r: number, start: number): Piece {
  const length = (r * Math.PI) / 2;
  return {
    from, length,
    at: (s) => { const a = start + s / r; return { x: cx + r * Math.cos(a), z: cz + r * Math.sin(a), tx: -Math.sin(a), tz: Math.cos(a), curve: -1 / r }; },
    near: (x, z) => { let a = (Math.atan2(z - cz, x - cx) - start) % TAU; if (a < -Math.PI * 0.75) a += TAU; if (a > Math.PI * 1.25) a -= TAU; return Math.max(0, Math.min(length, a * r)); },
  };
}

export class RoadPath {
  readonly length: number;
  readonly closed: boolean;
  private readonly pieces: Piece[] = [];

  constructor(readonly road: RoadData) {
    const add = (p: (from: number) => Piece) => { const last = this.pieces[this.pieces.length - 1]; this.pieces.push(p(last ? last.from + last.length : 0)); };
    if (road.loop) { // clockwise seen from above, starting along the north side
      const [hx, hz] = road.loop.half, c = road.loop.corner, x = hx - c, z = hz - c;
      add((f) => line(f, -x, -hz, x, -hz)); add((f) => bend(f, x, -z, c, -Math.PI / 2));
      add((f) => line(f, hx, -z, hx, z)); add((f) => bend(f, x, z, c, 0));
      add((f) => line(f, x, hz, -x, hz)); add((f) => bend(f, -x, z, c, Math.PI / 2));
      add((f) => line(f, -hx, z, -hx, -z)); add((f) => bend(f, -x, -z, c, Math.PI));
    } else if (road.from && road.to) add((f) => line(f, road.from![0], road.from![1], road.to![0], road.to![1]));
    else throw new Error(`Road "${road.id}" has no shape`);
    this.closed = !!road.loop;
    const last = this.pieces[this.pieces.length - 1]!; this.length = last.from + last.length;
  }

  /** The middle of the road, `s` metres along. */
  at(s: number): Spot {
    const d = this.closed ? ((s % this.length) + this.length) % this.length : Math.max(0, Math.min(this.length, s));
    const p = this.pieces.find((q) => d <= q.from + q.length) ?? this.pieces[this.pieces.length - 1]!;
    return p.at(d - p.from);
  }

  /** Whether the centre line here is unbroken, so nobody may cross it to pass: through bends and in the 12 m before one. */
  solid(s: number): boolean { const c = Math.floor(s / 12) * 12; return Math.abs(this.at(c).curve) > 0 || Math.abs(this.at(c + 12).curve) > 0; }

  /**
   * The middle of the lane for someone travelling along the road (way 1) or back along it (way -1). Always the left one.
   * The curve is the lane's own, positive bending to the left of the traveller.
   */
  lane(s: number, way: 1 | -1): Spot {
    const p = this.at(s), tx = p.tx * way, tz = p.tz * way, w = this.road.width / 4, c = p.curve * way;
    return { x: p.x + tz * w, z: p.z - tx * w, tx, tz, curve: c / (1 - c * w) };
  }

  /** How far along the closest part of the road is, and how far to the right of its middle the point lies. */
  nearest(x: number, z: number): { s: number; right: number } {
    let s = 0, best = Infinity;
    for (const p of this.pieces) { const d = p.near(x, z), q = p.at(d), away = Math.hypot(x - q.x, z - q.z); if (away < best) { best = away; s = p.from + d; } }
    const q = this.at(s);
    return { s, right: (x - q.x) * -q.tz + (z - q.z) * q.tx };
  }
}
