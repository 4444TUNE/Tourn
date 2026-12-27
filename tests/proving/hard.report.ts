import { it } from 'vitest';
import { CATALOGUE as C } from '../../apps/game/src/vehicles/catalogue';
import { headline } from '../../apps/game/src/vehicles/sim/engine';
import { asTested, onHard } from '../../apps/game/src/vehicles/sim/proving';
import { specOf } from '../../apps/game/src/vehicles/spec';
import { save } from './parts';

it('asphalt and gravel', () => {
  save('hard', Object.keys(C.vehicles).map((id) => { const b = asTested(id, C), s = specOf(b, C); return { id, kg: Math.round(s.mass), kw: Math.round(headline(s.engine).kw), front: s.axleLoads[0]! / (s.mass * 9.81), asphalt: onHard(b, C, 'asphalt'), gravel: onHard(b, C, 'gravel') }; }));
});
