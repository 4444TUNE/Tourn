/** Headlights that light the road: one light for the pair, thrown through a low-beam or high-beam pattern. */
import { Light } from '@babylonjs/core/Lights/light';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import '@babylonjs/core/Shaders/ShadersInclude/lightFragment';
import { SpotLight } from '@babylonjs/core/Lights/spotLight';
import { Constants } from '@babylonjs/core/Engines/constants';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { ToHalfFloat } from '@babylonjs/core/Misc/halfFloat';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import tune from '../../data/driving.json';
import type { Drivable } from './drivable';

/** rad across the whole pattern, m the lamps sit above the road, and the furthest ground low beam aims at. */
const WIDE = 1.25, HIGH = 0.78, FAR = 75;
/** How bright the road close in front should be, in the same units as daylight, on a dark night. */
const ROAD = 3.2;
const ONE = ToHalfFloat(1);
const evenly = (d: number) => 1 / (1 + (d / 38) ** 2.4);
/** Strength it takes to light level road at d metres: distance squared, and the light arrives almost flat. */
const needed = (d: number) => (evenly(d) * d ** 3) / HIGH;

/** What the lamps throw on a wall ahead. Low beam stops at the horizon but climbs to the left, over the footpath side of a left-hand road. */
function pattern(scene: Scene, high: boolean): RawTexture {
  const n = 512, d = new Uint16Array(n * n * 4), ease = (a: number, b: number, t: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); }, half = Math.tan(WIDE / 2), top = needed(FAR);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = ((i / (n - 1)) * 2 - 1) * half, y = ((j / (n - 1)) * 2 - 1) * half, away = Math.min(FAR, HIGH / Math.max(1e-4, -y)); // tangents: x right, y up
    const cut = high ? 0.06 : x < 0 ? Math.min(0.035, -x * 0.27) : 0, wide = 0.16 + 0.42 / (1 + away / 9), aim = high ? 0 : -0.03;
    const road = (needed(away) / top) * (0.06 + 0.94 * ease(1.5, 11, away)) * Math.exp(-(((x - aim) / wide) ** 2)) * (1 - ease(-0.012, 0.004, y - cut)), ahead = high ? 1.5 * Math.exp(-((x / 0.13) ** 2) - (((y - 0.005) / 0.045) ** 2)) : 0.004 * Math.exp(-((x / 0.5) ** 2) - ((y / 0.2) ** 2));
    const v = (((road + ahead) / (high ? 2 : 1)) * (1 - ease(0.45 * half, half, Math.hypot(x, y)))) ** (1 / 2.2), k = (j * n + i) * 4; // bent like a photo, because the shader unbends it; half floats, because the near road needs a hundredth of what the far road does
    d[k] = ToHalfFloat(v); d[k + 1] = ToHalfFloat(v * 0.96); d[k + 2] = ToHalfFloat(v * 0.86); d[k + 3] = ONE;
  }
  const t = new RawTexture(d, n, n, Constants.TEXTUREFORMAT_RGBA, scene, false, false, Texture.BILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_HALF_FLOAT); t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE; t.uScale = -1; return t; // seen from the lamp, Babylon puts the picture's right on the vehicle's left
}

/** Babylon shapes only the soft half of a projected light, so the shine would white out the whole cone. Put the pattern on both, before any shader that needs it is built. */
export function shineToo(store: Record<string, string> = ShaderStore.IncludesShadersStore): void {
  const was = 'info.diffuse*=computeProjectionTextureDiffuseLighting(projectionLightTexture{X},textureProjectionMatrix{X},vPositionW);', code = store.lightFragment;
  if (!code || code.includes('thrown{X}')) return;
  if (!code.includes(was)) throw new Error('Babylon changed how it projects a picture from a light: check beam.ts');
  store.lightFragment = code.replace(was, 'vec3 thrown{X}=computeProjectionTextureDiffuseLighting(projectionLightTexture{X},textureProjectionMatrix{X},vPositionW);info.diffuse*=thrown{X};\n#ifdef SPECULARTERM\ninfo.specular*=thrown{X};\n#endif\n#ifdef CLEARCOAT\ninfo.clearCoat.rgb*=thrown{X};\n#endif\n');
}

