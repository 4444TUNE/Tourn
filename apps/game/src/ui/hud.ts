/** The dash the player reads while driving: speed, gear, direction. Warning lights show only while they are on. */
import type { Drivable } from '../vehicles/play/drivable';

const POINTS = ['S', 'SW', 'W', 'NW', 'N', 'NE', 'E', 'SE'];
/** Which way that is, for degrees clockwise from facing south. */
export const compass = (heading: number): string => POINTS[Math.round((((heading % 360) + 360) % 360) / 45) % 8]!;

/** What to call the gear: D4 in an automatic, 4 in a manual, R and N in both. */
export function gearName(gear: number, auto: boolean): string { return gear < 0 ? 'R' : gear === 0 ? 'N' : `${auto ? 'D' : ''}${gear}`; }

const icon = (d: string, box = '0 0 24 24') => `<svg viewBox="${box}" aria-hidden="true"><path d="${d}"/></svg>`;
const ICONS = {
  left: icon('M11 4 3 12l8 8v-5h10V9H11z'), right: icon('M13 4l8 8-8 8v-5H3V9h10z'),
  low: icon('M13 5c5 0 8 3 8 7s-3 7-8 7c-1.500 0-2-3-2-7s.5-7 2-7zM9 8 3 10v1.600l6-2zm0 4-6 2v1.600l6-2zm0 4-6 2v1.600l6-2z'), high: icon('M13 5c5 0 8 3 8 7s-3 7-8 7c-1.500 0-2-3-2-7s.5-7 2-7zM9 7.200H3v1.600h6zm0 4H3v1.600h6zm0 4H3v1.600h6z'),
};
type Light = 'left' | 'right' | 'low' | 'high' | 'four' | 'hold' | 'slip' | 'hot' | 'fuel' | 'stall' | 'water';
const LIGHTS: [Light, string, string, string][] = [
  ['left', ICONS.left, 'go', 'Left indicator'], ['low', ICONS.low, 'go', 'Headlights'], ['high', ICONS.high, 'beam', 'High beam'], ['four', '4H', 'go', 'Four-wheel drive'], ['hold', 'PARK', 'stop', 'Hand brake'], ['slip', 'SLIP', 'warn', 'Stability control working'],
  ['hot', 'HOT', 'stop', 'Engine too hot'], ['fuel', 'FUEL', 'warn', 'Low fuel'], ['water', 'WATER', 'stop', 'Water in the engine'], ['stall', 'STALLED', 'stop', 'Engine stopped'], ['right', ICONS.right, 'go', 'Right indicator'],
];

export class Hud {
  private readonly root = document.createElement('div');
  private readonly offers = document.createElement('p');
  private offered = '';
  private readonly speed: HTMLElement;
  private readonly gear: HTMLElement;
  private readonly way: HTMLElement;
  private readonly news: HTMLElement;
  private quiet: ReturnType<typeof setTimeout> | undefined;
  private readonly lights = new Map<Light, HTMLElement>();
  private readonly said = new Map<HTMLElement, string>();

  constructor(parent: HTMLElement) {
    this.root.className = 'dash'; this.root.hidden = true;
    this.root.innerHTML = `<p class="news" role="status"></p><div class="lights">${LIGHTS.map(([id, face, tone, name]) => `<i data-l="${id}" class="${tone}" title="${name}">${face}</i>`).join('')}</div><div class="dial"><b class="gear"></b><b class="speed">0</b><span class="unit">km/h</span><b class="way"></b></div>`;
    const find = (q: string) => this.root.querySelector<HTMLElement>(q)!;
    this.speed = find('.speed'); this.gear = find('.gear'); this.way = find('.way'); this.news = find('.news'); for (const [id] of LIGHTS) this.lights.set(id, find(`[data-l=${id}]`));
    this.offers.className = 'offers'; this.offers.hidden = true; parent.append(this.root, this.offers);
  }

  /** What somebody on foot can do here: a key and what it does, each. Thumbs have buttons instead. */
  offer(what: [key: string, does: string][], thumbs: boolean): void {
    const said = thumbs ? '' : what.map((o) => o.join()).join(); if (said === this.offered) return; this.offered = said; this.offers.hidden = !said;
    this.offers.replaceChildren(...(said ? what : []).map(([key, does]) => { const o = document.createElement('span'), k = document.createElement('kbd'); k.textContent = key; o.append(k, does); return o; }));
  }

  /** What the driver should know, a line each, shown for a few seconds. */
  tell(text: string): void { this.news.textContent = text; this.news.classList.add('on'); clearTimeout(this.quiet); this.quiet = setTimeout(() => this.news.classList.remove('on'), 4500); }

  private say(e: HTMLElement, text: string): void { if (this.said.get(e) !== text) { this.said.set(e, text); e.textContent = text; } }

  /** Once a picture; null when nobody is driving. */
  update(d: Drivable | null): void {
    if (this.root.hidden !== !d) this.root.hidden = !d; if (!d) return;
    const v = d.sim, s = d.lamps.state, w = v.controls;
    this.say(this.speed, String(Math.round(v.dial))); this.say(this.gear, gearName(v.drive.gear, v.drive.auto)); this.say(this.way, compass((Math.atan2(-v.fwd.x, v.fwd.z) * 180) / Math.PI));
    this.say(this.lights.get('four')!, v.drive.low ? '4L' : '4H');
    const on: Record<Light, boolean> = { left: s.turnLeft > 0, right: s.turnRight > 0, low: d.lamps.beam === 'low', high: d.lamps.beam === 'high', four: v.drive.four, hold: w.hand > 0.5, slip: v.stabilityOn || v.tractionCut > 0.05, hot: v.temp > 112, fuel: v.fuel < d.spec.tank * 0.1, stall: !v.running, water: false };
    for (const [id, e] of this.lights) e.classList.toggle('on', on[id]);
  }
}
