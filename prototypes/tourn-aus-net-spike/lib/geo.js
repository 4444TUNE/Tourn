/* PROTOTYPE - NOT FOR PRODUCTION
 * TOUR'N AUS net spike: Australia in metres.
 *
 * Projection: Lambert Conformal Conic on a sphere, standard parallels 18S and 36S (the parallels of
 * Geoscience Australia's GDA94/GDA2020 Lambert, EPSG:3112 / EPSG:7845), central meridian 134E, but with
 * the false origin moved to 27S 134E so the continent sits around (0, 0). World axes: x = metres east,
 * z = metres SOUTH (north is -z, like three.js looking down -z), y = metres above sea level.
 * Scale error of this sphere-LCC over the mainland is a few percent at the far north and south; a
 * production build would run proper GDA2020 maths (proj4) when it imports DEM tiles and roads.
 *
 * Places, roads and the coastline are hand-typed approximations (accurate to a few km) good enough to
 * put bots on the right roads; real roads come from OpenStreetMap and heights from the GA 1-second DEM.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Geo = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const R = 6371008.8;
  const D2R = Math.PI / 180;
  const LAT1 = -18 * D2R, LAT2 = -36 * D2R, LAT0 = -27 * D2R, LON0 = 134 * D2R;
  const t = (phi) => Math.tan(Math.PI / 4 + phi / 2);
  const N = Math.log(Math.cos(LAT1) / Math.cos(LAT2)) / Math.log(t(LAT2) / t(LAT1));
  const FF = (Math.cos(LAT1) * Math.pow(t(LAT1), N)) / N;
  const RHO0 = (R * FF) / Math.pow(t(LAT0), N);

  /** lat/lon degrees -> world {x east, z south} metres */
  function toWorld(lat, lon) {
    const rho = (R * FF) / Math.pow(t(lat * D2R), N);
    const th = N * (lon * D2R - LON0);
    const northing = RHO0 - rho * Math.cos(th);
    return { x: rho * Math.sin(th), z: -northing };
  }
  /** world metres -> {lat, lon} degrees */
  function toLatLon(x, z) {
    const y = -z;
    const s = Math.sign(N);
    const rho = s * Math.sqrt(x * x + (RHO0 - y) * (RHO0 - y));
    const th = Math.atan2(s * x, s * (RHO0 - y));
    const lat = 2 * Math.atan(Math.pow((R * FF) / rho, 1 / N)) - Math.PI / 2;
    return { lat: lat / D2R, lon: (th / N + LON0) / D2R };
  }

  /** Real places, [lat, lon]. */
  const PLACES = {
    darwin: [-12.46, 130.84], jabiru: [-12.67, 132.84], pinecreek: [-13.82, 131.83], katherine: [-14.47, 132.26],
    tennant: [-19.65, 134.19], threeways: [-19.43, 134.21], alice: [-23.70, 133.88], erldunda: [-25.20, 133.20],
    yulara: [-25.24, 130.99], marla: [-27.30, 133.62], cooberpedy: [-29.01, 134.75], portaugusta: [-32.49, 137.77],
    adelaide: [-34.93, 138.60], marree: [-29.65, 138.06], williamcreek: [-28.91, 136.34], oodnadatta: [-27.55, 135.45],
    dalhousie: [-26.42, 135.50], poeppel: [-26.00, 138.00], bigred: [-25.95, 139.01], birdsville: [-25.90, 139.35],
    bedourie: [-24.36, 139.47], boulia: [-22.91, 139.91], mountisa: [-20.73, 139.49], windorah: [-25.42, 142.66],
    longreach: [-23.44, 144.25], innamincka: [-27.75, 140.73], lyndhurst: [-30.29, 138.35], brokenhill: [-31.95, 141.47],
    cobar: [-31.50, 145.83], dubbo: [-32.25, 148.60], bourke: [-30.09, 145.94], charleville: [-26.40, 146.24],
    mildura: [-34.21, 142.14], hay: [-34.51, 144.84], sydney: [-33.87, 151.21], canberra: [-35.28, 149.13],
    melbourne: [-37.81, 144.96], dargo: [-37.46, 147.25], omeo: [-37.10, 147.60], hotham: [-36.98, 147.13],
    brisbane: [-27.47, 153.03], herveybay: [-25.29, 152.85], rainbowbeach: [-25.90, 153.09], elicreek: [-25.26, 153.24],
    rockhampton: [-23.38, 150.51], townsville: [-19.26, 146.82], cairns: [-16.92, 145.77], mareeba: [-17.00, 145.42],
    laura: [-15.56, 144.45], cooktown: [-15.47, 145.25], coen: [-13.95, 143.20], bramwell: [-12.14, 142.62],
    twinfalls: [-11.98, 142.43], bamaga: [-10.89, 142.39], thetip: [-10.69, 142.53], kununurra: [-15.77, 128.74],
    hallscreek: [-18.23, 127.67], fitzroycrossing: [-18.20, 125.57], derby: [-17.30, 123.63], broome: [-17.96, 122.24],
    capeleveque: [-16.39, 122.93], imintji: [-17.13, 125.99], elquestro: [-16.01, 127.98], porthedland: [-20.31, 118.58],
    karratha: [-20.74, 116.85], tomprice: [-22.69, 117.79], newman: [-23.36, 119.73], exmouth: [-21.93, 114.13],
    carnarvon: [-24.88, 113.66], geraldton: [-28.78, 114.61], perth: [-31.95, 115.86], kalgoorlie: [-30.75, 121.47],
    norseman: [-32.20, 121.78], esperance: [-33.86, 121.89], eucla: [-31.68, 128.88], ceduna: [-32.13, 133.68],
    wiluna: [-26.59, 120.22], kunawarritji: [-22.55, 124.33],
  };

  /** Roads: [from, to, surface]. surface sets speed and suspension roughness. */
  const SURFACE = {
    hwy: { speed: 30, rough: 0.05, amp: 40, wave: 4000 },    // bitumen highway, ~108 km/h
    dirt: { speed: 22, rough: 0.16, amp: 60, wave: 1800 },   // graded gravel, ~80 km/h
    beach: { speed: 18, rough: 0.12, amp: 15, wave: 900 },   // low-tide beach, ~65 km/h
    sand: { speed: 9, rough: 0.28, amp: 25, wave: 400 },     // desert dunes / soft sand, ~32 km/h
    track: { speed: 6, rough: 0.4, amp: 20, wave: 250 },     // rough 4x4 track, ~22 km/h
  };
  const ROADS = [
    // Stuart Highway and the Red Centre
    ['darwin', 'pinecreek', 'hwy'], ['pinecreek', 'katherine', 'hwy'], ['katherine', 'threeways', 'hwy'], ['threeways', 'tennant', 'hwy'],
    ['tennant', 'alice', 'hwy'], ['alice', 'erldunda', 'hwy'], ['erldunda', 'yulara', 'hwy'], ['erldunda', 'marla', 'hwy'],
    ['marla', 'cooberpedy', 'hwy'], ['cooberpedy', 'portaugusta', 'hwy'], ['portaugusta', 'adelaide', 'hwy'],
    ['darwin', 'jabiru', 'hwy'], ['jabiru', 'pinecreek', 'hwy'],
    // the outback tracks
    ['marree', 'williamcreek', 'dirt'], ['williamcreek', 'oodnadatta', 'dirt'], ['oodnadatta', 'marla', 'dirt'],
    ['oodnadatta', 'dalhousie', 'dirt'], ['dalhousie', 'poeppel', 'sand'], ['poeppel', 'bigred', 'sand'], ['bigred', 'birdsville', 'dirt'],
    ['marree', 'birdsville', 'dirt'], ['birdsville', 'bedourie', 'dirt'], ['bedourie', 'boulia', 'dirt'], ['boulia', 'mountisa', 'hwy'],
    ['birdsville', 'windorah', 'dirt'], ['windorah', 'longreach', 'hwy'], ['innamincka', 'lyndhurst', 'dirt'], ['lyndhurst', 'marree', 'hwy'],
    ['lyndhurst', 'portaugusta', 'hwy'], ['innamincka', 'birdsville', 'track'], ['threeways', 'mountisa', 'hwy'],
    // east
    ['mountisa', 'townsville', 'hwy'], ['longreach', 'rockhampton', 'hwy'], ['longreach', 'charleville', 'hwy'], ['charleville', 'brisbane', 'hwy'],
    ['charleville', 'bourke', 'hwy'], ['bourke', 'dubbo', 'hwy'], ['bourke', 'cobar', 'hwy'], ['cobar', 'dubbo', 'hwy'], ['cobar', 'brokenhill', 'hwy'],
    ['brokenhill', 'portaugusta', 'hwy'], ['brokenhill', 'mildura', 'hwy'], ['mildura', 'adelaide', 'hwy'], ['mildura', 'hay', 'hwy'],
    ['hay', 'sydney', 'hwy'], ['dubbo', 'sydney', 'hwy'], ['sydney', 'canberra', 'hwy'], ['canberra', 'melbourne', 'hwy'],
    ['melbourne', 'adelaide', 'hwy'], ['sydney', 'brisbane', 'hwy'], ['brisbane', 'herveybay', 'hwy'], ['herveybay', 'rockhampton', 'hwy'],
    ['rockhampton', 'townsville', 'hwy'], ['townsville', 'cairns', 'hwy'], ['brisbane', 'rainbowbeach', 'hwy'],
    ['rainbowbeach', 'elicreek', 'beach'], ['herveybay', 'elicreek', 'sand'],
    ['melbourne', 'dargo', 'hwy'], ['dargo', 'hotham', 'track'], ['hotham', 'omeo', 'hwy'], ['omeo', 'dargo', 'track'],
    // Cape York
    ['cairns', 'mareeba', 'hwy'], ['mareeba', 'laura', 'dirt'], ['cairns', 'cooktown', 'hwy'], ['cooktown', 'laura', 'dirt'],
    ['laura', 'coen', 'dirt'], ['coen', 'bramwell', 'dirt'], ['bramwell', 'twinfalls', 'track'], ['twinfalls', 'bamaga', 'track'],
    ['bramwell', 'bamaga', 'dirt'], ['bamaga', 'thetip', 'track'],
    // Kimberley and the west
    ['katherine', 'kununurra', 'hwy'], ['kununurra', 'hallscreek', 'hwy'], ['hallscreek', 'fitzroycrossing', 'hwy'], ['fitzroycrossing', 'derby', 'hwy'],
    ['derby', 'broome', 'hwy'], ['broome', 'capeleveque', 'dirt'], ['derby', 'imintji', 'dirt'], ['imintji', 'elquestro', 'dirt'],
    ['elquestro', 'kununurra', 'dirt'], ['broome', 'porthedland', 'hwy'], ['porthedland', 'karratha', 'hwy'], ['karratha', 'tomprice', 'dirt'],
    ['tomprice', 'newman', 'dirt'], ['porthedland', 'newman', 'hwy'], ['newman', 'perth', 'hwy'], ['karratha', 'exmouth', 'hwy'],
    ['exmouth', 'carnarvon', 'hwy'], ['carnarvon', 'geraldton', 'hwy'], ['geraldton', 'perth', 'hwy'], ['perth', 'kalgoorlie', 'hwy'],
    ['kalgoorlie', 'norseman', 'hwy'], ['norseman', 'esperance', 'hwy'], ['norseman', 'eucla', 'hwy'], ['eucla', 'ceduna', 'hwy'],
    ['ceduna', 'portaugusta', 'hwy'], ['wiluna', 'kunawarritji', 'track'], ['kunawarritji', 'hallscreek', 'track'], ['wiluna', 'newman', 'dirt'],
    ['wiluna', 'kalgoorlie', 'dirt'],
  ];

  /** Camping hotspots: [place, share of a 1500 lobby, camp radius m, compass bearing of the water/dune deg]. */
  const CAMPS = [
    { id: 'bigred', place: 'bigred', share: 200 / 1500, radius: 220, water: 270, label: 'Big Red, Simpson Desert' },
    { id: 'yulara', place: 'yulara', share: 100 / 1500, radius: 180, water: 200, label: 'Yulara campground, Uluru' },
    { id: 'elicreek', place: 'elicreek', share: 60 / 1500, radius: 150, water: 90, label: "Eli Creek, K'gari" },
    { id: 'twinfalls', place: 'twinfalls', share: 50 / 1500, radius: 140, water: 0, label: 'Twin Falls, Cape York' },
    { id: 'coopercreek', place: 'innamincka', share: 50 / 1500, radius: 140, water: 180, label: 'Cooper Creek, Innamincka' },
  ];

  /** A rough mainland coastline and Tasmania, [lat, lon], for the map page only. */
  const COAST = [
    [-10.69, 142.53], [-12.6, 143.3], [-14.0, 143.8], [-14.6, 144.9], [-15.47, 145.25], [-16.92, 145.78], [-18.3, 146.0], [-19.26, 146.82],
    [-20.0, 148.2], [-21.14, 149.19], [-22.4, 150.0], [-23.13, 150.74], [-23.85, 151.27], [-24.87, 152.35], [-24.70, 153.26], [-25.93, 153.19],
    [-27.40, 153.45], [-28.64, 153.64], [-30.30, 153.14], [-31.43, 152.92], [-32.93, 151.78], [-33.86, 151.29], [-34.42, 150.90], [-35.10, 150.80],
    [-36.30, 150.15], [-37.07, 149.91], [-37.50, 149.98], [-37.88, 147.98], [-38.70, 146.60], [-39.13, 146.38], [-38.50, 145.20], [-38.30, 144.62],
    [-38.86, 143.51], [-38.38, 142.48], [-38.35, 141.60], [-37.80, 140.30], [-36.95, 139.67], [-35.90, 139.30], [-35.56, 138.62], [-35.60, 138.10],
    [-34.93, 138.50], [-34.19, 138.14], [-35.25, 136.85], [-33.90, 137.60], [-32.50, 137.77], [-33.03, 137.58], [-34.72, 135.86], [-33.65, 134.89],
    [-32.80, 134.20], [-32.13, 133.68], [-31.99, 132.43], [-31.48, 131.15], [-31.71, 128.88], [-32.30, 126.00], [-33.62, 123.88], [-33.86, 121.89],
    [-34.40, 119.50], [-35.02, 117.88], [-34.37, 115.14], [-33.53, 115.01], [-33.33, 115.64], [-31.95, 115.75], [-30.30, 115.04], [-28.78, 114.60],
    [-27.71, 114.16], [-26.15, 113.16], [-24.88, 113.66], [-21.80, 114.16], [-21.64, 115.11], [-20.66, 116.71], [-20.31, 118.60], [-19.50, 120.70],
    [-17.96, 122.22], [-16.39, 122.93], [-17.30, 123.60], [-15.40, 124.50], [-14.29, 126.64], [-15.00, 128.10], [-14.90, 129.60], [-13.50, 130.00],
    [-12.46, 130.84], [-11.20, 132.20], [-12.00, 134.50], [-12.20, 136.80], [-13.40, 135.90], [-14.75, 135.40], [-15.90, 136.60], [-17.10, 139.60],
    [-17.48, 140.84], [-15.00, 141.50], [-12.63, 141.88], [-10.69, 142.53],
  ];
  const TASMANIA = [[-40.75, 144.70], [-41.18, 146.35], [-40.90, 148.20], [-41.90, 148.30], [-43.20, 147.90], [-43.64, 146.83], [-42.20, 145.20], [-40.75, 144.70]];

  /** Stand-in terrain height (metres). No DEM in the spike: a smooth continent-scale swell plus local dunes. */
  function height(x, z) {
    return 260 + 170 * Math.sin(x / 210000) * Math.cos(z / 170000) + 60 * Math.sin(x / 31000 + 1.3) * Math.sin(z / 27000)
      + 4 * Math.sin(x / 90 + z / 140) + 1.5 * Math.sin(x / 23 - z / 31);
  }

  /** Place -> world metres. */
  function placeXZ(name) { const p = PLACES[name]; return toWorld(p[0], p[1]); }

  return { R, toWorld, toLatLon, PLACES, ROADS, SURFACE, CAMPS, COAST, TASMANIA, height, placeXZ, N_CONE: N };
});
