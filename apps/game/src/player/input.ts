/** What the player is asking for this frame: a direction to walk (each -1 to 1) and how far the view has turned, in radians. */
export interface Wish {
  ahead: number;
  right: number;
  run: boolean;
  turn: number;
  tilt: number;
}

const KEYS: Record<string, [number, number]> = {
  KeyW: [1, 0], ArrowUp: [1, 0], KeyS: [-1, 0], ArrowDown: [-1, 0], KeyD: [0, 1], ArrowRight: [0, 1], KeyA: [0, -1], ArrowLeft: [0, -1],
};
const STICK = 60;

/** Keyboard and mouse, or two thumbs: the left half of the screen walks, the right half looks. */
export class Input {
  private readonly down = new Set<string>();
  private turn = 0;
  private tilt = 0;
  private walk: { id: number; x: number; y: number; dx: number; dy: number } | null = null;
  private look: { id: number; x: number; y: number } | null = null;

  constructor(view: HTMLElement) {
    addEventListener('keydown', (e) => this.down.add(e.code));
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.down.clear());
    view.addEventListener('click', (e) => {
      if ((e as PointerEvent).pointerType !== 'touch') void Promise.resolve(view.requestPointerLock?.()).catch(() => undefined);
    });
    document.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === view) this.swing(e.movementX, e.movementY, 0.0022);
    });
    view.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      if (e.clientX < innerWidth / 2 && !this.walk) this.walk = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
      else if (!this.look) this.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    view.addEventListener('pointermove', (e) => {
      if (this.walk?.id === e.pointerId) Object.assign(this.walk, { dx: e.clientX - this.walk.x, dy: e.clientY - this.walk.y });
      if (this.look?.id === e.pointerId) {
        this.swing(e.clientX - this.look.x, e.clientY - this.look.y, 0.0045);
        Object.assign(this.look, { x: e.clientX, y: e.clientY });
      }
    });
    const lift = (e: PointerEvent) => {
      if (this.walk?.id === e.pointerId) this.walk = null;
      if (this.look?.id === e.pointerId) this.look = null;
    };
    view.addEventListener('pointerup', lift);
    view.addEventListener('pointercancel', lift);
  }

  /** Read and reset. Call once a frame. */
  take(): Wish {
    let ahead = 0;
    let right = 0;
    for (const code of this.down) {
      const [a, r] = KEYS[code] ?? [0, 0];
      ahead += a;
      right += r;
    }
    if (this.walk) {
      ahead -= this.walk.dy / STICK;
      right += this.walk.dx / STICK;
    }
    const over = Math.max(1, Math.hypot(ahead, right));
    const wish: Wish = {
      ahead: ahead / over,
      right: right / over,
      run: this.down.has('ShiftLeft') || this.down.has('ShiftRight') || (this.walk !== null && Math.hypot(this.walk.dx, this.walk.dy) > STICK * 1.6),
      turn: this.turn,
      tilt: this.tilt,
    };
    this.turn = this.tilt = 0;
    return wish;
  }

  private swing(dx: number, dy: number, rate: number): void {
    this.turn += dx * rate;
    this.tilt += dy * rate;
  }
}
