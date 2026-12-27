// Drives every vehicle on every kind of ground in the real game, in a real browser, with real key presses.
// node tests/integration/game/driving.mjs report   writes what the parts found to production/qa/evidence/vehicles/browser-drives.md
// node tests/integration/game/driving.mjs [part of [ground]]   e.g. "1 3", "2 3" and "3 3" side by side. Build the game first.
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT, openGame } from './bench.mjs';

const PARTS = join(tmpdir(), 'tourn-driving');
if (process.argv[2] === 'report') {
  const best = new Map(); for (const f of (await readdir(PARTS)).sort()) for (const r of JSON.parse(await readFile(join(PARTS, f), 'utf8'))) best.set(`${r.id} ${r.ground}`, r); // 'all' first, then any ground driven again on its own
  const rows = [...best.values()], ids = [...new Set(rows.map((r) => r.id))].sort(), g = ['asphalt', 'gravel', 'sand', 'off-road'], cell = (r) => (r ? `${r.kmh} km/h, ${r.far} m${r.four ? ', 4H' : ''}${r.ground === 'sand' && r.kmh < 3 ? ', bogged' : ''}` : 'not driven');
  const out = ['# Every vehicle on every surface, in the game', '', `Made by \`tests/integration/game/driving.mjs\` on ${new Date().toISOString().slice(0, 10)}: the finished build, in Chromium, with Havok running. Asphalt, gravel and sand: the W key held for five seconds from rest, then the brakes checked. Off-road: nine seconds at walking pace over the offset moguls. Each cell is the speed at the end and how far it got. Four-wheel drive is switched on where the vehicle has it, off the hard surfaces only.`, '', 'Bogged is the right answer for a road car, a truck or a road bike in deep dry sand, and for the small trail bike until its tyres are let down: with 10 psi it rides away (see proving-results.md). A two-wheel drive that stops on the moguls has a wheel in the air.', '', '| Vehicle | Asphalt | Gravel | Sand | Off-road |', '|---|---|---|---|---|', ...ids.map((id) => `| ${id} | ${g.map((k) => cell(rows.find((r) => r.id === id && r.ground === k))).join(' | ')} |`), ''];
  await mkdir(join(ROOT, 'production/qa/evidence/vehicles'), { recursive: true }); await writeFile(join(ROOT, 'production/qa/evidence/vehicles/browser-drives.md'), out.join('\n')); console.log(`${rows.length} drives written up`); process.exit(0);
}
const [part, of] = [Number(process.argv[2] ?? 1), Number(process.argv[3] ?? 1)], SECONDS = 5;
const PLACES = { asphalt: [-160, -70, 'asphalt'], gravel: [32, -70, 'gravel'], sand: [-160, 70, 'sand'], 'off-road': [38, 29, 'dirt'] };
const only = process.argv[4], grounds = Object.entries(PLACES).filter(([g]) => !only || g === only);
const all = JSON.parse(await readFile(join(ROOT, 'apps/game/src/data/vehicles/vehicles.json'), 'utf8')).items, ids = (Array.isArray(all) ? all.map((v) => v.id) : Object.keys(all)).filter((_, i) => i % of === part - 1);
const { page, faults, close } = await openGame({ width: 480, height: 270, map: 'test-ground' });
const rows = [], bad = [];
/** Run the game for so many seconds of its own time. */
const run = (s) => page.evaluate(async (s) => { const { scene, engine } = window.tourn; let n = 0; const o = scene.onAfterPhysicsObservable.add(() => { n++; }); while (n < s * 60) await new Promise((ok) => engine.onEndFrameObservable.addOnce(ok)); scene.onAfterPhysicsObservable.remove(o); }, s);
const read = () => page.evaluate(() => { const v = window.tourn.driving.current.sim; return { x: v.pos.x, z: v.pos.z, y: v.pos.y, up: v.up.y, kmh: v.speed * 3.6, dial: document.querySelector('.speed').textContent, wheels: v.dial, on: v.wheels.map((w) => w.surface?.name ?? ''), sunk: Math.max(...v.wheels.map((w) => w.sink)), slip: Math.max(...v.wheels.map((w) => w.slipSpeed)), gear: v.drive.gear, bike: !!v.spec.bike }; });

