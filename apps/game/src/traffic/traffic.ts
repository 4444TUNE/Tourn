/** Puts other people on the road: real simulated vehicles, each with a driver's head and feet. */
import tune from '../data/traffic.json';
import { CATALOGUE } from '../vehicles/catalogue';
import type { Drivable } from '../vehicles/play/drivable';
import type { Fleet } from '../vehicles/play/fleet';
import { dice } from './dice';
import { Motorist, manner, type Body, type Order } from './motorist';
import type { RoadNet } from './net';
import { Pedals, seen } from './pedals';

/** Steps between one look at the road and the next: ten looks a second. */
const EVERY = 6;

interface Car { d: Drivable; head: Motorist; pedals: Pedals; order: Order | null; body: Body; lost: number }

export class Traffic {
  readonly cars: Car[] = [];
  private bodies = new Map<Drivable, Body>();
  private walker: Body | null = null;
  private tick = 0;

  /**
   * @param dark 0 by day to 1 on a clear night. @param onFoot where the player is standing, or null when driving.
   * @param player where the player is, so nobody appears out of nothing in front of them.
   */
  constructor(private readonly fleet: Fleet, private readonly net: RoadNet, private readonly dark: () => number, private readonly onFoot: () => { x: number; z: number } | null, private readonly player: () => { x: number; z: number }) {}

  /** Bring this many onto the road, spread over the lanes and away from the player. */
  fill(count: number, seed = tune.test_ground.seed): void {
    const roll = dice(seed), all = tune.test_ground.drivers;
    for (let i = 0; i < count; i++) {
      const who = all[i % all.length]!, at = this.spot(roll); if (!at) return;
      const p = at.lane.at(at.s), d = this.fleet.add({ vehicle: who.vehicle, parts: [...CATALOGUE.vehicles[who.vehicle]!.parts] }, p.x, p.z, heading(p.tx, p.tz)); d.driven = true;
      const car: Car = { d, head: new Motorist(this.net, at.lane, at.s, manner(roll(), roll(), roll(), who.slow, d.spec.data.category === 'truck'), roll), pedals: new Pedals(), order: null, body: seen(d.sim, 'off'), lost: 0 };
      this.cars.push(car); this.fleet.drivers.set(d, (dt) => this.drive(car, dt));
    }
  }

  /** Somewhere in a lane with room around it and out of the player's face. */
  private spot(roll: () => number): { lane: RoadNet['lanes'][number]; s: number } | null {
    const p = this.player(), lanes = this.net.lanes; if (!lanes.length) return null;
    for (let k = 0; k < 60; k++) {
      const lane = lanes[Math.floor(roll() * lanes.length)]!, s = lane.length * (0.15 + 0.6 * roll()), at = lane.at(s), far = k < 40 ? tune.lost.from_player_m : 40;
      if (Math.hypot(at.x - p.x, at.z - p.z) > far && this.fleet.all.every((d) => Math.hypot(d.sim.pos.x - at.x, d.sim.pos.z - at.z) > 30)) return { lane, s };
    }
    return null;
  }

  private drive(car: Car, dt: number): void {
    if (car === this.cars[0]) this.look();
    const i = this.cars.indexOf(car), { d, head } = car, v = d.sim;
    if (!car.order || (this.tick + i) % EVERY === 0) {
      const others: Body[] = []; for (const [o, b] of this.bodies) if (o !== d) others.push(b); if (this.walker) others.push(this.walker);
      const o = head.think(EVERY * dt, car.body, others, this.dark()); car.order = o;
      d.lamps.indicator = o.indicator; d.lamps.beam = o.beam;
      const p = head.path[0]!.at(head.s), out = Math.hypot(v.pos.x - p.x, v.pos.z - p.z) > tune.lost.off_line_m || v.up.y < 0.4 || !v.running;
      car.lost = out ? car.lost + EVERY * dt : 0; if (car.lost > tune.lost.after_s) this.again(car);
      if (v.fuel < d.spec.tank * 0.2) v.fuel = d.spec.tank;
    }
    car.pedals.press(v, car.order, dt);
  }

  /** Where everybody is, once a step. */
  private look(): void {
    this.tick++; const now = new Map<Drivable, Body>();
    for (const d of this.fleet.all) { const b = this.bodies.get(d) ?? ({} as Body); Object.assign(b, seen(d.sim, d.lamps.indicator)); now.set(d, b); }
    for (const c of this.cars) { const b = now.get(c.d); if (b) { b.head = c.head; c.body = b; } }
    this.bodies = now; const f = this.onFoot(); this.walker = f ? { x: f.x, z: f.z, fx: 0, fz: 1, speed: 0, nose: 0.4, tail: 0.4, half: 0.4, indicator: 'off' } : null;
  }

  /** Someone off the road, on their roof or broken down is towed away and comes back somewhere else. */
  private again(car: Car): void {
    const p = this.player(), v = car.d.sim; if (Math.hypot(v.pos.x - p.x, v.pos.z - p.z) < tune.lost.from_player_m) return;
    const at = this.spot(Math.random); if (!at) return; const q = at.lane.at(at.s);
    for (const r of car.d.damage.repairs()) car.d.damage.repair(r.id); v.running = true; car.d.place(q.x, q.z, heading(q.tx, q.tz)); car.head.reset(at.lane, at.s); car.order = null; car.lost = 0;
  }
}

/** Degrees clockwise from facing south, for a way to face. */
export const heading = (tx: number, tz: number): number => (Math.atan2(-tx, tz) * 180) / Math.PI;
