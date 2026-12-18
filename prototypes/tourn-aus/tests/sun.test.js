// PROTOTYPE - NOT FOR PRODUCTION
// Unit tests for sun.js: run with `node tests/sun.test.js` from the game's folder. No framework, no browser.
// The checks are against things that do not come from the same equations: the noon sun's height at the
// solstices from plain geometry (90 - |latitude - declination|, declination +-23.44), the published extremes
// of the equation of time (about +16.4 min early November, -14.2 min mid February), the length of an
// equinox day, and Perth's published solstice sunrise and sunset times (Geoscience Australia / timeanddate
// tables, AWST, rounded to the minute).
'use strict';
global.window = {};
require('../sun.js');
const S = window.Sun;
let fails = 0, runs = 0;
function ok(name, cond, info) { runs++; if (!cond) { fails++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); } }
function near(name, got, want, tol) { ok(name + ' (' + want + ' +- ' + tol + ')', Math.abs(got - want) <= tol, got); }
const hm = (h, m) => h + m / 60;
const EXMOUTH = { lat: -21.93, lon: 114.13 }, PERTH = { lat: -31.95, lon: 115.86 }, TZ = 8;
const DEC21 = 355, JUN21 = 172, MAR20 = 79, NOV3 = 307, FEB11 = 42;

