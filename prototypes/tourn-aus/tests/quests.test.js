// PROTOTYPE - NOT FOR PRODUCTION
// Unit tests for quests.js: run with `node tests/quests.test.js` from the game's folder. No framework, no browser:
// the engine gets a fake environment (dependency injection), so every case is deterministic.
'use strict';
global.window = {};
require('../quests.js');
const Q = window.Quests;
let fails = 0, runs = 0;
function eq(name, got, want) { runs++; if (JSON.stringify(got) !== JSON.stringify(want)) { fails++; console.log('FAIL', name, 'got', JSON.stringify(got), 'want', JSON.stringify(want)); } }

function fixture(extra = {}) {
  const world = { me: { x: 0, z: 0 }, hour: 7, fuel: 10, paid: [], said: [], hooks: [] };
  const defs = {
    a: { name: 'A', steps: [{ text: 'talk', ev: 'talk', npc: 'shaz' }, { text: 'fuel', test: 'fuel', value: 60 }], reward: { rep: 5 }, next: 'b' },
    b: { name: 'B', steps: [{ text: 'go', reach: 'sign', r: 10, start: 'c' }, { text: 'camp', ev: 'camp' }], reward: { cash: 'r_b', rep: 15 } },
    c: { name: 'C', untilHour: 17.5, steps: [{ text: 'camp early', ev: 'camp', before: 17.5 }], reward: { rep: 10 } },
    d: { name: 'D', giver: 'kev', requires: ['a'], steps: [{ text: 'three', ev: 'found', count: 3 }], reward: { rep: 1 } },
    e: { name: 'E', giver: 'shaz', repeatable: true, limitHours: 4, onStart: 'spawn', steps: [{ text: 'free', ev: 'freed', what: 'ute', hook: 'leave' }], reward: { cash: 'r_e' } },
  };
  Q.init(defs, {
    place: k => ({ sign: { x: 100, z: 0, r: 10 } })[k] || null,
    pos: () => world.me, hour: () => world.hour,
    tests: { fuel: s => world.fuel >= s.value },
    pay: (rw, id) => { world.paid.push(id); return ''; }, hook: n => world.hooks.push(n),
    say: t => world.said.push(t), log: () => {},
    ...extra,
  });
  return world;
}

