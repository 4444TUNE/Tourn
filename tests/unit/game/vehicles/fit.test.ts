import { describe, expect, it } from 'vitest';
import { complete, fit, fits, swapPlan, unfit, work } from '../../../../apps/game/src/vehicles/fit';
import { sprint } from '../../../../apps/game/src/vehicles/sim/bench';
import { specOf } from '../../../../apps/game/src/vehicles/spec';
import type { Build, PartSlot } from '../../../../apps/game/src/vehicles/types';
import { C, IDS, flat, make } from './kit';

const stock = (vehicle: string, parts: string[] = []): Build => ({ vehicle, parts });
const ids = (p: ReturnType<typeof swapPlan>) => p.steps.map((s) => s.id);

describe('parts', () => {
  it('cover every kind of change the game promises', () => {
    const slots: PartSlot[] = ['turbo', 'supercharger', 'exhaust', 'suspension', 'tyres', 'body', 'front-bar', 'snorkel', 'roof', 'tray', 'tune'];
    for (const s of slots) expect(Object.values(C.parts).some((p) => p.slot === s), s).toBe(true);
    expect(Object.values(C.parts).some((p) => (p.effect.lift ?? 0) > 0)).toBe(true); expect(Object.values(C.parts).some((p) => (p.effect.lift ?? 0) < 0)).toBe(true);
  });

  it('each change the vehicle in a way you could measure', () => {
    for (const [id, p] of Object.entries(C.parts)) {
      const on = IDS.filter((v) => !p.effect.tyre || C.vehicles[v]!.axles.every((a) => a.tyre !== p.effect.tyre)).map((v) => ({ v, b: ['', 'turbo-low', 'lift50', 'lift100', 'roofrack', 'bullbar'].map((extra) => stock(v, extra && extra !== id ? [extra] : [])).filter((b) => b.parts.every((q) => fits(q, stock(v), C).ok)).find((b) => fits(id, b, C).ok) })).find((x) => x.b);
      if (id === 'tray-steel') continue;   // the plain tray every ute comes with
      expect(on, `${id} fits something`).toBeDefined();
      const { build: _a, id: _b, data: _c, ...before } = specOf(on!.b!, C), { build: _d, id: _e, data: _f, ...after } = specOf(fit(id, on!.b!, C), C);
      expect(JSON.stringify(after), p.name).not.toBe(JSON.stringify(before));
    }
  });

  it('only go where they belong, and say why not', () => {
    expect(fits('bullbar', stock('wedgetail'), C)).toEqual({ ok: false, why: expect.stringContaining('four-wheel drive') });
    expect(fits('lift100', stock('kestrel'), C).why).toMatch(/live front axle/);
    expect(fits('turbo-big', stock('gibber'), C).why).toMatch(/boosted/);
    expect(fits('tyres-mt35', stock('gibber'), C).why).toMatch(/50 mm of lift/);
    expect(fits('clutch-hd', stock('butcherbird'), C).why).toMatch(/automatic/);
    expect(fits('spotties', stock('gibber'), C).why, 'lights need a bar to stand on').toMatch(/bull bar/);
    expect(fits('spotties', stock('gibber', ['bullbar-ally']), C).ok, 'and either bar will do').toBe(true);
  });

  it('swap with whatever was in the same place, and take with them what relied on them', () => {
    let b = fit('tyres-mt35', fit('lift50', stock('gibber'), C), C); expect(b.parts).toEqual(['lift50', 'tyres-mt35']);
    b = fit('lift100', b, C); expect(b.parts).toContain('tyres-mt35'); expect(b.parts).not.toContain('lift50');
    expect(unfit('lift100', b, C).parts, 'no lift, no 35s').toEqual([]);
    expect(() => fit('blower', fit('turbo-low', stock('gibber'), C), C)).toThrow(/boosted/);
  });

  it('do what they say on the road', () => {
    const go = (b: Build) => sprint(specOf(b, C), flat('asphalt'), [100], 40).to[100]!;
    const plain = go(stock('gibber'));
    expect(go(fit('turbo-low', stock('gibber'), C)), 'turbo').toBeLessThan(plain * 0.85);
    expect(go(fit('tyres-mt35', fit('lift50', stock('gibber'), C), C)), 'big heavy tyres').toBeGreaterThan(plain * 1.01);
    const tall = make('gibber', { parts: ['lift100'] }), normal = make('gibber'), low = make('wattle', { parts: ['lower35'] }), sedan = make('wattle');
    expect(tall.pos.y - normal.pos.y).toBeGreaterThan(0.075); expect(sedan.pos.y - low.pos.y).toBeGreaterThan(0.025);
  });
});

