// Uses the workshop the way a player does, in the running game: node workshop.mjs [folder for the pictures] [desktop | phone | memory]. Build the game first.
// Keys on a desktop and thumbs on a phone: gear goes on and comes off, paint changes, and all of it is still there after the page is loaded again.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { openGame } from './bench.mjs';

const [out, only] = process.argv.slice(2), bad = [], check = (ok, what) => { if (!ok) bad.push(what); };
if (out) mkdirSync(out, { recursive: true });

/** What the vehicle being driven is made of, and how many pieces of gear can be seen on it. */
const car = (page) => page.evaluate(() => {
  const d = window.tourn.driving.current; if (!d) return null;
  return { id: d.spec.id, parts: d.spec.build.parts, colour: d.spec.build.colour ?? null, mass: d.spec.mass, assets: [...new Set(d.look.root.getChildMeshes().filter((m) => m.isEnabled()).map((m) => m.name.split(' ')[1]))], finished: d.look.casts.some((m) => m.skeleton) };
});
const finished = (page) => page.waitForFunction(() => window.tourn?.driving.current?.look.casts.some((m) => m.skeleton), null, { timeout: 150_000 });
const settle = (page) => page.evaluate(async () => { const { engine, scene } = window.tourn; await scene.whenReadyAsync(); for (let i = 0; i < 8; i++) await new Promise((ok) => engine.onEndFrameObservable.addOnce(ok)); document.querySelector('#note').classList.add('gone'); });
/** Stop drawing while it is being clicked, and start again to look: without a graphics card every picture holds the page up for half a second. */
const still = (page) => page.evaluate(() => { const { engine } = window.tourn; window.loops = [...engine.activeRenderLoops]; engine.stopRenderLoop(); });
const moving = (page) => page.evaluate(() => { const { engine } = window.tourn; for (const f of window.loops ?? []) engine.runRenderLoop(f); window.loops = null; });
const row = (page, name) => page.locator('.shop [data-part]', { has: page.locator('b', { hasText: name }) });
const FULL = { width: 1280, height: 720 }, SMALL = { width: 640, height: 360 };   // the picture is drawn without a graphics card here: small while it is only being clicked
const shot = async (page, name, size) => { if (out) { if (size) await page.setViewportSize(size); await settle(page); await page.screenshot({ path: join(out, `${name}.jpg`), type: 'jpeg', quality: 86 }); if (size) await page.setViewportSize(SMALL); } };

async function desktop() {
  const { page, faults, close } = await openGame({ ...SMALL, scale: out ? 1.5 : 1, map: 'test-ground' }); page.setDefaultTimeout(150_000);
  await page.evaluate(() => { window.tourn.driving.change('gibber'); }); await finished(page);
  await page.evaluate(() => { window.tourn.driving.current.sim.controls.hand = 1; });
  await page.keyboard.press('KeyB'); check(await page.locator('.shop').isVisible(), 'B does not open the workshop');
  const before = await car(page);
  check(await row(page, 'Hard-shell rooftop tent').isDisabled(), 'the tent can go on with no rack under it');
  await still(page); for (const name of ['Steel bull bar', 'Pair of 9-inch driving lights', 'Flat roof rack', 'Hard-shell rooftop tent', '2.5 m side awning', 'Recovery boards', '40-inch LED light bar', 'UHF radio']) await row(page, name).click();
  await moving(page); await finished(page); const kitted = await car(page);
  check(kitted.parts.length === before.parts.length + 8, `8 parts chosen, ${kitted.parts.length - before.parts.length} on the car`); check(kitted.mass > before.mass + 150, 'the gear weighs nothing');
  for (const a of ['gibber_bullbar', 'spotlight_nine', 'rack_platform', 'tent_hardshell', 'awning_bag', 'recovery_boards', 'light_bar_forty', 'uhf_aerial']) check(kitted.assets.includes(a), `${a} is fitted and cannot be seen`);
  await shot(page, 'workshop-touring', FULL);
  await still(page); await page.locator('.shop [data-job=Paint]').click(); await page.getByLabel('Desert sand').click(); await moving(page); await finished(page); check(/b39a73/.test((await car(page)).colour ?? ''), 'the respray did not take');
  await shot(page, 'workshop-paint', FULL);
  await still(page); await page.locator('.shop [data-job=Touring]').click(); await row(page, 'Flat roof rack').click(); await moving(page); const bare = await car(page);
  check(!bare.parts.some((p) => ['roofrack', 'rooftop-tent', 'awning', 'boards', 'light-bar'].includes(p)) && bare.parts.includes('bullbar'), 'taking the rack off leaves things hanging in the air');
  await page.keyboard.press('Escape'); check(!(await page.locator('.shop').isVisible()), 'Escape does not shut the workshop'); check(await page.evaluate(() => window.tourn.driving.eyes.show === null) && await page.locator('.dash').isVisible(), 'the driver does not get the dash and the road back');
  await close(); return faults.map((f) => `desktop: ${f}`);
}

