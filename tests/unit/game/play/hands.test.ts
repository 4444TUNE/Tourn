import { describe, expect, it } from 'vitest';
import { compass, gearName } from '../../../../apps/game/src/ui/hud';
import { Hands, lockAt, type Press } from '../../../../apps/game/src/vehicles/play/hands';
import { DT, flat, make, run, smooth } from '../vehicles/kit';

const press = (more: Partial<Press> = {}): Press => ({ go: 0, stop: 0, steer: 0, hand: 0, smooth: false, buttons: true, ...more });

describe("the player's hands", () => {
  it('ask for less lock the faster it goes', () => { const v = make('wattle'), g = smooth(); expect(lockAt(v)).toBe(1); v.vel.z = 28; v.step(DT, g); expect(lockAt(v)).toBeLessThan(0.35); });

  it('ease a key on instead of snapping it over', () => {
    const v = make('wattle'), h = new Hands(); h.drive(press({ steer: 1, go: 1 }), DT, v); expect(v.controls.steer).toBeGreaterThan(0); expect(v.controls.steer).toBeLessThan(0.15); expect(v.controls.throttle).toBeLessThan(0.2);
    for (let t = 0; t < 1; t += DT) h.drive(press({ steer: 1, go: 1 }), DT, v); expect(v.controls.steer).toBeCloseTo(1, 2); expect(v.controls.throttle).toBe(1);
  });

  it('brake to a stop, then go backwards if the key is held, and forwards again', () => {
    const v = make('gibber'), g = smooth(), h = new Hands(); run(v, g, 3, (q) => h.drive(press({ go: 1 }), DT, q)); expect(v.speed).toBeGreaterThan(5);
    run(v, g, 7, (q) => h.drive(press({ stop: 1 }), DT, q)); expect(v.drive.gear).toBe(-1); expect(v.speed).toBeLessThan(-1);
    run(v, g, 6, (q) => h.drive(press({ go: 1 }), DT, q)); expect(v.drive.gear).toBeGreaterThan(0); expect(v.speed).toBeGreaterThan(1);
  });

  it('treat a pedal on the glass like a key, and leave a trigger alone', () => {
    const by = (more: Partial<Press>) => { const v = make('wattle'), h = new Hands(); h.drive(press({ go: 1, smooth: true, ...more }), DT, v); return v.controls.throttle; };
    expect(by({ buttons: true })).toBeLessThan(0.2); expect(by({ buttons: false })).toBe(1);
  });

  it('back off a held key when the wheel digs, so a motocross bike rides away in sand and a road car still does not', () => {
    const ride = (id: string, more: Partial<Press> = {}) => { const v = make(id), g = flat('sand'), h = new Hands(); let least = 1; run(v, g, 5, (q) => { h.drive(press({ go: 1, ...more }), DT, q); if (q.speed < 1) least = Math.min(least, q.controls.throttle || 1); }); return { kmh: v.kmh, least, sunk: Math.max(...v.wheels.map((w) => w.sink)) }; };
    const bike = ride('magpiemx'), car = ride('wattle'), flatOut = ride('wattle', { buttons: false });
    expect(bike.kmh).toBeGreaterThan(20); expect(car.kmh).toBeLessThan(5); expect(car.least).toBeLessThan(0.3); expect(car.sunk, 'digs a smaller hole than flat out').toBeLessThan(flatOut.sunk * 0.75);
  });

  it('do not back off on a hard road, however much the wheels spin', () => {
    const v = make('currawong'), h = new Hands(); let spun = 0; run(v, flat('asphalt'), 2, (q) => { h.drive(press({ go: 1 }), DT, q); spun = Math.max(spun, ...q.wheels.map((w) => w.slipSpeed)); }); expect(spun).toBeGreaterThan(1); expect(v.controls.throttle).toBe(1);
  });

  it('turn into a slide', () => {
    const v = make('currawong'), h = new Hands(); v.vel.z = 15; v.vel.x = 5; v.step(DT, smooth()); // moving to its left faster than it points
    h.drive(press(), DT, v); expect(v.controls.steer, 'so steer left').toBeLessThan(-0.05);
  });
});

describe('the dash', () => {
  it('names directions clockwise from south', () => { expect([0, 45, 90, 180, 270, 359, -90].map(compass)).toEqual(['S', 'SW', 'W', 'N', 'E', 'S', 'E']); });
  it('names gears for an automatic and a manual', () => { expect([gearName(3, true), gearName(3, false), gearName(0, true), gearName(-1, true)]).toEqual(['D3', '3', 'N', 'R']); });
});
