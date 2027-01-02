/**
 * A build (model, parts, load) worked out into the numbers the simulation runs on: total mass and where it sits, how
 * it is spread over the wheels, spring rates in N/m, brake torques in N m. Nothing here knows about time or the world.
 */
import type { Axle, Build, Catalogue, Diff, Drivetrain, EngineData, Fitting, GearboxData, PartData, TyreData, VehicleData } from './types';

export const G = 9.81;
/** kg of an average driver, aboard in every class figure. */
export const DRIVER_KG = 80;

export interface WheelSpec {
  axle: number;
  /** +1 on the left, -1 on the right, 0 in the middle (a motorcycle). */
  side: number;
  /** Chassis position of the wheel centre at rest in the standard vehicle: x left, y up from the ground, z forward. */
  x: number; y: number; z: number;
  tyre: TyreData;
  /** Tyres side by side (2 on a dual). */
  count: number;
  /** m: loaded radius at rest. */
  radius: number;
  /** kg m2 about the axle, all the tyres on this hub. */
  inertia: number;
  /** N/m of the tyre itself at its standard pressure. */
  stiffness: number;
  /** N m at full pedal, and from the hand brake. */
  brake: number; park: number;
}

export interface AxleSpec {
  data: Axle;
  /** Indices of its wheels: [left, right], or one. */
  wheels: number[];
  /** kg of axle, hubs, wheels and tyres. */
  mass: number;
  /** kg m2 of a live axle rolling about its middle. */
  roll: number;
  /** N/m at each wheel, N s/m squeezing and extending, N/m of anti-roll bar. */
  rate: number; bump: number; rebound: number; bar: number;
  /** m of travel from full droop to the bump stop, and the squeeze the spring already has at full droop. */
  travel: number; preload: number;
  /** m of travel below the standard rest height. */
  droop: number;
  /** Share of drive torque when everything is driven. */
  share: number;
  diff: Diff;
}

export interface Spec {
  id: string;
  build: Build;
  data: VehicleData;
  engine: EngineData;
  gearbox: GearboxData;
  drive: Drivetrain;
  /** True for motorcycles: one wheel in line behind the other, balanced by the rider. */
  bike: boolean;
  /** kg all up, and riding on the springs. */
  mass: number; sprung: number;
  /** Chassis position of the centre of gravity: y up from the ground, z forward of the wheelbase middle. */
  cgY: number; cgZ: number;
  /** kg m2 about the centre of gravity: pitch (x), yaw (y), roll (z). */
  inertia: { x: number; y: number; z: number };
  wheelbase: number;
  wheels: WheelSpec[];
  axles: AxleSpec[];
  /** Which axles are driven in two-wheel and in four-wheel drive. */
  driven2: number[]; driven4: number[];
  centre: Diff;
  /** N on each axle, standing on level ground. */
  axleLoads: number[];
  /** Multipliers the fitted parts give. */
  power: number; engineDrag: number; cooling: number; clutch: number; flywheel: number;
  boost: EngineData['boost'] | undefined; boostBar: number;
  /** N m the shafts and the gearbox stand. */
  shaft: number; boxRating: number;
  cda: number; down: [number, number];
  /** m above the ground that water reaches the engine at. */
  intake: number;
  /** m the body sits above standard. */
  lift: number;
  tank: number;
  guard: number;
  /** High beam, times what the headlamps alone give. */
  light: number;
  exhaustMm: number;
  /** Points of the body, chassis axes, that can touch the ground. */
  contacts: { x: number; y: number; z: number; what: 'belly' | 'nose' | 'tail' | 'roof' | 'peg' }[];
  /** Ball or turntable, chassis axes. */
  ball: { y: number; z: number } | null;
  /** What the fitted parts look like, for the parts that show. */
  fitted: Fitting[];
}

