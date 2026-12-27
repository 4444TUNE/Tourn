import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import type { Plugin } from 'vite';

const ASSETS = resolve(import.meta.dirname, '../../assets');
const TYPES: Record<string, string> = {
  '.glb': 'model/gltf-binary',
  '.webp': 'image/webp',
  '.hdr': 'application/octet-stream',
  '.json': 'application/json',
};

/** The parts of assets/ the game may load, as paths under content/. Recipes, .blend projects and records never ship. */
export function shipped(assets = ASSETS): string[] {
  const index = JSON.parse(readFileSync(join(assets, 'exports/index.json'), 'utf8')) as {
    assets: { folder: string; lods: string[]; collision: string }[];
  };
  const models = index.assets.flatMap((a) => [...a.lods, a.collision].map((f) => `exports/${a.folder}/${f}`));
  const surfaces = readdirSync(join(assets, 'materials')).flatMap((m) =>
    ['color.webp', 'normal.webp', 'orm.webp', 'material.json'].map((f) => `materials/${m}/${f}`),
  );
  const skies = readdirSync(join(assets, 'textures/skies')).map((f) => `textures/skies/${f}`);
  return ['exports/index.json', ...models, ...surfaces, ...skies];
}

/** Serves assets/ at content/ while developing and copies exactly what the catalogue lists into a build. */
export function content(): Plugin {
  return {
    name: 'tourn-content',
    configureServer(server) {
      server.middlewares.use('/content', (req, res, next) => {
        const path = normalize(decodeURIComponent((req.url ?? '').split('?')[0] ?? '')).replace(/^[/\\]+/, '');
        const file = join(ASSETS, path);
        if (!file.startsWith(ASSETS) || !shipped().includes(path) || !existsSync(file)) return next();
        res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream');
        res.end(readFileSync(file));
      });
    },
    generateBundle() {
      for (const path of shipped()) {
        this.emitFile({ type: 'asset', fileName: `content/${path}`, source: readFileSync(join(ASSETS, path)) });
      }
    },
  };
}
