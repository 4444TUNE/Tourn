import { describe, expect, it } from 'vitest';
import { shipped } from '../../../apps/game/content-plugin';
import map from '../../../apps/game/src/data/proving-ground.json';
import player from '../../../apps/game/src/data/player.json';
import { facing } from '../../../apps/game/src/player/facing';
import { heightAt, noise } from '../../../apps/game/src/world/ground';
import { exposureFor, hazeDensity, sunTravel, type SkyEntry } from '../../../apps/game/src/world/light';

const sky = (change: Partial<SkyEntry> = {}): SkyEntry => ({ file: 'x.hdr', sun_high_deg: 30, sun_bearing_deg: 90, sun_color: [1, 1, 1], sun_irradiance: 100, sky_on_ground: [10, 10, 10], horizon: [1, 1, 1], ground: [1, 1, 1], ...change });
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
    const card = (s: SkyEntry) => exposureFor('12:00', s) * (s.sun_irradiance * Math.sin((s.sun_high_deg * Math.PI) / 180) + s.sky_on_ground[1]);
    expect(card(sky())).toBeCloseTo(card(sky({ sun_irradiance: 7, sky_on_ground: [2, 2, 2] })), 6);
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
