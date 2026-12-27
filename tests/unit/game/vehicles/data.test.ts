import { describe, expect, it } from 'vitest';
import { specOf } from '../../../../apps/game/src/vehicles/spec';
import { CATEGORIES } from '../../../../apps/game/src/vehicles/types';
import { C, IDS, total } from './kit';

describe('the vehicle catalogue', () => {
  it('covers every category', () => {
    for (const k of CATEGORIES) expect(IDS.some((id) => C.vehicles[id]!.category === k), k).toBe(true);
  });

  it('names only things that exist', () => {
    for (const id of IDS) {
      const v = C.vehicles[id]!;
      expect(C.engines[v.engine], `${id} engine`).toBeDefined();
      expect(C.gearboxes[v.gearbox], `${id} gearbox`).toBeDefined();
      for (const a of v.axles) expect(C.tyres[a.tyre], `${id} tyre`).toBeDefined();
      for (const p of v.parts) expect(C.parts[p], `${id} part`).toBeDefined();
      expect(C.engines[v.engine]!.bell, `${id}: its own engine bolts to its own gearbox`).toBe(C.gearboxes[v.gearbox]!.bell);
      expect(C.engines[v.engine]!.mounts, `${id}: its own engine sits on its own mounts`).toBe(v.bay.mounts);
    }
    for (const a of C.adapters) for (const bell of [a.from, a.to]) expect(Object.values(C.engines).some((e) => e.bell === bell) || Object.values(C.gearboxes).some((g) => g.bell === bell), bell).toBe(true);
    for (const p of Object.values(C.parts)) if (p.effect.tyre) expect(C.tyres[p.effect.tyre], p.name).toBeDefined();
  });

  it('puts the driver on the right in everything with a steering wheel', () => {
    for (const id of IDS) if (C.vehicles[id]!.axles.some((a) => a.track > 0)) expect(C.vehicles[id]!.seats[0]![0], id).toBeLessThan(-0.2); // x is to the left
  });

  it('uses no real maker, model or engine name', () => {
    const real = /toyota|nissan|ford\b|holden|mazda|mitsubishi|isuzu|subaru|honda|yamaha|kawasaki|suzuki|ktm|kenworth|mack\b|hino|cummins|barra|land ?cruiser|hilux|patrol|ranger|triton|d-max|commodore|falcon|brumby|ls[1-9]\b|td42|1hd|1vd|6bt/i;
    const names = [C.vehicles, C.engines, C.gearboxes, C.parts, C.tyres].flatMap((t) => Object.entries(t).flatMap(([id, x]) => [id, x.name, 'blurb' in x ? x.blurb : '']));
    expect(names.filter((n) => real.test(n))).toEqual([]);
  });
});

describe('a build worked out', () => {
  it('stands with its whole weight on its wheels, split where the mass is', () => {
    for (const id of IDS) {
      const s = specOf({ vehicle: id, parts: [] }, C);
      expect(total(s.axleLoads), id).toBeCloseTo(s.mass * 9.81, 3);
      expect(s.axleLoads.every((n) => n > 0), id).toBe(true);
    }
  });

  it('gets heavier in the right place when a part goes on', () => {
    const bare = specOf({ vehicle: 'gibber', parts: [] }, C), bar = specOf({ vehicle: 'gibber', parts: ['bullbar'] }, C);
    expect(bar.mass - bare.mass).toBeCloseTo(C.parts['bullbar']!.effect.mass!, 6);
    expect(bar.axleLoads[0]! - bare.axleLoads[0]!, 'more than its own weight lands on the front, past the front axle as it is').toBeGreaterThan(C.parts['bullbar']!.effect.mass! * 9.81);
    expect(bar.axleLoads[1]!, 'and it lifts the back').toBeLessThan(bare.axleLoads[1]!);
  });

  it('will not build something the catalogue does not have', () => {
    expect(() => specOf({ vehicle: 'unicorn', parts: [] }, C)).toThrow(/unicorn/);
    expect(() => specOf({ vehicle: 'gibber', parts: ['flux'] }, C)).toThrow(/flux/);
  });
});
