import { describe, expect, it } from 'vitest';
import { asTested, offRoad } from '../../../../apps/game/src/vehicles/sim/proving';
import { C, IDS } from './kit';

/** What each kind of vehicle should and should not get through. Everything not named may go either way. */
const EXPECT: Record<string, { through: string[]; stopped: string[] }> = {
  '4wd': { through: ['moguls', 'ruts', 'slope', 'hill', 'steps', 'ford'], stopped: [] },
  ute: { through: ['moguls', 'ruts', 'slope', 'hill', 'steps', 'ford'], stopped: [] },
  tow: { through: ['slope', 'hill', 'steps', 'ford'], stopped: [] },
  suv: { through: ['ruts', 'slope', 'ford'], stopped: [] },
  sedan: { through: ['slope'], stopped: ['moguls', 'hill', 'steps'] },
  'aussie-performance': { through: ['slope'], stopped: ['moguls', 'ruts', 'hill', 'steps'] },
  sports: { through: ['slope'], stopped: ['moguls', 'ruts', 'hill', 'steps'] },
  supercar: { through: ['slope'], stopped: ['moguls', 'steps', 'ford'] },
  truck: { through: ['slope', 'ford'], stopped: ['hill'] },
  motorcycle: { through: ['slope', 'ford'], stopped: ['ruts', 'hill'] },
  'dirt-bike': { through: ['moguls', 'ruts', 'slope', 'hill', 'ford'], stopped: [] },
};

describe('on the off-road course', () => {
  for (const id of IDS.filter((_, i) => i % 3 === 0)) it(`${id} gets as far as its kind should`, () => {
    const r = offRoad(asTested(id, C), C), want = EXPECT[C.vehicles[id]!.category]!;
    for (const f of want.through) expect(r[f]!.through, `through the ${f}`).toBe(true);
    for (const f of want.stopped) expect(r[f]!.through, `stopped by the ${f}`).toBe(false);
    expect(Object.values(r).some((q) => q.twist > 0.08) || C.vehicles[id]!.axles[0]!.track === 0 || C.vehicles[id]!.category === 'supercar', 'the axles really do twist').toBe(true);
    if (id === 'wedgetail') expect(r['ford']!.drowned).toBe(true);
  }, 30_000);
});
