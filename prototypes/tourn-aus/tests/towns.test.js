// PROTOTYPE - NOT FOR PRODUCTION
// Unit tests for towns.js (towns and cities laid out on the continent): run with `node tests/towns.test.js` from
// the game's folder. No framework, no browser, no files: the ground, the highway and the places are fixtures in a
// flat test frame where "lat, lon" are just y, x in km.
'use strict';
const T = require('../towns.js'), Roads = require('../roads.js');
let fails = 0, runs = 0;
function ok(name, cond, info) { runs++; if (!cond) { fails++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); } }
function near(name, got, want, tol) { ok(name + ' (' + want + ' +- ' + tol + ')', Math.abs(got - want) <= tol, got); }

// ---- fixtures ---------------------------------------------------------------------------------------------
const toGame = (lat, lon) => ({ x: lon * 1000, z: -lat * 1000 });
/** Flat dry land 20 m up; the sea south of z = seaZ when given. */
function flatGround(seaZ) { const g = { h: 20, sea: false, slope: 0.01, water: -Infinity }; return (X, Z) => (seaZ !== undefined && Z > seaZ ? { h: -2, sea: true, slope: 0, water: 0 } : g); }
/** A highway east along z = 0 from x = -20 km to x = 20 km. */
function highway() { const n = Roads.create(4000, 1500); n.init([{ id: 'h', name: 'Test Hwy', kind: 'highway', sealed: true, pts: [[0, -20], [0, 20]] }], toGame); return n; }
const env = (over) => Object.assign({ ground: flatGround(), roads: highway(), others: [], skip: null, opt: {}, toGame }, over);
const place = (id, kind, lat, lon) => ({ id, name: id, kind, state: 'WA', lat, lon });
/** Every point of a plan's streets in plan-local (a, b). */
function streetLocal(pl) { const out = []; for (const s of pl.streets) for (const p of s.pts) out.push(Object.assign(T.toLocal(pl, p[0], p[1]), { s })); return out; }

// ---- sizes ------------------------------------------------------------------------------------------------
{
  const cap = T.sizeOf(place('x', 'capital', 0, 0)), city = T.sizeOf(place('x', 'city', 0, 0)), town = T.sizeOf(place('x', 'town', 0, 0)), loc = T.sizeOf(place('x', 'locality', 0, 0));
  ok('a capital is bigger than a city, a city than a town, a town than a locality', cap.R > city.R && city.R > town.R && town.R > loc.R);
  ok('a place that is not a town has no size', T.sizeOf(place('x', 'beach', 0, 0)) === null);
  ok('Sydney has a taller skyline than a city of its kind', T.sizeOf(place('sydney', 'capital', 0, 0)).sky > cap.sky);
  ok('the knobs scale the radius', T.sizeOf(place('x', 'town', 0, 0), { radius: { town: 1200 } }).R === 1200);
  ok('a locality has gravel lanes', loc.lane === true && town.lane === false);
}

