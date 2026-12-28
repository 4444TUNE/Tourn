/** One entry of assets/textures/skies/skies.json, measured in Blender by tools/art/skies.py. */
export interface SkyEntry {
  file: string;
  sun_high_deg: number;
  sun_bearing_deg: number;
  sun_color: [number, number, number];
  /** Strength of the sun square on, in the same units as the sky picture. */
  sun_irradiance: number;
  /** The sun's disc is behind cloud: it still lights things from its side, but nothing may show a bright spot of it. */
  veiled?: boolean;
  /** What the whole sky gives a flat card on the ground, sun left out. */
  sky_on_ground: [number, number, number];
  horizon: [number, number, number];
  /** What the picture shows below its horizon: endless sunlit red dirt. */
  ground: [number, number, number];
}

export type TimeName = '07:00' | '12:00' | 'cloud' | 'sunset' | 'night';

/** How bright mid-grey should look at each time, where 1 is mid-grey on screen. The eye adapts, but night must still read as night. */
const FEEL: Record<TimeName, number> = { '07:00': 1.2, '12:00': 1.2, cloud: 1.6, sunset: 1.1, night: 0.19 };

const luminance = ([r, g, b]: readonly [number, number, number]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const radians = (d: number) => (d * Math.PI) / 180;

/** Which way sunlight travels, as x east, y up, z south. */
export function sunTravel(sky: SkyEntry): [number, number, number] {
  const up = radians(sky.sun_high_deg);
  const from = radians(sky.sun_bearing_deg);
  return [-Math.sin(from) * Math.cos(up), -Math.sin(up), Math.cos(from) * Math.cos(up)];
}

/** How much the light on upright things counts against the light on the ground when setting the exposure. */
const UPRIGHT = 0.35;

/** The light on a card lying in the open, and on one standing up and facing the sun. */
export function cards(sky: SkyEntry): { flat: number; upright: number } {
  const sun = luminance(sky.sun_color) * sky.sun_irradiance, above = luminance(sky.sky_on_ground), high = radians(sky.sun_high_deg);
  return { flat: sun * Math.sin(high) + above, upright: sun * Math.cos(high) + above / 2 + (luminance(sky.ground) * Math.PI) / 2 };
}

/**
 * The one number that turns measured light into screen light: sun, sky and haze are all multiplied by it, so their balance never changes.
 * It is set the way a photographer would, for the ground and for what stands on it. By the ground alone, a car facing a low sun is bleached and its sides at noon are lost.
 */
export function exposureFor(name: TimeName, sky: SkyEntry): number {
  const { flat, upright } = cards(sky);
  return (FEEL[name] * Math.PI) / (flat ** (1 - UPRIGHT) * upright ** UPRIGHT);
}

/** Fog density for a visibility in kilometres: contrast is down to 2% there. */
export const hazeDensity = (visibilityKm: number) => 3.9 / (visibilityKm * 1000);
