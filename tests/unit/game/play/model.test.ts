import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import '@babylonjs/core/Shaders/pbr.fragment';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Pane, paintjob, paneShare, repainted } from '../../../../apps/game/src/vehicles/play/coat';
import { Doors } from '../../../../apps/game/src/vehicles/play/doors';
import { LAMPS, type LampState } from '../../../../apps/game/src/vehicles/play/lamps';
import { GLOW, LENS, glowing, worn } from '../../../../apps/game/src/vehicles/play/lens';
import { again, cycle, glaze, levelAt, needle, paneIndex } from '../../../../apps/game/src/vehicles/play/model';
import tune from '../../../../apps/game/src/data/driving.json';

const DT = 1 / 60;
const WAYS = ['door_front_r', 'door_front_l', 'bonnet', 'tailgate', 'hatch'].map((id) => ({ id, name: id }));
const run = (d: Doors, seconds: number, kmh = 0) => { for (let t = 0; t < seconds; t += DT) d.update(DT, kmh); };

describe('a motorbike on its suspension', () => {
  const rake = 0.45, axis = new Vector3(0, Math.cos(rake), -Math.sin(rake)), arm = [-0.06, -0.55] as const;
  it('slides the front wheel up its fork by as much as the wheel has risen', () => {
    const { slide } = cycle(axis, 0.1, arm, 0); expect(slide.y).toBeCloseTo(0.1, 9); expect(slide.z).toBeCloseTo(-0.1 * Math.tan(rake), 9);
  });
  it('swings its arm until the back wheel has risen by as much as it should', () => {
    for (const up of [-0.08, 0, 0.12]) { const { swing } = cycle(axis, 0, arm, up), y = arm[0] * Math.cos(swing) - arm[1] * Math.sin(swing); expect(y - arm[0]).toBeCloseTo(up, 9); }
  });
});

describe('doors', () => {
  it('swings open and shut over the time it is told to', () => {
    const d = new Doors(WAYS); expect(d.toggle('bonnet')).toBe(true);
    run(d, tune.doors.swing_s / 2); expect(d.share('bonnet')).toBeGreaterThan(0.3); expect(d.share('bonnet')).toBeLessThan(0.7);
    run(d, tune.doors.swing_s); expect(d.share('bonnet')).toBe(1);
    expect(d.toggle('bonnet')).toBe(false); run(d, tune.doors.swing_s * 1.1); expect(d.share('bonnet')).toBe(0);
  });

  it('shuts behind whoever got in', () => {
    const d = new Doors(WAYS); d.pass('door_front_r'); run(d, tune.doors.swing_s); expect(d.share('door_front_r')).toBeGreaterThan(0.9);
    run(d, tune.doors.stands_open_s + tune.doors.swing_s); expect(d.share('door_front_r')).toBe(0);
  });

  it('lifts the back window before the tailgate drops, and shuts them the other way round', () => {
    const d = new Doors(WAYS); d.toggle('tailgate'); run(d, DT * 3); expect(d.share('hatch')).toBeGreaterThan(0); expect(d.share('tailgate')).toBe(0);
    run(d, tune.doors.swing_s * 3); expect(d.share('hatch')).toBe(1); expect(d.share('tailgate')).toBe(1);
    d.toggle('hatch'); run(d, DT * 3); expect(d.share('tailgate')).toBeLessThan(1); expect(d.share('hatch')).toBe(1);
    run(d, tune.doors.swing_s * 3); expect(d.share('hatch')).toBe(0); expect(d.share('tailgate')).toBe(0);
  });

  it('opens the barn door with the handle before the one it overlaps, and shuts them the other way round', () => {
    const d = new Doors(['barn_left', 'barn_right'].map((id) => ({ id, name: id }))); d.toggle('barn_right'); run(d, DT * 3); expect(d.share('barn_left')).toBeGreaterThan(0); expect(d.share('barn_right')).toBe(0);
    run(d, tune.doors.swing_s * 3); expect(d.share('barn_right')).toBe(1);
    d.toggle('barn_left'); run(d, DT * 3); expect(d.share('barn_left')).toBe(1); expect(d.share('barn_right')).toBeLessThan(1); run(d, tune.doors.swing_s * 3); expect(d.share('barn_left')).toBe(0);
  });

  it('opens a tailgate with nothing above it straight away', () => {
    const d = new Doors([{ id: 'tailgate', name: 'tailgate' }]); d.toggle('tailgate'); run(d, tune.doors.swing_s * 1.1); expect(d.share('tailgate')).toBe(1);
  });

  it('shuts everything when the vehicle pulls away', () => {
    const d = new Doors(WAYS); for (const w of WAYS) if (!d.opening(w.id)) d.toggle(w.id); run(d, 3); run(d, 3, tune.doors.shut_above_kmh + 1);
    for (const w of WAYS) expect(d.share(w.id)).toBe(0);
  });

  it('takes no notice of a door the vehicle does not have', () => {
    const d = new Doors([]); expect(d.toggle('bonnet')).toBe(false); d.pass('door_front_r'); run(d, 1); expect(d.share('door_front_r')).toBe(0);
  });
});

