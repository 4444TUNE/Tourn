import { describe, expect, it } from 'vitest';
import { Damage, dented, zoneOf, type Point } from '../../../../apps/game/src/vehicles/sim/damage';
import type { Build } from '../../../../apps/game/src/vehicles/types';
import { DT, cruise, dice, flat, make, run, smooth } from './kit';

const nose: Point = [0, 0.6, 2.2], back: Point = [0, 0, -1];
const hurt = (id = 'gibber', parts: string[] = []) => { const v = make(id, { parts }); return { v, d: new Damage(v, dice(1)) }; };

describe('a knock', () => {
  it('lands on the face it was pushed from', () => {
    expect([[0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0]].map((n) => zoneOf(n as Point))).toEqual(['front', 'rear', 'left', 'right', 'roof', 'under']);
  });

  it('too soft to matter does nothing', () => { const { d } = hurt(); expect(d.hit(nose, back, 2)).toBeNull(); expect(d.percent).toBe(100); expect(d.faults()).toEqual([]); });

  it('to the front holes the radiator, and then it runs hot', () => {
    const { v, d } = hurt(); d.hit(nose, back, 9);
    expect(d.wear.radiator).toBeGreaterThan(0.5); expect(v.condition.cooling).toBeLessThan(0.6); expect(d.news.join()).toMatch(/Radiator/);
    const g = smooth(), whole = make('gibber'); for (const q of [v, whole]) run(q, g, 60, (x) => { x.controls.throttle = 1; });
    expect(v.temp).toBeGreaterThan(whole.temp + 3);
  });

  it('on one corner breaks that light and bends the steering that way', () => {
    const { v, d } = hurt(); d.hit([0.7, 0.6, 2.2], back, 9);
    expect(d.wear.lights.frontLeft).toBeGreaterThan(0.7); expect(d.wear.lights.frontRight).toBeLessThan(0.2); expect(v.condition.pull, 'pulls left').toBeGreaterThan(0.005);
    const g = smooth(); run(v, g, 4, cruise(50)); expect(v.pos.x, 'and it really does').toBeGreaterThan(0.5);
  });

  it('is softened by a bull bar', () => {
    const bare = hurt(), bar = hurt('gibber', ['bullbar']); for (const q of [bare, bar]) q.d.hit(nose, back, 9);
    expect(bar.d.wear.radiator).toBeLessThan(bare.d.wear.radiator * 0.7);
  });

  it('leaves a dent in the metal, deepest where it hit', () => {
    const { d } = hurt(); d.hit(nose, back, 9); const out: Point = [0, 0, 0];
    expect(dented(...nose, d.wear.dents, out)).toBe(true); expect(nose[2] - out[2]).toBeGreaterThan(0.08);
    expect(dented(0, 0.6, -2, d.wear.dents, out)).toBe(false);
  });
});

describe('strain', () => {
  /** Chained to a tree by its tow bar in low range, one back wheel over a hole, stabbing the throttle: seconds until an axle lets go. */
  const abuse = (more: Partial<Build>, deep = 0.4) => {
    const rock = flat('rock'), hole = { ...rock, height: (x: number, z: number) => (x > 0 && z < 0 ? -deep : 0) }, v = make('banjo', more, rock), d = new Damage(v, dice(1)); run(v, hole, 1);
    const from = v.pos.z; v.transfer(true, true); v.drive.lockRear = true;
    for (let t = 0; t < 20; t += DT) {
      const out = v.pos.z - from; v.controls.throttle = t % 1.5 < 0.8 ? 1 : 0;
      if (out > 0) v.push(0, 0, -Math.max(0, 20000 * out + 6000 * v.vel.z), { ...v.pos, y: v.pos.y - 0.25 });      // a chain only pulls, and does not bounce
      v.step(DT, hole); d.tick(DT); if (v.condition.shaft.includes(false)) return { t, d };
    }
    return { t: Infinity, d };
  };
  it('snaps an axle with twice the torque, a locker and big tyres, and never as it left the factory', () => {
    const wild = abuse({ engine: 'ironbark59', parts: ['locker-rear', 'lift50', 'tyres-mt35'] });
    expect(wild.t).toBeLessThan(20); expect(wild.d.news.join()).toMatch(/Snapped axle/);
    for (const deep of [0.3, 0.5]) expect(abuse({ engine: 'ironbark59', parts: ['locker-rear', 'lift50', 'tyres-mt35'] }, deep).t, `over a ${deep} m hole`).toBeLessThan(20);
    expect(abuse({}).t).toBe(Infinity);
    expect(Math.max(...abuse({ engine: 'ironbark59', parts: ['locker-rear', 'lift50', 'tyres-mt35', 'shafts-hd'] }).d.wear.shaft), 'stronger axles last longer').toBeLessThan(0.8);
  });

  it('never breaks a standard vehicle driven gently', () => {
    const g = flat('gravel'), v = make('gibber', {}, g), d = new Damage(v, dice(1)); for (let t = 0; t < 40; t += DT) { cruise(60)(v); v.step(DT, g); d.tick(DT); }
    expect(d.percent).toBe(100);
  });

  it('a broken shaft on an open axle leaves a two-wheel drive going nowhere', () => {
    const v = make('troopy'), g = smooth(); v.condition.shaft[2] = false; run(v, g, 4, (q) => { q.controls.throttle = 1; });
    expect(v.speed).toBeLessThan(0.3); v.transfer(true, false); run(v, g, 4, (q) => { q.controls.throttle = 1; }); expect(v.speed, 'until the front is engaged').toBeGreaterThan(3);
  });

  it('cooks an engine that is run dry of coolant', () => {
    const { v, d } = hurt(); d.wear.radiator = 1; d.apply(); v.temp = 136; const g = smooth();
    for (let t = 0; t < 40 && v.running; t += DT) { v.controls.throttle = 1; v.controls.brake = 0.4; v.temp = Math.max(v.temp, 136 + t * 0.2); v.step(DT, g); d.tick(DT); }
    expect(v.running).toBe(false); expect(d.wear.engine).toBe(1);
  });
});

describe('the workshop', () => {
  it('fixes only what is broken, and then it is as new', () => {
    const { v, d } = hurt(); d.hit([0.7, 0.6, 2.2], back, 11); d.strike(0, 9);
    const jobs = d.repairs(); expect(jobs.map((j) => j.id)).toEqual(expect.arrayContaining(['body', 'radiator', 'steering', 'lights', 'wheels'])); expect(jobs.every((j) => j.price > 0)).toBe(true);
    for (const j of jobs) d.repair(j.id);
    expect(d.percent).toBe(100); expect(d.repairs()).toEqual([]); expect(v.condition.cooling).toBe(1); expect(v.condition.pull).toBe(0); expect(v.wheels[0]!.flat).toBe(false);
  });

  it('remembers through a save', () => {
    const { d } = hurt(); d.hit(nose, back, 9); const again = new Damage(make('gibber'), dice(1), JSON.parse(JSON.stringify(d.wear)) as typeof d.wear); expect(again.percent).toBe(d.percent); expect(again.wear.dents.length).toBe(1);
  });
});

it('a flat tyre is slower round a bend and drags', () => {
  const g = smooth(), go = (flatTyre: boolean) => { const v = make('wattle'); if (flatTyre) v.wheels[0]!.flat = true; run(v, g, 8, (q) => { q.controls.throttle = 0.4; }); return v.speed; };
  expect(go(true)).toBeLessThan(go(false) * 0.97);
});