/** A combined list of the parts' numbers. */
function sum(parts: PartData[]) {
  const e = { mass: 0, my: 0, mz: 0, lift: 0, rate: 1, damp: 1, bar: 1, travel: 1, power: 1, drag: 1, cooling: 1, brake: 1, shaft: 1, box: 1, clutch: 1, inertia: 1, boostBar: 0, cda: 0, downF: 0, downR: 0, tank: 0, guard: 0, light: 0 };
  for (const { effect: p } of parts) {
    const m = p.mass ?? 0;
    e.mass += m; e.my += m * (p.at?.[0] ?? 0.6); e.mz += m * (p.at?.[1] ?? 0);
    e.lift += p.lift ?? 0; e.rate *= p.rate ?? 1; e.damp *= p.damp ?? 1; e.bar *= p.bar ?? 1; e.travel *= p.travel ?? 1;
    e.power *= p.power ?? 1; e.drag *= p.drag ?? 1; e.cooling *= p.cooling ?? 1; e.brake *= p.brake ?? 1;
    e.shaft *= p.shaft ?? 1; e.box *= p.boxRating ?? 1; e.clutch *= p.clutch ?? 1; e.inertia *= p.inertia ?? 1;
    e.boostBar += p.boostBar ?? 0; e.cda += p.cda ?? 0; e.downF += p.down?.[0] ?? 0; e.downR += p.down?.[1] ?? 0;
    e.tank += p.tank ?? 0; e.guard = Math.max(e.guard, p.guard ?? 0); e.light += p.light ?? 0;
  }
  return e;
}

const get = <T>(table: Record<string, T>, id: string, what: string): T => {
  const item = table[id];
  if (!item) throw new Error(`No ${what} called "${id}"`);
  return item;
};

