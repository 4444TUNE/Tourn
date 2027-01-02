/** Puts the real makers' names over the catalogue's own ones. See src/data/vehicles/names.json. */
import type { Catalogue } from './types';

export interface Names {
  vehicles: Record<string, { name: string; basis: string }>;
  engines: Record<string, string>;
  gearboxes: Record<string, string>;
  /** Keyed by the two bolt patterns the plate joins: "from>to". */
  adapters: Record<string, string>;
}

/**
 * A copy of the catalogue with real names in it. Anything the names do not cover keeps its own.
 * @param c the catalogue as written, under our own names
 * @param n the real names, or null to leave it as it is
 */
export function named(c: Catalogue, n: Names | null): Catalogue {
  if (!n) return c;
  const over = <T extends { name: string }>(table: Record<string, T>, real: Record<string, string>) => Object.fromEntries(Object.entries(table).map(([id, x]) => [id, real[id] ? { ...x, name: real[id] } : x]));
  return {
    ...c,
    vehicles: Object.fromEntries(Object.entries(c.vehicles).map(([id, v]) => { const r = n.vehicles[id]; return [id, r ? { ...v, name: r.name, basis: `${r.basis}. ${v.basis}` } : v]; })),
    engines: over(c.engines, n.engines), gearboxes: over(c.gearboxes, n.gearboxes),
    adapters: c.adapters.map((a) => { const r = n.adapters[`${a.from}>${a.to}`]; return r ? { ...a, name: r } : a; }),
  };
}