/** Gear and paint are still on after the page is loaded again. */
async function memory() {
  const { page, faults, close } = await openGame({ ...SMALL, map: 'test-ground' }); page.setDefaultTimeout(150_000);
  await page.evaluate(() => { window.tourn.driving.change('gibber'); }); await finished(page); await still(page);
  await page.keyboard.press('KeyB'); await row(page, 'Steel bull bar').click(); await page.locator('.shop [data-job=Paint]').click(); await page.getByLabel('Reef blue').click(); const left = await car(page);
  await page.reload({ waitUntil: 'commit' }); await page.waitForFunction(() => window.tourn, null, { polling: 500 }); await page.evaluate(() => { window.tourn.driving.change('gibber'); });
  const again = await car(page); check(again.parts.includes('bullbar') && again.parts.join() === left.parts.join() && again.colour === left.colour && /2a6f88/.test(again.colour), `forgotten after loading the page again: ${JSON.stringify(again)}`);
  await close(); return faults.map((f) => `memory: ${f}`);
}

async function phone() {
  const { page, faults, close } = await openGame({ width: 844, height: 390, scale: out ? 2 : 1, touch: true, map: 'test-ground' }); page.setDefaultTimeout(150_000);
  await page.evaluate(() => { window.tourn.driving.change('gibber'); }); await finished(page);
  await still(page); const list = page.locator('.tools [data-b=list]'); if (await list.isVisible()) await list.tap(); else await page.keyboard.press('KeyV');
  await page.locator('.panel .link').tap(); check(await page.locator('.shop').isVisible(), 'the Workshop button in the vehicle list does not open it');
  await row(page, 'Steel bull bar').tap(); await moving(page); await finished(page); check((await car(page)).parts.includes('bullbar'), 'a tap does not fit the bar');
  const small = await page.evaluate(() => [...document.querySelectorAll('.shop button')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 43.5).map((b) => b.textContent)); check(!small.length, `too small for a thumb: ${small}`);
  const box = await page.locator('.shop').boundingBox(); check(box.y >= 0 && box.y + box.height <= 390, 'the workshop runs off the screen'); check((box.width * box.height) / (844 * 390) <= 0.42, 'the workshop covers too much of the screen');
  check(await page.evaluate(() => { const n = document.querySelector('.shop nav'); return n.scrollWidth <= n.clientWidth; }), 'the jobs do not all fit across the top');
  await shot(page, 'workshop-phone'); await close(); return faults.map((f) => `phone: ${f}`);
}

const faults = (await Promise.all([desktop, phone, memory].filter((f) => !only || f.name === only).map((f) => f()))).flat();
if (bad.length || faults.length) { console.error([...bad, ...new Set(faults)].join('\n')); process.exit(1); }
console.log('The workshop works, with keys and with thumbs.');
