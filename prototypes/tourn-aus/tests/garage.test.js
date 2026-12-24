// PROTOTYPE - NOT FOR PRODUCTION
// Unit tests for garage.js (car yards, property, bills, saves): run with `node tests/garage.test.js` from the game's
// folder. No browser. Fixtures are the game's own catalogue (data.js) and tuning (config.js); listings are built by a
// factory below the way towns.js hands them over.
'use strict';
global.window = {};
require('../config.js'); require('../data.js');
const G = require('../garage.js');
const C = window.CATALOGUE, T = new Proxy({}, { get: (_, k) => window.CONFIG[k] ? window.CONFIG[k].value : undefined });
const tune = (over = {}) => new Proxy({}, { get: (_, k) => (k in over ? over[k] : T[k]) });
let fails = 0, runs = 0;
function eq(name, got, want) { runs++; if (JSON.stringify(got) !== JSON.stringify(want)) { fails++; console.log('FAIL', name, 'got', JSON.stringify(got), 'want', JSON.stringify(want)); } }
function ok(name, cond) { eq(name, !!cond, true); }
const stockBuild = (vid = 'brumby') => ({ vehicle: vid, engine: C.vehicles[vid].stockEngine, tyres: 'at31' });
const listing = (o = {}) => Object.assign({ id: 'exmouth:2:3:4', town: 'Exmouth', place: 'exmouth', kind: 'town', state: 'WA', x: 100, z: 200, yaw: 0, driveX: 104, driveZ: 196, w: 12, d: 11, gar: 'garage', address: '4 Bluebush Street, Exmouth' }, o);
/** A garage with the starting wagon on its books and in use. */
function starter() { const g = G.create(1); g.cars.push({ id: g.next++, vid: 'brumby', km: 400000, cond: 100, at: null }); g.cur = 1; return g; }

