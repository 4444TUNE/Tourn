/**
 * What a hard life does to a vehicle: knocks bend panels, crack lights and hole radiators; bottoming out blows shocks;
 * too much torque through a half shaft snaps it; too much heat cooks the engine. Each worn part then takes something
 * away from the drive through the vehicle's `condition`. Panels are bent by whoever draws the body, from `dents`.
 *
 * Directions are chassis axes: x left, y up, z forward. Parts run from 0 (as new) to 1 (wrecked).
 */
import tune from '../../data/vehicles/damage.json';
import type { Vehicle } from './vehicle';

export type Zone = 'front' | 'rear' | 'left' | 'right' | 'roof' | 'under';
export type Point = [x: number, y: number, z: number];
export interface Dent { at: Point; push: Point; radius: number; depth: number }
/** Everything that can go wrong with it. Plain data: this is what a save holds. */
export interface Wear {
  body: number; radiator: number; steering: number; /** 1 pulls left, -1 right. */ pull: number;
  lights: { frontLeft: number; frontRight: number; rearLeft: number; rearRight: number };
  windscreen: number; sump: number; /** Share of the oil left. */ oil: number;
  engine: number; gearbox: number; clutch: number;
  shock: number[]; rim: number[]; shaft: number[]; flat: boolean[];
  dents: Dent[];
}
export interface Fault { part: string; level: number; grade: 'scuffed' | 'damaged' | 'wrecked' }
export interface Repair { id: string; name: string; price: number }

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** The word for how bad a part is. */
export const grade = (v: number): Fault['grade'] | 'fine' => (v >= 0.7 ? 'wrecked' : v >= 0.35 ? 'damaged' : v > 0.05 ? 'scuffed' : 'fine');

/** Which face took a hit, from the way it was pushed. */
export function zoneOf([x, y, z]: Point): Zone {
  if (y < -0.6) return 'roof';
  if (y > 0.6) return 'under';
  if (Math.abs(z) >= Math.abs(x)) return z < 0 ? 'front' : 'rear';
  return x < 0 ? 'left' : 'right';
}

const fresh = (wheels: number): Wear => ({
  body: 0, radiator: 0, steering: 0, pull: 0, lights: { frontLeft: 0, frontRight: 0, rearLeft: 0, rearRight: 0 }, windscreen: 0, sump: 0, oil: 1, engine: 0, gearbox: 0, clutch: 0,
  shock: Array(wheels).fill(0) as number[], rim: Array(wheels).fill(0) as number[], shaft: Array(wheels).fill(0) as number[], flat: Array(wheels).fill(false) as boolean[], dents: [],
});
const STEPS = [0.35, 0.7];

export class Damage {
  wear: Wear;
  /** Goes up whenever the panels change shape, so the drawn body knows to follow. */
  shape = 0;
  /** Things worth telling the driver, oldest first. Read and empty it. */
  readonly news: string[] = [];

  /** @param random 0 to 1, for punctures; pass a repeatable one in tests. */
  constructor(private readonly v: Vehicle, private readonly random: () => number = Math.random, saved?: Wear) {
    this.wear = saved ? structuredClone(saved) : fresh(v.wheels.length);
    this.apply();
  }

  private bump(now: number, more: number, say?: (level: number) => string): number {
    const after = clamp01(now + more);
    if (say && STEPS.some((s) => now < s && after >= s)) this.news.push(say(after));
    return after;
  }
  private wheelName(i: number): string {
    const s = this.v.spec, w = s.wheels[i]!, end = w.axle === 0 ? 'front' : 'rear';
    return s.bike ? end : `${w.side > 0 ? 'left' : 'right'} ${end}`;
  }

