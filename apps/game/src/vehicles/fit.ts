/**
 * What goes on what. Two questions: does this part suit this vehicle as it stands, and what would it take to put that
 * engine in. An engine swap is worked out from sizes and fittings, never from a list of allowed pairs, so a new engine
 * added to the catalogue can be tried in every vehicle without a line of code.
 */
import { specOf, G } from './spec';
import { headline } from './sim/engine';
import type { AdapterData, Build, Catalogue, PartData, PartSlot } from './types';

/** `later` is for a no that another part would turn into a yes. */
export interface Verdict { ok: boolean; why: string; later?: boolean }
const yes: Verdict = { ok: true, why: '' };
const no = (why: string): Verdict => ({ ok: false, why });

/** Whether a part can go on a build as it stands. */
export function fits(partId: string, build: Build, c: Catalogue): Verdict {
  const p = c.parts[partId], v = c.vehicles[build.vehicle];
  if (!p || !v) return no('Not in the catalogue');
  if (build.parts.includes(partId) || v.parts.includes(partId)) return no('Already fitted');
  const n = p.needs ?? {}, engine = c.engines[build.engine ?? v.engine]!, on = [...v.parts, ...build.parts].map((id) => c.parts[id]!);
  if (n.category && !n.category.includes(v.category)) return no(`Made for ${n.category.map(kindName).join(', ')}`);
  if (n.notCategory?.includes(v.category)) return no(`Not made for a ${kindName(v.category)}`);
  if (n.suspension && !v.axles.some((a) => a.steer && a.suspension === n.suspension)) return no(n.suspension === 'solid' ? 'Needs a live front axle' : 'Needs independent front suspension');
  if (n.fuel && engine.fuel !== n.fuel) return no(`For ${n.fuel} engines`);
  const kit = on.some((q) => q.effect.boost && q.slot !== p.slot);
  if (n.natural && (engine.boost || kit)) return no('This engine is already boosted');
  if (n.boosted && !engine.boost && !on.some((q) => q.effect.boost)) return no('Needs a boosted engine');
  if (n.transfer && !v.drive.transfer) return no('Needs a transfer case');
  const same = (a: string, b: string) => a === b || (!!c.parts[a]?.model && c.parts[a]!.model === c.parts[b]?.model);   // an alloy bar holds lights as well as a steel one
  if (n.parts?.some((id) => !build.parts.some((q) => same(q, id)))) return { ...no(`Fit ${n.parts.map((id) => c.parts[id]?.name ?? id).join(' and ')} first`), later: true };
  if (n.lift) { const lift = on.filter((q) => q.slot !== p.slot).reduce((s, q) => s + (q.effect.lift ?? 0), 0); if (lift + 1e-6 < n.lift) return { ...no(`Needs ${n.lift * 1000} mm of lift to clear the guards`), later: true }; }
  if (p.slot === 'clutch' && c.gearboxes[build.gearbox ?? v.gearbox]!.converter) return no('An automatic has no clutch to change');
  return yes;
}

const KIND: Record<string, string> = { '4wd': 'four-wheel drive', ute: 'ute', suv: 'SUV', sedan: 'sedan', 'aussie-performance': 'performance sedan', sports: 'sports car', supercar: 'supercar', truck: 'truck', motorcycle: 'motorcycle', 'dirt-bike': 'dirt bike', tow: 'tow rig' };
/** The everyday word for a category. */
export const kindName = (k: string): string => KIND[k] ?? k;

/** The same build with a part on, taking off whatever was in its place. Throws when it does not fit. */
export function fit(partId: string, build: Build, c: Catalogue): Build {
  const v = fits(partId, build, c); if (!v.ok) throw new Error(v.why);
  const slot: PartSlot = c.parts[partId]!.slot;
  const next = { ...build, parts: [...build.parts.filter((id) => c.parts[id]!.slot !== slot), partId] };
  return prune(next, c);
}

/** Take a part off, and anything that could not stay on without it. */
export function unfit(partId: string, build: Build, c: Catalogue): Build {
  return prune({ ...build, parts: build.parts.filter((id) => id !== partId) }, c);
}

function prune(build: Build, c: Catalogue): Build {
  for (;;) {
    const bad = build.parts.find((id) => !fits(id, { ...build, parts: build.parts.filter((q) => q !== id) }, c).ok);
    if (!bad) return build;
    build = { ...build, parts: build.parts.filter((id) => id !== bad) };
  }
}

