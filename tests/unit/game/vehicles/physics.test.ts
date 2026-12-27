import { describe, expect, it } from 'vitest';
import { bend, steerTo } from '../../../../apps/game/src/vehicles/sim/driver';
import { level } from '../../../../apps/game/src/vehicles/sim/ground';
import { shape } from '../../../../apps/game/src/vehicles/sim/tyre';
import { rolling } from '../../../../apps/game/src/vehicles/sim/bench';
import { asTested } from '../../../../apps/game/src/vehicles/sim/proving';
import { specOf } from '../../../../apps/game/src/vehicles/spec';
import type { SurfaceData } from '../../../../apps/game/src/vehicles/types';
import { C, DT, IDS, cruise, flat, make, run, smooth, total } from './kit';

const loads = (v: { wheels: { load: number }[] }) => v.wheels.map((w) => w.load);
const straight = (v: Parameters<typeof steerTo>[0]) => { v.controls.steer = steerTo(v, 0, v.pos.z + 12 + v.speed); };

describe('suspension', () => {
  it('settles every vehicle at its own ride height, carrying its own weight', () => {
    for (const id of IDS) {
      const v = make(id, asTested(id, C));
      expect(total(loads(v)) / (v.spec.mass * 9.81), id).toBeCloseTo(1, 1);
      expect(Math.abs(v.pos.y - v.spec.cgY), `${id} rides at its drawn height`).toBeLessThan(0.02);
      expect(Math.hypot(v.vel.x, v.vel.y, v.vel.z), `${id} is still`).toBeLessThan(0.03);
    }
  });

  it('takes a bump with the wheel that hits it and leaves its partner nearly still', () => {
    const base = smooth(), v = rolling(specOf({ vehicle: 'wattle', parts: [] }, C), base, 30), was = v.wheels.map((w) => w.travel), z = v.pos.z + 6, most = [0, 0, 0, 0];
    const hump = { ...base, height: (x: number, at: number) => (x > 0 ? 0.07 * Math.exp(-(((at - z) / 0.35) ** 2)) : 0) };   // under the left side only
    run(v, hump, 0.7, (q) => { cruise(30)(q); q.wheels.forEach((w, i) => { most[i] = Math.max(most[i]!, w.travel - was[i]!); }); });
    expect(most[0]!, 'left front').toBeGreaterThan(0.02); expect(most[1]!, 'right front').toBeLessThan(most[0]! * 0.4);
  });

  it('sags under a heavier engine at the front', () => {
    const stock = make('gibber'), diesel = make('gibber', { engine: 'ironbark59' });
    expect(diesel.wheels[0]!.travel - stock.wheels[0]!.travel).toBeGreaterThan(0.01);
    expect(Math.abs(diesel.wheels[2]!.travel - stock.wheels[2]!.travel)).toBeLessThan(0.008);
  });
});

describe('weight transfer', () => {
  it('goes to the front under brakes and to the back under power', () => {
    const g = smooth(), v = rolling(specOf({ vehicle: 'currawong', parts: [] }, C), g, 80), at = () => (v.wheels[0]!.load + v.wheels[1]!.load) / total(loads(v));
    run(v, g, 1.5, cruise(80)); const level = at();
    run(v, g, 0.6, (q) => { q.controls.throttle = 0; q.controls.brake = 1; }); const braking = at();
    expect(braking).toBeGreaterThan(level + 0.1);
    const u = make('currawong'), still = (u.wheels[0]!.load + u.wheels[1]!.load) / total(loads(u));
    run(u, g, 0.7, (q) => { q.controls.throttle = 1; });
    expect((u.wheels[0]!.load + u.wheels[1]!.load) / total(loads(u))).toBeLessThan(still - 0.05);
  });

  it('goes to the outside wheels in a bend, more so in something tall', () => {
    const shift = (id: string) => { const g = smooth(), v = rolling(specOf({ vehicle: id, parts: [] }, C), g, 60); run(v, g, 3, (q) => { cruise(60)(q); q.controls.steer = bend(q, 1 / 60); }); const l = loads(v); return (l[1]! + l[3]! - l[0]! - l[2]!) / total(l); };
    expect(shift('kingfisher'), 'turning left loads the right').toBeGreaterThan(0.05);
    expect(shift('troopy')).toBeGreaterThan(shift('kingfisher') * 1.4);
  });
});

