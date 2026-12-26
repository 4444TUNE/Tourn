// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-14
//
// audio.js: the wagon's sound, through Web Audio. The ForgeGUI idle loops (petrol six, turbo-diesel
// six) are pitched by RPM and opened up by load; a synthesised firing note fills in above idle,
// where a stretched sample thins out. Turbo whistle by boost, tyres on gravel by speed, wind, water,
// gear clunks, the winch motor, welding crackle, a campfire, the bush at night, a roo strike and UI ticks. Everything starts on the
// first input (browsers need a gesture) and runs through the starter's master gain, so mute works.
'use strict';

const Sound = (() => {
  let ac = null, out = null, ready = false;
  const buf = {};
  let eng = null, noiseBuf = null, burstAt = 0;

  function b64ToBuf(s) { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; }

  /** Hook into the starter's audio graph: ctx is the AudioContext, master is the gain mute controls. */
  function init(ctx, master) {
    if (ac) return; ac = ctx; out = master;
    const n = ac.sampleRate * 2; noiseBuf = ac.createBuffer(1, n, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); let s = 0x2545F491;
    for (let i = 0; i < n; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; d[i] = ((s >>> 0) / 4294967296) * 2 - 1; } // fixed-seed noise, not gameplay
    build(); // the synth, noise and wind play from the first input; each ForgeGUI loop joins as it decodes
    const data = (window.ASSET_DATA && ASSET_DATA.audio) || {};
    const names = Object.keys(data); let left = names.length;
    if (!left) { ready = true; return; }
    names.forEach(k => {
      ac.decodeAudioData(b64ToBuf(data[k])).then(b => { buf[k] = b; attach(k); }).catch(() => {}).finally(() => { if (--left === 0) ready = true; });
    });
  }

  const loops = {}; // sample name -> its loop slot, filled when the sample decodes
  function loop(name, gain = 0) {
    const g = ac.createGain(); g.gain.value = gain; g.connect(out);
    const slot = { g, src: null }; loops[name] = slot; attach(name);
    return slot;
  }
  function attach(name) {
    const slot = loops[name]; if (!slot || slot.src || !buf[name]) return;
    const src = ac.createBufferSource(); src.buffer = buf[name]; src.loop = true; src.connect(slot.g); src.start(); slot.src = src;
  }
  function noiseLoop(type, freq, q, gain = 0) {
    const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ac.createGain(); g.gain.value = gain; src.connect(f).connect(g).connect(out); src.start();
    return { src, f, g };
  }

  function build() {
    if (eng) return;
    eng = {};
    eng.petrol = loop('petrol_idle'); eng.diesel = loop('diesel_idle');
    // firing note: two detuned saws through a resonant low-pass, plus a sub sine
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400; f.Q.value = 4;
    const g = ac.createGain(); g.gain.value = 0; f.connect(g).connect(out);
    const o1 = ac.createOscillator(), o2 = ac.createOscillator(), o3 = ac.createOscillator();
    o1.type = 'sawtooth'; o2.type = 'sawtooth'; o3.type = 'sine'; o2.detune.value = 9;
    const g3 = ac.createGain(); g3.gain.value = 0.6;
    o1.connect(f); o2.connect(f); o3.connect(g3).connect(f); o1.start(); o2.start(); o3.start();
    eng.synth = { f, g, o1, o2, o3 };
    // turbo: the ForgeGUI spool sample retriggered on boost rise, and a thin sine whistle that tracks boost
    const tw = ac.createOscillator(), twg = ac.createGain(); tw.type = 'sine'; tw.frequency.value = 2400; twg.gain.value = 0;
    tw.connect(twg).connect(out); tw.start(); eng.whistle = { o: tw, g: twg };
    eng.tyres = loop('gravel_tyres');
    eng.sand = noiseLoop('lowpass', 500, 0.7);
    eng.wind = noiseLoop('bandpass', 700, 0.5);
    eng.water = noiseLoop('bandpass', 1400, 0.8);
    eng.scrape = noiseLoop('bandpass', 260, 2.5);
    const wm = ac.createOscillator(), wmg = ac.createGain(); wm.type = 'sawtooth'; wm.frequency.value = 180; wmg.gain.value = 0;
    const wf = ac.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 900;
    wm.connect(wf).connect(wmg).connect(out); wm.start(); eng.winch = { o: wm, g: wmg };
    eng.fire = noiseLoop('bandpass', 2200, 1.2);
    // the coast and the rod: ForgeGUI surf and drag loops; the reel's click is filtered noise
    eng.surf = loop('surf_loop'); eng.drag = loop('reel_drag');
    eng.reel = noiseLoop('bandpass', 3400, 9);
    // rain: a hiss of drops near you and a low drum on the roof and the ground
    eng.rain = noiseLoop('highpass', 2400, 0.5); eng.rainLow = noiseLoop('lowpass', 700, 0.6);
    // the bush at night: the ForgeGUI crickets and frogs loop, faint through the cab, full outside it
    eng.night = loop('night_loop');
    // an outboard: its firing note and a reedy octave above it, through its cowl; and the wash along the hull
    const obf = ac.createBiquadFilter(), obg = ac.createGain(), b1 = ac.createOscillator(), b2 = ac.createOscillator(), b2g = ac.createGain();
    obf.type = 'lowpass'; obf.frequency.value = 500; obf.Q.value = 1.6; obg.gain.value = 0; b1.type = 'sawtooth'; b2.type = 'square'; b2g.gain.value = 0.35; b2.detune.value = 7;
    b1.connect(obf); b2.connect(b2g).connect(obf); obf.connect(obg).connect(out); b1.start(); b2.start(); eng.outboard = { b1, b2, f: obf, g: obg };
    eng.wash = noiseLoop('bandpass', 900, 0.6);
    // a dirt bike's single cylinder: a hard-edged pulse and its octave through a pipe that opens with the throttle, and a rasp; one for yours, one for the nearest other
    const single = () => { const f = ac.createBiquadFilter(), g = ac.createGain(), a = ac.createOscillator(), b = ac.createOscillator(), bg = ac.createGain(), sh = ac.createWaveShaper(), c = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = i / 128 - 1; c[i] = Math.tanh(x * 2.6); } sh.curve = c; f.type = 'lowpass'; f.frequency.value = 600; f.Q.value = 3.2; g.gain.value = 0; a.type = 'sawtooth'; b.type = 'square'; b.detune.value = -6; bg.gain.value = 0.5; a.connect(sh); b.connect(bg).connect(sh); sh.connect(f).connect(g).connect(out); a.start(); b.start(); return { a, b, f, g }; };
    eng.bike = single(); eng.bike2 = single(); eng.rasp = noiseLoop('bandpass', 1800, 1.4);
    eng.lastBoost = 0; eng.lastGear = 1;
  }

  const set = (p, v, t = 0.06) => p.setTargetAtTime(v, ac.currentTime, t);

  /** Every frame while driving: the engine and the world around the wagon. car may be null (on foot). */
  function update(car, extra) {
    if (!ac || !eng) return;
    if (!car) { for (const k of ['petrol', 'diesel', 'tyres', 'sand', 'water', 'scrape']) set(eng[k].g.gain, 0, 0.2); set(eng.synth.g.gain, 0, 0.2); set(eng.whistle.g.gain, 0, 0.2); set(eng.winch.g.gain, 0, 0.1); }
    else {
      const e = car.d.e, on = car.running ? 1 : 0, diesel = e.fuel === 'diesel';
      const load = Math.min(1, Math.max(0, car.kW / 90)), rpm = Math.max(0, car.rpm), thr = car.throttle;
      const rate = Math.min(3.2, Math.max(0.55, rpm / e.idle));
      const smp = diesel ? eng.diesel : eng.petrol, other = diesel ? eng.petrol : eng.diesel;
      if (smp.src) set(smp.src.playbackRate, rate, 0.03);
      set(smp.g.gain, on * (0.45 + 0.35 * thr) * (rate > 2.2 ? 0.75 : 1), 0.05); set(other.g.gain, 0, 0.1);
      const fire = rpm / 60 * e.cylinders / 2;                 // firing frequency
      set(eng.synth.o1.frequency, Math.max(20, fire), 0.02); set(eng.synth.o2.frequency, Math.max(20, fire * 0.5), 0.02); set(eng.synth.o3.frequency, Math.max(20, fire * 0.5), 0.02);
      set(eng.synth.f.frequency, (diesel ? 220 : 320) + 1400 * load + 500 * thr, 0.04);
      set(eng.synth.g.gain, on * (0.05 + 0.22 * Math.min(1, rpm / e.redline) * (0.4 + 0.6 * thr)), 0.05);
      // turbo
      if (e.boost) {
        const b = car.boost / e.boost.maxBar;
        set(eng.whistle.o.frequency, 1800 + 3800 * b, 0.05); set(eng.whistle.g.gain, on * 0.05 * b * b, 0.08);
        if (b > 0.55 && eng.lastBoost <= 0.55 && buf.turbo_whistle) oneShot('turbo_whistle', 0.35);
        eng.lastBoost = b;
      } else set(eng.whistle.g.gain, 0, 0.1);
      // gear clunk
      if (car.gear !== eng.lastGear) { thunk(); eng.lastGear = car.gear; }
      // tyres and the ground
      const sp = car.speed, s = car.surface;
      const loose = s === 'gravel' || s === 'dirt' || s === 'rock' || s === 'grass';
      if (eng.tyres.src) set(eng.tyres.src.playbackRate, Math.min(1.6, 0.6 + sp / 25), 0.1);
      set(eng.tyres.g.gain, loose ? Math.min(0.55, sp / 22) : s === 'bitumen' ? Math.min(0.12, sp / 120) : 0, 0.1);
      set(eng.sand.g.gain, s === 'sand' || s === 'wetsand' || s === 'mud' ? Math.min(0.25, sp / 25 + (car.slipping ? 0.12 : 0)) : 0, 0.1);
      set(eng.water.g.gain, car.waterDepth > 0.05 ? Math.min(0.4, 0.05 + sp / 10) : 0, 0.1);
      set(eng.scrape.g.gain, Math.min(0.35, (car.scrape || 0) * 0.5 * Math.min(1, sp / 2 + 0.2)), 0.05);
      set(eng.winch.g.gain, car.winch && car.winch.reeling ? 0.12 : 0, 0.05);
      set(eng.winch.o.frequency, car.winch && car.winch.load > 20000 ? 120 : 180, 0.1);
    }
    { // the boat you are in: { rpm 0..1, hz (firing), thr, big 0..1, run, wash 0..1, slam 0..1 }
      const b = extra.boat, o = eng.outboard; set(o.g.gain, b ? b.run * (0.05 + 0.13 * b.rpm + 0.05 * b.thr) : 0, 0.08);
      if (b) { set(o.b1.frequency, Math.max(24, b.hz), 0.04); set(o.b2.frequency, Math.max(48, b.hz * 2), 0.04); set(o.f.frequency, 260 + 1500 * b.rpm * (1.25 - 0.45 * b.big) + 500 * b.thr, 0.06); set(eng.wash.f.frequency, 600 + 900 * b.wash, 0.1); }
      set(eng.wash.g.gain, b ? Math.min(0.32, 0.02 + b.wash * 0.24 + b.slam * 0.15) : 0, 0.07);
    }
    { // the bike you are on and the nearest other: { hz (firing), rpm 0..1, thr, big 0..1, run, near 0..1, nearHz }
      const b = extra.bike; set(eng.bike.g.gain, b ? b.run * (0.045 + 0.07 * b.rpm + 0.09 * b.thr) : 0, 0.05); set(eng.bike2.g.gain, b ? 0.13 * b.near : 0, 0.12); set(eng.rasp.g.gain, b ? b.run * b.thr * b.rpm * 0.07 : 0, 0.05);
      if (b) { set(eng.bike.a.frequency, Math.max(14, b.hz), 0.025); set(eng.bike.b.frequency, Math.max(28, b.hz * 2), 0.025); set(eng.bike.f.frequency, 420 + 1500 * b.rpm + 1500 * b.thr * (1.2 - 0.4 * b.big), 0.05); set(eng.rasp.f.frequency, 1200 + 2600 * b.rpm, 0.06); set(eng.bike2.a.frequency, Math.max(14, b.nearHz), 0.08); set(eng.bike2.b.frequency, Math.max(28, b.nearHz * 2), 0.08); set(eng.bike2.f.frequency, 500 + 1900 * b.near, 0.1); }
    }
    const ws = extra.wind || 0;
    set(eng.wind.g.gain, Math.min(0.25, 0.02 + ws * ws / 2500), 0.2); set(eng.wind.f.frequency, 400 + ws * 25, 0.2);
    set(eng.fire.g.gain, extra.fire ? 0.06 + 0.04 * Math.sin(ac.currentTime * 13) * Math.sin(ac.currentTime * 7.3) : 0, 0.05);
    // surf by distance to the water's edge; the reel's drag screams while a fish takes line
    set(eng.surf.g.gain, 0.32 * (extra.surf || 0), 0.4);
    set(eng.drag.g.gain, extra.drag ? 0.18 + 0.25 * Math.min(1, extra.drag) : 0, 0.04);
    if (eng.drag.src) set(eng.drag.src.playbackRate, 0.8 + 0.5 * Math.min(1, extra.drag || 0), 0.05);
    set(eng.reel.g.gain, extra.reel ? 0.05 * (0.6 + 0.4 * Math.sin(ac.currentTime * 70)) : 0, 0.02);
    const rn = extra.rain || 0, inCab = car && !extra.onFoot ? 1 : 0;
    set(eng.rain.g.gain, rn * (inCab ? 0.07 : 0.16), 0.5); set(eng.rainLow.g.gain, rn * (inCab ? 0.22 : 0.1), 0.5);
    set(eng.night.g.gain, (extra.night || 0) * (1 - 0.6 * rn) * (inCab ? 0.06 : 0.3), 0.8);
  }
  /** A thunderclap `delay` seconds away (sound travels about 340 m/s): close ones crack, far ones rumble. */
  function thunder(delay, vol) {
    if (!ac) return;
    const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = 'lowpass'; f.Q.value = 0.7;
    f.frequency.setValueAtTime(delay < 1.5 ? 1600 : 380, t); f.frequency.exponentialRampToValueAtTime(70, t + 3.2);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.06 + delay * 0.03);
    g.gain.exponentialRampToValueAtTime(vol * 0.35, t + 0.9); g.gain.exponentialRampToValueAtTime(vol * 0.55, t + 1.5);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 4.8);
    s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + 5);
  }

  function oneShot(name, vol) {
    if (!buf[name]) return;
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[name]; g.gain.value = vol; s.connect(g).connect(out); s.start();
  }
  function burst(freq, q, dur, vol) {
    if (!ac) return;
    const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(out); burstAt = (burstAt + 0.37) % 1.5; s.start(t, burstAt); s.stop(t + dur + 0.05);
  }
  function thunk() { burst(180, 1.5, 0.12, 0.35); }
  function click() { burst(3200, 3, 0.04, 0.15); }
  function weld() { for (let i = 0; i < 6; i++) setTimeout(() => burst(3000 + i * 700, 2, 0.06, 0.12), i * 45); }
  function clang() { burst(900, 12, 0.5, 0.3); burst(2300, 15, 0.35, 0.15); }
  function splash() { burst(900, 0.6, 0.6, 0.4); }
  function cast() { if (buf.cast_splash) oneShot('cast_splash', 0.7); else { burst(1800, 0.8, 0.3, 0.2); setTimeout(() => burst(700, 0.6, 0.4, 0.3), 700); } }
  function tap() { burst(2600, 10, 0.05, 0.14); }
  function plop() { burst(600, 0.8, 0.35, 0.3); }
  function fail() { burst(120, 1, 0.9, 0.5); }
  /** A roo hitting the bar: the ForgeGUI thump, louder the harder the hit (0..1); a low burst until it decodes. */
  function rooHit(k) { if (buf.roo_hit) oneShot('roo_hit', 0.35 + 0.5 * Math.min(1, k)); else { burst(140, 1, 0.4, 0.6); burst(900, 6, 0.2, 0.2); } }

  return { init, update, click, weld, clang, splash, fail, thunk, cast, tap, plop, thunder, rooHit, get ready() { return ready; } };
})();
