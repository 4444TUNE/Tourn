/** The coloured strip that lights a vehicle's lamps: one square for each lamp, all on one tiny picture, so switching a light costs nothing. */
import { Constants } from '@babylonjs/core/Engines/constants';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { Scene } from '@babylonjs/core/scene';
import { LAMPS, type LampState } from './lamps';

/** A lamp unlit, and lit: its lens colour, and how brightly it glows. */
export const LENS: Record<(typeof LAMPS)[number], [off: string, on: string, power: number]> = {
  headLeft: ['#c9ccd0', '#fff2dc', 9], headRight: ['#c9ccd0', '#fff2dc', 9], tailLeft: ['#4a0b09', '#ff0a02', 0.45], tailRight: ['#4a0b09', '#ff0a02', 0.45], brakeLeft: ['#4f0c0a', '#ff0a02', 1.15], brakeRight: ['#4f0c0a', '#ff0a02', 1.15],
  turnLeft: ['#6a3a08', '#ff9a00', 1.25], turnRight: ['#6a3a08', '#ff9a00', 1.25], reverse: ['#b9bcc0', '#ffffff', 5], dash: ['#101214', '#ffd9a0', 0.12],
  parkLeft: ['#c9ccd0', '#fff0d8', 0.9], parkRight: ['#c9ccd0', '#fff0d8', 0.9], plate: ['#c9ccd0', '#fff0d8', 0.9],
};
/** How brightly a full white square glows: the emissive strength of any material that wears a strip. */
export const GLOW = 10;

/** '#rrggbb' as three bytes. */
export const rgb = (hex: string): [number, number, number] => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };

/** A picture one pixel high with a hard edge between its squares. */
export function strip(scene: Scene, squares: number, put: (i: number) => [number, number, number]): RawTexture {
  const d = new Uint8Array(squares * 4);
  for (let i = 0; i < squares; i++) { const [r, g, b] = put(i); d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = b; d[i * 4 + 3] = 255; }
  return new RawTexture(d, squares, 1, Constants.TEXTUREFORMAT_RGBA, scene, false, false, Texture.NEAREST_SAMPLINGMODE);
}

const level = (s: LampState, l: (typeof LAMPS)[number]) => s[l] * (LENS[l][2] / GLOW) ** (1 / 2.2);
/**
 * The lit squares for this state of the lamps, as bytes. The squares before `first` never glow.
 * @param shared one lens does for tail and stop, as with the two-filament bulb most cars have: it brightens when the brake is on.
 */
export function glowing(s: LampState, first: number, out: Uint8Array, shared = false): Uint8Array {
  LAMPS.forEach((l, i) => { const stop = shared && (l === 'tailLeft' ? 'brakeLeft' : l === 'tailRight' ? 'brakeRight' : null), [r, g, b] = rgb(LENS[l][1]), k = Math.max(level(s, l), stop ? level(s, stop) : 0), at = (first + i) * 4; out[at] = r * k; out[at + 1] = g * k; out[at + 2] = b * k; out[at + 3] = 255; });
  return out;
}

/** Whether anything in a model wears the square of this lamp. @param uv the second texture layout of its meshes. */
export const worn = (lamp: (typeof LAMPS)[number], first: number, uv: Iterable<ArrayLike<number> | null>): boolean => {
  const squares = first + LAMPS.length, want = first + LAMPS.indexOf(lamp);
  for (const d of uv) for (let i = 0; d && i < d.length; i += 2) if (Math.floor(d[i]! * squares) === want) return true;
  return false;
};

/** The glowing strip of one vehicle. Its lamps take the squares from `first` on, in the order of LAMPS. */
export class LampStrip {
  readonly texture: RawTexture;
  private readonly bytes: Uint8Array;
  private last = '';

  constructor(scene: Scene, private readonly first: number, private readonly shared = false) {
    const squares = first + LAMPS.length; this.bytes = new Uint8Array(squares * 4); this.texture = strip(scene, squares, () => [0, 0, 0]); this.texture.gammaSpace = true;
  }

  light(s: LampState): void {
    const key = LAMPS.map((l) => s[l].toFixed(2)).join(); if (key === this.last) return; this.last = key;
    this.texture.update(glowing(s, this.first, this.bytes, this.shared));
  }

  dispose(): void { this.texture.dispose(); }
}
