// PROTOTYPE - NOT FOR PRODUCTION
// places.js: Australia's towns, parks, tracks and highways (assets/places.js: gazetteer points, approximate), the
// state and the clock at any point, what a drive between two places costs, and dry ground to arrive on.
// Pure apart from init: the browser game and the node tests share it.
(function () {
  const R_KM = 6371.0088, D = Math.PI / 180;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let data = { places: [], routes: [] }, byId = {};

  /** Takes the places data ({ places, routes }); returns how many places it holds. */
  function init(d) {
    data = { places: (d && d.places) || [], routes: (d && d.routes) || [] };
    byId = {}; for (const p of data.places) byId[p.id] = p;
    return data.places.length;
  }
  /** Great-circle distance in km between two latitude/longitude points. */
  function distKm(lat1, lon1, lat2, lon2) {
    const a = Math.sin((lat2 - lat1) * D / 2) ** 2 + Math.cos(lat1 * D) * Math.cos(lat2 * D) * Math.sin((lon2 - lon1) * D / 2) ** 2;
    return 2 * R_KM * Math.asin(Math.min(1, Math.sqrt(a)));
  }
  /** Initial bearing in degrees (0 north, 90 east) from the first point to the second. */
  function bearing(lat1, lon1, lat2, lon2) {
    const y = Math.sin((lon2 - lon1) * D) * Math.cos(lat2 * D), x = Math.cos(lat1 * D) * Math.sin(lat2 * D) - Math.sin(lat1 * D) * Math.cos(lat2 * D) * Math.cos((lon2 - lon1) * D);
    return (Math.atan2(y, x) / D + 360) % 360;
  }
  /** The compass word for a bearing: north, north-east, ... */
  function compass(deg) { return ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(((deg % 360) + 360) % 360 / 45) % 8]; }

  // ---- States and their clocks (borders approximate: straight lines and a few points along the Murray) ------------
  const STATES = { WA: 'Western Australia', NT: 'Northern Territory', SA: 'South Australia', QLD: 'Queensland', NSW: 'New South Wales',
    ACT: 'Australian Capital Territory', VIC: 'Victoria', TAS: 'Tasmania' };
  // the NSW / Victoria border: the Murray from the SA corner to its source, then the straight line to Cape Howe (lon, lat)
  const MURRAY = [[141.0, -34.0], [141.92, -34.12], [142.15, -34.17], [142.77, -34.575], [143.56, -35.33], [144.75, -36.12], [146.92, -36.09], [147.9, -36.14], [148.2, -36.8], [149.98, -37.5]];
  function lineLat(line, lon) {
    if (lon <= line[0][0]) return line[0][1];
    for (let k = 1; k < line.length; k++) if (lon <= line[k][0]) { const a = line[k - 1], b = line[k], t = (lon - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * t; }
    return line[line.length - 1][1];
  }
  /** The state or territory at a point (code such as 'WA'), from approximate borders. */
  function stateAt(lat, lon) {
    if (lat < -39.3 && lon > 143.4) return 'TAS';
    if (lon < 129) return 'WA';
    if (lon < 138) return lat > -26 ? 'NT' : 'SA';
    if (lon < 141) return lat > -26 ? 'QLD' : 'SA';
    const qld = -29 + clamp((lon - 149) / 4.55, 0, 1) * 0.84;   // 29 S, bending north to Point Danger (28.16 S)
    if (lat > qld) return 'QLD';
    if (lat > -35.92 && lat < -35.12 && lon > 148.76 && lon < 149.4) return 'ACT';
    if (lon < 149.98 && lat < lineLat(MURRAY, lon)) return 'VIC';
    return 'NSW';
  }
  /** True when the south-eastern states keep daylight saving on this day of the year (first Sunday of October to the
   *  first Sunday of April, taken here as days 278 to 93: approximate by a few days). */
  function daylightSaving(doy) { return doy >= 278 || doy < 94; }
  const ZONE = { WA: 8, NT: 9.5, SA: 9.5, QLD: 10, NSW: 10, ACT: 10, VIC: 10, TAS: 10 }, DST = { SA: 1, NSW: 1, ACT: 1, VIC: 1, TAS: 1 };
  /** Hours ahead of UTC in a state on a day of the year (WA, the NT and Queensland keep no daylight saving). */
  function zoneOf(st, doy) { const b = ZONE[st] !== undefined ? ZONE[st] : 8; return b + (DST[st] && daylightSaving(doy) ? 1 : 0); }
  /** The clock's short name: AWST, ACST, ACDT, AEST, AEDT. */
  function zoneName(st, doy) {
    const z = zoneOf(st, doy);
    return z === 8 ? 'AWST' : z === 9.5 ? 'ACST' : z === 10.5 ? 'ACDT' : z === 10 ? 'AEST' : z === 11 ? 'AEDT' : 'UTC+' + z;
  }

  // ---- Looking places up ----------------------------------------------------------------------------------------------
  /** The place with this id, or null. */
  function get(id) { return byId[id] || null; }
  /** Up to n places nearest a point, nearest first, as [{ p, km }], optionally only those that pass keep(p). */
  function nearest(lat, lon, n = 1, keep) {
    const out = [];
    for (const p of data.places) {
      if (keep && !keep(p)) continue;
      const km = distKm(lat, lon, p.lat, p.lon);
      if (out.length < n || km < out[out.length - 1].km) { out.push({ p, km }); out.sort((a, b) => a.km - b.km); if (out.length > n) out.pop(); }
    }
    return out;
  }
  /** Places within km of a point, nearest first. */
  function within(lat, lon, km) {
    const out = [];
    for (const p of data.places) { const d = distKm(lat, lon, p.lat, p.lon); if (d <= km) out.push({ p, km: d }); }
    return out.sort((a, b) => a.km - b.km);
  }
  /** Words for where a point is: "Coober Pedy, SA" when close, "40 km south-west of Marree, SA" further out. */
  function describe(lat, lon, nearKm = 6) {
    const n = nearest(lat, lon, 1, p => p.kind !== 'route')[0]; if (!n) return STATES[stateAt(lat, lon)] || '';
    if (n.km <= nearKm) return n.p.name + ', ' + n.p.state;
    return Math.round(n.km) + ' km ' + compass(bearing(n.p.lat, n.p.lon, lat, lon)) + ' of ' + n.p.name + ', ' + n.p.state;
  }

  // ---- Driving between places ---------------------------------------------------------------------------------------
  /** What driving from one point to another costs, all simulated: { km, driveH, nights, totalH, litres, cost }.
   *  km is the great circle times o.roadFactor (roads wander); o.kmh the average speed with stops; o.dayHours the
   *  hours at the wheel a day (the rest is a night in the swag); o.lPer100 fuel use; o.fuelPrice $ a litre. */
  function trip(lat1, lon1, lat2, lon2, o) {
    const km = distKm(lat1, lon1, lat2, lon2) * o.roadFactor, driveH = km / o.kmh;
    const nights = Math.max(0, Math.ceil(driveH / o.dayHours - 1e-9) - 1), litres = km * o.lPer100 / 100;
    return { km, driveH, nights, totalH: driveH + nights * (24 - o.dayHours), litres, cost: Math.round(litres * o.fuelPrice) };
  }
  /** The local day and hour on arrival: from (day, hour) in zone z0 plus h hours, read in zone z1. */
  function arrive(day, hour, h, z0, z1) {
    let t = (day - 1) * 24 + hour + h + (z1 - z0);
    t = Math.max(0, t);
    return { day: Math.floor(t / 24) + 1, hour: t - Math.floor(t / 24) * 24 };
  }
  /** Dry, gentle ground near (x0, z0) to arrive on: searches rings out to maxR metres. ground(x, z) returns
   *  { h, sea, slope, water } (aus.js groundAt in the continental frame). Returns { x, z, r } or null. */
  function landing(ground, x0, z0, maxR = 15000, step = 250) {
    for (let r = 0; r <= maxR; r += step) {
      const n = r ? Math.max(6, Math.ceil(2 * Math.PI * r / step)) : 1;
      for (let k = 0; k < n; k++) {
        const a = k / n * 2 * Math.PI, x = x0 + Math.sin(a) * r, z = z0 - Math.cos(a) * r, g = ground(x, z);
        if (!g.sea && g.h > 1.5 && g.slope < 0.2 && !(g.water > g.h - 0.2)) return { x, z, r };
      }
    }
    return null;
  }
  /** Map kinds to how big their dot is and whether their name shows when zoomed out. */
  const KIND = { capital: { r: 6, label: 0 }, city: { r: 4.5, label: 1 }, town: { r: 3, label: 2 }, locality: { r: 2.5, label: 3 },
    national_park: { r: 3.5, label: 2 }, '4wd_site': { r: 3.5, label: 2 }, campground: { r: 3, label: 3 }, landform: { r: 3.5, label: 2 },
    gorge: { r: 3, label: 3 }, cape: { r: 3, label: 3 }, beach: { r: 3, label: 3 }, lookout: { r: 3, label: 3 }, lake: { r: 3.5, label: 2 }, island: { r: 3.5, label: 2 } };
  /** How a kind is drawn on the map: { r, label } (label: the zoom level from which its name shows, 0 always). */
  function kindStyle(kind) { return KIND[kind] || { r: 3, label: 3 }; }

  const api = { init, distKm, bearing, compass, STATES, stateAt, daylightSaving, zoneOf, zoneName, get, nearest, within, describe, trip, arrive,
    landing, kindStyle, get places() { return data.places; }, get routes() { return data.routes; } };
  if (typeof window !== 'undefined') window.Places = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
