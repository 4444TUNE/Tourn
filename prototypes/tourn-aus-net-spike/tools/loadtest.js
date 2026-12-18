/* PROTOTYPE - NOT FOR PRODUCTION
 * TOUR'N AUS net spike: load test. Starts the server and N bot worker processes on this machine,
 * ramps the bots in, waits out a warm-up, measures a window, and writes results/<label>.json.
 *
 *   node tools/loadtest.js --bots=1500 --workers=3 --warmup=20 --measure=60 [--scenario=australia|bash]
 *                          [--label=name] [--port=8790] [--prof=1] [--server.snapshotHz=10 ...any server override]
 * --prof=1 writes a V8 CPU profile of the server to results/prof/ (summarise with tools/profsummary.js).
 *
 * Server numbers come from the server itself (/metrics) and, as a cross-check, from /proc/<pid>.
 * Everything runs on loopback: no real network latency, loss or bandwidth limits.
 */
'use strict';
const { fork, spawn, execSync } = require('child_process');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { makeScenario } = require('../lib/botsim');

const ROOT = path.join(__dirname, '..');
const args = {};
const serverArgs = [];
for (const a of process.argv.slice(2)) {
  const m = /^--([\w.]+)=(.*)$/.exec(a);
  if (!m) continue;
  if (m[1].includes('.')) serverArgs.push(a); else args[m[1]] = m[2];
}
const N = Number(args.bots || 1500), WORKERS = Number(args.workers || 3), WARMUP = Number(args.warmup || 20), MEASURE = Number(args.measure || 60);
const SCENARIO = args.scenario || 'australia', PORT = Number(args.port || 8790), SEED = Number(args.seed || 1);
const LABEL = args.label || `${SCENARIO}-${N}`;
const OUT = path.join(ROOT, 'results');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(`[loadtest ${new Date().toISOString().slice(11, 19)}]`, ...a);

function get(p) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port: PORT, path: p }, (res) => { let b = ''; res.on('data', (d) => (b += d)); res.on('end', () => resolve(b)); }).on('error', reject);
  });
}
const CLK = Number(execSync('getconf CLK_TCK').toString().trim()) || 100;
/** utime+stime seconds and RSS MB of a pid, from /proc */
function procStat(pid) {
  const st = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
  const f = st.slice(st.lastIndexOf(')') + 2).split(' ');
  const cpu = (Number(f[11]) + Number(f[12])) / CLK;
  const rss = Number(/VmRSS:\s+(\d+)/.exec(fs.readFileSync(`/proc/${pid}/status`, 'utf8'))[1]) / 1024;
  return { cpu, rss };
}
/** loopback interface byte and packet counters (both directions pass through lo once) */
function loCounters() {
  const line = fs.readFileSync('/proc/net/dev', 'utf8').split('\n').find((l) => l.trim().startsWith('lo:'));
  const f = line.split(':')[1].trim().split(/\s+/).map(Number);
  return { bytes: f[8], packets: f[9] };
}