/** Parts in a slot that could go on. */
export function choices(slot: PartSlot, build: Build, c: Catalogue): { id: string; part: PartData; verdict: Verdict }[] {
  return Object.entries(c.parts).filter(([, p]) => p.slot === slot).map(([id, part]) => ({ id, part, verdict: fits(id, build, c) }));
}

// ---- engine swaps ---------------------------------------------------------------------------------------------------

export type StepKind = 'labour' | 'weld' | 'part' | 'machine' | 'check';
export interface Step {
  id: string; kind: StepKind;
  /** The job, and the reason this pair needs it. */
  what: string; because: string;
  price: number; hours: number;
}
export interface SwapPlan {
  engine: string; gearbox: string;
  possible: boolean;
  /** Why it cannot be done at all. */
  blocked: string[];
  steps: Step[];
  /** Things that will bite later if left: named, never hidden. */
  warnings: string[];
  price: number; hours: number;
  /** Change in kg, and N on the front axle, against the build as it is. */
  mass: number; frontLoad: number;
  before: { kw: number; nm: number }; after: { kw: number; nm: number };
}

/** m of clear space wanted round an engine: fan, pulleys, hoses, hands. */
const ROOM = { length: 0.05, width: 0.05, height: 0.03 };
const mm = (m: number) => `${Math.round(m * 1000)} mm`;

/**
 * What it takes to put an engine in a build. gearbox: 'keep' joins it to the box that is there; 'match' brings the
 * engine's own box with it.
 */
