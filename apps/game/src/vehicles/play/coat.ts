/** Three small changes to Babylon's surface shader: painting a baked car another colour, lighting a lens from behind, and the light inside a cabin. */
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import type { Material } from '@babylonjs/core/Materials/material';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { Color3 } from '@babylonjs/core/Maths/math.color';

const linear = (hex: string) => Color3.FromHexString(hex).toLinearSpace();
const GLSL_ONLY = 0; // ShaderLanguage.GLSL: the game draws with WebGL 2

/**
 * A new colour on baked paint. The bake holds clean paint with dust mixed over it, so each point lies between the two;
 * how far along says how much dust there is, and only the paint under it changes colour.
 */
export class Repaint extends MaterialPluginBase {
  private readonly was: Color3;
  private readonly dust: Color3;
  private readonly now: Color3;

  constructor(material: Material, was: string, dust: string, now: string) {
    super(material, 'Repaint', 210, {}, true, true);
    this.was = linear(was); this.dust = linear(dust); this.now = linear(now);
  }

  override getClassName(): string { return 'Repaint'; }
  override isCompatible(language: number): boolean { return language === GLSL_ONLY; }
  override getUniforms() { return { ubo: ['repaintWas', 'repaintDust', 'repaintNow'].map((name) => ({ name, size: 3, type: 'vec3' })), fragment: 'uniform vec3 repaintWas;uniform vec3 repaintDust;uniform vec3 repaintNow;' }; }
  override bindForSubMesh(u: UniformBuffer): void { u.updateColor3('repaintWas', this.was); u.updateColor3('repaintDust', this.dust); u.updateColor3('repaintNow', this.now); }

  override getCustomCode(shader: string) {
    return shader !== 'fragment' ? null : { CUSTOM_FRAGMENT_UPDATE_ALBEDO: 'vec3 toDust=repaintDust-repaintWas;float dusty=clamp(dot(surfaceAlbedo-repaintWas,toDust)/dot(toDust,toDust),0.,1.);surfaceAlbedo=max(vec3(0.),surfaceAlbedo+(1.-dusty)*(repaintNow-repaintWas));' };
  }
}

/** What the shader above does to one colour, for tests: linear red, green and blue. */
export function repainted(c: Color3, was: Color3, dust: Color3, now: Color3): Color3 {
  const to = dust.subtract(was), from = c.subtract(was), k = Math.min(1, Math.max(0, (from.r * to.r + from.g * to.g + from.b * to.b) / (to.r * to.r + to.g * to.g + to.b * to.b)));
  return new Color3(c.r + (1 - k) * (now.r - was.r), c.g + (1 - k) * (now.g - was.g), c.b + (1 - k) * (now.b - was.b));
}

/**
 * Light shining through a lens, off a reflector, or through the figures of a dial: it comes out where the surface is pale and is held back where it is dark.
 * It asks the picture for its colour, not `surfaceAlbedo`, which is black by then for anything metal, and a headlamp's bowl is metal.
 */
export class Backlit extends MaterialPluginBase {
  /** `sent`: how much of the daylight that falls on a coloured lens comes back out. The rest goes in, which is why an unlit indicator is a deep orange and not a pale one. 1 for anything that is not a lens. */
  constructor(material: Material, private readonly sent = 1) { super(material, 'Backlit', 211, {}, true, true); }

  override getClassName(): string { return 'Backlit'; }
  override isCompatible(language: number): boolean { return language === GLSL_ONLY; }
  override getUniforms() { return { ubo: [{ name: 'lensSent', size: 1, type: 'float' }], fragment: 'uniform float lensSent;' }; }
  override bindForSubMesh(u: UniformBuffer): void { u.updateFloat('lensSent', this.sent); }
  override getCustomCode(shader: string) {
    return shader !== 'fragment' ? null : { CUSTOM_FRAGMENT_BEFORE_LIGHTS: 'float lensHigh=max(surfaceAlbedo.r,max(surfaceAlbedo.g,surfaceAlbedo.b)),lensLow=min(surfaceAlbedo.r,min(surfaceAlbedo.g,surfaceAlbedo.b));surfaceAlbedo*=mix(1.,lensSent,smoothstep(.4,.8,(lensHigh-lensLow)/max(lensHigh,.001)));', CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: 'vec3 pale=albedoOpacityOut.surfaceAlbedo;finalEmissive*=smoothstep(.05,.3,max(pale.r,max(pale.g,pale.b)));' };
  }
}

/**
 * Daylight inside a car, or in under its bonnet and floor. The world's light is measured in the open, but in there it has come in through a gap and bounced about:
 * dimmer, nearly the same from every side, and mostly without the colour of the ground outside. What the sky would add to a shiny dash or an alloy cover is held back and dulled the same way, because the roof hides the sky.
 */
export class Indoors extends MaterialPluginBase {
  constructor(material: Material, private readonly room: { light: number; tint: number; shine: number }) { super(material, 'Indoors', 212, {}, true, true); }

  override getClassName(): string { return 'Indoors'; }
  override isCompatible(language: number): boolean { return language === GLSL_ONLY; }
  override getUniforms() { return { ubo: [{ name: 'indoors', size: 3, type: 'vec3' }], fragment: 'uniform vec3 indoors;' }; }
  override bindForSubMesh(u: UniformBuffer): void { u.updateFloat3('indoors', this.room.light, this.room.tint, this.room.shine); }
  override getCustomCode(shader: string) {
    return shader !== 'fragment' ? null : { CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: 'vec3 roomSkin=max(surfaceAlbedo,vec3(.004)),roomLight=finalIrradiance/roomSkin,luma=vec3(.2126,.7152,.0722);finalIrradiance=mix(vec3(dot(roomLight,luma)),roomLight,indoors.y)*indoors.x*roomSkin;finalRadianceScaled=mix(vec3(dot(finalRadianceScaled,luma)),finalRadianceScaled,indoors.y)*indoors.z;' };
  }
}