describe('tyres', () => {
  it('grip most just before they slide, then let go to the sliding figure', () => {
    const slide = C.surfaces['asphalt']!.slide, at = (s: number) => shape(s, slide);
    expect(at(0)).toBe(0); expect(at(1)).toBeCloseTo(1, 2);
    expect(at(0.5)).toBeGreaterThan(0.5); expect(at(0.5)).toBeLessThan(1);
    expect(at(6)).toBeLessThan(0.86); expect(at(6)).toBeGreaterThan(slide * 0.95);
  });

  it('share one lot of grip between stopping and turning', () => {
    const g = smooth(), side = (brake: number) => { const v = rolling(specOf({ vehicle: 'wattle', parts: [] }, C), g, 70); run(v, g, 1.2, (q) => { q.controls.steer = -0.35; q.controls.brake = brake; }); return v.wheels[1]!.side / v.wheels[1]!.load; };
    expect(side(1)).toBeLessThan(side(0) * 0.9);
  });

  it('hold less in the wet, and less again on gravel', () => {
    const far = (ground: ReturnType<typeof flat>) => { const v = rolling(specOf({ vehicle: 'wattle', parts: [] }, C), ground, 60), z = v.pos.z; run(v, ground, 6, (q) => { q.controls.brake = 1; straight(q); }); return v.pos.z - z; };
    const dry = far(flat('asphalt')), wet = far(flat('asphalt', 1)), gravel = far(flat('gravel'));
    expect(wet).toBeGreaterThan(dry * 1.15); expect(gravel).toBeGreaterThan(wet);
  });
});

/** Ice under the left wheels, road under the right. */
const split = (left: number) => { const road = smooth().surface(0, 0), ice: SurfaceData = { ...road, mu: left }; return { height: () => 0, surface: (x: number) => (x > 0 ? ice : road) }; };
const parted = (id: string, set: (v: ReturnType<typeof make>) => void) => { const g = split(0.06), v = make(id, {}, g); set(v); run(v, g, 3, (q) => { q.controls.throttle = 0.6; q.controls.steer = 0; }); return v; };

describe('differentials and four-wheel drive', () => {
  it('an open diff spins the wheel with no grip; a locker drives both', () => {
    const open = parted('troopy', () => undefined);
    const spec = specOf({ vehicle: 'troopy', parts: ['locker-rear'] }, C), g = split(0.06), locked = make('troopy', { parts: ['locker-rear'] }, g);
    expect(spec.axles[1]!.diff.kind).toBe('locker');
    locked.drive.lockRear = true; run(locked, g, 3, (q) => { q.controls.throttle = 0.6; });
    expect(open.wheels[2]!.spin - open.wheels[3]!.spin, 'the left one spins').toBeGreaterThan(5);
    expect(Math.abs(locked.wheels[2]!.spin - locked.wheels[3]!.spin)).toBeLessThan(0.5);
    expect(locked.pos.z).toBeGreaterThan(open.pos.z * 1.5);
  });

  it('a limited-slip diff sits between the two', () => {
    const lsd = parted('gibber', () => undefined), open = parted('troopy', () => undefined);
    expect(lsd.pos.z).toBeGreaterThan(open.pos.z);
  });

  it('4WD pulls away on a loose climb that stops 2WD', () => {
    const climb = level(C.surfaces['gravel']!, 0, 0.32), go = (four: boolean) => { const v = make('banjo', {}, climb); v.transfer(four, four); const z = v.pos.z; run(v, climb, 6, (q) => { q.controls.throttle = 0.8; straight(q); }); return v.pos.z - z; };
    expect(go(true)).toBeGreaterThan(8); expect(go(false)).toBeLessThan(go(true) * 0.5);
  });

  it('drives the wheels its layout says, and no others', () => {
    const turning = (id: string) => { const v = make(id), pulled = new Set<number>(); run(v, smooth(), 2, (q) => { q.controls.throttle = 1; q.wheels.forEach((w) => { if (w.torque > 10) pulled.add(w.spec.axle); }); }); return v.spec.axles.map((_, i) => pulled.has(i)); };
    expect(turning('wattle')).toEqual([true, false]); expect(turning('currawong')).toEqual([false, true]);
    expect(turning('wedgetail')).toEqual([true, true]); expect(turning('stringybark')).toEqual([false, true, true]);
  });

  it('says why low range will not go in', () => {
    const v = rolling(specOf({ vehicle: 'gibber', parts: [] }, C), smooth(), 50);
    v.step(DT, smooth());
    expect(v.transfer(true, true)).toMatch(/crawl/); expect(v.drive.low).toBe(false);
    expect(make('wattle').transfer(true, false)).toMatch(/two-wheel/);
  });
});

describe('sand', () => {
  it('is easier with the tyres let down', () => {
    const g = flat('sand'), go = (psi: number) => { const v = make('gibber', { psi }, g); v.transfer(true, false); run(v, g, 8, (q) => { q.controls.throttle = 1; straight(q); }); return { v: v.speed, sink: v.wheels[0]!.sink }; };
    const hard = go(36), soft = go(18);
    expect(soft.v).toBeGreaterThan(hard.v * 1.1); expect(soft.sink).toBeLessThan(hard.sink);
  });

  it('lets a two-wheel-drive car dig itself in', () => {
    const g = flat('sand'), v = make('currawong', {}, g); run(v, g, 5, (q) => { q.controls.throttle = 1; });
    expect(v.speed).toBeLessThan(1); expect(v.wheels[2]!.sink).toBeGreaterThan(0.12);
  });
});

