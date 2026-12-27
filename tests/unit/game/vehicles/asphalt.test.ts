import { describe, expect, it } from 'vitest';
import { asTested, onHard } from '../../../../apps/game/src/vehicles/sim/proving';
import { specOf } from '../../../../apps/game/src/vehicles/spec';
import { C, IDS } from './kit';

const within = (n: number | null, [low, high]: [number, number], what: string) => { expect(n, what).not.toBeNull(); expect(n!, what).toBeGreaterThanOrEqual(low); expect(n!, what).toBeLessThanOrEqual(high); };

describe('on dry asphalt', () => {
  const seen = new Map<string, number[]>();
  for (const id of IDS) it(`${id} performs like its class of vehicle`, () => {
    const r = onHard(asTested(id, C), C, 'asphalt'), k = C.vehicles[id]!.class, s = specOf(asTested(id, C), C);
    if (k.to100) within(r.to100, k.to100, '0-100 s'); if (k.to60) within(r.to60, k.to60, '0-60 s');
    if (k.stop100) within(r.stop100, k.stop100, '100-0 m'); if (k.stop60) within(r.stop60, k.stop60, '60-0 m');
    within(r.g, k.g, 'cornering g'); within(r.top, k.top, 'top km/h');
    if (!s.bike) expect(r.tipped, 'slides before it rolls').toBe(false);
    seen.set(id, [Math.log(s.mass), Math.log(r.to60!), Math.log(r.stop60), Math.log(r.g), Math.log(r.top), Math.log(1 + Math.abs(r.lean))]);
  });

  it('no two drive alike', () => {
    const all = [...seen]; expect(all.length).toBe(IDS.length);
    for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) {
      const apart = Math.hypot(...all[i]![1].map((v, n) => v - all[j]![1][n]!));
      expect(apart, `${all[i]![0]} and ${all[j]![0]}`).toBeGreaterThan(0.08);
    }
  });
});
