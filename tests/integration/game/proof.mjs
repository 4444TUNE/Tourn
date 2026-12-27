// Proves the finished assets inside the running game. Each part stands alone: node proof.mjs assets|walking|touch|sky|all
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { openGame, ROOT } from './bench.mjs';
import { skyOverLand } from './sky-check.mjs';

const catalogue = JSON.parse(readFileSync(join(ROOT, 'assets/exports/index.json'), 'utf8')).assets;
const player = JSON.parse(readFileSync(join(ROOT, 'apps/game/src/data/player.json'), 'utf8'));
const results = [];
const check = (what, ok, detail = '') => results.push({ what, ok: Boolean(ok), detail });
const near = (a, b, share) => Math.abs(a - b) <= Math.abs(b) * share;

const parts = {
  async assets() {
    const { page, faults, close } = await openGame({ width: 320, height: 180 });
    const seen = await page.evaluate(() =>
      window.tourn.placed.map(({ id, view, body }) => {
        const m = view.sourceMesh;
        const box = m.getBoundingInfo().boundingBox;
        const paint = m.material;
        const maps = [paint.albedoTexture, paint.bumpTexture, paint.metallicTexture];
        return { id, size: box.maximum.subtract(box.minimum).asArray(), low: box.minimum.y, tangents: m.isVerticesDataPresent('tangent'), uvs: m.isVerticesDataPresent('uv'), maps: maps.map((t) => (t?.isReady() ? t.getSize().width : 0)), mirrored: view.getWorldMatrix().determinant() < 0, solid: Boolean(body.shape), triangles: m.getTotalIndices() / 3 };
      }),
    );
    check('the world starts with no errors, warnings or missing files', faults.length === 0, faults.join(' | '));
    for (const entry of catalogue) {
      const mine = seen.find((s) => s.id === entry.id);
      if (!mine) { check(`${entry.id} is standing in the world`, false); continue; }
      check(`${entry.id} is its true size`, mine.size.every((m, i) => near(m, entry.size_m[i], 0.02)), `${mine.size.map((m) => m.toFixed(3))} against ${entry.size_m}`);
      check(`${entry.id} has its colour, bumps and roughness, and is not mirrored`, mine.maps.every((w) => w >= 256) && mine.tangents && mine.uvs && !mine.mirrored, JSON.stringify(mine.maps));
      const levels = await page.evaluate(({ id, distances }) => {
        const { placed, walker } = window.tourn;
        const { view } = placed.find((p) => p.id === id);
        const middle = view.getBoundingInfo().boundingSphere.centerWorld;
        const cam = walker.camera.clone('probe');
        return distances.map((d) => {
          cam.position.set(middle.x, middle.y, middle.z + d);
          cam.computeWorldMatrix(true);
          return view.getLOD(cam)?.name ?? view.getLOD(cam);
        });
      }, { id: entry.id, distances: [...entry.switch_m, entry.hide_m].flatMap((d) => [d - 0.5, d + 0.5]) });
      const want = [...entry.lods.flatMap((_, i) => (i ? [`${entry.id}_lod${i}`, `${entry.id}_lod${i}`] : [`${entry.id}_lod0`])), null];
      check(`${entry.id} changes detail at ${entry.switch_m} m and goes at ${entry.hide_m} m`, JSON.stringify(levels) === JSON.stringify(want), JSON.stringify(levels));
      const solid = await page.evaluate((id) => {
        const { scene, placed, walker } = window.tourn;
        const { node, view } = placed.find((p) => p.id === id);
        const v = (x, y, z) => walker.camera.position.clone().set(x, y, z);
        const { minimumWorld: lo, maximumWorld: hi } = view.getBoundingInfo().boundingBox;
        const at = (y, side = 0) => {
          const r = scene.getPhysicsEngine().raycast(v(node.position.x + side, y, hi.z + 2), v(node.position.x + side, y, lo.z - 2));
          return r.hasHit && r.body?.transformNode === node;
        };
        return { top: at(hi.y - 0.12), post: at(node.position.y + 0.3), over: at(hi.y + 0.1), beside: at(node.position.y + 0.3, 0.3) };
      }, entry.id);
      check(`${entry.id} is solid where you see it and open where you don't`, solid.top && solid.post && !solid.over && !solid.beside, JSON.stringify(solid));
    }
    await close();
  },

  async walking() {
    const { page, faults, close } = await openGame({ width: 320, height: 180 });
    const where = () => page.evaluate(() => window.tourn.walker.feet.asArray());
    const walkFor = async (seconds, ...keys) => {
      for (const k of keys) await page.keyboard.down(k);
      await page.evaluate((s) => new Promise((done) => {
        let t = 0;
        const { scene } = window.tourn;
        const o = scene.onAfterPhysicsObservable.add(() => (t += 1 / 60) >= s && (scene.onAfterPhysicsObservable.remove(o), done()));
      }), seconds);
      for (const k of keys) await page.keyboard.up(k);
    };
    const post = await page.evaluate(() => window.tourn.placed[0].node.position.asArray());
    const stand = (x, z, heading, drop = 0) => page.evaluate(([x, z, heading, y]) => { const { walker } = window.tourn; walker.stand(walker.feet.set(x, y, z), heading); }, [x, z, heading, post[1] + drop]);

    await stand(0, 9, 180);
    const from = await where();
    await walkFor(3, 'w');
    const to = await where();
    check('W walks ahead at walking speed', near(from[2] - to[2], player.walk_mps * 3, 0.12) && Math.abs(to[0] - from[0]) < 0.05, `${(from[2] - to[2]).toFixed(2)} m in 3 s`);
    check('the player stays on the ground', Math.abs(to[1]) < 0.12, `feet at ${to[1].toFixed(3)} m`);
    await walkFor(1, 'w', 'Shift');
    const ran = await where();
    check('Shift runs', to[2] - ran[2] > player.walk_mps * 1.5, `${(to[2] - ran[2]).toFixed(2)} m in 1 s`);

    // Straight at the letterbox: watch every step, because a player who hits it slides round and carries on.
    await stand(post[0], post[2] + 3, 180, 0.3);
    await page.keyboard.down('w');
    const walk = await page.evaluate(([px, py, pz]) => new Promise((done) => {
      const { scene, walker } = window.tourn;
      const v = (x, y, z) => walker.camera.position.clone().set(x, y, z);
      const out = { closest: 9, high: -9, low: 9 };
      let steps = 0;
      const o = scene.onAfterPhysicsObservable.add(() => {
        const f = walker.feet;
        out.closest = Math.min(out.closest, Math.hypot(f.x - px, f.z - pz));
        if (steps > 60) {
          const land = scene.getPhysicsEngine().raycast(v(f.x, f.y + 0.25, f.z), v(f.x, py - 3, f.z));
          out.high = Math.max(out.high, f.y - land.hitPointWorld.y);
          out.low = Math.min(out.low, f.y - land.hitPointWorld.y);
        }
        if (++steps < 420) return;
        scene.onAfterPhysicsObservable.remove(o);
        done(out);
      });
    }), post);
    await page.keyboard.up('w');
    check('the letterbox stops the player walking through it', walk.closest > player.radius && walk.closest < 1.2, `came within ${walk.closest.toFixed(2)} m of the post`);
    check('feet come down after a drop and stay on rough ground', walk.high < 0.07 && walk.low > -0.02, `${(walk.low * 100).toFixed(1)} to ${(walk.high * 100).toFixed(1)} cm above it`);
    check('walking has no errors', faults.length === 0, faults.join(' | '));
    await close();
  },

  async touch() {
    const { page, faults, close } = await openGame({ width: 400, height: 225, touch: true });
    const cdp = await page.context().newCDPSession(page);
    const send = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([id, x, y]) => ({ id, x, y })) });
    const state = () => page.evaluate(() => ({ feet: window.tourn.walker.feet.asArray(), heading: window.tourn.walker.heading }));
    const before = await state();
    await send('touchStart', [[1, 80, 160]]);
    await send('touchMove', [[1, 80, 95]]);
    await send('touchStart', [[1, 80, 95], [2, 300, 100]]);
    await send('touchMove', [[1, 80, 95], [2, 350, 100]]);
    await page.waitForTimeout(3000);
    await send('touchEnd', []);
    const after = await state();
    check('left thumb walks while right thumb looks (touch imitated in a desktop browser)', Math.hypot(after.feet[0] - before.feet[0], after.feet[2] - before.feet[2]) > 0.8 && Math.abs(after.heading - before.heading) > 5, JSON.stringify({ before, after }));
    check('touch has no errors', faults.length === 0, faults.join(' | '));
    await close();
  },

  async sky() {
    const { page, close } = await openGame({ width: 640, height: 360 });
    const worst = await skyOverLand(page);
    check('the sky never covers the land', worst.share === 0, JSON.stringify(worst));
    await close();
  },
};

const wanted = process.argv[2] ?? 'all';
await Promise.all(Object.entries(parts).filter(([name]) => wanted === 'all' || wanted === name).map(([, run]) => run()));
for (const r of results) console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.what}${r.ok ? '' : `: ${r.detail}`}`);
const bad = results.filter((r) => !r.ok).length;
console.log(bad ? `${bad} of ${results.length} FAILED` : `all ${results.length} passed`);
process.exit(bad || !results.length ? 1 : 0);
