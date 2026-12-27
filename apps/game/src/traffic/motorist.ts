/**
 * One other driver: watches the road, decides, and says what speed and where to aim. No graphics and no physics in here,
 * so the same head drives on the bench and in the game. It keeps left, holds a gap, slows for bends, gives way, indicates
 * before it turns, and passes only where the line is broken and the way is clear.
 */
import tune from '../data/traffic.json';
import type { Beam, Indicator } from '../vehicles/play/lamps';
import type { Spot } from '../world/roads';
import { yields, type Lane, type RoadNet, type Track, type Turn } from './net';

/** Anything on the road, as another driver sees it. */
export interface Body {
  x: number; z: number; /** Which way it points, a unit vector. */ fx: number; fz: number; /** m/s along that. */ speed: number;
  /** m from its middle to its front, back and side. */ nose: number; tail: number; half: number;
  indicator: Indicator; /** Set when a motorist is driving it. */ head?: Motorist;
}
export interface Style { /** m/s over (or under) the limit. */ over: number; headway: number; accelerate: number; /** m/s, whatever the sign says. */ most: number }
export interface Order { /** m/s2 wanted. */ push: number; /** m/s not to go over. */ speed: number; aim: { x: number; z: number }; indicator: Indicator; beam: Beam }

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const kmh = (v: number) => v / 3.6;
const F = tune.following, J = tune.junction, P = tune.passing;
/** m between the points it looks at along its own path. */
const LOOK = 2;

/** Someone's manner, picked by three numbers from 0 to 1. `slow` is km/h this one hangs back by; `heavy` for a truck. */
export function manner(a: number, b: number, c: number, slow = 0, heavy = false): Style {
  const [o0, o1] = tune.speed.over_limit as [number, number], [h0, h1] = F.headway_s as [number, number], [a0, a1] = F.accelerate as [number, number];
  return { over: kmh(o0 + (o1 - o0) * a - slow), headway: h0 + (h1 - h0) * b, accelerate: a0 + (a1 - a0) * c, most: heavy ? kmh(tune.speed.heavy_limit) : kmh(130) };
}

interface Seen { d: number; at: Spot; track: Track }

export class Motorist {
  /** What it is on now, then what comes after. */
  readonly path: Track[] = [];
  /** m along the first of them. */
  s: number;
  /** m to the right of its own lane: only ever for passing. */
  aside = 0;
  /** Sent across the junction it is at. */
  going = false;
  /** s it has been waiting at a give-way. */
  waited = 0;
  passing = false;
  /** Who it is passing. */
  private target: Body | null = null;
  /** Why it is doing what it is doing: for tests and for finding faults. */
  why = 'cruise';
  /** s it has been standing still. */
  idle = 0;
  private back = 0;

  /** @param random 0 to 1, for choosing turns; pass a repeatable one. */
  constructor(private readonly net: RoadNet, lane: Lane, s: number, readonly style: Style, private readonly random: () => number) { this.path.push(lane); this.s = s; this.plan(); }

  /** Start again from a place in a lane. */
  reset(lane: Lane, s: number): void { this.path.length = 0; this.path.push(lane); this.s = s; this.aside = 0; this.passing = false; this.target = null; this.going = false; this.waited = 0; this.idle = 0; this.back = 0; this.plan(); }

  private plan(): void {
    while (this.path.length < 4) {
      const last = this.path[this.path.length - 1]! as Lane | Turn, ways = last.kind === 'turn' ? [last.to] : last.next;
      if (!ways.length) return; this.path.push(ways[Math.min(ways.length - 1, Math.floor(this.random() * ways.length))]!);
    }
  }

  /** The next turn it will take, and how far its middle is from the start of it (negative once on it). */
  turn(): { turn: Turn; off: number } | null {
    let off = -this.s; for (const t of this.path) { if ((t as Turn).kind === 'turn') return { turn: t as Turn, off }; off += t.length; }
    return null;
  }

  /** m from the line it is following, sideways, positive to the right. */
  off(me: Body): number { const p = this.path[0]!.at(this.s); return (me.x - p.x) * -p.tz + (me.z - p.z) * p.tx; }

  private place(d: number): Seen {
    let s = this.s + d; for (const [i, t] of this.path.entries()) { if (s <= t.length || i === this.path.length - 1) return { d, at: t.at(s), track: t }; s -= t.length; }
    throw new Error('A driver with nowhere to go');
  }