{ // selling a stored vehicle that has money owing on it: the loan comes out of the price
  const owing = (left) => { const g = starter(); g.cars.push({ id: g.next++, vid: 'kestrel', km: 60000, cond: 80, at: 'x' }); const id = g.cars[1].id; g.loans.push({ on: 'car:' + id, name: 'kestrel', left, daily: 100 }); return [g, id]; };
  let [g, id] = owing(5000), r = G.sellCar(g, 100, id, 20000);
  eq('the loan is paid out of the price', [r.ok, r.cash, g.cars.length, g.loans.length], [true, 15100, 1, 0]);
  [g, id] = owing(30000); r = G.sellCar(g, 9999, id, 20000);
  eq('owing more than it fetches and short of cash: no sale, nothing changes', [r.ok, r.cash, g.cars.length, g.loans.length], [false, undefined, 2, 1]);
  [g, id] = owing(30000); r = G.sellCar(g, 10000, id, 20000);
  eq('owing more than it fetches with the cash to cover it: sold', [r.ok, r.cash, g.cars.length, g.loans.length], [true, 0, 1, 0]);
  eq('the one you are driving cannot be sold this way', G.sellCar(starter(), 0, 1, 9000).ok, false);
}
{ // values
  const v = C.vehicles.brumby, km = G.typicalKm(v, T), b = stockBuild();
  eq('a typical example at 90% is worth its knob', G.marketValue('brumby', km, 90, b, C, T), Math.round(T.price_v_brumby / 50) * 50);
  ok('more km is worth less', G.marketValue('brumby', km + 100000, 90, b, C, T) < G.marketValue('brumby', km, 90, b, C, T));
  ok('fewer km is worth more', G.marketValue('brumby', km - 100000, 90, b, C, T) > G.marketValue('brumby', km, 90, b, C, T));
  ok('a wreck is worth less', G.marketValue('brumby', km, 30, b, C, T) < G.marketValue('brumby', km, 90, b, C, T));
  ok('worth never falls below half for km alone', G.marketValue('brumby', km * 10, 90, b, C, T) >= T.price_v_brumby * 0.55 - 50);
  eq('upgrades add half their cost', G.marketValue('brumby', km, 90, Object.assign(stockBuild(), { lift: true, snorkel: true }), C, T) - G.marketValue('brumby', km, 90, b, C, T), Math.round((T.price_lift + T.price_snorkel) * T.modResale / 50) * 50);
  eq('the diesel swap counts as an upgrade', G.modsCost(Object.assign(stockBuild(), { engine: 'ironbark59' }), C, T), T.price_engineIronbark);
  eq('a stock vehicle has no upgrades', G.modsCost(stockBuild('troopy'), C, T), 0);
  eq('trade-in is the yard\'s share', G.tradeIn(10000, T), Math.round(10000 * T.yardTradeIn / 50) * 50);
}
{ // the yard's stock
  const a = G.stock('exmouth', 1, C, T), b = G.stock('exmouth', 7, C, T), c = G.stock('exmouth', 8, C, T), d = G.stock('broome', 1, C, T);
  eq('the same yard and week give the same stock', a, b);
  ok('a new week turns the stock over', JSON.stringify(a.map(s => s.vid + s.km)) !== JSON.stringify(c.map(s => s.vid + s.km)));
  ok('another yard has its own stock', JSON.stringify(a.map(s => s.vid + s.km)) !== JSON.stringify(d.map(s => s.vid + s.km)));
  eq('a lot holds yardStock vehicles', a.length, T.yardStock);
  eq('the first is always the cheapest model', a[0].vid, 'banjo');
  ok('every one is a catalogue vehicle in one of its colours', a.every(s => C.vehicles[s.vid] && C.vehicles[s.vid].colours.includes(s.paint)));
  ok('prices carry the margin', a.every(s => Math.abs(s.price - s.value * (1 + T.yardMargin)) <= 25));
  ok('ids are unique', new Set(a.map(s => s.id)).size === a.length);
  ok('conditions are 72 to 98', a.every(s => s.cond >= 72 && s.cond <= 98));
  let many = new Set(); for (let w = 0; w < 30; w++) for (const s of G.stock('perth', 1 + w * 7, C, T)) many.add(s.vid);
  eq('over a few months every model turns up', many.size, Object.keys(C.vehicles).length);
}
{ // finance quotes
  const q = G.financeQuote(20000, T);
  eq('deposit is the share down', q.deposit, Math.ceil(20000 * T.financeDeposit));
  eq('the rest is borrowed', q.principal, 20000 - q.deposit);
  eq('the total carries the flat charge', q.total, Math.round(q.principal * (1 + T.financeRate)));
  ok('the instalments cover the total', q.daily * q.days >= q.total && (q.daily - 1) * q.days < q.total);
  eq('nothing owed, nothing to finance', G.financeQuote(-500, T).total, 0);
}
{ // buying a car
  let g = starter(), off = G.stock('exmouth', 1, C, T)[0];
  let r = G.buyCar(g, 100, off, { trade: false }, C, T);
  ok('with nowhere to keep the old one, you must trade it', !r.ok && /nowhere/.test(r.why));
  r = G.buyCar(g, 100, off, { trade: true, tradeValue: 9550, day: 3 }, C, T);
  ok('trading the wagon in buys the cheap ute', r.ok);
  eq('the yard pays the difference', r.cash, 100 + 9550 - off.price);
  eq('the old wagon has left the books', g.cars.map(c => c.vid), ['banjo']);
  eq('you are in the new one', g.cur, r.car.id);
  ok('it is marked sold', g.sold[off.id]);
  eq('a sold car cannot be bought again', G.buyCar(g, 1e6, off, { trade: false }, C, T).ok, false);
  g = starter(); const big = { id: 'y:0:9', vid: 'troopy', paint: '#efece4', km: 200000, cond: 85, value: 30000, price: 33600 };
  r = G.buyCar(g, 2000, big, { trade: true, tradeValue: 9550, finance: true, name: 'Mulga Troopy' }, C, T);
  ok('finance needs the deposit', !r.ok && /deposit/.test(r.why));
  const q = G.financeQuote(33600 - 9550, T);
  r = G.buyCar(g, q.deposit, big, { trade: true, tradeValue: 9550, finance: true, name: 'Mulga Troopy' }, C, T);
  ok('with the deposit, finance goes through', r.ok);
  eq('cash is spent on the deposit only', r.cash, 0);
  eq('a loan is on the new vehicle', g.loans.map(l => [l.on, l.left, l.daily]), [['car:' + r.car.id, q.total, q.daily]]);
  // trade a financed car: its loan is paid out of the trade-in
  const left = G.payout(g.loans[0]), off2 = G.stock('broome', 1, C, T)[0];
  r = G.buyCar(g, 50000, off2, { trade: true, tradeValue: 30000 }, C, T);
  eq('the loan on a traded car is paid out of its value', r.cash, 50000 - (off2.price - (30000 - left)));
  eq('its loan is gone', g.loans.length, 0);
  g = starter(); g.arrears = 10;
  ok('no finance while bills are overdue', !G.buyCar(g, 1e6, big, { trade: true, tradeValue: 9550, finance: true }, C, T).ok);
}
{ // keeping vehicles at a place and swapping
  const g = starter(), h = listing(), off = G.houseOffer(h, T);
  eq('a garage gives three spaces with the driveway', off.spaces, 3);
  eq('a carport two', G.spacesOf('carport'), 2); eq('a bare lot one', G.spacesOf(''), 1);
  let r = G.rentHouse(g, 5000, h, off, 2); ok('renting with the bond', r.ok); eq('the bond is paid', r.cash, 5000 - off.bond);
  eq('renting the same house twice is refused', G.rentHouse(g, 5000, h, off, 2).ok, false);
  const yard = G.stock('exmouth', 1, C, T);
  r = G.buyCar(g, 100000, yard[1], { trade: false }, C, T);
  ok('with room at home, the old wagon is kept', r.ok && g.cars.find(c => c.vid === 'brumby').at === h.id);
  eq('now two vehicles', g.cars.length, 2);
  const newId = g.cur;
  r = G.swap(g, h.id, 1);
  ok('at home you can swap to the kept wagon', r.ok && g.cur === 1);
  eq('and the other is left there', G.carOf(g, newId).at, h.id);
  eq('swapping to a car not kept there is refused', G.swap(g, 'elsewhere', newId).ok, false);
  eq('a full place has no free space', (() => { const g2 = starter(); g2.props.push({ id: 'p', spaces: 1, mode: 'own' }); g2.cars.push({ id: 9, vid: 'banjo', at: 'p' }); return G.freeSpace(g2); })(), null);
  eq('leaving a place with vehicles in it is refused', G.leave(g, 0, h.id, T).ok, false);
}
{ // houses
  const h = listing(), o = G.houseOffer(h, T), small = G.houseOffer(listing({ w: 9, d: 9, gar: '' }), T);
  ok('a smaller house without a garage is cheaper', small.price < o.price && small.rent < o.rent);
  ok('a city house costs more than a town house', G.houseOffer(listing({ kind: 'city' }), T).price > o.price);
  ok('a locality house costs less than a town house', G.houseOffer(listing({ kind: 'locality' }), T).price < o.price);
  ok('bedrooms are 2 to 5', [o, small].every(x => x.beds >= 2 && x.beds <= 5));
  eq('the bond is rentBondDays of rent', o.bond, o.rent * T.rentBondDays);
  eq('the same house always asks the same', G.houseOffer(h, T), o);
  const q = G.homeLoanQuote(o.price, T);
  eq('duty is the flat rate', q.duty, Math.round(o.price * T.stampDuty));
  let g = starter(), r = G.buyHouse(g, q.deposit + q.duty - 1, h, o, true, 4, T);
  ok('a home loan needs the deposit and duty', !r.ok);
  r = G.buyHouse(g, q.deposit + q.duty, h, o, true, 4, T);
  ok('with them it goes through', r.ok && r.cash === 0);
  eq('the house is owned with a loan', [g.props[0].mode, g.loans[0].on, g.loans[0].daily], ['own', 'prop:' + h.id, q.daily]);
  g = starter(); G.rentHouse(g, 5000, h, o, 2);
  r = G.buyHouse(g, o.price + q.duty, h, o, false, 4, T);
  eq('buying the house you rent gives the bond back (cash in: price plus duty)', r.cash, o.bond);
  eq('and it is now owned, not rented', [g.props.length, g.props[0].mode, 'bond' in g.props[0]], [1, 'own', false]);
  r = G.leave(g, 0, h.id, T);
  eq('selling it brings back homeSell of the price', r.cash, Math.round(o.price * T.homeSell));
  g = starter(); G.buyHouse(g, 1e7, h, o, true, 4, T);
  const day0 = G.homeLoanQuote(o.price, T); eq('paid out on day one, a loan costs what was borrowed, none of the later charge', G.payout(g.loans[0]), day0.principal);
  G.bill(g, 14, 1e7, T); const l10 = g.loans[0]; ok('ten days on, that share of every dollar left', l10.left < day0.total && Math.abs(G.payout(l10) - l10.left * day0.principal / day0.total) <= 0.5);
  const back = G.load(JSON.parse(JSON.stringify(G.save(g))), C, 14); eq('a save keeps the payout', G.payout(back.loans[0]), G.payout(l10));
  eq('a loan from a save without the share pays out in full', G.payout({ left: 500, daily: 5 }), 500); eq('no loan, nothing to pay out', G.payout(null), 0);
  const left = G.payout(g.loans[0]); r = G.leave(g, 1e6, h.id, T);
  eq('a sale pays out its loan', r.cash, 1e6 + Math.round(o.price * T.homeSell) - left);
  eq('and the loan is closed', g.loans.length, 0);
  g = starter(); G.rentHouse(g, 5000, h, o, 2); r = G.leave(g, 0, h.id, T);
  eq('ending a lease gives the bond back', r.cash, o.bond);
}
{ // the morning bills
  const h = listing(), o = G.houseOffer(h, T);
  let g = starter(); G.rentHouse(g, 1e5, h, o, 1);
  let r = G.bill(g, 4, 1000, T);
  eq('three mornings of rent', r.cash, 1000 - 3 * o.rent);
  eq('billed up to the day', g.billed, 4);
  eq('billing the same day again charges nothing', G.bill(g, 4, 500, T).cash, 500);
  r = G.bill(g, 6, 10, T);
  eq('what cash cannot cover goes overdue with a late fee each morning', [r.cash, g.arrears], [0, 2 * o.rent - 10 + 2 * T.lateFee]);
  r = G.bill(g, 7, 10000, T);
  eq('overdue bills are paid first the next morning', [r.cash, g.arrears], [10000 - (2 * o.rent - 10 + 2 * T.lateFee) - o.rent, 0]);
  g = starter(); g.loans.push({ on: 'car:1', name: 'wagon', left: 250, daily: 100 });
  r = G.bill(g, 4, 1000, T);
  eq('a loan is paid off and closed', [r.cash, g.loans.length, r.closed], [750, 0, ['wagon']]);
  g = starter(); g.arrears = 300; eq('paying arrears now', [G.payArrears(g, 200), g.arrears], [0, 100]);
  g = starter(); G.rentHouse(g, 1e5, h, o, 1); g.loans.push({ on: 'car:1', name: 'w', left: 50, daily: 100 });
  eq('the daily outgoings: rent and instalments', G.dailyOut(g), o.rent + 50);
}
{ // saves
  const g = starter(), h = listing(), o = G.houseOffer(h, T);
  G.rentHouse(g, 1e5, h, o, 1); G.buyCar(g, 1e6, G.stock('exmouth', 1, C, T)[2], { trade: false, finance: true, name: 'x' }, C, T);
  const back = G.load(JSON.parse(JSON.stringify(G.save(g))), C, 1);
  eq('a garage saves and loads the same', back, g);
  eq('a save with no garage loads an empty one', G.load(undefined, C, 5), G.create(5));
  const bad = G.save(g);
  bad.cars.push({ id: 77, vid: 'hovercraft', at: null }, { id: 78, vid: 'banjo', at: 'not-mine' }, 'junk');
  bad.props.push({ id: 'p2', x: NaN, z: 0, mode: 'own', spaces: 2 }, { id: 'p3', x: 0, z: 0, mode: 'squat', spaces: 2 });
  bad.loans.push({ on: 'car:999', left: 100, daily: 10 }, { on: 'prop:' + h.id, left: -5, daily: 10 });
  bad.cur = 999;
  const L = G.load(bad, C, 1);
  eq('unknown models, places and bad loans are dropped', [L.cars.length, L.props.length, L.loans.length], [g.cars.length, g.props.length, g.loans.length]);
  eq('a current vehicle that is not on the books is dropped', L.cur, 0);
  ok('next id stays past every vehicle', L.next > Math.max(...L.cars.map(c => c.id)));
}
console.log(fails ? fails + ' of ' + runs + ' FAILED' : 'all ' + runs + ' garage tests pass');
process.exit(fails ? 1 : 0);
