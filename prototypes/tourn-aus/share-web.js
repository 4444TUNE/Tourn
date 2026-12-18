// PROTOTYPE - NOT FOR PRODUCTION
// share-web.js: makes dist/web/, the copy of the game that plays as a hosted page (a claude.ai
// artifact). Run `bash .claude/scripts/one-shot-share.sh prototypes/tourn-aus` first, then
// `node share-web.js`. A hosted page may load libraries only from approved CDNs, so this copy
// loads three.js 0.186.1 (the same version as vendor/three.js) from cdn.jsdelivr.net through an
// import map, then the game's own scripts in their usual order. The offline copy is unchanged.
'use strict';
const fs = require('fs'), path = require('path');
const dist = path.join(__dirname, 'dist'), out = path.join(dist, 'web');
const THREE_VERSION = '0.186.1', JOLT_VERSION = '1.1.2', RECAST_VERSION = '0.44.0'; // the same versions as vendor/three.js, vendor/jolt.js and vendor/recast.js

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'assets'), { recursive: true });
let html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
// the inline game script becomes game.js
const inline = html.match(/<script>\n([\s\S]*)<\/script>\s*<\/body>/);
if (!inline) throw new Error('inline game script not found');
fs.writeFileSync(path.join(out, 'game.js'), '// PROTOTYPE - NOT FOR PRODUCTION\n' + inline[1]);
// the page's own scripts, in order, without the bundled three.js
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>\n?/g)].map(m => m[1]).filter(s => !['vendor/three.js', 'vendor/jolt.js', 'vendor/recast.js'].includes(s));
// copy each of them (vendor/jolt.js, the game's modules, assets/packed.js) beside the page
for (const f of scripts) { fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true }); fs.copyFileSync(path.join(dist, f), path.join(out, f)); }
// files the page fetches itself: the people and Australia's height packs, loaded in the background (Jolt and Recast come from the CDN, like three.js)
for (const f of ['assets/packed-people.js', 'assets/dem-aus30.js', 'assets/dem-cape3.js']) if (fs.existsSync(path.join(dist, f))) fs.copyFileSync(path.join(dist, f), path.join(out, f));
scripts.push('game.js');
const cdn = `https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}`;
const loader = `<script type="importmap">{"imports":{"three":"${cdn}/build/three.module.js","three/addons/":"${cdn}/examples/jsm/"}}</script>
<script type="module">
const note = t => { const el = document.getElementById('loading'); if (el) el.textContent = t; };
try {
  const T = await import('three');
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { Sky } = await import('three/addons/objects/Sky.js');
  window.THREE = Object.assign({}, T, { GLTFLoader, Sky });
  note('Loading the physics...');
  try { window.Jolt = (await import('https://cdn.jsdelivr.net/npm/jolt-physics@${JOLT_VERSION}/dist/jolt-physics.wasm-compat.js')).default; }
  catch (e) { console.warn('Jolt did not load: the classic physics drives', e); }
  // Recast (the roos' paths) from the same CDN: core and generators, the WebAssembly inlined (wasm-compat)
  try { const [core, gen] = await Promise.all(['core', 'generators'].map(p => import('https://cdn.jsdelivr.net/npm/@recast-navigation/' + p + '@${RECAST_VERSION}/+esm'))); window.Recast = Object.assign({}, core, gen); }
  catch (e) { console.warn('Recast did not load: the roos hop in straight lines', e); }
  note('Loading the coast...');
  for (const src of ${JSON.stringify(scripts)}) {
    await new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src + ' did not load')); document.body.appendChild(s); });
  }
} catch (e) { note('The game could not start: ' + e.message); }
</script>
</body>`;
html = html.replace(/<script src="[^"]+"><\/script>\n?/g, '').replace(inline[0], loader);
// the title and its loading line show at once, before the library arrives
html = html.replace('<div id="title" class="screen hide">', '<div id="title" class="screen">').replace('<div id="loading"></div>', '<div id="loading">Loading three.js...</div>');
fs.writeFileSync(path.join(out, 'index.html'), html);
console.log('web copy\t' + path.relative(process.cwd(), out) + '\t' + fs.readdirSync(out).join(' '));
