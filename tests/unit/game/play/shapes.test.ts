import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import '@babylonjs/core/Shaders/pbr.fragment';
import '@babylonjs/core/Shaders/pbr.vertex';
import '@babylonjs/core/Shaders/ShadersInclude/shadowsVertex';
import '@babylonjs/core/Shaders/ShadersInclude/lightFragment';
import { describe, expect, it } from 'vitest';
import { lit, shineToo } from '../../../../apps/game/src/vehicles/play/beam';
import { Backlit, GAP, HEM, Hemmed, OFF, filled, kept, off, skylit, sunny } from '../../../../apps/game/src/vehicles/play/coat';
import { Panels, bend } from '../../../../apps/game/src/vehicles/play/panels';
import { Shapes } from '../../../../apps/game/src/vehicles/play/shapes';
import type { Dent } from '../../../../apps/game/src/vehicles/sim/damage';

const scene = new Scene(new NullEngine());
const KINDS: [string, (s: Shapes) => Shapes][] = [
  ['bar', (s) => s.bar(0, 0.03, [[0, 0, 0], [0, 0, 1], [0.4, 0.3, 1.4]])], ['lathe', (s) => s.lathe(0, new Vector3(1, 0, 0), new Vector3(1, 0, 0), [[0, 0.1], [0.1, 0.3], [0.2, 0.2]])], ['ball', (s) => s.ball(0, 0.2, [0, 1, 0])],
  ['box', (s) => s.box(0, [0, 0, 0], [1, 0.5, 0.3], 0.02, [0.3, 0.5, 0.1])], ['guard', (s) => s.guard(0, [0, 0.4, 0], 0.4, 0.3, 0.2, 2.9)],
];
const data = (f: (s: Shapes) => Shapes, updatable = false) => { const m = f(new Shapes(4, 0.18)).mesh('x', scene, updatable); return { m, p: m.getVerticesData('position')!, n: m.getVerticesData('normal')!, i: m.getIndices()! }; };

describe('the shapes a test chassis is made of', () => {
  it.each(KINDS)('a %s faces outwards on every side', (_, f) => {
    const { p, n, i } = data(f), v = (a: ArrayLike<number>, k: number) => new Vector3(a[k * 3]!, a[k * 3 + 1]!, a[k * 3 + 2]!); let wrong = 0;
    for (let t = 0; t < i.length; t += 3) { const [a, b, c] = [i[t]!, i[t + 1]!, i[t + 2]!], face = Vector3.Cross(v(p, b).subtract(v(p, a)), v(p, c).subtract(v(p, a))); if (face.length() > 1e-9 && Vector3.Dot(face, v(n, a).add(v(n, b)).add(v(n, c))) <= 0) wrong++; }
    expect(wrong).toBe(0); for (let k = 0; k < n.length; k += 3) expect(Math.hypot(n[k]!, n[k + 1]!, n[k + 2]!)).toBeCloseTo(1, 4);
  });

  it('a long bar is cut into short rings so it can bend in the middle', () => { const { p } = data((s) => s.bar(0, 0.03, [[0, 0, 0], [0, 0, 1]])); expect(new Set(Array.from(p).filter((_, k) => k % 3 === 2).map((z) => z.toFixed(3))).size).toBeGreaterThan(5); });
});

