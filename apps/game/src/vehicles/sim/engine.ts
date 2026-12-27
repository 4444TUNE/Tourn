/** The engine: torque from a curve, boost that takes time to arrive, a throttle-shut drag, a limiter and an idle. */
import type { EngineData } from '../types';

export const RPM = 60 / (2 * Math.PI);

/** Straight-line reading of a [rpm, N m] table; flat to zero past its ends. */
export function read(table: [number, number][], rpm: number): number {
  const n = table.length, first = table[0]!;
  if (rpm <= first[0]) return (first[1] * Math.max(0, rpm)) / first[0];
  for (let i = 1; i < n; i++) {
    const b = table[i]!;
    if (rpm <= b[0]) { const a = table[i - 1]!; return a[1] + ((b[1] - a[1]) * (rpm - a[0])) / (b[0] - a[0]); }
  }
  return 0;
}

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Share of full boost the engine can hold at these revs, 0 to 1. */
export function boostAt(b: NonNullable<EngineData['boost']>, rpm: number): number { return smooth(b.from, b.full, rpm); }

export interface Tune { power: number; drag: number; boost: EngineData['boost'] | undefined; /** Extra bar over standard. */ extra: number }

/**
 * Torque at full load with the boost there is now. The curve in the catalogue already includes boost for a boosted
 * engine; until the turbo has caught up, the part of it that boost provides is missing. A kit fitted to an engine that
 * breathed on its own adds its share on top.
 */
export function fullLoad(e: EngineData, rpm: number, boost: number, tune: Tune): number {
  let t = read(e.torque, rpm) * tune.power;
  const b = tune.boost;
  if (b) {
    if (e.boost) {
      const want = boostAt(b, rpm);
      t *= 1 - b.share * Math.max(0, want - boost);
      t *= 1 + (tune.extra / Math.max(0.2, b.bar)) * b.share * boost;
    } else t *= 1 + b.share * boost + (tune.extra / Math.max(0.2, b.bar)) * b.share * boost;
  }
  return t;
}

/** N m the engine holds back with at these revs and throttle: friction and pumping, plus a truck's compression brake. */
export function engineDrag(e: EngineData, rpm: number, throttle: number, retard: number, tune: Tune): number {
  const x = rpm / e.redline;
  const own = e.drag * tune.drag * (0.25 + 0.75 * x) * (1 - throttle);
  return own + (retard > 0 && rpm > e.idle * 1.4 ? (e.retarder ?? 0) * retard * Math.min(1, x * 1.2) : 0);
}

/** Highest power on the curve, kW, and the most torque, N m. */
export function headline(e: EngineData, tune?: Tune): { kw: number; nm: number; kwAt: number; nmAt: number } {
  const plain: Tune = tune ?? { power: 1, drag: 1, boost: e.boost, extra: 0 };
  let kw = 0, nm = 0, kwAt = 0, nmAt = 0;
  for (let rpm = e.idle; rpm <= e.redline; rpm += 50) {
    const t = fullLoad(e, rpm, plain.boost ? boostAt(plain.boost, rpm) : 0, plain), p = (t * rpm) / RPM / 1000;
    if (p > kw) { kw = p; kwAt = rpm; }
    if (t > nm) { nm = t; nmAt = rpm; }
  }
  return { kw, nm, kwAt, nmAt };
}
