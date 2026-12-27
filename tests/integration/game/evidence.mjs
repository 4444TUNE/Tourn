// Photographs the finished assets inside the running game: node evidence.mjs <out folder> [name ...]. Somebody then has to look at them.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { openGame, photograph } from './bench.mjs';

const LETTERBOX = [-4.6, 1.0, 0.4];
const from = (metres) => [LETTERBOX[0] + metres * 0.63, 1.64, LETTERBOX[2] + metres * 0.777];
const SHOTS = {
  'letterbox-2m': { from: from(2.1), to: [-4.6, 0.95, 0.4], view: 58, time: '07:00' },
  'letterbox-9m': { from: from(9), to: LETTERBOX, view: 58, time: '07:00' },
  'letterbox-52m': { from: from(52), to: LETTERBOX, view: 58, time: '07:00' },
  'cream-2m': { from: [-3.5, 1.64, -28.9], to: [-4.4, 0.95, -31], view: 58, time: '07:00' },
  'sign-5m': { from: [-2.2, 1.64, -8.4], to: [-3.9, 1.9, -13], view: 58, time: '07:00' },
  'road-0700': { from: [0.9, 1.64, 5.5], to: [-1.6, 1.25, -9], view: 58, time: '07:00' },
  'road-1200': { from: [0.9, 1.64, 5.5], to: [-1.6, 1.25, -9], view: 58, time: '12:00' },
  'road-sunset': { from: [0.9, 1.64, 5.5], to: [-1.6, 1.25, -9], view: 58, time: 'sunset' },
  'road-night': { from: [0.9, 1.64, 5.5], to: [-1.6, 1.25, -9], view: 58, time: 'night' },
};
const [out, ...names] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const { page, faults, close } = await openGame({ width: 1280, height: 720, scale: 2 });
for (const name of names.length ? names : Object.keys(SHOTS)) await photograph(page, { ...SHOTS[name], path: join(out, `game-${name}.jpg`) });
await close();
if (faults.length) throw new Error(faults.join('\n'));