describe('brakes and controls', () => {
  it('lock without ABS and do not with it', () => {
    const g = smooth(), locks = (id: string) => { const v = rolling(specOf({ vehicle: id, parts: ['brakes-big'] }, C), g, 80); let n = 0; run(v, g, 1.5, (q) => { q.controls.brake = 1; if (q.wheels.some((w) => w.down && w.spin * w.spec.radius < q.speed * 0.2)) n++; }); return n; };
    expect(locks('gibber')).toBeGreaterThan(10); expect(locks('wattle')).toBe(0);
  });

  it('does not push itself along at idle against the brakes', () => {
    const g = flat('gravel');
    for (const id of ['magpie900', 'gibber', 'stringybark']) { const v = rolling(specOf(asTested(id, C), C), g, 60); run(v, g, 5, (q) => { q.controls.brake = 1; straight(q); }); expect(Math.abs(v.speed), id).toBeLessThan(0.3); }
  });

  it('turns left when steered left, and right when steered right', () => {
    for (const id of ['wattle', 'troopy', 'brolga', 'magpie900']) for (const way of [-1, 1]) {
      const g = smooth(), v = rolling(specOf({ vehicle: id, parts: [] }, C), g, 40); run(v, g, 2, (q) => { cruise(40)(q); q.controls.steer = way * 0.3; });
      expect(Math.sign(v.pos.x), `${id} steered ${way}`).toBe(-way);   // it faces +z, so its left is +x
    }
  });

  it('turns a motorcycle with the bars at walking pace', () => {
    for (const way of [-1, 1]) { const g = smooth(), v = rolling(specOf({ vehicle: 'magpietrail', parts: [] }, C), g, 6); run(v, g, 2, (q) => { cruise(6)(q); q.controls.steer = way * 0.5; }); expect(Math.sign(v.pos.x), `steered ${way}`).toBe(-way); }
  });

  it('backs up in reverse', () => {
    const g = smooth(), v = make('gibber'); v.select(-1); run(v, g, 3, (q) => { q.controls.throttle = 0.4; });
    expect(v.pos.z).toBeLessThan(-1.5);
  });

  it('holds still on a hill with no pedals, and rolls with hill hold off', () => {
    const hill = level({ ...C.surfaces['asphalt']!, rough: { height: 0, every: 1 } }, 0, 0.15), roll = (on: boolean) => { const v = make('kestrel', {}, hill); v.drive.gear = 0; v.drive.auto = false; v.hillHold = on; const z = v.pos.z; run(v, hill, 3); return z - v.pos.z; };
    expect(Math.abs(roll(true))).toBeLessThan(0.05); expect(roll(false)).toBeGreaterThan(1);
  });

  it('stalls in water deeper than its air intake, and a snorkel lifts that', () => {
    const pool = { ...smooth(), water: () => 1.05 }, runs = (parts: string[]) => { const v = make('gibber', { parts }, smooth()); run(v, pool, 1); return v.running; };
    expect(runs([])).toBe(false); expect(runs(['snorkel'])).toBe(true);
  });
});

describe('motorcycles', () => {
  it('lean into a turn, further the faster they go', () => {
    const lean = (kmh: number) => { const g = smooth(), v = rolling(specOf({ vehicle: 'magpie900', parts: [] }, C), g, kmh); run(v, g, 3, (q) => { cruise(kmh)(q); q.controls.steer = bend(q, 1 / 60); }); return v.lean; };
    const slow = lean(40), fast = lean(75);
    expect(slow, 'left turn, left lean').toBeGreaterThan(0.1); expect(fast).toBeGreaterThan(slow * 1.8);
  });

  it('stay up flat out from rest, and lift the front when the rider sits back', () => {
    for (const id of ['magpie900', 'magpiemx', 'magpietrail']) { const g = flat('asphalt'), v = make(id); run(v, g, 6, (q) => { q.controls.throttle = 1; straight(q); }); expect(v.down, id).toBe(false); expect(v.speed, id).toBeGreaterThan(15); }
    const g = smooth(), v = make('magpiemx'); let up = 0; run(v, g, 3, (q) => { q.controls.throttle = 1; q.controls.lean = -1; up = Math.max(up, q.fwd.y); });
    expect(up).toBeGreaterThan(0.35); expect(v.down).toBe(false);
  });
});

it('gives the same answer every time', () => {
  const go = () => { const g = flat('gravel'), v = make('kestrel', {}, g); run(v, g, 4, (q, t) => { q.controls.throttle = 1; q.controls.steer = Math.sin(t); }); return [v.pos.x, v.pos.y, v.pos.z, v.crank]; };
  expect(go()).toEqual(go());
});
