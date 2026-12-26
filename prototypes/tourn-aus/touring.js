// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-26
//
// touring.js: caravans and camper trailers, and living out of one. The vans you own, hire or are lent; hitching, the wag, rough
// roads; backing onto a site; setting up and packing up; tea on the stove, a night in a proper bed, water, battery and fridge;
// the touring log; Jess's van yard. vans.js has the rules, vankit.js draws the vans, tow.js pulls them, vanpark.js is the ground
// they stand on. Uses the game's globals (index.html) when called. Browser only.
const Touring = (() => {
  'use strict';
  const C = CATALOGUE, DEFS = C.vans, OPTS = C.vanOpts, TUCKER = C.tucker, V = World.VANPARK, CAMPS = World.VANCAMPS, HPI = Math.PI / 2;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const money = n => '$' + Math.round(n).toLocaleString('en-AU'), kgs = n => Math.round(n).toLocaleString('en-AU') + ' kg', num = v => Number.isFinite(v);
  const SITES = V.sites.map(s => Object.assign({}, s, { x: V.x + s.u, z: V.z + s.v })), BAYS = V.bays.map(b => ({ x: V.x + b.u, z: V.z + b.v, yaw: b.yaw })), COL_SITE = SITES[4];
  const inPark = (x, z, m = 0) => Math.abs(x - V.x) < V.hw + m && Math.abs(z - V.z) < V.hd + m;
  const dist = (a, x, z) => Math.hypot(a.x - x, a.z - z);

  // ---- The vans ---------------------------------------------------------------------------------------------------------------
  // a record: { id, kind, own: 'mine' | 'hire' | 'loan' (Jess's camper) | 'col' (Col and Jean's), name, paint, opts, pack, water,
  // batt, fridge, lights, warm, cond, nights, km, x, z, yaw, hitched, set, awn, site, h (hour it was last seen to), paid (day) }
  const FIELDS = ['id', 'kind', 'own', 'name', 'paint', 'opts', 'pack', 'water', 'batt', 'fridge', 'lights', 'warm', 'cond', 'nights', 'km', 'x', 'z', 'yaw', 'hitched', 'set', 'awn', 'site', 'h', 'paid', 'home'];
  let list = [], seq = 1, log = Vans.newLog(), fresh = { day: 0, h: 0 }, dinner = { day: 0, q: 0, text: '' }, seen = {}, busy = null;
  const byId = id => list.find(r => r.id === id) || null, ownBy = o => list.find(r => r.own === o) || null, mine = () => list.filter(r => r.own === 'mine');
  const short = r => (r.own === 'loan' ? 'camper' : r.own === 'col' ? 'pop-top' : r.name.replace(/ .*$/, ''));
  const the = r => (r.own === 'col' ? "Col's pop-top" : 'the ' + short(r));
  function newRec(kind, own, o = {}) {
    const d = DEFS[kind], g = Vans.gear(d, o.opts); return Object.assign({ id: seq++, kind, own, name: d.name, paint: d.colours[0], opts: {}, pack: 'mid', water: g.water, batt: g.ah, fridge: true, lights: true, warm: 0, cond: 100, nights: 0, km: 0, x: 0, z: 0, yaw: 0, hitched: false, set: 0, awn: 1, site: 0, h: -1, paid: 0, home: 0 }, o);
  }
  const towKg = () => car.d.v.towKg || 2500, defOf = r => DEFS[r.kind], massOf = r => Vans.mass(defOf(r), r, tune, OPTS);
  /** The live side of a record: how it tows, how far open it is, what is drawn. */
  function live(r) {
    if (r.L) return r.L; const def = defOf(r), D = Vans.derive(def);
    const L = { def, D, t: Object.assign(Boats.trailer(D.tow, massOf(r), r), { v: 0, a: 0, hx: 0, hz: 0, soft: 0, water: 0, slope: 0, n: 0, block: null }), sway: { a: 0, w: 0 }, wild: 0, root: null, open: r.set ? 1 : 0, cols: null, lamp: false, prev: null, near: 0, bend: 0,
      probe: [D.nose - 0.9, 0, -(D.tail - 0.9)] };
    L.pull = { beam: def.beam, tail: L.D.tail, kg: () => massOf(r), ball: 0.08, side: 0, drag: 0, name: 'van', probe: L.probe, hit: v => knock(r, v) }; Object.defineProperty(r, 'L', { value: L, enumerable: false, writable: true, configurable: true }); return L;
  }
  function keep(r) { if (r.L) { r.x = r.L.t.x; r.z = r.L.t.z; r.yaw = r.L.t.yaw; } return r; }
  function undraw(r) { const L = r.L; if (!L) return; if (L.root) { L.root.removeFromParent(); L.root.userData.drop(); L.root = null; } if (L.lamp) { Lamps.setExtra('van:' + r.id, null); L.lamp = false; } }
  function drop(r) { if (!r.L) return; keep(r); undraw(r); setCols(r, false); r.L = null; }
  function refit(r) { keep(r); undraw(r); }
  /** Puts a van down somewhere on its own wheels. */
  function park(r, x, z, yaw) { const t = live(r).t; Object.assign(t, { x, z, yaw, art: 0, v: 0, a: 0, block: null }); Object.assign(r, { x, z, yaw, hitched: false }); r.L.prev = null; r.L.sway.a = r.L.sway.w = 0; setCols(r, true); }
  const towing = () => list.find(r => r.hitched) || null;
  const dead = r => r.own === 'col' && !(Quests.isActive('greyNomads') && !r.set) || r.own === 'loan' && !Quests.isActive('firstTow');   // not yours to move just now
  const usable = r => r.own === 'mine' || r.own === 'hire' || (r.own === 'loan' && Quests.isActive('firstTow'));
  const freeBay = r => { const i = BAYS.findIndex((b, k) => k > 0 && k !== 3 && !list.some(q => q !== r && !q.hitched && dist(live(q).t, b.x, b.z) < 5)); return i < 0 ? null : BAYS[i]; };   // bay 1 is the loan camper's, bay 4 Col's
  function bayIt(r) { const b = r.own === 'loan' ? BAYS[0] : r.own === 'col' ? BAYS[3] : freeBay(r) || BAYS[4]; r.set = 0; r.site = 0; live(r).open = 0; park(r, b.x, b.z, b.yaw); }
  const newLoan = () => newRec('bandicoot', 'loan', { name: "Jess's loan camper", paint: DEFS.bandicoot.colours[0] }), newCol = () => newRec('quokka', 'col', { name: "Col and Jean's pop-top", paint: DEFS.quokka.colours[2] });
  function reset() {
    for (const r of list) drop(r); list = []; seq = 1; log = Vans.newLog(); fresh = { day: 0, h: 0 }; dinner = { day: 0, q: 0, text: '' }; seen = {}; busy = null; cook = null; shop = null; guide && (guide.visible = false);
    const a = newLoan(), b = newCol(); list.push(a, b); bayIt(a); bayIt(b);
  }
  /** Solid while it stands on its own: the body, and the canvas room of a camper that is open. */
  function setCols(r, want) {
    const L = r.L; if (!L) return; if (L.cols) { for (const k of L.cols) { const i = extraColliders.indexOf(k); if (i >= 0) extraColliders.splice(i, 1); } L.cols = null; } if (!want) return;
    const t = L.t, s = Math.sin(t.yaw), c = Math.cos(t.yaw), n = Math.max(2, Math.ceil(L.def.len / (L.def.beam * 0.8))), R = L.def.beam / 2, out = []; const at = (x, z, R2) => out.push({ x: t.x + c * x + s * z, z: t.z - s * x + c * z, r: R2, kind: 'van' });
    if (!r.hitched) for (let i = 0; i < n; i++) at(0, mix(-L.D.tail + R, L.D.nose - R, i / (n - 1)), R); if (r.set && L.def.draw === 'camper') { at(1.5, 0.75, 1.15); at(1.5, -0.75, 1.15); } if (!out.length) return; L.cols = out; extraColliders.push(...out);
  }

  // ---- Hitching --------------------------------------------------------------------------------------------------------------------
  /** Backs the vehicle up to a van and drops it on the ball. */
  function hitch(r) {
    const w = Tow.why(); if (w) { msg(w, 'warn', 5); return; } const ok = Vans.mayTow(towKg(), defOf(r), Trade.shortName(car.build.vehicle || 'brumby')); if (!ok.ok) { msg(ok.why + ' You need something bigger in front of it.', 'warn', 8); events.push({ tooHeavy: r.kind }); return; }
    const t = live(r).t, k = Tow.coupling(t), s = Math.sin(t.yaw), c = Math.cos(t.yaw), b = Tow.ballAt(), back = Math.hypot(b.x - car.pos.x, b.z - car.pos.z), x = k.x + s * back, z = k.z + c * back; setCols(r, false);
    if (roomFor(x, z, r)) { Vehicle.place(car, x, z, t.yaw); cam.init = false; } else Tow.catchOn(t);   // nowhere to stand in front of it: it is walked round to you instead
    r.hitched = true; { const q = Tow.ballAt(); t.hx = q.x; t.hz = q.z; } r.L.prev = null; r.L.sway.a = r.L.sway.w = 0; r.site = 0; state.hour += 4 / 60; Sound.clang(); events.push({ hitchedVan: r.own, id: r.id }); Quests.note({ ev: 'hitchedVan', what: r.own });
    const m = massOf(r), vc = Vans.swaySpeed(defOf(r), r, car.d.mass, tune, OPTS); msg('Hitched up: ' + kgs(m) + ' behind you. Chains on, lights working. ' + (seen.back ? 'She pulls steady to about ' + Math.round(vc / 5) * 5 + ' km/h.' : 'Take corners wide and brake early. Backing up: steer the way you want the van to go.'), '', 9); seen.back = 1; setCols(r, true); save();
  }
  const _nr = [];
  /** Whether the vehicle fits at a point, with nothing solid there but the van it is backing up to. */
  function roomFor(x, z, r) { World.collidersNear(x, z, _nr); for (const k of _nr.concat(extraColliders)) if (k.kind !== 'stone' && !(r.L.cols || []).includes(k)) { if (k.box) { const c = Math.cos(k.yaw), s = Math.sin(k.yaw), a = Math.abs((x - k.x) * c - (z - k.z) * s) - k.box[0], b = Math.abs((x - k.x) * s + (z - k.z) * c) - k.box[2]; if (Math.hypot(Math.max(0, a), Math.max(0, b)) < 1.6) return false; } else if (Math.hypot(x - k.x, z - k.z) < k.r + 1.5) return false; } return World.waterAt(x, z) < World.height(x, z) + 0.3; }
  function unhitch(r, quiet) {
    r.hitched = false; car.towF = null; live(r).sway.a = r.L.sway.w = 0; r.L.prev = null; keep(r); setCols(r, true); Sound.thunk(); events.push({ unhitchedVan: r.own, id: r.id }); Quests.note({ ev: 'unhitchedVan', what: r.own }); if (!quiet) msg('Jockey wheel down, van off. ' + (r.set ? 'It will be here when you get back.' : 'Pull up in front of it when you want it again.'), '', 5); save();
  }
  function knock(r, v) { const k = (r.own === 'loan' || r.own === 'col' ? 0.3 : 1) * cl(v * 1.6, 0.4, 12); r.cond = Math.max(5, r.cond - k); Sound.clang(); events.push({ vanHit: k }); }

  // ---- On the road --------------------------------------------------------------------------------------------------------------------
  let slowSteer = 0;
  /** Every fixed step of play. */
  function step(dt) {
    if (busy) stepBusy(dt); const r = towing(); if (r) stepTow(r, dt);
    if ((tickT -= dt) <= 0) { tickT = 0.5; tick(); }
  }
  let tickT = 0;
  function stepTow(r, dt) {
    const L = live(r), t = L.t; if (L.vid !== car.build.vehicle) { L.vid = car.build.vehicle; const ok = Vans.mayTow(towKg(), L.def, Trade.shortName(car.build.vehicle || 'brumby')); if (!ok.ok) { unhitch(r, true); msg(ok.why + ' It stays here.', 'warn', 8); return; } }
    if (r.set) { const b = Tow.ballAt(); if (Math.hypot(b.x - t.hx, b.z - t.hz) > 3) { unhitch(r, true); return; } }   // the vehicle was taken away and camp stayed
    const p = L.prev || (L.prev = {}); p.yaw = t.yaw; p.a = L.sway.a; { const b = Tow.ball; p.x = L.bx === undefined ? b.x : L.bx; p.y = L.bx === undefined ? b.y : L.by; p.z = L.bx === undefined ? b.z : L.bz; }
    const v = car.fwdSpeed, kmh = Math.abs(v) * 3.6, vc = Vans.swaySpeed(L.def, r, car.d.mass, tune, OPTS), gentle = easyOn() || r.own === 'loan'; slowSteer += (car.steer - slowSteer) * Math.min(1, dt / 0.35);
    if (gentle || r.set || v < 0) { L.sway.a *= 0.95; L.sway.w *= 0.95; L.wild = 0; }
    else {
      const T = state.t, n = Math.sin(T * 1.7) + 0.7 * Math.sin(T * 2.9 + 1) + 0.6 * Math.sin(T * 3.31 + 2.2), across = wx ? Math.abs(Math.sin(t.yaw) * Math.sin(wx.dir) - Math.cos(t.yaw) * Math.cos(wx.dir)) : 0, gust = wx ? Weather.windAt(wx, T) * across : 0, rough = t.surf === 'bitumen' ? 1 : 1.8;
      Vans.swayStep(L.sway, kmh, vc, (tune.swayGust * gust + tune.swayRoad * rough) * n + tune.swaySteer * (car.steer - slowSteer) * 4, car.brake || 0, tune, dt);
      const z = Vans.swaySize(L.sway); if (z > 0.3 && kmh > 40) { if (!seen.sway || state.t - seen.sway > 9) { seen.sway = state.t; msg("The van's swaying: come off the pedals, don't brake, and hold the wheel straight.", 'warn', 5); events.push({ sway: Math.round(z * 100) / 100, kmh: Math.round(kmh) }); } }
      L.wild = z > 0.9 && kmh > 45 ? L.wild + dt : Math.max(0, L.wild - dt); if (L.wild > 1.1) { L.wild = -4; r.cond = Math.max(5, r.cond - 11); Sound.clang(); msg('She let go: the van slewed right across the road. Something is bent. Pack the weight over the wheels and keep under ' + Math.round(vc * 0.85 / 5) * 5 + '.', 'warn', 9); events.push({ slewed: 1 }); }
    }
    const kg = massOf(r); L.pull.ball = Vans.ball(L.def, r, tune) / kg; L.pull.side = Vans.swayPull(L.sway, kg, L.D.tow, tune); L.pull.drag = Vans.drag(L.def, v) + (L.wild < 0 ? 5000 * Math.sign(v) * Math.min(1, Math.abs(v) / 8) : 0);
    Tow.step(dt, t, L.pull); { const b = Tow.ball; L.bx = b.x; L.by = b.y; L.bz = b.z; if (Math.hypot(p.x - b.x, p.z - b.z) > 4) L.prev = null; }
    r.km += Math.abs(v) * dt / 1000; log.km += Math.abs(v) * dt / 1000;
    if (!gentle && t.surf) { const k = Vans.shake(L.def, t.surf, kmh, tune) * dt; if (k > 0) { r.cond = Math.max(5, r.cond - k); if (!seen.rattle || state.t - seen.rattle > 25) { seen.rattle = state.t; msg('Everything in the van is rattling loose. ' + Math.round(Vans.safeKmh(L.def, t.surf) / 5) * 5 + ' km/h is plenty for it on this.', 'warn', 6); events.push({ rattle: Math.round(kmh) }); } } }
    // backing onto a site: which one, and whether it is on it
    const g = target(r); L.site = g; L.near = g && car.speed < 4 ? L.near + dt : g ? L.near : 0;
    if (r.own === 'loan' && r.nights && !r.set && inPark(car.pos.x, car.pos.z, -2) && car.speed < 1.5) { r.home = 1; unhitch(r, true); bayIt(r); msg("Jess's offsider takes the camper off your hands and puts it back in its bay. Go and tell Jess.", '', 7); events.push({ loanHome: 1 }); }
  }
  const taken = (s, r) => s.taken || (s === COL_SITE && (!r || r.own !== 'col')) || list.some(q => q !== r && !q.hitched && dist(live(q).t, s.x, s.z) < 6);
  /** The free site a hitched van is close to, or null. */
  function target(r) { const t = live(r).t; if (r.set || !inPark(t.x, t.z, 6)) return null; let best = null, bd = 19; for (const s of SITES) { if (r.own === 'col' ? s !== COL_SITE : taken(s, r)) continue; const d = dist(t, s.x, s.z); if (d < bd) { bd = d; best = s; } } return best; }
  const fits = (r, s) => { const t = live(r).t; return Vans.siteFit(t.x, t.z, t.yaw, s, tune); };
  const NONE = { up: 0, down: 0 };
  function pedals(up, down) { const r = towing(); if (busy) return NONE; if (r && r.set) { if ((up > 0.2 || down > 0.2) && (!seen.set || state.t - seen.set > 6)) { seen.set = state.t; msg('Camp is still set up behind you. Get out (Enter), go to the van and pack up first.', '', 6); } return NONE; } return Tow.pedals(up, down); }
  const steer = want => { const r = towing(); return r ? Tow.steer(live(r).t, want) : want; };
  const hold = () => { const r = towing(); return !!busy || !!(r && r.set); };
  const NO_TAIL = { back: 0, up: 0 }, tailOut = { back: 0, up: 0 };
  function tail() { const r = towing(); if (!r) return NO_TAIL; const L = live(r); tailOut.back = L.D.tow + L.D.tail * 0.8; tailOut.up = tune.vanCamUp * L.def.h / 2.4; return tailOut; }
  /** Fuel and pace on a long run with it behind: x the usual. */
  const fuelK = () => { const r = towing(); return r ? Vans.fuelFactor(defOf(r), massOf(r)) : 1; }, paceK = () => (towing() ? 0.92 : 1);
  /** After a long drive: the van has come along, topped up at roadhouses, slept in on the way. */
  function arrived(t) { const r = towing(); if (!r) return ''; const g = Vans.gear(defOf(r), r.opts); r.water = g.water; r.batt = g.ah; r.warm = 0; r.h = absHour(); r.km += t.km; log.km += t.km; r.nights += t.nights; log.nights += t.nights; fresh = { day: state.day, h: Vans.rest(0.6, false, tune) }; live(r).prev = null; Tow.lineUp(r.L.t); return t.nights ? t.nights + (t.nights > 1 ? ' nights' : ' night') + ' in the ' + short(r) + ' on the way.' : ''; }

  // ---- Water, battery, the fridge, the bills: the clock going by ----------------------------------------------------------------------
  const mains = r => !!r.site || (!r.hitched && inPark(live(r).t.x, live(r).t.z));
  function tick() {
    const now = absHour();
    for (const r of list) {
      if (r.h < 0 || now < r.h) { r.h = now; continue; } const dh = now - r.h; if (dh < 0.02) continue; const was = r.batt, warm = Vans.cold(r);
      Vans.hours(defOf(r), r, dh, { hour: ((r.h % 24) + 24) % 24, sun: sunAt, dark: nightness, mains: mains(r), driving: r.hitched && car.speed > 3 }, tune); r.h = now; if (!usable(r)) continue; const g = Vans.gear(defOf(r), r.opts);
      if (was > g.ah * 0.2 && r.batt <= g.ah * 0.2) msg('The ' + short(r) + "'s battery is down to a fifth. Drive it, find some sun, or a powered site.", 'warn', 7); if (warm && !Vans.cold(r)) { msg('The van fridge has gone warm. Fish will not keep in it until the battery is up.', 'warn', 7); events.push({ warmFridge: r.id }); }
    }
    const h = ownBy('hire'); if (h && state.day > h.paid) { const n = state.day - h.paid, c = Math.round(defOf(h).hire * n); h.paid = state.day; const cash = Math.min(c, Math.max(0, state.cash)); state.cash = Math.round(state.cash - cash); if (c > cash) Trade.G.arrears += Math.round(c - cash); msg('Van hire: ' + money(c) + (n > 1 ? ' for ' + n + ' days' : ' for today') + (c > cash ? ', some of it on your account' : '') + '. Take it back to Jess any time.', '', 6); events.push({ hirePaid: c }); }
    // a blow with the awning out
    for (const r of list) if (r.set && r.awn && usable(r) && wx && !r.opts.annexe && !busy && Weather.windAt(wx, state.t) > tune.vanWindMax * 1.3 && dist(live(r).t, person.x, person.z) < 200) { r.awn = 0; r.cond = Math.max(5, r.cond - 3); shade(r); msg('A gust has bent an awning arm. You wind it in before it goes over the roof.', 'warn', 7); events.push({ awning: 'blown' }); }
    const px = state.onFoot ? person.x : car.pos.x, pz = state.onFoot ? person.z : car.pos.z; if (!seen.park && inPark(px, pz, 12) && !easyOn()) { seen.park = 1; if (!Quests.isActive('firstTow') && !Quests.isDone('firstTow')) msg('Pindan Caravan Park: hire a van, buy one, or borrow a camper for a night. Talk to Jess outside the office.', '', 8); }
  }
  const shade = r => { if (r.L && r.L.root) { r.L.root.userData.awnIn = !r.awn; r.L.root.userData.open(r.L.open); } };

  // ---- Where a van can stop for the night -----------------------------------------------------------------------------------------------
  const _n = new THREE.Vector3();
  /** The bush camp a point is in, or null. */
  const campAt = (x, z) => CAMPS.find(c => Math.hypot(c.x - x, c.z - z) < c.r + 2) || null;
  /** What to call where you are, for the log. */
  function whereName(x, z) {
    if (inPark(x, z)) return 'Pindan Caravan Park'; const c = campAt(x, z); if (c) return c.name; if (geoNow.far) return geoNow.where ? 'Near ' + geoNow.where.replace(/^.* (of|near) /i, '') : 'The bush';
    let best = 'the Pindan Coast', bd = 700; for (const q of World.DISCOVERIES.concat(Object.values(P))) if (q.name && num(q.x)) { const d = dist(q, x, z); if (d < bd) { bd = d; best = q.name; } } return 'Near ' + best.replace(/^The /, 'the ');
  }
  /** Whether a van can be set up where it stands: { ok, why, site, camp }. */
  function spotFor(r) {
    const L = live(r), t = L.t, x = t.x, z = t.z, no = why => ({ ok: false, why });
    if (inPark(x, z)) { const s = r.hitched ? target(r) : SITES.find(q => !taken(q, r) && dist(q, x, z) < 6); if (s && fits(r, s).ok) return { ok: true, site: s.n, name: 'site ' + s.n }; return no('back it onto a free site first'); }
    const c = campAt(x, z), S = World.sample(x, z); if (S.surf === 'water' || S.surf === 'wetsand' || S.water > S.h - 0.3) return no('too close to the water');
    if (dist(P.roadhouse, x, z) < P.roadhouse.r + 30) return no('not in the roadhouse yard');
    if (!c) { if (S.surf === 'bitumen') return no('not on the road'); if (inStreets(x, z)) return no('not in the middle of town: find a spot past the last houses'); const rs = World.nearRoads(x, z); for (let i = 0; i < World.ROADS.length; i++) if (rs[i].d - World.ROADS[i].width / 2 < tune.campRoadGap) return no('on the track: get ' + tune.campRoadGap + ' m off it'); }
    const s = Math.sin(t.yaw), k = Math.cos(t.yaw), H = (a, b) => World.height(x + k * a + s * b, z - s * a + k * b), fore = Math.abs(H(0, 2.4) - H(0, -2.4)) / 4.8, side = Math.abs(H(1.6, 0) - H(-1.6, 0)) / 3.2; if (Math.max(fore, side) > tune.vanFlat) return no('too steep to level it');
    if (L.def.draw === 'camper' && blocked(r, 1.9, 0, 1.5)) return no('no room for it to fold out on the left side'); return { ok: true, site: 0, camp: c, name: c ? c.name : 'here' };
  }
  /** Something solid within R of a point in the van's own frame (left, forward). */
  function blocked(r, a, b, R) { const t = live(r).t, s = Math.sin(t.yaw), c = Math.cos(t.yaw), x = t.x + c * a + s * b, z = t.z - s * a + c * b; World.collidersNear(x, z, _nr); return _nr.concat(extraColliders).some(k => !(r.L.cols || []).includes(k) && k.kind !== 'stone' && !k.box && Math.hypot(k.x - x, k.z - z) < R + k.r); }
  const at = (r, p) => { const t = live(r).t, s = Math.sin(t.yaw), c = Math.cos(t.yaw); return { x: t.x + c * p[0] + s * p[2], z: t.z - s * p[0] + c * p[2] }; };
  const sideX = r => (r.set && defOf(r).draw === 'camper' ? 3.1 : defOf(r).beam / 2);
  /** Metres from a point to a van's side. */
  function wallDist(r, x, z) { const L = live(r), t = L.t, s = Math.sin(t.yaw), c = Math.cos(t.yaw), dx = x - t.x, dz = z - t.z, a = dx * c - dz * s, b = dx * s + dz * c; return Math.hypot(Math.max(0, a - sideX(r), -a - L.def.beam / 2), Math.max(0, b - L.D.nose, -b - L.D.tail)); }

  // ---- Setting up and packing up ----------------------------------------------------------------------------------------------------------
  /** Starts the time-lapse of a van opening or folding away. */
  function setUp(r) {
    const q = spotFor(r); if (!q.ok) { msg('Not here: ' + q.why + '.', 'warn', 5); return; } const d = defOf(r), help = q.site ? tune.vanSetHelp : 1; r.set = 1; r.site = q.site || 0; const wind = wx ? Weather.windAt(wx, state.t) : 0; r.awn = (wind < tune.vanWindMax || r.opts.annexe) && !blocked(r, sideX(r) + 1.6, 0.6, 1) ? 1 : 0;
    begin(r, 1, d.setup * help / 60); if (!r.awn) busy.note = wind >= tune.vanWindMax && !r.opts.annexe ? ' Too windy for the awning, so it stays in.' : ' No room for the awning here.'; busy.name = q.name; busy.help = help < 1; Sound.thunk();
  }
  function pack(r) { if (camp.only) packCamp(true); setCols(r, false); begin(r, -1, defOf(r).pack * (r.site ? tune.vanSetHelp : 1) / 60); Sound.thunk(); }
  function begin(r, dir, hours) { busy = { r, dir, t: 0, h0: state.hour, h1: state.hour + hours, note: '' }; car.vel.set(0, 0, 0); car.throttle = 0; cam.init = false; orbit.yaw = 0; keep(r); if (r.L.root) ground(r); }
  function stepBusy(dt) {
    const b = busy, r = b.r, L = live(r); b.t += dt; if (b.t > 0.6 && (pressed('Enter') || pressed('Space'))) b.t = tune.vanSetSec; const k = cl(b.t / tune.vanSetSec, 0, 1); state.hour = mix(b.h0, b.h1, k); L.open = b.dir > 0 ? k : 1 - k; if (Math.floor(b.t * 2.2) !== Math.floor((b.t - dt) * 2.2) && k < 1) Sound.click(); if (k < 1) return;
    busy = null; cam.init = false; if (b.dir < 0) { r.set = 0; r.site = 0; r.awn = 1; setCols(r, true); events.push({ vanPacked: r.id }); msg('Packed up in ' + Math.round((b.h1 - b.h0) * 60) + ' minutes. ' + (r.hitched ? 'Walk round it once, then get back in and go.' : 'Pull up in front of it to hitch on.'), '', 6); save(); return; }
    setCols(r, true); step_out(r); events.push({ vanSet: r.own, site: r.site, name: b.name }); Quests.note({ ev: 'vanSet', what: r.own }); msg('Camp is up in ' + Math.round((b.h1 - b.h0) * 60) + ' minutes' + (b.help ? ", with a hand from Jess's offsider" : '') + '.' + b.note + ' Go up to the van to cook tea, or turn in once it is late enough.', '', 8); save();
  }
  /** Stands you under the awning. */
  function step_out(r) { const L = live(r), U = L.root && L.root.userData, p = at(r, [sideX(r) + (U && U.awn ? U.awn.out + 0.9 : 3), 0, U && U.awn ? U.awn.z + 0.7 : 0.6]); state.onFoot = 1; person.x = p.x; person.z = p.z; person.spd = 0; person.yaw = L.t.yaw - HPI; person.camYaw = L.t.yaw - HPI + 0.35; person.root.visible = true; cam.init = false; orbit.yaw = orbit.pitch = 0; car.throttle = 0; }
  /** Fits the legs, the awning poles and the step to the ground under them. */
  function ground(r) { const L = r.L, t = L.t, s = Math.sin(t.yaw), c = Math.cos(t.yaw), y = levelY(r); L.root.userData.ground((a, b) => World.height(t.x + c * a + s * b, t.z - s * a + c * b) - y); }
  function levelY(r) { const t = r.L.t, w = r.L.def.beam * 0.42, s = Math.sin(t.yaw), c = Math.cos(t.yaw); return Math.max(World.height(t.x + c * w, t.z - s * w), World.height(t.x - c * w, t.z + s * w)); }

  // ---- The fire, the night ------------------------------------------------------------------------------------------------------------------
  const fireAt = r => { const U = live(r).root ? r.L.root.userData : null, q = U && U.spots.fire || [sideX(r) + 4.6, 1.5]; return at(r, [q[0], 0, q[1]]); };
  function fire(r) {
    if (camp.up && camp.only) { packCamp(false); return; } if (camp.up) packCamp(true); const wind = wx ? Weather.windAt(wx, state.t) : 0; if (wind > tune.vanWindMax * 1.3) { msg('Too windy for a fire tonight. It would be in the next paddock.', 'warn', 5); return; }
    const p = fireAt(r); camp.only = true; pitchCamp(p.x, p.z, live(r).t.yaw, 'van'); camp.lit = true; Sound.click(); events.push({ vanFire: 1 });
  }
  const night = r => { const c = campAt(live(r).t.x, r.L.t.z); return { fee: r.site ? Math.round(tune.siteFee) : 0, camp: c }; };
  function turnIn(r) {
    if (state.hour < tune.campFromHour) { msg('Too early to turn in. Put the kettle on.', '', 4); return; } const q = night(r); if (q.fee > state.cash) { msg('The site is ' + money(q.fee) + ' a night and you are short. The bush camps are free.', 'warn', 6); return; }
    state.cash = Math.round(state.cash - q.fee); camp.van = r; camp.h0 = state.hour; camp.h1 = Math.max(state.hour + 1, sunDay().dark + 2.5); campT = 0; state.onFoot = 0; person.root.visible = false; scene = 'camp'; events.push({ turnIn: r.id, fee: q.fee });
  }
  const DAWN = { paperbark: 'Mist on the creek and every corella in the district awake in the gums.', ironstone: 'The first road train of the day hums past and the sun comes up over nothing at all.', park: 'Bacon on somebody\'s barbecue and a kid already on the jumping pillow.', bush: 'First light, cold air, and the kettle on before the flies find you.' };
  /** Morning in the van: what the night used up, what it did for you, and a line in the log. */
  function morning() {
    const r = camp.van, L = live(r), t = L.t, q = night(r); camp.van = null; const lit = camp.up && camp.only && camp.lit, company = !!r.site || lit, tea = dinner.day === state.day ? dinner : null, wet = mains(r) || Vans.use(r, tune.vanNightL); if (lit) packCamp(true);
    state.day++; state.hour = tune.campWakeHour; flags.tired = 0; flags.duskTip = 0; state.failure = ''; tick(); r.nights++; const name = whereName(t.x, t.z), fresh_ = Vans.logNight(log, name, t.x, t.z, tune.campApart); let h = Vans.rest(tea ? tea.q : 0, company, tune) * defOf(r).warmth; if (!wet) h *= 0.6; if (r.cond < 40) h *= 0.7; fresh = { day: state.day, h: Math.round(h * 100) / 100 };
    step_out(r); scene = 'play'; events.push({ vanNight: r.id, day: state.day, name, rest: fresh.h, fee: q.fee }); Quests.note({ ev: 'vanNight', what: r.own, where: q.camp ? q.camp.id : r.site ? 'park' : 'bush' });
    msg('Day ' + state.day + '. ' + (DAWN[q.camp ? q.camp.id : r.site ? 'park' : 'bush']) + ' ' + (wet ? 'You slept like a log' + (tea && tea.q > 0.3 ? '' : ', if a bit hungry') : 'No water for a shower, and it shows') + ': ' + (fresh.h >= 1.6 ? 'an hour and a half' : fresh.h >= 1 ? 'an hour' : 'half an hour') + ' more at the wheel today.' + (fresh_ && log.places.length > 1 ? ' Camp ' + log.places.length + ' in the log.' : ''), '', 11); save();
  }
  /** Extra hours before your eyes get heavy today. */
  const rested = () => (fresh.day === state.day ? fresh.h : 0);
  /** Past the end of the day: a bunk close by beats the seat. Returns false when there is none. */
  function nod() {
    const r = list.find(q => usable(q) && (q.hitched || q.set) && dist(live(q).t, state.onFoot ? person.x : car.pos.x, state.onFoot ? person.z : car.pos.z) < 60); if (!r) return false; if (busy) { live(r).open = r.set = busy.dir > 0 ? 1 : 0; busy = null; }
    state.day++; state.hour = tune.lateWakeHour; flags.tired = 0; flags.duskTip = 0; tick(); r.nights++; log.nights++; fresh = { day: state.day, h: 0 }; Vehicle.place(car, car.pos.x, car.pos.z, Vehicle.yawOf(car)); { const b = Tow.ballAt(), t = r.L.t; if (r.hitched) { t.hx = b.x; t.hz = b.z; } } car.throttle = 0; cam.init = false; save(); events.push({ vanNod: state.day }); msg('Too tired to go on, you pulled up and fell into the van\'s bed with your boots on. A late start: day ' + state.day + ', ' + fmtHour(state.hour) + '.', 'warn', 9); return true;
  }

  // ---- Tea ----------------------------------------------------------------------------------------------------------------------------------------
  let cook = null;   // { id, c (vans.js), at: 'van' | 'kitchen', r, img }
  const KITCHEN = { x: V.x + V.kitchen.u - 1.1, z: V.z + V.kitchen.v + 1.0 };
  const fishLeft = () => kit.esky.reduce((a, f) => a + f.kg, 0), guests = () => Quests.isActive('greyNomads');
  const priceOf = (id, where, r) => (where === 'kitchen' && guests() && id === 'steak') || (r && r.own === 'loan') ? 0 : TUCKER[id].price;
  function startCook(id, where, r) {
    const d = TUCKER[id], c = priceOf(id, where, r); if (where === 'van' && !mains(r) && !Vans.use(r, tune.vanCookL)) { Trade.ui.say('Not enough water to cook and wash up. ' + tune.vanCookL + ' L does it.'); return; } state.cash = Math.round(state.cash - c); let what = d.what;
    if (id === 'fish') { let left = tune.dinnerKg; const ate = []; for (const f of kit.esky.slice().sort((a, b) => FISH[b.sp].price - FISH[a.sp].price)) { if (left < 0.01) break; const k = Math.min(f.kg, left); left -= k; f.kg = Math.round((f.kg - k) * 100) / 100; f.cut = 1; ate.push(FISH[f.sp].name.toLowerCase()); } kit.esky = kit.esky.filter(f => f.kg >= 0.05); what = 'the ' + ate[0]; }
    cook = { id, c: Vans.cookStart(d.rate), where, r, what }; events.push({ cook: id }); Sound.click(); panel(where === 'van' ? r : null, 'pan', 'On it goes. Turn ' + what + ' when the marker is in the gold.');
  }
  function turn() {
    const k = cook, h = k.c.heat, word = h < Vans.COOK.from ? 'A bit early.' : h > Vans.COOK.to ? (h > Vans.COOK.over ? 'That side is black.' : 'A shade over.') : 'Perfect.'; Sound.thunk(); if (!Vans.cookTurn(k.c)) { Trade.ui.say(word + ' Same again on the other side.'); Trade.render(); return; }
    const res = Vans.cookResult(k.c), d = TUCKER[k.id], q = Math.round(res.score * d.worth * 100) / 100, text = (k.id === 'fish' ? k.what.replace('the ', 'fresh ') : d.name.toLowerCase()) + ', ' + res.word; if (dinner.day !== state.day || q >= dinner.q) dinner = { day: state.day, q, text }; state.hour += 0.4; cook = null; Sound.click();
    events.push({ cooked: k.id, score: res.score, word: res.word, where: k.where }); Quests.note({ ev: 'cooked', what: k.where, item: k.id }); const say = d.name + ', ' + res.word + '. ' + (res.score > 0.99 ? 'You could charge for that.' : res.word === 'burnt' ? 'The dog next door is delighted.' : res.word.startsWith('raw') ? 'Back on for a minute, then.' : 'Not a scrap left.');
    save(); if (k.where === 'van') panel(k.r, 'main', say); else { Trade.close(); msg(say + (guests() ? ' Col has seconds. Come and sit at the fire.' : ''), '', 8); }
  }
  /** The pan and the gauge under it. */
  function drawPan() {
    const cv = document.getElementById('vancook'); if (!cv || !cook) return; const g = cv.getContext('2d'), W = cv.width, H = cv.height, k = cook.c, h = k.heat, X = v => 24 + v / 1.2 * (W - 48), K = Vans.COOK, by = H - 62; g.clearRect(0, 0, W, H);
    const cx = W / 2, cy = 124; g.fillStyle = '#17191b'; g.beginPath(); g.ellipse(cx, cy + 10, 188, 84, 0, 0, 7); g.fill(); g.fillStyle = '#2c3034'; g.beginPath(); g.ellipse(cx, cy, 188, 84, 0, 0, 7); g.fill(); g.fillStyle = '#1e2124'; g.beginPath(); g.ellipse(cx, cy + 3, 168, 72, 0, 0, 7); g.fill(); g.fillStyle = '#2c3034'; g.beginPath(); g.roundRect(cx + 176, cy - 10, 150, 20, 9); g.fill();
    const lerpC = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)), col = (raw, done, u) => { const q = u < 0.75 ? lerpC(raw, done, u / 0.75) : lerpC(done, [28, 22, 18], cl((u - 0.75) / 0.4, 0, 1)); return 'rgb(' + q + ')'; }, top = k.side === 0 ? 0 : k.done[0], shake = Math.sin(k.t * 31) * 0.7;
    const edge = col([190, 96, 84], [120, 66, 34], h), face = col(cook.id === 'fish' ? [214, 206, 196] : [196, 84, 78], cook.id === 'fish' ? [196, 142, 66] : [116, 62, 32], top); g.save(); g.translate(cx + shake, cy);
    if (cook.id === 'snags') for (let i = -2; i <= 2; i++) { g.fillStyle = edge; g.beginPath(); g.roundRect(-92, i * 23 - 7, 184, 20, 10); g.fill(); g.fillStyle = face; g.beginPath(); g.roundRect(-92, i * 23 - 10, 184, 18, 9); g.fill(); g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.roundRect(-80, i * 23 - 8, 150, 4, 2); g.fill(); }
    else if (cook.id === 'steak') { for (const s of [-1, 1]) { g.save(); g.translate(s * 70, s * 6); g.fillStyle = edge; g.beginPath(); g.ellipse(0, 6, 62, 40, 0.2 * s, 0, 7); g.fill(); g.fillStyle = face; g.beginPath(); g.ellipse(0, 0, 62, 40, 0.2 * s, 0, 7); g.fill(); g.strokeStyle = 'rgba(240,226,200,0.8)'; g.lineWidth = 6; g.beginPath(); g.ellipse(0, 0, 59, 37, 0.2 * s, 2.4, 4.6); g.stroke(); if (top > 0.5) { g.strokeStyle = 'rgba(40,22,14,0.55)'; g.lineWidth = 5; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 20 - 12, -24); g.lineTo(i * 20 + 12, 24); g.stroke(); } } g.restore(); } }
    else { g.fillStyle = edge; g.beginPath(); g.ellipse(0, 7, 110, 36, 0, 0, 7); g.fill(); g.fillStyle = face; g.beginPath(); g.ellipse(0, 0, 110, 34, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(90,60,34,0.4)'; g.lineWidth = 2; for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(i * 20, -26); g.quadraticCurveTo(i * 20 + 14, 0, i * 20, 26); g.stroke(); } g.fillStyle = '#f0d95a'; g.beginPath(); g.arc(104, -30, 17, 0, 7); g.fill(); }
    g.restore(); for (let i = 0; i < 5; i++) { const q = (k.t * 0.5 + i * 0.2) % 1; g.fillStyle = 'rgba(' + (h > K.over ? '70,66,62' : '255,255,255') + ',' + (0.16 * (1 - q)).toFixed(3) + ')'; g.beginPath(); g.arc(cx - 90 + i * 45 + Math.sin(k.t + i) * 10, cy - 30 - q * 80, 12 + q * 22, 0, 7); g.fill(); }
    g.fillStyle = '#101214'; g.beginPath(); g.roundRect(24, by, W - 48, 26, 6); g.fill(); const band = (a, b, c) => { g.fillStyle = c; g.fillRect(X(a), by, X(b) - X(a), 26); }; band(0.02, K.raw, 'rgba(201,96,84,0.45)'); band(K.raw, K.from, 'rgba(201,150,84,0.5)'); band(K.from, K.to, '#e6b04a'); band(K.to, K.over, 'rgba(140,84,44,0.75)'); band(K.over, 1.19, 'rgba(60,46,40,0.9)');
    g.font = '700 17px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#cfc6b6'; g.fillText('raw', X(0.26), by + 48); g.fillText('just right', X((K.from + K.to) / 2), by + 48); g.fillText('burnt', X(1.07), by + 48); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(X(h), by + 2); g.lineTo(X(h) - 11, by - 14); g.lineTo(X(h) + 11, by - 14); g.fill(); g.fillRect(X(h) - 2, by, 4, 26);
  }

  // ---- The van's own panel -----------------------------------------------------------------------------------------------------------------------------
  let page = 'main', view = null, viewT = 0;
  const tapNear = (x, z) => inPark(x, z, 4) || dist(P.roadhouse, x, z) < P.roadhouse.r + 12 || !!(geoNow.far && stopAt(x, z));
  function where(r) { const t = live(r).t; return r.hitched ? 'behind your ' + Trade.shortName(car.build.vehicle || 'brumby') + (r.set ? ', set up' : '') : r.site ? 'site ' + r.site + ' at the caravan park' : inPark(t.x, t.z) ? 'in the yard' : whereName(t.x, t.z); }
  function panel(r, pg, say) { page = pg; view = r; viewT = pg === 'pan' ? viewT : 0; Trade.open({ kind: 'van', eyebrow: r ? defOf(r).kind : 'Pindan Caravan Park', title: r ? r.name : 'Camp kitchen', say: say || (r.set ? 'Home is where you park it.' : 'Closed up for the road.'), body: r ? (pg === 'main' ? main : pg === 'log' ? logPage : pan) : pan, cam: panelCam }); }
  const openKitchen = () => panel(null, 'menu', guests() ? 'Col has left the steak on the bench, with a note: rare is not a colour.' : 'Two hot plates, a tap and somebody\'s tongs.');
  function rows(r) {
    const d = defOf(r), g = Vans.gear(d, r.opts), m = massOf(r), on = mains(r), sun = sunAt(state.hour % 24); return [['Water', Math.round(r.water) + ' of ' + g.water + ' L'], ['Battery', Math.round(r.batt / g.ah * 100) + '%' + (on ? ', plugged in' : g.solar && sun > 0.05 ? ', ' + Math.round(g.solar * sun) + ' W of sun' : '')], ['Fridge', (Vans.cold(r) ? 'cold' : 'warm') + ', room for ' + d.fridge + ' kg of fish'], ['Condition', Math.round(r.cond) + '%'],
      ['Weight', kgs(m) + ', may weigh ' + kgs(d.atm)], ['On the ball', kgs(Vans.ball(d, r, tune)) + ' (' + Math.round(Vans.ball(d, r, tune) / m * 100) + '%)'], ['Steady to', Math.round(Vans.swaySpeed(d, r, car.d.mass, tune, OPTS) / 5) * 5 + ' km/h behind your ' + Trade.shortName(car.build.vehicle || 'brumby')], ['Nights', r.nights || 'none yet']];
  }
  function main() {
    const r = view, d = defOf(r), { btn, spec } = Trade.ui, q = night(r), t = live(r).t, late = state.hour >= tune.campFromHour, tea = dinner.day === state.day ? dinner : null; const sp = spec(r.name, rows(r), 'Fictional van; weights and figures are simulated.'); let h = '';
    const go = fn => () => { Trade.close(); fn(); }, redo = fn => () => { fn(); Trade.render(); };
    if (r.set) {
      h += btn({ nm: 'Cook tea', fx: tea ? 'Done: ' + tea.text + '.' : 'A good feed and a good sleep keep you fresher tomorrow.', act: () => panel(r, 'menu', 'What are we having?') });
      h += btn({ nm: 'Turn in for the night', px: q.fee ? money(q.fee) + ' site' : 'free', fx: late ? 'Up at ' + fmtHour(tune.campWakeHour) + '.' : 'From ' + fmtHour(tune.campFromHour) + '.', can: late, act: go(() => turnIn(r)) });
      if (!r.site) h += btn({ nm: camp.up && camp.only ? 'Put the fire out' : 'Light a fire', act: redo(() => fire(r)) }); h += btn({ nm: r.lights ? 'Lights off' : 'Lights on', act: redo(() => { r.lights = !r.lights; Sound.click(); }) });
    } else { const s = spotFor(r); h += btn({ nm: 'Set up camp here', px: d.setup + ' min', fx: s.ok ? '' : 'Not here: ' + s.why + '.', can: s.ok, act: go(() => setUp(r)) }); }
    const g = Vans.gear(d, r.opts); if (r.water < g.water - 1 && tapNear(t.x, t.z)) h += btn({ nm: 'Fill the water tank', px: 'free', fx: Math.round(g.water - r.water) + ' L from the tap.', act: redo(() => { r.water = g.water; state.hour += 5 / 60; Sound.splash(); Trade.ui.say('Full tank. Every litre is a kilo, mind.'); }) });
    if (!r.set) { const ks = Object.keys(Vans.PACK), nx = ks[(ks.indexOf(r.pack) + 1) % ks.length], b = Vans.ball(d, r, tune), m = massOf(r), pc = Math.round(b / m * 100); h += btn({ nm: 'Heavy gear: ' + Vans.PACK[r.pack].name, px: 'move it', fx: pc + '% of the weight is on the tow ball. ' + (pc < 7 ? 'Too light: it will want to sway.' : pc > 13 ? 'Steady, but heavy on the back of your ' + ride() + '.' : 'About right.'), act: redo(() => { r.pack = nx; state.hour += 5 / 60; Sound.thunk(); }) }); }
    if (r.set) h += btn({ nm: 'Pack up', px: d.pack + ' min', act: go(() => pack(r)) }); if (r.hitched) h += btn({ nm: 'Unhitch it', fx: 'Leave it here and take the ' + ride() + ' for a run.', act: go(() => unhitch(r)) });
    h += btn({ nm: 'Touring log', px: log.nights + (log.nights === 1 ? ' night' : ' nights'), act: () => panel(r, 'log', 'Jean would approve.') }); return h + sp;
  }
  function logPage() {
    const { btn, spec } = Trade.ui, r = view; let h = spec('Touring log', [['Nights out', log.nights], ['Different camps', log.places.length], ['Towed', Math.round(log.km).toLocaleString('en-AU') + ' km']], '');
    h += '<h3>CAMPS</h3>' + (log.places.length ? log.places.slice().reverse().slice(0, 12).map(p => '<div class="steps">' + p.name + (p.n > 1 ? ', ' + p.n + ' nights' : '') + '</div>').join('') : '<div class="steps">Nothing in it yet. The first night away goes at the top.</div>'); return h + btn({ nm: 'Back to the van', act: () => panel(r, 'main') });
  }
  function pan() {
    const { btn } = Trade.ui, r = view, at_ = r ? 'van' : 'kitchen';
    if (cook) return '<canvas id="vancook" width="520" height="300" style="max-width:100%;max-height:38vh;display:block;margin:2px auto 8px"></canvas>' + btn({ nm: cook.c.side ? 'Serve it' : 'Turn it', px: cook.c.side ? 'second side' : 'first side', act: turn });
    let h = ''; for (const id of Object.keys(TUCKER)) { const d = TUCKER[id], p = priceOf(id, at_, r), fishy = id === 'fish', ok = fishy ? fishLeft() >= 0.3 : p <= state.cash; h += btn({ nm: d.name, px: fishy ? Math.min(fishLeft(), tune.dinnerKg).toFixed(1) + ' kg' : p ? money(p) : 'on the house', fx: fishy ? (ok ? 'Out of the esky and into the pan. Cooks fast.' : 'Nothing in the esky. Catch something first.') : id === 'snags' ? 'Hard to get wrong.' : 'The best feed there is, done right.', can: ok, act: () => startCook(id, at_, r) }); }
    return h + btn({ nm: r ? 'Back to the van' : 'Not hungry', act: () => (r ? panel(r, 'main') : Trade.close()) });
  }
  /** The pan cooks on the game's own clock, not the picture's. */
  function stepPanel(dt) { if (cook) Vans.cookStep(cook.c, dt); }
  function panelCam(dt) {
    viewT += dt; drawPan(); const r = view, W = Math.sin(viewT * 0.2) * 0.12;
    if (!r) return { x: V.x + V.kitchen.u - 1, z: V.z + V.kitchen.v + 1.4, y: V.h, a: Math.PI + 0.5 + W, r: 5.4, up: 1.9, look: 1 }; const L = live(r), y = World.height(L.t.x, L.t.z), a = L.t.yaw + HPI - 0.62 + W;
    const cooking = page === 'menu' || page === 'pan', U = L.root && L.root.userData; if (cooking && U && U.spots.stove && r.set) { const p = at(r, U.spots.stove), c = L.def.draw === 'camper'; return { x: p.x, z: p.z, y, a: c ? L.t.yaw + HPI + 1.0 + W : a, r: c ? 3.9 : 4.6, up: c ? 1.9 : 2.0, look: 0.9 }; } const p = at(r, [r.set ? 1.6 : 0, 0, 0.3]); return { x: p.x, z: p.z, y, a, r: L.def.len * 0.75 + (r.set ? 6 : 4.6), up: 2.7, look: 1.05 };
  }

  // ---- Jess's yard -------------------------------------------------------------------------------------------------------------------------------------
  let shop = null, shopT = 0; const loanFor = r => Garage.loanOn(Trade.G, 'van:' + r.id), pay = n => { state.cash = Math.round(state.cash - n); }, after = t => { Trade.ui.say(t); save(); Trade.render(); };
  const here = r => { const t = live(r).t; return inPark(t.x, t.z, 12); }, KINDS = Object.keys(DEFS);
  function openYard() {
    const m = mine(); shop = { tab: m.length ? 'mine' : 'hire', kind: KINDS[0], id: m.length ? m[0].id : 0, paint: {} }; shopT = 0; for (const r of list) keep(r);
    Trade.open({ kind: 'vanyard', eyebrow: 'Pindan Caravan Park', title: 'Marsupial Caravans', say: ownBy('hire') ? 'Jess looks over your shoulder at the van. Still in one piece?' : 'Jess jingles the keys. Have a look through any of them.', body: yard, cam: yardCam }); events.push({ vanYard: 1 }); Quests.note({ ev: 'vanYard' });
  }
  function fitsText(d) { const ok = Vans.mayTow(towKg(), d, Trade.shortName(car.build.vehicle || 'brumby')); return ok.ok ? 'Your ' + Trade.shortName(car.build.vehicle || 'brumby') + ' may tow it: ' + kgs(d.atm) + ' of ' + kgs(towKg()) + '.' : 'Too heavy for your ' + Trade.shortName(car.build.vehicle || 'brumby') + ', which may tow ' + kgs(towKg()) + '.'; }
  function getVan(kind, own, fin) {
    const d = DEFS[kind], q = Garage.financeQuote(d.price, tune), r = newRec(kind, own, { paint: shop.paint[kind] || d.colours[0], paid: state.day });
    if (own === 'mine') { pay(fin ? q.deposit : d.price); if (fin) Trade.G.loans.push({ on: 'van:' + r.id, name: d.name, left: q.total, daily: q.daily, own: q.total > 0 ? q.principal / q.total : 1 }); state.hour += tune.dealHours; } else { pay(d.hire); state.hour += 0.25; }
    list.push(r); bayIt(r); Sound.clang(); events.push(own === 'mine' ? { boughtVan: kind, cash: state.cash } : { hiredVan: kind, cash: state.cash }); Quests.note({ ev: own === 'mine' ? 'boughtVan' : 'hiredVan', what: kind }); if (own === 'mine') { shop.tab = 'mine'; shop.id = r.id; }
    after((own === 'mine' ? 'She is yours.' : 'Yours until you bring it back.') + ' It is in the storage row across from the office: pull up in front of it, stop and press Enter to hitch on.');
  }
  function giveBack(r) { const c = r.cond > 97 ? 0 : Vans.repairCost(defOf(r), r, tune); if (r.hitched) car.towF = null; if (camp.only) packCamp(true); drop(r); list.splice(list.indexOf(r), 1); const have = Math.min(c, Math.max(0, state.cash)); pay(have); if (c > have) Trade.G.arrears += Math.round(c - have); events.push({ vanBack: r.kind, cost: c }); after(c ? 'Bit of wear on it: ' + money(c) + ' to put right. Otherwise, good trip?' : 'Not a mark. You can hire from me any time.'); }
  function sellVan(r) { const v = Vans.value(defOf(r), r, OPTS, tune), l = loanFor(r), net = v - Garage.payout(l); if (net < 0 && -net > state.cash) { Trade.ui.say('You owe more on it than you have.'); return; } pay(-net); if (l) Trade.G.loans.splice(Trade.G.loans.indexOf(l), 1); if (r.hitched) car.towF = null; drop(r); list.splice(list.indexOf(r), 1); const m = mine(); shop.id = m.length ? m[0].id : 0; if (!m.length) shop.tab = 'new'; events.push({ soldVan: r.kind, price: v }); after('Sold for ' + money(v) + (l ? ', the loan paid out.' : '.')); }
  const fetchCost = r => { const t = live(r).t; return here(r) ? 0 : Math.round((tune.vanFetch + Math.max(0, dist(V, t.x, t.z) / 1000 - 4) * tune.vanFetchKm) / 5) * 5; };
  function fetch_(r) { const c = fetchCost(r); pay(c); if (r.hitched) { r.hitched = false; car.towF = null; } if (camp.only) packCamp(true); bayIt(r); state.hour += 0.25; events.push({ fetchedVan: r.id, cost: c }); after('It is in the storage row, coupling out.'); }
  function work(r, fn, cost, t) { pay(cost); fn(); refit(r); Sound.weld(); events.push({ vanWork: t, cost }); after(t); }
  function yard() {
    const { btn, spec, swatch } = Trade.ui, m = mine(), hire = ownBy('hire'), full = m.length >= tune.vanAtOnce; let h = ''; const tab = (id, nm, px) => btn({ nm, px, on: shop.tab === id, car: true, act: () => { shop.tab = id; shopT = 0; orbit.yaw = 0; Trade.render(); } });
    if (m.length) h += tab('mine', 'Your vans', m.length); h += tab('hire', 'Hire one', hire ? 'out now' : 'by the day'); h += tab('new', 'Vans for sale', '');
    if (shop.tab !== 'mine') {
      const buying = shop.tab === 'new'; if (!buying && hire) { const sp = spec(hire.name, rows(hire), 'On hire at ' + money(defOf(hire).hire) + ' a day, taken each morning.'); return h + btn({ nm: 'Give it back', px: hire.cond > 97 ? 'all good' : money(Vans.repairCost(defOf(hire), hire, tune)), fx: here(hire) ? '' : 'Bring it back to the park first.', can: here(hire), two: true, act: () => giveBack(hire) }) + sp; }
      h += '<h3>IN THE YARD</h3>'; for (const k of KINDS) { const d = DEFS[k]; h += btn({ nm: (buying ? swatch(shop.paint[k] || d.colours[0]) : '') + d.name, px: buying ? money(d.price) : money(d.hire), fx: d.kind, car: true, on: shop.kind === k, act: () => { shop.kind = k; shopT = 0; orbit.yaw = 0; Trade.render(); } }); }
      const d = DEFS[shop.kind], g = Vans.gear(d), q = Garage.financeQuote(d.price, tune), ok = d.atm <= towKg(); const sp = spec(d.name, [['Body', d.len.toFixed(1) + ' m, sleeps ' + d.beds], ['Weight', kgs(d.tare) + ' empty, up to ' + kgs(d.atm)], ['Water', g.water + ' L'], ['Power', g.ah + ' Ah' + (g.solar ? ', ' + g.solar + ' W of solar' : ', no solar')], ['Set up', d.setup + ' minutes'], ['Rough roads', d.tough > 0.7 ? 'yes' : d.tough > 0.38 ? 'good gravel' : 'mostly bitumen']], d.blurb + ' Fictional van; every figure and price is simulated.');
      h += '<div class="' + (ok ? 'steps' : 'warnline') + '">' + fitsText(d) + '</div>';
      if (!buying) return h + btn({ nm: 'Hire it', px: money(d.hire) + ' a day', fx: 'First day now, then each morning until you bring it back.', can: ok && state.cash >= d.hire, two: true, act: () => getVan(shop.kind, 'hire') }) + sp;
      { const L = d.colours, c = shop.paint[shop.kind] || L[0], nx = L[(L.indexOf(c) + 1) % L.length]; h += btn({ nm: 'Colour', px: L.map(q => '<i class="sw" style="background:' + q + (q === c ? ';box-shadow:0 0 0 2px #fff' : ';opacity:.45') + '"></i>').join(''), fx: 'Press for the next one.', act: () => { shop.paint[shop.kind] = nx; showroom(shop.kind); Trade.render(); } }); }
      if (full) h += '<div class="warnline">' + tune.vanAtOnce + ' vans is all Jess has room for. Sell one first.</div>'; h += btn({ nm: 'Buy it', px: money(d.price), can: !full && state.cash >= d.price, two: true, act: () => getVan(shop.kind, 'mine', false) });
      return h + btn({ nm: 'Finance it', px: money(q.deposit) + ' now', fx: 'Then ' + money(q.daily) + ' each morning for ' + q.days + ' days.', can: !full && !Trade.G.arrears && state.cash >= q.deposit, two: true, act: () => getVan(shop.kind, 'mine', true) }) + sp;
    }
    if (m.length > 1) for (const r of m) h += btn({ nm: swatch(r.paint) + r.name, fx: where(r), on: shop.id === r.id, car: true, act: () => { shop.id = r.id; shopT = 0; Trade.render(); } });
    const r = byId(shop.id) || m[0], d = defOf(r), l = loanFor(r), c = fetchCost(r), rep = Vans.repairCost(d, r, tune), near = here(r); const sp = spec(r.name, [['Where', where(r)]].concat(rows(r)).concat(l ? [['Owing', money(l.left)]] : []), '');
    if (!near) h += btn({ nm: 'Have it trucked back here', px: money(c), can: c <= state.cash, two: true, act: () => fetch_(r) }); else if (r.set || r.hitched) h += btn({ nm: 'Leave it in the storage row', px: 'free', act: () => fetch_(r) });
    if (near) {
      if (rep) h += btn({ nm: 'Put it right', px: money(rep), fx: 'Condition ' + Math.round(r.cond) + '%.', can: rep <= state.cash, act: () => work(r, () => { r.cond = 100; }, rep, 'Tight as a drum again.') });
      h += '<h3>EXTRAS</h3>'; for (const id of Object.keys(OPTS)) { const o = OPTS[id]; h += btn({ nm: o.name, px: r.opts[id] ? 'fitted' : money(o.price), fx: o.fx, on: !!r.opts[id], can: !r.opts[id] && o.price <= state.cash, act: () => work(r, () => { r.opts[id] = true; }, o.price, o.name + ' fitted.') }); }
      const nx = d.colours[(d.colours.indexOf(r.paint) + 1) % d.colours.length]; h += btn({ nm: swatch(nx) + 'Repaint it this colour', px: money(tune.vanPaint), can: tune.vanPaint <= state.cash, two: true, act: () => work(r, () => { r.paint = nx; }, tune.vanPaint, 'Fresh stripes.') });
      const v = Vans.value(d, r, OPTS, tune), owe = l ? Garage.payout(l) : 0, net = v - owe; h += '<h3>MOVING ON</h3>' + btn({ nm: 'Sell it to Jess', px: net < 0 ? 'you pay ' + money(-net) : money(net), fx: l ? money(v) + ', less the ' + money(owe) + ' owing.' : '', can: net >= 0 || -net <= state.cash, two: true, act: () => sellVan(r) });
    } else h += '<div class="steps">Bring it in, or have it trucked back, for repairs, extras or a sale.</div>'; return h + sp;
  }
  function yardCam(dt) {
    shopT += dt; const w = Math.sin(shopT * 0.2) * 0.22, r = shop.tab === 'mine' ? byId(shop.id) || mine()[0] : shop.tab === 'hire' ? ownBy('hire') : null; if (r) { const L = live(r), t = L.t; if (here(r)) return { x: t.x, z: t.z, y: World.height(t.x, t.z), a: t.yaw + 0.62 + w, r: L.def.len * 0.8 + 5, up: 2.6, look: 1 }; }
    const i = KINDS.indexOf(shop.kind), s = V.show[i], d = DEFS[shop.kind], o = openShow(shop.kind); return { x: V.x + s.u + (o ? Math.cos(s.yaw) * 1.4 : 0), z: V.z + s.v - (o ? Math.sin(s.yaw) * 1.4 : 0), y: V.h, a: s.yaw + 0.72 + w, r: d.len * 0.85 + (o ? 6.2 : 5), up: 2.5, look: 1.1 };
  }

  // ---- What Enter does ------------------------------------------------------------------------------------------------------------------------------------------
  const near2 = (p, x, z, r) => Math.hypot(p.x - x, p.z - z) < r, YARD = { x: V.x + 59, z: V.z + 16 }, atYard = (x, z) => inPark(x, z) && (x > V.x + 49.5 && z > V.z - 7 || Math.abs(x - V.x - V.office.u) < 8 && z > V.z + 20 && z < V.z + 28);
  /** Stopped in the vehicle. */
  function carContext() {
    if (busy) return null; const r = towing(), px = car.pos.x, pz = car.pos.z;
    if (r) {
      if (r.set) return null; const s = target(r), L = live(r);
      if (s) { const f = fits(r, s); if (f.ok) return r.own === 'col' ? { text: "unhitch: that'll do nicely", act: () => colDone(r) } : { text: 'set up on site ' + s.n + ', ' + money(tune.siteFee) + ' a night', act: () => setUp(r) }; if (L.near > (r.own === 'col' ? tune.siteHelpSec : 6)) return { text: "get Jess's offsider to back it in, " + (r.own === 'col' ? 'free' : money(tune.siteHelp)), act: () => backIn(r, s) }; }
      if (usable(r) && (campAt(L.t.x, L.t.z) || state.hour >= tune.campFromHour)) { const q = spotFor(r); if (q.ok) return { text: 'set up camp ' + (q.camp ? 'at ' + q.camp.name : 'here'), act: () => setUp(r) }; if (campAt(L.t.x, L.t.z)) return { text: 'no camp here: ' + q.why, act: () => msg('Not here: ' + q.why + '. Move the van a bit.', 'warn', 5) }; }
    } else {
      const b = Tow.ballAt(); let best = null, bd = tune.vanHitchR; for (const q of list) if (!q.set && !dead(q)) { const k = Tow.coupling(live(q).t), d = Math.min(Math.hypot(k.x - b.x, k.z - b.z), Math.hypot(k.x - px, k.z - pz)); if (d < bd) { bd = d; best = q; } }
      if (best) return { text: 'hitch up ' + the(best), act: () => hitch(best) };
    }
    return atYard(px, pz) ? { text: 'the van yard: hire, buy, repairs', act: openYard } : null;
  }
  /** Somebody who does this every day puts the van on the site for you. */
  function backIn(r, s) { const c = r.own === 'col' ? 0 : tune.siteHelp; if (state.cash < c) { msg('You are a bit short. Have another go: nobody is watching but everyone.', '', 5); return; } pay(c); const t = live(r).t; Object.assign(t, { x: s.x, z: s.z, yaw: s.yaw }); const b = Tow.ballAt(), back = Math.hypot(b.x - car.pos.x, b.z - car.pos.z), k = Tow.coupling(t); Vehicle.place(car, k.x + Math.sin(s.yaw) * back, k.z + Math.cos(s.yaw) * back, s.yaw); { const q = Tow.ballAt(); t.hx = q.x; t.hz = q.z; r.L.prev = null; } cam.init = false; state.hour += 0.1; Sound.thunk(); msg('One go, one hand, still eating a sandwich.', '', 5); events.push({ backedIn: s.n }); }
  function colDone(r) { unhitch(r, true); r.set = 1; r.site = COL_SITE.n; setCols(r, true); live(r).pop = 1; msg('Jean holds up four fingers. That is a very good score.', '', 7); events.push({ colParked: 1 }); save(); }
  /** On foot: the coupling, a van, the camp kitchen, the fire pit, the yard. */
  function footContext() {
    if (busy) return null; const x = person.x, z = person.z, h = towing(); if (h) { const b = Tow.ballAt(); if (near2(b, x, z, 1.7) && usable(h)) return { text: 'unhitch the van', act: () => unhitch(h) }; }
    let best = null, bd = tune.vanUseR; for (const r of list) if (usable(r)) { const d = wallDist(r, x, z); if (d < bd) { bd = d; best = r; } }
    if (best) { const r = best; if (r.set) return { text: state.hour >= tune.campFromHour ? 'the van: cook, turn in, pack up' : 'the van: cook, lights, pack up', act: () => panel(r, 'main') }; const q = spotFor(r); if (q.ok && r.hitched && (q.camp || q.site || state.hour >= tune.campFromHour)) return { text: 'set up the van here', act: () => setUp(r) }; return { text: 'the van: gear, water, log', act: () => panel(r, 'main') }; }
    if (near2(KITCHEN, x, z, 2.6)) return { text: guests() ? 'cook tea for Col and Jean' : 'cook on the barbecue', act: openKitchen };
    if (near2({ x: V.x + V.fire.u, z: V.z + V.fire.v }, x, z, 4.4) && !camp.up && !state.camp) return state.hour >= tune.campFromHour ? { text: guests() ? 'sit down with Col and Jean' : 'a night by the fire in the swag', act: parkFire } : { text: 'the fire is lit from ' + fmtHour(tune.campFromHour), act: () => msg('They light it about ' + fmtHour(tune.campFromHour) + '. Pull up a log then.', '', 4) };
    if (inPark(x, z) && camp.up && camp.where === 'park') return null; return null;
  }
  function parkFire() { setUpCamp({ x: V.x + V.fire.u, z: V.z + V.fire.v, yaw: 2.0, where: 'park' }); }
  const yardContext = (x, z) => (atYard(x, z) ? { text: 'the van yard: hire, buy, repairs', act: openYard } : null);

  // ---- What you see -----------------------------------------------------------------------------------------------------------------------------------------------
  const _f = new THREE.Vector3(), _l = new THREE.Vector3(), _u = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), show = {}; let guide = null;
  const openShow = k => ['camper', 'pop'].includes(DEFS[k].draw);
  function pose(r, alpha) {
    const L = r.L, t = L.t, root = L.root, p = r.hitched ? L.prev : null, k = p ? alpha : 1, B = Tow.ball, len = L.D.tow; let yaw = t.yaw, x = t.x, z = t.z, hy;
    if (r.hitched) { yaw = p ? p.yaw + Boats.wrap(t.yaw - p.yaw) * k : t.yaw; yaw += p ? mix(p.a, L.sway.a, k) : L.sway.a; const bx = p ? mix(p.x, B.x, k) : B.x, bz = p ? mix(p.z, B.z, k) : B.z; x = bx - Math.sin(yaw) * len; z = bz - Math.cos(yaw) * len; hy = (p ? mix(p.y, B.y, k) : B.y) - 0.46; }
    const s = Math.sin(yaw), c = Math.cos(yaw), w = L.def.beam * 0.42, a = World.height(x + c * w, z - s * w), b = World.height(x - c * w, z + s * w); let y = (a + b) / 2; if (hy === undefined) hy = World.height(x + s * len, z + c * len) + 0.02;
    _f.set(s * len, hy - y, c * len).normalize(); _l.set(c, 0, -s); _u.crossVectors(_f, _l); _q.setFromRotationMatrix(_m.makeBasis(_l, _u, _f)); _q.premultiply(_q2.setFromAxisAngle(_f, Math.atan2(a - b, 2 * w)));
    const o = ss(0, 0.3, L.open); if (o > 0) { _q.slerp(_q2.setFromAxisAngle(UP, yaw), o); y = mix(y, Math.max(a, b), o); } root.position.set(x, y, z); root.quaternion.copy(_q); L.y = y;
  }
  /** Every frame. */
  function draw(dt, alpha) {
    const px = state.onFoot ? person.x : car.pos.x, pz = state.onFoot ? person.z : car.pos.z, dark = nightness(skyHour()), R = tune.vanViewM; let built = false; VanPark.draw(px, pz, dark);
    if (dist(V, px, pz) < 330) for (const k of KINDS) if (!show[k] && !built) { showroom(k); built = true; } for (const k of Object.keys(show)) show[k].g.visible = dist(V, px, pz) < 520;
    for (const r of list) {
      const L = live(r), d = dist(L.t, px, pz); if (!L.root) { if (d > R || built) continue; L.root = VanKit.build(L.def, { paint: r.paint, opts: r.opts }); L.root.userData.awnIn = !r.awn; World.root.add(L.root); built = true; L.shown = -1; ground(r); if (!L.cols) setCols(r, true); }
      L.root.visible = d < R * 1.1; if (!L.root.visible) continue; if (L.root.userData.awnIn !== !r.awn) { L.root.userData.awnIn = !r.awn; L.shown = -1; } if (L.pop && L.open < 1) L.open = Math.min(1, L.open + dt / tune.vanSetSec); if (L.open !== L.shown) { if (L.open > 0 && !(L.shown > 0)) ground(r); L.root.userData.open(L.open); L.shown = L.open; } pose(r, alpha);
      const lit = dark > 0.03 && r.set && L.open > 0.9 && (r.lights || !usable(r)) && (r.batt > 0.01 || mains(r)), n = lit ? dark : 0; if (n !== L.glow) { L.glow = n; L.root.userData.glow(n); }
      if (lit !== L.lamp) { L.lamp = lit; if (lit) { const A = L.root.userData.awn, p = at(r, [A.x + A.out * 0.55, 0, A.z]); Lamps.setExtra('van:' + r.id, [{ x: p.x, z: p.z, y: World.height(p.x, p.z) + 2.1, kind: 'canopy' }]); } else Lamps.setExtra('van:' + r.id, null); }
    }
    drawGuide();
  }
  function showroom(k) {
    const s = V.show[KINDS.indexOf(k)], d = DEFS[k], paint = (shop && shop.paint[k]) || d.colours[0]; if (show[k] && show[k].paint === paint) return; if (show[k]) show[k].g.removeFromParent();
    const v = VanKit.build(d, { paint }); v.userData.open(openShow(k) ? 1 : 0); const g = new THREE.Group(); g.add(Trade.bake(v)); g.position.set(V.x + s.u, V.h, V.z + s.v); g.rotation.y = s.yaw; World.root.add(g); const old = show[k]; show[k] = { g, paint };
    if (!old) { const D = v.userData.D, n = Math.ceil(d.len / 1.9); for (let i = 0; i < n; i++) { const q = mix(-D.tail + 1, D.nose - 1, i / Math.max(1, n - 1)); World.addCollider(g.position.x + Math.sin(s.yaw) * q, g.position.z + Math.cos(s.yaw) * q, d.beam / 2, 'post'); } }
  }
  /** The outline on the grass where the van should go: amber, then green when it is on it. */
  function drawGuide() {
    const r = towing(), s = r && !busy && scene === 'play' ? live(r).site : null; if (!s) { if (guide) guide.visible = false; return; }
    if (!guide) { guide = new THREE.Group(); const m = new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide }); guide.userData.m = m; const bar = (w, l, x, z) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, l), m); o.rotation.x = -HPI; o.position.set(x, 0.05, z); o.renderOrder = 3; guide.add(o); }; for (const a of [-1.45, 1.45]) bar(0.14, 7.4, a, 0.3); for (const b of [-3.4, 4]) bar(3.04, 0.14, 0, b); World.root.add(guide); }
    const ok = fits(r, s).ok; guide.visible = true; guide.position.set(s.x, V.h, s.z); guide.rotation.y = s.yaw; guide.userData.m.color.set(ok ? '#5fe08a' : '#ffb347'); guide.userData.m.opacity = 0.62 + 0.25 * Math.sin(state.t * 4);
  }
  const _c = new THREE.Vector3();
  /** The camera while camp goes up or comes down, and through the night: round the van from the awning side. */
  function camera_(dt, ox, oz) {
    const r = busy ? busy.r : scene === 'camp' ? camp.van : null; if (!r) return false; const L = live(r), t = L.t, k = busy ? busy.t : campT, a = t.yaw + HPI - 0.75 + k * 0.05, R = L.def.len * 0.6 + 7.4, p = at(r, [1.6, 0, 0.4]), y = World.height(p.x, p.z), x = p.x + Math.sin(a) * R, z = p.z + Math.cos(a) * R;
    if (camera.fov !== 55) { camera.fov = 55; camera.updateProjectionMatrix(); } _c.set(x - ox, Math.max(y + 2.5, World.height(x, z) + 1.5), z - oz); camera.position.copy(_c); camera.lookAt(p.x - ox, y + (scene === 'camp' ? 1.9 : 1.2), p.z - oz); cam.init = false; return true;
  }

  // ---- The words, the maps, the jobs, saving ------------------------------------------------------------------------------------------------------------------------------
  function goal() {
    if (busy) return busy.dir > 0 ? 'Setting up camp.' : 'Packing up.'; const r = towing(); if (!r || state.onFoot) return ''; const z = Vans.swaySize(live(r).sway); if (z > 0.3 && car.speed > 11) return "Swaying: off the pedals, don't brake, hold it straight."; if (r.set) return 'Camp is set up behind you. Get out (Enter) and go to the van.';
    const s = r.L.site; if (s) return fits(r, s).ok ? 'Spot on. Stop, then press Enter.' : 'Site ' + s.n + ': back the van onto the lit outline. Steer the way you want the van to go.'; return '';
  }
  function chips(c) { const r = towing(); if (!r) return; const z = Vans.swaySize(live(r).sway); if (z > 0.22 && car.speed > 11) c('Van swaying', z > 0.5 ? 'warn' : 'amber'); if (r.cond < 80 && usable(r)) c('Van ' + Math.round(r.cond) + '%', r.cond < 45 ? 'warn' : 'amber'); }
  /** Lines for the pause menu. */
  function pauseRows() { const r = towing(); if (!r) return []; const m = massOf(r), k = m / towKg(); return [['Towing', r.name.replace(/^Jess's /, '') + ', ' + kgs(m), k > 0.97 ? 'amber' : ''], ['Van', Math.round(r.cond) + '%, water ' + Math.round(r.water) + ' L', r.cond < 45 ? 'warn' : r.cond < 80 ? 'amber' : '']]; }
  /** Kilos of fish the van's fridge takes while it is with you and cold. */
  const withYou = () => { const x = state.onFoot ? person.x : car.pos.x, z = state.onFoot ? person.z : car.pos.z; return list.find(r => usable(r) && Vans.cold(r) && (r.hitched || dist(live(r).t, x, z) < 60)) || null; };
  const box = () => { const r = withYou(); return r ? defOf(r).fridge : 0; }, keepsDays = () => (withYou() ? tune.vanNightKeep : 0);
  /** Tops the tank up at a bowser. */
  function topUp() { const r = towing(); if (!r) return; r.water = Vans.gear(defOf(r), r.opts).water; }
  function myVan() { return towing() || (Quests.isActive('firstTow') ? ownBy('loan') : null) || list.filter(usable).sort((a, b) => dist(live(a).t, person.x, person.z) - dist(live(b).t, person.x, person.z))[0] || null; }
  function place(key) {
    const van = (r, name) => { if (!r) return P.vanpark; const k = r.hitched ? live(r).t : Tow.coupling(live(r).t); return { x: k.x, z: k.z, r: 7, name }; };
    if (key === 'loanVan') return van(ownBy('loan'), 'the loan camper'); if (key === 'colVan') return van(ownBy('col'), "Col's pop-top"); if (key === 'myVan') { const r = myVan(); return r ? { x: live(r).t.x, z: r.L.t.z, r: 6, name: 'your van' } : P.vanpark; }
    if (key === 'colSite') return { x: COL_SITE.x, z: COL_SITE.z, r: 8, name: 'site 5' }; if (key === 'campKitchen') return { x: KITCHEN.x, z: KITCHEN.z, r: 4, name: 'the camp kitchen' }; if (key === 'parkFire') return { x: V.x + V.fire.u, z: V.z + V.fire.v, r: 5, name: 'the fire pit' }; return null;
  }
  const colFit = () => { const r = ownBy('col'); return !!r && fits(r, COL_SITE).ok; };
  const tests = {
    vanAtPaperbark: () => { const r = towing(); return !!r && r.own === 'loan' && dist(P.paperbark, live(r).t.x, r.L.t.z) < P.paperbark.r - 2 && car.speed < 4; }, loanHome: () => { const r = ownBy('loan'); return !!r && !!r.home; },
    colOnSite: () => { const r = ownBy('col'); return !!r && (r.set ? true : r.hitched && car.speed < 0.6 && colFit()); }, colParked: () => { const r = ownBy('col'); return !!r && !r.hitched && !!r.set; }, hasVan: () => list.some(r => r.own === 'mine' || r.own === 'hire'),
    threeCamps: (s, id) => { const d = Quests.data(id); if (d.n0 === undefined) d.n0 = log.nights; return Vans.campsSince(log, d.n0) >= 3; },
  };
  const hooks = { loanVan() { const r = ownBy('loan'), g = Vans.gear(defOf(r), {}); Object.assign(r, { water: g.water, batt: g.ah, cond: 100, nights: 0, home: 0, set: 0, pack: 'mid' }); if (!r.hitched) bayIt(r); if (car.fuel < car.d.tank * 0.5) { car.fuel = Math.min(car.d.tank, car.fuel + tune.loanJerry); msg('Jess tips a jerry can in for you: ' + tune.loanJerry + ' litres. Towing drinks more.', '', 6); } }, colVan() { const r = ownBy('col'); if (!r.hitched) bayIt(r); } };
  /** On the park's lawn (the ground chip says so). */
  const onLawn = () => inPark(car.pos.x, car.pos.z);
  const pins = () => list.filter(r => usable(r) && !r.hitched).map(r => ({ x: live(r).t.x, z: r.L.t.z, col: '#e8b264', name: r.name, boat: 1 }));
  function save_() { for (const r of list) keep(r); const pick = r => { const o = {}; for (const k of FIELDS) o[k] = r[k]; return o; }; if (busy) { const o = busy.r; return pack_(list.map(r => (r === o ? Object.assign(pick(r), { set: busy.dir > 0 ? 1 : 0 }) : pick(r)))); } return pack_(list.map(pick)); }
  const pack_ = vans => ({ v: 1, seq, vans, log, fresh, dinner, seen: { back: seen.back, park: seen.park } });
  /** A van from a save, or null when it does not make sense. */
  function check(o) {
    if (!o || !DEFS[o.kind] || !num(o.id) || !['mine', 'hire', 'loan', 'col'].includes(o.own) || !num(o.x) || !num(o.z) || !num(o.yaw)) return null; const d = DEFS[o.kind], opts = {}; for (const k of Object.keys(OPTS)) if (o.opts && o.opts[k] && o.own === 'mine') opts[k] = true; const g = Vans.gear(d, opts), was = seq, r = newRec(o.kind, o.own, { id: o.id, opts, x: o.x, z: o.z, yaw: o.yaw }); seq = was;
    if (d.colours.includes(o.paint)) r.paint = o.paint; if (Vans.PACK[o.pack]) r.pack = o.pack; if (num(o.water)) r.water = cl(o.water, 0, g.water); if (num(o.batt)) r.batt = cl(o.batt, 0, g.ah); if (num(o.cond)) r.cond = cl(o.cond, 5, 100); for (const k of ['nights', 'km', 'warm']) if (num(o[k]) && o[k] >= 0) r[k] = o[k]; for (const k of ['fridge', 'lights', 'hitched']) if (o[k] !== undefined) r[k] = !!o[k];
    r.set = o.set ? 1 : 0; r.awn = o.awn === 0 ? 0 : 1; r.home = o.home ? 1 : 0; r.site = SITES.some(s => s.n === o.site) ? o.site : 0; if (num(o.h)) r.h = o.h; if (num(o.paid)) r.paid = o.paid; r.name = o.own === 'loan' ? "Jess's loan camper" : o.own === 'col' ? "Col and Jean's pop-top" : d.name; return r;
  }
  function load_(o) {
    reset(); const loans = () => { Trade.G.loans = Trade.G.loans.filter(l => !l.on.startsWith('van:') || (byId(+l.on.slice(4)) || {}).own === 'mine'); }; if (!o || typeof o !== 'object') { loans(); return; }
    const got = (Array.isArray(o.vans) ? o.vans : []).slice(0, 12).map(check).filter(Boolean), one = { hire: 0, loan: 0, col: 0 }; let hit = 0;
    for (const r of got) { if (r.own !== 'mine' && one[r.own]++) continue; if (r.own === 'mine' && mine().length >= 6) continue; if (r.own === 'loan' || r.own === 'col') { const q = ownBy(r.own); drop(q); list.splice(list.indexOf(q), 1); } if (list.some(q => q.id === r.id)) r.id = 1000 + list.length; if (r.hitched && hit++) r.hitched = false; list.push(r); live(r); setCols(r, true); }
    seq = Math.max(num(o.seq) ? o.seq : 1, ...list.map(r => r.id + 1)); if (o.log && num(o.log.nights) && Array.isArray(o.log.places)) log = { nights: o.log.nights, km: num(o.log.km) ? o.log.km : 0, places: o.log.places.filter(p => p && p.name && num(p.x) && num(p.z) && num(p.n)).map(p => ({ name: String(p.name).slice(0, 80).replace(/[<>&]/g, ''), x: p.x, z: p.z, n: p.n, at: num(p.at) ? p.at : 0 })).slice(-60) };
    if (o.fresh && num(o.fresh.day) && num(o.fresh.h)) fresh = { day: o.fresh.day, h: cl(o.fresh.h, 0, 3) }; if (o.dinner && num(o.dinner.day) && num(o.dinner.q)) dinner = { day: o.dinner.day, q: cl(o.dinner.q, 0, 1), text: String(o.dinner.text || 'tea').slice(0, 80).replace(/[<>&]/g, '') }; Object.assign(seen, o.seen || {}); loans();
    const h = towing(); if (h) { const t = live(h).t, b = Tow.ballAt(), k = Tow.coupling(t); if (h.set && Math.hypot(b.x - k.x, b.z - k.z) > 3) h.hitched = false; else if (h.set) { t.hx = b.x; t.hz = b.z; } else Tow.lineUp(t); setCols(h, true); }
  }
  return { init() { VanPark.init(); reset(); }, reset, step, stepPanel, draw, camera: camera_, carContext, footContext, yardContext, openYard, pedals, steer, hold, tail, towing, fuelK, paceK, arrived, rested, nod, morning, goal, chips, pauseRows, onLawn, box, keepsDays, topUp, place, tests, hooks, pins, save: save_, load: load_, hitch, unhitch, setUp, pack, turnIn, fire, panel, live, spotFor, target, SITES, BAYS, buy(kind, own, fin) { shop = shop || { paint: {} }; getVan(kind, own, fin); },
    get busy() { return busy; }, get list() { return list; }, get log() { return log; }, get fresh() { return fresh; }, get dinner() { return dinner; }, get cook() { return cook; }, get shop() { return shop; } };
})();
if (typeof window !== 'undefined') window.Touring = Touring;
