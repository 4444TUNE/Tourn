/** One entry of assets/textures/skies/skies.json, measured in Blender by tools/art/skies.py. */
export interface SkyEntry {
  file: string;
  sun_high_deg: number;
  sun_bearing_deg: number;
  sun_color: [number, number, number];
  /** Strength of the sun square on, in the same units as the sky picture. */
  sun_irradiance: number;
  /** What the whole sky gives a flat card on the ground, sun left out. */
  sky_on_ground: [number, number, number];
  horizon: [number, number, number];
  /** What the picture shows below its horizon: endless sunlit red dirt. */
  ground: [number, number, number];
}

export type TimeName = '07:00' | '12:00' | 'sunset' | 'night';

/** How bright a mid-grey card in the open should look at each time, where 1 is mid-grey on screen. The eye adapts, but night must still read as night. */
const FEEL: Record<TimeName, number> = { '07:00': 1.2, '12:00': 1.35, sunset: 0.9, night: 0.2 };

const luminance = ([r, g, b]: readonly [number, number, number]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const radians = (d: number) => (d * Math.PI) / 180;

/** Which way sunlight travels, as x east, y up, z south. */
export function sunTravel(sky: SkyEntry): [number, number, number] {
  const up = radians(sky.sun_high_deg);
  const from = radians(sky.sun_bearing_deg);
  return [-Math.sin(from) * Math.cos(up), -Math.sin(up), Math.cos(from) * Math.cos(up)];
}

/**
 * The one number that turns measured light into screen light: sun, sky and haze are all multiplied by it, so their balance never changes.
 * A mid-grey card lying in the open comes out at mid-grey, times how bright that hour should feel.
 */
export function exposureFor(name: TimeName, sky: SkyEntry): number {
  const onGround = luminance(sky.sun_color) * sky.sun_irradiance * Math.sin(radians(sky.sun_high_deg)) + luminance(sky.sky_on_ground);
  return (FEEL[name] * Math.PI) / onGround;
}

/** Fog density for a visibility in kilometres: contrast is down to 2% there. */
export const hazeDensity = (visibilityKm: number) => 3.9 / (visibilityKm * 1000);
