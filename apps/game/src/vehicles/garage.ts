/** What the player has done to each of their vehicles: kept between visits, and never trusted when it is read back. */
import { fits, unfit } from './fit';
import type { Build, Catalogue } from './types';

const KEY = 'tourn.builds';
const PAINT = /^#[0-9a-f]{6}(\/#[0-9a-f]{6})?$/i;

/** Somewhere to write a line of text: the browser's own store, or a plain object in a test. */
export interface Store { getItem(key: string): string | null; setItem(key: string, text: string): void }

export class Garage {
  private readonly builds = new Map<string, Build>();

  constructor(private readonly c: Catalogue, private readonly store: Store | null) {
    let saved: unknown = null; try { saved = JSON.parse(store?.getItem(KEY) ?? 'null'); } catch { /* not ours, or cut short: start with standard vehicles */ }
    if (saved && typeof saved === 'object') for (const [id, was] of Object.entries(saved)) { const b = this.sound(id, was); if (b) this.builds.set(id, b); }
  }

  /** A vehicle the way the player left it, or as it left the factory. */
  get(id: string): Build { const b = this.builds.get(id); return b ? { ...b, parts: [...b.parts] } : { vehicle: id, parts: [...this.c.vehicles[id]!.parts] }; }

  put(build: Build): void {
    this.builds.set(build.vehicle, { ...build, parts: [...build.parts] });
    try { this.store?.setItem(KEY, JSON.stringify(Object.fromEntries(this.builds))); } catch { /* private window or a full disk: it still lasts until the page is shut */ }
  }

  /** Only what the catalogue knows and what still goes together. */
  private sound(id: string, was: unknown): Build | null {
    const v = Object.hasOwn(this.c.vehicles, id) ? this.c.vehicles[id]! : null, w = was as Partial<Build> | null; if (!v || !w || !Array.isArray(w.parts)) return null;
    let b: Build = { vehicle: id, parts: w.parts.filter((p): p is string => typeof p === 'string' && Object.hasOwn(this.c.parts, p)) };
    b.parts = b.parts.filter((p, i) => b.parts.findIndex((q) => this.c.parts[q]!.slot === this.c.parts[p]!.slot) === i);
    for (const p of [...b.parts]) if (b.parts.includes(p) && !v.parts.includes(p) && !fits(p, { ...b, parts: b.parts.filter((q) => q !== p) }, this.c).ok) b = unfit(p, b, this.c);
    if (typeof w.colour === 'string' && PAINT.test(w.colour)) b.colour = w.colour;
    return b;
  }
}
