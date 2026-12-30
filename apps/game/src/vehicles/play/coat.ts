/** Four small changes to Babylon's surface shader: painting a baked car another colour, lighting a lens from behind, the light inside a cabin, and what the folded edge of a panel mirrors. */
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import type { Material } from '@babylonjs/core/Materials/material';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { Color3 } from '@babylonjs/core/Maths/math.color';

const linear = (hex: string) => Color3.FromHexString(hex).toLinearSpace();
const GLSL_ONLY = 0; // ShaderLanguage.GLSL: the game draws with WebGL 2

/** What a car's skin was baked in: its paint, the second colour above the waist line if it has one, and the dust over both. Hex. */
export interface Coat { colour: string; upper?: string; dust: string }

/** A paint job as it is written down: one colour, or the colour below the waist line and the one above it, "#b6b8bb/#1b1e42". */
export function paintjob(written: string): [below: string, above: string] {
  const [below, above] = written.toLowerCase().split('/') as [string, string?]; return [below, above ?? below];
}

type V3 = [number, number, number];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], v3 = (c: Color3): V3 => [c.r, c.g, c.b];

/**
 * How to read, from one baked point, how much of each paint is in it. The bake mixes them in straight proportion, so the point lies in the flat triangle between the two paints and the dust,
 * and each share is a dot product: with `below` for the lower paint and with `above` for the upper. With one paint the triangle is a line, and `above` is nothing.
 */
function shares(was: Color3, upper: Color3 | null, dust: Color3): { below: V3; above: V3 } {
  const u = v3(was.subtract(dust)), uu = dot(u, u); if (!upper) return { below: u.map((x) => x / uu) as V3, above: [0, 0, 0] };
  const v = v3(upper.subtract(dust)), uv = dot(u, v), vv = dot(v, v), d = uu * vv - uv * uv;
  return { below: u.map((x, i) => (x * vv - v[i]! * uv) / d) as V3, above: v.map((x, i) => (x * uu - u[i]! * uv) / d) as V3 };
}

/** New colours on baked paint. The bake holds clean paint with dust mixed over it: only the paint under the dust changes, in one colour or two. */
export class Repaint extends MaterialPluginBase {
  private readonly dust: Color3;
  private readonly read: { below: V3; above: V3 };
  private readonly change: [Color3, Color3];

  constructor(material: Material, was: Coat, now: string) {
    super(material, 'Repaint', 210, {}, true, true);
    const a = linear(was.colour), b = was.upper ? linear(was.upper) : null, [below, above] = paintjob(now);
    this.dust = linear(was.dust); this.read = shares(a, b, this.dust); this.change = [linear(below).subtract(a), b ? linear(above).subtract(b) : new Color3(0, 0, 0)];
  }

  override getClassName(): string { return 'Repaint'; }
  override isCompatible(language: number): boolean { return language === GLSL_ONLY; }
  override getUniforms() { const all = ['repaintDust', 'repaintReadA', 'repaintReadB', 'repaintA', 'repaintB']; return { ubo: all.map((name) => ({ name, size: 3, type: 'vec3' })), fragment: all.map((name) => `uniform vec3 ${name};`).join('') }; }
  override bindForSubMesh(u: UniformBuffer): void { u.updateColor3('repaintDust', this.dust); u.updateFloat3('repaintReadA', ...this.read.below); u.updateFloat3('repaintReadB', ...this.read.above); u.updateColor3('repaintA', this.change[0]); u.updateColor3('repaintB', this.change[1]); }

  override getCustomCode(shader: string) {
    return shader !== 'fragment' ? null : { CUSTOM_FRAGMENT_UPDATE_ALBEDO: 'vec3 overDust=surfaceAlbedo-repaintDust;vec2 paints=clamp(vec2(dot(overDust,repaintReadA),dot(overDust,repaintReadB)),0.,1.);paints/=max(1.,paints.x+paints.y);surfaceAlbedo=max(vec3(0.),surfaceAlbedo+paints.x*repaintA+paints.y*repaintB);' };
  }
}

