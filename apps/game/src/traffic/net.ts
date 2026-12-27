/**
 * The road network a driver sees: left-hand lanes between junctions, the turns that join them, and which turns cross.
 * Worked out from the same road lines that are drawn, so a new road joins the traffic by being on the map.
 */
import { RoadPath, type Spot } from '../world/roads';
import type { RoadData } from '../world/testground';

/** A line a vehicle can follow, measured in metres along it. */
export interface Track { readonly length: number; /** m/s. */ readonly limit: number; at(s: number): Spot }
export interface Lane extends Track {
  readonly kind: 'lane'; readonly id: string; readonly road: RoadPath; readonly way: 1 | -1;
  /** Where on the road's own line `s` metres along this lane is. */
  along(s: number): number;
  /** Where you can go from its end. */
  readonly next: (Turn | Lane)[];
}
export type Side = 'left' | 'ahead' | 'right';
/** The stretch of each path where the two are too close for both to be there. */
export interface Clash { mine: [number, number]; theirs: [number, number] }
export interface Turn extends Track {
  readonly kind: 'turn'; readonly from: Lane; readonly to: Lane; readonly side: Side; readonly junction: Junction;
  /** It comes off a road that ends here, so it gives way to everyone on the road that goes on. */
  readonly minor: boolean;
  /** m along it where the give-way line is, for a minor road. */
  readonly line: number;
  readonly clashes: Map<Turn, Clash>;
}
export interface Junction { x: number; z: number; turns: Turn[]; arms: Arm[] }
interface Arm { road: RoadPath; s: number; way: 1 | -1; ends: boolean }

/** m from the middle of a junction where the lanes stop and the turns begin. */
const MOUTH = 9.5;
/** Two paths closer than this cannot both be used at once. */
const APART = 2.4;

const cross = (a: Spot, b: Spot) => a.tz * b.tx - a.tx * b.tz; // positive when b points to the left of a
const dot = (a: Spot, b: Spot) => a.tx * b.tx + a.tz * b.tz;

export class RoadNet {
  readonly lanes: Lane[] = [];
  readonly junctions: Junction[] = [];
  readonly roads: RoadPath[];

  constructor(roads: RoadData[]) {
    this.roads = roads.map((r) => new RoadPath(r)); this.meet();
    const out = new Map<Arm, Lane>(), into = new Map<Arm, Lane>();
    for (const r of this.roads) this.cut(r, out, into);
    for (const j of this.junctions) this.join(j, out, into);
  }

  /** Find where roads touch. */
  private meet(): void {
    this.roads.forEach((a, i) => this.roads.slice(i + 1).forEach((b) => {
      const gap = (s: number) => { const p = a.at(s), q = b.at(b.nearest(p.x, p.z).s); return Math.hypot(p.x - q.x, p.z - q.z); };
      const n = Math.ceil(a.length); let was = Infinity, now = gap(0);
      for (let k = 0; k <= n; k++) {
        const s = Math.min(k, a.length), next = k < n ? gap(Math.min(k + 1, a.length)) : Infinity;
        if (now <= was && now < next && now < 1.5) {
          let lo = Math.max(0, s - 1), hi = Math.min(a.length, s + 1); for (let t = 0; t < 30; t++) { const m = (hi - lo) / 3; if (gap(lo + m) < gap(hi - m)) hi -= m; else lo += m; }
          const at = (lo + hi) / 2; if (gap(at) < 0.6) { const p = a.at(at); this.arms(p.x, p.z, a, at); this.arms(p.x, p.z, b, b.nearest(p.x, p.z).s); }
        }
        was = now; now = next;
      }
    }));
  }

  private arms(x: number, z: number, road: RoadPath, s: number): void {
    let j = this.junctions.find((q) => Math.hypot(q.x - x, q.z - z) < 4); if (!j) { j = { x, z, turns: [], arms: [] }; this.junctions.push(j); }
    if (j.arms.some((a) => a.road === road && Math.abs(a.s - s) < 4)) return;
    const on = road.closed || s + MOUTH * 2 < road.length, back = road.closed || s - MOUTH * 2 > 0;
    if (on) j.arms.push({ road, s, way: 1, ends: !back }); if (back) j.arms.push({ road, s, way: -1, ends: !on });
  }

  /** Lanes between one junction and the next, both ways. A stretch that goes nowhere gets none. */
  private cut(road: RoadPath, out: Map<Arm, Lane>, into: Map<Arm, Lane>): void {
    const stops = this.junctions.flatMap((j) => [...new Set(j.arms.filter((a) => a.road === road).map((a) => a.s))].map((s) => ({ s, on: j.arms.find((a) => a.road === road && a.way === 1), back: j.arms.find((a) => a.road === road && a.way === -1) }))).sort((a, b) => a.s - b.s);
    if (!stops.length) { if (road.closed) for (const way of [1, -1] as const) { const l = this.lane(road, way, way > 0 ? 0 : road.length, road.length); l.next.push(l); } return; }
    stops.forEach((a, i) => {
      const b = stops[i + 1] ?? (road.closed ? stops[0]! : null); if (!b) return;
      const length = (b.s - a.s + (i + 1 < stops.length ? 0 : road.length)) - MOUTH * 2; if (length < 5) return;
      const there = this.lane(road, 1, a.s + MOUTH, length), back = this.lane(road, -1, b.s - MOUTH, length);
      out.set(a.on!, there); into.set(b.back!, there); out.set(b.back!, back); into.set(a.on!, back);
    });
  }

