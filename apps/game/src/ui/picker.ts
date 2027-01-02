/** The short list of vehicles: a slim panel at the side, never the whole screen. */
import type { Catalogue, Category } from '../vehicles/types';
import { headline } from '../vehicles/sim/engine';
import { specOf } from '../vehicles/spec';

const GROUPS: [string, Category[]][] = [['4WDs', ['4wd']], ['Utes', ['ute']], ['Road cars', ['suv', 'sedan']], ['Performance', ['aussie-performance', 'sports', 'supercar']], ['Trucks and tow', ['truck', 'tow']], ['Bikes', ['motorcycle', 'dirt-bike']]];

export class Picker {
  private readonly root = document.createElement('aside');

  /** `built` says whether a vehicle has its finished model yet: one that has not is driven in the tests, and not offered to anybody. */
  constructor(parent: HTMLElement, c: Catalogue, private readonly choose: (id: string) => void, built: (id: string) => boolean = () => true, shop?: () => void) {
    this.root.className = 'panel'; this.root.hidden = true; this.root.setAttribute('aria-label', 'Vehicles');
    const list = GROUPS.map(([name, kinds]) => {
      const rows = Object.entries(c.vehicles).filter(([id, v]) => kinds.includes(v.category) && built(id)).map(([id, v]) => {
        const s = specOf({ vehicle: id, parts: [...v.parts] }, c), top = headline(s.engine);
        return `<button type="button" data-id="${id}"><b>${v.name}</b><small>${Math.round(top.kw)} kW &nbsp;·&nbsp; ${Math.round(v.kerb).toLocaleString('en-AU')} kg</small></button>`;
      });
      return rows.length ? `<h3>${name}</h3>${rows.join('')}` : '';
    });
    this.root.innerHTML = `<header><h2>Vehicles</h2>${shop ? '<button type="button" class="link">Workshop</button>' : ''}<button type="button" class="shut" aria-label="Close">×</button></header><div class="rows">${list.join('')}</div>`;
    this.root.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button'); if (!b) return;
      if (b.dataset.id) this.choose(b.dataset.id); this.open = false; if (b.className === 'link') shop?.();
    });
    parent.append(this.root);
  }

  get open(): boolean { return !this.root.hidden; }
  set open(yes: boolean) { this.root.hidden = !yes; if (yes) { document.exitPointerLock?.(); this.root.querySelector<HTMLElement>('.now, [data-id]')?.focus(); } }

  /** Show which one the player has. */
  mark(id: string): void { for (const b of this.root.querySelectorAll<HTMLElement>('[data-id]')) b.classList.toggle('now', b.dataset.id === id); }
}
