// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-18
//
// The real sun: where it stands in the sky for a place on Earth, a day of the year and a local clock hour,
// and when it rises, sets and leaves the sky dark. The NOAA general solar position equations (fractional
// year, equation of time, declination, hour angle), good to about a minute and a few tenths of a degree,
// which is far finer than a frame of light needs. Plain maths: no page, no game state, no randomness.
// Angles in and out are degrees except where a name says otherwise. Tested in tests/sun.test.js.
'use strict';
(function () {
  const D = Math.PI / 180;
  /** Declination (radians) and equation of time (minutes) for a day of the year and a local clock hour. */
  function orbit(doy, hour, tz) {
    const g = 2 * Math.PI / 365 * (doy - 1 + (hour - tz - 12) / 24);   // the fractional year, at UTC
    const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    return { dec, eqt };
  }
  /** Local apparent solar time in hours: 12 is the sun due north or south. */
  function solarHour(lon, doy, hour, tz) { return hour + (orbit(doy, hour, tz).eqt + 4 * lon - 60 * tz) / 60; }
  /**
   * The sun seen from lat, lon (degrees, south and west negative) on day doy (1 = 1 January) at local clock
   * hour (0..24, may run past 24) in a zone tz hours ahead of UTC. Returns el (elevation above the horizon,
   * degrees, no refraction), az (azimuth, degrees clockwise from true north) and dec (declination, degrees).
   */
  function at(lat, lon, doy, hour, tz) {
    const o = orbit(doy, hour, tz), st = hour + (o.eqt + 4 * lon - 60 * tz) / 60;
    const ha = (st - 12) * 15 * D, p = lat * D;
    const ce = Math.sin(p) * Math.sin(o.dec) + Math.cos(p) * Math.cos(o.dec) * Math.cos(ha);
    const el = Math.asin(Math.max(-1, Math.min(1, ce))) / D;
    let az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(p) - Math.tan(o.dec) * Math.cos(p)) / D + 180;
    az = ((az % 360) + 360) % 360;
    return { el, az, dec: o.dec / D };
  }
  /**
   * Local clock hours when the sun's centre crosses elevation h0 (degrees) on day doy: { up, down, noon }.
   * up is null when it never gets that high, down is null when it never gets that low (polar day).
   * Two passes: the second re-reads the orbit at the first answer, so the minutes come out right.
   */
  function crossing(lat, lon, doy, tz, h0) {
    let up = 6, down = 18, noon = 12, ok = true, allDay = false;
    for (let pass = 0; pass < 2; pass++) {
      const res = [up, down].map((guess) => {
        const o = orbit(doy, guess, tz), p = lat * D;
        const c = (Math.sin(h0 * D) - Math.sin(p) * Math.sin(o.dec)) / (Math.cos(p) * Math.cos(o.dec));
        const n = 12 - (o.eqt + 4 * lon - 60 * tz) / 60;
        if (c > 1) return { never: true, n }; if (c < -1) return { always: true, n };
        return { half: Math.acos(c) / D / 15, n };
      });
      noon = (res[0].n + res[1].n) / 2;
      if (res[0].never || res[1].never) { ok = false; break; }
      if (res[0].always || res[1].always) { allDay = true; break; }
      up = res[0].n - res[0].half; down = res[1].n + res[1].half;
    }
    if (!ok) return { up: null, down: null, noon };
    if (allDay) return { up: noon - 12, down: null, noon };
    return { up, down, noon };
  }
  /** Refraction and the sun's radius put sunrise and sunset at -0.833 degrees. */
  const RISE_DEG = -0.833;
  /**
   * The day's events in local clock hours: rise and set (the sun's top edge on a flat horizon), noon, and
   * dawn and dark: when the sun is darkDeg below the horizon (default -12, nautical twilight: too dark to
   * read the country without lights).
   */
  function events(lat, lon, doy, tz, darkDeg = -12) {
    const r = crossing(lat, lon, doy, tz, RISE_DEG), d = crossing(lat, lon, doy, tz, darkDeg);
    return { rise: r.up, set: r.down, noon: r.noon, dawn: d.up, dark: d.down };
  }
  /**
   * How dark it is, 0 by day to 1 at night, from the sun's elevation: 0 down to sunset, then linear to 1 at
   * darkDeg below the horizon. The same rule at dusk and dawn, because it reads the sun and not the clock.
   */
  function nightness(el, darkDeg = -12) { return Math.max(0, Math.min(1, (RISE_DEG - el) / (RISE_DEG - darkDeg))); }
  /** The sun's right ascension in hours on day doy (for turning the star sky with the date). */
  function raHours(doy) {
    const n = 9496 + doy;   // days from J2000.0 (2000 Jan 1.5) to noon UTC of that day in 2026: close enough for any year near it
    const g = (357.529 + 0.98560028 * n) * D, q = 280.459 + 0.98564736 * n;
    const lam = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * D, eps = 23.439 * D;
    const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)) / D / 15;
    return ((ra % 24) + 24) % 24;
  }
  /** A unit vector toward the sun in the game's world frame: x east, y up, z south. out: anything with set(). */
  function dir(el, az, out) {
    const e = el * D, a = az * D;
    return out.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
  }
  window.Sun = { at, events, crossing, nightness, solarHour, raHours, dir, RISE_DEG };
})();
