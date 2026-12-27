// Photographs driving in the running game: node vehicle-evidence.mjs <out folder> [name ...]. Build the game first. Somebody then has to look at them.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { openGame } from './bench.mjs';

// at: x, z, compass-from-south degrees. look: the trailing camera's turn and tilt. sec: seconds of driving before the picture.
const SHOTS = {
  'gravel-dust': { id: 'kestrel', at: [32, -70, -90], keys: ['KeyW'], sec: 5, look: [0.5, 0.05] },
  'sand-4h': { id: 'gibber', at: [-160, 70, -90], four: true, keys: ['KeyW'], sec: 4, look: [0.7, 0.1] },
  'off-road-moguls': { id: 'troopy', at: [38, 29, -90], four: true, crawl: true, sec: 5, look: [0.9, 0] },
  'ford': { id: 'gibber', at: [141, 60, -90], four: true, crawl: true, sec: 2, look: [0.8, 0.25] },
  'ford-fast': { id: 'gibber', at: [136, 90, -90], four: true, rolling: 38, keys: ['KeyW'], sec: 0.75, look: [2.5, 0.12] },
  'brake-and-indicator': { id: 'wattle', at: [-100, -70, -90], time: 'sunset', beam: 'low', turn: 'right', keys: ['KeyS'], rolling: 60, sec: 1.05, look: [0.35, 0] },
  'reverse-lamps': { id: 'kestrel', at: [-100, -70, -90], time: 'sunset', beam: 'low', keys: ['KeyS'], sec: 2.5, look: [-0.4, 0] },
  'headlights-low': { id: 'gibber', at: [-100, -70, -90], time: 'night', beam: 'low', sec: 0.6 },
  'headlights-high': { id: 'gibber', at: [-100, -70, -90], time: 'night', beam: 'high', sec: 0.6 },
  'driver-view': { id: 'gibber', at: [-100, -70, -90], time: 'noon', seat: 'driver', keys: ['KeyW'], sec: 4 },
  'driver-view-bike': { id: 'magpiemx', at: [32, -70, -90], time: 'noon', seat: 'driver', keys: ['KeyW'], sec: 3 },
  'driver-view-truck': { id: 'stringybark', at: [-100, -70, -90], time: 'noon', seat: 'driver', keys: ['KeyW'], sec: 5 },
};
// Other people on the road, a crash, and the two screens that are not driving.
const SCENES = {
  'traffic-day': { traffic: 6, run: traffic, time: '07:00' },
  'traffic-night': { traffic: 6, run: traffic, time: 'night' },
  'crash-90': { run: crash },
  'vehicle-list': { run: async (page) => { await page.keyboard.press('KeyV'); await page.waitForTimeout(1500); } },
  'touch': { width: 844, height: 390, touch: true, run: (page) => page.waitForTimeout(1500) },
};

/** Wait until two of them are near each other, then look at one from the verge. */
function traffic(page, { time }) {
  return page.evaluate(async (time) => {
    const { driving, sky, scene, engine } = window.tourn, frame = () => new Promise((ok) => engine.onEndFrameObservable.addOnce(ok));
    if (sky.time !== time) await sky.setTime(time);
    driving.current.place(12, -22, 60); driving.eyes.cut(); let n = 0; scene.onAfterPhysicsObservable.add(() => { n++; });
    const p = driving.current.sim.pos, off = (c) => Math.hypot(c.d.sim.pos.x - p.x, c.d.sim.pos.z - p.z), near = () => driving.traffic.cars.reduce((a, b) => (off(b) < off(a) ? b : a));
    const beside = (c) => driving.traffic.cars.filter((o) => o !== c && Math.hypot(o.d.sim.pos.x - c.d.sim.pos.x, o.d.sim.pos.z - c.d.sim.pos.z) < 45).length;
    while (n < 60 * 90 && !(n > 240 && near().d.sim.kmh > 15 && off(near()) < 60 && beside(near()))) await frame();
    scene.physicsEnabled = false; const c = near(), v = c.d.sim, cam = scene.activeCamera; // from the verge ahead of it, the way somebody waiting to cross would see it
    scene.onBeforeRenderObservable.add(() => { cam.upVector.set(0, 1, 0); cam.position.set(v.pos.x + v.fwd.x * 9 + v.left.x * 5, 0, v.pos.z + v.fwd.z * 9 + v.left.z * 5); cam.position.y = driving.current.sim.pos.y + 0.9; cam.setTarget(cam.position.clone().set(v.pos.x - v.fwd.x * 6 - v.left.x * 2, v.pos.y - 0.1, v.pos.z - v.fwd.z * 6 - v.left.z * 2)); });
    for (let i = 0; i < 3; i++) await frame();
    return `${c.d.spec.id} ${off(c).toFixed(0)} m away doing ${c.d.sim.kmh.toFixed(0)} km/h, ${c.head.why}, indicator ${c.d.lamps.indicator}, lights ${c.d.lamps.beam}`;
  }, time);
}

