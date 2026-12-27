import { it } from 'vitest';
import { CATALOGUE as C } from '../../apps/game/src/vehicles/catalogue';
import { asTested, offRoad } from '../../apps/game/src/vehicles/sim/proving';
import { save } from './parts';

it('the off-road course', () => { save('course-2', Object.keys(C.vehicles).filter((_, i) => i % 2 === 1).map((id) => ({ id, runs: offRoad(asTested(id, C), C) }))); }, 120_000);
