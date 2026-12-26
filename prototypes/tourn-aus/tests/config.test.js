// PROTOTYPE - NOT FOR PRODUCTION
// Question: is every setting in config.js written once, inside its own limits, and is every setting the game asks for there?
// Date: 2026-12-26
// Run: node tests/config.test.js
// A setting written twice silently takes the second value; one that is missing stops the game the moment it is read.
'use strict';
const fs = require('fs'), path = require('path');
global.window = {}; require('../config.js');
const C = window.CONFIG, dir = path.join(__dirname, '..'), src = fs.readFileSync(path.join(dir, 'config.js'), 'utf8');
let runs = 0, fails = 0;
function ok(name, pass, got) { runs++; if (!pass) { fails++; console.log('FAIL ' + name + ' ' + JSON.stringify(got)); } }

const names = [...src.matchAll(/^ {2}([A-Za-z_]\w*)\s*:/gm)].map(m => m[1]), twice = names.filter((n, i) => names.indexOf(n) !== i);
ok('no setting is written twice', !twice.length, twice);
ok('the scan saw them all', names.length === Object.keys(C).length, [names.length, Object.keys(C).length]);
const knobs = Object.entries(C).filter(([, k]) => k && typeof k === 'object' && typeof k.value === 'number' && 'min' in k);
ok('there are settings to look at', knobs.length > 300, knobs.length);
const out = knobs.filter(([, k]) => !(k.min <= k.value && k.value <= k.max && k.step > 0)).map(([n]) => n);
ok('each sits inside its own limits', !out.length, out);
const files = fs.readdirSync(dir).filter(f => /\.(js|html)$/.test(f) && f !== 'config.js'), lost = [];
for (const f of files) for (const m of fs.readFileSync(path.join(dir, f), 'utf8').replace(/(^|\s)\/\/.*$/gm, '').matchAll(/\btune\.([A-Za-z_]\w*)/g)) if (!(m[1] in C)) lost.push(f + ': ' + m[1]);
ok('every setting the game reads is there', !lost.length, [...new Set(lost)]);
console.log(fails ? fails + ' of ' + runs + ' failed' : 'all ' + runs + ' passed'); process.exit(fails ? 1 : 0);
