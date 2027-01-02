// Photographs one finished vehicle in the running game, the same set for every vehicle: node model-evidence.mjs <out folder> <vehicle id> [name ...].
// It also stops if the lamps do not shine at night.
// A measured car can be photographed from where a real photographer stood, to lay beside the real one: ask for as-st1, as-st2, or as-st1-cloud for the light the real one stood in (the keys in design/art/measured/<car>.json).
// Build the game first (TOURN_DIST points at another build). Somebody then has to look at them and score them: design/art/approval.md, step 5.
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { openGame } from './bench.mjs';

// from and to are metres from the middle of the vehicle: right-hand rules of the game, x to its left, y up, z forward.
const PAD = [-100, -70, -90], DIRT = [205, 200, -90], AT = [0, 0.85, 0], LIDS = ['door_front_l', 'door_front_r', 'door_rear_l', 'door_rear_r', 'bonnet', 'tailgate', 'hatch', 'barn_left', 'barn_right'];
const VIEWS = {
  'front-0700': { from: [4.4, 1.6, 5.2], to: AT },
  'rear-1200': { from: [-3.6, 1.6, -5.2], to: AT, time: '12:00' },
  'side-1200': { from: [-7.2, 1.5, 0], to: [0, 0.95, 0], time: '12:00' },
  'sunset': { from: [-4.6, 1.3, 4.6], to: AT, time: 'sunset', beam: 'low' },
  'night-lamps': { from: [-3.4, 1.3, 6.2], to: AT, time: 'night', beam: 'low', signal: 'hazard', shines: 'white' },
  'night-tail': { from: [2.6, 1.4, -5.6], to: AT, time: 'night', beam: 'low', brake: 1, shines: 'red' },
  'close-2m': { from: [-2.3, 1.55, 2.9], to: [-0.5, 0.75, 1.3] },
  'under-1200': { from: [1.7, 0.3, -5.4], to: [-0.5, 0.5, 1.0], time: '12:00' }, // the insides of the wheels, the axles and the floor
  'far-50m': { from: [-30, 2.2, 40], to: AT },
  'on-dirt-1200': { from: [-3.6, 1.6, -5.2], to: AT, time: '12:00', at: DIRT },
  'everything-open': { from: [-4.9, 2.7, 5.0], to: [0, 0.9, 0], open: LIDS },
  'engine-bay': { from: [0.9, 1.95, 3.0], to: [0, 0.85, 1.35], open: ['bonnet'], time: '12:00' },
  'cargo': { from: [0.3, 1.75, -4.1], to: [0, 0.75, -1.9], open: ['tailgate', 'hatch', 'barn_left', 'barn_right'], time: '12:00' },
  'cabin-day': { seat: 'driver', turn: -0.45, tilt: 0.3, time: '12:00' },
  'cabin-night': { seat: 'driver', turn: 0, tilt: 0.25, time: 'night', beam: 'low' },
  'other-colour': { from: [4.4, 1.6, 5.2], to: AT, colour: 1 },
  'dented': { from: [-3.6, 1.5, 4.6], to: [0, 0.8, 0.8], dents: [[[-0.75, 0.75, 2.2], [0.35, 0, -1], 14], [[-0.95, 0.9, 0.2], [1, 0, 0], 9]] },
};

