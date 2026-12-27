/** A road full of simulated drivers in simulated vehicles, with everything they do wrong written down. */
import data from '../../../../apps/game/src/data/test-ground.json';
import traffic from '../../../../apps/game/src/data/traffic.json';
import { dice } from '../../../../apps/game/src/traffic/dice';
import { Motorist, manner, type Body, type Order } from '../../../../apps/game/src/traffic/motorist';
import { RoadNet, type Lane, type Turn } from '../../../../apps/game/src/traffic/net';
import { Pedals, seen } from '../../../../apps/game/src/traffic/pedals';
import { CATALOGUE } from '../../../../apps/game/src/vehicles/catalogue';
import { specOf } from '../../../../apps/game/src/vehicles/spec';
import { Vehicle } from '../../../../apps/game/src/vehicles/sim/vehicle';
import type { Indicator } from '../../../../apps/game/src/vehicles/play/lamps';
import { TestGround, type TestGroundData } from '../../../../apps/game/src/world/testground';

export const MAP = data as unknown as TestGroundData;
export const NET = new RoadNet(MAP.roads);
export const GROUND = new TestGround(MAP, CATALOGUE.surfaces);
export const STEP = 1 / 60;

export interface Car { id: string; v: Vehicle; head: Motorist; pedals: Pedals; order: Order | null; indicator: Indicator; body: Body; far: number }
export interface Slip { t: number; car: string; what: string; by: number }

/** Whether two bodies overlap, as boxes seen from above. */
export function touching(a: Body, b: Body): boolean {
  const corners = (o: Body) => [[o.nose, o.half], [o.nose, -o.half], [-o.tail, o.half], [-o.tail, -o.half]].map(([l, w]) => [o.x + o.fx * l! - o.fz * w!, o.z + o.fz * l! + o.fx * w!] as const);
  const ca = corners(a), cb = corners(b);
  for (const o of [a, b]) for (const [ax, az] of [[o.fx, o.fz], [-o.fz, o.fx]] as const) { const pa = ca.map(([x, z]) => x * ax + z * az), pb = cb.map(([x, z]) => x * ax + z * az); if (Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa)) return false; }
  return true;
}

export class Road {
  readonly cars: Car[] = [];
  readonly slips: Slip[] = [];
  t = 0;
  passes = 0;
  readonly turns: { car: string; side: string; warned: number }[] = [];
  private steps = 0;
  constructor(readonly net = NET, readonly ground = GROUND) {}

  add(id: string, lane: Lane, s: number, seed: number, slow = 0): Car {
    const r = dice(seed), spec = specOf({ vehicle: id, parts: [...CATALOGUE.vehicles[id]!.parts] }, CATALOGUE), v = new Vehicle(spec), p = lane.at(s);
    v.place(p.x, p.z, Math.atan2(p.tx, p.tz), this.ground);
    const c: Car = { id: `${id}${this.cars.length}`, v, head: new Motorist(this.net, lane, s, manner(r(), r(), r(), slow, spec.data.category === 'truck'), r), pedals: new Pedals(), order: null, indicator: 'off', body: seen(v, 'off'), far: 0 };
    c.body.head = c.head; this.cars.push(c); return c;
  }

  /** Everyone from the settings file, spread around the lanes. */
  fill(count = traffic.test_ground.count, seed = traffic.test_ground.seed): this {
    const r = dice(seed), used: Lane[] = [];
    for (let i = 0; i < count; i++) { const d = traffic.test_ground.drivers[i % traffic.test_ground.drivers.length]!, free = this.net.lanes.filter((l) => !used.includes(l)), from = free.length ? free : this.net.lanes, lane = from[Math.floor(r() * from.length)]!; used.push(lane); this.add(d.vehicle, lane, lane.length * (0.2 + 0.5 * r()), seed * 100 + i, d.slow); }
    return this;
  }

  run(seconds: number, extra: () => Body[] = () => []): this {
    for (let n = Math.round(seconds / STEP); n-- > 0; ) {
      for (const c of this.cars) { const b = seen(c.v, c.indicator); Object.assign(c.body, b); }
      const more = extra();
      this.cars.forEach((c, i) => {
        if (!c.order || (this.steps + i) % 6 === 0) { const was = c.head.passing, before = c.head.path[0]; c.order = c.head.think(6 * STEP, c.body, [...this.cars.filter((o) => o !== c).map((o) => o.body), ...more]); c.indicator = c.order.indicator; if (!was && c.head.passing) this.passes++; if (before !== c.head.path[0] && (c.head.path[0] as Turn).kind === 'turn') { const t = c.head.path[0] as Turn; this.turns.push({ car: c.id, side: t.side, warned: c.indicator === t.side ? 1 : 0 }); } }
        c.pedals.press(c.v, c.order!, STEP); const x = c.v.pos.x, z = c.v.pos.z; c.v.step(STEP, this.ground); c.far += Math.hypot(c.v.pos.x - x, c.v.pos.z - z);
      });
      this.steps++; this.t += STEP; if (this.steps % 6 === 0) this.check(more);
    }
    return this;
  }

  private check(more: Body[]): void {
    const say = (car: string, what: string, by: number) => this.slips.push({ t: +this.t.toFixed(1), car, what, by: +by.toFixed(2) });
    this.cars.forEach((c, i) => {
      for (const o of [...this.cars.slice(i + 1).map((q) => q.body), ...more]) if (touching(c.body, o)) say(c.id, 'hit', Math.hypot(c.body.speed * c.body.fx - o.speed * o.fx, c.body.speed * c.body.fz - o.speed * o.fz));
      const on = c.head.path[0]! as Lane | Turn, off = c.head.off(c.body), over = c.v.speed - on.limit; if (over > 5 / 3.6) say(c.id, 'fast', over * 3.6);
      if (on.kind === 'lane' && !c.head.passing && c.head.aside < 0.1 && Math.abs(off) > 0.75) say(c.id, 'lane', off);
      if (on.kind === 'turn' && Math.abs(off) > 1.1) say(c.id, 'turn', off);
      if (c.v.up.y < 0.8) say(c.id, 'tipped', c.v.up.y);
    });
  }
}
