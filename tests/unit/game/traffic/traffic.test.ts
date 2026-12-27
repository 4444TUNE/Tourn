import { describe, expect, it } from 'vitest';
import tune from '../../../../apps/game/src/data/traffic.json';
import { Motorist, manner, type Body } from '../../../../apps/game/src/traffic/motorist';
import { RoadNet, type Lane, type Turn } from '../../../../apps/game/src/traffic/net';
import { level } from '../../../../apps/game/src/vehicles/sim/ground';
import { CATALOGUE } from '../../../../apps/game/src/vehicles/catalogue';
import { dice } from '../../../../apps/game/src/traffic/dice';
import { NET, Road, type Slip } from './kit';

const worst = (r: Road, what: string) => r.slips.filter((s) => s.what === what).reduce<Slip | null>((a, b) => (a && Math.abs(a.by) >= Math.abs(b.by) ? a : b), null);
const LONG = new RoadNet([{ id: 'long', width: 7, surface: 'asphalt', limit: 100, loop: { half: [1300, 300], corner: 200 } }]), FLAT = level(CATALOGUE.surfaces['asphalt']!) as unknown as ConstructorParameters<typeof Road>[1];
const parked = (lane: (typeof NET.lanes)[number], s: number): Body => { const p = lane.at(s); return { x: p.x, z: p.z, fx: p.tx, fz: p.tz, speed: 0, nose: 2.3, tail: 2.3, half: 0.95, indicator: 'off' }; };
const lane = (id: string) => NET.lanes.find((l) => l.id === id)!;

/** A seed whose driver goes straight on at the end of this lane. */
const straightOn = (l: Lane) => { for (let k = 1; ; k++) { const r = dice(k); r(); r(); r(); if (new Motorist(NET, l, 0, manner(0, 0, 0), r).turn()!.turn.side === 'ahead') return k; } };

describe('a road with other people on it', () => {
  it.each([7, 8, 10])('keeps left, keeps to the limit, gives way and hits nobody (mix %i)', (seed) => {
    const r = new Road().fill(6, seed).run(75);
    expect(worst(r, 'hit')).toBeNull(); expect(worst(r, 'tipped')).toBeNull(); expect(worst(r, 'fast')).toBeNull();
    expect(Math.abs(worst(r, 'lane')?.by ?? 0), 'm out of the lane').toBeLessThan(1.05); expect(Math.abs(worst(r, 'turn')?.by ?? 0), 'm wide in a turn').toBeLessThan(1.35);
    for (const c of r.cars) expect(c.far, `${c.id} got somewhere`).toBeGreaterThan(300);
    expect(r.turns.length).toBeGreaterThan(9); expect(r.turns.filter((t) => t.side !== 'ahead' && !t.warned), 'turned without indicating').toEqual([]);
  }, 60_000);

  it('at a give-way line lets a car on the main road past, whenever it turns up, then goes', () => {
    let waited = 0;
    for (const away of [120, 170, 180, 190]) {
      const r = new Road(), minor = r.add('wattle', lane('north-south-143'), 85, 1), t = minor.head.turn()!.turn, main = [...t.clashes.keys()].find((q) => !q.minor)!.from, passer = r.add('kestrel', main, main.length - away, straightOn(main));
      passer.v.vel.x = main.at(main.length - away).tx * 15; for (const w of passer.v.wheels) w.spin = 15 / w.spec.radius;
      let stood = false; for (let i = 0; i < 150; i++) { r.run(0.2); if (minor.head.why === 'giving way' && minor.v.kmh < 5) stood = true; } if (stood) waited++;
      expect(worst(r, 'hit')).toBeNull(); expect(minor.far, 'then went on').toBeGreaterThan(70); expect(passer.far).toBeGreaterThan(130);
    }
    expect(waited, 'had to stop for one of them').toBeGreaterThan(0);
  }, 30_000);

  it('goes round a parked car, out and back', () => {
    const r = new Road(), l = lane('north-south+10'), car = r.add('kestrel', l, 5, 4), it = parked(l, 60); let most = 0; for (let i = 0; i < 48; i++) { r.run(0.5, () => [it]); most = Math.max(most, car.head.aside); }
    expect(most).toBeGreaterThan(3); expect(car.head.aside).toBeLessThan(0.1); expect(worst(r, 'hit')).toBeNull(); expect(r.passes).toBe(1); expect(car.far).toBeGreaterThan(110);
  }, 30_000);

  it('stays behind it while somebody is coming the other way', () => {
    const r = new Road(), l = lane('north-south+10'), back = lane('north-south-143'), car = r.add('kestrel', l, 5, 4); r.run(10, () => [parked(l, 60), parked(back, back.length - 75)]); expect(car.head.passing).toBe(false); expect(car.head.aside).toBe(0); expect(worst(r, 'hit')).toBeNull();
  }, 30_000);

  it('passes a slow truck where the line is broken, inside the limit, indicating both ways', () => {
    const r = new Road(LONG, FLAT), l = LONG.lanes[0]!, truck = r.add('stringybark', l, 160, 1, 40), car = r.add('currawong', l, 60, 2), said = new Set<string>(); for (let i = 0; i < 90; i++) { r.run(0.5); if (car.head.aside > 0.6) { said.add(car.indicator); expect(l.road.solid(l.along(car.head.s))).toBe(false); } }
    expect(r.passes).toBe(1); expect(car.head.s).toBeGreaterThan(truck.head.s + 40); expect([...said].sort()).toEqual(['left', 'off', 'right']); expect(worst(r, 'fast')).toBeNull(); expect(worst(r, 'hit')).toBeNull();
  }, 30_000);

  it('waits behind it all the way through a bend, where the line is unbroken', () => {
    const r = new Road(LONG, FLAT), l = LONG.lanes[0]!; r.add('stringybark', l, 2140, 1, 50); const car = r.add('currawong', l, 2095, 2); for (let i = 0; i < 50; i++) { r.run(0.5); if (l.road.solid(l.along(car.head.s))) expect(car.head.passing).toBe(false); }
    expect(l.road.solid(l.along(car.head.s)), 'still in the bend').toBe(true); expect(r.passes).toBe(0);
  }, 30_000);
});

