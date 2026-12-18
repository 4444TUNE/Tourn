// PROTOTYPE - NOT FOR PRODUCTION
// node tools/pack-places.js <places.json>: checks a places file ({ places, routes }: gazetteer points and route
// waypoints, each with its source) and writes it as assets/places.js (window.AUS_PLACES), unchanged apart from
// dropping any field outside the schema. Refuses a file with a missing field, a point outside Australia, a duplicate
// id or text that is not plain.
const fs = require('fs'), path = require('path');
const src = process.argv[2]; if (!src) { console.error('usage: node tools/pack-places.js <places.json>'); process.exit(2); }
const d = JSON.parse(fs.readFileSync(src, 'utf8'));
const errs = [], ids = new Set();
const inAus = (lat, lon) => lat <= -9 && lat >= -44.5 && lon >= 112 && lon <= 154.5;
const plain = s => typeof s === 'string' && s.length <= 400 && !/[<>`{}\\]|https?:/i.test(s);
const STATES = ['WA', 'NT', 'SA', 'QLD', 'NSW', 'ACT', 'VIC', 'TAS'];
const places = (d.places || []).map(p => {
  const q = { id: p.id, name: p.name, state: p.state, kind: p.kind, lat: +p.lat, lon: +p.lon, note: p.note || '', src: p.src || '' };
  if (!/^[a-z0-9_]+$/.test(q.id || '')) errs.push('bad id ' + q.id);
  if (ids.has(q.id)) errs.push('duplicate id ' + q.id); ids.add(q.id);
  if (!plain(q.name) || !plain(q.note) || !plain(q.kind)) errs.push('text not plain in ' + q.id);
  if (!STATES.includes(q.state)) errs.push('bad state ' + q.id + ' ' + q.state);
  if (!inAus(q.lat, q.lon)) errs.push('outside Australia ' + q.id);
  return q;
});
const routes = (d.routes || []).map(r => {
  const q = { id: r.id, name: r.name, kind: r.kind, sealed: !!r.sealed, pts: (r.pts || []).map(p => [+p[0], +p[1]]), via: r.via || [], note: r.note || '', src: r.src || '' };
  if (!/^[a-z0-9_]+$/.test(q.id || '')) errs.push('bad route id ' + q.id);
  if (!plain(q.name) || !plain(q.kind)) errs.push('text not plain in route ' + q.id);
  if (q.pts.length < 2 || !q.pts.every(p => inAus(p[0], p[1]))) errs.push('bad points in route ' + q.id);
  return q;
});
if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
const out = path.join(__dirname, '..', 'assets', 'places.js');
fs.writeFileSync(out, '// PROTOTYPE - NOT FOR PRODUCTION\n// Australian places and route waypoints (approximate; sources per entry). Made by tools/pack-places.js.\n' +
  'window.AUS_PLACES = ' + JSON.stringify({ places, routes }) + ';\n');
console.log('places', places.length, 'routes', routes.length, '->', out, fs.statSync(out).size, 'bytes');
