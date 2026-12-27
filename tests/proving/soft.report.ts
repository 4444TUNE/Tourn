import { it } from 'vitest';
import { CATALOGUE as C } from '../../apps/game/src/vehicles/catalogue';
import { rolling, ready } from '../../apps/game/src/vehicles/sim/bench';
import { hold, steerTo } from '../../apps/game/src/vehicles/sim/driver';
import { level } from '../../apps/game/src/vehicles/sim/ground';
import { asTested, inSand } from '../../apps/game/src/vehicles/sim/proving';
import { specOf } from '../../apps/game/src/vehicles/spec';
import { Rig, trailerSpec } from '../../apps/game/src/vehicles/trailer';
import { save } from './parts';

const DT = 1 / 60, SAND: Record<string, number> = { '4wd': 18, ute: 18, suv: 20, tow: 30, 'dirt-bike': 10 };

it('sand', () => {
  save('sand', Object.keys(C.vehicles).map((id) => {
    const psi = SAND[C.vehicles[id]!.category], four = specOf(asTested(id, C), C).driven4.length > specOf(asTested(id, C), C).driven2.length;
    return { id, road: inSand(asTested(id, C), C, (v) => { v.transfer(false, false); }), set: inSand(asTested(id, C, psi ? { psi } : {}), C, (v) => { v.transfer(true, false); }), how: [four ? '4WD' : '', psi ? `${psi} psi` : ''].filter(Boolean).join(', ') || 'as it is' };
  }));
});

it('towing', () => {
  const road = level(C.surfaces['asphalt']!), rigs: [string, string, number, [number, number]?][] = [['kestrel', 'caravan', 300], ['monarch', 'caravan', 300], ['monarch', 'caravan', 500, [0.9, -1.8]], ['gibber', 'camper', 250], ['bullocky', 'car', 1900], ['lorikeet', 'box', 350], ['stringybark', 'semi', 22000]];
  save('towing', rigs.map(([tow, trailer, load, at]) => {
    const s = specOf({ vehicle: tow, parts: [] }, C), t = trailerSpec(trailer, C, load, at), v = ready(s, road), r = new Rig(v, t); r.hitch(road);
    let to60 = Infinity; for (let q = 0; q < 60 && to60 === Infinity; q += DT) { v.controls.throttle = 1; v.controls.steer = steerTo(v, 0, v.pos.z + 20 + v.speed); r.step(DT, road); if (v.kmh >= 60) to60 = q; }
    const b = rolling(s, road, 60), rb = new Rig(b, t); rb.hitch(road); const from = b.pos.z; for (let q = 0; q < 12 && b.speed > 0.2; q += DT) { b.controls.throttle = 0; b.controls.brake = 1; b.controls.steer = steerTo(b, 0, b.pos.z + 20); rb.step(DT, road); }
    const w = rolling(s, road, 100), rw = new Rig(w, t); rw.hitch(road); let sway = 0;
    for (let q = 0; q < 9; q += DT) { hold(w, 100 / 3.6); w.controls.steer = steerTo(w, 0, w.pos.z + 30 + 1.6 * w.speed) + (q > 2 && q < 2.3 ? 0.05 : 0); rw.step(DT, road); if (q > 7) sway = Math.max(sway, Math.abs(rw.angle)); }
    return { tow, trailer, loaded: at ? 'tail-heavy' : 'over the axle', kg: Math.round(t.mass), to60, stop60: b.pos.z - from, sway: (sway * 180) / Math.PI };
  }));
});