/** The view of a photograph the car was measured from: same place, same way round, same height of picture. The width is the game's, so trim the sides to match. */
const asPhotographed = (vehicle, name) => {
  const [, key, cloud] = /^(.+?)(-cloud)?$/.exec(name); // the real cars were photographed under cloud: only the same light tells whether a colour is right
  const folder = resolve(import.meta.dirname, '../../../design/art/measured'), read = (f) => JSON.parse(readFileSync(join(folder, f), 'utf8'));
  for (const f of readdirSync(folder).filter((n) => n.endsWith('.json') && !n.endsWith('.solved.json'))) {
    const car = read(f), solved = f.replace('.json', '.solved.json'); if (car.vehicle !== vehicle || !car.photos[key] || !existsSync(join(folder, solved))) continue;
    const [a, b, c, x, y, z, focal, cx, cy] = read(solved).cameras[key], [w, h] = car.photos[key].size, n = Math.hypot(a, b, c), k = [a / n, b / n, c / n], s = Math.sin(n), t = 1 - Math.cos(n);
    const turn = (i, j) => (i === j ? 1 - t : 0) + t * k[i] * k[j] + s * (i === j ? 0 : ((j - i + 3) % 3 === 1 ? -1 : 1) * k[3 - i - j]); // rows: right, down and forward, as photofit.py has them
    const { about, sit, nod } = car.stance ?? { about: 0, sit: 0, nod: 0 }, stand = ([p, q, r]) => [p, q - nod * (r - about), r + nod * q - sit]; // the measured body comes down onto its wheels: the camera comes with it
    const lean = ([p, q, r]) => [p, q - nod * r, r + nod * q], game = ([p, q, r]) => [p, r, -q], row = (i) => [turn(i, 0), turn(i, 1), turn(i, 2)], f_ = Math.exp(focal), away = row(2).map((v, i) => v * f_ + row(0)[i] * (w / 2 - cx) + row(1)[i] * (h / 2 - cy));
    return { from: game(stand([x, y, z])), to: game(stand([x + away[0], y + away[1], z + away[2]])), up: game(lean(row(1).map((v) => -v))), steer: car.photos[key].steer, fov: 2 * Math.atan(h / 2 / f_), time: cloud ? 'cloud' : '07:00', at: [PAD[0], PAD[1], -50 - (Math.atan2(x, -y) * 180) / Math.PI] }; // parked so the morning sun is behind the camera, whichever side it is
  }
  throw new Error(`${vehicle} was not measured from a photograph called ${key}`);
};

/** How many points of a picture are lit in that colour, leaving out the corner with the speed in it. */
const lit = (page, jpeg, colour) => page.evaluate(async ([data, colour]) => {
  const im = await createImageBitmap(await (await fetch(`data:image/jpeg;base64,${data}`)).blob()), c = new OffscreenCanvas(im.width, im.height).getContext('2d'); c.drawImage(im, 0, 0);
  const d = c.getImageData(0, 0, im.width, Math.floor(im.height * 0.75)).data; let n = 0;
  for (let i = 0; i < d.length; i += 4) if (colour === 'red' ? d[i] > 200 && d[i + 1] < 120 && d[i + 2] < 120 : Math.min(d[i], d[i + 1], d[i + 2]) > 225) n++;
  return n;
}, [jpeg.toString('base64'), colour]);

const [out, id, ...asked] = process.argv.slice(2);
if (!out || !id) { console.error('node model-evidence.mjs <out folder> <vehicle id> [name ...]'); process.exit(2); }
const about = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../../apps/game/src/data/vehicles/vehicles.json'), 'utf8')).items[id];
if (!about?.model) { console.error(`There is no finished vehicle called ${id}.`); process.exit(2); }
mkdirSync(out, { recursive: true });
const { page, faults, close } = await openGame({ width: 1280, height: 720, scale: 1.5, map: 'test-ground' });
page.setDefaultTimeout(180000); // a busy machine without a graphics card is slow
// The places above suit a wagon 4.8 m long. Anything longer or shorter is looked at from as many times its own length, so a truck fits in the picture and a dirt bike fills it.
const TOURING = ['bullbar', 'spotties', 'roofrack', 'boards', 'awning', 'rooftop-tent', 'light-bar', 'uhf']; // all the gear that has a shape of its own
const big = about.dims.length / 4.81, tall = about.dims.height / 1.815, fit = ([x, y, z]) => [x * big, y * tall, z * big];
if (id !== 'gibber') for (const v of Object.values(VIEWS)) if (v.from && v.to) { v.from = fit(v.from); v.to = fit(v.to); }
if (about.fit) Object.assign(VIEWS, { 'touring': { from: fit([5.0, 2.2, 5.4]), to: fit([0, 1.1, 0]), gear: TOURING }, 'touring-rear': { from: fit([-4.4, 2.4, -5.0]), to: fit([0, 1.2, 0]), time: '12:00', gear: TOURING }, 'touring-night': { from: fit([-3.4, 1.9, 6.4]), to: fit([0, 1.1, 0]), time: 'night', beam: 'high', gear: TOURING } });
const lamps = id !== 'magpiemx'; // a motocross bike has none
for (const name of asked) if (name.startsWith('as-')) VIEWS[name] = asPhotographed(id, name.slice(3));

