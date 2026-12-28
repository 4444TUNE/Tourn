import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Scene } from '@babylonjs/core/scene';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import testMap from '../../../apps/game/src/data/test-ground.json';
import { CATALOGUE } from '../../../apps/game/src/vehicles/catalogue';
import { GroundLight, groundMap, glossShare, groundShare, onGround, type GroundMap, type Rgb } from '../../../apps/game/src/world/bounce';
import type { SkyEntry, TimeName } from '../../../apps/game/src/world/light';
import { TestGround, type TestGroundData } from '../../../apps/game/src/world/testground';
import { TestLand } from '../../../apps/game/src/world/testland';

const ASSETS = resolve(import.meta.dirname, '../../../assets');
const read = (path: string) => JSON.parse(readFileSync(resolve(ASSETS, path), 'utf8'));
const SKIES = read('textures/skies/skies.json').times as Record<TimeName, SkyEntry>;
const GREY: Rgb = [0.1, 0.1, 0.1], RED: Rgb = [0.4, 0.1, 0.05];
/** The colour and height the map holds for a place. */
const at = (m: GroundMap, x: number, z: number) => { const i = (Math.floor((z - m.north) / m.cell) * m.wide + Math.floor((x - m.west) / m.cell)) * 4; return [...m.data.slice(i, i + 4)]; };

describe('the map of what the land is made of', () => {
  const m = groundMap([40, 20], 2, (x) => (x < 0 ? GREY : RED), (x, z) => x + 100 * z);

  it('covers the whole land with west and north first', () => {
    expect([m.wide, m.deep, m.west, m.north]).toEqual([20, 10, -20, -10]);
    expect(at(m, -15, 0)[0]).toBeCloseTo(0.1, 5);
    expect(at(m, 15, 0)[0]).toBeCloseTo(0.4, 5);
  });

  it('keeps the height of each place', () => { expect(at(m, 5, 7)[3]).toBeCloseTo(5 + 700, 3); });

  it('softens the edge between two grounds, and stays true at the edge of the land', () => {
    expect(at(m, -1, 0)[0]).toBeCloseTo((2 * 0.1 + 0.4) / 3, 5);
    expect(at(m, 1, 0)[0]).toBeCloseTo((0.1 + 2 * 0.4) / 3, 5);
    expect(at(m, -19.9, -9.9)[0]).toBeCloseTo(0.1, 5);
  });
});

describe('light on the ground', () => {
  it.each(['07:00', '12:00', 'sunset'] as const)('puts back what the %s picture had, where the ground really is red gravel', (time) => {
    const { sun, sky, was } = onGround(SKIES[time], 1.8), red = read('materials/red_gravel/material.json').average as Rgb;
    red.forEach((c, i) => expect((c * (sun[i]! + sky[i]!)) / was[i]!).toBeCloseTo(1, 1));
  });

  it('knows which way the shadow of a vehicle falls and how far', () => {
    const [x, z, long] = onGround(SKIES['07:00'], 1.8).shade; // sun in the east, a little south
    expect(x).toBeGreaterThan(0.99); expect(z).toBeGreaterThan(0); expect(long).toBeCloseTo(1.8 / Math.tan((15.4 * Math.PI) / 180), 1);
    expect(onGround(SKIES['12:00'], 1.8).shade[2]).toBeLessThan(0.5);
  });
});

describe('how much of a reflection is the red ground', () => {
  const { was, rim } = onGround(SKIES['12:00'], 1.8), mix = (k: number): Rgb => [0, 1, 2].map((i) => was[i]! * k + rim[i]! * (1 - k)) as Rgb;

  it('is nothing where only the sky is seen', () => { expect(groundShare(rim, was, rim, 1)).toBeCloseTo(0, 6); });
  it.each([0.2, 0.5, 0.8])('is read off the colour where the picture has %f of it', (k) => { expect(groundShare(mix(k), was, rim, 1)).toBeCloseTo(k, 6); });
  it('is never more than the angle allows', () => { expect(groundShare(was, was, rim, 1)).toBeCloseTo(1, 6); expect(groundShare(was, was, rim, 0.3)).toBe(0.3); });
  it('never takes out more light than is there', () => {
    const dim = mix(0.5).map((x, i) => (i === 1 ? was[1]! * 0.05 : x)) as Rgb; // hardly any green came
    expect(groundShare(dim, was, rim, 1)).toBeCloseTo(0.05, 6);
  });
  it('knows the colour of the sky along the horizon', () => { expect(rim).toEqual(SKIES['12:00'].horizon); });
});

describe('how much of the gloss is the red ground', () => {
  const dimmed = (v: Rgb, k: number): Rgb => [v[0] * k, v[1] * k, v[2] * k];

  it.each((['07:00', '12:00', 'cloud', 'sunset'] as const).flatMap((time) => [0, 0.25, 0.5, 1].map((k) => [time, k] as const)))('is read off the colour at %s where it is %f, however dim the gloss', (time, k) => {
    const { was, rim } = onGround(SKIES[time], 1.8), seen = [0, 1, 2].map((i) => was[i]! * k + rim[i]! * (1 - k)) as Rgb;
    for (const strength of [1, 0.04]) expect(glossShare(dimmed(seen, strength), was, rim, 1)).toBeCloseTo(k, 6);
  });
  it('is nothing for sky bluer than the horizon, and never more than the angle allows', () => {
    const { was, rim } = onGround(SKIES['12:00'], 1.8);
    expect(glossShare([rim[0] * 0.5, rim[1], rim[2] * 1.2], was, rim, 1)).toBe(0);
    expect(glossShare(was, was, rim, 0.3)).toBe(0.3); expect(glossShare([0, 0, 0], was, rim, 1)).toBe(0);
  });
});

describe('the ground light', () => {
  it('is put on a material once, however often it is asked for', () => {
    const scene = new Scene(new NullEngine()), light = new GroundLight(scene, groundMap([8, 8], 2, () => GREY, () => 0)), m = new PBRMaterial('paint', scene), names: string[] = [];
    light.on(m); const first = m.pluginManager!.getPlugin('Bounce'); light.on(m); light.on(null);
    expect(first).toBeTruthy(); expect(m.pluginManager!.getPlugin('Bounce')).toBe(first);
    first!.getSamplers(names); expect(names).toEqual(['groundMap']);
  });
});

describe('the test ground seen from above', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('is grey on the skid pan, pale on the sand and red on the dirt', async () => {
    vi.stubGlobal('fetch', async (url: string) => new Response(readFileSync(resolve(ASSETS, url.replace('content/', '')))));
    const ground = new TestGround(testMap as unknown as TestGroundData, CATALOGUE.surfaces), m = await new TestLand(ground, 'content', new Scene(new NullEngine())).colours();
    const [skid, sand, dirt] = [at(m, -96, -67), at(m, -96, 67), at(m, 240, 200)] as [number[], number[], number[]];
    expect(skid[0]! / skid[2]!).toBeLessThan(1.4); expect(skid[0]).toBeLessThan(0.15);
    expect(sand[0]).toBeGreaterThan(0.6);
    expect(dirt[0]! / dirt[2]!).toBeGreaterThan(5);
    expect(sand[3]).toBeCloseTo(ground.shape(-95, 67), 1);
  });
});