for (const id of ids) {
  await page.evaluate((id) => { window.tourn.driving.change(id); }, id);
  for (const [ground, [x, z]] of grounds) {
    const has4 = await page.evaluate(([x, z, loose]) => { const { driving } = window.tourn, d = driving.current; for (const r of d.damage.repairs()) d.damage.repair(r.id); d.sim.running = true; d.place(x, z, -90); driving.eyes.cut(); d.sim.transfer(false, false); return loose ? d.sim.transfer(true, false) === '' && d.sim.drive.four : false; }, [x, z, ground === 'sand' || ground === 'off-road']);
    await run(0.6); const from = await read();
    const careful = ground === 'off-road'; // offset moguls are walked through, not charged at: a steady foot instead of a key
    if (careful) await page.evaluate(() => { const { driving } = window.tourn, { fleet, current: d } = driving; window.keys = fleet.drivers.get(d); fleet.drivers.set(d, () => { const v = d.sim, c = v.controls, want = 9 / 3.6; c.hand = 0; c.steer = 0; c.throttle = Math.max(0, Math.min(1, (want - v.speed) * 0.45 + 0.12)); c.brake = v.speed > want + 1 ? 0.3 : 0; }); });
    else await page.keyboard.down('KeyW');
    await run(careful ? 9 : SECONDS); const to = await read(); await page.keyboard.up('KeyW'); if (careful) await page.evaluate(() => { const { driving } = window.tourn; driving.fleet.drivers.set(driving.current, window.keys); });
    await page.keyboard.down('KeyS'); await run(1); const slow = await read(); await page.keyboard.up('KeyS');
    const far = Math.hypot(to.x - from.x, to.z - from.z), name = `${id} on ${ground}`;
    rows.push({ id, ground, four: has4, kmh: Math.round(to.kmh), far: +far.toFixed(1), slip: +to.slip.toFixed(1), sunk_mm: Math.round(to.sunk * 1000), on: to.on[0] });
    if (![to.x, to.y, to.z, to.up, to.kmh].every(Number.isFinite)) bad.push(`${name}: its numbers broke`);
    if (to.up < 0.75) bad.push(`${name}: fell over (${to.up.toFixed(2)})`);
    if (ground === 'sand' ? far < 0.05 : far < 6) bad.push(`${name}: only went ${far.toFixed(1)} m`);
    if (to.kmh > 8 && slow.kmh > to.kmh - 3) bad.push(`${name}: the brakes did nothing (${to.kmh.toFixed(0)} to ${slow.kmh.toFixed(0)})`);
    if (Math.abs(Number(to.dial) - to.wheels) > 14) bad.push(`${name}: the dash said ${to.dial} with the wheels doing ${to.wheels.toFixed(0)}`); // it shows wheel speed, as real ones do, and is up to a picture old
  }
}
for (const [ground, [, , kind]] of grounds) { const names = new Set(rows.filter((r) => r.ground === ground).map((r) => r.on)); if (names.size !== 1 || !new RegExp({ asphalt: 'asphalt|bitumen', gravel: 'gravel', sand: 'sand', dirt: 'dirt' }[kind], 'i').test([...names][0])) bad.push(`${ground} was really ${[...names]}`); }
// reverse, by holding the brake
await page.evaluate(() => { const { driving } = window.tourn; driving.change('gibber').place(-100, -70, -90); }); await run(0.5); await page.keyboard.down('KeyS'); await run(3); const back = await read(); await page.keyboard.up('KeyS'); if (back.gear !== -1 || back.kmh > -3) bad.push(`holding the brake does not reverse: gear ${back.gear}, ${back.kmh.toFixed(1)} km/h`);
bad.push(...faults); await close();
await mkdir(PARTS, { recursive: true }); await writeFile(join(PARTS, `${only ?? 'all'}-${part}-${of}.json`), JSON.stringify(rows));
console.log(rows.map((r) => `${r.id.padEnd(13)}${r.ground.padEnd(10)}${r.four ? '4H ' : '2H '}${String(r.kmh).padStart(4)} km/h ${String(r.far).padStart(6)} m  slip ${r.slip}  sunk ${r.sunk_mm} mm`).join('\n'));
console.log(bad.length ? `\nFAULTS\n${bad.join('\n')}` : `\nAll ${rows.length} drives good`); process.exit(bad.length ? 1 : 0);