{ // the noon sun's height at the solstices: geometry, not the formula
  const ed = S.events(EXMOUTH.lat, EXMOUTH.lon, DEC21, TZ), ej = S.events(EXMOUTH.lat, EXMOUTH.lon, JUN21, TZ);
  near('Exmouth December noon elevation', S.at(EXMOUTH.lat, EXMOUTH.lon, DEC21, ed.noon, TZ).el, 90 - Math.abs(EXMOUTH.lat + 23.44), 0.3);
  near('Exmouth June noon elevation', S.at(EXMOUTH.lat, EXMOUTH.lon, JUN21, ej.noon, TZ).el, 90 - Math.abs(EXMOUTH.lat - 23.44), 0.3);
  near('Perth June noon elevation', S.at(PERTH.lat, PERTH.lon, JUN21, S.events(PERTH.lat, PERTH.lon, JUN21, TZ).noon, TZ).el, 90 - Math.abs(PERTH.lat - 23.44), 0.3);
  // which way it stands at noon: north in winter; in December at Exmouth just south of overhead
  const azJ = S.at(EXMOUTH.lat, EXMOUTH.lon, JUN21, ej.noon, TZ).az;
  ok('June noon sun is due north', azJ < 1 || azJ > 359, azJ);
  near('December noon sun is due south at Exmouth', S.at(EXMOUTH.lat, EXMOUTH.lon, DEC21, ed.noon, TZ).az, 180, 1);
  near('Perth December noon sun is due north (south of the tropic)', (S.at(PERTH.lat, PERTH.lon, DEC21, 12.2, TZ).az + 180) % 360, 180, 8);
}
{ // morning in the east, afternoon in the west, and the arc is higher in summer
  const m = S.at(EXMOUTH.lat, EXMOUTH.lon, JUN21, 8, TZ), a = S.at(EXMOUTH.lat, EXMOUTH.lon, JUN21, 16, TZ);
  ok('June 8 am sun in the eastern half', m.az > 0 && m.az < 180, m.az);
  ok('June 4 pm sun in the western half', a.az > 180 && a.az < 360, a.az);
  ok('December 3 pm higher than June 3 pm', S.at(EXMOUTH.lat, EXMOUTH.lon, DEC21, 15, TZ).el > S.at(EXMOUTH.lat, EXMOUTH.lon, JUN21, 15, TZ).el);
  ok('below the horizon at midnight', S.at(EXMOUTH.lat, EXMOUTH.lon, DEC21, 0, TZ).el < -30);
}
{ // the equation of time: the sun runs ahead of the clock in November and behind it in February
  near('solar noon on 120 E, 3 November', S.events(-25, 120, NOV3, TZ).noon, 12 - 16.4 / 60, 1.2 / 60);
  near('solar noon on 120 E, 11 February', S.events(-25, 120, FEB11, TZ).noon, 12 + 14.2 / 60, 1.2 / 60);
  near('solar hour agrees with noon', S.solarHour(120, NOV3, S.events(-25, 120, NOV3, TZ).noon, TZ), 12, 0.01);
}
{ // rise and set: symmetric about noon, at -0.833 degrees, and an equinox day a few minutes over 12 hours
  for (const doy of [DEC21, JUN21, MAR20]) {
    const e = S.events(EXMOUTH.lat, EXMOUTH.lon, doy, TZ);
    near('day ' + doy + ': rise and set either side of noon', (e.rise + e.set) / 2, e.noon, 2 / 60);
    near('day ' + doy + ': elevation at sunrise', S.at(EXMOUTH.lat, EXMOUTH.lon, doy, e.rise, TZ).el, S.RISE_DEG, 0.1);
    near('day ' + doy + ': elevation at dark', S.at(EXMOUTH.lat, EXMOUTH.lon, doy, e.dark, TZ).el, -12, 0.1);
    ok('day ' + doy + ': dawn, rise, noon, set, dark in order', e.dawn < e.rise && e.rise < e.noon && e.noon < e.set && e.set < e.dark, e);
  }
  const q = S.events(EXMOUTH.lat, EXMOUTH.lon, MAR20, TZ);
  ok('equinox day is 12 h plus a few minutes', q.set - q.rise > 12.03 && q.set - q.rise < 12.2, q.set - q.rise);
  const d = S.events(EXMOUTH.lat, EXMOUTH.lon, DEC21, TZ), j = S.events(EXMOUTH.lat, EXMOUTH.lon, JUN21, TZ);
  ok('Exmouth: December days longer than June days', d.set - d.rise > j.set - j.rise + 1.5, [d.set - d.rise, j.set - j.rise]);
}
{ // Perth's published solstice times (AWST)
  const d = S.events(PERTH.lat, PERTH.lon, DEC21, TZ), j = S.events(PERTH.lat, PERTH.lon, JUN21, TZ);
  near('Perth sunrise 21 December', d.rise, hm(5, 9), 4 / 60);
  near('Perth sunset 21 December', d.set, hm(19, 20), 4 / 60);
  near('Perth sunrise 21 June', j.rise, hm(7, 16), 4 / 60);
  near('Perth sunset 21 June', j.set, hm(17, 20), 4 / 60);
}
{ // nightness: 0 by day, 1 when the sun is 12 below, halfway between, the same rule at dawn and dusk
  ok('nightness 0 at 10 degrees up', S.nightness(10) === 0);
  ok('nightness 0 right at sunset', S.nightness(S.RISE_DEG) === 0);
  ok('nightness 1 at 15 degrees down', S.nightness(-15) === 1);
  near('nightness halfway', S.nightness((S.RISE_DEG - 12) / 2), 0.5, 1e-9);
  near('nightness with a deeper dark line', S.nightness(-9.4166, -18), 0.5, 1e-3);
}
{ // the sun's right ascension through the year: 0 h, 6 h, 12 h, 18 h at the equinoxes and solstices
  near('RA at the March equinox', (S.raHours(MAR20) + 12) % 24, 12, 0.1);
  near('RA at the June solstice', S.raHours(JUN21), 6, 0.1);
  near('RA at the September equinox', S.raHours(266), 12, 0.1);
  near('RA at the December solstice', S.raHours(DEC21), 18, 0.1);
}
{ // the world-frame direction: x east, y up, z south
  const v = { set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } };
  S.dir(0, 90, v); near('east is +x', v.x, 1, 1e-9); near('east has no z', v.z, 0, 1e-9);
  S.dir(0, 0, v); near('north is -z', v.z, -1, 1e-9);
  S.dir(90, 123, v); near('overhead is +y', v.y, 1, 1e-9);
  S.dir(37, 211, v); near('unit length', Math.hypot(v.x, v.y, v.z), 1, 1e-9);
}
console.log((runs - fails) + '/' + runs + ' passed');
if (fails) process.exit(1);
