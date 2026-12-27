import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { describe, expect, it } from 'vitest';
import testGround from '../../../../apps/game/src/data/test-ground.json';
import { CATALOGUE } from '../../../../apps/game/src/vehicles/catalogue';
import { turnRate } from '../../../../apps/game/src/vehicles/play/drivable';
import { hold, steerTo } from '../../../../apps/game/src/vehicles/sim/driver';
import { Vehicle } from '../../../../apps/game/src/vehicles/sim/vehicle';
import { TestGround, type TestGroundData } from '../../../../apps/game/src/world/testground';
import { DT, blank, world } from './kit';

const GROUND = new TestGround(testGround as unknown as TestGroundData, CATALOGUE.surfaces);
/** The middle of each kind of ground on the course, and a straight line across it. */
const LINES: [string, [number, number], number][] = [['asphalt', [-150, -70], 30], ['gravel', [40, -70], 30], ['sand', [-150, 70], 30], ['off-road', [40, 29], 30]];

describe('a vehicle in the world', () => {
  it.each(LINES)('drives on %s exactly as the simulation says it should', async (what, [x, z], kmh) => {
    for (const id of ['gibber', what === 'sand' ? 'troopy' : 'kingfisher']) {
      const w = await world(GROUND), d = w.add(id, x, z, -90), alone = new Vehicle(d.spec); d.driven = true;
      alone.place(x, z, Math.PI / 2, GROUND); if (what === 'sand' || what === 'off-road') for (const v of [d.sim, alone]) v.transfer(true, false); const go = (v: Vehicle) => { hold(v, kmh / 3.6); v.controls.steer = steerTo(v, v.pos.x + 12, z); v.controls.hand = 0; };
      w.step(6, () => { go(d.sim); go(alone); alone.step(DT, GROUND); });
      expect(d.sim.pos.x - x, 'it moved').toBeGreaterThan(8); expect(Math.hypot(d.sim.pos.x - alone.pos.x, d.sim.pos.z - alone.pos.z), `${id} strayed from the simulation`).toBeLessThan(0.08);
      expect(Math.hypot(d.node.position.x - d.sim.pos.x, d.node.position.y - d.sim.pos.y, d.node.position.z - d.sim.pos.z), 'and Havok has it in the same place').toBeLessThan(0.01);
    }
  });

  it('left alone goes to sleep and stays where it is', async () => {
    const w = await world(GROUND), d = w.add('gibber', -100, -70, 0); w.step(4); const x = d.sim.pos.x; expect(d.asleep).toBe(true); w.step(1); expect(d.sim.pos.x).toBe(x);
  });

  it('hits another, is stopped by it, and both are bent', async () => {
    const w = await world(GROUND), d = w.add('gibber', -100, -80, 0), o = w.add('wattle', -100, -60, 90, []); d.driven = true; w.step(2.5); expect(o.asleep).toBe(true);
    d.sim.vel.z = 16; for (const q of d.sim.wheels) q.spin = 16 / q.spec.radius; let most = 0, lost = 0, was = 16; w.step(3, () => { most = Math.max(most, d.knock); if (d.knock > 4) lost = Math.max(lost, was - d.sim.vel.z); was = d.sim.vel.z; });
    expect(most, 'a hard stop').toBeGreaterThan(4); expect(lost, 'the simulation felt it in that same step').toBeGreaterThan(3.5); expect(o.asleep, 'the other was woken by it').toBe(false); expect(d.sim.pos.z, 'it did not go through').toBeLessThan(o.sim.pos.z - 2);
    expect(d.damage.wear.dents.length).toBeGreaterThan(0); expect(o.damage.wear.dents.length).toBeGreaterThan(0); expect(d.damage.wear.dents[0]!.at[2], 'at its nose').toBeGreaterThan(1.2);
    const look = d.look as ReturnType<typeof blank>; d.draw(1); expect(look.bent, 'and the body is drawn bent').toBe(1); d.draw(1); expect(look.bent, 'once').toBe(1);
  });
});

describe('the turning rate asked of Havok', () => {
  it('gets there in one step, the short way round', () => {
    const from = Quaternion.RotationYawPitchRoll(0.4, -0.2, 0.1), out = new Vector3();
    for (const by of [0.001, 0.05, 1.2]) for (const sign of [1, -1]) {
      const axis = new Vector3(0.3, 0.8, -0.5).normalize(), to = Quaternion.RotationAxis(axis, by).multiply(from).scale(sign); turnRate(from, to, DT, out);
      expect(out.length() * DT).toBeCloseTo(by, 4); expect(Vector3.Dot(out.normalizeToNew(), axis)).toBeCloseTo(1, 4);
    }
  });
});