// ---- a town on a highway ------------------------------------------------------------------------------------
{
  const pl = T.plan(place('ridge', 'town', 0.1, 0), env());
  ok('a town beside a highway lines up with it', pl.hwy === true);
  near('its grid starts on the highway (z)', pl.oz, 0, 1e-6);
  near('its grid starts square to the town (x)', pl.ox, 0, 1e-6);
  near('its main axis runs along the highway', Math.abs(pl.ux), 1, 1e-9);
  ok('the highway is the main street: no street of its own along b = 0', !pl.streets.some(s => s.id.indexOf(':a0:') > 0));
  ok('it has streets', pl.streets.length > 8, pl.streets.length);
  const pts = streetLocal(pl);
  ok('streets along the highway lie on multiples of a block', pts.filter(p => !p.s.cross).every(p => Math.abs(p.b / pl.B - Math.round(p.b / pl.B)) < 1e-6));
  ok('streets across it lie on multiples of a block', pts.filter(p => p.s.cross).every(p => Math.abs(p.a / pl.B - Math.round(p.a / pl.B)) < 1e-6));
  ok('every street stays within the town', pts.every(p => Math.hypot(p.a, p.b) <= pl.R + 1));
  ok('cross streets meet the highway', pl.streets.some(s => s.cross && streetLocal({ ...pl, streets: [s] }).some(p => p.b < 0) && streetLocal({ ...pl, streets: [s] }).some(p => p.b > 0)));
  ok('streets are named', pl.streets.every(s => /\w+ (Street|Road|Avenue|Crescent|Drive|Way|Parade|Terrace|Place|Court)$/.test(s.name)), pl.streets[0].name);
  ok('a town has sealed streets', pl.streets.every(s => s.kind === 'street'));
  const zones = {}; for (const [, b] of pl.blocks) zones[b.zone] = (zones[b.zone] || 0) + 1;
  ok('a town has a main street, suburbs and a roadhouse, and no towers', zones.main > 0 && zones.suburb > 0 && zones.stop === 1 && !zones.cbd, zones);
  ok('main street blocks sit beside the highway, within the main street', [...pl.blocks.values()].filter(b => b.zone === 'main').every(b => (b.k === 0 || b.k === -1) && Math.abs(b.a0 + pl.B / 2) < pl.main));
  // the roadhouse
  const s = pl.stop;
  ok('the town has a roadhouse spot', !!s);
  near('the roadhouse stands 30 m back from the highway', Math.abs(T.toLocal(pl, s.x, s.z).b), 30, 1e-6);
  const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), l = T.toLocal(pl, s.x, s.z), toward = -Math.sign(l.b);
  near('its forecourt faces the highway', fx * pl.vx * toward + fz * pl.vz * toward, 1, 1e-9);
  ok('it stands beyond the main street', Math.abs(l.a) - pl.B / 2 >= pl.main - 1e-6, l.a);
  ok('nothing is built on its block', T.blockItems(pl, pl.blocks.get(s.m + ':' + s.k)).length === 0);
  // what stands on the blocks
  let houses = 0, shops = 0, bad = [], overlap = 0, out = 0;
  for (const [, b] of pl.blocks) {
    const it = T.blockItems(pl, b), solid = it.filter(o => T.SOLID[o.t]);
    for (const o of solid) {
      if (o.t === 'house') houses++; if (o.t === 'shop') shops++;
      const inA = o.a - o.w / 2 >= b.a0 + pl.edge - 1e-6 && o.a + o.w / 2 <= b.a0 + pl.B - pl.edge + 1e-6;
      const inB = o.b - o.d / 2 >= b.b0 + pl.edge - 1e-6 && o.b + o.d / 2 <= b.b0 + pl.B - pl.edge + 1e-6;
      if (!inA || !inB) { out++; bad.push([o.t, b.m, b.k]); }
    }
    for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++) {
      const p = solid[i], q = solid[j];
      if (Math.abs(p.a - q.a) < (p.w + q.w) / 2 - 0.01 && Math.abs(p.b - q.b) < (p.d + q.d) / 2 - 0.01) overlap++;
    }
  }
  ok('the suburbs have houses', houses > 100, houses);
  ok('the main street has shops', shops > 10, shops);
  ok('no building stands in a street or on its footpath', out === 0, bad.slice(0, 5));
  ok('no two buildings overlap', overlap === 0, overlap);
  ok('shops stand off the highway, behind the footpath', [...pl.blocks.values()].filter(b => b.zone === 'main').every(b => T.blockItems(pl, b).filter(o => o.t === 'shop').every(o => Math.abs(o.b) - o.d / 2 >= 14.5 - 1e-6)));
  // the same town every time
  const again = T.plan(place('ridge', 'town', 0.1, 0), env());
  ok('a town is laid out the same every time', JSON.stringify(again.streets) === JSON.stringify(pl.streets) && again.blocks.size === pl.blocks.size);
  const b0 = [...pl.blocks.values()].find(b => b.zone === 'suburb');
  ok('a block holds the same buildings every time', JSON.stringify(T.blockItems(pl, b0)) === JSON.stringify(T.blockItems(again, again.blocks.get(b0.m + ':' + b0.k))));
  const other = T.plan(place('creek', 'town', 0.1, 0), env());
  ok('a town of another name is laid out differently', JSON.stringify(T.blockItems(other, other.blocks.get(b0.m + ':' + b0.k))) !== JSON.stringify(T.blockItems(pl, b0)));
  // the ground in town
  const back = T.groundInfo(pl, ...(() => { const X = pl.ox + (b0.a0 + pl.B / 2) * pl.ux + (b0.b0 + pl.B / 2) * pl.vx, Z = pl.oz + (b0.a0 + pl.B / 2) * pl.uz + (b0.b0 + pl.B / 2) * pl.vz; return [X, Z]; })());
  ok('the middle of a suburban block is back yards, where a few trees grow', back && back.zone === 'suburb' && back.veg === 1 && back.built === 1 && back.paved === 0, back);
  const front = T.groundInfo(pl, pl.ox + (b0.a0 + pl.B / 2) * pl.ux + (b0.b0 + pl.edge + 3) * pl.vx, pl.oz + (b0.a0 + pl.B / 2) * pl.uz + (b0.b0 + pl.edge + 3) * pl.vz);
  ok('front gardens grow no bush', front && front.veg === 0, front);
  ok('outside the town is not town ground', T.groundInfo(pl, 5000, -5000) === null);
}