/** What the shader above does to one colour, for tests: linear red, green and blue, with `null` for the upper colours of a car in one colour. */
export function repainted(c: Color3, was: [Color3, Color3 | null], dust: Color3, now: [Color3, Color3 | null]): Color3 {
  const read = shares(was[0], was[1], dust), over = v3(c.subtract(dust)), clamp = (x: number) => Math.min(1, Math.max(0, x));
  let a = clamp(dot(over, read.below)), b = clamp(dot(over, read.above)); const all = Math.max(1, a + b); a /= all; b /= all;
  const out = v3(c).map((x, i) => Math.max(0, x + a * (v3(now[0])[i]! - v3(was[0])[i]!) + (was[1] && now[1] ? b * (v3(now[1])[i]! - v3(was[1])[i]!) : 0))) as V3;
  return new Color3(...out);
}

/** Where a coloured lens in the sun starts to fill up, and where it is full: just under .76, where the film starts to wash a colour out. */
const FULL = [0.45, 0.74] as const;
/**
 * What one of the three colours of a lens gives back, for what falls on it. Each fills up by itself, so an amber lens in full sun has all the red it can show and its green goes on climbing: it turns orange,
 * as it does on film. Left to the film's own curve, which fades whatever is too bright towards white, it came out pink.
 */
export const filled = (x: number): number => (x < FULL[0] ? x : FULL[0] + (FULL[1] - FULL[0]) * (1 - Math.exp((FULL[0] - x) / (FULL[1] - FULL[0]))));
const FILLED = `vec3 lensOut=finalDiffuse;\n#ifdef REFLECTION\nlensOut+=finalIrradiance;\n#endif\nvec3 lensHeld=mix(vec3(1.),mix(lensOut,vec3(${FULL[0]})+${(FULL[1] - FULL[0]).toFixed(3)}*(1.-exp((${FULL[0]}-lensOut)/${(FULL[1] - FULL[0]).toFixed(3)})),step(${FULL[0]},lensOut))/max(lensOut,.0001),lensDeep);finalDiffuse*=lensHeld;\n#ifdef REFLECTION\nfinalIrradiance*=lensHeld;\n#endif\n`;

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
    return shader !== 'fragment' ? null : { CUSTOM_FRAGMENT_BEFORE_LIGHTS: 'float lensHigh=max(surfaceAlbedo.r,max(surfaceAlbedo.g,surfaceAlbedo.b)),lensLow=min(surfaceAlbedo.r,min(surfaceAlbedo.g,surfaceAlbedo.b)),lensDeep=smoothstep(.4,.8,(lensHigh-lensLow)/max(lensHigh,.001));surfaceAlbedo*=mix(1.,lensSent,lensDeep);', CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: `${FILLED}vec3 pale=albedoOpacityOut.surfaceAlbedo;finalEmissive*=smoothstep(.033,.2,max(pale.r,max(pale.g,pale.b)));` };
  }
}

/**
 * The share of the light that a window reflects, off both its faces and what bounces about between them, by Fresnel's own sum.
 * @param facing how squarely it is looked at: 1 straight on, 0 along the glass.
 * @param index the glass's own refractive index.
 * @param through the share of the light that one straight crossing of the pane lets by, which dims what comes back off the far face.
 */
export function paneShare(facing: number, index: number, through: number): number {
  const c = Math.max(facing, 0.02), inside = Math.sqrt(1 - (1 - c * c) / (index * index)), s = (c - index * inside) / (c + index * inside), p = (index * c - inside) / (index * c + inside);
  const t = through ** (2 / inside), both = (f: number) => f + (f * (1 - f) ** 2 * t) / (1 - f * f * t); return (both(s * s) + both(p * p)) / 2; // light swinging along the glass and across it, half of each
}

/**
 * Window glass: what is behind it, dimmed by its tint, with the sky it mirrors laid over the top. The surface shader alone multiplies the mirrored sky by how solid the pane is, so clear glass
 * showed next to none of it, and its quick sum for the angle is a third short for a window seen from the side.
 * From inside, a window mirrors the dark cabin and not the sky: `cabin` is how bright that is beside the sky.
 */
export class Pane extends MaterialPluginBase {
  constructor(material: Material, private readonly glass: { index: number; through: number; cabin: number }) { super(material, 'Pane', 214, {}, true, true); }