  /**
   * Look and decide.
   * @param dt s since it last did. @param others everything else on the road. @param dark 0 by day to 1 on a clear night.
   */
  think(dt: number, me: Body, others: readonly Body[], dark = 0): Order {
    this.follow(me);
    const v = Math.max(0, me.speed), st = this.style, far = clamp(20 + v * 5.5, 30, 170), path: Seen[] = []; for (let d = 0; d <= far; d += LOOK) path.push(this.place(d));
    const limit = path[0]!.track.limit, free = Math.min(st.most, Math.max(kmh(20), limit + Math.min(st.over, limit * 0.08)));
    let top = free, push = Infinity; this.why = 'cruise';
    const ease = (a: number, why: string) => { if (a < push) { push = a; if (a < 0.2) this.why = why; } };
    /** Be doing no more than u by the time it has gone d metres. */
    const by = (d: number, u: number, why: string) => { if (u >= top && v <= u) return; const allowed = Math.sqrt(u * u + 2 * F.brake * 0.75 * Math.max(0, d)); if (allowed < top) { top = allowed; if (allowed < free * 0.97) this.why = why; } if (v > allowed) ease(-(v * v - u * u) / (2 * Math.max(0.5, d)), why); };
    for (const p of path) { if (p.at.curve) by(p.d - me.nose, Math.sqrt(tune.speed.sideways / Math.abs(p.at.curve)), 'bend'); if (p.track.limit < limit) by(p.d - me.nose, p.track.limit + Math.min(0, st.over), 'limit'); }
    this.pass(dt, me, others, path, free);
    // who is in the way: anything on the strip of road it is about to use
    const ahead = this.first(me, others, path, (d) => this.lean(d, v));
    if (ahead) ease(this.idm(v, top, ahead.gap - (this.parked(ahead.body, others) && !this.passing ? P.hang_back_m : 0), ahead.speed), 'following');
    this.junction(dt, me, others, v, by, ease);
    ease(st.accelerate * (1 - (v / Math.max(0.5, top)) ** 4), this.why);
    this.idle = v < 0.3 ? this.idle + dt : 0;
    const reach = tune.eyes.reach_m + v * tune.eyes.reach_s, p = this.place(reach), out = this.lean(reach, v);
    return { push: clamp(push, -F.hardest_brake, st.accelerate), speed: top, aim: { x: p.at.x - p.at.tz * out, z: p.at.z + p.at.tx * out }, indicator: this.signal(v), beam: this.lights(me, others, dark) };
  }

  /** Keep hold of where on its path it is. */
  private follow(me: Body): void {
    for (let i = 0; i < 3; i++) {
      const t = this.path[0]!, p = t.at(clamp(this.s, 0, t.length)); this.s = clamp(this.s, 0, t.length) + (me.x - p.x) * p.tx + (me.z - p.z) * p.tz;
      if (this.s >= t.length && this.path.length > 1) { this.s -= t.length; this.path.shift(); if ((t as Turn).kind === 'turn') { this.going = false; this.waited = 0; } this.plan(); }
    }
    this.s = Math.max(0, this.s);
  }

  /** How far to the right it means to be, d metres further on. */
  private lean(d: number, v: number): number { const most = (P.sideways * d) / Math.max(3, v); return this.aside + clamp(this.want() - this.aside, -most, most); }
  /** m to the right of its lane that it is making for. */
  private want(): number { const lane = this.path[0] as Lane; return this.passing && lane.kind === 'lane' ? lane.road.road.width / 2 : 0; }

  /** How hard to push or brake to sit a safe time behind something: the Intelligent Driver Model. */
  private idm(v: number, want: number, gap: number, theirs: number): number {
    const a = this.style.accelerate, safe = F.gap_m + Math.max(0, v * this.style.headway + (v * (v - theirs)) / (2 * Math.sqrt(a * F.brake)));
    return a * (1 - (v / Math.max(0.5, want)) ** 4 - (safe / Math.max(0.2, gap)) ** 2);
  }

