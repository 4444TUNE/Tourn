import { describe, expect, it } from 'vitest';
import { ready, rolling } from '../../../../apps/game/src/vehicles/sim/bench';
import { hold, steerTo } from '../../../../apps/game/src/vehicles/sim/driver';
import { specOf } from '../../../../apps/game/src/vehicles/spec';
import { TRAILERS, Rig, canTow, noseWeight, trailerSpec } from '../../../../apps/game/src/vehicles/trailer';
import { C, DT, flat, smooth } from './kit';

const rig = (tow: string, trailer: string, load: number, kmh = 0, at?: [number, number], g = smooth()) => {
  const s = specOf({ vehicle: tow, parts: [] }, C), v = kmh ? rolling(s, g, kmh) : ready(s, g), r = new Rig(v, trailerSpec(trailer, C, load, at)); r.hitch(g); return { v, r, g };
};
const follow = ({ v, r, g }: ReturnType<typeof rig>, seconds: number, kmh: number, nudge = 0) => { let most = 0; for (let t = 0; t < seconds; t += DT) { hold(v, kmh / 3.6); v.controls.steer = steerTo(v, 0, v.pos.z + 30 + 1.6 * v.speed) + nudge; r.step(DT, g); most = Math.max(most, Math.abs(r.angle)); } return most; };

describe('a trailer', () => {
  it('presses its nose weight on the tow bar', () => {
    const q = rig('kestrel', 'caravan', 300); for (let i = 0; i < 300; i++) { q.v.controls.brake = 0.4; q.r.step(DT, q.g); }
    const weigh = noseWeight(q.r.trailer.spec); expect(weigh).toBeGreaterThan(180); expect(q.r.pull.down / 9.81).toBeGreaterThan(weigh * 0.65); expect(q.r.pull.down / 9.81).toBeLessThan(weigh * 1.2);
    expect(q.v.fwd.y, 'the tail squats').toBeGreaterThan(0.005);
  });

  it('stays on the ball over a hard run', () => {
    const q = rig('monarch', 'camper', 300, 60, undefined, flat('gravel')); follow(q, 6, 60, 0.02);
    const a = { x: 0, y: 0, z: 0 }, b = { x: 0, y: 0, z: 0 }, A = q.v.spec.ball!, B = q.r.trailer.spec.ball!; q.v.point(0, A.y, A.z, a); q.r.trailer.point(0, B.y, B.z, b);
    expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(0.02);
  });

  it('slows the vehicle down and takes longer to stop', () => {
    const time = (q: ReturnType<typeof rig>) => { let t = 0; for (; t < 40 && q.v.kmh < 60; t += DT) { q.v.controls.throttle = 1; q.v.controls.steer = steerTo(q.v, 0, q.v.pos.z + 20); q.r.step(DT, q.g); } return t; };
    expect(time(rig('kestrel', 'caravan', 300))).toBeGreaterThan(time(rig('kestrel', 'box', 0)) * 1.3);
  });

  it('follows quietly when loaded nose-heavy and sways itself off the road when loaded tail-heavy', () => {
    const good = rig('monarch', 'caravan', 300, 110), bad = rig('monarch', 'caravan', 500, 110, [0.9, -1.8]);
    for (const q of [good, bad]) { follow(q, 2, 110); follow(q, 0.3, 110, 0.05); follow(q, 5, 110); }
    expect(follow(good, 2, 110)).toBeLessThan(0.01); expect(follow(bad, 2, 110)).toBeGreaterThan(0.06);
  });

  it('turns the way you would curse at when reversed', () => {
    const q = rig('gibber', 'camper', 0); q.v.select(-1); for (let t = 0; t < 4; t += DT) { q.v.controls.throttle = 0.25; q.v.controls.steer = 0.5; q.r.step(DT, q.g); }
    expect(q.v.speed).toBeLessThan(-0.3); expect(Math.abs(q.r.angle)).toBeGreaterThan(0.1);
  });

  it('is refused by anything not rated for it', () => {
    const s = (id: string) => specOf({ vehicle: id, parts: [] }, C), t = (id: string, load = 0) => trailerSpec(id, C, load);
    expect(canTow(s('kestrel'), t('caravan', 300), 'ball').ok).toBe(true); expect(canTow(s('lorikeet'), t('caravan', 300), 'ball').why).toMatch(/limit/);
    expect(canTow(s('wedgetail'), t('box'), 'ball').why).toMatch(/no tow bar/); expect(canTow(s('kestrel'), t('semi'), 'turntable').why).toMatch(/turntable/); expect(canTow(s('stringybark'), t('semi', 22000), 'turntable').ok).toBe(true);
    for (const x of Object.values(TRAILERS)) expect(C.tyres[x.tyre]).toBeDefined();
  });
});