  override getClassName(): string { return 'Pane'; }
  override isCompatible(language: number): boolean { return language === GLSL_ONLY; }
  override getUniforms() { return { ubo: [{ name: 'paneGlass', size: 3, type: 'vec3' }], fragment: 'uniform vec3 paneGlass;' }; }
  override bindForSubMesh(u: UniformBuffer): void { u.updateFloat3('paneGlass', this.glass.index, this.glass.through, this.glass.cabin); }
  override getCustomCode(shader: string): Record<string, string> | null {
    return shader !== 'fragment' ? null : { CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: `
#if defined(REFLECTION) && defined(ALPHABLEND)
float paneC=max(NdotV,.02),paneIn=sqrt(1.-(1.-paneC*paneC)/(paneGlass.x*paneGlass.x)),paneS=(paneC-paneGlass.x*paneIn)/(paneC+paneGlass.x*paneIn),paneP=(paneGlass.x*paneC-paneIn)/(paneGlass.x*paneC+paneIn);
vec2 paneF=vec2(paneS*paneS,paneP*paneP);float paneT=pow(paneGlass.y,2./paneIn),paneAll=dot(paneF+paneF*(1.-paneF)*(1.-paneF)*paneT/(1.-paneF*paneF*paneT),vec2(.5));
float paneSolid=1.-(1.-alpha)*(1.-paneAll),paneFrom=dot(vNormalW,viewDirectionW)>0.?1.:paneGlass.z; // blending multiplies everything by how solid it is: divided out of what is mirrored
finalRadianceScaled*=paneAll/max(colorSpecularEnvironmentReflectance.g,.0001)*paneFrom/paneSolid;
#ifdef SPECULARTERM
finalSpecularScaled*=paneFrom/paneSolid;
#endif
finalDiffuse*=alpha/paneSolid;finalIrradiance*=alpha/paneSolid;finalAmbient*=alpha/paneSolid;alpha=paneSolid;
#endif
` };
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

/** Between which two values an edge starts to lose what it mirrors and has lost it all: how far the surface turns inside a dot of the screen, how much it faces the eye, and how much it looks up. */
export const HEM = { turn: [0.05, 0.25], facing: [0.3, 0.65], up: [-0.05, 0.3] } as const;
const eased = ([lo, hi]: readonly [number, number], x: number) => { const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo))); return t * t * (3 - 2 * t); };
/** The share of its reflections an edge keeps. The shader below does the same sum. */
export const kept = (turn: number, facing: number, up: number) => 1 - eased(HEM.turn, turn) * (1 - eased(HEM.facing, Math.abs(facing))) * (1 - eased(HEM.up, up));
/** How open to the sky, by its baked shade, paint has to be before the sun starts to reach it and reaches it whole, on a car with everything shut: anywhere, which leaves out the wall of a gap, and where it turns inside a dot of the screen, which dims the rolled edge above that wall. And how far down in a gap the wall loses the sky as well, and is black. */
export const GAP = { wall: [0.35, 0.8], edge: [0.75, 1], sky: [0.4, 0.85], deep: [0.1, 0.4] } as const;
/** The share of the sun that paint keeps. The shader below does the same sum. */
export const sunny = (turn: number, open: number) => Math.min(eased(GAP.wall, open), 1 - eased(HEM.turn, turn) * (1 - eased(GAP.edge, open)));
/** The share of the sky's light that paint keeps, on a car with everything shut. The shader below does the same sum. */
export const skylit = (turn: number, open: number) => Math.min(eased(GAP.deep, open), 1 - eased(HEM.turn, turn) * (1 - eased(GAP.sky, open)));
const range = (r: readonly number[]) => r.map((n) => n.toFixed(3)).join(',');
const step = (k: keyof typeof HEM, x: string) => `smoothstep(${range(HEM[k])},${x})`;