export function swapPlan(engineId: string, build: Build, c: Catalogue, gearbox: 'keep' | 'match' = 'keep'): SwapPlan {
  const v = c.vehicles[build.vehicle]!, e = c.engines[engineId], nowId = build.engine ?? v.engine, now = c.engines[nowId]!;
  if (!e) throw new Error(`No engine called "${engineId}"`);
  const boxNow = build.gearbox ?? v.gearbox, own = Object.entries(c.gearboxes).find(([, g]) => g.bell === e.bell && g.kind !== 'bike')?.[0];
  const boxId = gearbox === 'match' && own ? own : boxNow, box = c.gearboxes[boxId]!, oldBox = c.gearboxes[boxNow]!;
  const steps: Step[] = [], blocked: string[] = [], warnings: string[] = [];
  const add = (id: string, kind: StepKind, what: string, because: string, price: number, hours: number) => { steps.push({ id, kind, what, because, price, hours }); };
  const bay = v.bay, spec = specOf(build, c), bike = spec.bike;
  if (engineId === nowId) blocked.push('That engine is already in it');
  if (bike !== (e.bell === 'unit')) blocked.push(bike ? 'A car engine will not go in a motorcycle frame' : 'A motorcycle engine carries its own gearbox and cannot drive this');
  if (gearbox === 'match' && !own) blocked.push('No gearbox in the catalogue bolts to that engine');

  add('remove', 'labour', `Drain, disconnect and lift out the ${now.name}`, 'The old engine has to come out first.', 0, bike ? 3 : 7);

  // ---- 1. physical space
  const over = { length: e.dims.length + ROOM.length - bay.length, width: e.dims.width + ROOM.width - bay.width, height: e.dims.height + ROOM.height - (bay.height + Math.max(0, spec.lift) * 0.5) };
  if (over.length > 0.22) blocked.push(`${mm(over.length)} too long for the engine bay`);
  else if (over.length > 0.09) add('firewall', 'weld', 'Set the firewall and tunnel back', `It is ${mm(over.length)} longer than the space there is.`, 1400, 22);
  else if (over.length > 0) add('radiator-move', 'weld', 'Move the radiator support forward', `It is ${mm(over.length)} longer than the space there is.`, 320, 5);
  if (over.width > 0.12) blocked.push(`${mm(over.width)} too wide between the guards`);
  else if (over.width > 0) add('accessories', 'labour', 'Move the steering shaft, battery and accessories clear', `It is ${mm(over.width)} wider than the space there is.`, 380, 6);
  if (over.height > 0.2) blocked.push(`${mm(over.height)} too tall to shut the bonnet over`);
  else if (over.height > 0.07) { add('crossmember', 'weld', 'Notch and plate the front crossmember for the sump', `It stands ${mm(over.height)} too tall.`, 260, 6); add('bonnet', 'weld', 'Raise the bonnet with a scoop', 'Dropping the sump is not enough on its own.', 480, 5); }
  else if (over.height > 0) add('crossmember', 'weld', 'Notch and plate the front crossmember for the sump', `It stands ${mm(over.height)} too tall.`, 260, 6);

  // ---- 2. mounts
  if (e.mounts !== bay.mounts) add('mounts', 'weld', 'Fabricate engine mounts', 'Its mounting points do not line up with the chassis.', e.mass > 350 ? 620 : 380, e.mass > 350 ? 9 : 6);

  // ---- 3. joining it to a gearbox
  let grew = 0;
  if (boxId !== boxNow) {
    grew = box.length - oldBox.length;
    add('gearbox', 'part', `Fit the ${box.name}`, 'It is the box that engine was built with.', box.price, 7);
    if (v.drive.transfer) add('transfer', 'part', 'Transfer case adapter and shift linkage', 'The transfer case was made to hang off the old gearbox.', 1650, 5);
    if (box.converter && !oldBox.converter) add('cooler', 'part', 'Transmission cooler and shifter', 'An automatic has to shed its own heat.', 640, 4);
  } else if (e.bell !== box.bell) {
    const plate: AdapterData | undefined = c.adapters.find((a) => a.from === e.bell && a.to === box.bell);
    grew = plate?.length ?? 0.05;
    if (plate) add('adapter', 'part', plate.name, 'The bolt patterns are different.', plate.price, plate.hours);
    else add('adapter', 'machine', 'Machine a one-off adapter plate and spigot', 'Nobody makes a plate for this pair, so it has to be drawn up and cut.', 3200, 12);
    if (!box.converter) add('clutch', 'part', 'Flywheel, clutch and release bearing to suit', 'The flywheel has to match the engine and the splines have to match the gearbox.', 1150, 3);
  }
  // ---- 4. shafts
  const moved = grew + Math.max(0, over.length) * 0.5;
  if (Math.abs(moved) > 0.012 && spec.data.drive.layout !== 'fwd') add('driveshafts', 'machine', `${moved > 0 ? 'Shorten' : 'Lengthen'} and balance the driveshafts`, `The gearbox now sits ${mm(Math.abs(moved))} ${moved > 0 ? 'further back' : 'further forward'}.`, v.drive.transfer ? 780 : 420, 3);
  add('install', 'labour', `Lower the ${e.name} in and bolt it down`, 'With everything made, it goes in for good.', 0, bike ? 3 : 7);

  // ---- 5. what it needs to run
  const after = headline(e), before = headline(now, { power: spec.power, drag: 1, boost: spec.boost, extra: spec.boostBar });
  const needs = after.kw * (e.fuel === 'diesel' ? 0.4 : 0.42);
  if (needs > spec.cooling * 1.02) {
    const more = needs / spec.cooling;
    if (more > 2.1) warnings.push(`It makes ${Math.round(needs)} kW of heat and the biggest radiator that fits sheds ${Math.round(spec.cooling * 2.1)}: expect it to run hot when worked.`);
    if (!build.parts.some((id) => c.parts[id]!.slot === 'radiator')) add('cooling', 'part', more > 1.45 ? 'Full-width radiator and fans' : 'Heavy-duty radiator', `It makes about ${Math.round(needs)} kW of heat; the standard radiator sheds ${Math.round(spec.cooling)}.`, more > 1.45 ? 1980 : 980, more > 1.45 ? 6 : 3);
  }
  if (e.fuel !== bay.fuel) add('fuel', 'part', e.fuel === 'diesel' ? 'Clean the tank; diesel lift pump, filters and return line' : 'Clean the tank; high-pressure petrol pump, lines and vapour canister', `The tank and lines were made for ${bay.fuel}.`, 860, 6);
  else if (e.loom !== bay.loom && (e.loom === 'petrol-ecu' || e.loom === 'common-rail')) add('fuel', 'part', 'High-pressure pump and return line', 'Injection needs far more fuel pressure than the old system made.', 520, 4);
  if (e.loom !== bay.loom) {
    const what = e.loom === 'mechanical-diesel' ? ['Wire the stop solenoid, glow plugs, starter and gauges', 420, 5] as const : e.loom === 'carburettor' ? ['Wire the coil, alternator and gauges', 280, 4] as const : ['Standalone engine computer, loom and sensors', 2600, 14] as const;
    add('wiring', 'part', what[0], 'The old loom cannot run it.', what[1], what[2]);
  } else add('wiring', 'labour', 'Join the engine loom and set the computer up', 'Same kind of electronics, different plugs.', 240, 4);
  if (e.boost && !build.parts.some((id) => c.parts[id]!.slot === 'intercooler')) add('intake', 'part', 'Intercooler and intake plumbing', 'A turbo engine needs its air cooled before it goes in.', 1250, 6);
  else add('intake', 'part', 'Airbox and intake pipe to suit', 'The intake is on a different side.', 260, 2);
  if (e.exhaustMm > spec.exhaustMm + 3 || e.mounts !== bay.mounts) add('exhaust', 'weld', `Make up a ${e.exhaustMm} mm exhaust`, e.exhaustMm > spec.exhaustMm + 3 ? `The old ${spec.exhaustMm} mm system would choke it.` : 'The manifolds come out in a different place.', 690, 6);

  // ---- 6. what it does to the rest of the vehicle
  const build2: Build = { ...build, engine: engineId, gearbox: boxId }, next = blocked.length ? spec : specOf(build2, c);
  const frontLoad = next.axleLoads[0]! - spec.axleLoads[0]!, share = frontLoad / spec.axleLoads[0]!;
  if (share > 0.07) warnings.push(`${Math.round(frontLoad / G)} kg more on the front wheels: it will sag, push wide and take longer to stop without heavier springs.`);
  if (share < -0.07) warnings.push(`${Math.round(-frontLoad / G)} kg off the front wheels: the nose will sit up.`);
  if (after.nm > next.boxRating) warnings.push(`${Math.round(after.nm)} N m into a gearbox built for ${Math.round(next.boxRating)}: it will wear fast and break if you are rough.`);
  const t = v.drive.transfer, driven = next.driven4.length * 2;
  const worst = after.nm * (box.converter?.multiply ?? 1) * box.ratios[0]! * v.drive.final * (t?.low ?? 1) / Math.max(2, driven);
  if (worst > next.shaft * 1.15) warnings.push(`First gear${t ? ' in low range' : ''} can put ${Math.round(worst)} N m through a half shaft rated at ${Math.round(next.shaft)}: stronger axles are worth the money.`);
  if (!next.data.brakes.abs && after.kw > before.kw * 1.5) warnings.push('Half as much power again on the standard brakes. An engineer will ask about that.');
  add('certify', 'check', 'Engineer\'s inspection and modification plate', 'In Australia an engine change like this has to be signed off (VSB 14) before it goes back on the road.', 950, 2);
  add('start', 'check', e.fuel === 'diesel' ? 'Bleed the fuel system and test start' : 'Prime the fuel system and test start', 'Check for leaks, oil pressure and charge before it moves.', 0, 1.5);

  return {
    engine: engineId, gearbox: boxId, possible: blocked.length === 0, blocked, steps, warnings,
    price: e.price + steps.reduce((s, q) => s + q.price, 0), hours: steps.reduce((s, q) => s + q.hours, 0),
    mass: next.mass - spec.mass, frontLoad, before: { kw: before.kw, nm: before.nm }, after: { kw: after.kw, nm: after.nm },
  };
}

/** Tick a step off. Steps go in order: an engine cannot be lowered on to mounts that are not there. */
export function work(plan: SwapPlan, done: string[], id: string): Verdict {
  if (!plan.possible) return no(plan.blocked[0]!);
  const at = plan.steps.findIndex((s) => s.id === id);
  if (at < 0) return no('Not part of this job');
  if (done.includes(id)) return no('Already done');
  const before = plan.steps.slice(0, at).find((s) => !done.includes(s.id));
  return before ? no(`First: ${before.what}`) : yes;
}

/** The finished conversion, once every step is ticked. The radiator, if one was part of the job, goes on as a part. */
export function complete(plan: SwapPlan, done: string[], build: Build, c: Catalogue): Build {
  const left = plan.steps.find((s) => !done.includes(s.id));
  if (!plan.possible || left) throw new Error(left ? `Still to do: ${left.what}` : plan.blocked[0]);
  const cooling = plan.steps.find((s) => s.id === 'cooling');
  const parts = cooling ? [...build.parts, cooling.price > 1500 ? 'radiator-big' : 'radiator'] : build.parts;
  return prune({ ...build, engine: plan.engine, gearbox: plan.gearbox, work: [...done], parts }, c);
}