describe('a window', () => {
  const squarely = (n: number) => ((n - 1) / (n + 1)) ** 2; // what one face with this index reflects, looked at straight on

  it('reflects off both its faces', () => {
    expect(squarely(paneIndex(1.5, 1))).toBeCloseTo((2 * 0.04) / (1 + 0.04), 5); // clear glass, and what bounces about between the faces
    expect(squarely(paneIndex(1.5, 0))).toBeCloseTo(0.04, 5); // glass so dark that the far face never shows
    expect(squarely(paneIndex(1.5, 0.88))).toBeGreaterThan(0.065);
  });

  it('reflects more the more it is seen from the side', () => {
    const at = (degrees: number, through = 1) => paneShare(Math.cos((degrees * Math.PI) / 180), 1.5, through);
    expect(at(0)).toBeCloseTo(0.0769, 4); expect(at(60)).toBeCloseTo(0.152, 3); expect(at(80)).toBeGreaterThan(0.5); // by hand from Fresnel's equations: 0.177 and 0.002 off one face at 60 degrees, 0.301 and 0.004 off two
    for (let d = 0; d < 88; d += 2) expect(at(d + 2, 0.88)).toBeGreaterThanOrEqual(at(d, 0.88) - 1e-3);
  });

  it("lays what it mirrors over what is behind it, whole, in this version of Babylon's shader", () => {
    const late = Pane.prototype.getCustomCode.call(null as never, 'fragment')!.CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION!, all = (s: string): string => s.replace(/#include<(\w+)>/g, (_, name: string) => all(ShaderStore.IncludesShadersStore[name] ?? '')), body = all(ShaderStore.ShadersStore.pbrPixelShader!);
    const early = body.slice(0, body.indexOf('#define CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION')); // every sum it changes is there by then, under that name
    for (const made of ['float NdotV=', 'vec3 colorSpecularEnvironmentReflectance=', 'vec3 finalRadianceScaled=', 'vec3 finalSpecularScaled=', 'vec3 finalIrradiance=', 'vec3 finalDiffuse=', 'vec3 finalAmbient=', 'float alpha=']) expect(early).toContain(made);
    expect(late).toContain('paneSolid=1.-(1.-alpha)*(1.-paneAll)'); expect(late).toMatch(/finalRadianceScaled\*=[^;]*\/paneSolid;/); expect(late).toMatch(/alpha=paneSolid;\s*#endif/);
  });

  it('is glazed that way on every vehicle, and lets the sky show over what is behind it', () => {
    const engine = new NullEngine(), scene = new Scene(engine), m = new PBRMaterial('car_lod0_glass', scene); m.albedoColor = new Color3(0.5, 0.5, 0.5); glaze(m);
    expect(m.indexOfRefraction).toBeCloseTo(paneIndex(tune.glass.index, tune.glass.through), 6); expect(m.indexOfRefraction).toBeGreaterThan(1.6);
    expect(m.albedoColor.r).toBeCloseTo(0.5 * tune.glass.dust, 6); expect(m.useRadianceOverAlpha || m.useSpecularOverAlpha).toBe(false); expect(m.pluginManager?.getPlugin('Pane')).toBeTruthy(); scene.dispose(); engine.dispose();
  });
});

describe('a second lot of the same paint', () => {
  it('keeps the lacquer over it, and the first lot stays as it was', () => {
    const scene = new Scene(new NullEngine()), first = new PBRMaterial('navy', scene); first.roughness = 0.4; first.clearCoat.isEnabled = true; first.clearCoat.intensity = 0.9; first.clearCoat.roughness = 0.06;
    const next = again(first, 'red', scene); expect(next.roughness).toBe(0.4);
    expect([next.clearCoat.isEnabled, next.clearCoat.intensity, next.clearCoat.roughness]).toEqual([true, 0.9, 0.06]);
    next.clearCoat.roughness = 0.5; expect(first.clearCoat.roughness).toBe(0.06);
    expect(again(new PBRMaterial('steel', scene), 'steel 2', scene).clearCoat.isEnabled).toBe(false);
  });
});

describe('detail levels', () => {
  const SWITCH = [12, 60], HIDE = 1200;
  it('draws the near one close up, the far one far off, and nothing past the edge', () => {
    expect([5, 30, 300, 1500].map((m) => levelAt(m, SWITCH, HIDE, -2))).toEqual([0, 1, 2, -1]);
  });
  it('does not flicker for somebody standing on a border', () => {
    let now = levelAt(12.1, SWITCH, HIDE, -2), changes = 0; expect(now).toBe(1);
    for (let i = 0; i < 40; i++) { const next = levelAt(12 + Math.sin(i) * 0.3, SWITCH, HIDE, now); if (next !== now) changes++; now = next; }
    expect(changes).toBeLessThanOrEqual(1);
  });
  it('comes back from being hidden', () => { expect(levelAt(1190, SWITCH, HIDE, -1)).toBe(2); expect(levelAt(1230, SWITCH, HIDE, 2)).toBe(2); expect(levelAt(1300, SWITCH, HIDE, 2)).toBe(-1); });
});

describe('gauges', () => {
  const speed = { axis: [0, 0, 1] as [number, number, number], from: -130, to: 130, top: 180 };
  it('points at the number it means', () => { expect(needle(speed, 0)).toBe(-130); expect(needle(speed, 90)).toBe(0); expect(needle(speed, 180)).toBe(130); });
  it('rests against the stops', () => { expect(needle(speed, -20)).toBe(-130); expect(needle(speed, 900)).toBeLessThan(140); });
});

describe('repainting', () => {
  const was = new Color3(0.8, 0.75, 0.65), dust = new Color3(0.42, 0.26, 0.15), now = new Color3(0.05, 0.1, 0.06), close = (a: Color3, b: Color3) => { expect(a.r).toBeCloseTo(b.r, 5); expect(a.g).toBeCloseTo(b.g, 5); expect(a.b).toBeCloseTo(b.b, 5); };
  const one = (c: Color3, to = now) => repainted(c, [was, null], dust, [to, null]);
  it('changes clean paint all the way', () => { close(one(was), now); });
  it('leaves dust alone', () => { close(one(dust), dust); });
  it('mixes the two where the dust is thin', () => { close(one(Color3.Lerp(was, dust, 0.3)), Color3.Lerp(now, dust, 0.3)); });
  it('does nothing when the colour is the one it was baked in', () => { const c = new Color3(0.6, 0.5, 0.4); close(one(c, was), c); });

  const upper = new Color3(0.01, 0.011, 0.045), nowUp = new Color3(0.3, 0.02, 0.02), two = (c: Color3) => repainted(c, [was, upper], dust, [now, nowUp]);
  it('changes each half of a two-tone car to its own colour', () => { close(two(was), now); close(two(upper), nowUp); close(two(dust), dust); });
  it('keeps dust over either half, and the line between them, in proportion', () => {
    close(two(Color3.Lerp(upper, dust, 0.4)), Color3.Lerp(nowUp, dust, 0.4)); close(two(Color3.Lerp(was, upper, 0.5)), Color3.Lerp(now, nowUp, 0.5));
    close(two(Color3.Lerp(Color3.Lerp(was, upper, 0.25), dust, 0.3)), Color3.Lerp(Color3.Lerp(now, nowUp, 0.25), dust, 0.3));
  });
  it('reads one colour as both halves', () => { expect(paintjob('#AABBCC')).toEqual(['#aabbcc', '#aabbcc']); expect(paintjob('#AABBCC/#112233')).toEqual(['#aabbcc', '#112233']); });
});

describe('the lamp strip', () => {
  const dark = Object.fromEntries(LAMPS.map((l) => [l, 0])) as LampState;
  it('is black with everything off', () => { expect(glowing(dark, 1, new Uint8Array((LAMPS.length + 1) * 4)).filter((_, i) => i % 4 !== 3).every((v) => v === 0)).toBe(true); });
  it('lights only the lamp that is on, one square along for the dark one', () => {
    const out = glowing({ ...dark, brakeLeft: 1 }, 1, new Uint8Array((LAMPS.length + 1) * 4)), at = (1 + LAMPS.indexOf('brakeLeft')) * 4; expect(out[at]).toBeGreaterThan(60);
    out.forEach((v, i) => { if (i % 4 !== 3 && (i < at || i > at + 3)) expect(v).toBe(0); });
  });
  describe('where one lens does for tail and stop', () => {
    const red = (s: Partial<LampState>, shared: boolean, l: (typeof LAMPS)[number] = 'tailLeft') => glowing({ ...dark, ...s }, 1, new Uint8Array((LAMPS.length + 1) * 4), shared)[(1 + LAMPS.indexOf(l)) * 4]!;
    it('brightens that lens when the brake is on, lights or no lights', () => {
      expect(red({ tailLeft: 1, brakeLeft: 1 }, true)).toBeGreaterThan(red({ tailLeft: 1 }, true) * 1.3); expect(red({ brakeLeft: 1 }, true)).toBe(red({ tailLeft: 1, brakeLeft: 1 }, true)); expect(red({ brakeRight: 1 }, true)).toBe(0);
      expect(red({ tailRight: 1, brakeRight: 1 }, true, 'tailRight')).toBe(red({ tailLeft: 1, brakeLeft: 1 }, true));
    });
    it('leaves the tail lamp alone on a car with a stop lens of its own', () => { expect(red({ tailLeft: 1, brakeLeft: 1 }, false)).toBe(red({ tailLeft: 1 }, false)); });
    it('finds out from the model which lamps it has', () => {
      const at = (l: (typeof LAMPS)[number]) => [(1 + LAMPS.indexOf(l) + 0.5) / (1 + LAMPS.length), 0.5], has = [null, [...at('tailLeft'), ...at('tailRight'), ...at('turnRight')]];
      expect(worn('tailLeft', 1, has)).toBe(true); expect(worn('turnRight', 1, has)).toBe(true); expect(worn('brakeLeft', 1, has)).toBe(false); expect(worn('reverse', 1, has)).toBe(false);
    });
  });
  it('has its lamps in the order Blender puts them in', () => {
    const kit = readFileSync(resolve(import.meta.dirname, '../../../../tools/art/factory/carparts.py'), 'utf8'), row = /^LAMPS = \(([^)]*)\)/m.exec(kit)![1]!;
    expect([...row.matchAll(/"(\w+)"/g)].map((m) => m[1])).toEqual([...LAMPS]);
  });
  it('never asks a square for more than full', () => { for (const l of LAMPS) expect(LENS[l][2]).toBeLessThanOrEqual(GLOW); });
});
