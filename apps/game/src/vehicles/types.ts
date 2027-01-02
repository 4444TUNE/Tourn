/**
 * What the vehicle catalogues hold. Every file in src/data/vehicles/ is one of these tables.
 *
 * Chassis axes, used everywhere: x to the vehicle's LEFT, y up from the ground it stands on, z forward from half way
 * along the wheelbase, in metres. The driver of an Australian-market car sits at negative x: the right-hand side.
 */

export const CATEGORIES = [
  '4wd', 'ute', 'suv', 'sedan', 'aussie-performance', 'sports', 'supercar', 'truck', 'motorcycle', 'dirt-bike', 'tow',
] as const;
/** The eleven kinds of vehicle the game is built around. */
export type Category = (typeof CATEGORIES)[number];

/** How a differential shares torque. 'lsd' locks up to preload + bias x torque; 'locker' ties both sides together. */
export interface Diff {
  kind: 'open' | 'lsd' | 'locker';
  /** N m that resists a speed difference with no drive torque on. */
  preload?: number;
  /** Share of the axle's torque that can move from the faster wheel to the slower one, 0 to 1. */
  bias?: number;
}

export interface Axle {
  /** m forward of the middle of the wheelbase. */
  z: number;
  /** m between tyre centres; 0 for a motorcycle's single wheel. */
  track: number;
  steer?: boolean;
  /** Four tyres on the axle: a truck's drive axle. */
  dual?: boolean;
  suspension: 'independent' | 'solid' | 'fork' | 'swingarm';
  /** Ride frequency of the stock vehicle on this axle, Hz: soft wagon 1.2, sports car 1.8, race car 2.5. */
  hz: number;
  /** Damping as a share of critical, [squeezing, extending]. */
  damp: [number, number];
  /** m of wheel travel up from rest to the bump stop, and down from rest to full droop. */
  bump: number;
  droop: number;
  /** Anti-roll bar strength as a multiple of the spring rate; 0 for none. */
  bar: number;
  /** m above the ground of the point the body rolls about on this axle. */
  rollCentre: number;
  /** Distance between the springs as a share of the track (solid axles; 1 for independent). */
  spread: number;
  /** Share of braking dive and drive squat carried by the links, not the springs. */
  anti: number;
  /** kg of axle, hubs and brakes, without wheels and tyres. */
  unsprung: number;
  tyre: string;
}

export interface Transfer { high: number; low: number; rating: number }

export interface Drivetrain {
  /** Which axles are driven, by index. A part-time 4WD drives the rear axle until 4WD is picked. */
  layout: 'fwd' | 'rwd' | 'awd' | 'part-time' | 'chain' | 'none';
  final: number;
  /** Share of torque to the front axle when all are driven through a centre differential. */
  frontShare?: number;
  centre?: Diff;
  front?: Diff;
  rear?: Diff;
  transfer?: Transfer;
  /** N m one half shaft takes before it is at risk. */
  shaft: number;
}

/** Points where the body itself can touch the ground, and the box it fills. */
export interface Hull {
  /** m above the ground of the lowest part between the axles. */
  belly: number;
  /** m above the ground of the bumper undersides, and how far out they are from the wheelbase middle. */
  nose: [y: number, z: number];
  tail: [y: number, z: number];
  roof: [y: number, zBack: number, zFront: number];
  halfWidth: number;
}

/** Room and fittings for an engine: what a swap has to fit into. */
export interface Bay {
  length: number; width: number; height: number;
  mounts: string;
  /** kW of heat the standard cooling pack sheds at 60 km/h on a 25 degree day. */
  coolingKw: number;
  fuel: 'petrol' | 'diesel';
  /** Engine control the standard loom suits. */
  loom: string;
  exhaustMm: number;
  /** m forward of the wheelbase middle, and above the ground, of the engine's centre. */
  at: [y: number, z: number];
}