/** Put a fresh vehicle on its spot, set up as the view asks, and the camera where the view says. */
const stage = (view) => page.evaluate(async ({ s, id, pad, parts, colours }) => {
  const { driving, sky, scene, engine } = window.tourn, frame = () => new Promise((ok) => engine.onEndFrameObservable.addOnce(ok)), time = s.time ?? '07:00';
  if (sky.time !== time) await sky.setTime(time); scene.physicsEnabled = true;
  // one of its own colours, and undented: a fresh one whenever the last picture changed it
  if (driving.current) { const old = driving.current; driving.leave(); driving.fleet.remove(old); }
  const d = driving.fleet.add({ vehicle: id, parts: [...parts, ...(s.gear ?? [])], colour: colours[s.colour ?? 0] }, ...(s.at ?? pad)); driving.enter(d);
  const finished = () => d.look.casts.some((m) => m.skeleton), till = Date.now() + 120000; while (!finished() && Date.now() < till) await frame(); // its finished body may still be loading, and only that one has bones
  if (!finished()) throw new Error(`the finished body of ${id} never turned up: is it in assets/exports/index.json?`);
  d.doors.shut(); d.lamps.beam = s.beam ?? 'off'; if (s.signal) d.lamps.signal(s.signal); driving.eyes.seat = s.seat ?? 'chase'; driving.eyes.cut(); driving.eyes.turn = s.turn ?? 0; driving.eyes.tilt = s.tilt ?? 0;
  driving.fleet.drivers.set(d, () => { const c = d.sim.controls; c.steer = (s.steer ?? 0) / d.spec.data.steering.lock; c.throttle = 0; c.brake = s.brake ?? 0; c.hand = s.brake ? 0 : 1; });
  let n = 0; const count = scene.onAfterPhysicsObservable.add(() => { n++; }); while (n < 90 || (s.signal && d.lamps.state.turnLeft < 0.9 && n < 300)) { await frame(); d.doors.shut(); } scene.onAfterPhysicsObservable.remove(count); scene.physicsEnabled = false;
  for (const way of s.open ?? []) d.look.open(way, 1); for (const hit of s.dents ?? []) d.damage.hit(...hit);
  if (window.stay) scene.onBeforeRenderObservable.remove(window.stay); window.stay = null;
  const r = d.look.root, V = r.position.constructor, out = (p) => new V(...p).applyRotationQuaternionInPlace(r.rotationQuaternion).addInPlace(r.position);
  if (s.from) window.stay = scene.onBeforeRenderObservable.add(() => { const c = scene.activeCamera; c.upVector.copyFrom(s.up ? new V(...s.up).applyRotationQuaternionInPlace(r.rotationQuaternion) : V.Up()); c.position.copyFrom(out(s.from)); c.setTarget(out(s.to)); c.fov = s.fov ?? (45 * Math.PI) / 180; });
  document.querySelector('#note')?.classList.add('gone'); await scene.whenReadyAsync(); for (let i = 0; i < 4; i++) await frame();
  return `${d.look.ways.length} things open, colour ${d.spec.build.colour}, ${sky.time}`;
}, { s: view, id, pad: PAD, parts: about.parts, colours: about.colours });
for (const [name, view] of Object.entries(VIEWS)) {
  if (asked.length && !asked.includes(name)) continue;
  // The same picture with every lamp off comes first: small modern lamps light few points, so what counts is how many more there are with them on.
  let dark = 0;
  if (view.shines && lamps) { await stage({ ...view, beam: 'off', signal: undefined, brake: 0 }); dark = await lit(page, await page.screenshot({ type: 'jpeg', quality: 86 }), view.shines); }
  const seen = await stage(view);
  const jpeg = await page.screenshot({ path: join(out, `${id}-${name}.jpg`), type: 'jpeg', quality: 86 }), n = view.shines ? await lit(page, jpeg, view.shines) : null; console.log(`${name}: ${seen}${n === null ? '' : `, ${n} points lit ${view.shines}, ${dark} with the lamps off`}`);
  if (lamps && n !== null && n - dark < 150) faults.push(`${name}: the lamps do not shine`);
}
await close(); if (faults.length) throw new Error([...new Set(faults)].join('\n'));