async function main() {
  log(`scenario=${SCENARIO} bots=${N} workers=${WORKERS} warmup=${WARMUP}s measure=${MEASURE}s port=${PORT} cpus=${os.cpus().length} (${os.cpus()[0].model})`);
  const maxPlayers = Math.max(N + 8, 1500);
  const slog = fs.openSync(path.join(OUT, `${LABEL}.server.log`), 'w');
  const prof = args.prof ? ['--cpu-prof', `--cpu-prof-dir=${path.join(OUT, 'prof')}`, `--cpu-prof-name=${LABEL}.cpuprofile`] : [];
  const server = spawn(process.execPath, [...prof, path.join(ROOT, 'lib/server.js'), `--server.port=${PORT}`, `--server.maxPlayers=${maxPlayers}`, ...serverArgs], { stdio: ['ignore', slog, slog] });
  for (let i = 0; i < 50; i++) { try { if ((await get('/health')) === 'ok') break; } catch (_) { /* not up yet */ } await sleep(100); }

  // groups to workers, largest first onto the least-loaded worker (convoys stay together)
  const groups = makeScenario(SCENARIO, N, SEED).sort((a, b) => b.members.length - a.members.length);
  const load = Array.from({ length: WORKERS }, () => ({ n: 0, groups: [] }));
  for (const g of groups) { const w = load.reduce((a, b) => (b.n < a.n ? b : a)); w.groups.push(g); w.n += g.members.length; }
  const workers = load.map((l) => {
    const w = fork(path.join(ROOT, 'lib/bots.js'), [], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
    w.pending = []; w.on('message', (m) => { const r = w.pending.shift(); if (r) r(m); });
    w.ask = (msg) => new Promise((resolve) => { w.pending.push(resolve); w.send(msg); });
    w.groups = l.groups;
    return w;
  });
  await Promise.all(workers.map((w) => w.ask({ cmd: 'start', groups: w.groups, opts: { url: `ws://127.0.0.1:${PORT}/ws`, rampPerSec: Math.ceil(150 / WORKERS) } })));
  log(`bots per worker: ${load.map((l) => l.n).join(', ')}`);

  const t0 = Date.now();
  let m;
  for (;;) {
    await sleep(2000);
    m = JSON.parse(await get('/metrics'));
    log(`ramp: connected ${m.players.connected}/${N}  tick p99 ${m.tick.wallMs.p99} ms`);
    if (m.players.connected >= N - 3 || Date.now() - t0 > 120000) break;
  }
  log(`warm-up ${WARMUP}s`);
  await sleep(WARMUP * 1000);
  await get('/metrics/reset');
  await Promise.all(workers.map((w) => w.ask({ cmd: 'reset' })));
  const p0 = procStat(server.pid), lo0 = loCounters(), wall0 = Date.now();
  const wp0 = workers.map((w) => procStat(w.pid));
  log(`measuring ${MEASURE}s`);
  for (let s = 0; s < MEASURE; s += 10) {
    await sleep(Math.min(10, MEASURE - s) * 1000);
    const mm = JSON.parse(await get('/metrics'));
    log(`  t+${Math.min(MEASURE, s + 10)}s connected ${mm.players.connected} tick p50 ${mm.tick.wallMs.p50} p99 ${mm.tick.wallMs.p99} ms  cpu ${mm.process.cpuPctOfOneCore.mean}%  egress ${(mm.egress.appBytesPerSec / 1048576).toFixed(2)} MiB/s`);
  }
  const server_ = JSON.parse(await get('/metrics'));
  const p1 = procStat(server.pid), lo1 = loCounters(), wall = (Date.now() - wall0) / 1000;
  const wstats = (await Promise.all(workers.map((w) => w.ask({ cmd: 'stats' })))).map((x) => x.stats);
  const wp1 = workers.map((w) => procStat(w.pid));

  const sum = (k) => wstats.reduce((s, w) => s + w.counters[k], 0);
  const result = {
    label: LABEL, scenario: SCENARIO, botCount: N, workers: WORKERS, measureSec: MEASURE, warmupSec: WARMUP, date: new Date().toISOString(),
    machine: { cpus: os.cpus().length, model: os.cpus()[0].model, memGB: Math.round(os.totalmem() / 1073741824), node: process.version, loadavg: os.loadavg() },
    serverOverrides: serverArgs,
    server: server_,
    serverProc: { cpuPctOfOneCore: Math.round(((p1.cpu - p0.cpu) / wall) * 1000) / 10, rssMB: Math.round(p1.rss) },
    loopback: { bytesPerSec: Math.round((lo1.bytes - lo0.bytes) / wall), packetsPerSec: Math.round((lo1.packets - lo0.packets) / wall), note: 'all traffic on lo, both directions, incl. TCP/IP headers' },
    bots: {
      ready: wstats.reduce((s, w) => s + w.ready, 0), kicked: wstats.reduce((s, w) => s + w.kicked, 0),
      statesSentPerSec: Math.round(sum('sent') / wall), recvBytesPerSec: Math.round(sum('recvBytes') / wall), snapshotsPerSec: Math.round(sum('snaps') / wall),
      decoded: sum('decoded'), decodeErrors: sum('decodeErrors'), farAnomalies: sum('farAnomalies'),
      reconnectAttempts: sum('reconnectAttempts'), reconnectOk: sum('reconnectOk'), reconnectFail: sum('reconnectFail'),
      correctionsHonest: sum('correctionsHonest'), correctionsCheat: sum('correctionsCheat'), kickedHonest: sum('kickedHonest'), wsErrors: sum('wsErrors'),
      workerCpuPctOfOneCore: wp1.map((p, i) => Math.round(((p.cpu - wp0[i].cpu) / wall) * 1000) / 10), workerRssMB: wp1.map((p) => Math.round(p.rss)),
      workerLoopLagMaxMs: wstats.map((w) => Math.round(w.counters.lagMaxMs)),
      observers: wstats.flatMap((w) => w.observers),
    },
  };
  fs.writeFileSync(path.join(OUT, `${LABEL}.json`), JSON.stringify(result, null, 1));
  printSummary(result);
  await Promise.all(workers.map((w) => new Promise((r) => { w.on('exit', r); w.send({ cmd: 'stop' }); })));
  server.kill('SIGTERM');
  await new Promise((r) => server.on('exit', r));
  log(`wrote results/${LABEL}.json`);
}

function printSummary(r) {
  const s = r.server, t = s.tick, pc = s.perClient.appBytesPerSec;
  const lines = [
    `== ${r.label}: ${r.botCount} bots, ${s.players.connected} connected, ${r.measureSec}s window ==`,
    `tick (target ${t.targetMs} ms): wall mean ${t.wallMs.mean} p50 ${t.wallMs.p50} p95 ${t.wallMs.p95} p99 ${t.wallMs.p99} max ${t.wallMs.max} ms; cpu-in-tick mean ${t.cpuMs.mean} p95 ${t.cpuMs.p95} max ${t.cpuMs.max} ms; late p99 ${t.lateMs.p99} ms`,
    `server process: cpu ${r.serverProc.cpuPctOfOneCore}% of one core (/proc), in-process mean ${s.process.cpuPctOfOneCore.mean}% max ${s.process.cpuPctOfOneCore.max}%; ELU mean ${s.process.eventLoopUtilization.mean}; RSS ${r.serverProc.rssMB} MB, heap ${s.process.heapUsedMB} MB`,
    `per client app bytes/s (payload + WS header): p50 ${pc.p50} p90 ${pc.p90} p95 ${pc.p95} p99 ${pc.p99} max ${pc.max} mean ${pc.mean}`,
    `worst clients: ${s.perClient.worst.map((w) => `${w.name} ${w.appBytesPerSec} B/s (vis ${w.avgVisible})`).join('; ')}`,
    `by group: ${Object.entries(s.perClient.byGroup).map(([g, v]) => `${g} n=${v.n} p50 ${v.medianBps} max ${v.maxBps} vis ${v.avgVisible}`).join('; ')}`,
    `egress: app ${s.egress.appBytesPerSec} B/s, est wire ${s.egress.wireBytesPerSecEst} B/s, est wire+TLS ${s.egress.wireTlsBytesPerSecEst} B/s, ${s.egress.framesPerSec} frames/s; ingress ${s.ingress.bytesPerSec} B/s ${s.ingress.msgsPerSec} msg/s; loopback measured ${r.loopback.bytesPerSec} B/s`,
    `snapshots: ${s.snapshots.sentPerSec}/s sent, ${s.snapshots.skippedEmptyPerSec}/s empty-skipped, avg ${s.snapshots.avgBytes} B, ${s.snapshots.avgRecords} records, ${s.snapshots.avgVisible} visible, capped ${s.snapshots.capped}, backpressure ${s.snapshots.skippedBackpressure}`,
    `anomalies: ${JSON.stringify(s.anomalies.violations)} corrections ${s.anomalies.corrections} kicks ${JSON.stringify(s.anomalies.kicks)} rateDrops ${s.anomalies.rateDrops}; honest corrections ${r.bots.correctionsHonest}, honest kicked ${r.bots.kickedHonest}`,
    `lifecycle: ${JSON.stringify(s.lifecycle)}; bot reconnects ok ${r.bots.reconnectOk} fail ${r.bots.reconnectFail}; decoded ${r.bots.decoded} errors ${r.bots.decodeErrors} far ${r.bots.farAnomalies}`,
    `bot workers: cpu ${r.bots.workerCpuPctOfOneCore.join('/')}% rss ${r.bots.workerRssMB.join('/')} MB loop lag max ${r.bots.workerLoopLagMaxMs.join('/')} ms; observers ${r.bots.observers.map((o) => `${o.name} ${o.recvBytesPerSec} B/s vis ${o.avgVisible}/${o.maxVisible}`).join('; ')}`,
  ];
  console.log(lines.join('\n'));
}

main().catch((e) => { console.error(e); process.exit(1); });
