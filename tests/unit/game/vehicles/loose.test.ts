import { describe, expect, it } from 'vitest';
import { asTested, inSand, onHard } from '../../../../apps/game/src/vehicles/sim/proving';
import { C, IDS } from './kit';

const low: Record<string, number> = { '4wd': 18, ute: 18, suv: 20, tow: 30, 'dirt-bike': 10 };

describe('on gravel', () => {
  for (const id of IDS) it(`${id} is looser than on the road and still drivable`, () => {
    const build = asTested(id, C), g = onHard(build, C, 'gravel'), knobbly = C.vehicles[id]!.category === 'dirt-bike';
    expect(g.to60, 'gets to 60').not.toBeNull();
    expect(g.g, 'corners with less grip than on any road').toBeLessThan(0.66); expect(g.g).toBeGreaterThan(0.33);
    expect(g.stop60).toBeGreaterThan(16); expect(g.stop60).toBeLessThan(34);
    if (!knobbly) { const road = onHard(build, C, 'asphalt'); expect(g.stop60, 'takes longer to stop').toBeGreaterThan(road.stop60); expect(g.g).toBeLessThan(road.g); expect(g.to60!).toBeGreaterThan(road.to60!); }
    expect(g.tipped && !knobbly && C.vehicles[id]!.category !== 'motorcycle').toBe(false);
  }, 30_000);
});

describe('in deep sand', () => {
  for (const id of IDS) {
    const v = C.vehicles[id]!, goes = ['4wd', 'ute', 'tow', 'dirt-bike', 'suv'].includes(v.category);
    it(`${id} ${goes ? 'gets going, set up for it' : 'bogs'}`, () => {
      const r = inSand(asTested(id, C, low[v.category] ? { psi: low[v.category]! } : {}), C, (q) => { q.transfer(true, false); });
      if (goes) { expect(r.bogged).toBe(false); expect(r.at10, 'km/h after ten seconds').toBeGreaterThan(20); }
      else if (v.drive.layout === 'awd') expect(r.buried).toBeGreaterThan(0.03);   // all-wheel drive and huge tyres will drag it along, belly down
      else { expect(r.at10).toBeLessThan(6); expect(r.buried, 'm the driven wheels are down').toBeGreaterThan(0.1); }
    }, 30_000);
  }
});