  /**
   * Something struck the body.
   * @param at where, chassis axes. @param push which way it was shoved, a unit vector. @param speed m/s into it.
   */
  hit(at: Point, push: Point, speed: number): Zone | null {
    const zone = zoneOf(push), guard = zone === 'front' ? 1 - 0.8 * this.v.spec.guard : 1, over = (speed - tune.hit.from) * guard;
    if (over <= 0) return null;
    const k = over / tune.hit.wreck, w = this.wear, half = this.v.spec.data.hull.halfWidth, zF = this.v.spec.axles[0]!.data.z, x = at[0];
    const near = (side: number) => Math.max(0, 1 - Math.abs(x - side * half * 0.65) / (half * 0.95));
    w.body = this.bump(w.body, k * tune.hit.body * (zone === 'roof' ? 2 : 1), (l) => (l >= 0.7 ? 'Body wrecked' : 'Panels badly bent'));
    if (zone === 'front') {
      w.radiator = this.bump(w.radiator, k * 1.1, (l) => (l >= 0.7 ? 'Radiator smashed: it will boil fast' : 'Radiator holed: it will run hot'));
      w.lights.frontLeft = this.bump(w.lights.frontLeft, k * 2.2 * near(1), () => 'Left headlight broken');
      w.lights.frontRight = this.bump(w.lights.frontRight, k * 2.2 * near(-1), () => 'Right headlight broken');
      if (Math.abs(x) > half * 0.38) this.bend(k * 0.7, x > 0 ? 1 : -1);
    } else if (zone === 'rear') {
      w.lights.rearLeft = this.bump(w.lights.rearLeft, k * 2.2 * near(1), () => 'Left tail light broken');
      w.lights.rearRight = this.bump(w.lights.rearRight, k * 2.2 * near(-1), () => 'Right tail light broken');
    } else if (zone === 'left' || zone === 'right') {
      if (Math.abs(at[2] - zF) < 0.6) this.bend(k * 0.9, zone === 'left' ? 1 : -1);
    } else if (zone === 'roof') w.windscreen = this.bump(w.windscreen, k * 1.6, (l) => (l >= 0.7 ? 'Windscreen caved in' : 'Windscreen cracked'));
    else if (at[2] > 0) w.sump = this.bump(w.sump, k * 0.9, (l) => (l >= 0.7 ? 'Sump split: losing oil fast' : 'Sump dented: weeping oil'));
    if (zone !== 'under') {
      const d = tune.dent;
      w.dents.push({ at: [...at], push: [...push], radius: d.wide + d.wider * over, depth: Math.min(d.deepest, d.deep * over) });
      if (w.dents.length > d.keep) w.dents.shift();
      this.shape++;
    }
    this.apply();
    return zone;
  }

  private bend(more: number, side: number): void {
    const w = this.wear; if (w.pull === 0) w.pull = side;
    w.steering = this.bump(w.steering, more, () => `Steering bent: it pulls ${w.pull > 0 ? 'left' : 'right'}`);
  }

  /** A tyre ran square into something hard. */
  strike(i: number, speed: number): void {
    const over = speed - tune.rim.from, w = this.wear; if (over <= 0) return;
    w.rim[i] = this.bump(w.rim[i]!, over / tune.rim.wreck, () => `Bent rim, ${this.wheelName(i)}`);
    if (!w.flat[i] && this.random() < Math.min(0.9, over * tune.rim.puncture)) { w.flat[i] = true; this.news.push(`Flat tyre, ${this.wheelName(i)}`); }
    this.apply();
  }