describe('bent bodywork', () => {
  const dent: Dent = { at: [0, 0, 1], push: [0, 0, -1], radius: 0.4, depth: 0.2 }, sheet = KINDS[0]![1];
  it('moves inwards near the knock and nowhere else', () => {
    const { p, n } = data(sheet), at = new Float32Array(p.length), facing = new Float32Array(p.length), moved = bend(p, n, [dent], at, facing); expect(moved).toBeGreaterThan(5); let deepest = 0;
    for (let k = 0; k < p.length; k += 3) { const far = Math.hypot(p[k]!, p[k + 1]!, p[k + 2]! - 1), d = at[k + 2]! - p[k + 2]!; expect(d).toBeLessThanOrEqual(1e-6); if (far > 0.4) expect(at[k + 2]).toBeCloseTo(p[k + 2]!, 6); deepest = Math.min(deepest, d); expect(Math.hypot(facing[k]!, facing[k + 1]!, facing[k + 2]!)).toBeCloseTo(1, 3); }
    expect(deepest).toBeLessThan(-0.1);
  });

  it('is exactly as new once mended', () => {
    const { m, p } = data(sheet, true), was = Float32Array.from(p), panels = new Panels([m]); panels.bend([dent]); expect(Float32Array.from(m.getVerticesData('position')!)).not.toEqual(was);
    panels.bend([]); expect(Float32Array.from(m.getVerticesData('position')!)).toEqual(was);
  });
});

describe('the headlight pattern', () => {
  it("shapes the shine as well as the light, in this version of Babylon's shader, once", () => {
    const store = { lightFragment: ShaderStore.IncludesShadersStore.lightFragment! }; shineToo(store); expect(store.lightFragment).toContain('info.specular*=thrown{X}'); expect(store.lightFragment).toContain('info.clearCoat.rgb*=thrown{X}'); const once = store.lightFragment; shineToo(store); expect(store.lightFragment).toBe(once);
  });
  it("goes to the player's own lamps first, then to the nearest others that are on", () => {
    const at = (x: number, on = 1) => ({ lamps: { state: { headLeft: on, headRight: on } }, sim: { pos: { x, z: 0 } } }), me = at(0), near = at(30), far = at(90), further = at(150), dark = at(10, 0), gone = at(900), all = [gone, further, me, far, dark, near];
    expect(lit(me, all, { x: 0, z: 0 }, 2, 220)).toEqual([me, near, far]); expect(lit(null, [near, gone], { x: 0, z: 0 }, 2, 220)).toEqual([null, near, null]); expect(lit(at(0, 0), [], { x: 0, z: 0 }, 2, 220)[0]).toBeNull();
  });

  it('says so if Babylon ever changes that shader', () => { expect(() => shineToo({ lightFragment: 'something else' })).toThrow(/beam\.ts/); });
});

