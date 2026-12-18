# Roads, tracks and places from OpenStreetMap (research notes)

Status: **BLOCKED, no data fetched.** Date: 2026-12-18 (attempt at 07:51 UTC).
Region: North West Cape, WA (Exmouth, Cape Range, Yardie Creek, Ningaloo coast,
Coral Bay, Minilya-Exmouth Road), bbox lat -23.9 to -21.75, lon 113.6 to 114.45;
then the touring network for all of Australia.

## 1. What happened

| Host | Purpose | Result |
|---|---|---|
| `overpass-api.de:443` | Overpass API (status check before the first query) | Refused by the session's network proxy: `CONNECT tunnel failed, response 403`, reason `connect_rejected` ("this session's network settings don't allow this host") |

No query reached Overpass. The session's network allowlist (checked with
get_environment) has no Overpass mirror (for example `overpass.kumi.systems`,
`maps.mail.ru`) and no extract host (`download.geofabrik.de`,
`download.openstreetmap.fr`, `extract.bbbike.org`). As the brief asked, no
other host was tried. Package registries (PyPI, npm, apt) are allowed, so the
processing tools can be installed once the data host is allowed.

**To unblock:** the owner allows `overpass-api.de` (cape box plus the
Australia-wide network in four queries). If the Geofabrik route is chosen for
the national network, they also allow `download.geofabrik.de`. Then run the
prepared queries below; nothing else needs writing.

Counts, sizes, km by surface and the list of famous tracks found are therefore
**not available yet**. Section 5 lists what to check when the data arrives.

## 2. Prepared queries and tools (ready to run)

All in `/tmp/claude-0/s/925451615453/scratchpad/geo/scripts/` (session
scratchpad, not in the repo):

| File | What it asks for |
|---|---|
| `queries/cape.overpassql` | Cape bbox: every `highway` way (tags kept: highway, name, ref, surface, tracktype, 4wd_only, access, smoothness, seasonal); coastline, beach, sand, dune and `landform=dune*`, cliff, ridge, valley, reef, water and wetland; waterways (ways and relations); named gorges and canyons; camp and caravan sites, viewpoints, picnic sites; fuel, toilets, water, ranger stations; slipways (boat ramps); lighthouses, piers, historic sites; all `place` nodes; peaks, capes, bays, caves; protected-area relations (Cape Range NP, Ningaloo Marine Park); aerodromes. `out geom qt`, timeout 240 s, maxsize 256 MB. |
| `queries/au-roads-by-class.overpassql` | Australia (area `ISO3166-1=AU`): `highway=motorway|trunk|primary|secondary`. The heavy one, see section 3. |
| `queries/au-4wd-famous.overpassql` | Australia: any `highway` with `4wd_only=yes`, plus ways and route relations whose name matches the famous tracks (Canning Stock Route, Gibb River Road, Old Telegraph Track, French Line, QAA Line, Rig Road, Madigan Line, Hay River, Gunbarrel, Anne Beadell, Connie Sue, Googs Track, Holland Track, Oodnadatta, Birdsville, Strzelecki, Binns, Plenty, Tanami, Great Central Road, Outback Way, Savannah Way, Hann Highway). |
| `queries/au-places.overpassql` | Australia: `place=city|town|village` nodes, `amenity=fuel`, `highway=services`, anything named "Roadhouse". `out center tags`. |
| `fetch.sh <query> <out.json>` | One POST to the endpoint with a generic client name (`tourn-research-client/0.1`). Writes into `geo/osm-raw/`. Run the queries one at a time, a few minutes apart. |
| `osm_convert.py` | Reads raw Overpass JSON as untrusted input (`python3 -I`, `json.load` only, type and range checks, strings capped at 120 characters). Writes the four compact files to `geo/osm/` and prints km by class and surface and the famous tracks found or missing. Tested only on a synthetic fixture (`fixture/synthetic.json`; its outputs in `fixture/out/` are fake shapes named "Test ..."). |

Commands once allowed:

