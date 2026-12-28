/** What is open on one vehicle, and how far. A split tailgate only drops once the glass above it is up, and the glass only shuts once the tailgate is; of two barn doors, the one that overlaps opens first and shuts last. */
import tune from '../../data/driving.json';
import type { Way } from './look';

/** What has to be open before this can be. */
const AFTER: Record<string, string> = { tailgate: 'hatch', barn_right: 'barn_left' };
/** How far one has to be out of the other's way. */
const CLEAR = 0.45;
const ease = (t: number) => t * t * (3 - 2 * t);

export class Doors {
  /** Where each is on its way from shut, 0, to wide open, 1. */
  private readonly at = new Map<string, number>();
  private readonly want = new Map<string, boolean>();
  /** Those that shut by themselves, and in how many seconds. */
  private readonly due = new Map<string, number>();

  constructor(ways: readonly Way[]) { for (const w of ways) { this.at.set(w.id, 0); this.want.set(w.id, false); } }

  has(id: string): boolean { return this.at.has(id); }
  /** Whether it is open or on its way there. */
  opening(id: string): boolean { return this.want.get(id) ?? false; }
  /** How far open to draw it: slow to start and slow to stop. */
  share(id: string): number { return ease(this.at.get(id) ?? 0); }

  /** Open it if it is shut, shut it if it is open. @returns whether it is now opening. */
  toggle(id: string): boolean {
    if (!this.has(id)) return false;
    const open = !this.opening(id); this.want.set(id, open); this.due.delete(id);
    if (open) { const first = AFTER[id]; if (first && this.has(first)) this.want.set(first, true); }
    else for (const [then, first] of Object.entries(AFTER)) if (first === id && this.has(then)) this.want.set(then, false);
    return open;
  }

  /** Open, and shut again behind whoever just used it. */
  pass(id: string): void { if (!this.has(id)) return; this.want.set(id, true); this.due.set(id, tune.doors.stands_open_s); }

  /** Shut everything. */
  shut(): void { for (const id of this.want.keys()) this.want.set(id, false); this.due.clear(); }

  /** Once a step. Pulling away swings everything shut. */
  update(dt: number, kmh: number): void {
    if (kmh > tune.doors.shut_above_kmh) this.shut();
    for (const [id, left] of this.due) if (left > dt) this.due.set(id, left - dt); else { this.due.delete(id); this.want.set(id, false); }
    for (const [id, now] of this.at) {
      const open = this.want.get(id)!; let go = true;
      if (open) { const first = AFTER[id]; go = !first || (this.at.get(first) ?? 1) > CLEAR; }
      else for (const [then, first] of Object.entries(AFTER)) if (first === id && (this.at.get(then) ?? 0) > CLEAR) go = false;
      if (go) this.at.set(id, Math.min(1, Math.max(0, now + ((open ? 1 : -1) * dt) / tune.doors.swing_s)));
    }
  }
}
