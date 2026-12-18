/* PROTOTYPE - NOT FOR PRODUCTION
 * TOUR'N AUS net spike: summarise a V8 .cpuprofile of the server - where the CPU went.
 *   node tools/profsummary.js results/prof/<label>.cpuprofile
 * Prints the share of non-idle CPU by area, inclusive time of the server's main functions, and the
 * top functions by self time.
 */
'use strict';
const fs = require('fs');
const prof = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const byId = new Map(prof.nodes.map((n) => [n.id, n]));
const self = new Map(); // node id -> microseconds
for (let i = 0; i < prof.samples.length; i++) self.set(prof.samples[i], (self.get(prof.samples[i]) || 0) + (prof.timeDeltas[i] || 0));
const incl = new Map();
function inclusive(n) {
  if (incl.has(n.id)) return incl.get(n.id);
  let t = self.get(n.id) || 0;
  for (const c of n.children || []) t += inclusive(byId.get(c));
  incl.set(n.id, t);
  return t;
}
const root = prof.nodes[0];
inclusive(root);
const total = incl.get(root.id);
const name = (n) => n.callFrame.functionName || '(anonymous)';
const file = (n) => (n.callFrame.url || '').replace(/^.*\/(node_modules\/[^/]+\/lib|lib|tools)\//, '$1/').replace(/^node:/, 'node:');
let idle = 0;
const selfBy = new Map();
const area = new Map();
function areaOf(n) {
  const u = n.callFrame.url || '', f = name(n);
  if (f === '(idle)') return 'idle';
  if (f === '(garbage collector)') return 'garbage collector';
  if (f === '(program)') return 'V8/native (program)';
  if (u.includes('/lib/replication.js') || u.includes('/lib/interest.js')) return 'interest + snapshot building (replication.js, interest.js)';
  if (u.includes('/lib/protocol.js')) return 'protocol encode/decode (protocol.js)';
  if (u.includes('/lib/server.js') || u.includes('/lib/validate.js')) return 'server logic (server.js, validate.js)';
  if (u.includes('ws/lib/sender')) return 'ws: framing outgoing (sender.js)';
  if (u.includes('ws/lib/receiver') || u.includes('ws/lib/buffer-util') || u.includes('ws/lib/websocket')) return 'ws: parsing incoming + socket glue';
  if (u.startsWith('node:') || u === '') return 'node core: sockets, streams, timers (incl. write syscalls)';
  return 'other';
}
for (const n of prof.nodes) {
  const t = self.get(n.id) || 0;
  if (!t) continue;
  if (name(n) === '(idle)') { idle += t; continue; }
  const k = `${name(n)}  ${file(n)}:${n.callFrame.lineNumber + 1}`;
  selfBy.set(k, (selfBy.get(k) || 0) + t);
  const a = areaOf(n);
  area.set(a, (area.get(a) || 0) + t);
}
const busy = total - idle;
const pc = (t) => ((100 * t) / busy).toFixed(1).padStart(5) + '%';
console.log(`profile ${((prof.endTime - prof.startTime) / 1e6).toFixed(1)} s, busy ${(busy / 1e6).toFixed(1)} s (${((100 * busy) / total).toFixed(1)}% of wall), shares below are of busy CPU`);
console.log('\nby area (self time):');
for (const [a, t] of [...area].sort((x, y) => y[1] - x[1])) console.log(`  ${pc(t)}  ${a}`);
const inclBy = (fn, urlPart) => prof.nodes.filter((n) => name(n) === fn && (n.callFrame.url || '').includes(urlPart)).reduce((s, n) => s + incl.get(n.id), 0);
console.log('\ninclusive (function and everything it calls):');
for (const [fn, u] of [['runTick', 'lib/server.js'], ['buildSnapshot', 'lib/replication.js'], ['send', 'lib/server.js'], ['sendOverview', 'lib/server.js'], ['rebuild', 'lib/interest.js'], ['onMessage', 'lib/server.js'], ['onState', 'lib/server.js'], ['report', 'lib/server.js']]) console.log(`  ${pc(inclBy(fn, u))}  ${fn} (${u})`);
console.log('\ntop 20 by self time:');
for (const [k, t] of [...selfBy].sort((x, y) => y[1] - x[1]).slice(0, 20)) console.log(`  ${pc(t)}  ${k}`);