describe('an engine swap', () => {
  it('needs mounts, an adapter, shafts, cooling, fuel, wiring and an exhaust when none of them match', () => {
    const p = swapPlan('ironbark59', stock('gibber'), C);
    expect(p.possible).toBe(true);
    expect(ids(p)).toEqual(expect.arrayContaining(['remove', 'mounts', 'adapter', 'driveshafts', 'install', 'cooling', 'fuel', 'wiring', 'exhaust', 'certify', 'start']));
    expect(ids(p).indexOf('mounts'), 'mounts before the engine goes in').toBeLessThan(ids(p).indexOf('install')); expect(ids(p).at(-1)).toBe('start');
    expect(p.mass).toBeGreaterThan(150); expect(p.frontLoad).toBeGreaterThan(1200); expect(p.warnings.join(' ')).toMatch(/front wheels/); expect(p.warnings.join(' ')).toMatch(/gearbox/);
  });

  it('is refused when it will not physically go in', () => {
    const p = swapPlan('stringybark15', stock('gibber'), C); expect(p.possible).toBe(false); expect(p.blocked.join(' ')).toMatch(/too long/);
    expect(swapPlan('magpie450', stock('wattle'), C).possible).toBe(false); expect(swapPlan('redline60', stock('magpie900'), C).possible).toBe(false);
  });

  it('skips the work a matching engine does not need', () => {
    const same = Object.keys(C.engines).filter((e) => e !== C.vehicles['currawong']!.engine && C.engines[e]!.bell === C.engines[C.vehicles['currawong']!.engine]!.bell && C.engines[e]!.mounts === C.vehicles['currawong']!.bay.mounts);
    for (const e of same) { const p = swapPlan(e, stock('currawong'), C); expect(ids(p)).not.toContain('adapter'); expect(ids(p)).not.toContain('mounts'); }
    const cross = swapPlan('redline60', stock('gibber'), C); expect(ids(cross), 'petrol to petrol').toContain('fuel'); expect(cross.steps.find((s) => s.id === 'fuel')!.what).not.toMatch(/diesel/);
  });

  it('is done in order, and changes the vehicle only once it is all done', () => {
    const b = stock('gibber'), p = swapPlan('ironbark59', b, C), done: string[] = [];
    expect(work(p, done, 'install').why).toMatch(/^First: /);
    expect(() => complete(p, done, b, C)).toThrow(/Still to do/);
    for (const s of p.steps) { expect(work(p, done, s.id).ok, s.id).toBe(true); done.push(s.id); }
    const after = complete(p, done, b, C); expect(after.engine).toBe('ironbark59'); expect(after.parts.some((q) => C.parts[q]!.slot === 'radiator')).toBe(true);
    expect(specOf(after, C).axleLoads[0]!).toBeGreaterThan(specOf(b, C).axleLoads[0]!);
  });

  it('works out an engine added tomorrow without new code', () => {
    const more = { ...C, engines: { ...C.engines, emu30: { ...C.engines['ironbark59']!, name: 'Emu 3.0', mass: 240, dims: { length: 0.7, width: 0.6, height: 0.7 }, mounts: 'emu', bell: 'emu' } } };
    const p = swapPlan('emu30', stock('banjo'), more); expect(p.possible).toBe(true); expect(p.steps.find((s) => s.id === 'adapter')!.kind).toBe('machine');
  });
});