describe('a driver', () => {
  const at = (s: number, speed: number, l = LONG.lanes[0]!): Body => ({ ...parked(l, s), speed }), style = manner(0.5, 0.5, 0.5), sit = (speed: number, s = 400) => { const m = new Motorist(LONG, LONG.lanes[0]!, s, style, dice(1)); return { m, me: at(s, speed) }; };
  it('keeps about two seconds behind the car in front', () => {
    const { m, me } = sit(20), close = m.think(0.1, me, [at(425, 20)]).push, far = sit(20); expect(close).toBeLessThan(-0.3); expect(far.m.think(0.1, far.me, [at(500, 20)]).push).toBeGreaterThan(0);
  });
  it('brakes hard for something stopped, but no harder than a car can', () => { const { m, me } = sit(27), o = m.think(0.1, me, [at(435, 0)]); expect(o.push).toBeLessThan(-6); expect(o.push).toBeGreaterThanOrEqual(-tune.following.hardest_brake); });
  it('takes no notice of a car in the other lane', () => { const { m, me } = sit(20), p = LONG.lanes[1]!; expect(m.think(0.1, me, [{ ...parked(p, LONG.lanes[1]!.length - 430), speed: 20 }]).push).toBeGreaterThan(0); });
  it('holds a truck to 100 whatever the sign says', () => { expect(manner(1, 0, 0, 0, true).most * 3.6).toBeCloseTo(100, 5); });
  it('turns its lights on at dusk, and dips for anyone ahead', () => {
    const beam = (dark: number, others: Body[] = []) => { const { m, me } = sit(20); return m.think(0.1, me, others, dark).beam; };
    expect([beam(0), beam(0.4), beam(1), beam(1, [at(560, 20)]), beam(1, [at(300, 20)])]).toEqual(['off', 'low', 'high', 'low', 'high']);
  });
  it("believes a player's indicator", () => {
    const l = lane('north-south-143'), left = l.next.find((t): t is Turn => t.kind === 'turn' && t.side === 'left')!, main = left.junction.turns.find((q) => q.side === 'left' && !q.minor)!.from, p = main.at(main.length - 20), me = { ...parked(l, l.length - 1), speed: 2 };
    const goes = (indicator: Body['indicator']) => { const m = new Motorist(NET, l, l.length - 1, style, () => l.next.indexOf(left) / l.next.length + 0.01); expect(m.turn()!.turn).toBe(left); m.think(0.1, me, [{ ...parked(main, main.length - 20), x: p.x, z: p.z, speed: 12, indicator }]); return m.going; };
    expect(goes('left'), 'they are turning off before they reach me').toBe(true); expect(goes('off'), 'they are coming past').toBe(false);
  });

});