// ---- the sea and a bend ---------------------------------------------------------------------------------------
{
  const pl = T.plan(place('bay', 'town', 0.1, 0), env({ ground: flatGround(250) }));
  const g = flatGround(250), pts = streetLocal(pl);
  ok('no street runs into the sea', pl.streets.every(s => s.pts.every(p => !g(p[0], p[1]).sea)), pts.filter(p => g(pl.ox + p.a * pl.ux + p.b * pl.vx, pl.oz + p.a * pl.uz + p.b * pl.vz).sea).length);
  ok('no block stands in the sea', [...pl.blocks.values()].every(b => !g(b.x, b.z).sea));
  ok('the town still has its north side', pl.blocks.size > 20, pl.blocks.size);
}

// ---- a city -----------------------------------------------------------------------------------------------
{
  const pl = T.plan(place('perth', 'capital', 0.4, 0), env());
  const zones = {}; for (const [, b] of pl.blocks) zones[b.zone] = (zones[b.zone] || 0) + 1;
  ok('a capital has a CBD, a ring of offices and suburbs', zones.cbd > 20 && zones.mid > 20 && zones.suburb > 200, zones);
  const towers = [];
  for (const [, b] of pl.blocks) if (b.zone === 'cbd') for (const o of T.blockItems(pl, b)) if (o.t === 'tower') towers.push({ d: Math.hypot(b.a0 + pl.B / 2, b.b0 + pl.B / 2), h: o.h });
  const inner = towers.filter(t => t.d < pl.cbd * 0.3), outer = towers.filter(t => t.d > pl.cbd * 0.7);
  const avg = (a) => a.reduce((s, t) => s + t.h, 0) / a.length;
  ok('the towers are tallest in the middle', inner.length && outer.length && avg(inner) > avg(outer) * 1.8, [avg(inner), avg(outer)]);
  ok('no tower is taller than its skyline', towers.every(t => t.h <= pl.sky + 12.01), Math.max(...towers.map(t => t.h)));
  ok('the service station is outside the CBD', pl.stop && Math.abs(T.toLocal(pl, pl.stop.x, pl.stop.z).a) > pl.cbd);
  // every city block is paved from footpath to footpath, under its car parks (which sit higher, so they never fight)
  let paved = 0, cityBlocks = 0, under = true;
  for (const [, b] of pl.blocks) {
    if (b.zone !== 'cbd' && b.zone !== 'mid') continue;
    cityBlocks++;
    const it = T.blockItems(pl, b), L = pl.B - 2 * pl.edge;
    const pave = it.find(o => o.t === 'slab' && o.w >= L && o.w <= L + 1 && o.d >= L && o.d <= L + 1 && Math.abs(o.a - (b.a0 + pl.B / 2)) < 0.01 && Math.abs(o.b - (b.b0 + pl.B / 2)) < 0.01);
    if (pave) paved++;
    for (const o of it) if (o.t === 'slab' && o !== pave && !((o.lift || 0.14) > (pave ? pave.lift : 0) + 0.05)) under = false;
  }
  ok('every city block is paved edge to edge', cityBlocks > 40 && paved === cityBlocks, [paved, cityBlocks]);
  ok('a city block\'s car parks lie above its paving', under);
  const g = T.planGen(place('perth', 'capital', 0.4, 0), env());
  let steps = 0; for (let r = g.next(); !r.done; r = g.next()) steps++;
  ok('a city is laid out over many steps', steps > 10, steps);
  // a suburb with its own name inside the city is part of it
  const sub = T.plan(place('sub', 'town', 1.5, 1), env({ others: [{ x: 0, z: -400, R: pl.R }] }));
  ok('a town inside a bigger town is not laid out again', sub === null);
}