describe('the folded edge of a panel', () => {
  it('mirrors nothing where it turns away sideways or down, seen edge on, and everywhere else keeps all it mirrors', () => {
    expect(kept(0.4, 0.1, -0.5)).toBe(0); // the lip of a door beside its shut line
    expect(kept(0.01, 0.1, -0.5)).toBe(1); // a flat door seen from along the car
    expect(kept(0.4, 0.9, -0.5)).toBe(1); // a rounded corner that faces you
    expect(kept(0.4, 0.1, 0.6)).toBe(1); // the front edge of a bonnet: it mirrors the sky, which is there
    expect(kept(0.4, -0.1, -0.5)).toBe(kept(0.4, 0.1, -0.5));
  });
  it('keeps the low sun off the walls of a shut line, and off nothing else', () => {
    expect(sunny(0, 0.27)).toBe(0); // the wall of a 4 mm gap, a millimetre in
    expect(sunny(0.4, 0.67)).toBe(0); expect(sunny(0.4, 0.9)).toBeGreaterThan(0.5); expect(sunny(0.4, 0.9)).toBeLessThan(0.8); // the rolled edge above it catches a little, near the top
    expect(sunny(0.4, 1)).toBe(1); // the rounded lip of a guard, out in the open
    expect(sunny(0.01, 0.82)).toBe(1); // a door in the lee of its mirror
    const set = (shut?: boolean) => { let got = -1; new Hemmed(new PBRMaterial('m', scene), shut).bindForSubMesh({ updateFloat: (_: string, x: number) => { got = x; } } as never); return got; };
    expect([set(true), set(false), set()]).toEqual([1, 0, 0]); // paint on a car that is shut; the same with a door open; trim
  });
  it('keeps the pale sky off the rolled edge down in a shut line, and off nothing else', () => {
    expect(skylit(0.4, 0.3)).toBe(0); // the rolled edge of a door, down in the gap: it glowed white from end to end here
    expect(skylit(0.4, 0.6)).toBeGreaterThan(0.2); expect(skylit(0.4, 0.6)).toBeLessThan(0.7); // and lightens on its way out
    expect(skylit(0.4, 0.9)).toBe(1); // the lip of a guard, or a rib of the side step, out in the open
    expect(skylit(0.01, 0.3)).toBeGreaterThan(0.7); expect(skylit(0.01, 0.4)).toBe(1); // a flat panel that is shaded, such as the sill under a step
  });
  it('makes the wall of a shut line black, as every gap is in the photographs', () => {
    expect(skylit(0, 0.14)).toBeLessThan(0.06); expect(skylit(0, 0.2)).toBeLessThan(0.3); // the darkest a gap is baked, and a little nearer its mouth
  });
  it('turns an amber lens orange in full sun, not pink', () => {
    const film = (c: number[]) => { const low = Math.min(...c), off = low < 0.08 ? low - 6.25 * low * low : 0.04, d = c.map((x) => x - off), peak = Math.max(...d); if (peak < 0.76) return d; const top = 1 - 0.0576 / (peak + 0.24 - 0.76), g = 1 - 1 / (0.15 * (peak - top) + 1); return d.map((x) => (x * top) / peak * (1 - g) + top * g); }; // the film's curve, KHR PBR Neutral
    const amber = [0.7, 0.1, 0.01], lit = (by: number, held: (x: number) => number) => film(amber.map((x) => held(x * by))) as [number, number, number];
    const before = lit(3, (x) => x), now = lit(3, filled);
    expect(before[2] / before[1]).toBeGreaterThan(0.5); // as much blue as green: pink
    expect(now[2] / now[1]).toBeLessThan(0.15); expect(now[1] / now[0]).toBeGreaterThan(0.3); expect(now[0]).toBeLessThan(0.76); // red held short of where the film washes it out, and green well up
    expect(lit(0.5, filled)).toEqual(lit(0.5, (x) => x)); // under cloud, as in the photographs, nothing changes
    for (let x = 0; x < 4; x += 0.05) expect(filled(x + 0.05)).toBeGreaterThan(filled(x));
  });
  it("holds a lens back like that in this version of Babylon's shader", () => {
    const code = Backlit.prototype.getCustomCode.call(null as never, 'fragment')!, all = (s: string): string => s.replace(/#include<(\w+)>/g, (_, name: string) => all(ShaderStore.IncludesShadersStore[name] ?? '')), body = all(ShaderStore.ShadersStore.pbrPixelShader!);
    const hook = body.indexOf('#define CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION'), late = code.CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION!;
    for (const name of ['finalDiffuse', 'finalIrradiance']) { expect(late).toContain(`${name}*=lensHeld;`); expect(body.slice(0, hook)).toMatch(new RegExp(`\\b${name}\\b`)); expect(body.indexOf(name, hook)).toBeGreaterThan(hook); }
    expect(late).toContain('vec3(0.45)+0.290*(1.-exp((0.45-lensOut)/0.290))'); // the same sum as `filled`
    expect(code.CUSTOM_FRAGMENT_BEFORE_LIGHTS).toContain('lensDeep='); expect(body.indexOf('#define CUSTOM_FRAGMENT_BEFORE_LIGHTS')).toBeGreaterThan(0);
  });
  it('looks up the shadow on a car a finger off its paint, so that a crease in the sun is not combed by the panel over it', () => {
    const code = Hemmed.prototype.getCustomCode.call(null as never, 'vertex')!.CUSTOM_VERTEX_MAIN_END!, all = (s: string): string => s.replace(/#include<(\w+)>/g, (_, name: string) => all(ShaderStore.IncludesShadersStore[name] ?? '')), body = all(ShaderStore.ShadersStore.pbrVertexShader!).replaceAll('{X}', '0');
    const sun = code.slice(code.indexOf('SHADOWCSM0'), code.indexOf('#endif')); expect(sun).toContain(`lightMatrix0[i]*(worldPos+vec4(normalize(vNormalW)*mix(${OFF.flat.toFixed(3)},${OFF.up.toFixed(3)},smoothstep(${OFF.rise.map((n) => n.toFixed(3)).join(',')},normalize(vNormalW).y)),0.))`); // the same sum as `off`
    const hook = body.indexOf('#define CUSTOM_VERTEX_MAIN_END'), was = body.lastIndexOf('vPositionFromLight0[i]=lightMatrix0[i]*worldPos', hook); expect(was).toBeGreaterThan(0); // this version of Babylon still looks it up on the paint, and before this
    expect(body.indexOf('vPositionFromLight0', hook)).toBe(-1);
    for (const name of new Set(sun.match(/[A-Za-z_]\w{4,}/g)!.filter((w) => !['normalize', 'smoothstep', 'SHADOWCSM0'].includes(w)))) expect(body.slice(0, hook), name).toMatch(new RegExp(`\\b${name}\\b`));
  });
  it('looks it up nearer on a face that leans up a little, so that no sun comes round the car into the crease of its shaded doors', () => {
    const ledge = Math.sin((26 * Math.PI) / 180), crease = Math.sin((16 * Math.PI) / 180), door = Math.sin((9 * Math.PI) / 180); // how much the ledge over the rear wheel, the wide face under the doors' crease and the doors themselves look up
    expect(off(ledge)).toBeCloseTo(0.024, 6); expect(off(1)).toBeCloseTo(0.024, 6); // past three dots of the shadow map
    expect(off(crease)).toBeCloseTo(0.012, 6); expect(off(door)).toBeCloseTo(0.012, 6); expect(off(-1)).toBeCloseTo(0.012, 6);
  });
  it("does that same sum in this version of Babylon's shader, with names that are there to be used", () => {
    const code = Hemmed.prototype.getCustomCode.call(null as never, 'fragment')!.CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION!, all = (s: string): string => s.replace(/#include<(\w+)>/g, (_, name: string) => all(ShaderStore.IncludesShadersStore[name] ?? '')), body = all(ShaderStore.ShadersStore.pbrPixelShader!);
    for (const [lo, hi] of Object.values(HEM)) expect(code).toContain(`smoothstep(${lo.toFixed(3)},${hi.toFixed(3)},`);
    const hook = body.indexOf('#define CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION'), before = body.slice(0, hook); expect(hook).toBeGreaterThan(0);
    const own = ['vec3', 'float', 'hemWay', 'hem', 'hemTurn', 'hemSun', 'hemSky', 'hemShut', 'hemOpen', 'max', 'ifdef', 'endif', 'REFLECTION', 'CLEARCOAT', 'SPECULARTERM', 'normalize', 'smoothstep', 'length', 'fwidth', 'abs', 'dot'], used = new Set(code.match(/[A-Za-z_]\w{2,}/g)!.filter((w) => !own.includes(w)));
    expect(used.size).toBeGreaterThan(5); for (const name of used) expect(before).toMatch(new RegExp(`\\b${name}\\b`));
    expect(code).toContain('hemOpen=aoOut.ambientOcclusionColor.r;'); for (const r of Object.values(GAP)) expect(code).toContain(`smoothstep(${r.map((n) => n.toFixed(3)).join(',')},hemOpen)`);
    for (const name of ['finalRadianceScaled', 'finalIrradiance', 'finalDiffuse', 'finalSpecularScaled', 'finalClearCoatScaled']) expect(body.indexOf(name, hook), name).toBeGreaterThan(hook); // each is still to be used after this
  });
});