  private first(me: Body, others: readonly Body[], path: Seen[], lean: (d: number) => number): { gap: number; speed: number; body: Body } | null {
    let best: { gap: number; speed: number; body: Body } | null = null;
    for (const o of others) {
      const range = Math.hypot(o.x - me.x, o.z - me.z); if (range > path[path.length - 1]!.d + 8) continue;
      for (const p of path) {
        const w = lean(p.d), px = p.at.x - p.at.tz * w, pz = p.at.z + p.at.tx * w, dx = o.x - px, dz = o.z - pz, along = o.fx * p.at.tx + o.fz * p.at.tz, athwart = Math.sqrt(Math.max(0, 1 - along * along));
        // its box, as it stands across this road
        const long = Math.abs(along) * (along > 0 ? o.tail : o.nose) + athwart * o.half, wide = Math.abs(along) * o.half + athwart * Math.max(o.nose, o.tail), ds = dx * p.at.tx + dz * p.at.tz, side = Math.abs(dx * -p.at.tz + dz * p.at.tx);
        if (Math.abs(ds) > LOOK * 0.75 || side > me.half + wide + 0.25) continue;
        const gap = p.d + ds - long - me.nose; if (p.d + ds < 0.5) continue;
        if (!best || gap < best.gap) best = { gap, speed: o.speed * along, body: o }; break;
      }
    }
    return best;
  }

  /** Give way where the rules say so. */
  private junction(dt: number, me: Body, others: readonly Body[], v: number, by: (d: number, u: number, why: string) => void, ease: (a: number, why: string) => void): void {
    const n = this.turn(); if (!n || n.off > 90) return;
    const { turn, off } = n, look = kmh(turn.minor ? J.look_kmh.minor : J.look_kmh.equal), must = [...turn.clashes].filter(([t]) => yields(turn, t));
    if (!must.length && !turn.minor) return;
    const line = Math.min(turn.line, ...must.map(([, c]) => c.mine[0] - 0.4)), left = off + line - me.nose; // m from its front to where it must stop
    if (left < -1.5) { this.going = true; return; }
    if (this.going) return;
    const equal = !turn.minor && turn.side !== 'right';
    if (turn.minor || equal) by(left, look, 'looking');
    const stopping = (v * v) / (2 * F.brake) + 5;
    if (left < stopping) {
      const other = this.blocked(me, v, off, must.map(([t]) => t), turn, others);
      if (!other) { this.going = true; return; }
      this.waited = v < 0.5 ? this.waited + dt : 0;
    }
    // stop with the nose at the line
    if (left < stopping + v * 1.5) ease(left < 0.4 ? -3 : Math.min(0.6, -(v * v) / (2 * Math.max(0.3, left - 0.3)) + (v < 1.2 ? 0.5 : 0)), 'giving way');
  }

  /** Someone it has to let through first, if there is one. */
  private blocked(me: Body, v: number, off: number, must: Turn[], turn: Turn, others: readonly Body[]): Body | null {
    const a = this.style.accelerate * 0.85, time = (d: number) => (d <= 0 ? 0 : (-v + Math.sqrt(v * v + 2 * a * d)) / a);
    for (const o of others) {
      const wait = o.head?.waited ?? 0;
      if (Math.abs(o.speed) < 0.4 && !(o.head?.going) && this.waited > J.patience_s && this.waited > wait) continue; // everyone is being polite: somebody has to go
      for (const { t, off: theirs } of this.routes(o)) {
        if (!must.includes(t)) continue;
        const c = turn.clashes.get(t)!, from = theirs + c.theirs[0] - o.nose, to = theirs + c.theirs[1] + o.tail; if (to < 0) continue;
        const u = Math.max(Math.abs(o.speed), 2.5), theirIn = Math.max(0, from) / u, theirOut = to / u; if (theirIn > J.watch_s) continue;
        const mineIn = time(off + c.mine[0] - me.nose), mineOut = time(off + c.mine[1] + me.tail);
        if (theirIn < mineOut + J.spare_s && theirOut > mineIn - 0.8) return o;
      }
    }
    return null;
  }

  /** Where somebody else might go at the junction they are coming to. A motorist's mind is known; anyone else is judged by lane and indicator. */
  private routes(o: Body): { t: Turn; off: number }[] {
    if (o.head) { const n = o.head.turn(); return n ? [{ t: n.turn, off: n.off }] : []; }
    const at = this.net.locate(o.x, o.z, o.fx, o.fz); if (!at) return [];
    const turns = at.lane.next.filter((t): t is Turn => t.kind === 'turn'), says = turns.filter((t) => t.side === o.indicator);
    return (says.length ? says : turns).map((t) => ({ t, off: at.lane.length - at.s }));
  }