/** Work out a build. Throws when it names something the catalogue does not have. */
export function specOf(build: Build, c: Catalogue): Spec {
  const v = get(c.vehicles, build.vehicle, 'vehicle');
  const added = build.parts.map((id) => get(c.parts, id, 'part')), came = v.parts.map((id) => get(c.parts, id, 'part')).filter((p) => !added.some((q) => q.slot === p.slot)); // a part fitted takes the place of the one it came with
  const parts = [...came, ...added];
  const stockEngine = get(c.engines, v.engine, 'engine'), stockBox = get(c.gearboxes, v.gearbox, 'gearbox');
  const engine = get(c.engines, build.engine ?? v.engine, 'engine'), gearbox = get(c.gearboxes, build.gearbox ?? v.gearbox, 'gearbox');
  const p = sum(parts);
  const last = <K extends keyof PartData['effect']>(k: K) => parts.reduce<PartData['effect'][K]>((a, q) => q.effect[k] ?? a, undefined);
  const drive: Drivetrain = { ...v.drive, front: last('front') ?? v.drive.front, rear: last('rear') ?? v.drive.rear, centre: last('centre') ?? v.drive.centre };
  const bike = v.axles.every((a) => a.track === 0);
  const zs = v.axles.map((a) => a.z), wheelbase = bike || v.axles.length === 2 ? zs[0]! - zs[1]! : zs[0]! - (zs[1]! + zs[zs.length - 1]!) / 2;
  const tyreId = last('tyre');

  // ---- where the mass is
  const rearZ = zs.slice(1).reduce((a, b) => a + b, 0) / (zs.length - 1);
  const at = [v.bay.at[0], v.bay.at[1]] as const, driver = build.driver ?? DRIVER_KG, seat = v.seats[0]!;
  const load = build.load, boxZ = at[1] - Math.sign(at[1] || 1) * (stockEngine.dims.length / 2 + stockBox.length / 2);
  const lumps: [kg: number, y: number, z: number][] = [
    [v.kerb, v.cg, rearZ + v.front * (zs[0]! - rearZ)],
    [engine.mass - stockEngine.mass, at[0], at[1]],
    [gearbox.mass - stockBox.mass, at[0] - 0.15, boxZ],
    [p.mass, p.mass ? p.my / p.mass : 0, p.mass ? p.mz / p.mass : 0],
    [driver, seat[1] + (bike ? 0.18 : 0.1), seat[2]],
  ];
  if (load) lumps.push([load.kg, load.at[0], load.at[1]]);
  let tyreMass = 0;
  v.axles.forEach((a) => {
    const n = (a.track ? 2 : 1) * (a.dual ? 2 : 1), stock = get(c.tyres, a.tyre, 'tyre'), now = get(c.tyres, tyreId ?? a.tyre, 'tyre');
    lumps.push([(now.mass - stock.mass) * n, now.radius, a.z]);
    tyreMass += now.mass * n;
  });
  const mass = lumps.reduce((s, l) => s + l[0], 0);
  const lift = p.lift, grown = v.axles.map((a) => get(c.tyres, tyreId ?? a.tyre, 'tyre').radius - get(c.tyres, a.tyre, 'tyre').radius);
  const up = lift + grown.reduce((a, b) => a + b, 0) / grown.length;   // how far the body, and so nearly all the mass, has gone up
  const cgY = lumps.reduce((s, l) => s + l[0] * l[1], 0) / mass + up * 0.92, cgZ = lumps.reduce((s, l) => s + l[0] * l[2], 0) / mass;

  // ---- standing loads: two axles by the lever rule; a bogie shares its half evenly
  const share = (z: number) => (zs[0]! - z) / (zs[0]! - rearZ);
  const rearLoad = mass * G * share(cgZ), axleLoads = zs.map((_, i) => (i === 0 ? mass * G - rearLoad : rearLoad / (zs.length - 1)));
  // the springs were chosen for the standard vehicle with its driver (and a truck's test load): a heavier engine sags them
  const refMass = v.kerb + DRIVER_KG + (v.load?.kg ?? 0);
  const refZ = (v.kerb * lumps[0]![2] + DRIVER_KG * seat[2] + (v.load ? v.load.kg * v.load.at[1] : 0)) / refMass;
  const refRear = refMass * G * share(refZ), refLoads = zs.map((_, i) => (i === 0 ? refMass * G - refRear : refRear / (zs.length - 1)));

  // ---- wheels and axles
  const wheels: WheelSpec[] = [], axles: AxleSpec[] = [];
  const brakeAll = v.brakes.g * p.brake * refMass * G, rearAxles = zs.length - 1;
  const four = drive.layout === 'fwd' ? 1 : drive.frontShare ?? 0.5;
  v.axles.forEach((a, i) => {
    const tyre = get(c.tyres, tyreId ?? a.tyre, 'tyre'), n = a.track ? 2 : 1, count = a.dual ? 2 : 1;
    const wheelMass = tyre.mass * count, stiffness = tyre.stiffness * count;
    const radius = tyre.radius - refLoads[i]! / n / stiffness;
    const share = i === 0 ? v.brakes.bias : (1 - v.brakes.bias) / rearAxles;
    const axle: AxleSpec = {
      data: a, wheels: [], mass: a.unsprung + wheelMass * n, roll: wheelMass * 2 * (a.track / 2) ** 2 + (a.unsprung * a.track ** 2) / 14,
      rate: 0, bump: 0, rebound: 0, bar: 0, travel: 0, preload: 0, droop: 0,
      share: i === 0 ? four : (1 - four) / rearAxles, diff: (i === 0 ? drive.front : drive.rear) ?? { kind: 'open' },
    };
    const corner = (refLoads[i]! / G - a.unsprung - get(c.tyres, a.tyre, 'tyre').mass * n * count) / n;   // kg on each spring, standard vehicle
    const rate = corner * (2 * Math.PI * a.hz) ** 2, critical = 2 * Math.sqrt(rate * corner);
    axle.rate = rate * p.rate; axle.bump = critical * a.damp[0] * p.damp; axle.rebound = critical * a.damp[1] * p.damp; axle.bar = rate * a.bar * p.bar;
    axle.droop = a.droop * p.travel; axle.travel = (a.droop + a.bump) * p.travel;
    axle.preload = (corner * G) / axle.rate - axle.droop;
    for (let s = 0; s < n; s++) {
      axle.wheels.push(wheels.length);
      wheels.push({
        axle: i, side: n === 1 ? 0 : s === 0 ? 1 : -1, x: n === 1 ? 0 : (s === 0 ? 1 : -1) * a.track / 2, y: radius, z: a.z, tyre, count, radius, stiffness,
        inertia: 0.72 * wheelMass * tyre.radius ** 2 + (bike ? 0.05 : 0.15 * count),
        brake: (brakeAll * share * tyre.radius) / n, park: i === 0 && !bike ? 0 : (v.brakes.park * refMass * G * tyre.radius) / n / rearAxles,
      });
    }
    axles.push(axle);
  });
  const unsprung = axles.reduce((s, a) => s + a.mass, 0);

  // ---- how hard it is to turn, tip and roll: a car's yaw inertia is close to mass x a x b
  const a = zs[0]! - cgZ, b = cgZ - rearZ, mid = v.bay.at[1] < 0 ? 0.86 : 1;
  const inertia = bike
    ? { x: mass * 0.14 * wheelbase ** 2, y: mass * 0.11 * wheelbase ** 2, z: mass * 0.075 }
    : { x: mass * a * b * 0.96 * mid, y: mass * a * b * 1.02 * mid, z: mass * (0.36 * v.dims.width) ** 2 * (v.dims.height > 2.3 ? 1.5 : 1) };

  const all = v.axles.map((_, i) => i), rear = all.slice(1);
  const driven2 = v.drive.layout === 'none' ? [] : v.drive.layout === 'fwd' ? [0] : v.drive.layout === 'awd' ? all : rear;
  const driven4 = v.drive.layout === 'part-time' || v.drive.layout === 'awd' ? all : v.drive.layout === 'fwd' && drive.centre ? all : driven2;

  const h = v.hull, hw = h.halfWidth, contacts: Spec['contacts'] = [];
  const add = (what: Spec['contacts'][number]['what'], x: number, y: number, z: number) => { contacts.push({ what, x, y: y + up, z }); if (x) contacts.push({ what, x: -x, y: y + up, z }); };
  add('nose', hw * 0.85, h.nose[0], h.nose[1]); add('tail', hw * 0.85, h.tail[0], h.tail[1]);
  if (bike) { add('peg', hw * 0.8, h.belly + 0.05, -0.1); contacts.push({ what: 'belly', x: 0, y: h.belly + up, z: 0 }); }
  else for (const z of [zs[0]! * 0.45, 0, rearZ * 0.45]) add('belly', hw * 0.72, h.belly, z);
  add('roof', hw * 0.82, h.roof[0], h.roof[1]); add('roof', hw * 0.82, h.roof[0], h.roof[2]);

  const boost = engine.boost ?? last('boost');
  return {
    id: build.vehicle, build, data: v, engine, gearbox, drive, bike, mass, sprung: mass - unsprung, cgY, cgZ, inertia, wheelbase, wheels, axles,
    driven2, driven4, centre: drive.centre ?? { kind: drive.layout === 'part-time' ? 'locker' : 'open' }, axleLoads,
    power: p.power, engineDrag: p.drag, cooling: v.bay.coolingKw * p.cooling, clutch: p.clutch, flywheel: p.inertia,
    boost, boostBar: boost ? Math.max(0, p.boostBar) : 0,
    shaft: v.drive.shaft * p.shaft, boxRating: gearbox.rating * p.box,
    cda: v.aero.cda + p.cda, down: [(v.aero.down?.[0] ?? 0) + p.downF, (v.aero.down?.[1] ?? 0) + p.downR],
    intake: Math.max(last('intake') ?? 0, bike ? 0.6 : v.hull.nose[0] + 0.32) + up, lift, tank: v.tank + p.tank, guard: p.guard, light: 1 + p.light, exhaustMm: last('exhaustMm') ?? v.bay.exhaustMm,
    fitted: parts.flatMap((q) => (q.model && v.fit?.[q.model]) || []), contacts, ball: v.tow ? { y: v.tow.ball[0] + up, z: v.tow.ball[1] } : null,
  };
}