export interface VehicleData {
  name: string;
  category: Category;
  year: number;
  blurb: string;
  /** Which Australian class of vehicle the figures are modelled on, in general terms. */
  basis: string;
  /** kg ready to drive, fluids in, nobody aboard. */
  kerb: number;
  /** Share of the kerb mass on the front axle. */
  front: number;
  /** m above the ground of the centre of gravity. */
  cg: number;
  dims: { length: number; width: number; height: number };
  axles: Axle[];
  drive: Drivetrain;
  engine: string;
  gearbox: string;
  steering: { /** Degrees at the average front wheel on full lock. */ lock: number; /** Steering wheel turns per road wheel turn. */ ratio: number };
  /** Full-pedal braking as a share of the stock weight, front share of it, and the hand brake's. */
  brakes: { g: number; bias: number; park: number; abs: boolean };
  aids: { traction: boolean; stability: boolean };
  /** m2 of drag area; downforce at the front and rear in N per (m/s) squared. */
  aero: { cda: number; down?: [number, number] };
  hull: Hull;
  bay: Bay;
  /** kg that can be towed with trailer brakes; [y, z] of the ball. */
  tow?: { kg: number; ball: [number, number] };
  /** Load carried when the class figures below were set (a truck is tested laden). */
  load?: { kg: number; at: [y: number, z: number] };
  /** Seat positions [x, y, z]; the first is the driver's. */
  seats: [number, number, number][];
  tank: number;
  /** km/h the engine is governed to: heavy vehicles in Australia are limited to 100. */
  limiter?: number;
  colours: string[];
  parts: string[];
  /** Its finished models, by asset id; `rear` is the wheel behind the front axle, where that is a different one. A vehicle without a model is drawn as a test chassis. */
  model?: { body: string; wheel: string; rear?: string };
  /** What each kind of part looks like on this vehicle, by the part's own `model`. A part with no entry here still works; it just does not show. */
  fit?: Record<string, Fitting[]>;
  /** What this class of vehicle does on dry asphalt: the range the simulation has to land in. */
  class: { to100?: [number, number]; to60?: [number, number]; stop100?: [number, number]; stop60?: [number, number]; g: [number, number]; top: [number, number] };
}

/** A finished asset bolted to a vehicle, and where its origin goes: [x left, y up, z forward], chassis axes. `turn` is degrees about those same axes, for one that stands on its side. */
export interface Fitting { asset: string; at: [number, number, number]; turn?: [number, number, number] }

export interface EngineData {
  name: string;
  layout: string;
  aspiration: 'natural' | 'turbo' | 'twin-turbo' | 'supercharged';
  fuel: 'petrol' | 'diesel';
  litres: number;
  /** kg dressed, with fluids. */
  mass: number;
  idle: number; redline: number;
  /** rpm the driver or the converter launches at. */
  launch: number;
  /** [rpm, N m] at full load and, for a boosted engine, full boost. */
  torque: [number, number][];
  /** N m of drag at the redline with the throttle shut; a truck's compression brake adds `retarder`. */
  drag: number;
  retarder?: number;
  /** kg m2, crank to clutch. */
  inertia: number;
  /** Litres per kWh at full load, litres per hour at idle. */
  bsfc: number; idleLph: number;
  boost?: { bar: number; from: number; full: number; /** Seconds to come on boost. */ lag: number; /** Share of the torque curve that boost provides. */ share: number };
  dims: { length: number; width: number; height: number };
  mounts: string; bell: string; loom: string; exhaustMm: number;
  sound: string;
  price: number;
}

export interface GearboxData {
  name: string;
  kind: 'manual' | 'auto' | 'dct' | 'amt' | 'bike';
  ratios: number[]; reverse: number;
  /** N m into the box it is built for. */
  rating: number;
  bell: string;
  efficiency: number;
  /** Seconds a change takes. */
  shift: number;
  /** Torque converter: stall rpm behind its standard engine and torque multiplication at stall. */
  converter?: { stall: number; multiply: number };
  mass: number; length: number;
  price: number;
}

export const GROUNDS = ['road', 'gravel', 'dirt', 'sand', 'mud', 'grass', 'rock'] as const;
export type GroundKind = (typeof GROUNDS)[number];

export interface TyreData {
  name: string;
  /** m: unloaded radius and tread width. */
  radius: number; width: number;
  /** kg, wheel and tyre. */
  mass: number;
  /** N/m straight down at the standard pressure. */
  stiffness: number;
  psi: number;
  /** N the grip figures are quoted at, and how fast grip falls as load passes it. */
  load: number; loadFade: number;
  /** Peak grip against each kind of ground, as a share of that ground's own figure. */
  grip: Record<GroundKind, number>;
  /** Slip at peak grip on sealed road: ratio, and degrees sideways. */
  peak: { slip: number; angle: number };
  /** m rolled before a slip change turns into force. */
  relax: number;
  /** A motorcycle tyre's crown radius, m. */
  crown?: number;
  price?: number;
}

