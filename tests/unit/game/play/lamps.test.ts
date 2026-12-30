import { describe, expect, it } from 'vitest';
import tune from '../../../../apps/game/src/data/driving.json';
import { Lamps } from '../../../../apps/game/src/vehicles/play/lamps';
import { LENS, rgb } from '../../../../apps/game/src/vehicles/play/lens';

const ON = { brake: false, reverse: false, steer: 0, power: true }, DT = 1 / 60;
const whole = { frontLeft: 0, frontRight: 0, rearLeft: 0, rearRight: 0 };

describe('the lights', () => {
  it('go off, low, high and round again', () => { const l = new Lamps(); expect([l.next(), l.next(), l.next()]).toEqual(['low', 'high', 'off']); });

  it('show tail lamps with the headlights, and brake and reversing lamps when used', () => {
    const l = new Lamps(); expect(Object.values(l.update(DT, { ...ON, power: false })).every((v) => v === 0)).toBe(true);
    l.next(); const s = l.update(DT, { ...ON, brake: true, reverse: true }); expect([s.headLeft > 0, s.tailLeft, s.brakeRight, s.reverse]).toEqual([true, 1, 1, 1]);
    expect(l.update(DT, ON).brakeLeft).toBe(0);
  });

  it('show white parkers and a white lamp over the number plate with either beam, never the red of the tail lamps', () => {
    const l = new Lamps(); expect([l.update(DT, ON).parkLeft, l.state.plate]).toEqual([0, 0]);
    for (const beam of ['low', 'high']) { expect(l.next()).toBe(beam); l.update(DT, ON); expect([l.state.parkLeft, l.state.parkRight, l.state.plate]).toEqual([1, 1, 1]); }
    for (const lamp of ['parkLeft', 'parkRight', 'plate'] as const) { const [r, g, b] = rgb(LENS[lamp][1]); expect(Math.min(g, b) / r, `${lamp} is white`).toBeGreaterThan(0.75); }
    l.update(DT, ON, { ...whole, frontLeft: 1 }); expect([l.state.parkLeft, l.state.parkRight], 'one corner broken').toEqual([0, 1]);
  });

  it('flash the indicator on one side at the set rate', () => {
    const l = new Lamps(); l.signal('left'); let flashes = 0, was = 0;
    for (let t = 0; t < 10; t += DT) { const s = l.update(DT, ON); if (s.turnLeft && !was) flashes++; was = s.turnLeft; expect(s.turnRight).toBe(0); }
    expect(Math.abs(flashes - tune.lamps.flashes_per_minute / 6)).toBeLessThanOrEqual(1);
    l.signal('right'); expect([l.update(DT, ON).turnLeft, l.state.turnRight]).toEqual([0, 1]); l.signal('hazard'); expect([l.update(DT, ON).turnLeft, l.state.turnRight]).toEqual([1, 1]);
  });

  it('click the indicator off after the corner, not before it or for the other way', () => {
    const l = new Lamps(); l.signal('left'); l.update(DT, ON); expect(l.indicator, 'still waiting to turn').toBe('left');
    l.update(DT, { ...ON, steer: 0.6 }); l.update(DT, ON); expect(l.indicator, 'a swing right first').toBe('left');
    l.update(DT, { ...ON, steer: -0.6 }); expect(l.indicator).toBe('left'); l.update(DT, ON); expect(l.indicator).toBe('off');
    l.signal('hazard'); l.update(DT, { ...ON, steer: -0.6 }); l.update(DT, ON); expect(l.indicator, 'hazards stay').toBe('hazard');
  });

  it('stay dark when broken, on that side only', () => {
    const l = new Lamps(); l.next(); const s = l.update(DT, { ...ON, brake: true }, { ...whole, frontLeft: 1, rearRight: 0.8 });
    expect([s.headLeft, s.headRight > 0, s.tailLeft, s.brakeRight, s.tailRight]).toEqual([0, true, 1, 0, 0]);
  });
});
