/** Pedals and a few buttons for thumbs. Only there on a touch screen, and only while they do something. */
export type PadButton = 'lights' | 'view' | 'seat' | 'list' | 'left' | 'right' | 'door';

export class Pads {
  go = 0; stop = 0; hand = 0;
  private readonly root = document.createElement('div');

  constructor(parent: HTMLElement, press: (b: PadButton) => void) {
    this.root.className = 'pads'; this.root.hidden = true;
    this.root.innerHTML = `<div class="tools"><button type="button" data-b="seat">Get out</button><button type="button" data-b="door" hidden></button><button type="button" data-b="view">View</button><button type="button" data-b="lights">Lights</button><button type="button" data-b="list">Vehicles</button></div><div class="pedals"><button type="button" data-p="hand">Hand<br>brake</button><button type="button" data-p="stop">Brake</button><button type="button" data-p="go">Go</button></div>`;
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-b]')) b.addEventListener('click', () => press(b.dataset.b as PadButton));
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-p]')) {
      const which = b.dataset.p as 'go' | 'stop' | 'hand', set = (n: number) => { this[which] = n; b.classList.toggle('down', n > 0); };
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); set(1); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => set(0));
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    parent.append(this.root);
  }

  /** On foot, only offer what is within reach. */
  offer(seat: boolean, door: string | null): void {
    if (this.root.hidden || !this.root.classList.contains('foot')) return;
    const s = this.root.querySelector<HTMLElement>('[data-b=seat]')!, d = this.root.querySelector<HTMLElement>('[data-b=door]')!; if (s.hidden === seat) s.hidden = !seat; if (d.hidden === !!door) d.hidden = !door; if (door && d.textContent !== door) d.textContent = door;
  }

  /** @param driving pedals out, or only the buttons somebody on foot needs. */
  show(on: boolean, driving: boolean): void { this.root.hidden = !on; this.root.classList.toggle('foot', !driving); const seat = this.root.querySelector<HTMLElement>('[data-b=seat]')!; seat.textContent = driving ? 'Get out' : 'Get in'; if (driving) { seat.hidden = false; this.root.querySelector<HTMLElement>('[data-b=door]')!.hidden = true; } if (!driving) { this.go = this.stop = this.hand = 0; } }
}
