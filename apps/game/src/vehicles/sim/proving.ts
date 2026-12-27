/**
 * Every vehicle's day at the proving ground: the same runs on asphalt, gravel, sand and the off-road course. The tests
 * hold these results to what each class of vehicle should do, and the report prints them.
 */
import testGround from '../../data/test-ground.json';
import { TestGround, type TestGroundData } from '../../world/testground';
import { specOf } from '../spec';
import type { Build, Catalogue } from '../types';
import { corner, cross, sprint, stop, ready, type Crossing } from './bench';
import { steerTo } from './driver';
import { level } from './ground';
import type { Vehicle } from './vehicle';

const DT = 1 / 60;
export const COURSE = testGround as unknown as TestGroundData;

/** A build as it is tested: a truck carries its test load. */
export const asTested = (id: string, c: Catalogue, more: Partial<Build> = {}): Build => {
  const load = c.vehicles[id]!.load; return { vehicle: id, parts: [], ...(load ? { load } : {}), ...more };
};

export interface Hard { to60: number | null; to100: number | null; top: number; stop60: number; stop100: number; g: number; lean: number; tipped: boolean }
/** Flat out, hard on the brakes and round a skid pan, on level ground of one kind. */
export function onHard(build: Build, c: Catalogue, surface: string, set?: (v: Vehicle) => void): Hard {
  const s = specOf(build, c), g = level(c.surfaces[surface]!), road = c.surfaces[surface]!.kind === 'road';
  const run = sprint(s, g, [60, 100], 59, set), top = road ? sprint(s, g, [], 110, set).top : run.top, bend = corner(s, g, road ? 60 : 45, set);
  return { to60: run.to[60]!, to100: run.to[100]!, top, stop60: stop(s, g, 60, set).metres, stop100: stop(s, g, 100, set).metres, g: bend.g, lean: bend.lean, tipped: bend.tipped };
}

export interface Soft { /** km/h after three and ten seconds from rest, flat out. */ at3: number; at10: number; /** m the driven wheels are buried. */ buried: number; bogged: boolean }
/** Pull away in deep dry sand. */
export function inSand(build: Build, c: Catalogue, set?: (v: Vehicle) => void): Soft {
  const g = level(c.surfaces['sand']!), v = ready(specOf(build, c), g); set?.(v); let at3 = 0;
  for (let i = 0; i < 600; i++) { v.controls.throttle = 1; v.controls.steer = steerTo(v, 0, v.pos.z + 12 + v.speed); v.step(DT, g); if (i === 179) at3 = v.kmh; }
  const buried = Math.max(...v.driven().flatMap((a) => v.spec.axles[a]!.wheels.map((i) => v.wheels[i]!.sink)));
  return { at3, at10: v.speed * 3.6, buried, bogged: v.speed < 1.2 };
}

/** km/h a careful driver takes each obstacle at. */
const PACE: Record<string, number> = { moguls: 6, ruts: 6, slope: 9, hill: 14, steps: 6, ford: 9 };
/** Each obstacle of the off-road course, in four-wheel drive and low range where there is one. */
export function offRoad(build: Build, c: Catalogue, only?: string[]): Record<string, Crossing> {
  const s = specOf(build, c), g = new TestGround(COURSE, c.surfaces), out: Record<string, Crossing> = {};
  for (const f of COURSE.features) {
    if (only && !only.includes(f.id)) continue;
    const low = f.kind !== 'ford' && !!s.drive.transfer;
    out[f.id] = cross(s, g, [f.rect[0] - 7, (f.rect[1] + f.rect[3]) / 2], f.rect[2] + 3, PACE[f.kind]!, (v) => { v.transfer(s.driven4.length > s.driven2.length || s.drive.layout === 'awd', low); v.drive.lockFront = v.drive.lockRear = true; }, 75);
  }
  return out;
}
