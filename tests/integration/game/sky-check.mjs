// The sky must never cover the land. Looks from many places in many directions and counts pixels that change below the horizon when the sky is hidden.
import { openGame } from './bench.mjs';

/** The share of each view's lower part that the sky painted over, for the worst view. */
export async function skyOverLand(page) {
  return page.evaluate(async () => {
    const { engine, scene, walker } = window.tourn;
    const cam = walker.camera;
    const view = { at: [0, 0, 0], to: [0, 0, 0] };
    const hold = scene.onBeforeRenderObservable.add(() => {
      cam.fov = (50 * Math.PI) / 180;
      cam.position.set(...view.at);
      cam.setTarget(cam.position.clone().set(...view.to));
    });
    const canvas = engine.getRenderingCanvas();
    const small = Object.assign(document.createElement('canvas'), { width: 64, height: 36 }).getContext('2d', { willReadFrequently: true });
    const look = async () => {
      await new Promise((done) => engine.onEndFrameObservable.addOnce(done));
      await new Promise((done) => engine.onEndFrameObservable.addOnce(() => (small.drawImage(canvas, 0, 0, 64, 36), done())));
      return small.getImageData(0, 24, 64, 12).data;
    };
    let worst = { share: 0, at: null };
    const dome = scene.getMeshByName('sky');
    const views = [[[-2.6, 1.6, -28.6], [-4.4, 1.0, -31]]];                // where it once went wrong
    for (const [x, z] of [[0, 9], [-2.6, -28.6], [140, -90]]) {
      for (let turn = 7; turn < 360; turn += 36) {
        const a = (turn * Math.PI) / 180;
        const y = x > 100 ? 14 : 1.6;
        views.push([[x, y, z], [x + 3 * Math.sin(a), y - 0.6, z + 3 * Math.cos(a)]]);
      }
    }
    for (const [at, to] of views) {
      Object.assign(view, { at, to });
      const withSky = await look();
      dome.setEnabled(false);
      const without = await look();
      dome.setEnabled(true);
      let changed = 0;
      for (let i = 0; i < withSky.length; i += 4) if (Math.abs(withSky[i] - without[i]) + Math.abs(withSky[i + 2] - without[i + 2]) > 40) changed++;
      const share = changed / (withSky.length / 4);
      if (share > worst.share) worst = { share, at, to };
    }
    scene.onBeforeRenderObservable.remove(hold);
    return worst;
  });
}

if (process.argv[1] === import.meta.filename) {
  const g = await openGame({ width: 640, height: 360 });
  console.log(await skyOverLand(g.page), g.faults);
  await g.close();
}