// ---- two towns side by side ---------------------------------------------------------------------------------
{
  const a = place('east', 'town', 0.1, 0.7), b = place('west', 'town', 0.1, -0.7);
  const ca = toGame(a.lat, a.lon), cb = toGame(b.lat, b.lon), R = T.sizeOf(a).R;
  const pa = T.plan(a, env({ others: [{ x: cb.x, z: cb.z, R }] })), pb = T.plan(b, env({ others: [{ x: ca.x, z: ca.z, R }] }));
  ok('two towns side by side keep to their own halves', [...pa.blocks.values()].every(k => k.x > -1) && [...pb.blocks.values()].every(k => k.x < 1));
  ok('both are laid out', pa.blocks.size > 20 && pb.blocks.size > 20);
}

// ---- no highway, a locality, the hand-built map -------------------------------------------------------------
{
  const pl = T.plan(place('lonely', 'town', 30, 30), env());
  ok('a town far from any highway squares to north', !pl.hwy && pl.ux === 1 && pl.uz === 0);
  ok('its middle street is Main Street', pl.streets.some(s => s.name === 'Main Street'));
  ok('it still gets a roadhouse beside its main street', !!pl.stop);
  const loc = T.plan(place('dot', 'locality', 0.05, 3), env());
  ok('a locality has gravel lanes', loc.streets.length > 0 && loc.streets.every(s => s.kind === 'lane'), loc.streets.length);
  ok('a locality is small', loc.R <= 400 && loc.blocks.size < 40, loc.blocks.size);
  const skip = (X, Z) => X < 0;
  const half = T.plan(place('edge', 'town', 0.1, 0.3), env({ skip }));
  ok('nothing is laid out on the hand-built map', half.streets.every(s => s.pts.every(p => p[0] >= 0)) && [...half.blocks.values()].every(b => b.x >= 0));
  ok('a town whose middle is on the hand-built map is not laid out', T.plan(place('in', 'town', 0.1, -1), env({ skip })) === null);
  ok('a beach is not a town', T.plan(place('sand', 'beach', 0, 0), env()) === null);
}

// ---- the streets as a road network --------------------------------------------------------------------------
{
  const pl = T.plan(place('ridge', 'town', 0.1, 0), env()), net = Roads.create(256, 40);
  const n = net.init(pl.streets, (x, z) => ({ x, z }));
  ok('the streets make a road network', n === pl.streets.length, [n, pl.streets.length]);
  const s = pl.streets.find(q => q.cross), mid = [(s.pts[0][0] + s.pts[1][0]) / 2, (s.pts[0][1] + s.pts[1][1]) / 2];
  const hit = net.nearest(mid[0] + 2, mid[1], 10);
  ok('a point on a street finds it', hit && hit.route.name === s.name && hit.route.cls === 'street' && hit.route.C.surf === 'bitumen');
  ok('a lane is gravel', Roads.CLASSES.lane.surf === 'gravel' && Roads.classOf({ kind: 'lane' }) === 'lane');
}

console.log((fails ? 'FAILED ' + fails + ' of ' : 'all ') + runs + ' towns tests' + (fails ? '' : ' pass'));
process.exit(fails ? 1 : 0);