export interface SurfaceData {
  name: string;
  kind: GroundKind;
  /** Peak grip of a reference road tyre, dry. */
  mu: number;
  /** Grip left once fully sliding, as a share of the peak. */
  slide: number;
  /** How much more slip than on asphalt it takes to reach the peak. */
  spread: number;
  /** Rolling resistance as a share of load. */
  roll: number;
  /** Share of grip lost when soaked. */
  wet: number;
  dust: number;
  /** Ground that gives way under a wheel: pressure to sink (kPa per m^n), exponent, cohesion kPa, extra drag, how fast spin digs. */
  soft?: { k: number; n: number; cohesion: number; drag: number; dig: number; max: number };
  /** Small bumps: height in m and spacing in m, and washboard corrugations. */
  rough: { height: number; every: number };
}

export type PartSlot =
  | 'engine' | 'gearbox' | 'turbo' | 'supercharger' | 'intercooler' | 'exhaust' | 'intake' | 'tune' | 'radiator' | 'clutch'
  | 'suspension' | 'tyres' | 'front-bar' | 'snorkel' | 'roof' | 'tray' | 'body' | 'diffs' | 'brakes' | 'shafts' | 'tow' | 'paint' | 'tank'
  | 'boards' | 'awning' | 'tent' | 'lights' | 'spots' | 'radio';

/** What a fitted part does to the vehicle. Everything is optional; the build step adds these up. */
export interface PartEffect {
  /** kg, and where it sits: [y, z]. */
  mass?: number; at?: [number, number];
  /** m the body goes up (or down). */
  lift?: number;
  /** Multipliers. */
  rate?: number; damp?: number; bar?: number; travel?: number;
  power?: number; drag?: number; cooling?: number; brake?: number; shaft?: number; boxRating?: number; clutch?: number;
  inertia?: number;
  /** Extra boost, bar: needs a boosted engine unless `boost` gives it one. */
  boostBar?: number;
  boost?: EngineData['boost'];
  tyre?: string;
  front?: Diff; rear?: Diff; centre?: Diff;
  /** m above the ground the engine breathes from. */
  intake?: number;
  /** m2 added to the drag area, and downforce added. */
  cda?: number; down?: [number, number];
  tank?: number;
  /** How well the front stands up to a hit, 0 to 1. */
  guard?: number;
  /** Extra high beam, as a share of what the headlamps give: how much brighter, and how much further. */
  light?: number;
  exhaustMm?: number;
}

export interface PartData {
  name: string;
  slot: PartSlot;
  price: number; hours: number;
  /** Plain words: what the player will feel. */
  does: string;
  effect: PartEffect;
  /** What the vehicle must be or have. */
  needs?: {
    category?: Category[]; notCategory?: Category[];
    suspension?: 'solid' | 'independent'; fuel?: 'petrol' | 'diesel'; boosted?: boolean; natural?: boolean;
    transfer?: boolean; tray?: boolean; parts?: string[]; lift?: number;
  };
  /** Which shape it puts on the vehicle, for the model. */
  model?: string;
}

/** Plates that join an engine to a gearbox it was never meant for. */
export interface AdapterData { from: string; to: string; name: string; price: number; hours: number; length: number }

export interface Catalogue {
  vehicles: Record<string, VehicleData>;
  engines: Record<string, EngineData>;
  gearboxes: Record<string, GearboxData>;
  tyres: Record<string, TyreData>;
  surfaces: Record<string, SurfaceData>;
  parts: Record<string, PartData>;
  adapters: AdapterData[];
}

/** What one owned vehicle is made of: its model, its fitted parts and how it is set up. Small enough to save or send. */
export interface Build {
  vehicle: string;
  parts: string[];
  /** Only when it is not the standard one. */
  engine?: string;
  gearbox?: string;
  /** Finished conversion work, by step id (fit.ts). */
  work?: string[];
  /** Its paint: one colour, or below and above the waist line, "#b6b8bb/#1b1e42". */
  colour?: string;
  psi?: number;
  /** People and gear aboard. */
  driver?: number;
  load?: { kg: number; at: [number, number] };
}
