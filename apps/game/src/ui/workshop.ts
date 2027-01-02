/** The workshop: what can go on the vehicle you are in, one short list at a time, at the side of the screen so you can watch it go on. */
import paints from '../data/vehicles/paints.json';
import { fit, fits, unfit } from '../vehicles/fit';
import { headline } from '../vehicles/sim/engine';
import { specOf } from '../vehicles/spec';
import type { Build, Catalogue, PartSlot } from '../vehicles/types';

/** The jobs, and the order things are listed in each. */
const JOBS: [string, PartSlot[]][] = [
  ['Touring', ['front-bar', 'spots', 'roof', 'tent', 'awning', 'boards', 'lights', 'radio', 'snorkel', 'tray', 'tank', 'tow']],
  ['Tyres, lift', ['tyres', 'suspension', 'body', 'brakes']],
  ['Engine', ['tune', 'intake', 'exhaust', 'turbo', 'supercharger', 'intercooler', 'radiator']],
  ['Diffs', ['diffs', 'shafts', 'clutch', 'gearbox']],
];
const PAINT = 'Paint';
const dollars = (n: number): string => '$' + n.toLocaleString('en-AU');

/** One line of the list. `on` is fitted already; `why` says what has to go on first. */
export interface Offer { id: string; name: string; does: string; price: number; on: boolean; ok: boolean; why: string }

/** What to offer for a job. A part that has a shape of its own is only offered when this vehicle can show it. */
export function offers(slots: readonly PartSlot[], build: Build, c: Catalogue, shown: (vehicle: string, model: string) => boolean): Offer[] {
  const came = c.vehicles[build.vehicle]!.parts, out: Offer[] = [];
  for (const slot of slots) for (const [id, p] of Object.entries(c.parts)) {
    if (p.slot !== slot || came.includes(id) || (p.model && !shown(build.vehicle, p.model))) continue;
    const on = build.parts.includes(id), v = on ? { ok: true, why: '', later: false } : fits(id, build, c);
    if (on || v.ok || v.later) out.push({ id, name: p.name, does: p.does, price: p.price, on, ok: v.ok, why: v.why });
  }
  return out;
}

export class Workshop {
  private readonly root = document.createElement('aside');
  private build: Build | null = null;
  private job = JOBS[0]![0];

  /** @param done called with the build after every change, and the part that went on, if one did */
  constructor(parent: HTMLElement, private readonly c: Catalogue, private readonly shown: (vehicle: string, model: string) => boolean, private readonly done: (b: Build, on?: string) => void, private readonly left: () => void = () => {}) {
    const tabs = [...JOBS.map(([n]) => n), PAINT].map((n) => `<button type="button" data-job="${n}">${n}</button>`).join('');
    this.root.className = 'panel shop'; this.root.hidden = true; this.root.setAttribute('aria-label', 'Workshop');
    this.root.innerHTML = `<header><h2></h2><button type="button" class="shut" aria-label="Close">×</button></header><nav>${tabs}</nav><div class="rows"></div><footer></footer>`;
    this.root.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button'); if (!b || !this.build) return;
      const { part, job, paint } = b.dataset;
      if (b.classList.contains('shut')) this.close();
      else if (job) { this.job = job; this.draw(); this.find('.rows').scrollTop = 0; }
      else if (paint) this.change({ ...this.build, colour: paint });
      else if (part) this.change(this.build.parts.includes(part) ? unfit(part, this.build, this.c) : fit(part, this.build, this.c), this.build.parts.includes(part) ? undefined : part);
    });
    parent.append(this.root);
  }

  get open(): boolean { return !this.root.hidden; }
  /** How much of the left of the screen it covers, in points. */
  get covers(): number { return this.open ? this.root.getBoundingClientRect().right : 0; }

  /** Roll a vehicle in. */
  show(build: Build): void {
    this.build = build; this.root.hidden = false; document.exitPointerLock?.(); this.draw();
    this.root.querySelector<HTMLElement>('.rows button:not(:disabled)')?.focus();
  }

  close(): void { if (!this.open) return; this.root.hidden = true; this.left(); }

  private find(q: string): HTMLElement { return this.root.querySelector<HTMLElement>(q)!; }

  private change(b: Build, on?: string): void { this.build = b; this.done(b, on); this.draw(); }

  private draw(): void {
    const b = this.build!, v = this.c.vehicles[b.vehicle]!, s = specOf(b, this.c), held = (document.activeElement as HTMLElement | null)?.dataset;
    this.find('h2').textContent = v.name;
    for (const t of this.root.querySelectorAll<HTMLElement>('[data-job]')) { const now = t.dataset.job === this.job; t.classList.toggle('now', now); t.setAttribute('aria-pressed', String(now)); }
    this.find('.rows').innerHTML = this.job === PAINT ? this.paints(b) : this.parts(b);
    if (held?.part) this.root.querySelector<HTMLElement>(`[data-part="${held.part}"]`)?.focus();
    else if (held?.paint) this.root.querySelector<HTMLElement>(`[data-paint="${held.paint}"]`)?.focus();
    const gear = b.parts.filter((p) => !v.parts.includes(p)).reduce((sum, p) => sum + this.c.parts[p]!.price, 0);
    const figures = [['Power', `${Math.round(headline(s.engine).kw)} kW`], ['Weight', `${Math.round(s.mass).toLocaleString('en-AU')} kg`], ['Gear fitted', dollars(gear)]];
    this.find('footer').innerHTML = figures.map(([k, n]) => `<div><small>${k}</small><b>${n}</b></div>`).join('');
  }

  private parts(b: Build): string {
    const rows = offers(JOBS.find(([n]) => n === this.job)![1], b, this.c, this.shown);
    if (!rows.length) return '<p>Nothing made for this one yet.</p>';
    return rows.map((o) => `<button type="button" data-part="${o.id}" class="${o.on ? 'on' : ''}" aria-pressed="${o.on}" ${o.ok ? '' : 'disabled'}><b>${o.name}</b><small>${o.on ? 'Fitted' : dollars(o.price)}</small><span>${o.ok ? o.does : o.why}</span></button>`).join('');
  }

  private paints(b: Build): string {
    const own = this.c.vehicles[b.vehicle]!.colours, now = b.colour ?? own[0]!, two = own[0]!.includes('/');
    const swatch = (c: string, name: string) => {
      const [low, up = low] = c.split('/');
      return `<button type="button" data-paint="${c}" aria-label="${name}" title="${name}" aria-pressed="${c === now}" style="--up:${up};--low:${low}"></button>`;
    };
    const factory = own.map((c, i) => swatch(c, `Factory colour ${i + 1}`)).join(''), other = paints.map((p) => swatch(two ? `${p.colour}/${p.colour}` : p.colour, p.name)).join('');
    return `<h3>Factory colours</h3><div class="paints">${factory}</div><h3>Resprays</h3><div class="paints">${other}</div>`;
  }
}
