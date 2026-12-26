// PROTOTYPE - NOT FOR PRODUCTION
// Test harness: loads three.js, config.js, data.js and vehicle.js into one Node vm context the way the page does,
// with a flat-ground World stand-in, so vehicle.js's pure parts (derive, the build checks) can be tested without a
// browser. The page's `tune` (config values, read-only) and CATALOGUE are made the same way index.html makes them.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
module.exports = function load(files = ['vehicle.js'], extra = {}) {
  const dir = path.join(__dirname, '..');
  const ctx = { console, Math, JSON, Object, Array, Float32Array, Uint8Array, Uint16Array, Uint32Array, Int32Array, Map, Set, WeakMap, Proxy, Symbol, Promise, performance: { now: () => 0 } };
  ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  const run = (f) => vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
  run('vendor/three.js'); run('config.js'); run('data.js');
  vm.runInContext('var tune = new Proxy({}, { get: (_, k) => window.CONFIG[k] ? window.CONFIG[k].value : undefined }); var CATALOGUE = window.CATALOGUE;' +
    (files.includes('world.js') ? '' : 'var World = { height: () => 0, surfaceAt: () => "dirt" };'), ctx);   // flat ground, unless the test brings the real one
  Object.assign(ctx, extra);
  for (const f of files) run(f);
  vm.runInContext('this.Vehicle = typeof Vehicle !== "undefined" ? Vehicle : undefined; this.Garage = typeof Garage !== "undefined" ? Garage : undefined;', ctx);
  return ctx;
};
