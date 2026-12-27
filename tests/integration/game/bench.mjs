// Opens the game in a real browser for the tests and the evidence pictures. Uses the machine's own Playwright; do not add it to package.json.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join, resolve } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
export const ROOT = resolve(import.meta.dirname, '../../..');
const DIST = process.env.TOURN_DIST ?? join(ROOT, 'apps/game/dist');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json', '.webp': 'image/webp', '.glb': 'model/gltf-binary' };

/** Serve the finished build, open it, and wait for the world. `faults` collects every error, warning and failed request. */
export async function openGame({ width = 1280, height = 720, scale = 1, touch = false, map = 'proving-ground', traffic = 0 } = {}) {
  const server = createServer(async (req, res) => {
    const file = resolve(DIST, '.' + decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
    try {
      if (!file.startsWith(DIST)) throw new Error('outside the build');
      const body = await readFile(file);
      res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream').end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, hasTouch: touch });
  const faults = [];
  page.on('pageerror', (e) => faults.push(`error: ${e.message}`));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GL Driver Message|GPU stall/.test(m.text()) && faults.push(`${m.type()}: ${m.text()}`));
  page.on('response', (r) => r.status() >= 400 && !r.url().endsWith('favicon.ico') && faults.push(`${r.status()}: ${r.url()}`));
  await page.goto(`http://127.0.0.1:${server.address().port}/?bench&map=${map}&traffic=${traffic}`);
  try {
    await page.waitForFunction(() => window.tourn || /could not start/.test(document.querySelector('#note').textContent), null, { timeout: 90_000 });
  } catch (e) {
    faults.push(`never started: ${e.message}`);
  }
  return { page, faults, close: () => Promise.all([browser.close(), new Promise((done) => server.close(done))]) };
}

/** Photograph the world from a point, looking at another, at one of the four set times. Height is above the land under the camera. */
export async function photograph(page, { from, to, time, path, view }) {
  await page.evaluate(
    async ({ from, to, time, view }) => {
      const { scene, sky, walker, engine } = window.tourn;
      if (time && sky.time !== time) await sky.setTime(time);
      const cam = walker.camera;
      window.stay && scene.onBeforeCameraRenderObservable.remove(window.stay);
      window.stay = scene.onBeforeRenderObservable.add(() => {
        cam.position.set(...from);
        cam.setTarget(cam.position.clone().set(...to));
        if (view) cam.fov = (view * Math.PI) / 180;
      });
      document.querySelector('#note').classList.add('gone');
      await scene.whenReadyAsync();
      for (let i = 0; i < 4; i++) await new Promise((done) => engine.onEndFrameObservable.addOnce(done));
    },
    { from, to, time, view },
  );
  await page.waitForTimeout(700);
  await page.screenshot({ path, ...(path.endsWith('.jpg') && { type: 'jpeg', quality: 88 }) });
}
