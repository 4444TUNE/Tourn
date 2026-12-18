/* PROTOTYPE - NOT FOR PRODUCTION
 * TOUR'N AUS net spike: honest bots must never trip the server's movement checks (no false positives),
 * and the cheat bots must. Runs the bot brains offline through the same rules as lib/server.js onState.
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const P = require('../lib/protocol');
const { MovementBudget } = require('../lib/validate');
const { RoadNet, makeScenario, makeBrains } = require('../lib/botsim');

const VC = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'config.json'), 'utf8')).validation;

/** The server's movement rules for one player, minus the networking. Returns the violation name or null. */
function makeJudge(st, now) {
  const q = (m) => P.dqPos(P.qPos(m));
  const veh = new MovementBudget(VC.maxSpeedVehicle, VC.burstSecondsVehicle, VC.teleportMetres, VC.maxRiseSpeed, now, q(st.vx), q(st.vy), q(st.vz));
  const per = new MovementBudget(VC.maxSpeedFoot, VC.burstSecondsFoot, VC.teleportMetres, VC.maxRiseSpeed, now, 0, 0, 0);
  let wasFoot = false;
  return (s, t) => {
    const foot = s.mode !== P.MODE.DRIVING, vx = q(s.vx), vy = q(s.vy), vz = q(s.vz);
    if (wasFoot && foot) { if (Math.hypot(vx - veh.x, vy - veh.y, vz - veh.z) > VC.parkedDriftMetres) return 'ghost-drive'; veh.t = t; }
    else { const v = veh.check(t, vx, vy, vz); if (v) return v; }
    if (foot) {
      const px = q(s.px), py = q(s.py), pz = q(s.pz);
      if (!wasFoot) { if (Math.hypot(px - vx, pz - vz) > VC.boardDistanceMetres) return 'exit-distance'; per.reset(t, px, py, pz); }
      else { const v = per.check(t, px, py, pz); if (v) return 'foot-' + v; }
    } else if (wasFoot && Math.hypot(per.x - vx, per.z - vz) > VC.boardDistanceMetres) return 'board-distance';
    wasFoot = foot;
    return null;
  };
}

function run(groups, seconds) {
  const net = new RoadNet();
  const bots = [];
  for (const g of groups) makeBrains(g, net).forEach((b, i) => bots.push({ spec: g.members[i], brain: b }));
  for (const b of bots) b.judge = makeJudge(b.brain.st, 0);
  const found = {};
  const dt = 0.05;
  for (let k = 1; k <= seconds / dt; k++) {
    const t = k * dt;
    for (const b of bots) {
      b.brain.step(dt, t);
      const v = b.judge(b.brain.st, t * 1000);
      if (v) (found[b.spec.name] = found[b.spec.name] || []).push(v);
    }
  }
  return found;
}

test('honest bots: 1500-bot lobby mix for 10 simulated minutes trips no movement check', () => {
  const groups = makeScenario('australia', 1500, 3).filter((g) => g.kind !== 'cheat');
  const found = run(groups, 600);
  assert.deepEqual(found, {});
});

test('honest bots: Big Red Bash campers for 10 simulated minutes trip no movement check', () => {
  const found = run(makeScenario('bash', 300, 5), 600);
  assert.deepEqual(found, {});
});

test('cheat bots: the speed cheat trips the speed check', () => {
  const cheat = makeScenario('australia', 1500, 3).filter((g) => g.members[0].cheat === 'speed');
  const found = run(cheat, 60);
  assert.ok((found['cheat:speed'] || []).includes('speed'));
});