  /** Once a frame, after the vehicle has stepped: strain, heat and hard landings. */
  tick(dt: number): void {
    const v = this.v, s = v.spec, w = this.wear; let changed = false;
    if (v.scraped > 0) { if (v.scraped > tune.hit.from) this.hit([0, 0.3, s.axles[0]!.data.z * 0.5], v.up.y > 0.3 ? [0, 1, 0] : [0, -1, 0], v.scraped); v.scraped = 0; }
    for (let i = 0; i < v.wheels.length; i++) {
      const q = v.wheels[i]!, over = q.bottomed - tune.shock.from;
      if (over > 0) { w.shock[i] = this.bump(w.shock[i]!, (over / tune.shock.wreck) * 0.6, (l) => (l >= 0.7 ? `Shock blown, ${this.wheelName(i)}` : `Shock bent, ${this.wheelName(i)}`)); changed = true; }
      // a half shaft carries what the tyre pushes back with, never more than the axle was given
      const given = Math.abs(v.axleTorque[q.spec.axle]!), load = v.condition.shaft[i] ? Math.min(given, Math.abs(q.drive) * q.spec.radius) / s.shaft : 0;
      if (load > tune.shaft.from) {
        w.shaft[i] = clamp01(w.shaft[i]! + (load - tune.shaft.from) * tune.shaft.rate * dt);
        if (w.shaft[i]! >= 1) { this.news.push(s.bike ? 'Snapped chain' : `Snapped axle, ${this.wheelName(i)}`); changed = true; }
      }
    }
    const strain = Math.abs(v.inputTorque) / s.boxRating;
    if (strain > tune.gearbox.from) { w.gearbox = this.bump(w.gearbox, (strain - tune.gearbox.from) * tune.gearbox.rate * dt, (l) => (l >= 0.7 ? 'Gearbox grinding badly' : 'Gearbox getting noisy')); changed = true; }
    if (v.clutchHeat > tune.clutch.from) { w.clutch = this.bump(w.clutch, (v.clutchHeat - tune.clutch.from) * tune.clutch.rate * dt, () => 'You can smell the clutch'); changed = true; }
    if (v.running && v.temp > tune.heat.from) {
      w.engine = this.bump(w.engine, (v.temp - tune.heat.from) * tune.heat.rate * dt, (l) => (l >= 0.7 ? 'Engine badly cooked' : 'Engine overheating: back off or stop'));
      if (v.temp > tune.heat.seize) { w.engine = 1; this.news.push('Engine cooked'); }
      changed = true;
    }
    if (v.running && w.sump > 0.05 && w.oil > 0) { w.oil = Math.max(0, w.oil - w.sump * tune.sump_leak * dt); if (w.oil === 0) { w.engine = 1; changed = true; this.news.push('No oil: the engine has seized'); } }
    if (changed) this.apply();
  }

  /** Hand what is left to the simulation. */
  apply(): void {
    const w = this.wear, c = this.v.condition;
    c.cooling = 1 - tune.radiator_loss * w.radiator; c.pull = w.pull * w.steering * tune.pull;
    c.power = (1 - 0.55 * w.engine) * (1 - tune.gearbox.loss * w.gearbox) * (1 - 0.3 * w.clutch); c.brakes = 1;
    w.shock.forEach((s, i) => { c.damper[i] = 1 - tune.shock.damping * s; c.sag[i] = tune.shock.sag * s; });
    w.shaft.forEach((s, i) => { c.shaft[i] = s < 1; });
    w.flat.forEach((f, i) => { this.v.wheels[i]!.flat = f; });
    if (w.engine >= 1) this.v.running = false;
  }

  /** Condition out of 100, worst part counting most. */
  get percent(): number {
    const w = this.wear, all = [w.body, w.radiator, w.steering, ...Object.values(w.lights), w.windscreen, w.sump, w.engine, w.gearbox, w.clutch, ...w.shock, ...w.rim, ...w.shaft];
    return Math.round(100 * (1 - 0.6 * Math.max(...all) - 0.4 * (all.reduce((a, b) => a + b, 0) / all.length)));
  }

  /** What is wrong, worst first. */
  faults(): Fault[] {
    const w = this.wear, out: [string, number][] = [['Engine', w.engine], ['Gearbox', w.gearbox], ['Clutch', w.clutch], ['Radiator', w.radiator], ['Sump', w.sump], ['Steering', w.steering], ['Windscreen', w.windscreen], ['Lights', Math.max(...Object.values(w.lights))], ['Panels', w.body]];
    const each = (what: string, list: number[]) => list.forEach((l, i) => out.push([`${what}, ${this.wheelName(i)}`, l]));
    each('Shock', w.shock); each('Rim', w.rim); each(this.v.spec.bike ? 'Chain' : 'Axle', w.shaft); w.flat.forEach((f, i) => { if (f) out.push([`Tyre, ${this.wheelName(i)}`, 1]); });
    return out.filter(([, l]) => l > 0.05).sort((a, b) => b[1] - a[1]).map(([part, level]) => ({ part, level, grade: grade(level) as Fault['grade'] }));
  }

