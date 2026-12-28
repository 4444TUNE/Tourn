import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { shipped } from '../../../apps/game/content-plugin';
import map from '../../../apps/game/src/data/proving-ground.json';
import player from '../../../apps/game/src/data/player.json';
import { facing } from '../../../apps/game/src/player/facing';
import { heightAt, noise } from '../../../apps/game/src/world/ground';
import { cards, exposureFor, hazeDensity, sunTravel, type SkyEntry, type TimeName } from '../../../apps/game/src/world/light';
import { ownGlint } from '../../../apps/game/src/world/glint';

const sky = (change: Partial<SkyEntry> = {}): SkyEntry => ({ file: 'x.hdr', sun_high_deg: 30, sun_bearing_deg: 90, sun_color: [1, 1, 1], sun_irradiance: 100, sky_on_ground: [10, 10, 10], horizon: [1, 1, 1], ground: [1, 1, 1], ...change });
const times = ([r, g, b]: readonly [number, number, number], n: number): [number, number, number] => [r * n, g * n, b * n];
const round = (v: readonly number[]) => v.map((x) => Math.round(x * 1000) / 1000 + 0);

describe('ground', () => {
  it('is the same land every time', () => {
    expect(heightAt(123.4, -56.7, map.ground)).toBe(heightAt(123.4, -56.7, map.ground));
    expect(noise(3.2, 4.8, 1)).not.toBe(noise(3.2, 4.8, 2));
  });

  it('is level across the road and never too steep to walk near it', () => {
    const steepest = Math.tan((player.steepest_deg * Math.PI) / 180);
    for (let z = -200; z < 200; z += 3.7) {
      for (const x of [-1.8, 0, 1.8]) expect(heightAt(x, z, map.ground)).toBe(0);
      for (let x = -60; x < 60; x += 1.3) expect(Math.abs(heightAt(x + 0.1, z, map.ground) - heightAt(x, z, map.ground)) / 0.1).toBeLessThan(steepest);
    }
  });

  it('rises away from the road', () => {
    const edge = map.ground.size / 2 - 1;
    for (let z = -300; z < 300; z += 41) expect(heightAt(edge, z, map.ground)).toBeGreaterThan(2);
  });
});

describe('light', () => {
  it('travels away from where the sun stands', () => {
    expect(round(sunTravel(sky({ sun_high_deg: 0, sun_bearing_deg: 90 })))).toEqual([-1, 0, 0]); // sun in the east, light goes west
    expect(round(sunTravel(sky({ sun_high_deg: 0, sun_bearing_deg: 0 })))).toEqual([0, 0, 1]); // sun in the north, light goes south
    expect(round(sunTravel(sky({ sun_high_deg: 90 })))[1]).toBe(-1);
  });

  it('shows a mid-grey card at the same brightness however strong the day is', () => {
    const day = sky(), strong = sky({ sun_irradiance: day.sun_irradiance * 7, sky_on_ground: times(day.sky_on_ground, 7), ground: times(day.ground, 7) });
    for (const way of ['flat', 'upright'] as const) expect(exposureFor('12:00', strong) * cards(strong)[way]).toBeCloseTo(exposureFor('12:00', day) * cards(day)[way], 6);
  });

  it('keeps a car readable at every hour of the real skies: its sunny side in the morning, its sides at noon, and the road under it', () => {
    const real = (JSON.parse(readFileSync(new URL('../../../assets/textures/skies/skies.json', import.meta.url), 'utf8')) as { times: Record<TimeName, SkyEntry> }).times;
    const seen = (t: TimeName) => { const c = cards(real[t]), e = exposureFor(t, real[t]) / Math.PI; return { road: c.flat * e, side: c.upright * e }; }; // 1 is mid-grey on screen
    expect(seen('07:00').side).toBeLessThan(2.7); // above about three, grey plastic turns cream
    expect(seen('07:00').road).toBeGreaterThan(0.7);
    expect(seen('12:00').side).toBeGreaterThan(0.55);
    expect(seen('12:00').road).toBeLessThan(2);
    expect(seen('night').road).toBeLessThan(0.3);
  });

  it('has a covered sky that is flat and shadowless: the light comes from all over it, and a silver car reads as silver', () => {
    const { cloud, '12:00': clear } = (JSON.parse(readFileSync(new URL('../../../assets/textures/skies/skies.json', import.meta.url), 'utf8')) as { times: Record<TimeName, SkyEntry> }).times;
    const fromSky = (s: SkyEntry) => s.sky_on_ground[1] / (s.sky_on_ground[1] + s.sun_irradiance * Math.sin((s.sun_high_deg * Math.PI) / 180));
    expect(cloud.veiled).toBe(true); expect(clear.veiled).toBeFalsy();
    expect(fromSky(cloud)).toBeGreaterThan(0.7); expect(fromSky(clear)).toBeLessThan(0.3);
    expect((cards(cloud).upright * exposureFor('cloud', cloud)) / Math.PI).toBeGreaterThan(0.85); // any dimmer and a silver car reads as grey
  });

  it("leaves a light's bright spot to that light's own spot colour, on lacquer too, so a sun behind cloud makes none", () => {
    const store = { lightFragment: ShaderStore.IncludesShadersStore.lightFragment! }; ownGlint(store); const once = store.lightFragment;
    const made = once.split('\n').filter((l) => /^info\.(specular=compute(Anisotropic)?Specular|clearCoat=compute)/.test(l));
    expect(made).toHaveLength(4); for (const l of made) expect(l).toMatch(/light\{X\}\.vLightSpecular\.rgb\);$|vec3\(0\.0\)\);\/\/none$/);
    expect(once).toMatch(/#ifdef SPECULARTERM\ninfo\.clearCoat=[^\n]+vLightSpecular\.rgb\);\n#else\ninfo\.clearCoat=[^\n]+vec3\(0\.0\)\);\/\/none\n#endif/);
    ownGlint(store); expect(store.lightFragment).toBe(once);
    expect(() => ownGlint({ lightFragment: 'something else' })).toThrow(/glint\.ts/);
  });

  it('leaves two percent of contrast at the visibility distance', () => {
    expect(Math.exp(-hazeDensity(60) * 60_000)).toBeCloseTo(0.02, 3);
  });
});

describe('heading', () => {
  it('turns clockwise from south', () => {
    expect([0, 90, 180, 270].map((h) => round(facing(h)))).toEqual([[0, 1], [-1, 0], [0, -1], [1, 0]]);
  });
});

describe('what ships', () => {
  it('is models, surfaces and skies, never projects, recipes or records', () => {
    const files = shipped();
    expect(files.filter((f) => /\.(blend|py|asset\.json)$/.test(f))).toEqual([]);
    for (const p of map.placements) expect(files.some((f) => f.endsWith(`/${p.id}.lod0.glb`))).toBe(true);
  });
});
