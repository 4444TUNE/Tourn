/**
 * Daylight coming back up off the ground. The sky pictures were made over endless red dirt, so on their own they throw red light
 * under everything, even a car on grey bitumen. This takes that red back out and puts in the light of the ground that is
 * really there: a small map of what the land is made of, looked up for every point drawn.
 */
import { Constants } from '@babylonjs/core/Engines/constants';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import type { Material } from '@babylonjs/core/Materials/material';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { ToHalfFloat } from '@babylonjs/core/Misc/halfFloat';
import type { Scene } from '@babylonjs/core/scene';
import { sunTravel, type SkyEntry } from './light';

export type Rgb = [r: number, g: number, b: number];

/** The land from above: red, green and blue sent back, and height in metres, four numbers for each cell, rows running south. */
export interface GroundMap { west: number; north: number; cell: number; wide: number; deep: number; data: Float32Array }

/** Map the land. Each cell is the mean of itself and its eight neighbours, because light comes off a patch, not a point. */
export function groundMap(size: [number, number], cell: number, colour: (x: number, z: number) => Rgb, height: (x: number, z: number) => number): GroundMap {
  const wide = Math.ceil(size[0] / cell), deep = Math.ceil(size[1] / cell), west = -size[0] / 2, north = -size[1] / 2, raw = new Float32Array(wide * deep * 3), data = new Float32Array(wide * deep * 4);
  for (let j = 0; j < deep; j++) for (let i = 0; i < wide; i++) raw.set(colour(west + (i + 0.5) * cell, north + (j + 0.5) * cell), (j * wide + i) * 3);
  for (let j = 0; j < deep; j++) for (let i = 0; i < wide; i++) {
    const at = (j * wide + i) * 4; let n = 0;
    for (let b = Math.max(0, j - 1); b <= Math.min(deep - 1, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(wide - 1, i + 1); a++) { n++; for (let c = 0; c < 3; c++) data[at + c]! += raw[(b * wide + a) * 3 + c]!; }
    for (let c = 0; c < 3; c++) data[at + c]! /= n;
    data[at + 3] = height(west + (i + 0.5) * cell, north + (j + 0.5) * cell);
  }
  return { west, north, cell, wide, deep, data };
}

/** The light falling on flat ground at one time of day, split into sun and sky, and what the sky picture has below its horizon. All in the picture's own units. */
export function onGround(sky: SkyEntry, tall: number): { sun: Rgb; sky: Rgb; was: Rgb; rim: Rgb; shade: [x: number, z: number, length: number] } {
  const [tx, ty, tz] = sunTravel(sky), flat = Math.hypot(tx, tz), up = -ty, part = (v: readonly number[], k: number): Rgb => [v[0]! * k, v[1]! * k, v[2]! * k];
  return { sun: part(sky.sun_color, (sky.sun_irradiance * up) / Math.PI), sky: part(sky.sky_on_ground, 1 / Math.PI), was: [...sky.ground], rim: [...sky.horizon], shade: [-tx / flat, -tz / flat, Math.min(40, (tall * flat) / up)] };
}

/**
 * How much of a blurred reflection is the picture's own red ground, from its colour. Near the horizon it is part ground and part sky, and how much of each depends on how the picture was blurred,
 * so the angle alone gets it wrong: take out too much ground and grey steel goes teal, too little and it goes pink. The two colours that went in are known, so what came out says how they were mixed.
 * `most` is what the angle allows. The shader below does the same sum.
 */
export function groundShare(seen: Rgb, ground: Rgb, rim: Rgb, most: number): number {
  const a = (seen[0] * rim[2] - seen[2] * rim[0]) / (ground[0] * rim[2] - ground[2] * rim[0]);
  return Math.min(most, ...seen.map((x, i) => x / ground[i]!), Math.max(0, a));
}

/**
 * The same question for the gloss on top of paint, which only comes to us dimmed by some unknown amount: so this goes by the colour alone, not the strength.
 * Going by the angle here left purple and teal smears along every line where the horizon shows in the paint. The shader below does the same sum.
 */
export function glossShare(seen: Rgb, ground: Rgb, rim: Rgb, most: number): number {
  const part = seen[0] * rim[2] - seen[2] * rim[0], all = part - (seen[0] * ground[2] - seen[2] * ground[0]);
  return Math.abs(all) < 1e-12 ? 0 : Math.min(most, Math.max(0, part / all));
}

/** About how tall a vehicle is, m: how far its own shadow reaches over the ground beside it. */
const TALL = 1.8;

export class GroundLight {
  readonly texture: RawTexture;
  /** West edge, north edge, and one over the width and depth, m. */
  readonly box: [number, number, number, number];
  now: ReturnType<typeof onGround> | null = null;

  constructor(scene: Scene, map: GroundMap) {
    const half = new Uint16Array(map.data.length); map.data.forEach((v, i) => { half[i] = ToHalfFloat(v); });
    this.texture = new RawTexture(half, map.wide, map.deep, Constants.TEXTUREFORMAT_RGBA, scene, false, false, Texture.BILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_HALF_FLOAT);
    this.texture.name = 'ground light'; this.texture.wrapU = this.texture.wrapV = Texture.CLAMP_ADDRESSMODE; this.texture.gammaSpace = false;
    this.box = [map.west, map.north, 1 / (map.wide * map.cell), 1 / (map.deep * map.cell)];
  }

  /** The time of day has changed. */
  under(sky: SkyEntry): void { this.now = onGround(sky, TALL); }

  /** Light this material from the real ground. Asking twice does nothing more. */
  on(material: Material | null): void { if (material && !material.pluginManager?.getPlugin('Bounce')) new Bounce(material, this); }
}

const VEC = { groundBox: 4, groundSun: 3, groundSky: 3, groundWas: 3, groundRim: 3, groundShade: 3 } as const;

/** The shader half: swaps the red ground in the sky picture for the ground nearby, in soft light and in reflections. */
export class Bounce extends MaterialPluginBase {
  constructor(material: Material, private readonly light: GroundLight) { super(material, 'Bounce', 205, {}, true, true); } // before the cabin's own light (212), which works on the result

  override getClassName(): string { return 'Bounce'; }
  override isCompatible(language: number): boolean { return language === 0; } // GLSL: the game draws with WebGL 2
  override getSamplers(samplers: string[]): void { samplers.push('groundMap'); }
  override getActiveTextures(list: BaseTexture[]): void { list.push(this.light.texture); }
  override hasTexture(t: BaseTexture): boolean { return t === this.light.texture; }
  override getUniforms() {
    return { ubo: Object.entries(VEC).map(([name, size]) => ({ name, size, type: `vec${size}` })), fragment: Object.entries(VEC).map(([name, size]) => `uniform vec${size} ${name};`).join('') };
  }
  override bindForSubMesh(u: UniformBuffer): void {
    const { box, now, texture } = this.light; u.updateFloat4('groundBox', ...box); u.setTexture('groundMap', texture);
    if (now) { u.updateFloat3('groundSun', ...now.sun); u.updateFloat3('groundSky', ...now.sky); u.updateFloat3('groundWas', ...now.was); u.updateFloat3('groundRim', ...now.rim); u.updateFloat3('groundShade', ...now.shade); }
  }

  override getCustomCode(shader: string) {
    return shader !== 'fragment' ? null : {
      CUSTOM_FRAGMENT_DEFINITIONS: `uniform sampler2D groundMap;
#ifdef REFLECTION
/** The light of the ground where a mirrored sight line really lands. */
vec3 groundMet(vec3 ray, float rough) {
  float drop = max(-ray.y, mix(.02, .55, rough)); // a rough surface looks all round, and most of the ground it sees is at its feet, not out at the horizon
  float height = vPositionW.y - texture2D(groundMap, (vPositionW.xz - groundBox.xy) * groundBox.zw).a, run = clamp(height / drop, 0., 60.), flat_ = length(ray.xz);
  vec3 met = texture2D(groundMap, (vPositionW.xz + ray.xz * run - groundBox.xy) * groundBox.zw).rgb;
  float inShade = smoothstep(.2, .8, -dot(ray.xz, groundShade.xy) / max(flat_, .001)) * (1. - smoothstep(.5, 1., run * flat_ / groundShade.z));
  return met * (groundSun * (1. - inShade) + groundSky);
}
#endif`,
      CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: `
#ifdef REFLECTION
{
  // Both times: first what share of the light is the picture's red ground, never more than all of it, then that share swapped.
  // soft light: the ground a step out from this point, darker on the side where the vehicle's own shadow falls
  vec4 nearGround = texture2D(groundMap, (vPositionW.xz + normalW.xz * 1.2 - groundBox.xy) * groundBox.zw);
  float shaded = (1. - exp(-groundShade.z / 2.)) * smoothstep(0., .6, -dot(normalW.xz, groundShade.xy));
  vec3 came = max(reflectionOut.environmentIrradiance, vec3(1e-7));
  vec3 old = max(groundWas, vec3(1e-7));
  finalIrradiance *= 1. + min(vec3(1.), old * (.5 - .5 * normalW.y) / came) * (nearGround.rgb * (groundSun * (1. - shaded) + groundSky) / old - 1.);
  // reflections: how much of what it sees is the picture's ground (groundShare, above), then that much of the real ground instead
  vec3 ray = reflect(-viewDirectionW, normalW), seen = max(reflectionOut.environmentRadiance.rgb, vec3(1e-7)), part = seen / old;
  float most = clamp(.6 - ray.y / max(roughness, .04), 0., 1.), mixed = (seen.r * groundRim.b - seen.b * groundRim.r) / (old.r * groundRim.b - old.b * groundRim.r);
  finalRadianceScaled *= 1. + min(min(most, max(0., mixed)), min(part.r, min(part.g, part.b))) * (groundMet(ray, roughness) - old) / seen;
#ifdef CLEARCOAT
  // the gloss on top is close to a mirror, and what it sees comes already dimmed: tell ground from sky by the colour alone (glossShare, above)
  vec3 shine = reflect(-viewDirectionW, clearcoatOut.clearCoatNormalW), gloss = clearcoatOut.finalClearCoatRadianceScaled;
  float ofGround = gloss.r * groundRim.b - gloss.b * groundRim.r, ofAll = ofGround - (gloss.r * old.b - gloss.b * old.r);
  float share = abs(ofAll) < 1e-12 ? 0. : min(clamp(.6 - shine.y / max(clearcoatOut.clearCoatRoughness, .1), 0., 1.), max(0., ofGround / ofAll));
  clearcoatOut.finalClearCoatRadianceScaled *= mix(groundRim, groundMet(shine, clearcoatOut.clearCoatRoughness), share) / max(mix(groundRim, old, share), vec3(1e-7));
#endif
}
#endif`,
    };
  }
}
