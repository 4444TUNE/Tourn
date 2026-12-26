// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-22
//
// garage.js: what you own and what it costs. The car yards' stock and prices, what your vehicle is worth as a
// trade-in, yard finance; houses for sale and to rent in the towns, their bonds and home loans; the bills that come
// out each morning; the vehicles kept at your places and swapping between them; a save that checks what it loads.
// Pure: no three.js, no DOM. Every price and rate is a config.js knob; every figure is simulated, not a quote. The
// game hands in the catalogue (data.js), the tuning and the day; this file never reads the page.
'use strict';

const Garage = (() => {
  const D = n => '$' + Math.round(n).toLocaleString('en-AU');   // dollars, as shown
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const r50 = v => Math.round(v / 50) * 50, r1000 = v => Math.round(v / 1000) * 1000;
  function strHash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
  /** A seeded random source (mulberry32): the same stock for the same town and week, every run. */
  function seeded(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /** An empty garage: no vehicles on the books, no places, no loans. billed: the last day the bills were paid for. */
  function create(day = 1) { return { cars: [], props: [], loans: [], next: 1, billed: day, arrears: 0, cur: 0, sold: {} }; }

  // ---- what a vehicle is worth -------------------------------------------------------------------------------
  /** The km a vehicle of this year would typically have done by the game's year. */
  function typicalKm(v, T) { return Math.max(5000, (T.gameYear - v.year) * T.yardKmPerYear); }
  /** What the parts fitted beyond stock cost at the workshop (tune keys from data.js), for resale. */
  function modsCost(build, C, T) {
    const v = C.vehicles[build.vehicle || 'brumby'] || C.vehicles.brumby;
    let s = 0;
    if (build.lift) s += T.price_lift || 0;
    if (build.snorkel) s += T.price_snorkel || 0;
    if (build.compressor) s += T.price_compressor || 0;
    if (build.radiatorHD) s += T.price_radiatorHD || 0;
    if (build.tyres === 'at33') s += T.price_tyres33 || 0;
    if (build.engine && build.engine !== v.stockEngine) {   // a conversion: the engine's price, from its swap job (or the engine)
      const job = C.swapJobs && C.swapJobs[build.engine], e = C.engines[build.engine], key = (job && job.price) || (e && e.price);
      s += (key && T[key]) || 0;
    }
    return s;
  }
  /**
   * What a vehicle fetches privately: its model's knob (a typical example: typical km for its age, 90% condition),
   * less for more km and worse condition, plus half what its upgrades cost. vid: data.js vehicle id; cond: 0-100.
   */
  function marketValue(vid, km, cond, build, C, T) {
    const v = C.vehicles[vid] || C.vehicles.brumby, base = T[v.price] || 0;
    const kmF = clamp(1 - T.yardKmLoss * (km - typicalKm(v, T)) / 100000, 0.55, 1.2);
    const condF = (0.4 + 0.6 * clamp(cond, 0, 100) / 100) / (0.4 + 0.6 * 0.9);
    return r50(base * kmF * condF + (build ? modsCost(build, C, T) * T.modResale : 0));
  }
  /** What a yard gives you for it, as a trade-in or bought outright. */
  function tradeIn(value, T) { return r50(value * T.yardTradeIn); }

  // ---- the car yards -------------------------------------------------------------------------------------------
  /** The yard's week (stock turns over each seven days). */
  function weekOf(day) { return Math.floor((day - 1) / 7); }
  /**
   * A yard's stock for a week: { id, vid, paint, km, cond, value, price }, the same every run for the same yard and
   * week. The first car is always the cheapest model on the list (a way in for anyone with a little cash); the rest
   * are drawn from the whole roster. Price: market value plus the yard's margin.
   */
  function stock(yardId, day, C, T) {
    const wk = weekOf(day), rnd = seeded(strHash(yardId) ^ Math.imul(wk + 1, 0x9E3779B1)), ids = Object.keys(C.vehicles);
    const cheapest = ids.slice().sort((a, b) => (T[C.vehicles[a].price] || 0) - (T[C.vehicles[b].price] || 0))[0];
    const out = [], n = Math.round(T.yardStock);
    for (let i = 0; i < n; i++) {
      const vid = i === 0 ? cheapest : ids[Math.floor(rnd() * ids.length) % ids.length], v = C.vehicles[vid], cols = v.colours || ['#e8e2d2'];
      const paint = cols[Math.floor(rnd() * cols.length) % cols.length];
      const km = Math.round(typicalKm(v, T) * (0.6 + 0.8 * rnd()) / 100) * 100, cond = Math.round(72 + 26 * rnd());
      const value = marketValue(vid, km, cond, null, C, T);
      out.push({ id: yardId + ':' + wk + ':' + i, vid, paint, km, cond, value, price: r50(value * (1 + T.yardMargin)) });
    }
    return out;
  }
  /** Yard finance on an amount: { deposit, principal, total, daily, days }. The rate is a flat simulated charge. */
  function financeQuote(amount, T) {
    const deposit = Math.ceil(Math.max(0, amount) * T.financeDeposit), principal = Math.max(0, amount) - deposit;
    const total = Math.round(principal * (1 + T.financeRate)), days = Math.round(T.financeDays);
    return { deposit, principal, total, daily: days > 0 ? Math.ceil(total / days) : total, days };
  }

  // ---- places ----------------------------------------------------------------------------------------------------
  /** Parking at a house: the driveway, plus the garage (two) or the carport (one). */
  function spacesOf(gar) { return 1 + (gar === 'garage' ? 2 : gar === 'carport' ? 1 : 0); }
  /**
   * A house's price and rent from its listing (towns.js listingsNear): bigger houses and lots, a garage, and a bigger
   * town all cost more. { price, rent (a day), bond, beds, spaces, area }.
   */
  function houseOffer(h, T) {
    const area = h.w * h.d, beds = clamp(Math.round(area / 40) + 1, 2, 5), spaces = spacesOf(h.gar);
    const base = T['house_' + h.kind] || T.house_town, rent0 = T['rent_' + h.kind] || T.rent_town;
    const size = 0.75 + 0.25 * area / 150, garF = h.gar === 'garage' ? 1.08 : h.gar === 'carport' ? 1.03 : 1, wob = 0.92 + 0.16 * (strHash(h.id) % 1000) / 1000;
    const rent = Math.round(rent0 * size * (h.gar === 'garage' ? 1.05 : 1));
    return { price: r1000(base * size * garF * wob), rent, bond: rent * Math.round(T.rentBondDays), beds, spaces, area: Math.round(area) };
  }
  /** A home loan on a price: { deposit, duty, principal, total, daily, days }: the deposit, the state's transfer duty
   *  (simulated flat rate), and the rest repaid each morning over the term. */
  function homeLoanQuote(price, T) {
    const deposit = Math.ceil(price * T.homeDeposit), duty = Math.round(price * T.stampDuty), principal = price - deposit;
    const total = Math.round(principal * (1 + T.homeRate)), days = Math.round(T.homeDays);
    return { deposit, duty, principal, total, daily: Math.ceil(total / days), days };
  }
  function propOf(G, id) { return G.props.find(p => p.id === id) || null; }
  function carOf(G, id) { return G.cars.find(c => c.id === id) || null; }
  function loanOn(G, on) { return G.loans.find(l => l.on === on) || null; }
  /** What clears a loan today: what you borrowed and have not paid back. The charge on the days still to come is let off. */
  function payout(l) { return l ? Math.round(l.left * (l.own || 1)) : 0; }
  /** A loan from its quote: on what, its name, what is left, the daily instalment, and the borrowed share of each dollar left. */
  const loanOf = (on, name, q) => ({ on, name, left: q.total, daily: q.daily, own: q.total > 0 ? q.principal / q.total : 1 });
  /** Where a vehicle of this length stands at a place: under the carport or beside the house, and with a garage out on the
   *  driveway, its tail half a metre off the door (the driveway point of towns.js is 1.5 m inside the building line). */
  function parkAt(p, length) { const out = p.gar === 'garage' ? 2 + length / 2 : 0; return [p.driveX + Math.sin(p.yaw) * out, p.driveZ + Math.cos(p.yaw) * out]; }
  /** The vehicles kept at a place. */
  function storedAt(G, propId) { return G.cars.filter(c => c.at === propId); }
  /** A place with a free space (the one named first if it has one), or null. */
  function freeSpace(G, prefer) {
    const ok = p => storedAt(G, p.id).length < p.spaces;
    const a = prefer && propOf(G, prefer); if (a && ok(a)) return a;
    return G.props.find(ok) || null;
  }

  // ---- deals -------------------------------------------------------------------------------------------------------
  /**
   * Buy a yard car. offer: a stock() entry; cash: what you have; opt: { trade: trade in the vehicle you are in (its
   * value from the game), tradeValue, finance: take yard finance, keepAt: the place your vehicle goes to when not
   * traded (else the first with room), name }. Returns { ok, why } or { ok, cash, car (the new record), lines }.
   * The new record is the vehicle you are now in (G.cur); a traded vehicle leaves the books with its loan paid out.
   */
  function buyCar(G, cash, offer, opt, C, T) {
    if (G.sold[offer.id]) return { ok: false, why: 'that one has just sold' };
    const cur = carOf(G, G.cur), curLoan = cur && loanOn(G, 'car:' + cur.id);
    const credit = opt.trade && cur ? opt.tradeValue - payout(curLoan) : 0;
    const owe = offer.price - credit;
    let keep = null;
    if (cur && !opt.trade) { keep = freeSpace(G, opt.keepAt); if (!keep) return { ok: false, why: 'nowhere to keep your ' + (opt.curName || 'vehicle') + ': trade it in, or rent a place with room' }; }
    const q = opt.finance && owe > 0 ? financeQuote(owe, T) : null;
    if (q && G.arrears > 0) return { ok: false, why: 'no finance while bills are overdue' };
    const need = q ? q.deposit : owe;
    if (need > cash) return { ok: false, why: 'you need ' + D(need) + (q ? ' for the deposit' : '') };
    cash -= need;
    if (cur && opt.trade) { G.cars = G.cars.filter(c => c !== cur); if (curLoan) G.loans = G.loans.filter(l => l !== curLoan); }
    else if (cur) cur.at = keep.id;
    const rec = { id: G.next++, vid: offer.vid, build: null, km: offer.km, cond: offer.cond, at: null, paid: offer.price, day: opt.day || 1 };
    G.cars.push(rec); G.cur = rec.id; G.sold[offer.id] = 1;
    if (q) G.loans.push(loanOf('car:' + rec.id, opt.name || offer.vid, q));
    const lines = [];
    if (opt.trade && cur) lines.push('Traded in for ' + D(opt.tradeValue) + (curLoan ? ' (its loan of ' + D(payout(curLoan)) + ' paid out)' : ''));
    if (keep) lines.push('Your old vehicle is parked at ' + keep.name);
    if (q) lines.push('Financed: ' + D(q.deposit) + ' down, ' + D(q.daily) + ' each morning for ' + q.days + ' days');
    else lines.push(owe >= 0 ? 'Paid ' + D(owe) : 'The yard paid you ' + D(-owe));
    return { ok: true, cash, car: rec, keep, lines };
  }
  /** Sell a vehicle you own to a yard (not the one you are in). Its loan is paid out of the price. */
  function sellCar(G, cash, id, value) {
    const c = carOf(G, id); if (!c || id === G.cur) return { ok: false, why: 'not one you can sell here' };
    const l = loanOn(G, 'car:' + id), net = value - payout(l);
    if (net < 0 && -net > cash) return { ok: false, why: 'it is worth less than its loan: you need ' + D(-net) };
    G.cars = G.cars.filter(q => q !== c); if (l) G.loans = G.loans.filter(q => q !== l);
    return { ok: true, cash: cash + net, lines: ['Sold for ' + D(value) + (l ? ', ' + D(payout(l)) + ' of it to pay out the loan' : '')] };
  }
  /** Rent a house: the bond up front (back when the lease ends), the rent each morning. */
  function rentHouse(G, cash, h, offer, day) {
    if (propOf(G, h.id)) return { ok: false, why: 'it is already yours' };
    if (G.arrears > 0) return { ok: false, why: 'no agent will lease to you while bills are overdue' };
    if (offer.bond > cash) return { ok: false, why: 'you need ' + D(offer.bond) + ' for the bond' };
    const p = placeOf(h, offer, 'rent', day); p.bond = offer.bond; p.rent = offer.rent; G.props.push(p);
    return { ok: true, cash: cash - offer.bond, prop: p, lines: ['Lease signed: ' + D(offer.bond) + ' bond, ' + D(offer.rent) + ' a day'] };
  }
  /** Buy a house, outright or on a home loan. A house you rent becomes yours, the bond back. */
  function buyHouse(G, cash, h, offer, loan, day, T) {
    const had = propOf(G, h.id);
    if (had && had.mode === 'own') return { ok: false, why: 'it is already yours' };
    const q = loan ? homeLoanQuote(offer.price, T) : null;
    if (q && G.arrears > 0) return { ok: false, why: 'no bank will lend while bills are overdue' };
    const duty = Math.round(offer.price * T.stampDuty), back = had ? had.bond || 0 : 0;
    const need = (q ? q.deposit : offer.price) + duty - back;
    if (need > cash) return { ok: false, why: 'you need ' + D(need) + (q ? ' for the deposit and duty' : ' with duty') };
    let p = had;
    if (p) { p.mode = 'own'; delete p.bond; delete p.rent; p.price = offer.price; p.day = day; } else { p = placeOf(h, offer, 'own', day); G.props.push(p); }
    if (q) G.loans.push(loanOf('prop:' + p.id, p.name, q));
    const lines = [(q ? 'Bought with a home loan: ' + D(q.deposit) + ' deposit, ' + D(q.daily) + ' each morning for ' + q.days + ' days' : 'Bought outright for ' + D(offer.price)) + ', ' + D(duty) + ' transfer duty' + (back ? ', bond of ' + D(back) + ' back' : '')];
    return { ok: true, cash: cash - need, prop: p, lines };
  }
  /** End a lease or sell a house. Its vehicles must be moved first; a sale pays out its loan. */
  function leave(G, cash, id, T) {
    const p = propOf(G, id); if (!p) return { ok: false, why: 'not yours' };
    if (storedAt(G, id).length) return { ok: false, why: 'move your vehicles out first' };
    let get = 0; const l = loanOn(G, 'prop:' + id);
    if (p.mode === 'rent') get = p.bond || 0;
    else get = Math.round(p.price * T.homeSell) - payout(l);
    if (get < 0 && -get > cash) return { ok: false, why: 'the sale will not cover the loan: you need ' + D(-get) };
    G.props = G.props.filter(q => q !== p); if (l) G.loans = G.loans.filter(q => q !== l);
    return { ok: true, cash: cash + get, lines: [p.mode === 'rent' ? 'Lease ended, ' + D(get) + ' bond back' : 'Sold for ' + D(Math.round(p.price * T.homeSell)) + (l ? ', the loan paid out' : '')] };
  }
  /** A place from a listing. */
  function placeOf(h, offer, mode, day) {
    return { id: h.id, name: h.address || h.town, town: h.town, place: h.place, kind: h.kind, state: h.state, x: h.x, z: h.z, yaw: h.yaw, driveX: h.driveX, driveZ: h.driveZ,
      gar: h.gar, spaces: offer.spaces, beds: offer.beds, mode, price: offer.price, day };
  }
  /** At a place you have: leave the vehicle you are in there and drive one kept there. */
  function swap(G, propId, toId) {
    const to = carOf(G, toId), cur = carOf(G, G.cur);
    if (!to || to.at !== propId) return { ok: false, why: 'that vehicle is not kept here' };
    if (cur) cur.at = propId;
    to.at = null; G.cur = toId;
    return { ok: true };
  }

  // ---- the morning bills ----------------------------------------------------------------------------------------
  /**
   * Pay what is due each morning from the day after the last billed to `day`: overdue bills first, then the rent on
   * every lease and the instalment on every loan. What cash cannot cover goes on the overdue bill with the late fee;
   * nothing is repossessed, but no lender or agent deals with you until it is cleared. Loans paid off are closed.
   * Returns { cash, due, paid, late, closed: [names] }.
   */
  function bill(G, day, cash, T) {
    let due = 0, paid = 0, late = 0; const closed = [];
    for (let d = G.billed + 1; d <= day; d++) {
      let today = 0;
      for (const p of G.props) if (p.mode === 'rent') today += p.rent;
      for (const l of G.loans) { const pay = Math.min(l.daily, l.left); l.left -= pay; today += pay; }
      for (const l of G.loans.slice()) if (l.left <= 0) { closed.push(l.name); G.loans.splice(G.loans.indexOf(l), 1); }
      due += today;
      const owing = G.arrears + today, can = Math.max(0, Math.min(cash, owing));
      cash -= can; paid += can;
      G.arrears = owing - can;
      if (G.arrears > 0 && today > 0) { G.arrears += T.lateFee; late += T.lateFee; }
    }
    G.billed = Math.max(G.billed, day);
    return { cash, due, paid, late, closed };
  }
  /** Pay overdue bills now, as far as cash goes. */
  function payArrears(G, cash) { const can = Math.max(0, Math.min(cash, G.arrears)); G.arrears -= can; return cash - can; }
  /** What leaves each morning: rent plus loan instalments. */
  function dailyOut(G) { let s = 0; for (const p of G.props) if (p.mode === 'rent') s += p.rent; for (const l of G.loans) s += Math.min(l.daily, l.left); return s; }

  // ---- saving ------------------------------------------------------------------------------------------------------
  const num = v => Number.isFinite(v), str = v => typeof v === 'string';
  /** A copy fit for the save. */
  function save(G) { return JSON.parse(JSON.stringify(G)); }
  /**
   * A garage from a save, keeping only entries that make sense: vehicles of the catalogue's models, places with a
   * position and a mode, loans with a balance on something still owned. Anything else is dropped; a save with no
   * garage (before the car yards) gives an empty one.
   */
  function load(o, C, day = 1) {
    const G = create(day);
    if (!o || typeof o !== 'object') return G;
    for (const p of Array.isArray(o.props) ? o.props : []) {
      if (!p || !str(p.id) || !num(p.x) || !num(p.z) || !(p.mode === 'rent' || p.mode === 'own') || !num(p.spaces) || p.spaces < 1 || propOf(G, p.id)) continue;
      if (p.mode === 'rent' && !(num(p.rent) && num(p.bond))) continue;
      G.props.push(Object.assign({}, p, { spaces: Math.min(6, Math.round(p.spaces)) }));
    }
    for (const c of Array.isArray(o.cars) ? o.cars : []) {
      if (!c || !num(c.id) || !C.vehicles[c.vid] || carOf(G, c.id)) continue;
      if (c.at !== null && c.at !== undefined && !propOf(G, c.at)) continue;   // kept at a place no longer yours
      G.cars.push(Object.assign({}, c, { at: c.at === undefined ? null : c.at }));
    }
    for (const l of Array.isArray(o.loans) ? o.loans : []) {
      if (!l || !str(l.on) || !num(l.left) || !num(l.daily) || l.left <= 0 || l.daily <= 0) continue;
      const [k, id] = [l.on.slice(0, l.on.indexOf(':')), l.on.slice(l.on.indexOf(':') + 1)];
      if (k === 'car' ? !carOf(G, Number(id)) : k === 'prop' ? !propOf(G, id) : k !== 'boat' && k !== 'bike') continue;   // a boat's or a bike's is checked against what you own by marine.js or dirt.js
      G.loans.push({ on: l.on, name: str(l.name) ? l.name : '', left: l.left, daily: l.daily, own: num(l.own) && l.own > 0 && l.own <= 1 ? l.own : 1 });
    }
    G.next = Math.max(num(o.next) ? o.next : 1, ...G.cars.map(c => c.id + 1));
    G.billed = num(o.billed) ? o.billed : day; G.arrears = num(o.arrears) && o.arrears > 0 ? o.arrears : 0;
    G.cur = num(o.cur) && carOf(G, o.cur) && carOf(G, o.cur).at === null ? o.cur : 0;
    G.sold = o.sold && typeof o.sold === 'object' ? Object.assign({}, o.sold) : {};
    return G;
  }

  const api = { create, typicalKm, modsCost, marketValue, tradeIn, weekOf, stock, financeQuote, spacesOf, houseOffer, homeLoanQuote,
    propOf, carOf, loanOn, payout, parkAt, storedAt, freeSpace, buyCar, sellCar, rentHouse, buyHouse, leave, swap, bill, payArrears, dailyOut, save, load, seeded, strHash };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.Garage = api;
  return api;
})();
