/** Getting in, driving, and getting out again. */
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import tune from '../data/driving.json';
import { Hud } from '../ui/hud';
import { Pads, type PadButton } from '../ui/pads';
import { Picker } from '../ui/picker';
import { Workshop } from '../ui/workshop';
import { CATALOGUE } from '../vehicles/catalogue';
import { Garage } from '../vehicles/garage';
import { specOf } from '../vehicles/spec';
import type { Build } from '../vehicles/types';
import { Beams } from '../vehicles/play/beam';
import type { Drivable } from '../vehicles/play/drivable';
import { Eyes } from '../vehicles/play/eyes';
import { Fleet, type FleetWorld } from '../vehicles/play/fleet';
import type { Way } from '../vehicles/play/look';
import { Hands } from '../vehicles/play/hands';
import { Traffic, heading } from '../traffic/traffic';
import type { Input } from './input';
import type { Walker } from './walker';

/** The bone of the door on the right, where the wheel is. */
const DRIVERS = 'door_front_r';

/** The browser's own store, where there is one and it may be used. */
function browserStore(): Storage | null { try { return window.localStorage; } catch { return null; } }

export class Driving {
  readonly fleet: Fleet;
  readonly eyes: Eyes;
  /** Everybody else on the road. */
  readonly traffic: Traffic;
  /** What the player is sitting in, if anything. */
  current: Drivable | null = null;
  private readonly hands = new Hands();
  private readonly hud: Hud;
  private readonly pads: Pads;
  private readonly picker: Picker;
  private readonly workshop: Workshop;
  private readonly garage = new Garage(CATALOGUE, browserStore());
  private readonly beams: Beams;
  private readonly touch = matchMedia('(pointer: coarse)').matches;

  constructor(private readonly w: FleetWorld, private readonly input: Input, private readonly walker: Walker, screen: HTMLElement) {
    this.fleet = new Fleet(w); this.eyes = new Eyes(walker.camera, w.land); this.beams = new Beams(w.scene, () => w.sky.dark);
    this.traffic = new Traffic(this.fleet, w.net, () => w.sky.dark, () => (this.current ? null : walker.feet), () => (this.current ? this.current.sim.pos : walker.feet));
    this.hud = new Hud(screen); this.picker = new Picker(screen, CATALOGUE, (id) => this.change(id), (id) => !w.models || w.models.has(specOf({ vehicle: id, parts: [] }, CATALOGUE)), () => this.shop());
    this.workshop = new Workshop(screen, CATALOGUE, (vehicle, part) => !w.models || w.models.shows(vehicle, part), (b, on) => this.rebuild(b, on), () => { this.eyes.show = null; });
    const act: Record<PadButton, () => void> = { seat: () => this.seat(), view: () => { if (this.current) this.eyes.next(); }, lights: () => { this.current?.lamps.next(); }, list: () => { this.workshop.close(); this.picker.open = !this.picker.open; }, left: () => this.current?.lamps.signal('left'), right: () => this.current?.lamps.signal('right'), door: () => this.door() };
    this.pads = new Pads(screen, (b) => act[b]()); input.pads = this.pads;
    input.on('KeyF', 3, act.seat); input.on('KeyC', 8, act.view); input.on('KeyL', 12, act.lights); input.on('KeyV', 9, act.list); input.on('KeyQ', 4, act.left); input.on('KeyE', 5, act.right);
    input.on('KeyH', 13, () => this.current?.lamps.signal('hazard')); input.on('Digit4', 2, () => this.wheels()); input.on('KeyR', null, () => this.right()); input.on('KeyG', 14, act.door); input.on('KeyB', null, () => this.shop()); input.on('Escape', null, () => { this.picker.open = false; this.workshop.close(); });
    input.on('KeyX', null, () => this.gear(1)); input.on('KeyZ', null, () => this.gear(-1));
    w.scene.onBeforeRenderObservable.add(() => {
      const dt = Math.min(0.1, w.scene.getEngine().getDeltaTime() / 1000); input.poll(dt); this.beams.follow(this.current, this.fleet.all, w.scene.activeCamera?.position ?? walker.camera.position);
      if (this.current) { const look = input.take(); this.eyes.update(dt, this.current, look.turn, look.tilt); }
      this.edge(); this.hud.update(this.current); this.offer(); const news = this.current?.damage.news.splice(0); if (news?.length) this.hud.tell(news.slice(-3).join('\n'));
    });
  }

  /** Begin the game at the wheel. */
  start(id: string, at: { x: number; z: number; heading: number }): Drivable { const d = this.fleet.add(this.garage.get(id), at.x, at.z, at.heading); this.enter(d); return d; }

  /** Sit in a vehicle. */
  enter(d: Drivable): void {
    if (this.current) this.leave();
    this.current = d; d.driven = true; d.wake(); this.hands.reset(); d.doors.pass(DRIVERS); this.walker.walking = false; this.eyes.cut(); this.picker.mark(d.spec.id); this.pads.show(this.touch, true);
    this.fleet.drivers.set(d, (dt) => this.hands.drive(this.input.press(), dt, d.sim));
  }

  /** Step out on the driver's side, which is the right. */
  leave(): void {
    const d = this.current; if (!d) return; this.workshop.close();
    const v = d.sim, out = (d.spec.data.hull.halfWidth + 0.7) * -1, seat = d.spec.data.seats[0]![2], x = v.pos.x + v.left.x * out + v.fwd.x * seat, z = v.pos.z + v.left.z * out + v.fwd.z * seat;
    d.driven = false; d.doors.pass(DRIVERS); this.fleet.drivers.delete(d); this.current = null; this.pads.show(this.touch, false);
    this.walker.stand(new Vector3(x, this.w.land(x, z) + 0.02, z), (Math.atan2(-v.fwd.x, v.fwd.z) * 180) / Math.PI); this.walker.walking = true;
  }