{ // a talk step, then a test step; finishing chains into the next quest (no giver)
  const w = fixture();
  eq('start a', Q.start('a'), true);
  eq('cannot start twice', Q.start('a'), false);
  Q.note({ ev: 'talk', npc: 'kev' }); eq('wrong npc does nothing', Q.state.active.a.step, 0);
  Q.note({ ev: 'talk', npc: 'shaz' }); eq('right npc advances', Q.state.active.a.step, 1);
  Q.tick(); eq('test false keeps step', Q.isActive('a'), true);
  w.fuel = 80; Q.tick(); eq('test true finishes', Q.isDone('a'), true);
  eq('rep paid', Q.rep, 5); eq('next started', Q.isActive('b'), true); eq('tracked moves on', Q.tracked, 'b');
}
{ // a step already true when it becomes current finishes at once
  const w = fixture(); w.fuel = 90; Q.start('a'); Q.note({ ev: 'talk', npc: 'shaz' });
  eq('settled straight through', Q.isDone('a'), true);
}
{ // reach, a step that starts another quest, and a time-of-day deadline
  const w = fixture(); Q.start('b');
  w.me = { x: 95, z: 0 }; Q.tick(); eq('reached', Q.state.active.b.step, 1); eq('c started by step', Q.isActive('c'), true);
  w.hour = 18; Q.note({ ev: 'camp', hour: 18 });
  eq('late camp does not count for c', Q.isDone('c'), false); eq('b done on camp', Q.isDone('b'), true);
  Q.tick(); eq('c fails past its hour', Q.isActive('c'), false); eq('c marked failed', !!Q.state.failed.c, true);
}
{ // requires, count, giver quests are offered not auto-started
  const w = fixture();
  eq('d needs a', Q.available('d'), false);
  w.fuel = 90; Q.start('a'); Q.note({ ev: 'talk', npc: 'shaz' });
  eq('d available after a', Q.available('d'), true); eq('giver quest not auto-started', Q.isActive('d'), false);
  Q.start('d'); Q.note({ ev: 'found' }); Q.note({ ev: 'found' }); eq('two of three', Q.isActive('d'), true);
  Q.note({ ev: 'found' }); eq('three of three', Q.isDone('d'), true);
}
{ // repeatable with a limit: hooks run, it can fail and be taken again, and repeat after done
  const w = fixture();
  Q.start('e'); eq('onStart hook', w.hooks, ['spawn']);
  w.hour = 12; Q.tick(); eq('failed after the limit', Q.isActive('e'), false);
  eq('available again after failing', Q.available('e'), true);
  Q.start('e'); Q.note({ ev: 'freed', what: 'van' }); eq('wrong vehicle', Q.isActive('e'), true);
  Q.note({ ev: 'freed', what: 'ute' }); eq('done', Q.isDone('e'), true); eq('step hook', w.hooks.includes('leave'), true);
  eq('repeatable is available again', Q.available('e'), true);
  Q.start('e'); Q.note({ ev: 'freed', what: 'ute' }); eq('done twice', Q.state.done.e, 2);
}
{ // save and load round trip
  const w = fixture(); Q.start('b'); const snap = Q.save();
  Q.reset(); eq('reset clears', Q.isActive('b'), false);
  Q.load(snap); eq('load restores', Q.isActive('b'), true); eq('load restores tracked', Q.tracked, 'b');
}
{ // catch steps: species, place and a minimum size must all match
  const w = fixture();
  Q.init({ f: { name: 'F', steps: [{ text: 'big one', ev: 'catch', what: 'mulloway', where: 'surf', atLeast: { len: 90 } }], reward: { rep: 2 } } },
    { place: () => null, pos: () => w.me, hour: () => w.hour, tests: {}, pay: () => '', hook: () => {}, say: () => {}, log: () => {} });
  Q.start('f');
  Q.note({ ev: 'catch', what: 'mulloway', where: 'surf', len: 85 }); eq('catch under the size does not count', Q.isActive('f'), true);
  Q.note({ ev: 'catch', what: 'tailor', where: 'surf', len: 95 }); eq('catch of another species does not count', Q.isActive('f'), true);
  Q.note({ ev: 'catch', what: 'mulloway', where: 'wreck', len: 95 }); eq('catch in another place does not count', Q.isActive('f'), true);
  Q.note({ ev: 'catch', what: 'mulloway', where: 'surf' }); eq('catch with no length does not count', Q.isActive('f'), true);
  Q.note({ ev: 'catch', what: 'mulloway', where: 'surf', len: 92 }); eq('catch that matches finishes the job', Q.isDone('f'), true);
}
{ // the real Breakaway job from data.js: trailhead, low range, summit, logbook, back to Kev
  require('../data.js');
  const defs = window.CATALOGUE.quests, me = { x: 0, z: 0 }, car = { drive4: false, low: false }, paid = [];
  const places = { bwSign: { x: 400, z: 405 }, bwTop: { x: 263, z: 621, r: 16 }, 'pickup:logbook': { x: 263, z: 621, r: 4 }, 'npc:kev': { x: 974, z: 352, r: 6 } };
  Q.init(defs, { place: k => places[k] || null, pos: () => me, hour: () => 8, tests: { lowRange: () => car.drive4 && car.low },
    pay: (rw, id) => { paid.push(id + ':' + rw.cash + ':' + rw.rep); return ''; }, hook: () => {}, say: () => {}, log: () => {} });
  eq('breakaway needs the morning job first', Q.available('breakaway'), false);
  Q.state.done.morning = 1; eq('then Kev offers it', Q.available('breakaway'), true);
  Q.start('breakaway'); Q.tick(); eq('nothing happens far from the trailhead', Q.state.active.breakaway.step, 0);
  me.x = 395; me.z = 410; Q.tick(); eq('reaching the sign advances', Q.state.active.breakaway.step, 1);
  car.drive4 = true; Q.tick(); eq('4H is not enough', Q.state.active.breakaway.step, 1);
  car.low = true; Q.tick(); eq('4L advances', Q.state.active.breakaway.step, 2);
  me.x = 240; me.z = 560; Q.tick(); eq('not yet at the summit', Q.state.active.breakaway.step, 2);
  me.x = 260; me.z = 612; Q.tick(); eq('at the summit', Q.state.active.breakaway.step, 3);
  Q.note({ ev: 'pickup', item: 'adapter' }); eq('the wrong pickup does nothing', Q.state.active.breakaway.step, 3);
  Q.note({ ev: 'pickup', item: 'logbook' }); eq('signing the logbook advances', Q.state.active.breakaway.step, 4);
  Q.note({ ev: 'talk', npc: 'kev' }); eq('telling Kev finishes it', Q.isDone('breakaway'), true);
  eq('paid from config', paid, ['breakaway:reward_breakaway:15']);
}
{ // a step's side job waits when the game says it cannot start yet (the beer job on the easy first run)
  const w = fixture({ canStart: id => id !== 'c' }); Q.start('b');
  w.me.x = 100; Q.tick();
  eq('step still advances', Q.state.active.b.step, 1); eq('held side job not started', Q.isActive('c'), false);
  const w2 = fixture({ canStart: () => true }); Q.start('b');
  w2.me.x = 100; Q.tick(); eq('allowed side job starts', Q.isActive('c'), true);
}
{ // titles
  fixture(); eq('title at 0', Q.title(0), 'Blow-in'); eq('title at 45', Q.title(45), 'Local'); eq('next after 50', Q.nextTitle(50).name, 'Pindan legend');
}
console.log(fails ? fails + ' of ' + runs + ' failed' : 'all ' + runs + ' passed');
process.exit(fails ? 1 : 0);