  /** The workshop's list: only what is wrong. */
  repairs(): Repair[] {
    const w = this.wear, r = tune.repair, out: Repair[] = [], add = (id: string, name: string, price: number) => out.push({ id, name, price: Math.round(price) });
    const count = (list: number[]) => list.filter((l) => l > 0.03).length, lights = count(Object.values(w.lights)), flats = w.flat.filter(Boolean).length;
    if (w.body > 0.03 || w.dents.length) add('body', 'Beat out the panels, fill and paint', r.body * Math.max(0.15, w.body));
    if (w.radiator > 0.03) add('radiator', w.radiator >= 0.7 ? 'New radiator' : 'Solder the radiator', r.radiator * (w.radiator >= 0.7 ? 1 : 0.45));
    if (w.steering > 0.03) add('steering', 'Straighten the tie rod and align the front end', r.steering * (1 + w.steering));
    if (lights) add('lights', lights > 1 ? `Replace ${lights} lights` : 'Replace a light', r.light * lights);
    if (w.windscreen > 0.03) add('windscreen', 'New windscreen', r.windscreen);
    if (w.sump > 0.03 || w.oil < 1) add('sump', 'Weld the sump and fill it with oil', r.sump);
    if (w.engine > 0.03) add('engine', w.engine >= 0.7 ? 'Rebuild the engine' : 'Head gasket and hoses', r.engine * (w.engine >= 0.7 ? 1 : 0.3));
    if (w.gearbox > 0.03) add('gearbox', 'Rebuild the gearbox', r.gearbox * Math.max(0.25, w.gearbox));
    if (w.clutch > 0.03) add('clutch', 'New clutch', r.clutch);
    const sh = count(w.shock), ri = count(w.rim), ax = count(w.shaft);
    if (sh) add('shocks', sh > 1 ? `Replace ${sh} shocks` : 'Replace a shock', r.shock * sh);
    if (ri || flats) add('wheels', 'Straighten or replace rims and mend tyres', r.rim * Math.max(ri, flats));
    if (ax) add('shafts', ax > 1 ? `Replace ${ax} axles` : 'Replace an axle', r.shaft * ax);
    return out;
  }

  /** Do one job from the list. */
  repair(id: string): void {
    const w = this.wear, none = fresh(w.shock.length);
    if (id === 'body') { w.body = 0; w.dents = []; this.shape++; }
    else if (id === 'steering') { w.steering = 0; w.pull = 0; }
    else if (id === 'lights') w.lights = none.lights;
    else if (id === 'sump') { w.sump = 0; w.oil = 1; }
    else if (id === 'shocks') w.shock = none.shock;
    else if (id === 'wheels') { w.rim = none.rim; w.flat = none.flat; }
    else if (id === 'shafts') w.shaft = none.shaft;
    else if (id === 'radiator' || id === 'windscreen' || id === 'engine' || id === 'gearbox' || id === 'clutch') w[id] = 0;
    else throw new Error(`No repair called "${id}"`);
    this.apply();
  }
}

/** How far a point of a panel has been pushed in by the dents, written into `out`. Deepest in the middle, nothing at the rim. */
export function dented(x: number, y: number, z: number, dents: readonly Dent[], out: Point): boolean {
  out[0] = x; out[1] = y; out[2] = z; let moved = false;
  for (const d of dents) {
    const r = Math.hypot(x - d.at[0], y - d.at[1], z - d.at[2]) / d.radius; if (r >= 1) continue;
    const k = d.depth * (1 - r * r) ** 2 * (1 + 0.35 * Math.sin(17 * x + 23 * y + 13 * z));   // creased, not smooth
    out[0] += d.push[0] * k; out[1] += d.push[1] * k; out[2] += d.push[2] * k; moved = true;
  }
  return moved;
}