  /** Whether to pull out and pass, and when to pull back in. */
  private pass(dt: number, me: Body, others: readonly Body[], path: Seen[], free: number): void {
    const lane = this.path[0] as Lane, v = Math.max(0, me.speed);
    const most = P.sideways * dt * clamp(v / 3, 0, 1); this.aside += clamp(this.want() - this.aside, -most, most);
    if (lane.kind !== 'lane') { this.passing = false; this.target = null; return; }
    const room = lane.length - this.s - P.junction_m, slow = this.first(me, others, path, () => 0);
    if (this.passing) {
      const t = this.target!, behind = (me.x - t.x) * path[0]!.at.tx + (me.z - t.z) * path[0]!.at.tz > me.tail + t.nose + 4 + v * 0.35;
      const beside = others.some((o) => { const dx = o.x - me.x, dz = o.z - me.z, p = path[0]!.at, ds = dx * p.tx + dz * p.tz, right = (o.x - p.x) * -p.tz + (o.z - p.z) * p.tx; return Math.abs(right) < 1.6 && ds > -(me.tail + o.nose + 4 + v * 0.35) && ds < me.nose + o.tail + 1; });
      const trouble = this.oncoming(me, others, path, v * 3 + 20) || room < 0;
      if (!beside && (trouble || behind)) { this.passing = false; this.target = null; }
      return;
    }
    const dv = slow ? free - Math.max(0, slow.speed) : 0, still = !!slow && this.parked(slow.body, others);
    if (!slow || slow.speed < -0.5 || slow.gap > v * 3 + 12 || (dv < kmh(P.slower_by) && !still)) { this.back = 0; return; }
    this.back += dt; if (this.back < P.after_s) return;
    const fast = still ? Math.max(kmh(P.crawl_kmh), Math.min(v, free)) : free, over = slow.gap + slow.body.nose + slow.body.tail + me.nose + me.tail + 8 + fast * 0.6;
    const time = over / Math.max(1.5, fast - Math.max(0, slow.speed)) + (still ? 2 : 2.5), run = time * fast;
    if (run > room) return;
    for (let s = 0; s <= run; s += 6) if (lane.road.solid(lane.along(this.s + s))) return;
    if (this.oncoming(me, others, path, run * 2 + P.clear_m)) return;
    if (others.some((o) => o.head?.passing && Math.hypot(o.x - me.x, o.z - me.z) < 60)) return;
    this.passing = true; this.target = slow.body;
  }

  /** Standing in the road for no reason you can see. Something at a junction or behind a queue is only waiting its turn. */
  private parked(o: Body, others: readonly Body[]): boolean {
    if (Math.abs(o.speed) > 0.4) return false; if (o.head) return !(o.head.waited > 0 || o.head.why === 'following' || o.head.why === 'giving way') && o.head.idle > P.stopped_s;
    return !others.some((q) => { if (q === o) return false; const dx = q.x - o.x, dz = q.z - o.z, on = dx * o.fx + dz * o.fz; return on > 0 && on < o.nose + q.tail + 8 && Math.abs(dx * -o.fz + dz * o.fx) < 2; });
  }

  /** Anything in the other lane between here and d metres on, or that will be. */
  private oncoming(me: Body, others: readonly Body[], path: Seen[], d: number): boolean {
    const p = path[0]!.at, wide = (this.path[0] as Lane).road.road.width / 2;
    return others.some((o) => { const dx = o.x - p.x, dz = o.z - p.z, ds = dx * p.tx + dz * p.tz, right = dx * -p.tz + dz * p.tx; return ds > -2 && ds < d && Math.abs(right - wide) < 1.9 && o.fx * p.tx + o.fz * p.tz < 0.5 && Math.hypot(o.x - me.x, o.z - me.z) < d + 20; });
  }

  private signal(v: number): Indicator {
    const lane = this.path[0] as Lane; if (lane.kind === 'lane' && (this.passing || this.aside > 0.6)) return this.passing && this.aside < (lane.road.road.width / 2) * 0.75 ? 'right' : this.passing ? 'off' : 'left';
    const n = this.turn(); if (!n || n.turn.side === 'ahead' || n.off > Math.max(J.warn_m, v * J.warn_s)) return 'off';
    return n.turn.side;
  }

  /** Lights at dusk, high beam on an empty road, dipped for anyone within 200 m. */
  private lights(me: Body, others: readonly Body[], dark: number): Beam {
    if (dark < tune.beam.on_when_dark) return 'off'; if (dark < tune.beam.high_when_dark) return 'low';
    return others.some((o) => { const dx = o.x - me.x, dz = o.z - me.z; return dx * me.fx + dz * me.fz > 0 && Math.hypot(dx, dz) < tune.beam.dip_m; }) ? 'low' : 'high';
  }
}