/** How far off the surface, along its normal, a car looks up the shadow that falls on it, in metres: `flat` for what faces sideways or a little up, `up` for what looks up more than that, and between which two values (of the normal's height) one passes into the other. */
export const OFF = { flat: 0.012, up: 0.024, rise: [0.3, 0.42] } as const;
/** The distance for a surface that looks up this much. The shader below does the same sum. */
export const off = (up: number) => OFF.flat + (OFF.up - OFF.flat) * eased(OFF.rise, up);
/**
 * A crease that catches the sun under a panel it nearly grazes, such as the ledge along the waist at noon, came out as a comb: the soft edge of the shadow reached over the crease to the panel above it,
 * one dot of the shadow map at a time. Looked up a finger's width off the paint, three dots of the map up close, it is clear of the panel. The narrow face under the crease of the doors leans up
 * only a little and needs the opposite: from that far out it saw past the edge of the car's own shade, and the sun came through in pale dashes. For any of the first four lights that casts a cascaded shadow.
 */
const SHADED_OFF = [0, 1, 2, 3].map((n) => `\n#if defined(SHADOWS) && defined(SHADOWCSM${n})\nfor(int i=0;i<SHADOWCSMNUM_CASCADES${n};i++){vPositionFromLight${n}[i]=lightMatrix${n}[i]*(worldPos+vec4(normalize(vNormalW)*mix(${OFF.flat.toFixed(3)},${OFF.up.toFixed(3)},smoothstep(${range(OFF.rise)},normalize(vNormalW).y)),0.));}\n#endif\n`).join('');

/**
 * The folded edge of a panel. Seen edge on, it mirrors what is just past it, and for an edge that turns down or sideways that is the dark gap beside it, not the open ground the world's
 * reflections show there. Without this every shut line and the lip of the bonnet is drawn in white dashes. An edge is where the surface turns a long way inside one dot of the screen.
 *
 * `shut` also keeps the sun out of the gaps. They are 4 mm wide, far too narrow for its shadow map, and with the sun low their walls shone in white lines down a door that was itself in the
 * shade. Only for paint, and only while everything is shut: a door that stands open shows the sun its edge and its jamb, which were baked dark.
 */
export class Hemmed extends MaterialPluginBase {
  constructor(material: Material, private readonly shut = false) { super(material, 'Hemmed', 213, {}, true, true); }

  override getClassName(): string { return 'Hemmed'; }
  override isCompatible(language: number): boolean { return language === GLSL_ONLY; }
  override getUniforms() { return { ubo: [{ name: 'hemShut', size: 1, type: 'float' }], fragment: 'uniform float hemShut;' }; }
  override bindForSubMesh(u: UniformBuffer): void { u.updateFloat('hemShut', this.shut ? 1 : 0); }
  override getCustomCode(shader: string): Record<string, string> | null {
    if (shader === 'vertex') return { CUSTOM_VERTEX_MAIN_END: SHADED_OFF };
    return shader !== 'fragment' ? null : { CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: `vec3 hemWay=normalize(vNormalW);float hemTurn=${step('turn', 'length(fwidth(hemWay))')};float hem=1.-hemTurn*(1.-${step('facing', 'abs(dot(hemWay,viewDirectionW))')})*(1.-${step('up', 'hemWay.y')});\n#ifdef REFLECTION\nfinalRadianceScaled*=hem;\n#ifdef CLEARCOAT\nclearcoatOut.finalClearCoatRadianceScaled*=hem;\n#endif\n#endif\nfloat hemOpen=aoOut.ambientOcclusionColor.r;float hemSun=1.-hemShut*max(1.-smoothstep(${range(GAP.wall)},hemOpen),hemTurn*(1.-smoothstep(${range(GAP.edge)},hemOpen)));finalDiffuse*=hemSun;\n#ifdef SPECULARTERM\nfinalSpecularScaled*=hemSun;\n#ifdef CLEARCOAT\nfinalClearCoatScaled*=hemSun;\n#endif\n#endif\n#ifdef REFLECTION\nfloat hemSky=1.-hemShut*max(1.-smoothstep(${range(GAP.deep)},hemOpen),hemTurn*(1.-smoothstep(${range(GAP.sky)},hemOpen)));finalIrradiance*=hemSky;finalRadianceScaled*=hemSky;\n#ifdef CLEARCOAT\nclearcoatOut.finalClearCoatRadianceScaled*=hemSky;\n#endif\n#endif\n` };
  }
}