/** Those whose lamps should light the road: the player's own first, then the nearest others with theirs on. */
export function lit<T extends { lamps: { state: { headLeft: number; headRight: number } }; sim: { pos: { x: number; z: number } } }>(mine: T | null, all: readonly T[], eye: { x: number; z: number }, others: number, reach: number): (T | null)[] {
  const off = (d: T) => Math.hypot(d.sim.pos.x - eye.x, d.sim.pos.z - eye.z), on = (d: T) => d.lamps.state.headLeft + d.lamps.state.headRight > 0;
  const near = all.filter((d) => d !== mine && on(d) && off(d) < reach).sort((a, b) => off(a) - off(b)).slice(0, others);
  return [mine && on(mine) ? mine : null, ...Array.from({ length: others }, (_, i) => near[i] ?? null)];
}

/** Every beam on the road. A surface takes four lights at most, and the sun or moon is one of them. */
export class Beams {
  private readonly beams: Beam[];

  /** @param night how dark it is: 1 on a clear night, close to 0 at noon. */
  constructor(scene: Scene, night: () => number) {
    const low = pattern(scene, false), high = pattern(scene, true); this.beams = Array.from({ length: 1 + tune.lamps.others_lit }, () => new Beam(scene, night, low, high));
  }

  /** Once a picture. @param eye where the player is looking from. */
  follow(mine: Drivable | null, all: readonly Drivable[], eye: { x: number; z: number }): void {
    const who = lit(mine, all, eye, tune.lamps.others_lit, tune.lamps.others_reach_m), taken = new Set(who.slice(1));
    this.beams[0]!.follow(who[0]!);
    // a beam stays with the vehicle it was on, so two that swap places in the queue do not flicker
    const free = this.beams.slice(1).filter((b) => { if (b.on && taken.has(b.on)) { taken.delete(b.on); b.follow(b.on); return false; } return true; }), rest = [...taken].filter((d) => d);
    free.forEach((b, i) => b.follow(rest[i] ?? null));
  }
}

class Beam {
  /** The vehicle it shines from. */
  on: Drivable | null = null;
  private readonly light: SpotLight;

  constructor(scene: Scene, private readonly night: () => number, private readonly low: RawTexture, private readonly high: RawTexture) {
    this.light = new SpotLight('headlights', Vector3.Zero(), new Vector3(0, -0.03, 1), WIDE, 1, scene); this.light.falloffType = Light.FALLOFF_GLTF; this.light.innerAngle = WIDE * 0.98; // the pattern alone says how light is spread
    this.light.diffuse = Color3.White(); this.light.specular = Color3.White(); shineToo();
    this.light.setEnabled(false);
  }

  /** Shine from this vehicle, or go out. */
  follow(d: Drivable | null): void {
    this.on = d;
    const s = d?.lamps.state, on = !!d && !!s && s.headLeft + s.headRight > 0; if (this.light.isEnabled() !== on) this.light.setEnabled(on); if (!on || !d || !s) return;
    const q = d.look.root.rotationQuaternion!, h = d.spec.data.hull, high = d.lamps.beam === 'high', both = s.headLeft > 0 && s.headRight > 0, side = both || d.spec.bike ? 0 : s.headLeft > 0 ? 0.6 : -0.6;
    // new vectors every time: Babylon only re-aims the pattern when these are replaced, not when they are changed in place
    this.light.position = new Vector3(side, h.nose[0] + d.spec.lift + 0.24, h.nose[1] + 0.12).applyRotationQuaternionInPlace(q).addInPlace(d.look.root.position);
    this.light.direction = new Vector3(0, 0, 1).applyRotationQuaternionInPlace(q); this.light.projectionTexture = high ? this.high : this.low; this.light.projectionTextureUpDirection = new Vector3(0, 1, 0).applyRotationQuaternionInPlace(q);
    this.light.range = high ? tune.lamps.high_reach_m * 2 * d.spec.light : tune.lamps.low_reach_m * 2.5; this.light.intensity = ROAD * needed(FAR) * (high ? 2 * d.spec.light : 1) * this.night() * (both || d.spec.bike ? 1 : 0.55);
  }
}