  private lane(road: RoadPath, way: 1 | -1, start: number, length: number): Lane {
    const along = (s: number) => start + way * s;
    const l: Lane = { kind: 'lane', id: `${road.road.id}${way > 0 ? '+' : '-'}${Math.round(start)}`, road, way, length, limit: road.road.limit / 3.6, next: [], along, at: (s) => road.lane(along(s), way) };
    this.lanes.push(l); return l;
  }

  /** Every way through a junction, who gives way, and which ways cross. */
  private join(j: Junction, out: Map<Arm, Lane>, into: Map<Arm, Lane>): void {
    const through = j.arms.some((a) => !a.ends), wide = Math.max(...j.arms.filter((a) => !a.ends).map((a) => a.road.road.width), 0);
    for (const a of j.arms) for (const b of j.arms) {
      const from = into.get(a), to = out.get(b); if (a === b || !from || !to) continue;
      const p = from.at(from.length), q = to.at(0), turn = cross(p, q), side: Side = dot(p, q) > 0.8 ? 'ahead' : turn > 0 ? 'left' : 'right', path = curve(p, q), minor = through && a.ends;
      let line = path.length; if (minor) for (let s = 0; s < path.length; s += 0.1) { const c = path.at(s); if ((c.x - j.x) * -p.tx + (c.z - j.z) * -p.tz < wide / 2 + 0.45) { line = s; break; } }
      const t: Turn = { kind: 'turn', from, to, side, junction: j, minor, line, clashes: new Map(), length: path.length, at: path.at, limit: Math.min(from.limit, to.limit) };
      j.turns.push(t); from.next.push(t);
    }
    for (const a of j.turns) for (const b of j.turns) if (a !== b && a.from !== b.from) { const c = clash(a, b); if (c) a.clashes.set(b, c); }
  }

  /** The lane somebody is in, going the way they face, and how far along it they are. */
  locate(x: number, z: number, fx: number, fz: number, within = 2.4): { lane: Lane; s: number } | null {
    let best: { lane: Lane; s: number } | null = null, off = within;
    for (const l of this.lanes) {
      const at = l.road.nearest(x, z).s; let s = (at - l.along(0)) * l.way; if (l.road.closed) s = ((s % l.road.length) + l.road.length) % l.road.length;
      if (s < 0 || s > l.length) continue;
      const p = l.at(s), away = Math.hypot(x - p.x, z - p.z); if (away < off && p.tx * fx + p.tz * fz > 0.6) { off = away; best = { lane: l, s }; }
    }
    return best;
  }

  /** The closest place on any lane, for putting a lost vehicle back. */
  closest(x: number, z: number): { lane: Lane; s: number } {
    let best = { lane: this.lanes[0]!, s: 0 }, off = Infinity;
    for (const lane of this.lanes) for (let s = 0; s <= lane.length; s += 6) { const p = lane.at(s), d = Math.hypot(x - p.x, z - p.z); if (d < off) { off = d; best = { lane, s }; } }
    return best;
  }
}

/** Whether a driver on `me` has to let a driver on `other` go first. */
export function yields(me: Turn, other: Turn): boolean {
  if (!me.clashes.has(other)) return false;
  if (me.minor !== other.minor) return me.minor;
  const a = me.from.at(me.from.length), b = other.from.at(other.from.length);
  if (dot(a, b) < -0.6) return me.side === 'right' && other.side !== 'right'; // oncoming
  return cross(a, b) > 0; // they come from the right when they are heading to my left
}

/** A smooth line from one lane's end to another's start, close to a true arc. */
function curve(p: Spot, q: Spot): { length: number; at(s: number): Spot } {
  const far = Math.hypot(q.x - p.x, q.z - p.z), angle = Math.acos(Math.max(-1, Math.min(1, dot(p, q)))), h = angle < 0.05 ? far / 3 : ((4 / 3) * Math.tan(angle / 4) * far) / (2 * Math.sin(angle / 2));
  const n = 40, xs: number[] = [], zs: number[] = [], ds: number[] = [0];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    xs.push(a * p.x + b * (p.x + p.tx * h) + c * (q.x - q.tx * h) + d * q.x); zs.push(a * p.z + b * (p.z + p.tz * h) + c * (q.z - q.tz * h) + d * q.z);
    if (i) ds.push(ds[i - 1]! + Math.hypot(xs[i]! - xs[i - 1]!, zs[i]! - zs[i - 1]!));
  }
  const length = ds[n]!, bent = (cross(p, q) > 0 ? 1 : -1) * (angle < 0.05 ? 0 : angle / length);
  return {
    length, at: (s) => {
      const d = Math.max(0, Math.min(length, s)); let i = 1; while (i < n && ds[i]! < d) i++;
      const k = (d - ds[i - 1]!) / (ds[i]! - ds[i - 1]! || 1), dx = xs[i]! - xs[i - 1]!, dz = zs[i]! - zs[i - 1]!, l = Math.hypot(dx, dz) || 1;
      return { x: xs[i - 1]! + dx * k, z: zs[i - 1]! + dz * k, tx: dx / l, tz: dz / l, curve: bent };
    },
  };
}

function clash(a: Track, b: Track): Clash | null {
  const step = 0.5, pb: Spot[] = []; for (let s = 0; s <= b.length; s += step) pb.push(b.at(s));
  let c: Clash | null = null;
  for (let s = 0; s <= a.length; s += step) { const p = a.at(s); pb.forEach((q, i) => { if (Math.hypot(p.x - q.x, p.z - q.z) > APART) return; const t = i * step; c = c ? { mine: [Math.min(c.mine[0], s), Math.max(c.mine[1], s)], theirs: [Math.min(c.theirs[0], t), Math.max(c.theirs[1], t)] } : { mine: [s, s], theirs: [t, t] }; }); }
  return c;
}