  /** In or out. A moving vehicle has to stop first. */
  seat(): void {
    if (this.current) { if (this.current.sim.kmh < 6) this.leave(); return; }
    const f = this.walker.feet, d = this.fleet.near(f.x, f.z, tune.reach_m); if (d) this.enter(d);
  }

  /** The door, lid or bonnet somebody standing here is looking at, close enough to take hold of. */
  private way(): { d: Drivable; way: Way } | null {
    const eye = this.walker.camera.position, look = this.walker.camera.getTarget().subtract(eye).normalize(), t = tune.doors; let best: { d: Drivable; way: Way } | null = null, least = Infinity;
    for (const d of this.fleet.all) {
      if (d.driven || d.sim.kmh > 1 || Vector3.Distance(eye, d.look.root.position) > 6) continue;
      for (const way of d.look.ways) {
        const h = d.look.hand(way.id); if (!h) continue;
        const to = new Vector3(...h).applyRotationQuaternionInPlace(d.look.root.rotationQuaternion!).addInPlace(d.look.root.position).subtractInPlace(eye), away = Math.hypot(to.x, to.z), off = Math.acos(Math.min(1, Vector3.Dot(to.normalize(), look)));
        const score = away + off * t.aim; if (away < t.reach_m && off < 1.1 && score < least) { least = score; best = { d, way }; }
      }
    }
    return best;
  }

  /** Open or shut whatever is in front of you; at the wheel, your own door. */
  door(): void {
    const c = this.current; if (c) { if (c.sim.kmh < tune.doors.shut_above_kmh) c.doors.toggle(DRIVERS); return; }
    const w = this.way(); w?.d.doors.toggle(w.way.id);
  }

  /** On foot, say what there is to do here. */
  private offer(): void {
    const f = this.walker.feet, on = this.current ? null : this.fleet.near(f.x, f.z, tune.reach_m), w = on ? this.way() : null, act = w && `${w.d.doors.opening(w.way.id) ? 'Shut' : 'Open'} the ${w.way.name}`;
    this.hud.offer([on ? ['F', 'Get in'] : null, act ? ['G', act] : null].filter((o) => o !== null) as [string, string][], this.touch); this.pads.offer(!!on, act);
  }

  /** Swap the one being driven for another, on the same spot. */
  change(id: string): Drivable {
    const old = this.current ?? this.fleet.all[0] ?? null, v = old?.sim, at = v ? { x: v.pos.x, z: v.pos.z, heading: (Math.atan2(-v.fwd.x, v.fwd.z) * 180) / Math.PI } : { x: 0, z: 0, heading: 0 };
    if (old) { this.current = null; this.fleet.remove(old); } return this.start(id, at);
  }

  /** Into the workshop with whatever is being driven, or out of it again. */
  shop(): void {
    if (this.workshop.open) { this.workshop.close(); return; }
    const d = this.current; if (!d) return; if (d.sim.kmh > 3) { this.hud.tell('Pull up first'); return; }
    this.picker.open = false; this.workshop.show(this.garage.get(d.spec.id)); this.eyes.show = { turn: tune.show.from_rad, panel: this.workshop.covers };
  }

  /** The same vehicle on the same spot, put together differently. Whoever is watching walks round to the side the new part is on. */
  private rebuild(b: Build, on?: string): void {
    const s = this.eyes.show, model = on && CATALOGUE.parts[on]?.model, where = model ? CATALOGUE.vehicles[b.vehicle]?.fit?.[model] : undefined;
    if (s && where) s.turn = tune.show.from_rad * (where.every((f) => f.at[0] < -0.3) ? -1 : 1);
    this.garage.put(b); if (this.current?.spec.id === b.vehicle) this.change(b.vehicle);
  }

  /** The land stops somewhere. Anyone who gets there is turned round onto the nearest road, in the left lane. */
  private edge(): void {
    const [w, h] = this.w.size, d = this.current, p = d ? d.sim.pos : this.walker.feet; if (Math.abs(p.x) < w / 2 - tune.edge_m && Math.abs(p.z) < h / 2 - tune.edge_m) return;
    const { lane, s } = this.w.net.closest(p.x, p.z), q = lane.at(s), way = heading(q.tx, q.tz);
    if (d) { d.place(q.x, q.z, way); this.eyes.cut(); } else this.walker.stand(new Vector3(q.x, this.w.land(q.x, q.z) + 0.02, q.z), way);
    this.hud.tell('That was the edge. Back on the road');
  }

  /** Two-wheel drive, high range, low range, and round again. */
  private wheels(): void { const v = this.current?.sim; if (!v) return; const d = v.drive; if (!d.four) v.transfer(true, false); else if (!d.low) { if (v.transfer(true, true)) v.transfer(false, false); } else v.transfer(false, false); }

  /** Back on its wheels where it stands. */
  private right(): void { const d = this.current; if (!d) return; const v = d.sim; if (v.kmh < 15 || v.up.y < 0.3) d.place(v.pos.x, v.pos.z, (Math.atan2(-v.fwd.x, v.fwd.z) * 180) / Math.PI); }

  /** Changing gear by hand turns the automatic change off. */
  private gear(by: number): void { const v = this.current?.sim; if (!v) return; v.drive.auto = false; v.select(v.drive.gear + by); }
}