```
G=/tmp/claude-0/s/925451615453/scratchpad/geo
$G/scripts/fetch.sh $G/scripts/queries/cape.overpassql            $G/osm-raw/cape.json
$G/scripts/fetch.sh $G/scripts/queries/au-4wd-famous.overpassql   $G/osm-raw/au-4wd.json
$G/scripts/fetch.sh $G/scripts/queries/au-places.overpassql       $G/osm-raw/au-places.json
$G/scripts/fetch.sh $G/scripts/queries/au-roads-by-class.overpassql $G/osm-raw/au-roads.json
python3 -I $G/scripts/osm_convert.py cape $G/osm-raw/cape.json $G/osm
python3 -I $G/scripts/osm_convert.py au $G/osm $G/osm-raw/au-roads.json $G/osm-raw/au-4wd.json $G/osm-raw/au-places.json
```

### Output formats

- **cape-roads.json / cape-places.json**: local metre frame. Origin
  lat -22.825, lon 114.025 (centre of the box). Equirectangular at the origin
  latitude: `x = R cos(lat0) (lon - lon0)` in radians, east positive;
  `z = R (lat0 - lat)`, south positive; R = 6 371 008.8 m. The x scale error is
  about ±0.8 % at the north and south edges of the box (cos 21.75° vs cos 23.9°),
  so a game that needs exact distances there can re-project per tile.
  Simplification: Ramer-Douglas-Peucker at 5 m. Coordinates to 0.1 m.
  Roads: `{id, hw, name, ref, surface, tracktype, 4wd_only, access, pts:[[x,z],...]}`.
  Places: `lines` (coastline, cliffs, waterways, areas as open rings; relations
  as `parts`) and `points` (`{id, kind, name, ..., x, z}`).
- **australia-roads.json / australia-places.json**: `[lat, lon]` to 5 decimals,
  RDP at 50 m (measured in metres, projected per way).
- Every file carries an ODbL notice and the Overpass `timestamp_osm_base`.

## 3. Load estimate for all of Australia

These are estimates from experience, not measurements (nothing could be fetched).

- **4WD tracks + famous names** and **places** are light: probably a few MB to
  a few tens of MB of JSON each. Fine for Overpass.
- **Motorway + trunk + primary + secondary for the whole country** is heavy:
  likely 100k+ ways, on the order of 100 to 250 MB of JSON with geometry, and
  several minutes of server time on an area query. The public instance's
  fair-use guidance is under 10 000 queries and under 1 GB a day; one query of
  this size is within that but is likely to time out or be refused at busy
  times. If it fails, split it by class (motorway+trunk, primary, secondary)
  or by state bbox and space the queries out. Don't retry in a loop.
- **Geofabrik route** (better for the national layer and for repeat updates):
  `https://download.geofabrik.de/australia-oceania/australia-latest.osm.pbf`,
  about **1 GB** (roughly 0.8 to 1.2 GB as of my last knowledge; not checked
  this session, see the size on the Geofabrik page). Filter locally with
  osmium (`apt install osmium-tool` or `pip install osmium`):
  `osmium tags-filter australia-latest.osm.pbf w/highway=motorway,trunk,primary,secondary w/4wd_only=yes n/place=city,town,village nwr/amenity=fuel nwr/highway=services -o au-touring.osm.pbf`,
  then `osmium export -f geojsonseq`. The filtered file should be tens of MB.
  This is a one-off ~1 GB download and needs the owner's go-ahead plus the
  `download.geofabrik.de` host. Per-state extracts (openstreetmap.fr) or a
  custom bbox from BBBike are smaller alternatives on other hosts.

## 4. Licence duties (ODbL 1.0)

OSM data is under the Open Database Licence 1.0. Not legal advice; the OSMF
guidelines cited are at `https://osmfoundation.org/wiki/Licence`.

**Attribution (every use).** Show "© OpenStreetMap contributors" with a link
to `https://www.openstreetmap.org/copyright` where people would look for it
(OSMF Attribution Guidelines, 2021). For TOUR'N AUS:
- persistent small credit on any screen that draws OSM-derived roads or places
  as a map (world map, GPS, minimap);
- the credits / about screen, with the ODbL name and link;
- descriptions of trailers and screenshots that show OSM-derived maps.
Don't imply that OSM or the OSMF endorses the game.

