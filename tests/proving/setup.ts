/** Puts the parts together into one page once they have all run. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vehicles from '../../apps/game/src/data/vehicles/vehicles.json';
import trailers from '../../apps/game/src/data/vehicles/trailers.json';
import course from '../../apps/game/src/data/test-ground.json';
import type { Crossing } from '../../apps/game/src/vehicles/sim/bench';
import type { Hard, Soft } from '../../apps/game/src/vehicles/sim/proving';
import { load } from './parts';

const OUT = fileURLToPath(new URL('../../production/qa/evidence/vehicles/', import.meta.url));
const V = vehicles.items as Record<string, { name: string; category: string }>, T = trailers.items as unknown as Record<string, { name: string }>;
const n = (x: number | null, d = 1) => (x === null || !Number.isFinite(x) ? '–' : x.toFixed(d));
const table = (head: string[], rows: string[][]) => [`| ${head.join(' | ')} |`, `|${head.map((_, i) => (i ? '--:' : '---')).join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
const name = (id: string) => V[id]!.name;

export default function setup() {
  return () => {
    const hard = load<{ id: string; kg: number; kw: number; front: number; asphalt: Hard; gravel: Hard }[]>('hard');
    const sand = load<{ id: string; road: Soft; set: Soft; how: string }[]>('sand');
    const towing = load<{ tow: string; trailer: string; loaded: string; kg: number; to60: number; stop60: number; sway: number }[]>('towing');
    const runs = [...load<{ id: string; runs: Record<string, Crossing> }[]>('course-1'), ...load<{ id: string; runs: Record<string, Crossing> }[]>('course-2')].sort((a, b) => Object.keys(V).indexOf(a.id) - Object.keys(V).indexOf(b.id));
    const face = (r: Hard) => [n(r.to60), n(r.to100), n(r.stop60), n(r.stop100), n(r.g, 2), `${n(Math.abs(r.lean), 1)}°`];
    const sandy = (s: Soft) => (s.bogged ? `bogged, ${n(s.buried * 100, 0)} cm down` : `${n(s.at10, 0)} km/h`);
    const how = (c: Crossing) => (c.through ? 'through' : c.drowned ? 'drowned' : c.tipped ? 'fell over' : 'stuck') + (c.scrapes > 0 ? `, ${c.scrapes} knock${c.scrapes === 1 ? '' : 's'}` : '');
    const page = `# Every vehicle on every surface

Made by \`pnpm proving\`; run it again after any change to a vehicle, a tyre or the simulation, and never edit it by hand.
These are the simulation's own numbers. Game values, not any maker's figures.

## Asphalt, dry

${table(['Vehicle', 'Kind', 'kg', 'kW', 'On the front', '0–60 s', '0–100 s', '60–0 m', '100–0 m', 'Cornering g', 'Lean', 'Top km/h'], hard.map((h) => [name(h.id), V[h.id]!.category, `${h.kg}`, `${h.kw}`, `${n(h.front * 100, 0)} %`, ...face(h.asphalt), n(h.asphalt.top, 0)]))}

## Gravel

${table(['Vehicle', '0–60 s', '0–100 s', '60–0 m', '100–0 m', 'Cornering g', 'Lean'], hard.map((h) => [name(h.id), ...face(h.gravel)]))}

## Deep dry sand, flat out from rest for ten seconds

${table(['Vehicle', 'Straight off the road', 'Set up for sand', 'How it was set up'], sand.map((s) => [name(s.id), sandy(s.road), sandy(s.set), s.how]))}

## Off-road course

Low range and lockers where fitted, at a careful pace. A knock is something under the body touching the ground.

${table(['Vehicle', ...course.features.map((f) => f.name)], runs.map((r) => [name(r.id), ...course.features.map((f) => how(r.runs[f.id]!))]))}

## Towing

Sway is how far the trailer still swings, seven seconds after a nudge at 100 km/h.

${table(['Vehicle and trailer', 'Trailer kg', 'Loaded', '0–60 s', '60–0 m', 'Sway'], towing.map((t) => [`${name(t.tow)} + ${T[t.trailer]!.name}`, `${t.kg}`, t.loaded, n(t.to60), n(t.stop60), `${n(t.sway)}°`]))}
`;
    mkdirSync(OUT, { recursive: true }); writeFileSync(`${OUT}proving-results.md`, page);
  };
}
