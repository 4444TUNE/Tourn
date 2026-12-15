// PROTOTYPE - NOT FOR PRODUCTION
// Turns the npm jolt-physics wasm-compat ES module into a classic script, so the game still opens from file://:
// import.meta.url becomes the script's own URL, and the default export becomes window.Jolt (the async factory).
// Usage: node tools/vendor-jolt.js <node_modules/jolt-physics/dist/jolt-physics.wasm-compat.js> vendor/jolt.js
const fs = require('fs');
const [src, dst] = process.argv.slice(2);
let s = fs.readFileSync(src, 'utf8');
const metas = s.split('import.meta.url').length - 1;
if (metas < 1 || metas > 3 || !s.includes('export default Jolt;')) throw new Error('unexpected jolt build: import.meta.url x' + metas);
s = s.split('import.meta.url').join('__joltSrc').replace('export default Jolt;', 'window.Jolt = Jolt;');
const head = '// Jolt Physics for the web: jolt-physics 1.1.2 (npm), wasm-compat build, MIT licence, (c) 2022-2024 Jorrit Rouwe.\n' +
  '// https://github.com/jrouwe/JoltPhysics.js . Made a classic script by tools/vendor-jolt.js.\n' +
  'var __joltSrc = (document.currentScript && document.currentScript.src) || location.href;\n';
fs.writeFileSync(dst, head + s);
console.log('wrote', dst, (fs.statSync(dst).size / 1e6).toFixed(2), 'MB');