**Produced Work vs Derivative Database.**
- A *Produced Work* is something made from the data that is not itself a
  database: rendered frames, the 3D road mesh as seen, a printed map. It only
  needs the attribution notice; the game, its code and art keep their own
  licence.
- A *Derivative Database* is the data after we change it: our simplified,
  re-projected `cape-roads.json`, `australia-roads.json` and the places files
  are Derivative Databases. Simplifying, re-projecting or re-tagging does not
  make them ours.
- **What this means for a browser game.** A web game sends its JSON to every
  player's browser, so these files are *publicly conveyed*. They must stay
  under the ODbL (the notice is already inside each file), and players must be
  able to get them in machine-readable form. Even if the data were baked into a
  binary, ODbL 4.6 says that publicly using a Produced Work made from a
  Derivative Database means offering the database, or the changes, or **the
  method used to make it**. Publishing the queries and `osm_convert.py` meets
  that (for example on a "map data" page linked from the credits).
- **No DRM-only copies (ODbL 4.7).** If the files are packed, encrypted or
  obfuscated, an unrestricted copy must also be offered.
- **Keep layers apart (OSMF Collective Database / Horizontal Layers
  guidelines).** Our own data (terrain heights from another source, props,
  hand-made fictional tracks, mission markers) can stay under our licence if it
  is a separate layer that is not mixed into the OSM layer of the same feature
  type. If hand-drawn extra tracks are merged into the OSM road file, the whole
  road file is ODbL. Keep `cape-roads.json` (OSM) and any `cape-roads-extra.json`
  (ours) as separate files.
- Elevation and imagery are not in OSM. Their own licences (for example
  Geoscience Australia CC BY 4.0) need their own attribution lines.
  Commercial map imagery (Google, Apple, Bing) must not be traced.

## 5. Gaps and likely mis-tagging to check when the data arrives

These are expectations from how Australian outback roads are usually mapped,
not findings from this data.

- **Surface and tracktype are often missing** on remote tracks. Expect a large
  "(untagged)" share in the km table. Default rule for the game:
  `highway=track` with no surface is unsealed (dirt, sand or gravel by local
  terrain), never paved.
- **`4wd_only=yes` is under-used.** Many tracks that need 4WD are just
  `highway=track`. Gorge and coast tracks in Cape Range (Charles Knife Road,
  Shothole Canyon Road, the Yardie Creek crossing south to Ningaloo Station)
  may lack it.
- **Seasonal and tidal access** (the Yardie Creek sand bar, flood closures of
  gorge roads) is rarely tagged or only in `*:conditional` tags. Model it as
  game rules, not from OSM.
- **Station tracks** (Ningaloo, Warroora, Cardabia) may carry `access=private`
  or no access tag at all; check before routing players there.
- **Gorges** have no approved tag. Expect named `natural=valley` ways or nodes,
  only a waterway named "... Creek", or nothing; Mandu Mandu, Yardie, Charles
  Knife and Shothole may need hand placement.
- **Dunes**: `natural=dune` is in use but not approved; most dune fields are
  `natural=sand` or not mapped.
- **Coastline vs reef**: Ningaloo Reef is `natural=reef` (if mapped), not part
  of the coastline. The coastline may be split into many ways that need joining.
- **Famous tracks may be named differently**: "Telegraph Track" or "OTT" for
  the Old Telegraph Track; CSR sections named by well numbers; the French Line,
  QAA Line and Rig Road partly mapped as unnamed tracks inside the Munga-Thirri
  (Simpson Desert) parks; the Gibb River Road as `secondary` with mixed
  surfaces; the "Old" vs "new" Gunbarrel Highway. The converter matches names
  only; anything it reports MISSING should be checked by `ref` and by route
  relations before being drawn by hand.

## 6. Counts and sizes

None yet: the fetch was blocked (section 1). The output folders exist and are
empty: `/tmp/claude-0/s/925451615453/scratchpad/geo/osm-raw/` and
`/tmp/claude-0/s/925451615453/scratchpad/geo/osm/`.