/** Drive into the corner of a parked truck at 90 km/h. */
function crash(page) {
  return page.evaluate(async () => {
    const { driving, scene, engine } = window.tourn, frame = () => new Promise((ok) => engine.onEndFrameObservable.addOnce(ok)); driving.change('wattle');
    const d = driving.current, v = d.sim, other = driving.fleet.add({ vehicle: 'stringybark', parts: [] }, -150.6, -30, 90); d.place(-150, -60, 0);
    v.vel.x = v.fwd.x * 25; v.vel.z = v.fwd.z * 25; for (const w of v.wheels) w.spin = 25 / w.spec.radius;
    let n = 0; scene.onAfterPhysicsObservable.add(() => { n++; }); while (n < 240) await frame();
    driving.fleet.remove(other); driving.eyes.turn = Math.PI - 0.6; driving.eyes.tilt = 0.12; for (let i = 0; i < 3; i++) await frame();
    return `${Math.round(d.damage.percent)}% damaged, ${d.damage.wear.dents.length} dents`;
  });
}

const [out, ...asked] = process.argv.slice(2), names = asked.filter((n) => n in SHOTS), shots = asked.length ? names : Object.keys(SHOTS);
mkdirSync(out, { recursive: true });
const save = async (page, name, seen) => { await page.screenshot({ path: join(out, `${name}.jpg`), type: 'jpeg', quality: 86 }); console.log(`${name}: ${seen ?? 'taken'}`); };
for (const [name, s] of Object.entries(SCENES)) {
  if (asked.length && !asked.includes(name)) continue;
  const g = await openGame({ width: 1280, height: 720, scale: 1.5, map: 'test-ground', ...s }); await save(g.page, name, await s.run(g.page, s)); await g.close(); if (g.faults.length) throw new Error(g.faults.join('\n'));
}
if (!shots.length) process.exit(0);
const { page, faults, close } = await openGame({ width: 1280, height: 720, scale: 1.5, map: 'test-ground' });
for (const name of shots) {
  const seen = await page.evaluate(async (s) => {
    const { driving, sky, engine, scene } = window.tourn; scene.physicsEnabled = true; const key = (code, on) => { dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code })); };
    const want = s.time ?? '07:00'; if (sky.time !== (want === 'noon' ? '12:00' : want)) await sky.setTime(want === 'noon' ? '12:00' : want);
    if (driving.current.spec.id !== s.id) driving.change(s.id);
    const d = driving.current, v = d.sim, at = s.at;
    d.place(...at); driving.eyes.seat = s.seat ?? 'chase'; driving.eyes.cut(); driving.eyes.turn = s.look?.[0] ?? 0; driving.eyes.tilt = s.look?.[1] ?? 0; d.lamps.beam = s.beam ?? 'off'; d.lamps.signal('off'); if (s.turn) d.lamps.signal(s.turn); v.running = true; v.transfer(!!s.four, false);
    if (s.rolling) { const m = s.rolling / 3.6; v.vel.x = v.fwd.x * m; v.vel.z = v.fwd.z * m; for (const w of v.wheels) w.spin = m / w.spec.radius; }
    let n = 0; const o = scene.onAfterPhysicsObservable.add(() => { n++; }), keys = driving.fleet.drivers.get(d);
    if (s.crawl) driving.fleet.drivers.set(d, () => { const c = v.controls, want = 7 / 3.6; c.hand = 0; c.steer = 0; c.throttle = Math.max(0, Math.min(1, (want - v.speed) * 0.45 + 0.12)); c.brake = 0; });
    if (s.rolling) while (n < 1) await new Promise((ok) => engine.onEndFrameObservable.addOnce(ok)); // let it notice it is moving
    for (const k of s.keys ?? []) key(k, true); while (n < s.sec * 60) await new Promise((ok) => engine.onEndFrameObservable.addOnce(ok)); scene.onAfterPhysicsObservable.remove(o); scene.physicsEnabled = false; // hold the moment for the picture
    for (let i = 0; i < 2; i++) await new Promise((ok) => engine.onEndFrameObservable.addOnce(ok));
    window.after = () => { for (const k of s.keys ?? []) key(k, false); if (keys) driving.fleet.drivers.set(d, keys); };
    return `${v.kmh.toFixed(0)} km/h on ${v.wheels[0].surface?.name}, at ${v.pos.x.toFixed(0)}, ${v.pos.z.toFixed(0)}, gear ${v.drive.gear}`;
  }, SHOTS[name]);
  await save(page, name, seen); await page.evaluate(() => { window.after(); });
}
await close(); if (faults.length) throw new Error(faults.join('\n'));
