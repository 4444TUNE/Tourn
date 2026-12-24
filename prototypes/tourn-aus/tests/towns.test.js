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
    for (const o of it) if (o.t === 'slab' && o !== pave && !o.apron && !((o.lift || 0.14) > (pave ? pave.lift : 0) + 0.05)) under = false;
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

// ---- street lights -----------------------------------------------------------------------------------------
/** Every street light of a plan: each block cell's lamps (a ring of cells past the blocks too), and the highway's. */
function allLamps(pl) {
  const out = []; let m0 = Infinity, m1 = -Infinity, k0 = Infinity, k1 = -Infinity;
  for (const [, b] of pl.blocks) { m0 = Math.min(m0, b.m); m1 = Math.max(m1, b.m); k0 = Math.min(k0, b.k); k1 = Math.max(k1, b.k); }
  for (let m = m0 - 1; m <= m1 + 1; m++) for (let k = k0 - 1; k <= k1 + 1; k++) T.lampsIn(pl, m, k, out);
  return out.concat(pl.hwyLamps || []);
}
/** How far a plan-local point is from the centre line of each street that runs past it: the nearest. */
function streetGap(pl, a, b) {
  let d = Infinity;
  for (const s of pl.streets) {
    const l0 = T.toLocal(pl, s.pts[0][0], s.pts[0][1]), l1 = T.toLocal(pl, s.pts[1][0], s.pts[1][1]);
    if (s.cross) { if (b >= Math.min(l0.b, l1.b) - 8 && b <= Math.max(l0.b, l1.b) + 8) d = Math.min(d, Math.abs(a - l0.a)); }
    else if (a >= Math.min(l0.a, l1.a) - 8 && a <= Math.max(l0.a, l1.a) + 8) d = Math.min(d, Math.abs(b - l0.b));
  }
  return d;
}
{
  const pl = T.plan(place('ridge', 'town', 0.1, 0), env()), lamps = allLamps(pl), street = lamps.filter(l => l.kind !== 'hwy'), hwyL = lamps.filter(l => l.kind === 'hwy');
  ok('a town has street lights', street.length > 100, street.length);
  // spacing: about one lamp each third of a block along every street that has blocks beside it
  let len = 0; for (const s of pl.streets) len += Math.hypot(s.pts[1][0] - s.pts[0][0], s.pts[1][1] - s.pts[0][1]);
  const perKm = street.length / (len / 1000);
  ok('about one lamp every 37 m of street, down one side', perKm > 12 && perKm < 30, Math.round(perKm));
  const loc = street.map(l => Object.assign(T.toLocal(pl, l.X, l.Z), { l, L: T.LAMPS[l.kind] }));
  ok('every pole stands on a verge, at its kind\'s distance from the street\'s centre line', loc.every(p => Math.abs(streetGap(pl, p.a, p.b) - p.L.off) < 1e-6), loc.map(p => +streetGap(pl, p.a, p.b).toFixed(2)).filter((g, i) => Math.abs(g - loc[i].L.off) > 1e-6).slice(0, 5));
  ok('no pole stands on a carriageway or its kerb', loc.every(p => streetGap(pl, p.a, p.b) > 3.7 + 0.25));
  ok('every arm reaches out over the road, square to it', street.every(l => Math.abs(Math.hypot(l.dx, l.dz) - 1) < 1e-9) &&
    loc.every(p => { const q = T.toLocal(pl, p.l.X + p.l.dx * p.L.off, p.l.Z + p.l.dz * p.L.off); return streetGap(pl, q.a, q.b) < 1e-6; }));
  ok('every lamp stands beside a block', street.every(l => T.blockAt(pl, l.X - l.dx * 3, l.Z - l.dz * 3) !== null));
  let dup = 0; for (let i = 0; i < lamps.length; i++) for (let j = i + 1; j < lamps.length; j++) if (Math.abs(lamps[i].X - lamps[j].X) < 1.5 && Math.abs(lamps[i].Z - lamps[j].Z) < 1.5) dup++;
  ok('each lamp is placed once (each belongs to one block cell)', dup === 0, dup);
  ok('the same town gets the same lamps', JSON.stringify(allLamps(T.plan(place('ridge', 'town', 0.1, 0), env()))) === JSON.stringify(lamps));
  // which side: a suburban street keeps its lamps down one side; a main street has them down both
  const res = loc.filter(p => p.l.kind === 'res' && Math.abs(p.l.dz) > 0.5), lines = new Map();
  for (const p of res) { const k = Math.round(p.b / pl.B), sd = Math.sign(p.b - k * pl.B), bl = T.blockAt(pl, p.l.X - p.l.dx * 3, p.l.Z - p.l.dz * 3), other = T.blockAt(pl, p.l.X + p.l.dx * 12, p.l.Z + p.l.dz * 12);
    if (!other) continue;   // a lamp moved across because no block stood on its street's side
    if (!lines.has(k)) lines.set(k, new Set()); lines.get(k).add(sd); }
  ok('a suburban street keeps its lamps down one side', lines.size > 3 && [...lines.values()].every(v => v.size === 1), [...lines].map(([k, v]) => [k, [...v]]));
  ok('the main street has the taller lamps', street.some(l => l.kind === 'main') && street.every(l => l.kind !== 'main' || T.LAMPS.main.h > T.LAMPS.res.h));
  // a lamp on each corner: every corner where two sealed streets meet beside a suburban block
  const runs = (key, cross) => pl.streets.filter(s => s.cross === cross && s.id.split(':')[1] === key).map(s => { const l0 = T.toLocal(pl, s.pts[0][0], s.pts[0][1]), l1 = T.toLocal(pl, s.pts[1][0], s.pts[1][1]); return cross ? [Math.min(l0.b, l1.b), Math.max(l0.b, l1.b)] : [Math.min(l0.a, l1.a), Math.max(l0.a, l1.a)]; });
  let corners = 0, lit = 0;
  for (const [, bl] of pl.blocks) {
    if (bl.zone !== 'suburb') continue;
    const A0 = bl.m * pl.B, B0 = bl.k * pl.B;
    if (!runs('a' + bl.k, false).some(r => A0 + 5 >= r[0] && A0 + 5 <= r[1]) || !runs('x' + bl.m, true).some(r => B0 >= r[0] && B0 <= r[1])) continue;
    corners++; if (loc.some(p => Math.hypot(p.a - A0, p.b - B0) < 7)) lit++;
  }
  ok('a lamp on every street corner', corners > 10 && lit === corners, [lit, corners]);
  // the highway through town
  ok('the highway through town has its own lamps', hwyL.length > 10, hwyL.length);
  ok('they are the highway\'s sodium lamps, taller than a street\'s', T.LAMPS.hwy.h > T.LAMPS.main.h && /^#ff[a-f0-9]{2}[0-6]/.test(T.LAMPS.hwy.col));
  const hn = hwyL.map(l => { const n = pl.hwyRoad = env().roads.nearest(l.X, l.Z, 50); return { d: n ? n.d : Infinity, side: n ? n.side : 0, a: T.toLocal(pl, l.X, l.Z).a }; });
  ok('each stands on the shoulder, 7 m from the highway\'s centre line', hn.every(h => Math.abs(h.d - T.LAMPS.hwy.off) < 1e-6), hn.slice(0, 3));
  ok('down both sides of it', hn.some(h => h.side > 0) && hn.some(h => h.side < 0));
  const span = Math.max(...hn.map(h => h.a)) - Math.min(...hn.map(h => h.a));
  ok('they run the length of the town along it', span > pl.R * 1.2, [Math.round(span), pl.R]);
  const crossA = pl.streets.filter(s => s.cross).map(s => T.toLocal(pl, s.pts[0][0], s.pts[0][1]).a);
  ok('no highway lamp stands in a cross street', hn.every(h => crossA.every(a => Math.abs(h.a - a) > 3.7 + 0.25)), hn.filter(h => crossA.some(a => Math.abs(h.a - a) <= 3.95)).length);
  // the game asks the road network about other places while a town is being laid out, a step a frame: the lamps
  // must still follow this town's highway (nearest() hands back one shared object)
  const e2 = env(), gen = T.planGen(place('ridge', 'town', 0.1, 0), e2);
  let r = gen.next(); while (!r.done) { e2.roads.nearest(9000, 5, 1500); r = gen.next(); }
  ok('the highway lamps are the same when other road queries come between the steps', JSON.stringify(r.value.hwyLamps) === JSON.stringify(pl.hwyLamps), r.value.hwyLamps.length);
  // a city: the taller lamps on both sides of its streets in the centre
  const city = T.plan(place('metro', 'city', 2, 2), env()), cl = allLamps(city).filter(l => l.kind === 'main').map(l => Object.assign(T.toLocal(city, l.X, l.Z), { l }));
  const cbdAlong = cl.filter(p => Math.abs(p.l.dz) > 0.5 || Math.abs(p.l.dx) > 0.5);
  ok('a city centre is lit by the taller lamps', cl.length > 200, cl.length);
  const sides = new Map(); for (const p of cbdAlong) { const onA = Math.abs(p.b / city.B - Math.round(p.b / city.B)) * city.B < 5 && Math.abs(p.a / city.B - Math.round(p.a / city.B)) * city.B > 5; if (!onA) continue; const k = Math.round(p.b / city.B); if (!sides.has(k)) sides.set(k, new Set()); sides.get(k).add(Math.sign(p.b - k * city.B)); }
  ok('down both sides of the city\'s streets', [...sides.values()].filter(v => v.size === 2).length > 3, sides.size);
  // a locality: a lamp on its corners only
  const dot = T.plan(place('dot', 'locality', 0.05, 3), env()), dl = allLamps(dot).filter(l => l.kind !== 'hwy').map(l => T.toLocal(dot, l.X, l.Z));
  ok('a locality has a few lamps, all of them on corners', dl.length > 0 && dl.every(p => Math.hypot(p.a - Math.round(p.a / dot.B) * dot.B, p.b - Math.round(p.b / dot.B) * dot.B) < T.LAMPS.lane.off * 1.5), dl.length);
}

// ---- which road a house fronts --------------------------------------------------------------------------------
{
  const line = (id, z) => { const n = Roads.create(4000, 1500); n.init([{ id, name: id, kind: 'highway', sealed: true, pts: [[-z / 1000, -2], [-z / 1000, 2]] }], toGame); return n; };
  const st = line('street', 0), hy = line('highway', 30);
  near('a house fronts its street', T.nearestRoad([st, hy], 100, 8, 12).d, 8, 0.01);
  near('or the highway when that is the nearer', T.nearestRoad([st, hy], 100, 24, 12).z, 30, 0.01);
  ok('whichever net is asked first', T.nearestRoad([hy, st], 100, 8, 12).z === 0);
  ok('a house with no road past its gate fronts none', T.nearestRoad([st, hy], 100, 15, 12) === null);
  ok('a net not laid out yet is passed over', T.nearestRoad([null, hy], 100, 24, 12).d === 6);
}

// ---- houses for sale and the car yard ----------------------------------------------------------------------
{
  const e = env({ opt: { sale: 0.2 } }), pl = T.plan(place('ridge', 'town', 0.1, 0), e), all = [];
  for (const [, b] of pl.blocks) for (const o of T.blockItems(pl, b)) if (o.t === 'house') all.push({ o, h: T.listingOf(pl, o) });
  const sale = all.filter(q => q.h.sale);
  ok('about the asked share of the houses is for sale', Math.abs(sale.length / all.length - 0.2) < 0.06, [sale.length, all.length]);
  // out of a house's lot toward its street: from the house's centre to the board on the front boundary
  const out = q => { const dx = q.h.signX - q.h.x, dz = q.h.signZ - q.h.z; return dx * Math.sin(q.h.yaw) + dz * Math.cos(q.h.yaw); };
  ok('a car on the driveway faces out to the street', sale.every(q => out(q) > 5), sale.filter(q => out(q) <= 5).length);
  ok('and stands between the house and the street, beside the house', sale.every(q => { const dx = q.h.driveX - q.h.x, dz = q.h.driveZ - q.h.z, f = dx * Math.sin(q.h.yaw) + dz * Math.cos(q.h.yaw); return f > 0 && f < out(q); }));
  // a vehicle left at home, the longest there is: clear of its garage door, inside the lot, on its driveway
  const Park = require('../garage.js'), LEN = 5.33; let garages = 0, inDoor = 0, overFront = 0, offDrive = 0;
  for (const [, b] of pl.blocks) { const its = T.blockItems(pl, b); for (const o of its) { if (o.t !== 'house') continue; const h = T.listingOf(pl, o), at = Park.parkAt(h, LEN), fx = Math.sin(h.yaw), fz = Math.cos(h.yaw), f = (x, z) => x * fx + z * fz;
    if (o.gar !== 'garage') { if (at[0] !== h.driveX || at[1] !== h.driveZ) offDrive++; continue; }
    const g = its.filter(q => q.t === 'garage').map(q => ({ q, X: pl.ox + q.a * pl.ux + q.b * pl.vx, Z: pl.oz + q.a * pl.uz + q.b * pl.vz })).sort((m, n) => Math.hypot(m.X - h.driveX, m.Z - h.driveZ) - Math.hypot(n.X - h.driveX, n.Z - h.driveZ))[0]; garages++;
    if (f(at[0], at[1]) - LEN / 2 < f(g.X, g.Z) + 3 + 0.3) inDoor++;   // garages are 6 m deep
    if (o.sale && f(at[0], at[1]) + LEN / 2 > f(h.signX, h.signZ) + 0.6) overFront++; } }
  ok('there are garages to park at', garages > 20, garages);
  ok('a parked vehicle stands clear of the garage door', inDoor === 0, inDoor);
  ok('and does not hang over the footpath', overFront === 0, overFront);
  ok('with a carport or none, it stands at the driveway point', offDrive === 0, offDrive);
  const ids = new Set(all.map(q => q.h.id)), adr = new Set(all.map(q => q.h.address));
  ok('every house has its own id', ids.size === all.length, [ids.size, all.length]);
  ok('and its own street address', adr.size === all.length, [adr.size, all.length]);
  const names = new Set(pl.streets.map(s => s.name));
  const onStreet = q => { const st = pl.streets.filter(s => s.name === q.h.address.replace(/^\d+ /, '')); return st.some(s => s.pts.some(p => { const l = T.toLocal(pl, p[0], p[1]), f = T.toLocal(pl, q.h.signX, q.h.signZ); return s.cross ? Math.abs(l.a - f.a) < 14 : Math.abs(l.b - f.b) < 14; })); };
  ok('the address names the street the house fronts', sale.filter(q => names.has(q.h.address.replace(/^\d+ /, ''))).length > sale.length * 0.8 && sale.filter(q => names.has(q.h.address.replace(/^\d+ /, ''))).every(onStreet));
  // solid things a car can hit: garages and sheds as well as houses (their paint once hid them from the collision list)
  T.init({ Roads, ground: flatGround(), anchor: { x: 0, z: 0 }, opt: {} }); T.active.set(pl.id, { pl, chunks: new Map() });
  const missing = {}; for (const [, b] of pl.blocks) for (const o of T.blockItems(pl, b)) { if (!T.SOLID[o.t]) continue; const X = pl.ox + o.a * pl.ux + o.b * pl.vx, Z = pl.oz + o.a * pl.uz + o.b * pl.vz; if (!T.collidersNear(X, Z, []).some(c => c && Math.hypot(c.x - X, c.z - Z) < 0.01 && c.box)) missing[o.t] = (missing[o.t] || 0) + 1; }
  ok('every house, garage, shed and shop can be driven into, not through', Object.keys(missing).length === 0, missing);
  // the bush keeps off what stands in the yards
  let grown = 0, gums = 0; for (const [, b] of pl.blocks) { if (b.zone !== 'suburb') continue; for (const o of T.blockItems(pl, b)) if (T.SOLID[o.t]) { for (const [sa, sb] of [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const a = o.a + sa * (o.w / 2 + 1), bb = o.b + sb * (o.d / 2 + 1); if (T.vegAt(pl.ox + a * pl.ux + bb * pl.vx, pl.oz + a * pl.uz + bb * pl.vz) === 1) grown++; } }
    for (let a = 5; a < pl.B; a += 5) for (let q = 5; q < pl.B; q += 5) if (T.vegAt(pl.ox + (b.a0 + a) * pl.ux + (b.b0 + q) * pl.vx, pl.oz + (b.a0 + a) * pl.uz + (b.b0 + q) * pl.vz) === 1) gums++; }
  ok('no gum grows through a shed or against a house', grown === 0, grown);
  ok('but gums do grow in the back yards', gums > 100, gums);
  // garden sheds
  const sheds = []; for (const [, b] of pl.blocks) for (const o of T.blockItems(pl, b)) if (o.t === 'shed') sheds.push(o);
  ok('a share of the yards has a shed', sheds.length > all.length * 0.05 && sheds.length < all.length * 0.5, [sheds.length, all.length]);
  // the main road's sides are sealed between the highway and the kerb, on a straight road and a bent one
  const bent = (() => { const n = Roads.create(4000, 1500), pts = []; for (let x = -20; x <= 20; x += 0.05) pts.push([0.005 * Math.sin(x * 3), x]); n.init([{ id: 'h', name: 'Bent Hwy', kind: 'highway', sealed: true, pts }], toGame); return n; })();
  for (const [name, roads] of [['straight', highway()], ['bent', bent]]) {
    const p = T.plan(place('ridge', 'town', 0.1, 0), env({ roads })); let n = 0, off = 0, past = 0;
    for (const [, b] of p.blocks) { const it = T.blockItems(p, b), ap = it.filter(o => o.apron); if (b.zone === 'main') n += ap.length === 1 ? 0 : 1;
      for (const o of ap) for (let i = 0; i < o.inner.length; i++) { if (o.inner[i] === null) continue; const a = o.a - o.w / 2 + o.w * i / (o.inner.length - 1), X = p.ox + a * p.ux + o.inner[i] * p.vx, Z = p.oz + a * p.uz + o.inner[i] * p.vz, h = roads.nearest(X, Z, 30), d = h ? h.d : 99;
        if (o.side * (o.kerb - o.inner[i]) < -1e-6) past++; else if (Math.abs(o.kerb - o.inner[i]) > 0.01 && d > 4.2) off++; } }
    ok('every main street block is sealed out to a ' + name + ' highway', n === 0, n); ok('the seal starts under the edge of a ' + name + ' highway', off === 0, off); ok('and never crosses the kerb (' + name + ')', past === 0, past);
  }
  // the car yard
  const y = pl.yard; ok('a town has a car yard', !!y);
  const l = T.toLocal(pl, y.x, y.z), tw = -Math.sign(l.b);
  near('its lot faces the main road', Math.sin(y.yaw) * pl.vx * tw + Math.cos(y.yaw) * pl.vz * tw, 1, 1e-9);
  ok('on a block of its own, not the roadhouse\'s', !(y.m === pl.stop.m && y.k === pl.stop.k));
  ok('a locality has none', !T.plan(place('dot', 'locality', 0.05, 3), env()).yard);
  ok('a capital has one too', !!T.plan(place('big', 'capital', 3, 3), env()).yard);
}

console.log((fails ? 'FAILED ' + fails + ' of ' : 'all ') + runs + ' towns tests' + (fails ? '' : ' pass'));
process.exit(fails ? 1 : 0);
