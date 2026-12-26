// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-26
//
// marine.js: Pindan Marine and everything you do with a boat. The boat ramp, the jetty and the yard; the boats you own or
// hire, afloat, tied up or on their trailers; the helm, the anchor, trolling and the fish-finder; towing, launching and
// winching back on; Trev's yard screen (buy, engines, extras, paint, repairs, fuel). boats.js has the physics and the rules,
// hulls.js draws the boats, sea.js is the water. Uses the game's globals (index.html) when called, so it loads before them.
const Marine = (() => {
  'use strict';
  const C = CATALOGUE, DEFS = C.boats, ENG = C.boatEngines, OPTS = C.boatOpts, MARKS = C.seaMarks, M = World.MARINA, J = M.jetty, KN = Boats.KN, G = 9.81;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const money = n => '$' + Math.round(n).toLocaleString('en-AU');
  const markList = Object.keys(MARKS).map(id => Object.assign({ id }, MARKS[id]));

  // ---- Where things go -------------------------------------------------------------------------------------------------
  // berths along the jetty (metres along the shore line from the ramp's foot, and which side), spots in the yard for trailers
  const BERTHS = [['A', -41, 1], ['B', -32, 1], ['C', -23, 1], ['T', -13.5, 1]].map(([id, u, side]) => ({ id, u, side, x: M.x + u, z: J.z + side * 2.6 }));
  const SPOTS = [[45, 1030], [45, 1036.5], [45, 1043]], MAX_FLEET = 3, DECK_U = 21;
  const berthPose = (id, def) => { const q = BERTHS.find(b => b.id === id); return { x: q.x, z: J.z + q.side * (J.hw + def.beam / 2 + 0.22), yaw: -Math.PI / 2 }; };
  const nearPindan = (x, z, r = 420) => Math.hypot(x - M.x, z - M.z) < r;

  // ---- The boats ---------------------------------------------------------------------------------------------------------
  // a boat's record: { id, kind, name, engine, paint, opts, fuel, hull, motor, hours, odo, at: 'trailer' | 'berth' | 'water',
  // berth, x, z, yaw, home (where it was launched), tr: { x, z, yaw, hitched } its trailer }. hire: Trev's.
  let fleet = [], seq = 1, hire = null, on = null, seen = {}, home0 = null;
  const FIELDS = ['id', 'kind', 'name', 'engine', 'paint', 'opts', 'fuel', 'hull', 'motor', 'hours', 'odo', 'at', 'berth', 'x', 'z', 'yaw', 'home', 'tr'];
  const all = () => (hire ? [hire] : []).concat(fleet), byId = id => all().find(r => r.id === id) || null;
  const short = r => r.name.replace(/ \d.*$/, '');
  function newRec(kind, o = {}) {
    const d = DEFS[kind];
    return Object.assign({ id: seq++, kind, name: d.name, engine: d.engine, paint: d.colours[0], opts: {}, fuel: d.tank, hull: 100, motor: 100, hours: 0, odo: 0, at: 'berth', berth: null, x: 0, z: 0, yaw: 0, home: null, tr: null }, o);
  }
  const optKg = r => Object.keys(r.opts).reduce((a, k) => a + (r.opts[k] && OPTS[k] ? OPTS[k].kg : 0), 0);
  const trailerKg = d => 90 + d.mass * 0.2;
  /** The live side of a record: the floating body, the trailer's, and what is drawn. Made when it is first needed. */
  function live(r) {
    if (r.L) return r.L;
    const def = DEFS[r.kind], tow = Hulls.TOW(def);
    const L = { def, tow, root: null, trl: null, prev: null, tp: { x: 0, y: 0, z: 0, q: new THREE.Quaternion() }, cols: null, pose: { x: 0, y: 0, z: 0, q: new THREE.Quaternion() },
      b: Boats.create(def, ENG, { engine: r.engine, x: r.x, z: r.z, yaw: r.yaw, fuel: r.fuel, hull: r.hull, motor: r.motor, hours: r.hours, odo: r.odo, load: optKg(r) }),
      t: Object.assign(Boats.trailer(tow.len, trailerKg(def), r.tr || {}), { v: 0, a: 0, hx: 0, hz: 0, soft: 0, water: 0, slope: 0, n: 0, block: null }) };
    Object.defineProperty(r, 'L', { value: L, enumerable: false, writable: true, configurable: true }); return L;
  }
  /** Copies what the sea and the road did to a boat back into its record. */
  function keep(r) {
    if (!r.L) return r; const b = r.L.b, t = r.L.t;
    for (const k of ['fuel', 'hull', 'motor', 'hours', 'odo']) r[k] = b[k];
    if (r.at !== 'trailer') { r.x = b.x; r.z = b.z; r.yaw = b.yaw; } if (r.tr) { r.tr.x = t.x; r.tr.z = t.z; r.tr.yaw = t.yaw; } return r;
  }
  function refit(r) { if (!r.L) return; const L = r.L, b = L.b; b.engine = r.engine; b.load = optKg(r); Boats.rebuild(b); for (const k of ['root', 'trl']) if (L[k]) { L[k].removeFromParent(); L[k] = null; } }
  function drop(r) { if (!r.L) return; keep(r); for (const k of ['root', 'trl']) if (r.L[k]) r.L[k].removeFromParent(); setCols(r, false); r.L = null; }
  const newHire = () => newRec('tin', { id: 0, name: "Trev's tinny", engine: 'mako30', opts: { sounder: true, holders: true }, at: 'berth', berth: 'T', hire: true });
  function reset() {
    leaveTroll(); for (const r of all()) drop(r); fleet = []; seq = 1; on = null; seen = {}; lend = 0; if (typeof car !== 'undefined' && car) car.towF = null;
    hire = newHire(); berthIt(hire, 'T'); finder.length = 0; wake.length = 0;
  }
  let lend = 0;   // the day Trev's tinny is yours until (0: it is not out)
  const canUse = r => !r.hire || lend >= state.day;

  function berthIt(r, id) {
    const p = berthPose(id, DEFS[r.kind]); r.at = 'berth'; r.berth = id; r.x = p.x; r.z = p.z; r.yaw = p.yaw; r.home = { pindan: 1 };
    if (r.L) { const b = r.L.b; Object.assign(b, { x: p.x, z: p.z, yaw: p.yaw, u: 0, v: 0, r: 0, w: 0, p: 0, q: 0, thr: 0, steer: 0, anchor: null, crew: 0, aground: 0, hit: null }); Boats.rebuild(b); r.L.prev = null; }
  }
  const takenBerths = but => all().filter(r => r !== but && r.at === 'berth').map(r => r.berth);
  const freeBerth = r => { const t = takenBerths(r); const q = BERTHS.find(b => !t.includes(b.id) && (b.id !== 'T' || r.hire)); return q ? q.id : null; };
  /** Puts a boat's trailer in the yard, coupling out, in the first free spot. */
  function yardIt(r) {
    const used = fleet.filter(q => q !== r && q.tr && !q.tr.hitched).map(q => q.tr), s = SPOTS.find(([u, z]) => !used.some(t => Math.hypot(t.x - (M.x + u), t.z - z) < 4)) || SPOTS[0];
    r.tr = { x: M.x + s[0], z: s[1], yaw: Math.PI / 2, hitched: false }; if (r.L) Object.assign(r.L.t, { x: r.tr.x, z: r.tr.z, yaw: r.tr.yaw, art: 0, v: 0, a: 0, block: null });
  }

  // ---- The sea round a boat -----------------------------------------------------------------------------------------------
  const env = { depth: 5, wave: (x, z, o) => Sea.at(x, z, state.t, env.depth, o), bed: (x, z) => World.height(x, z), reef: (x, z) => World.reefAt(x, z, -World.height(x, z)), wind: { x: 0, z: 0 }, cur: { x: 0, z: 0 }, T: null };
  const depthAt = (x, z) => Math.max(0, World.waterAt(x, z) - World.height(x, z));
  function setEnv(b) {
    env.T = tune; env.depth = depthAt(b.x, b.z); const w = wx ? wx.wind : 0, d = wx ? wx.dir : 0; env.wind.x = Math.cos(d) * w; env.wind.z = Math.sin(d) * w;
    env.cur.x = 0; env.cur.z = tune.seaCurrent * Math.sin(absHour() / 12.42 * Math.PI * 2) * ss(3, 12, env.depth);   // the tide runs along the coast, not in the shallows
  }
  /** The surface of the water at a point, waves and all. */
  function surface(x, z) { const w = World.waterAt(x, z); return w === 0 && World.height(x, z) < -0.3 ? Sea.height(x, z, state.t, -World.height(x, z)) : w; }
  /** Where on the reef, FADs, wrecks and sand a point is, and how many fish are under it: { depth, reef, habitat, fish }. */
  function under(x, z) {
    const depth = depthAt(x, z), reef = depth > 0.8 ? World.reefAt(x, z, depth) : 0;
    return { depth, reef, habitat: Boats.habitat(x, z, depth, reef, markList), fish: depth < 1 ? 0 : Math.max(Sea.fishAt(x, z, depth, absHour(), markList), Math.min(1.3, 0.16 + 0.85 * reef)) };
  }
  /** The channel marks, [u, z, green cone]: red to port and green to starboard as you come in, as in Australian waters; wide of the way out from the berths. */
  const POSTS = [[-62, -15, 0], [-62, 13, 1]];
  /** Everything a hull can bump: the jetty, the breakwater, marks and the other boats near it. */
  const solids = [];
  function solidsNear(b) {
    solids.length = 0;
    if (nearPindan(b.x, b.z, 160)) solids.push({ x: M.x + (DECK_U - 46) / 2, z: J.z, hw: (DECK_U + 46) / 2, hd: J.hw }, { x: M.x - 20, z: M.z + 18, hw: 36, hd: 2.3 }, ...POSTS.map(([u, z]) => ({ x: M.x + u, z: M.z + z, r: 0.2 })));
    for (const k of markList) if (k.kind !== 'ship' && Math.hypot(k.x - b.x, k.z - b.z) < 12) solids.push({ x: k.x, z: k.z, r: 0.6 });
    for (const r of all()) if (r !== on && r.at !== 'trailer') { const q = live(r).b; if (Math.hypot(q.x - b.x, q.z - b.z) < 14) for (const k of [-0.3, 0, 0.3]) solids.push({ x: q.x + Math.sin(q.yaw) * k * q.d.L, z: q.z + Math.cos(q.yaw) * k * q.d.L, r: q.d.B * 0.45 }); }
    return solids;
  }

  // ---- Under way ------------------------------------------------------------------------------------------------------------
  const troll = { on: false, wait: null, t: 0 };
  function leaveTroll() { troll.on = false; troll.wait = null; }
  let callT = 0, sounding = 0; const finder = [], wake = [];
  let dusk = 0; const steady = { x: 0, y: 0, z: 0 }; let shove = null;   // shove: the way off the sand, while you are pushing her off
  /** Every fixed step of play. drive: your hands are on the wheel (not fishing or talking). */
  function step(dt, drive) {
    callT = Math.max(0, callT - dt); stepTow(dt);
    if (hire && lend && lend < state.day && on !== hire) { lend = 0; berthIt(hire, 'T'); hire.fuel = DEFS.tin.tank; hire.hull = hire.motor = 100; drop(hire); }
    const px = state.onFoot ? person.x : car.pos.x, pz = state.onFoot ? person.z : car.pos.z;
    for (const r of all()) if (r !== on && r.at !== 'trailer' && Math.hypot(r.x - px, r.z - pz) < tune.boatViewM) bob(r, dt);
    { const n = nightness(state.hour); if (on && n > 0.2 && dusk <= 0.2 && !on.lights) { on.lights = 1; msg('Getting dark: navigation lights on.', '', 4); } dusk = n; }   // dusk falls while you are out
    if (on) sail(dt, drive); else if (nearPindan(px, pz, 95) && !seen.yard && !easyOn()) { seen.yard = 1; msg('Pindan Marine: hire a tinny, buy a boat, or launch your own. Talk to Trev by the jetty.', '', 8); }
  }
  const _s1 = {}, _s2 = {}, _s3 = {};
  /** A boat with nobody aboard: held where it is, riding the water. */
  function bob(r, dt) {
    const b = live(r).b, f = Math.sin(b.yaw), g = Math.cos(b.yaw), d = depthAt(b.x, b.z), L = b.d.L * 0.36, B = b.d.B * 0.36; keepPrev(r.L);
    Sea.at(b.x + f * L, b.z + g * L, state.t, d, _s1); Sea.at(b.x - f * L, b.z - g * L, state.t, d, _s2); Sea.at(b.x + g * B, b.z - f * B, state.t, d, _s3);
    const h = (_s1.h + _s2.h) / 2, bed = World.height(b.x, b.z), k = 1 - Math.exp(-dt * 5);
    b.y += (Math.max(h - Boats.draft(b), bed) - b.y) * k; b.pitch += (Math.atan2(_s1.h - _s2.h, 2 * L) * 0.8 - b.pitch) * k; b.roll += (Math.atan2(_s3.h - h, B) * 0.7 - b.roll) * k; b.depth = d; b.thr = 0; b.u = b.v = 0; b.sog = 0; b.kn = 0;
  }
  function keepPrev(L) { const b = L.b, p = L.prev || (L.prev = {}); p.x = b.x; p.y = b.y; p.z = b.z; p.yaw = b.yaw; p.pitch = b.pitch; p.roll = b.roll; }
  function sail(dt, drive) {
    const r = on, L = live(r), b = L.b; setEnv(b); keepPrev(L);
    let up = drive ? upIn() : 0, dn = drive ? downIn() : 0; const st = drive ? steerIn() : 0;
    if (troll.on && (dn > 0.2 || b.anchor || !b.running)) { leaveTroll(); msg('Lines in.', '', 3); }
    if (troll.on && b.kn < tune.trollKn + 5) up = Math.min(up, 0.35 + 0.65 * (b.kn < tune.trollKn ? 1 : 0));
    if (b.anchor && drive && up > 0.3 && !seen.anchorHint) { seen.anchorHint = 1; msg('The anchor is down. Pull it up first (F).', '', 5); }
    if (drift) { if (up > 0.2 || !b.running) drift = false; else if (b.sog <= tune.boatAnchorKn) { drift = false; anchor(); } else dn = Math.max(dn, b.kn > 1 ? 0.7 : 0); }   // F at speed: she slows herself, then anchors
    const h0 = b.hull, m0 = b.motor;
    Boats.step(b, { up, dn, steer: st, hold: troll.on && drive ? tune.trollKn / KN : 0 }, env, dt);
    const knock = Boats.collide(b, solidsNear(b));
    const soft = r.hire && Quests.isActive('seaLegs') ? tune.boatLearnK : 1;   // your first run: Trev's tinny shrugs most of it off
    if (knock > tune.boatHitMin) { const k = (tune.boatKnockK * Math.pow(knock - tune.boatHitMin, 2) + 1) * soft; Boats.harm(b, k); Sound.clang(); msg('Crunch. The hull took ' + Math.max(1, Math.round(k)) + '% damage. Come in slower.', 'warn', 6); events.push({ boatHit: 'knock', dmg: k }); }
    if (b.hit && b.hit.dmg !== undefined) {
      const h = b.hit; b.hit = null; h.dmg *= soft; b.hull = h0 - (h0 - b.hull) * soft; b.motor = m0 - (m0 - b.motor) * soft; Sound.clang(); events.push({ boatHit: h.what, dmg: h.dmg });
      msg(h.what === 'reef' ? 'Reef! That took ' + Math.max(1, Math.round(h.dmg)) + '% out of the hull. Watch for dark water and go round it.' : 'She has touched bottom on the sand. Ease back with S.', 'warn', 7);
    }
    if (b.fuel <= 0 && !seen.dry) { seen.dry = 1; msg('Out of fuel. Drop the anchor (F) so you stay put, then call marine rescue (K).', 'warn', 10); events.push({ boat: 'dry' }); }
    else if (b.fuel < b.def.tank * 0.15 && !seen.low) { seen.low = 1; msg('Boat fuel is low: ' + Math.round(b.fuel) + ' L. Turn for home.', 'warn', 7); }
    if (b.hull < 30 && !seen.hull) { seen.hull = 1; msg('She is taking on water. Head in, gently, and get Trev to look at the hull.', 'warn', 8); }
    // on the sand with the lever astern: everyone out and shove, toward the deepest water close by
    if (b.aground && drive && dn > 0.3 && Math.abs(b.u) < 2 && tune.boatShove > 0) {
      if (!shove) { let bd = -1e9; for (let a = 0; a < 16; a++) { const s = Math.sin(a * 0.3927), c = Math.cos(a * 0.3927); let v = 0; for (const m of [0.7, 1.3, 2.2]) v -= World.height(b.x + s * b.d.L * m, b.z + c * b.d.L * m); if (v > bd) { bd = v; shove = { x: s, z: c }; } } }
      b.x += shove.x * tune.boatShove * dt; b.z += shove.z * tune.boatShove * dt; b.u = b.v = 0;
    } else if (!b.aground) shove = null;
    seat(drive && scene === 'play');
    if (b.hull <= 0) { rescue('hull'); return; }
    // where the hull has been, for the wake
    const sx = b.x - Math.sin(b.yaw) * b.d.L * 0.48, sz = b.z - Math.cos(b.yaw) * b.d.L * 0.48, w0 = wake[0];
    if (!w0 || Math.hypot(sx - w0.x, sz - w0.z) > 1.1) { wake.unshift({ x: sx, z: sz, rx: Math.cos(b.yaw), rz: -Math.sin(b.yaw), sp: Math.abs(b.u) * Math.min(1, b.wet * 3), t: state.t }); if (wake.length > WN - 1) wake.pop(); }
    spray(b, dt);
    // the fish-finder paints a line every eighth of a second
    if ((sounding -= dt) <= 0) { sounding = 0.12; const q = under(b.x, b.z); finder.push({ d: q.depth, r: q.reef, f: wxRand() < q.fish * 0.42 ? wxRand() : 0, big: wxRand() }); if (finder.length > 84) finder.shift(); r.now = q; }
    if (troll.on && scene === 'play') stepTroll(dt);
    if (scene === 'play' && state.hour >= tune.campFromHour + 3 && b.anchor && !seen.bed) { seen.bed = 1; msg('Anchored up for the evening. Sleep aboard any time (Z).', '', 7); }
  }
  function spray(b, dt) {
    const sp = b.u; if (sp < 4 || b.wet < 0.05 || !tune.boatSpray) return;
    const n = tune.boatSpray * Math.min(1, (sp - 3) / 9) * (b.slam > 0 ? 3 : 1); if (wxRand() > n * 0.9) return;
    for (const s of [1, -1]) {
      const p = Boats.point(b, s * b.d.B * 0.47, 0.12, b.d.L * (0.02 + 0.2 * wxRand())), out = s * (1.2 + sp * 0.12 * wxRand()), cy = Math.cos(b.yaw), sy = Math.sin(b.yaw);
      dust.emit(p.x, Math.max(p.y, surface(p.x, p.z)) + 0.08, p.z, cy * out + sy * sp * 0.45, 0.9 + wxRand() * (0.8 + sp * 0.07), -sy * out + cy * sp * 0.45, 0.35 + wxRand() * 0.35, DUSTCOL.water);
    }
  }

  // ---- Standing in it ---------------------------------------------------------------------------------------------------------
  const deckOf = def => Hulls.lines(def).dk;
  const helmOf = L => (L.root ? L.root.userData.helm : L.helm || (L.helm = [0, deckOf(L.def), -L.def.len * 0.2]));
  /** Where you stand to fish: the open cockpit behind the wheel. */
  const cockpit = L => [0, deckOf(L.def), -L.def.len * (L.def.draw === 'tinny' ? 0.16 : 0.29)];
  let stand = [0, 0, 0];
  /** Puts you at the wheel, or in the cockpit with a rod. */
  function seat(helm) { const L = live(on); stand = helm ? helmOf(L) : cockpit(L); Boats.point(L.b, stand[0], stand[1], stand[2], steady); person.x = steady.x; person.z = steady.z; person.spd = 0; if (helm) { person.yaw = L.b.yaw; person.camYaw = L.b.yaw; } }
  /** The height you are standing at: the deck when aboard, else the ground, a floor or the jetty. */
  const footY = () => (on ? Boats.point(live(on).b, stand[0], stand[1], stand[2]).y : World.floorAt(person.x, person.z));

  /** Metres from a point to a boat's side. */
  function hullDist(r, x, z) { const b = live(r).b, dx = x - b.x, dz = z - b.z, s = Math.sin(b.yaw), c = Math.cos(b.yaw), a = Math.abs(dx * s + dz * c) - b.d.L / 2, w = Math.abs(dx * c - dz * s) - b.d.B / 2; return Math.hypot(Math.max(0, a), Math.max(0, w)); }
  function board(r) {
    const L = live(r), b = L.b; on = r; r.at = 'water'; r.berth = null; b.anchor = null; b.crew = 85; b.thr = 0; b.running = b.fuel > 0 && b.motor > 0; Boats.rebuild(b); L.prev = null;
    state.onFoot = 1; person.root.visible = true; cam.init = false; orbit.yaw = 0; orbit.pitch = 0; wake.length = 0; finder.length = 0; for (const k of ['dry', 'low', 'hull', 'anchorHint', 'bed']) seen[k] = 0;
    if (state.hour >= sunDay().set - 0.2 || state.hour < sunDay().rise) r.lights = 1;
    seat(true); Sound.thunk(); events.push({ aboard: r.id, boat: r.kind }); Quests.note({ ev: 'aboard', what: r.kind });
    if (!seen.first) { seen.first = 1; msg('W pushes the lever ahead, S pulls it back. A and D steer. There are no brakes on a boat: ease off early.', '', 9); }
  }
  /** Dry ground, or the jetty, close enough to step onto. */
  function dryNear(b, R) {
    let best = null, bd = R;
    for (let a = 0; a < 24; a++) { const s = Math.sin(a * 0.2618), c = Math.cos(a * 0.2618); for (let d = b.d.B * 0.6; d < bd; d += 0.4) { const x = b.x + s * d, z = b.z + c * d, fx = Math.sin(b.yaw), fz = Math.cos(b.yaw); if (Math.abs(s * d * fx + c * d * fz) < b.d.L / 2 + 0.4 && Math.abs(s * d * fz - c * d * fx) < b.d.B / 2 + 0.5) continue;   // not inside her own hull
      if (World.waterAt(x, z) < World.height(x, z) + tune.wadeDepth * 0.7) { if (d < bd) { bd = d; best = { x, z }; } break; } } }
    return best;
  }
  function getOff(p, yaw) { const b = live(on).b; b.crew = 0; b.thr = 0; Boats.rebuild(b); leaveTroll(); on = null; person.x = p.x; person.z = p.z; person.yaw = person.camYaw = yaw; cam.init = false; orbit.yaw = 0; wake.length = 0; }
  /** A dry spot on the sand beside her bow, or null: { x, z, yaw }, looking a little across the bow so the camera is not behind the hull. */
  function besideBow(b) {
    for (const f of [0.42, 0.25, 0.05]) for (const out of [0.9, 1.7]) for (const s of [1, -1]) {
      const p = Boats.point(b, s * (b.d.B / 2 + out), 0, b.d.L * f), x = p.x, z = p.z;
      if (World.waterAt(x, z) < World.height(x, z) + tune.wadeDepth * 0.7) return { x, z, yaw: b.yaw - s * 0.35 };
    }
    return null;
  }
  function ashore(p) {
    const r = on, b = live(r).b, q = besideBow(b); b.anchor = { x: b.x, z: b.z, rode: 3 }; b.u = b.v = 0; getOff(q || p, q ? q.yaw : Math.atan2(p.x - b.x, p.z - b.z)); keep(r);
    msg('Anchor on the beach. ' + short(r) + ' will be here when you get back.', '', 5); events.push({ ashore: r.id }); Quests.note({ ev: 'ashore' }); save();
  }
  function tieUp(q) {
    const r = on; getOff({ x: q.x, z: J.z + q.side * 0.5 }, Math.PI / 2); berthIt(r, q.id); Sound.thunk(); msg('Tied up. Two half hitches and a look back.', '', 4); events.push({ tied: r.id }); Quests.note({ ev: 'tied' }); save();
  }
  let drift = false;
  function anchor() {
    const b = live(on).b;
    if (b.anchor) { b.anchor = null; msg('Anchor up.', '', 3); Sound.thunk(); events.push({ anchor: 0 }); return; }
    if (b.sog > tune.boatAnchorKn) { drift = !drift; msg(drift ? 'Easing her down, then the anchor goes over.' : 'Belay that. Anchor stays up.', '', 4); return; }
    drift = false;
    if (b.depth > tune.boatAnchorMax) { msg('Too deep to anchor here: ' + Math.round(b.depth) + ' m.', 'warn', 4); return; }
    const p = Boats.point(b, 0, 0, b.d.L * 0.48); b.anchor = { x: p.x, z: p.z, rode: Boats.rode(b.depth, tune) }; leaveTroll();
    splashAt(p.x, p.z, 8, 0.7); Sound.plop(); msg('Anchor down in ' + (b.depth < 10 ? b.depth.toFixed(1) : Math.round(b.depth)) + ' m of water.', '', 4); events.push({ anchor: 1, depth: b.depth });
  }

  // ---- Trolling and fishing ----------------------------------------------------------------------------------------------------
  /** What the fish are offered here: fishing.js's context for the water under the boat. */
  function fishHere(o) { const b = live(on).b, q = under(b.x, b.z); return Object.assign({ habitat: q.habitat, boat: true, mul: tune.boatBite * q.fish }, o); }
  function trollToggle() {
    const b = live(on).b;
    if (troll.on) { leaveTroll(); msg('Lines in.', '', 3); return; }
    if (b.anchor) { msg('Pull the anchor up first (F).', '', 4); return; }
    if (!b.running) { msg('The engine has to be running to troll.', 'warn', 4); return; }
    if (!baitLeft('lure')) { msg('No lures left to troll. Shaz sells them at the roadhouse, and Trev has a few.', 'warn', 5); return; }
    troll.on = true; troll.wait = null; Sound.cast(); events.push({ troll: 1 }); msg('Lures out the back, holding ' + tune.trollKn + ' knots. Steer past the reef edge, the drop-off or a FAD.', '', 7);
  }
  function stepTroll(dt) {
    const b = live(on).b, q = on.now || under(b.x, b.z), ok = b.kn > 2.5 && b.kn < 13, c = { habitat: q.habitat, bait: 'lure', hour: state.hour, abs: absHour(), dist: 30, boat: true, mul: ok ? tune.boatBite * tune.trollRate * q.fish : 0 };
    if (!troll.wait) troll.wait = Fishing.newWait(c); else Object.assign(troll.wait.ctx, c);
    const ev = Fishing.stepWait(troll.wait, dt, true);
    if (ev !== 'take') { if (ev === 'steal' || ev === 'dropped') troll.wait = null; return; }
    const sp = troll.wait.sp; troll.wait = null; Sound.tap();
    if (rng() < tune.trollHook + (on.opts.holders ? tune.trollHolders : 0)) { leaveTroll(); startFishing({ yaw: b.yaw + Math.PI, edge: 0, habitat: q.habitat, boat: true, troll: true }); fish.cast = 30; fish.baitOn = 'lure'; kit.sel = 'lure'; hookUp(sp, true); }
    else { msg('A hit on the lure! It did not stick.', '', 4); events.push({ fish: 'swipe', sp }); }
  }
  const WATER = { flats: 'open sand', reef: 'reef', fad: 'the FAD', ship: 'the wreck', deep: 'deep water' };
  /** Which way to face with a rod: over the side nearest a mark that holds fish, else away from the wind. */
  function fishYaw(b) {
    const m = markList.filter(k => Math.hypot(k.x - b.x, k.z - b.z) < 90)[0], t = m ? Math.atan2(m.x - b.x, m.z - b.z) : Math.atan2(env.wind.x, env.wind.z);
    return b.yaw + (Math.sin(t - b.yaw) >= 0 ? 1 : -1) * Math.PI / 2;
  }

  // ---- The end of a bad day, and of a good one ---------------------------------------------------------------------------------------
  function rescueKey() {
    if (callT > 0) { callT = 0; rescue('called'); return; }
    callT = 4; const q = Boats.rescue(homeKm(), state.cash, tune); msg('Marine rescue will tow you in for ' + money(q.bill) + '. Once more to call them (K).', 'warn', 5);
  }
  const homeKm = () => { const b = live(on).b, h = on.home && !on.home.pindan ? on.home : { x: M.x, z: M.z }; return Math.hypot(h.x - b.x, h.z - b.z) / 1000; };
  function rescue(why) {
    const r = on, b = live(r).b, q = Boats.rescue(homeKm(), state.cash, tune), h = r.home;
    if (fish.on) stopFishing(); leaveTroll(); state.cash -= q.pay; state.hour += tune.rescueHours; b.hull = Math.max(b.hull, 6); b.motor = Math.max(b.motor, 12); b.fuel = Math.max(b.fuel, b.def.tank * 0.12); b.running = true; keep(r);
    if (h && !h.pindan) { Object.assign(b, { x: h.x, z: h.z, yaw: h.yaw, u: 0, v: 0, r: 0 }); getOff({ x: h.px, z: h.pz }, h.yaw + Math.PI); b.anchor = { x: h.x, z: h.z, rode: 3 }; r.L.prev = null; keep(r); }
    else { const id = freeBerth(r) || 'C', p = BERTHS.find(k => k.id === id); getOff({ x: p.x, z: J.z + p.side * 0.5 }, Math.PI / 2); berthIt(r, id); }
    events.push({ rescue: why, pay: q.pay }); Sound.fail(); save();
    msg((why === 'hull' ? 'She filled up under you. ' : '') + 'The volunteers towed you in: ' + money(q.pay) + (q.pay < q.bill ? ', all you had on you. They said to pay it forward.' : '.') + (b.hull < 50 ? ' The hull needs work: see Trev.' : ''), 'warn', 10);
  }
  /** A night on the water: anchored, under the stars or in the cabin. nodded: you fell asleep at the wheel. */
  function sleepAboard(nodded) {
    const b = live(on).b;
    if (!nodded) {
      if (!b.anchor) { msg('Drop the anchor first (F), or you will wake up somewhere else.', 'warn', 5); return; }
      if (state.hour < tune.campFromHour) { msg('Too early to turn in.', '', 3); return; }
    } else if (!b.anchor) { const p = Boats.point(b, 0, 0, b.d.L * 0.48); b.anchor = { x: p.x, z: p.z, rode: Boats.rode(Math.min(b.depth, tune.boatAnchorMax), tune) }; }
    leaveTroll(); b.u = b.v = 0; b.thr = 0; state.day++; state.hour = nodded ? tune.lateWakeHour : tune.campWakeHour; flags.tired = 0; flags.duskTip = 0; if (!nodded) state.swagNights++; cam.init = false; save();
    events.push({ nightAboard: state.day }); msg('Day ' + state.day + ', ' + fmtHour(state.hour) + '. ' + (nodded ? 'You nodded off at the wheel. At least the anchor held.' : on.kind === 'cab' ? 'A bunk in the cabin, water slapping the hull all night.' : 'A night on the deck with the whole sky overhead.'), nodded ? 'warn' : '', 8);
  }

  // ---- Towing --------------------------------------------------------------------------------------------------------------------
  const towing = () => fleet.find(r => r.tr && r.tr.hitched) || null;
  const _v = new THREE.Vector3(), _f = new THREE.Vector3(), towF = { f: new THREE.Vector3(), at: new THREE.Vector3() }, ball = { x: 0, y: 0, z: 0 }, near = [];
  /** The tow ball in the world, and where it is on the body. */
  function ballAt() {
    const d = car.d, up = d.liftH + (d.r - d.shape.tyreR0) - d.cgH; towF.at.set(0, 0.46 + up, -(d.v.dims.length / 2 + 0.1) - d.cgZ);
    _v.copy(towF.at).applyQuaternion(car.quat); ball.x = car.pos.x + _v.x; ball.y = car.pos.y + _v.y; ball.z = car.pos.z + _v.z; return ball;
  }
  function straighten(r, yaw = Vehicle.yawOf(car)) { const t = live(r).t; ballAt(); t.yaw = yaw; t.x = ball.x - Math.sin(yaw) * t.len; t.z = ball.z - Math.cos(yaw) * t.len; t.v = t.a = 0; t.hx = ball.x; t.hz = ball.z; t.block = null; }
  function stepTow(dt) {
    const r = towing(); if (!r) { car.towF = null; return; }
    const L = live(r), t = L.t, b = ballAt();
    if (Math.hypot(b.x - t.hx, b.z - t.hz) > 6) straighten(r);   // a tow, a trip or a new day put the wagon somewhere else
    t.hx = b.x; t.hz = b.z; Boats.follow(t, b.x, b.z, Vehicle.yawOf(car));
    const s = Math.sin(t.yaw), c = Math.cos(t.yaw), v = car.vel.x * s + car.vel.z * c, a = (v - t.v) / dt; t.v = v; t.a += (cl(a, -12, 12) - t.a) * Math.min(1, dt / 0.25);
    if (!(t.n++ % 6)) {
      const q = World.sample(t.x, t.z), ground = q.h; t.water = Math.max(0, World.waterAt(t.x, t.z) - ground); t.soft = q.surf === 'sand' || q.surf === 'mud' || q.surf === 'wetsand' ? 1 : q.surf === 'bitumen' || q.surf === 'ramp' ? 0 : 0.3; t.slope = (b.y - 0.46 - ground) / t.len;
      // a tree, a post or a wall it has caught on
      t.block = null; World.collidersNear(t.x, t.z, near); const R = L.def.beam * 0.42 + 0.1;
      for (const k of near.concat(extraColliders)) if (k.kind !== 'stone' && k.kind !== 'boat') { const dx = t.x - k.x, dz = t.z - k.z, D = Math.hypot(dx, dz); if (D < R + k.r && D > 0.01) { t.block = { x: dx / D, z: dz / D }; if (!seen.caught && Math.abs(v) > 0.5) { seen.caught = 1; msg('The trailer has caught on something. Go back the way you came and swing wider.', 'warn', 6); } break; } }
      if (!t.block) seen.caught = 0;
    }
    const kg = t.kg + (r.at === 'trailer' ? L.b.d.dry + r.fuel * 0.74 : 0), F = Boats.towPull(kg, t.a, t.slope, v, t.soft, t.water, tune);
    towF.f.set(s * F, -kg * 0.07 * G, c * F);
    if (t.block) { const vn = car.vel.x * t.block.x + car.vel.z * t.block.z; if (vn < 0) { const k = Math.min(-vn * 26000, car.d.mass * 22); towF.f.x += t.block.x * k; towF.f.z += t.block.z * k; } }
    if (t.jack && car.fwdSpeed < -0.2) { towF.f.x -= Math.sin(Vehicle.yawOf(car)) * car.fwdSpeed * 9000; towF.f.z -= Math.cos(Vehicle.yawOf(car)) * car.fwdSpeed * 9000; if (!seen.jack) { seen.jack = 1; msg('Folded right up. Pull forward to straighten it out.', 'warn', 5); } } else if (!t.jack) seen.jack = 0;
    car.towF = towF;
  }
  const ped = { up: 0, down: 0 };
  /** The pedals while backing a trailer: walking pace, and a foot on the brake once it is in deep enough (backHelp). */
  function pedals(up, down) {
    ped.up = up; ped.down = down; const r = towing(); if (!r || !tune.backHelp || !(car.gear < 0) || up > 0.1) return ped;
    const v = -car.fwdSpeed * 3.6, over = v - tune.backMaxKmh, w = live(r).t.water, deep = w > tune.launchDepth + 0.25 && (r.at === 'trailer' || inReach(r));
    ped.down = down * cl(-over / 2, 0, 1); if (over > 0) ped.up = Math.min(0.7, over / 6);
    if (deep && down > 0.1) { ped.down = 0; ped.up = v > 0.3 ? 0.8 : 0.3; if (!seen.deep) { seen.deep = 1; msg('Far enough: her wheels are under. ' + (r.at === 'trailer' ? 'Press Enter to float her off.' : 'Press Enter to winch her on.'), '', 5); } } else if (w < 0.05) seen.deep = 0;
    return ped;
  }
  const NO_TAIL = { back: 0, up: 0 }, tailOut = { back: 0, up: 0 };
  /** How much further back and higher the chase camera has to stand for what is behind the car. */
  function tail() {
    const r = towing(); if (!r) return NO_TAIL; const L = live(r), full = r.at === 'trailer';
    tailOut.back = L.tow.len + L.def.len * (full ? 0.45 : 0.2); tailOut.up = full ? tune.towCamUp * L.def.len / 5.9 : tune.towCamUp * 0.3; return tailOut;
  }
  /** The wheel for the car while towing: backing up, you steer the trailer and the wagon works out the rest. */
  function steer(want) {
    const r = towing(); if (!r || !tune.backHelp || !(car.gear < 0 || car.fwdSpeed < -0.3)) return want;
    return Boats.backSteer(live(r).t, want, car.d.v.wheelbase, tune.steerMaxDeg * Math.PI / 180);
  }
  const couplingOf = r => { const t = live(r).t; return { x: t.x + Math.sin(t.yaw) * t.len, z: t.z + Math.cos(t.yaw) * t.len }; };
  function hitch(r) {
    const t = live(r).t; ballAt(); const yaw = Math.atan2(ball.x - t.x, ball.z - t.z), mine = Vehicle.yawOf(car); r.tr.hitched = true; setCols(r, false);
    straighten(r, Math.abs(Boats.wrap(yaw - mine)) < 0.6 ? yaw : mine); Sound.clang(); events.push({ hitched: r.id });
    msg('Hitched up, chains on, lights working. ' + (seen.back ? '' : 'Backing up: steer the way you want the trailer to go.'), '', 8); seen.back = 1; save();
  }
  function unhitch(r) { r.tr.hitched = false; car.towF = null; keep(r); setCols(r, true); Sound.thunk(); events.push({ unhitched: r.id }); msg('Trailer off, jockey wheel down.', '', 4); save(); }
  /** The trailer's wheels: how deep they are in the water. */
  const wheelsIn = r => depthAt(live(r).t.x, live(r).t.z);
  function launch(r) {
    const L = live(r), t = L.t, b = L.b, s = Math.sin(t.yaw), c = Math.cos(t.yaw); Boats.rebuild(b);
    if (nearPindan(t.x, t.z, 60) && freeBerth(r)) { berthIt(r, freeBerth(r)); msg(short(r) + ' floats off. Trev walks her round to the jetty for you: park the rig, then step aboard.', '', 9); }
    else {
      const need = Boats.draft(b) + 0.3; let d = L.def.len * 0.6; while (d < 60 && depthAt(t.x - s * d, t.z - c * d) < need) d += 0.5;
      if (d >= 60) { msg('Too shallow to float her here. Try a steeper beach or a ramp.', 'warn', 5); return; }
      Object.assign(b, { x: t.x - s * d, z: t.z - c * d, yaw: Boats.wrap(t.yaw + Math.PI), y: -Boats.draft(b), pitch: 0, roll: 0, u: 0, v: 0, r: 0, w: 0, thr: 0 }); b.anchor = { x: b.x, z: b.z, rode: 3 }; r.at = 'water'; r.berth = null; L.prev = null;
      const p = dryNear(b, 40) || { x: car.pos.x, z: car.pos.z }; r.home = { x: b.x, z: b.z, yaw: b.yaw, px: p.x, pz: p.z }; keep(r);
      msg(short(r) + ' is off the trailer and holding at the edge. Park the rig up the beach, then wade out to her.', '', 9);
    }
    Sound.splash(); splashAt(t.x - s * 3, t.z - c * 3, 14, 1.6); events.push({ launched: r.id }); Quests.note({ ev: 'launched' }); save();
  }
  /** Whether a boat is close enough to winch on: near the trailer, or on the jetty while you are on the ramp. */
  const inReach = r => { const t = live(r).t, b = live(r).b; return Math.hypot(b.x - t.x, b.z - t.z) < tune.loadR || (r.at === 'berth' && nearPindan(t.x, t.z, 60)) || (nearPindan(t.x, t.z, 60) && nearPindan(b.x, b.z, 110)); };
  function load(r) { keep(r); r.at = 'trailer'; r.berth = null; const b = live(r).b; b.anchor = null; b.crew = 0; r.L.prev = null; Sound.clang(); events.push({ loaded: r.id }); Quests.note({ ev: 'loaded' }); msg(short(r) + ' is on, winched tight and tied down. Drive off slowly.', '', 6); save(); }
  function setCols(r, want) {
    const L = r.L; if (!L) return;
    if (L.cols) { for (const k of L.cols) { const i = extraColliders.indexOf(k); if (i >= 0) extraColliders.splice(i, 1); } L.cols = null; }
    if (want && r.tr && !r.tr.hitched) { const t = L.t; L.cols = [-0.25, 0.2].map(k => ({ x: t.x + Math.sin(t.yaw) * k * L.def.len, z: t.z + Math.cos(t.yaw) * k * L.def.len, r: L.def.beam * 0.5, kind: 'boat' })); extraColliders.push(...L.cols); }
  }

  // ---- What Enter does ---------------------------------------------------------------------------------------------------------------
  /** In a boat: { text, act } for the prompt, or null. */
  function helmContext() {
    const r = on, b = live(r).b, slow = b.sog < tune.boatDockKn;
    if (slow && nearPindan(b.x, b.z, 110)) { const q = Boats.berthNear(b.x, b.z, BERTHS.filter(k => k.id !== 'T' || r.hire), takenBerths(r), tune.boatDockR); if (q) return { text: 'tie up at the jetty', act: () => tieUp(q) }; }
    if (slow && (b.depth < tune.boatTouchDepth || b.ground)) { const p = dryNear(b, 14); if (p) return { text: 'step ashore', act: () => ashore(p) }; }
    if (b.sog < tune.boatFishKn && b.depth > 0.8) { const q = r.now || under(b.x, b.z); return { text: 'fish here: ' + WATER[q.habitat] + ', ' + (q.depth < 10 ? q.depth.toFixed(1) : Math.round(q.depth)) + ' m', act: () => { b.thr = 0; startFishing({ yaw: fishYaw(b), edge: 0, habitat: q.habitat, boat: true }); } }; }
    return null;
  }
  /** On foot: a boat to climb into, a trailer to unhook, or the yard. */
  function footContext() {
    let best = null, bd = tune.boatReach;
    for (const r of all()) if (r.at !== 'trailer' && Math.hypot(r.x - person.x, r.z - person.z) < 16) { const d = hullDist(r, person.x, person.z); if (d < bd) { bd = d; best = r; } }
    if (best) return canUse(best) ? { text: 'step aboard ' + (best.hire ? "Trev's tinny" : 'the ' + short(best)), act: () => board(best) } : { text: "Trev's tinny: hire it, " + money(tune.hireDay) + ' for the day', act: () => rent() };
    const h = towing(); if (h) { ballAt(); if (Math.hypot(ball.x - person.x, ball.z - person.z) < 1.7) return { text: 'unhitch the trailer', act: () => unhitch(h) }; }
    return null;
  }
  const inYard = (x, z) => Math.abs(x - (M.x + 71)) < 15 && z > M.z - 24 && z < M.z - 2 || Math.abs(x - (M.x + 67)) < 17 && z > M.z + 8 && z < M.z + 26;
  const yardContext = (x, z) => (inYard(x, z) ? { text: 'Pindan Marine: boats, engines, fuel', act: open } : null);
  /** Stopped in the car: launch, winch on, hitch up, or the yard. */
  function carContext() {
    const h = towing();
    if (h) {
      const w = wheelsIn(h);
      if (h.at === 'trailer') { if (w >= tune.launchDepth) return { text: 'launch the ' + short(h), act: () => launch(h) }; }
      else if (inReach(h)) return w >= tune.launchDepth ? { text: 'winch the ' + short(h) + ' onto the trailer', act: () => load(h) } : null;
    } else {
      ballAt(); let best = null, bd = tune.hitchR;
      for (const r of fleet) if (r.tr) { const k = couplingOf(r), d = Math.hypot(k.x - ball.x, k.z - ball.z); if (d < bd) { bd = d; best = r; } }
      if (best) return { text: 'hitch up the ' + short(best) + (best.at === 'trailer' ? '' : ' trailer'), act: () => { if (Dirt.racked) msg('The bike rack is in the way: lift the bike off first.', 'warn', 5); else hitch(best); } };
    }
    return yardContext(car.pos.x, car.pos.z);
  }
  /** The keys at the wheel. */
  function keys() {
    if (pressed('KeyF')) anchor(); if (pressed('KeyT')) trollToggle(); if (pressed('KeyZ')) sleepAboard(); if (pressed('KeyK')) rescueKey();
  }
  function rent() {
    if (state.cash < tune.hireDay) { msg('The tinny is ' + money(tune.hireDay) + ' for the day. Come back with a bit more cash.', 'warn', 5); return; }
    state.cash -= Math.round(tune.hireDay); lendTinny(); msg('She is yours for the day, fuelled up. Bring her back to the jetty.', '', 6); Sound.click(); events.push({ hired: 1 });
  }
  function lendTinny() { lend = state.day; if (hire.L) { hire.L.b.fuel = DEFS.tin.tank; hire.L.b.hull = hire.L.b.motor = 100; keep(hire); } hire.fuel = DEFS.tin.tank; hire.hull = hire.motor = 100; }

  // ---- Trev's yard ------------------------------------------------------------------------------------------------------------------------
  let shop = null, shopT = 0, look = null;   // look: the boat the yard screen's camera is on
  const loanFor = r => Garage.loanOn(Trade.G, 'boat:' + r.id);
  const where = r => (r.at === 'trailer' ? (r.tr.hitched ? 'on the trailer behind your ' + Trade.shortName(car.build.vehicle || 'brumby') : nearPindan(r.tr.x, r.tr.z) ? 'on its trailer in the yard' : 'on its trailer, parked') : r.at === 'berth' ? 'at the jetty' : nearPindan(r.x, r.z) ? 'on the water by the ramp' : 'anchored away from here');
  function open() {
    for (const r of fleet) keep(r); shop = { tab: fleet.length ? 'mine' : 'new', kind: 'tin', id: fleet.length ? fleet[0].id : 0, paint: {} }; shopT = 0;
    Trade.open({ kind: 'marina', eyebrow: 'Pindan boat ramp', title: 'Pindan Marine', say: fleet.length ? 'Trev wipes his hands. What does she need?' : 'Pick a boat to walk round it.', body, cam: shopCam });
    events.push({ marina: 1 }); Quests.note({ ev: 'marina' });
  }
  const pay = n => { state.cash = Math.round(state.cash - n); };
  function after(t) { Trade.ui.say(t); save(); Trade.render(); }
  function buy(kind, fin) {
    const d = DEFS[kind], q = Garage.financeQuote(d.price, tune), r = newRec(kind, { paint: shop.paint[kind] || d.colours[0], at: 'trailer', fuel: Math.round(d.tank * 0.5) });
    pay(fin ? q.deposit : d.price); if (fin) Trade.G.loans.push({ on: 'boat:' + r.id, name: d.name, left: q.total, daily: q.daily, own: q.total > 0 ? q.principal / q.total : 1 });
    fleet.push(r); yardIt(r); state.hour += tune.dealHours; Sound.clang(); events.push({ boughtBoat: kind, cash: state.cash }); Quests.note({ ev: 'boughtBoat', what: kind });
    shop.tab = 'mine'; shop.id = r.id; after('She is yours. She is on her trailer in the yard, by the top of the ramp. Pull up in front of it to hitch on.');
  }
  function sell(r) {
    const v = Boats.value(DEFS[r.kind], ENG, OPTS, r, tune), l = loanFor(r), net = v - Garage.payout(l); if (net < 0 && -net > state.cash) { Trade.ui.say('You owe more on her than you have.'); return; }
    pay(-net); if (l) Trade.G.loans.splice(Trade.G.loans.indexOf(l), 1); if (r.tr && r.tr.hitched) car.towF = null; drop(r); fleet.splice(fleet.indexOf(r), 1); events.push({ soldBoat: r.kind, price: v }); shop.id = fleet.length ? fleet[0].id : 0; if (!fleet.length) shop.tab = 'new'; after('Sold for ' + money(v) + (l ? ', the loan paid out.' : '.'));
  }
  const fetchCost = r => { const p = r.at === 'trailer' ? r.tr : r, d = Math.hypot(p.x - M.x, p.z - M.z); return d < 420 ? 0 : Math.round((tune.boatTruck + Math.max(0, d / 1000 - 4) * tune.boatTruckKm) / 5) * 5; };
  function moveTo(r, to) {
    const cost = fetchCost(r); pay(cost); keep(r);
    if (r.tr && r.tr.hitched && (to === 'trailer' || r.at === 'trailer')) { r.tr.hitched = false; car.towF = null; }
    if (to === 'berth') { if (r.at === 'trailer' || cost) yardIt(r); berthIt(r, freeBerth(r)); } else { r.at = 'trailer'; r.berth = null; if (r.L) { r.L.b.anchor = null; r.L.prev = null; } yardIt(r); }
    state.hour += 0.25; Sound.thunk(); events.push({ movedBoat: to, cost }); after(to === 'berth' ? 'She is tied up at the jetty, ready to go.' : 'She is on her trailer by the top of the ramp.');
  }
  function fit(r, fn, cost, t) { keep(r); pay(cost); fn(); if (r.L) { for (const k of ['fuel', 'hull', 'motor']) r.L.b[k] = r[k]; r.L.b.running = true; refit(r); } Sound.weld(); events.push({ boatWork: t, cost }); after(t); }
  function body() {
    const { btn, sheet, spec, swatch } = Trade.ui; let h = '';
    const tab = (id, nm, px) => btn({ nm, px, on: shop.tab === id, car: true, act: () => { shop.tab = id; shopT = 0; orbit.yaw = 0; Trade.render(); } });
    if (fleet.length) h += tab('mine', 'Your boats', fleet.length); h += tab('new', 'Boats for sale', ''); h += tab('hire', "Hire Trev's tinny", lend >= state.day ? 'yours today' : money(tune.hireDay));
    if (shop.tab === 'new') {
      h += '<h3>IN THE YARD</h3>';
      for (const k of Object.keys(DEFS)) { const d = DEFS[k]; h += btn({ nm: swatch(shop.paint[k] || d.colours[0]) + d.name, px: money(d.price), fx: d.kind + ', ' + ENG[d.engine].hp + ' hp', car: true, on: shop.kind === k, act: () => { shop.kind = k; shopT = 0; orbit.yaw = 0; Trade.render(); } }); }
      const d = DEFS[shop.kind], e = ENG[d.engine], q = Garage.financeQuote(d.price, tune), full = fleet.length >= MAX_FLEET, s = Boats.derive(d, ENG, {});
      h += spec(d.name, [['Length', d.len.toFixed(1) + ' m, ' + d.beam.toFixed(2) + ' m beam'], ['Engine', e.name + ', ' + e.hp + ' hp'], ['Top speed', Math.round(s.u1 * KN) + ' knots'], ['Weight', Math.round(s.dry + trailerKg(d)).toLocaleString('en-AU') + ' kg on the trailer'], ['Fuel', d.tank + ' L, ' + e.lph + ' L an hour flat out'], ['Ice box', d.box + ' kg']], d.blurb + ' Fictional boat; every figure and price is simulated.');
      { const L = d.colours, c = shop.paint[shop.kind] || L[0], nx = L[(L.indexOf(c) + 1) % L.length]; h += btn({ nm: 'Hull colour', px: L.map(q => '<i class="sw" style="background:' + q + (q === c ? ';box-shadow:0 0 0 2px #fff' : ';opacity:.45') + '"></i>').join(''), fx: 'Press for the next one.', act: () => { shop.paint[shop.kind] = nx; showroom(shop.kind); Trade.render(); } }); }
      h += '<h3>THE DEAL</h3>' + (full ? '<div class="warnline">Three boats is all the yard can look after. Sell one first.</div>' : '');
      h += btn({ nm: 'Buy it, trailer and all', px: money(d.price), can: !full && state.cash >= d.price, two: true, act: () => buy(shop.kind, false) });
      h += btn({ nm: 'Finance it', px: money(q.deposit) + ' now', fx: 'Then ' + money(q.daily) + ' each morning for ' + q.days + ' days.', can: !full && !Trade.G.arrears && state.cash >= q.deposit, two: true, act: () => buy(shop.kind, true) });
    } else if (shop.tab === 'hire') {
      h += spec("Trev's tinny", [['Boat', DEFS.tin.name + ', ' + ENG[hire.engine].hp + ' hp'], ['On board', 'fish-finder, rod holders, anchor'], ['Fuel', 'full tank']], 'She lives at the shore end of the jetty. Good for the bay, the buoy and Turtle Cay on a calm day.');
      h += '<div class="steps">' + (lend >= state.day ? 'She is yours until midnight. Walk out along the jetty and step aboard.' : 'Yours for the day, fuel included. No trailer to back, nothing to buy.') + '</div>';
      if (lend < state.day) h += btn({ nm: 'Hire it for the day', px: money(tune.hireDay), can: state.cash >= tune.hireDay, act: () => { rent(); after('She is yours for the day. Walk out along the jetty and step aboard.'); } });
    } else {
      if (fleet.length > 1) { h += '<h3>YOUR BOATS</h3>'; for (const r of fleet) h += btn({ nm: swatch(r.paint) + r.name, fx: where(r), on: shop.id === r.id, car: true, act: () => { shop.id = r.id; shopT = 0; Trade.render(); } }); }
      const r = byId(shop.id) || fleet[0]; keep(r); const d = DEFS[r.kind], e = ENG[r.engine], s = Boats.derive(d, ENG, { engine: r.engine, load: optKg(r) }), l = loanFor(r), cost = fetchCost(r);
      h += spec(r.name, [['Engine', e.name + ', ' + Math.round(r.hours) + ' hours'], ['Top speed', Math.round(s.u1 * KN) + ' knots'], ['Hull', Math.round(r.hull) + '%'], ['Engine condition', Math.round(r.motor) + '%'], ['Fuel', Math.round(r.fuel) + ' of ' + d.tank + ' L'], ['Ice box', boxKg(r) + ' kg'], ['Where', where(r)]].concat(l ? [['Owing', money(l.left)]] : []), '');
      h += '<h3>GET HER READY</h3>'; const fee = cost ? money(cost) : 'free', far = cost ? 'Trev sends the truck out for her.' : '';
      if (r.at !== 'berth') h += btn({ nm: 'Float her at the jetty', px: fee, fx: far || 'No need to launch her yourself.', can: cost <= state.cash && !!freeBerth(r), act: () => moveTo(r, 'berth') });
      if (r.at !== 'trailer' || !nearPindan(r.tr.x, r.tr.z)) h += btn({ nm: 'Put her on the trailer', px: fee, fx: far || 'By the top of the ramp, ready to hitch.', can: cost <= state.cash, act: () => moveTo(r, 'trailer') });
      const L = Math.floor(d.tank - r.fuel), fc = Math.round(L * tune.boatFuelPrice); if (L > 0) h += btn({ nm: 'Fill the tank', px: money(fc), fx: L + ' L at $' + tune.boatFuelPrice.toFixed(2), can: fc <= state.cash, act: () => fit(r, () => { r.fuel = d.tank; }, fc, 'Full tank.') });
      const rep = Boats.repairCost(d, e, r, tune); if (rep) h += btn({ nm: 'Repair the hull and engine', px: money(rep), fx: 'Hull ' + Math.round(r.hull) + '%, engine ' + Math.round(r.motor) + '%.', can: rep <= state.cash, act: () => fit(r, () => { r.hull = r.motor = 100; }, rep, 'Good as new.') });
      if (!baitLeft('lure')) h += btn({ nm: 'A lure to troll', px: money(tune[BAITS.lure.price]), can: state.cash >= tune[BAITS.lure.price], act: () => { pay(tune[BAITS.lure.price]); kit.bait.lure = 1; after('One lure. Mind the reef.'); } });
      h += '<h3>ENGINE</h3>'; for (const id of d.engines) { const g = ENG[id], diff = Math.round(g.price - e.price * 0.5), is = id === r.engine; h += btn({ nm: g.name, px: is ? 'fitted' : diff >= 0 ? money(diff) : 'free', fx: g.hp + ' hp, ' + Math.round(Boats.derive(d, ENG, { engine: id }).u1 * KN) + ' knots, ' + g.kg + ' kg' + (is ? '' : '. Your old one traded in.'), on: is, can: !is && Math.max(0, diff) <= state.cash, two: true, act: () => fit(r, () => { r.engine = id; r.motor = 100; r.hours = 0; }, Math.max(0, diff), g.name + ' bolted on and run in.') }); }
      h += '<h3>EXTRAS</h3>'; for (const id of Object.keys(OPTS)) { const o = OPTS[id]; if (o.not && o.not.includes(r.kind)) continue; h += btn({ nm: o.name, px: r.opts[id] ? 'fitted' : money(o.price), fx: o.fx, on: !!r.opts[id], can: !r.opts[id] && o.price <= state.cash, act: () => fit(r, () => { r.opts[id] = true; }, o.price, o.name + ' fitted.') }); }
      for (const c of d.colours) if (c !== r.paint) h += btn({ nm: swatch(c) + 'Repaint her this colour', px: money(tune.boatPaint), can: tune.boatPaint <= state.cash, act: () => fit(r, () => { r.paint = c; }, tune.boatPaint, 'Fresh paint, and her name back on.') });
      const v = Boats.value(d, ENG, OPTS, r, tune); h += '<h3>MOVING ON</h3>' + btn({ nm: 'Sell her to Trev', px: money(v - Garage.payout(l)), fx: l ? money(v) + ', less the ' + money(Garage.payout(l)) + ' owing.' : '', two: true, act: () => sell(r) });
    }
    return h;
  }
  /** Where the yard screen looks: the boat you are talking about. */
  function shopCam(dt) {
    shopT += dt; let x, z, yaw, len = 5.9, y;
    if (shop.tab === 'new') { const s = SHOW[shop.kind]; x = M.x + s[0]; z = s[1]; yaw = s[2]; len = DEFS[shop.kind].len; y = M.yard.h + 0.5; }
    else { const r = shop.tab === 'hire' ? hire : byId(shop.id) || fleet[0], L = live(r); len = L.def.len; if (r.at === 'trailer') { x = L.t.x; z = L.t.z; yaw = L.t.yaw; y = World.height(x, z) + 0.4; } else { x = L.b.x; z = L.b.z; yaw = L.b.yaw; y = Math.max(0, L.b.y); if (!nearPindan(x, z)) { x = M.x + 72; z = M.z - 14; y = M.yard.h; yaw = 0; len = 14; } } }
    look = { x, y, z };
    const wet = shop.tab !== 'new' && y < 1, off = !wet ? 0.7 : Math.cos(yaw + 0.95) * (z - J.z) > 0 ? 0.95 : -0.95;   // a boat at the jetty: from over the water
    return { x, z, y, a: yaw + off + Math.sin(shopT * 0.22) * 0.25, r: len * 0.85 + 3.6, up: 2.3 + len * 0.1, look: 0.75 };
  }

  // ---- What you see: the marina ------------------------------------------------------------------------------------------------------------
  const SHOW = { tin: [55, 1037.5, Math.PI + 0.3], con: [65.5, 1038, Math.PI + 0.3], cab: [77, 1038.5, Math.PI + 0.3] };
  let yard = null; const show = {}, buoys = [];
  const tex = (w, h, rx, ry, draw) => { const t = Hulls.canvas(w, h, draw); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t; };
  function noiseOver(g, w, h, n, a) { for (let i = 0; i < n; i++) { const v = wxRand(); g.fillStyle = 'rgba(' + (v > 0.5 ? '255,255,255,' : '20,14,8,') + (a * wxRand()).toFixed(3) + ')'; g.fillRect(wxRand() * w, wxRand() * h, 1 + wxRand() * 3, 1 + wxRand() * 3); } }
  /** A box whose texture runs by the metre: k metres to a repeat on every face. */
  function mBox(w, h, d, k) { const g = new THREE.BoxGeometry(w, h, d), U = g.attributes.uv, S = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const q = f * 4 + i; U.setXY(q, U.getX(q) * S[f][0] / k, U.getY(q) * S[f][1] / k); } return g; }
  const signMat = (w, h, draw) => new THREE.MeshStandardMaterial({ map: Hulls.canvas(w, h, draw), roughness: 0.6 });
  function text(g, t, x, y, max, px, weight = '900') { let s = px; do { g.font = weight + ' ' + s + 'px Arial, Helvetica, sans-serif'; s -= 2; } while (g.measureText(t).width > max && s > 8); g.fillText(t, x, y); }
  /** The ground works, the jetty, the shed and the breakwater: once, with the world. */
  function init() {
    const std = (c, r, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r }, o)), B = Hulls.Bag(), hm = Hulls.mats(), U = u => u, W = z => z - M.z, gy = (u, z) => World.height(M.x + u, z);
    const concrete = std('#ffffff', 0.92, { map: tex(256, 256, 1, 1, (g, w, h) => { g.fillStyle = '#a9a294'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { g.fillStyle = 'rgba(40,34,28,0.35)'; g.fillRect(0, y, w, 4); g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(0, y + 4, w, 2); } noiseOver(g, w, h, 1500, 0.16); }) });
    const plain = std('#b3ab9c', 0.92), planks = std('#ffffff', 0.86, { map: tex(256, 256, 1, 1, (g, w, h) => { for (let k = 0; k < 8; k++) { const v = 118 + wxRand() * 40; g.fillStyle = 'rgb(' + (v + 16) + ',' + (v + 2) + ',' + (v - 16) + ')'; g.fillRect(k * 32, 0, 32, h); g.fillStyle = 'rgba(20,14,10,0.75)'; g.fillRect(k * 32, 0, 3, h); for (const q of [24, 232]) { g.fillStyle = 'rgba(30,26,24,0.6)'; g.fillRect(k * 32 + 14, q, 4, 4); } } noiseOver(g, w, h, 1600, 0.14); }) });
    const ribs = (c, n) => std('#ffffff', 0.55, { metalness: 0.12, map: tex(128, 64, 1, 1, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); for (let k = 0; k < n; k++) { const x = k * w / n, q = g.createLinearGradient(x, 0, x + w / n, 0); q.addColorStop(0, 'rgba(0,0,0,0.28)'); q.addColorStop(0.3, 'rgba(255,255,255,0.12)'); q.addColorStop(0.7, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(0,0,0,0.28)'); g.fillStyle = q; g.fillRect(x, 0, w / n, h); } }) });
    const wall = ribs('#35596b', 5), roof = ribs('#d8d2c2', 5), door = ribs('#c9c4b6', 3), pile = std('#6e5a45', 0.95), dark = std('#15181a', 0.9), white = std('#ece8dd', 0.6), timber = std('#8a6f52', 0.85), blue = std('#1f6f8a', 0.6);
    // the ramp: grooved concrete down into the water, with kerbs
    const R = M.ramp, rs = []; for (let u = R.up + 1; u >= -R.down; u -= 1) rs.push(u); const hw = R.hw;
    B.add(concrete, Hulls.strip(t => { const u = mix(R.up + 1, -R.down, t); return [u, gy(u, M.z - hw) + 0.035, -hw]; }, t => { const u = mix(R.up + 1, -R.down, t); return [u, gy(u, M.z + hw) + 0.035, hw]; }, rs.length, 6, (t, v) => [v * 3, t * (R.up + R.down) / 2.6]));
    for (const s of [1, -1]) B.tube(plain, rs.filter((u, i) => i % 6 === 0 || i === rs.length - 1).map(u => [u, gy(u, M.z + s * hw) + 0.06, s * (hw + 0.1)]), 0.16, { n: 40, seg: 6 });
    // the jetty: a planked deck on piles, a rubber edge, cleats and a ladder at each berth
    const x0 = DECK_U, x1 = -46, jl = x0 - x1, jz = W(J.z); B.add(planks, mBox(jl, 0.1, J.hw * 2, 2.2), { x: (x0 + x1) / 2, y: J.top - 0.05, z: jz });
    for (const s of [1, -1]) { B.box(timber, jl, 0.22, 0.09, (x0 + x1) / 2, J.top - 0.19, jz + s * (J.hw - 0.16)); B.box(hm.rubber, jl - 8, 0.12, 0.05, (x0 + x1) / 2 - 4, J.top - 0.3, jz + s * (J.hw + 0.02)); }
    for (let u = x0 - 4; u >= x1; u -= 5.3) for (const s of [1, -1]) { const g = Math.min(-0.2, gy(u, J.z + s * J.hw)) - 0.6, up = J.top + (Math.abs(u - x1) < 2 ? 0.75 : 0.42), h = up - g; B.cyl(pile, 0.13, 0.15, h, u, g + h / 2, jz + s * (J.hw + 0.12)); B.cyl(white, 0.15, 0.15, 0.05, u, up + 0.02, jz + s * (J.hw + 0.12)); B.box(timber, 0.12, 0.2, J.hw * 2 + 0.3, u, J.top - 0.28, jz); }
    for (const q of BERTHS) { for (const e of [-2.4, 2.4]) { B.box(hm.steel, 0.3, 0.05, 0.05, q.u + e, J.top + 0.1, jz + q.side * (J.hw - 0.18)); B.cyl(hm.steel, 0.025, 0.025, 0.1, q.u + e, J.top + 0.05, jz + q.side * (J.hw - 0.18)); } for (const e of [-0.22, 0.22]) B.box(hm.steel, 0.05, 2, 0.05, q.u + 3.6 + e, J.top - 0.75, jz + q.side * (J.hw + 0.06)); for (let k = 0; k < 6; k++) B.box(hm.steel, 0.44, 0.04, 0.05, q.u + 3.6, J.top - 0.05 - k * 0.3, jz + q.side * (J.hw + 0.06)); }
    World.floors.push({ x: M.x + (x0 + x1) / 2, z: J.z, hw: jl / 2, hd: J.hw, top: J.top });
    // light poles down the jetty and over the yard
    const lamps = [[-8, J.z - 1.0], [-28, J.z - 1.0], [-45, J.z - 1.0], [37, M.z - 7.5], [86, M.z - 8]]; for (const [u, z] of lamps) { const y = u < 20 ? J.top : gy(u, z), h = u < 20 ? 3.2 : 5; B.cyl(hm.galv, 0.045, 0.06, h, u, y + h / 2, W(z)); B.box(hm.galv, 0.5, 0.05, 0.12, u, y + h, W(z) + 0.2); B.box(white, 0.4, 0.03, 0.1, u, y + h - 0.035, W(z) + 0.24); }
    Lamps.setExtra('marina', lamps.map(([u, z]) => ({ x: M.x + u, z: z + 0.24, y: (u < 20 ? J.top + 3.2 : gy(u, z) + 5), kind: 'canopy' })));
    // the shed
    const su = 72, sz = M.z - 25, sw = 16, sd = 9, sh = 4.2, y0 = M.yard.h - 0.05, zf = W(sz) + sd / 2; B.box(plain, sw + 1, 0.16, sd + 3, su, y0 + 0.04, W(sz) + 1);
    B.add(wall, mBox(sw, sh, 0.12, 1.4), { x: su, y: y0 + sh / 2, z: W(sz) - sd / 2 }); for (const s of [1, -1]) B.add(wall, mBox(0.12, sh, sd, 1.4), { x: su + s * sw / 2, y: y0 + sh / 2, z: W(sz) });
    const face = (a, b, lo, hi, m) => B.add(m, mBox(b - a, hi - lo, 0.12, 1.4), { x: su + (a + b) / 2, y: y0 + (lo + hi) / 2, z: zf }); face(-8, -6.6, 0, sh, wall); face(-2.2, -0.8, 0, sh, wall); face(3.6, 4.4, 0, sh, wall); face(5.4, 8, 0, sh, wall); face(-6.6, -2.2, 3.3, sh, wall); face(-0.8, 3.6, 3.3, sh, wall); face(4.4, 5.4, 2.15, sh, wall);
    face(-0.8, 3.6, 0, 3.3, door); B.box(blue, 1, 2.15, 0.06, su + 4.9, y0 + 1.07, zf - 0.02); B.box(plain, sw - 0.3, 0.1, sd - 0.3, su, y0 + 0.1, W(sz)); B.box(dark, 4.6, 3.3, 0.05, su - 4.4, y0 + 1.65, zf - 4.2); B.box(door, 4.4, 0.4, 0.2, su - 4.4, y0 + 3.15, zf - 0.15);
    B.box(timber, 3, 0.08, 0.8, su - 4.4, y0 + 1.0, zf - 3.4); B.box(timber, 0.1, 0.95, 0.7, su - 5.8, y0 + 0.5, zf - 3.4); B.box(timber, 0.1, 0.95, 0.7, su - 3, y0 + 0.5, zf - 3.4); B.box(hm.red, 0.9, 1.1, 0.5, su - 6, y0 + 0.65, zf - 1.6);   // a bench and a tool chest inside the open door
    for (const s of [1, -1]) { const L = Math.hypot(sd / 2 + 0.5, 1.5); B.add(roof, mBox(sw + 0.8, 0.08, L, 1.4), { x: su, y: y0 + sh + 0.72, z: W(sz) + s * (sd / 4 + 0.2), rx: s * Math.atan2(1.5, sd / 2 + 0.5) }); }
    for (const s of [1, -1]) { const g = new THREE.Shape(); g.moveTo(-sd / 2, 0); g.lineTo(sd / 2, 0); g.lineTo(0, 1.42); g.closePath(); B.add(wall, new THREE.ExtrudeGeometry(g, { depth: 0.1, bevelEnabled: false }), { x: su + s * sw / 2 - 0.05, y: y0 + sh - 0.02, z: W(sz), ry: Math.PI / 2 }); }
    B.add(signMat(1024, 128, (g, w, h) => { g.fillStyle = '#f3efe4'; g.fillRect(0, 0, w, h); g.fillStyle = '#1f6f8a'; g.fillRect(0, h - 18, w, 18); g.fillStyle = '#c4502e'; g.fillRect(0, h - 26, w, 8); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#173a49'; text(g, 'PINDAN MARINE', w / 2, 54, w - 60, 88); }), new THREE.BoxGeometry(8.6, 1.08, 0.08), { x: su + 0.6, y: y0 + sh - 0.1 + 0.05, z: zf + 0.14 });
    for (const k of [-6, -2, 2, 6]) World.addCollider(M.x + su + k, sz, 3.4, 'building'); for (const k of [-7, 7]) World.addCollider(M.x + su + k, sz + 3, 1.6, 'building');
    // boat hire: a kiosk by the head of the jetty, with a shade sail of an awning
    const ku = 35.5, kz = J.z - 11.5, ky = gy(ku, kz); B.box(plain, 3.6, 0.16, 3.0, ku, ky + 0.04, W(kz)); B.add(wall, mBox(3.1, 2.3, 0.1, 1.4), { x: ku, y: ky + 1.25, z: W(kz) - 1.2 }); for (const s of [1, -1]) B.add(wall, mBox(0.1, 2.3, 2.4, 1.4), { x: ku + s * 1.55, y: ky + 1.25, z: W(kz) });
    B.add(wall, mBox(3.1, 1.0, 0.1, 1.4), { x: ku, y: ky + 0.6, z: W(kz) + 1.2 }); B.box(timber, 3.3, 0.06, 0.5, ku, ky + 1.14, W(kz) + 1.35); B.box(dark, 3, 1.2, 0.04, ku, ky + 1.75, W(kz) - 1.0); B.add(roof, mBox(3.9, 0.07, 3.9, 1.4), { x: ku, y: ky + 2.62, z: W(kz) + 0.45, rx: 0.1 }); for (const s of [1, -1]) B.cyl(hm.galv, 0.04, 0.04, 2.5, ku + s * 1.8, ky + 1.25, W(kz) + 2.25);
    B.add(signMat(512, 96, (g, w, h) => { g.fillStyle = '#c4502e'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; text(g, 'BOAT HIRE', w / 2, h / 2 + 3, w - 40, 76); }), new THREE.BoxGeometry(3.4, 0.6, 0.06), { x: ku, y: ky + 2.5, z: W(kz) + 2.42 });
    for (const [c, k] of [[hm.orange, -1.1], [hm.yellow, -0.7], [hm.orange, -0.3]]) B.box(c, 0.32, 0.5, 0.1, ku + k + 1.6, ky + 1.75, W(kz) - 0.93);   // life jackets on the back wall
    World.addCollider(M.x + ku, kz, 1.9, 'building');
    // the fuel bowser and the ice chest beside the shed
    { const u = 84, z = M.z - 17.5, y = gy(u, z); B.box(plain, 2.6, 0.18, 1.6, u, y + 0.06, W(z)); B.box(hm.red, 0.8, 1.5, 0.5, u, y + 0.9, W(z)); B.box(white, 0.82, 0.45, 0.52, u, y + 1.55, W(z)); B.box(dark, 0.6, 0.26, 0.02, u, y + 1.56, W(z) + 0.27); B.tube(hm.black, [[u + 0.42, y + 1.3, W(z)], [u + 0.7, y + 0.6, W(z) + 0.1], [u + 0.44, y + 0.85, W(z) + 0.1]], 0.025); B.box(white, 1.7, 1.2, 0.9, u - 3.2, y + 0.65, W(z) - 1.2); B.box(blue, 1.72, 0.3, 0.92, u - 3.2, y + 1.0, W(z) - 1.2); World.addCollider(M.x + u, z, 0.7, 'bowser'); World.addCollider(M.x + u - 3.2, z - 1.2, 0.9, 'bowser'); }
    // the sign at the gate, both ways
    { const u = 97, z = M.z - 8.4, y = gy(u, z), m = signMat(768, 384, (g, w, h) => { g.fillStyle = '#17414f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f3efe4'; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f3efe4'; text(g, 'PINDAN BOAT RAMP', w / 2, 96, w - 90, 74); g.fillStyle = '#f0b25a'; text(g, 'PINDAN MARINE', w / 2, 190, w - 200, 50); g.fillStyle = '#cfe0e4'; text(g, 'Sales . Hire . Fuel . Ice', w / 2, 256, w - 200, 38, '700'); text(g, 'Trailer parking on the left', w / 2, 316, w - 200, 32, '600'); });
      for (const s of [1, -1]) B.cyl(timber, 0.09, 0.09, 2.9, u, y + 1.3, W(z) + s * 1.35); B.box(timber, 0.1, 1.6, 3.2, u, y + 1.95, W(z)); for (const s of [1, -1]) B.add(m, new THREE.PlaneGeometry(3.0, 1.5), { x: u + s * 0.056, y: y + 1.95, z: W(z), ry: s * Math.PI / 2 }); World.addCollider(M.x + u, z - 1.35, 0.3, 'post'); World.addCollider(M.x + u, z + 1.35, 0.3, 'post'); }
    // the channel: red to port coming in, green to starboard
    for (const [u, z, top] of POSTS) { const c = top ? hm.starL : hm.portL, g = gy(u, M.z + z) - 0.5, h = 2.9 - g; B.cyl(pile, 0.12, 0.14, h, u, g + h / 2, z); if (top) B.add(c, new THREE.ConeGeometry(0.34, 0.6, 12), { x: u, y: 3.1, z }); else B.cyl(c, 0.27, 0.27, 0.55, u, 3.1, z); }
    yard = B.mesh('marina'); yard.position.set(M.x, 0, M.z); World.root.add(yard);
    // the breakwater: tipped rock, off the south side of the ramp
    const rg = new THREE.IcosahedronGeometry(1, 2), P = rg.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 0.86 + 0.26 * Sea.noise(x * 1.3 + 4, y * 1.3 + z * 2.1) + 0.1 * Math.round(2 * Math.sin(x * 3 + y * 2)) / 2; P.setXYZ(i, x * k, y * k * 0.82, z * k); } rg.computeVertexNormals();
    const list = []; for (let u = 16; u > -56; u -= 1.25) for (const [o, r, up] of [[-1.7, 1.0, 0], [0.1, 1.25, 0.75], [1.8, 1.0, 0]]) { const e = u < -48 ? (u + 48) * 0.5 : 0; list.push([u + (wxRand() - 0.5) * 1.1, 18 + o + e + (wxRand() - 0.5) * 0.7, r * (0.75 + wxRand() * 0.5), up]); }
    const rm = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.96, map: tex(128, 128, 2, 2, (g, w, h) => { g.fillStyle = '#c0a792'; g.fillRect(0, 0, w, h); noiseOver(g, w, h, 2600, 0.24); }) }), im = new THREE.InstancedMesh(rg, rm, list.length), q = new THREE.Quaternion(), E = new THREE.Euler(), m4 = new THREE.Matrix4(), col = new THREE.Color();
    list.forEach(([u, z, r, up], i) => { const g = Math.max(gy(u, M.z + z), -2.2), y = Math.max(g + r * 0.35, -0.55 + up * 1.15 + (up ? 0.3 : 0)); q.setFromEuler(E.set(wxRand() * 6, wxRand() * 6, wxRand() * 6)); m4.compose(_v.set(u, y, z), q, _f.set(r, r, r)); im.setMatrixAt(i, m4); const v = 0.62 + wxRand() * 0.42; im.setColorAt(i, col.setRGB(v, v * (0.9 + wxRand() * 0.08), v * 0.86)); });
    im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); yard.add(im);
    for (const k of markList) if (k.kind !== 'ship') { const g = Hulls.buoy({ fad: k.kind === 'fad' }); g.visible = false; World.root.add(g); buoys.push({ k, g }); }
    makeWake(); hire = newHire(); berthIt(hire, 'T');
  }
  /** The boat of a kind on its stand in the yard, in the colour you are looking at. */
  function showroom(k) {
    const s = SHOW[k], d = DEFS[k], paint = (shop && shop.paint[k]) || d.colours[0]; if (show[k] && show[k].paint === paint) return;
    if (show[k]) show[k].g.removeFromParent();
    const g = new THREE.Group(), tw = Hulls.TOW(d), b = Hulls.build(d, ENG[d.engine], { paint, name: d.name, opts: { holders: true, sounder: true } }), u = b.userData; if (u.leg) u.leg.rotation.x = -0.9; b.position.set(0, tw.keel, tw.off); const box = new THREE.Group(); box.add(b, Hulls.trailer(d));
    const baked = Trade.bake(box); g.add(baked); g.position.set(M.x + s[0], M.yard.h, s[1]); g.rotation.y = s[2]; World.root.add(g); show[k] = { g, paint };
    if (!show[k].cols) for (const z of [-0.3, 0.05, 0.38]) World.addCollider(M.x + s[0] + Math.sin(s[2]) * z * d.len, s[1] + Math.cos(s[2]) * z * d.len, d.beam * 0.5, 'post');
  }

  // ---- What you see: boats, trailers, the wake ------------------------------------------------------------------------------------------------
  const _l = new THREE.Vector3(), _u = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), ax = {};
  function trailerPose(r) {
    const L = r.L, t = L.t, s = Math.sin(t.yaw), c = Math.cos(t.yaw), w = L.def.beam * 0.4, a = World.height(t.x + c * w, t.z - s * w), b = World.height(t.x - c * w, t.z + s * w), y = (a + b) / 2, h = r.tr.hitched ? ballAt() && ball.y - 0.44 : World.height(t.x + s * t.len, t.z + c * t.len) + 0.06;
    _f.set(s * t.len, h - y, c * t.len).normalize(); _l.set(c, 0, -s); _u.crossVectors(_f, _l); L.tp.q.setFromRotationMatrix(_m.makeBasis(_l, _u, _f)); L.tp.q.premultiply(_q.setFromAxisAngle(_f, Math.atan2(a - b, 2 * w))); L.tp.x = t.x; L.tp.y = y; L.tp.z = t.z; return L.tp;
  }
  /** Every frame, before anyone is drawn: boats and trailers where they are, alpha of the way through the step. */
  function draw(dt, alpha) {
    const px = state.onFoot ? person.x : car.pos.x, pz = state.onFoot ? person.z : car.pos.z, night = nightness(state.hour), R = tune.boatViewM; let built = false; holes.length = 0;
    yard.visible = nearPindan(px, pz, 2400);
    if (nearPindan(px, pz, 330)) for (const k of Object.keys(SHOW)) if (!show[k] && !built) { showroom(k); built = true; }
    for (const k of Object.keys(show)) show[k].g.visible = nearPindan(px, pz, 700);
    for (const o of buoys) { const d = Math.hypot(o.k.x - px, o.k.z - pz); o.g.visible = d < R * 1.6; if (!o.g.visible) continue; Sea.at(o.k.x, o.k.z, state.t, 20, _s1); o.g.position.set(o.k.x, _s1.h, o.k.z); _u.set(-_s1.sx * 0.8, 1, -_s1.sz * 0.8).normalize(); o.g.quaternion.setFromUnitVectors(UP, _u); }
    for (const r of all()) {
      const L = live(r), b = L.b, tr = r.at === 'trailer', x = tr ? L.t.x : b.x, z = tr ? L.t.z : b.z, d = Math.hypot(x - px, z - pz), dt2 = r.tr ? Math.hypot(L.t.x - px, L.t.z - pz) : Infinity;
      if (!L.root && d < R && !built) { L.root = Hulls.build(L.def, ENG[r.engine], { paint: r.paint, name: r.hire ? 'Tilly' : r.name, opts: r.opts }); World.root.add(L.root); built = true; }
      if (r.tr && !L.trl && dt2 < R && !built) { L.trl = Hulls.trailer(L.def); World.root.add(L.trl); built = true; setCols(r, true); }
      if (r.tr && L.trl) { L.trl.visible = dt2 < R * 1.1; const p = trailerPose(r); L.trl.position.set(p.x, p.y, p.z); L.trl.quaternion.copy(p.q); }
      if (!L.root) continue; L.root.visible = d < R * 1.1; if (!L.root.visible) continue;
      const P = L.pose, U = L.root.userData;
      if (tr) { const p = L.trl ? L.tp : trailerPose(r); _v.set(0, L.tow.keel, L.tow.off).applyQuaternion(p.q); P.x = p.x + _v.x; P.y = p.y + _v.y; P.z = p.z + _v.z; P.q.copy(p.q); }
      else { const p = L.prev, k = p ? alpha : 1, a = p || b, B = { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k), yaw: a.yaw + Boats.wrap(b.yaw - a.yaw) * k, pitch: mix(a.pitch, b.pitch, k), roll: mix(a.roll, b.roll, k) }; Boats.frame(B, ax); P.q.setFromRotationMatrix(_m.makeBasis(_l.set(ax.lx, ax.ly, ax.lz), _u.set(ax.ux, ax.uy, ax.uz), _f.set(ax.fx, ax.fy, ax.fz))); P.x = B.x; P.y = B.y; P.z = B.z; if (d < 60) { const W = U.L.waterline(surface(P.x, P.z) - P.y, _f.y); if (W.w > 0.03) holes.push({ d, x: P.x - World.origin.x, z: P.z - World.origin.z, yaw: b.yaw, hl: b.d.L * 0.495, hb: W.w, hf: W.f, n: W.n }); } }
      L.root.position.set(P.x, P.y, P.z); L.root.quaternion.copy(P.q);
      // the engine: turned with the wheel, tilted up out of the water when it is not in use
      const tilt = r === on ? 0 : tr || r.at === 'water' ? -0.95 : -0.75; L.tilt = L.tilt === undefined ? tilt : L.tilt + (tilt - L.tilt) * Math.min(1, dt * 2.5);
      if (U.leg) { U.leg.rotation.x = L.tilt; U.leg.rotation.y = -b.steer * 0.5; } if (U.prop) U.prop.rotation.z += dt * (r === on ? b.rpm * 0.02 : 0); if (U.wheel) U.wheel.rotation.z = -b.steer * 2.2;
      if (r === on && U.screen) paintScreen(r, U.screen);
    }
    holes.sort((a, b) => a.d - b.d); ocean.holes(holes); drawWake(); drawLines(); lightUp(night); drawNav(night);
  }
  const holes = [], UP = new THREE.Vector3(0, 1, 0);
  /** You, aboard: on the deck and leaning with the boat, hands on the wheel. */
  function standing(ox, oz) {
    if (!on || !live(on).root) return false; const L = on.L, P = L.pose, helm = stand === helmOf(L) && scene !== 'fish'; _v.set(stand[0], stand[1], stand[2]).applyQuaternion(P.q); person.root.position.set(P.x + _v.x - ox, P.y + _v.y, P.z + _v.z - oz);
    _q.setFromAxisAngle(UP, -L.b.yaw); _u.set(0, 1, 0).applyQuaternion(P.q); _q.setFromUnitVectors(UP, _u.lerp(UP, 0.45).normalize()); person.root.quaternion.setFromAxisAngle(UP, person.yaw).premultiply(_q);
    person.root.visible = !(cam.bonnet && helm && scene === 'play' && Math.abs(orbit.yaw) < 0.01);
    if (person.ch) {
      Chars.move(person.ch, 0, animDt, tune.walkSpeed); Chars.update(person.ch, animDt); const w = L.root.userData.wheel;
      if (helm && w && person.root.visible) { person.root.updateMatrixWorld(true); w.updateWorldMatrix(true, false); _l.set(-0.17, 0.05, 0).applyQuaternion(P.q); w.getWorldPosition(_f); _hR.copy(_f).add(_v.set(-0.17, 0.04, 0).applyQuaternion(P.q)); _hL.copy(_f).add(_v.set(0.17, 0.04, 0).applyQuaternion(P.q)); Chars.holdRod(person.ch, _hR, _hL); }
    }
    return true;
  }
  const _hR = new THREE.Vector3(), _hL = new THREE.Vector3(), _c = new THREE.Vector3(), _t = new THREE.Vector3();
  /** The camera at the wheel: behind and above, or through your own eyes. Returns false to leave it to the game (fishing). */
  function camera_(dt, ox, oz) {
    if (!on || scene === 'fish' || !live(on).root) return false; const L = on.L, b = L.b, P = L.pose, d = L.def;
    if (cam.bonnet && !orbit.dragging && Math.abs(orbit.yaw) < 0.01) {
      const h = helmOf(L); _c.set(h[0], h[1] + 1.58, h[2] + 0.06).applyQuaternion(P.q); camera.position.set(P.x + _c.x - ox, P.y + _c.y, P.z + _c.z - oz); _t.set(0, -0.07, 1).applyQuaternion(P.q); _t.y *= 0.55; if (camera.fov !== 66) { camera.fov = 66; camera.updateProjectionMatrix(); } camera.lookAt(_c.copy(camera.position).add(_t)); cam.init = false; return true;
    }
    if (camera.fov !== 62) { camera.fov = 62; camera.updateProjectionMatrix(); }
    const yaw = b.yaw + orbit.yaw, r = d.len * 0.5 + tune.boatCamDist + Math.min(3, Math.abs(b.u) * 0.12), up = tune.boatCamHeight + d.len * 0.13 + orbit.pitch * 6;
    _c.set(P.x - ox - Math.sin(yaw) * r * Math.cos(orbit.pitch), Math.max(0, P.y) * 0.5 + up, P.z - oz - Math.cos(yaw) * r * Math.cos(orbit.pitch)); const g = Math.max(World.height(_c.x + ox, _c.z + oz), surface(_c.x + ox, _c.z + oz)) + 0.7; if (_c.y < g) _c.y = g;
    if (!cam.init) { cam.pos.copy(_c); cam.init = true; } cam.pos.lerp(_c, 1 - Math.exp(-dt * tune.camLag)); camera.position.copy(cam.pos); cam.look.set(P.x - ox + Math.sin(yaw) * 1.6, P.y * 0.4 + 1.25, P.z - oz + Math.cos(yaw) * 1.6); camera.lookAt(cam.look);
    if (!orbit.dragging) { orbit.idle += dt; if (orbit.idle > 2.5) { orbit.yaw *= 1 - Math.min(1, dt * 1.5); orbit.pitch *= 1 - Math.min(1, dt * 1.5); } } orbit.yaw -= pad.ox * dt * 2; orbit.pitch = cl(orbit.pitch + pad.oy * dt, -0.3, 0.9); if (pad.ox || pad.oy) orbit.idle = 0; return true;
  }
  /** The light bar borrows the car's two headlight beams while you are aboard, so the scene never has more lights in it. */
  function lightUp(night) {
    const L = on && live(on).root ? on.L : null, bar = L && on.lights && on.opts.lights && L.root.userData.lamps[0];
    for (const q of rig.beams || []) {
      const deck = q.sx < 0, m = L && L.root.userData.nav[2];   // one beam is the deck light under the masthead, the other the light bar
      if (L && on.lights && night > 0.02 && (deck || bar)) {
        if (q.s.parent !== L.root) L.root.add(q.s, q.tgt); q.lent = 1;
        if (deck) { q.s.position.set(0, m[1] + 0.5, m[2]); q.tgt.position.set(0, 0, m[2] + (L.def.draw === 'tinny' ? 1.6 : -0.7)); q.s.angle = 1.15; q.s.intensity = tune.boatDeckLight * night; }
        else { q.s.position.set(0, bar[1], bar[2]); q.tgt.position.set(0, -1.2, bar[2] + 24); q.s.angle = 0.6; q.s.intensity = tune.boatLight * night; }
      } else if (q.lent) { if (L) q.s.intensity = 0; else { rig.bodyG.add(q.s, q.tgt); q.s.angle = 0.42; q.lent = 0; fitBeams(); } }
    }
  }
  /** Her running lights after dark: red to port, green to starboard, white over all, as soft glows. */
  let nav = null;
  function drawNav(night) {
    const L = on && live(on).root && on.lights && night > 0.05 ? on.L : null;
    if (!nav) { if (!L) return; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), k = g.createRadialGradient(32, 32, 1, 32, 32, 32); k.addColorStop(0, 'rgba(255,255,255,1)'); k.addColorStop(0.12, 'rgba(255,255,255,0.6)'); k.addColorStop(0.4, 'rgba(255,255,255,0.12)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(0, 0, 64, 64);
      const map = new THREE.CanvasTexture(c); nav = ['#ff3a28', '#25e070', '#fff2d2'].map((col, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: col, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); s.scale.setScalar(i === 2 ? 1.3 : 0.8); s.renderOrder = 6; World.root.add(s); return s; }); }
    nav.forEach((s, i) => { s.visible = !!L; if (!L) return; const q = L.root.userData.nav[i]; s.position.set(q[0], q[1], q[2]).applyQuaternion(L.pose.q); s.position.x += L.pose.x; s.position.y += L.pose.y; s.position.z += L.pose.z; s.material.opacity = Math.min(1, night * 1.4); });
  }
  /** How far the fishing camera swings off the line of the cast, so the roof of a bigger boat never stands between you and the rod (rad). */
  function fishView() { const rel = Boats.wrap(person.camYaw - live(on).b.yaw); return -Math.sign(rel || 1) * (on.L.def.draw === 'tinny' ? 0.12 : 0.27) * Math.abs(rel); }
  /** The GPS chart's picture of the seabed round the boat: pale over the shallows, dark where it is deep, brown on the reef. Null until it is read. */
  const TINT = [[-9, 176, 92, 58], [-3, 206, 170, 120], [0, 232, 214, 172], [0.05, 150, 214, 214], [2, 96, 184, 200], [6, 52, 138, 174], [14, 30, 98, 140], [40, 18, 66, 104]], REEF = [122, 98, 62];
  /** Writes the colour of so much water over so much reef into an image's bytes at o. */
  function tint(D, o, d, reef) { const r = cl(reef, 0, 1) * 0.75 * (d > 0.2 ? 1 : 0); let k = 1; while (k < TINT.length - 1 && d > TINT[k][0]) k++; const a = TINT[k - 1], b = TINT[k], t = cl((d - a[0]) / (b[0] - a[0]), 0, 1); for (let j = 0; j < 3; j++) D[o + j] = mix(mix(a[j + 1], b[j + 1], t), REEF[j], r); D[o + 3] = 255; }
  let sheet = null; const SN = 256, SPAN = 4096;
  /** The sea on the coast map: the seabed west of the beach, in a 4 km window whose west edge is x0. Fills in a few rows a frame, for ms at a time. */
  function seaMap(x0, ms) {
    if (!sheet) { const c = document.createElement('canvas'); c.width = c.height = SN; sheet = { c, g: c.getContext('2d'), x0: NaN, row: 0 }; sheet.line = sheet.g.createImageData(SN, 1); }
    if (Math.abs(sheet.x0 - x0) > 0.5 || sheet.x0 !== sheet.x0) { sheet.x0 = x0; sheet.row = 0; sheet.g.clearRect(0, 0, SN, SN); }
    const t0 = performance.now(), D = sheet.line.data, q = SPAN / SN;
    while (sheet.row < SN && performance.now() - t0 < ms) {
      const j = sheet.row++, z = -SPAN / 2 + (j + 0.5) * q, edge = World.coastX(z) + 8; D.fill(0);
      for (let i = 0; i < SN; i++) { const x = x0 + (i + 0.5) * q; if (x > edge) break; const d = -World.height(x, z); tint(D, i * 4, d, d > 0.8 ? World.reefAt(x, z, d) : 0); }
      sheet.g.putImageData(sheet.line, 0, j);
    }
    return sheet.c;
  }
  let paper = null;
  function chart() {
    const C = ocean.chart; if (!C) return null; if (paper && paper.a === C.a && paper.x === C.x && paper.z === C.z) return paper;
    if (!paper) { const c = document.createElement('canvas'); c.width = c.height = C.n; paper = { c, g: c.getContext('2d') }; paper.img = paper.g.createImageData(C.n, C.n); }
    const D = paper.img.data, F = THREE.DataUtils.fromHalfFloat;
    for (let i = 0; i < C.n * C.n; i++) tint(D, i * 4, F(C.a[i * 2]), F(C.a[i * 2 + 1]));
    paper.g.putImageData(paper.img, 0, 0); paper.a = C.a; paper.x = C.x; paper.z = C.z; paper.span = C.span; return paper;
  }
  /** Out past the beach on this coast, aboard or standing on the cay. */
  const offshore = () => person.x < M.x - 160 && Math.abs(person.z - M.z) < 6000 && World.coastX(person.z) - person.x > 150;
  /** Within so many metres of the marina, out on the water. */
  const near2 = m => !!on && Math.hypot(live(on).b.x - M.x, live(on).b.z - M.z) < m;
  function fitBeams() { rig.key = ''; fitRig(); }

  const WN = 58, WC = 7, WA = [0, 0.75, 0.3, 0.85, 0.3, 0.75, 0], WX = [-1, -0.86, -0.45, 0, 0.45, 0.86, 1]; let ribbon = null, lines = null;
  function makeWake() {
    const g = new THREE.BufferGeometry(), n = WN * WC; for (const [k, s] of [['position', 3], ['color', 4], ['uv', 2]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s), s));
    const ix = []; for (let i = 0; i < WN - 1; i++) for (let j = 0; j < WC - 1; j++) { const k = i * WC + j; ix.push(k, k + 1, k + WC, k + 1, k + WC + 1, k + WC); } g.setIndex(ix);
    const map = tex(128, 128, 1, 1, (c, w, h) => { const im = c.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const tx = x / w * 6.2832, ty = y / h * 6.2832, v = Sea.noise(Math.cos(tx) * 2.1 + 9, Math.sin(tx) * 2.1 + Math.cos(ty) * 2.4) + 0.6 * Sea.noise(Math.sin(ty) * 4 + Math.cos(tx) * 5, Math.sin(tx) * 5 - 3), a = cl((v + 0.35) * 230, 0, 255), k = (y * w + x) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = a; } c.putImageData(im, 0, 0); });
    ribbon = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })); ribbon.frustumCulled = false; ribbon.renderOrder = 4; ribbon.visible = false; scene3.add(ribbon);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2 * 20 * 3), 3)); lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#f4f4f0', transparent: true, opacity: 0.7 })); lines.frustumCulled = false; lines.visible = false; scene3.add(lines);
  }
  /** The white water behind you: wash off the propeller down the middle, the wave off each side spreading and dying. */
  function drawWake() {
    const vis = !!on && wake.length > 1; ribbon.visible = vis; if (!vis) return;
    const P = ribbon.geometry.attributes.position, K = ribbon.geometry.attributes.color, U = ribbon.geometry.attributes.uv, b = on.L.b, p = on.L.pose, ox = World.origin.x, oz = World.origin.z, lit = 0.25 + 0.75 * dust.amb; let along = 0, lx = 0, lz = 0;
    for (let i = 0; i < WN; i++) {
      const live0 = i === 0, w = live0 ? null : wake[Math.min(i - 1, wake.length - 1)], x = live0 ? p.x - Math.sin(b.yaw) * b.d.L * 0.47 : w.x, z = live0 ? p.z - Math.cos(b.yaw) * b.d.L * 0.47 : w.z, rx = live0 ? Math.cos(b.yaw) : w.rx, rz = live0 ? -Math.sin(b.yaw) : w.rz, sp = live0 ? Math.abs(b.u) : w.sp, age = live0 ? 0 : state.t - w.t;
      if (i) along += Math.hypot(x - lx, z - lz); lx = x; lz = z; const hw = b.d.B * 0.44 + Math.min(5.5, age * (0.5 + sp * 0.05)), fade = i > wake.length ? 0 : Math.max(0, 1 - age / (3 + sp * 0.55)) * ss(0.8, 5, sp);
      for (let j = 0; j < WC; j++) { const k = i * WC + j, X = x + rx * hw * WX[j], Z = z + rz * hw * WX[j], young = j === 3 ? Math.max(0.15, 1 - age / 3.5) : 1; P.setXYZ(k, X - ox, Sea.height(X, Z, state.t, env.depth) + 0.035, Z - oz); K.setXYZW(k, lit, lit, lit, fade * WA[j] * young); U.setXY(k, WX[j] * hw / 3.2 + 0.5, along / 4.2 + (i ? 0 : 0)); }
    }
    // the pattern stays with the water, not the boat: count from the far end
    for (let i = 0; i < WN * WC; i++) U.setY(i, U.getY(i) - along / 4.2); P.needsUpdate = K.needsUpdate = U.needsUpdate = true;
  }
  /** Trolled lines from the rod holders to two lures skipping along astern. */
  function drawLines() {
    lines.visible = !!on && troll.on && !!on.L.root; if (!lines.visible) return; const L = on.L, b = L.b, a = lines.geometry.attributes.position, H = L.root.userData.holders, ox = World.origin.x, oz = World.origin.z, P = L.pose; let k = 0;
    for (const s of [1, -1]) {
      const h = H.find(q => q[0] * s > 0) || [s * b.d.B * 0.4, 1.2, -b.d.L * 0.4]; _v.set(h[0] + s * 0.35, h[1] + 1.5, h[2] - 0.7).applyQuaternion(P.q); const x0 = P.x + _v.x, y0 = P.y + _v.y, z0 = P.z + _v.z, D = 24 + s * 4, x1 = b.x - Math.sin(b.yaw - b.r * 1.3) * D + Math.cos(b.yaw) * s * 3.2, z1 = b.z - Math.cos(b.yaw - b.r * 1.3) * D - Math.sin(b.yaw) * s * 3.2, y1 = surface(x1, z1);
      for (let i = 0; i < 10; i++) for (const e of [i, i + 1]) { const t = e / 10; a.setXYZ(k++, mix(x0, x1, t) - ox, mix(y0, y1, t) - Math.sin(t * Math.PI) * 0.45, mix(z0, z1, t) - oz); }
      if (wxRand() < 0.25) dust.emit(x1, y1 + 0.05, z1, 0, 0.9, 0, 0.3, DUSTCOL.water);
    }
    a.needsUpdate = true;
  }

  // ---- The dash: the gauges, the fish-finder, the words -------------------------------------------------------------------------------------------
  /** The fish-finder's picture into a canvas box: the bottom scrolling by, hard reef red, fish as arches. */
  function finderInto(g, x, y, w, h) {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#06131f'; g.fillRect(x, y, w, h); const n = 84, cw = w / n; let deep = 6; for (const c of finder) deep = Math.max(deep, c.d * 1.25); const Y = d => y + d / deep * h, k0 = n - finder.length;
    finder.forEach((c, i) => { const X = x + (k0 + i) * cw, b = Y(c.d); g.fillStyle = c.r > 0.32 ? '#d8542f' : '#d9a441'; g.fillRect(X, b, cw + 0.5, 3); g.fillStyle = c.r > 0.32 ? 'rgba(216,84,47,0.45)' : 'rgba(217,164,65,0.3)'; g.fillRect(X, b + 3, cw + 0.5, h); g.fillStyle = 'rgba(120,190,220,0.12)'; g.fillRect(X, y, cw + 0.5, 2 + (i * 7 % 3)); });
    finder.forEach((c, i) => { if (!c.f || c.d < 1.5) return; const X = x + (k0 + i) * cw, Yf = Y(c.d * (0.35 + 0.6 * c.f)), s = 1.6 + c.big * 2.4; g.strokeStyle = c.big > 0.7 ? '#ffd34d' : '#7fd4a0'; g.lineWidth = 1.5; g.beginPath(); g.arc(X, Yf + s, s * 1.3, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); });
    g.restore();
  }
  let paintT = 0;
  function paintScreen(r, m) {
    if ((paintT -= 1) > 0) return; paintT = 12; let c = m.userData.cv; if (!c) { c = document.createElement('canvas'); c.width = 256; c.height = 128; m.userData.cv = c; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; m.map = m.emissiveMap = t; if (m.emissive) m.emissive.set('#ffffff'); m.color.set('#ffffff'); m.needsUpdate = true; }
    const g = c.getContext('2d'); finderInto(g, 0, 0, 256, 128); g.fillStyle = '#fff'; g.font = 'bold 34px system-ui, sans-serif'; g.textAlign = 'left'; g.fillText((r.now ? r.now.depth : 0).toFixed(1) + ' m', 10, 36); m.map.needsUpdate = true;
  }
  /** The gauges bottom left while you are aboard, on the vehicle's own panel: knots round the dial, the finder and the fuel beside it. */
  function dash(g, W) {
    const r = on, b = live(r).b, cx = 74, cy = 76, R = 58, a0 = Math.PI * 0.75, a1 = Math.PI * 2.25, max = r.kind === 'tin' ? 30 : 50, q = r.now || { depth: b.depth, habitat: 'flats' };
    g.lineWidth = 8; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,0.1)'; g.beginPath(); g.arc(cx, cy, R, a0, a1); g.stroke();
    const ak = a0 + (a1 - a0) * cl(Math.abs(b.kn || 0) / max, 0, 1), gr = g.createLinearGradient(cx - R, 0, cx + R, 0); gr.addColorStop(0, '#1f7f93'); gr.addColorStop(1, '#8fd8e0'); g.strokeStyle = gr; g.beginPath(); g.arc(cx, cy, R, a0, ak); g.stroke();
    g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,255,255,0.45)'; for (let k = 0; k <= max; k += 10) { const a = a0 + (a1 - a0) * k / max; g.beginPath(); g.moveTo(cx + Math.cos(a) * (R - 12), cy + Math.sin(a) * (R - 12)); g.lineTo(cx + Math.cos(a) * (R - 6), cy + Math.sin(a) * (R - 6)); g.stroke(); }
    if (r.opts.sounder) finderInto(g, 152, 42, W - 166, 58);
    g.font = '700 ' + (r.opts.sounder ? 17 : 26) + 'px system-ui, sans-serif'; g.textAlign = 'left'; g.fillStyle = '#fff'; g.fillText((q.depth < 10 ? q.depth.toFixed(1) : Math.round(q.depth)) + ' m', r.opts.sounder ? 158 : 152, r.opts.sounder ? 60 : 76);
    if (!r.opts.sounder) { g.font = '600 9.5px system-ui, sans-serif'; g.fillStyle = 'rgba(185,178,166,0.95)'; g.fillText('DEPTH', 152, 92); }
    const f = b.fuel / b.def.tank; g.font = '600 9.5px system-ui, sans-serif'; g.fillStyle = 'rgba(185,178,166,0.95)'; g.fillText('FUEL', 152, 122); g.font = '600 11px system-ui, sans-serif'; g.textAlign = 'right'; g.fillStyle = f < 0.15 ? '#ffb4a0' : '#f2ede4'; g.fillText(Math.round(b.fuel) + ' L', W - 14, 123);
    g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(152, 128, W - 166, 4); g.fillStyle = f < 0.15 ? '#ff6b4a' : '#d9902f'; g.fillRect(152, 128, (W - 166) * cl(f, 0, 1), 4);
  }
  /** Your boat's state for the pause menu, as [label, value, level] rows. */
  function rows() {
    const r = on, b = live(r).b, q = r.now || under(b.x, b.z), f = b.fuel / b.def.tank, lv = (v, a, w) => (v < w ? 'warn' : v < a ? 'amber' : '');
    return [['Fuel', Math.round(b.fuel) + ' of ' + b.def.tank + ' L', lv(f, 0.2, 0.1)], ['Hull', Math.round(b.hull) + '%', lv(b.hull, 85, 40)], ['Engine', ENG[r.engine].name + ', ' + Math.round(b.motor) + '%', lv(b.motor, 85, 40)], ['Water', (q.depth < 10 ? q.depth.toFixed(1) : Math.round(q.depth)) + ' m, ' + WATER[q.habitat], ''], ['Sea', Sea.describe() + ', ' + Sea.hs.toFixed(1) + ' m swell and chop', ''], ['Ice box', boxKg(r) + ' kg', ''], ['Marine rescue', money(Boats.rescue(homeKm(), 0, tune).bill) + ' from here (K)', '']];
  }
  /** What the sun's shadow box should sit over: your boat, or the one you are looking at in the yard; null for the game's own choice. */
  const subject = () => (on ? live(on).pose : scene === 'deal' && look ? look : null);
  /** The numbers in the middle of the dial. */
  const speed = () => Math.round(Math.abs(live(on).b.kn || 0));
  const lever = () => { const b = live(on).b; return !b.running ? 'engine off' : b.anchor ? 'anchored' : troll.on ? 'trolling' : b.thr > 0.03 ? 'ahead' : b.thr < -0.03 ? 'astern' : 'idle'; };
  function chips(c) {
    const b = live(on).b, L = [], f = b.fuel / b.def.tank;   // room for two over the fish-finder: what is wrong first, then the sea
    if (b.aground) L.push(['Aground', 'warn']); if (b.hull < 90) L.push(['Hull ' + Math.round(b.hull) + '%', b.hull < 40 ? 'warn' : 'amber']); if (f < 0.15) L.push(['Low fuel', f < 0.06 ? 'warn' : 'amber']); L.push([Sea.describe()[0].toUpperCase() + Sea.describe().slice(1), '']);
    for (const [t, k] of L.slice(0, 2)) c(t, k);
  }
  function goal() {
    const b = live(on).b; if (!b.running && b.fuel <= 0) return 'Out of fuel: call marine rescue (K).';
    if (b.anchor) return state.hour >= tune.campFromHour + 3 ? 'Anchored. Fish (Enter), or turn in for the night (Z).' : 'Anchored. Press Enter to fish, or pull the anchor (F) to move on.';
    return troll.on ? 'Trolling: steer along the edge of the reef, the drop-off or past a FAD.' : 'Slow down to fish, or troll a lure (T). Dark water is reef: go round it.';
  }
  function hints(k) { const b = live(on).b; return b.anchor ? k('F', 'anchor up') + k('Enter', 'fish') + (state.hour >= tune.campFromHour ? k('Z', 'sleep aboard') : '') + k('Esc', 'menu') : k('W S', 'lever') + k('A D', 'steer') + k('F', 'anchor') + k('T', 'troll') + k('C', 'view') + k('Esc', 'menu'); }
  /** What the phone's buttons need to know. */
  const phone = () => { if (!on) return null; const b = live(on).b; return { anchored: !!b.anchor, trolling: troll.on, slow: b.sog < tune.boatAnchorKn, lights: !!on.lights, bar: !!on.opts.lights, dry: b.fuel <= 0 || b.hull < 12, late: state.hour >= tune.campFromHour + 3, sog: b.sog }; };
  /** What the ears need: the engine's revs 0..1, its size, the water going past. */
  const noise = () => { if (!on) return null; const b = live(on).b, e = b.d.e; return { rpm: b.rpm / e.redline, hz: b.rpm / 60 * (e.hp > 60 ? 3 : 1.5), thr: Math.abs(b.thr), big: Math.min(1, e.hp / 200), run: b.running && b.fuel > 0 ? 1 : 0, wash: Math.min(1, b.sog / 28) * Math.min(1, b.wet * 2), slam: b.slam }; };
  const boxKg = r => DEFS[r.kind].box * (r.opts.box ? 2 : 1);
  /** Extra kilos of fish your boat's ice box takes, while you have it with you. */
  const box = () => { const r = on || towing() || all().find(q => !q.hire && q.at !== 'trailer' && Math.hypot(q.x - person.x, q.z - person.z) < 60 && state.onFoot); return r ? boxKg(r) : 0; };

  // ---- Jobs, maps, saving ------------------------------------------------------------------------------------------------------------------------------
  const mark = id => { const k = MARKS[id]; return { x: k.x, z: k.z, r: 60, name: k.name }; };
  /** Places a job can point at. */
  function place(key) {
    if (key === 'berth') { const r = hire && lend >= state.day ? hire : fleet[0] || hire; return { x: r.x, z: J.z, r: 6, name: 'the tinny' }; }
    if (key === 'jetty') return { x: M.x - 20, z: J.z, r: 30, name: 'the jetty' };
    if (key === 'cayReef') return { x: World.CAY.x + 105, z: World.CAY.z - 40, r: 60, name: 'the reef edge' };
    if (key === 'trailer') { const r = fleet.find(q => q.tr) || null; if (!r) return P.marina; const k = couplingOf(r); return { x: k.x, z: k.z, r: 8, name: 'your trailer' }; }
    return MARKS[key] ? mark(key) : null;
  }
  const tests = { hasBoat: () => fleet.length > 0, towingBoat: () => !!towing(), onCay: () => !on && !!state.onFoot && Math.hypot(person.x - World.CAY.x, person.z - World.CAY.z) < 75 };
  /** Things to show on a map: { x, z, col, name, me }. */
  function pins() { return markList.map(k => ({ x: k.x, z: k.z, col: k.kind === 'ship' ? '#b9a2d8' : k.kind === 'fad' ? '#ff8a3c' : '#ffd34d', name: k.name })).concat(all().filter(r => r !== on && (!r.hire || lend >= state.day)).map(r => { const t = r.at === 'trailer' ? live(r).t : live(r).b; return { x: t.x, z: t.z, col: '#8fd8e0', name: r.name, boat: 1 }; })); }
  function save_() { for (const r of all()) keep(r); const pick = r => { const o = {}; for (const k of FIELDS) o[k] = r[k]; return o; }; return { v: 1, seq, lend, boats: fleet.map(pick), hire: hire && lend >= state.day ? pick(hire) : null, on: on ? on.id : null, seen: { first: seen.first, back: seen.back } }; }
  const num = v => Number.isFinite(v);
  /** A boat from a save, or null when it does not make sense. */
  function check(o) {
    if (!o || !DEFS[o.kind] || !num(o.id) || !num(o.x) || !num(o.z) || !['trailer', 'berth', 'water'].includes(o.at)) return null; const d = DEFS[o.kind], r = newRec(o.kind, { id: o.id, at: o.at, x: o.x, z: o.z, yaw: num(o.yaw) ? o.yaw : 0 }); seq--;
    if (d.engines.includes(o.engine) || (o.id === 0 && ENG[o.engine])) r.engine = o.engine; if (d.colours.includes(o.paint)) r.paint = o.paint; for (const k of Object.keys(OPTS)) if (o.opts && o.opts[k]) r.opts[k] = true;
    r.fuel = num(o.fuel) ? cl(o.fuel, 0, d.tank) : d.tank; for (const k of ['hull', 'motor']) if (num(o[k])) r[k] = cl(o[k], 0, 100); for (const k of ['hours', 'odo']) if (num(o[k]) && o[k] >= 0) r[k] = o[k];
    r.berth = BERTHS.some(b => b.id === o.berth) ? o.berth : null; if (r.at === 'berth' && !r.berth) r.at = 'water'; if (o.home && (o.home.pindan || (num(o.home.x) && num(o.home.z) && num(o.home.px) && num(o.home.pz)))) r.home = Object.assign({ yaw: 0 }, o.home);
    if (o.tr && num(o.tr.x) && num(o.tr.z) && num(o.tr.yaw)) r.tr = { x: o.tr.x, z: o.tr.z, yaw: o.tr.yaw, hitched: !!o.tr.hitched }; return r;
  }
  function load_(o) {
    reset(); if (!o || typeof o !== 'object') { Trade.G.loans = Trade.G.loans.filter(l => !l.on.startsWith('boat:')); return; }
    for (const q of Array.isArray(o.boats) ? o.boats.slice(0, MAX_FLEET) : []) { const r = check(q); if (!r || r.id < 1 || byId(r.id)) continue; fleet.push(r); if (!r.tr) yardIt(r); }
    let one = 0; for (const r of fleet) if (r.tr.hitched && one++) r.tr.hitched = false;
    seq = Math.max(num(o.seq) ? o.seq : 1, 1, ...fleet.map(r => r.id + 1)); lend = num(o.lend) ? o.lend : 0; if (o.hire && lend >= state.day) { const r = check(o.hire); if (r) { drop(hire); hire = Object.assign(newHire(), r, { id: 0, name: "Trev's tinny", hire: true, opts: { sounder: true, holders: true } }); } }
    Object.assign(seen, o.seen || {}); Trade.G.loans = Trade.G.loans.filter(l => !l.on.startsWith('boat:') || byId(+l.on.slice(5)));
    const h = towing(); if (h) straighten(h); if (num(o.on) && byId(o.on) && byId(o.on).at === 'water') { board(byId(o.on)); live(on).b.anchor = null; anchorHold(); }
  }
  /** Coming back to a game saved at sea: the anchor is down, so nothing has moved. */
  function anchorHold() { const b = live(on).b, d = depthAt(b.x, b.z); if (d <= tune.boatAnchorMax) b.anchor = { x: b.x + Math.sin(b.yaw) * b.d.L * 0.48, z: b.z + Math.cos(b.yaw) * b.d.L * 0.48, rode: Boats.rode(d, tune) }; }

  return { init, reset, step, draw, standing, camera: camera_, footY, surface, under, fishHere, helmContext, footContext, carContext, yardContext, keys, steer, pedals, towing, tail, open, lendTinny, sleepAboard, dash, speed, lever, rows, subject, chips, goal, hints, phone, noise, box, fishView, seaMap, chart, offshore, near: near2, place, tests, pins, save: save_, load: load_,
    toggleLights() { on.lights = on.lights ? 0 : 1; if (!on.opts.lights) msg(on.lights ? 'Navigation lights on.' : 'Navigation lights off.', '', 3); },
    get on() { return on; }, get boat() { return on ? live(on).b : null; }, get fleet() { return fleet; }, get hire() { return hire; }, get lend() { return lend; }, get troll() { return troll; }, get finder() { return finder; }, BERTHS, live, board, hitch, unhitch, launch, load_, loadOn: load, straighten, buy(kind, fin) { shop = shop || { paint: {} }; buy(kind, fin); }, moveTo, rescue, get shop() { return shop; } };
})();
if (typeof window !== 'undefined') window.Marine = Marine;
