# World plan: one Australia at real scale, streamed in the browser

- **For:** TOUR'N AUS (`prototypes/tourn-aus/`), three.js r186, Jolt (jolt-physics 1.1.2 wasm-compat), Recast
- **Author:** engine-programmer agent, 2026-12-18
- **Status:** PROPOSAL. Nothing here is approved. The coordinate frame (§1), the tile pyramid (§2) and the
  data-layer split (§4.1) are architecture decisions for the technical-director and lead-programmer to accept
  or change. Each should become an ADR once accepted.
- **Read with:** `licensing-real-names.md` (data licences, ODbL, names, cultural sites) and `roads-osm.md`
  (OSM queries; the fetch is blocked for now). Notes from the elevation, land-cover and multiplayer agents
  were not in `design/research/` when this was written. §9 lists what this plan needs from them.
- **Number tags:** **[computed]** means worked out here with a script in this session (method in the
  appendix). **[estimate]** means engineering judgment, to be measured in the step that names it.
  **[unverified]** means not checked against a reference this session.

---

## 0. Summary

1. **Lat/lon is the source of truth for everything authored** (places, hero sites, quests, saves). The game
   runs in **one flat metric frame for the whole continent**: GDA2020 Lambert Conformal Conic with standard
   parallels 18 S and 36 S and central meridian 134 E (the Geoscience Australia "GA LCC" projection),
   shifted so that `x` runs east from 0 and `z` runs south from 0, with `y` as height above sea level. This
   is the same axis convention the game uses now (+x east, +z south, y up). The frame is conformal, so
   corners and slopes keep their shape. Scale error across Australia is between −1.2 % and +3.5 %, and
   north turns by at most about 10° **[computed]**. Moving the origin is still only a translation, which is
   what `World.setOrigin` already does.
2. **Positions are float64 on the CPU. Float32 only ever holds offsets under 8 km from a local anchor.** No
   Float32Array, instance matrix, shader varying, Jolt body or Recast input may contain an absolute
   coordinate. Today all of them do (§0.1).
3. **Terrain is a quadtree over a 4,194,304 m (2^22 m) square in that frame.** Every level has 256
   intervals per tile edge, so the spacing at level L is 2^(14−L) m. L9 is 32 m (the national DEM), L11 is
   8 m and L12 is 4 m (LiDAR regions), and L14 is a 256 m tile at 1 m. That is exactly today's cell and the
   Jolt patch spacing. Data is shipped up to L9 everywhere (about 153 k land tiles, about 4 GB of heights
   **[estimate]**). Detail below 32 m is synthesised in the client. It is mean-preserving, so the real
   shape is unchanged.
4. **Licensed layers stay in separate files, and the client puts them together at runtime.** Elevation and
   land cover are CC BY (plus the Copernicus credit). OSM roads and POIs are ODbL, in their own published
   bundle. Hero content is hand-made and owned by us. Road shaping is never baked into the height tiles, so
   the terrain files do not become an ODbL derivative.
5. **Steps:** (a) the North West Cape region in the current engine, packed offline. (b) The tile pipeline
   and CDLOD terrain over one 524 km L3 tile (Exmouth, Onslow, Carnarvon, Kennedy Range, Mt Augustus).
   (c) The continent at L0 to L9, with detail regions. (d) World cells for a 1500-player server. **The first
   task of step (a) needs no data download:** `geo.js` and its tests, then the precision fixes, proven by a
   probe that parks the wagon at Exmouth's real coordinates.

### 0.1 What breaks in today's engine at continental coordinates

The facts below were read from the code on 2026-12-18. Line numbers are approximate, because other agents
are editing `index.html` in parallel.

| Where | What it does now | Why it breaks at x ≈ 2×10^5 to 4×10^6 m |
|---|---|---|
| `world.js` `buildCell` (~l.1558) | Terrain vertices are written at absolute world x, z into a Float32Array | Float32 spacing at 4.2×10^6 is 0.5 m **[computed]**. That gives cracks, jitter and wobbling terrain. |
| `world.js` `plantCell` (~l.1671) | Rock, tuft and tree instance matrices hold absolute positions | The same 0.5 m quantisation. Trees float off the ground or sink into it. |
| `world.js` terrain shader (`vTPos = position`, l.757, l.777) | Texture UVs and noise come from object-space position, which today equals world position | UVs at 10^6 lose precision, the `sin` hash breaks, and textures swim |
| `world.js` rock shader (`vRW = … + uOrigin`) | Rebuilds the world position on the GPU for triplanar UVs | The same |
| `world.js` `HALF/CELL/NCELL` (l.11), `cellKey = i*100+j` (l.1519), the far mesh (`farCoords`, l.1462), `mapStep` (MAP_N 256, ±HALF) | A fixed 4 × 4 km box | It has no notion of a world bigger than 16 × 16 cells |
| `world.js` `sample()` (l.449, l.455), `onRoadway` (l.1408), `nearRes` (l.420) | Loops over **every** road for every sample | With thousands of OSM ways, every vertex costs O(roads) |
| `world.js` `roadRibbon` (l.1645) | Walks every point of a road for every cell | O(points × cells) on a 220 km highway |
| `phys.js` (header: "World coordinates throughout") | Jolt bodies, the heightfield `mOffset` and statics all sit at absolute coordinates | jolt-physics 1.1.2 wasm-compat is single precision (`vendor/jolt.js` header). At 2×10^6 m one float step is 0.25 m, so the wagon cannot rest or crawl. |
| `index.html` `buildPatch` (Recast) | `new Float32Array(pos)` of absolute x, z | Navmesh cells quantised to 0.25 to 0.5 m |
| `index.html` stars (~l.1239) | Sky turned for "latitude 25 S" | It should follow the player's latitude |
| `index.html` `sunAt(hour)` / `nightness(hour)` | Sun from local hour only | It should follow longitude, latitude and date |
| `index.html` `drawGps` / `drawMap` | Draw the 256² `mapCanvas` over ±2048 m and loop named roads | Assumes a single 4 km map |
| `index.html` (~l.2362) | Re-origin when the car is 200 m from the origin, rounded to 1 m | **Keep this.** It is already the right mechanism for rendering. |

---

## 1. Coordinates

### 1.1 Source of truth

- **Authored data stores geodetic positions:** latitude and longitude in GDA2020, which is the same as WGS84
  to within about 2 m (a game can ignore the difference). Heights are metres above sea level (AHD/EGM). A
  direction is a **true** bearing. Store lat/lon as decimal degrees with 7 decimals, or as int32 in units
  of 10^-7 degrees (about 1.1 cm). This applies to places, hero site anchors, quest targets, comps courses,
  player camps and save files.
- **Generated data uses the game frame.** That means terrain, material, road and map tiles. It can always
  be rebuilt from the sources, so a frame change costs a pipeline run, not a rewrite of the content.
- **The hero site frame.** A hand-made site (the roadhouse yard, Beer Hill, a hard track) is
  `{anchor lat/lon, true bearing, local layout in metres}`. At load time it becomes
  `toGame(anchor) + rotate(layout, bearing − γ)`, where γ is the meridian convergence (§1.6). Its layout
  is not scaled. The scale error is under 3.5 m over 100 m, which nobody can see, and it keeps buildings
  their true size.

### 1.2 The game frame

The GRS80 ellipsoid with Lambert Conformal Conic, 2 standard parallels: lat_1 = −18°, lat_2 = −36°,
lat_0 = 0°, lon_0 = 134°E, and no false easting or northing. Those are the published "GDA2020 / GA LCC"
parameters. The EPSG code (believed to be 7845; GDA94 used 3112) is **[unverified]**, but the code below
defines the maths itself, so nothing depends on the number.

```
E, N   = LCC(lat, lon)                      // metres, Snyder's ellipsoidal formulas (geo.js)
x      = E − E0          E0 = −2 200 000 m  // 0 at the root square's west edge, + east
z      = N1 − N          N1 =   −905 696 m  // 0 at the root square's north edge, + south  (N1 = N0 + 2^22, N0 = −5 100 000)
y      = height above sea level (m)
```

The root square spans x, z in [0, 4 194 304). It holds every point from Dirk Hartog Island (x ≈ 115 km) to
Cape Byron (x ≈ 4 090 km), and from Boigu Island in the Torres Strait (z ≈ 212 km) to South East Cape in
Tasmania (z ≈ 4 060 km) **[computed]**. Lord Howe, Norfolk and the external territories are outside it.
They are not planned.

| Place | x (km) | z (km) | Scale k | Convergence γ |
|---|---|---|---|---|
| Vlamingh Head (North West Cape) | 167.3 | 1 746.6 | 0.992 | 9.1° |
| Exmouth | 172.6 | 1 760.2 | 0.992 | 9.1° |
| Coral Bay | 157.5 | 1 897.1 | 0.990 | 9.2° |
| Alice Springs | 2 187.9 | 1 793.8 | 0.989 | 0.05° |
| Cape York | 3 158.2 | 380.2 | 1.028 | 3.9° |
| Kosciuszko | 3 477.5 | 3 267.9 | 1.001 | 6.5° |
| South East Cape (Tas) | 3 267.1 | 4 059.7 | 1.032 | 5.9° |

All values **[computed]**. γ is a magnitude; geo.js finds its sign by finite difference (§1.6). k is below
1 between the standard parallels and above 1 outside them. Its range over Australia is 0.988 to 1.035.

### 1.3 Why this frame, and not the others

| Option | For | Against | Verdict |
|---|---|---|---|
| **One continental LCC frame (chosen)** | Flat and metric everywhere. y is always up, which the heightfields, Jolt gravity, `height(x,z)` and every gameplay distance assume. Moving the origin is a pure translation, as today. Tiles are squares in game metres, so a data tile, a render node, a physics patch and an object cell are the same thing at different levels. | Scale is off by up to 3.5 % (corrected for display, §1.6), and grid north is not true north (up to ~10°). There is no off-the-shelf web-map tooling for a custom quadtree (QGIS and GDAL read it fine). | **Recommended** |
| Web Mercator XYZ (like web terrain services) | The tooling exists (terrain-RGB, tippecanoe, MapLibre) | Scale is 1.02 at Cape York and 1.38 in Tasmania **[computed]**, so tile ground size changes by 35 %. The game would still need its own metric frame and a reprojection per vertex. | Rejected for the game. Fine for a marketing web map. |
| UTM / MGA zones 49 to 56 | k within 0.04 % inside a zone | Eight zone seams 6° apart. Crossing one rotates everything loaded by up to 3°, so every loaded mesh and body must be rebuilt or transformed. | Rejected |
| ECEF (globe) with float64 | Exact everywhere | "Up" turns by up to 36° across the continent. The y-up heightfield code (Jolt `HeightFieldShape`, `height(x,z)`, Recast) would need a local rotation per region, which brings seams back. | Rejected for gameplay. Curvature is kept for display only (§1.5). |

### 1.4 Precision rules (these are the floating-origin contract)

| Value | Float32 spacing **[computed]** |
|---|---|
| 1 000 m | 0.00006 m |
| 8 192 m (one L9 tile) | 0.001 m |
| 70 000 m | 0.008 m |
| 1 000 000 m | 0.06 m |
| 4 200 000 m | 0.5 m |

- **R1.** Positions live in JS numbers (float64; spacing at 4.2×10^6 is about 10^-9 m). `THREE.Vector3`,
  `Object3D.position` and `Matrix4.elements` are plain JS numbers, so matrix composition on the CPU stays
  float64. It drops to float32 only after the camera-relative product.
- **R2.** No typed array holds an absolute coordinate. Geometry is **tile-local**: the origin is the tile's
  north-west corner. The mesh's `position` is `tileOrigin − renderOrigin`, set again on every re-origin.
  Instanced vegetation and rocks are tile-local under a group placed the same way.
- **R3.** The render origin works as today: re-origin when the camera is 200 m from the origin. The origin
  snaps to a 1 m grid (better: to 256 m, so tile offsets stay exact integers).
- **R4.** Jolt has its **own physics origin P** (§2.8). Bodies are at `world − P`. When the wagon is 1 km
  from P, re-centre between steps: move the wagon body (`SetPositionAndRotation`) and any remote kinematic
  cars, and rebuild the ground patch and the statics (they are rebuilt all the time anyway). Within 1 km the
  float32 spacing is 0.06 mm. Whether JoltPhysics.js ships a double-precision build is **[unverified]**;
  this plan does not need one.
- **R5.** Recast patches are built in patch-local coordinates (subtract `cx`, `cz`) and their paths are
  converted back.
- **R6.** Shaders never reconstruct a world position. Texture coordinates use a **per-tile phase**: for
  each layer scale s, `fract(tileOrigin / s)` is computed in float64 on the CPU and passed as a uniform or
  instance attribute, so UVs run on without a seam across tiles. GPU noise is replaced by a tiling noise
  texture sampled with the same phase.
- **R7.** Network positions use int32 centimetres in the game frame (x, z < 4.2×10^8 cm < 2^31). That is
  for the multiplayer agent to confirm.

### 1.5 Depth, horizon and curvature

- **Depth range.** Near is 0.1 m. Far is 30 km on LOW and 150 km on HIGH. The engine reference says r179
  renamed the option to `WebGLRenderer({ reversedDepthBuffer })` (docs/engine-reference/web/threejs.md,
  sourced). It needs `EXT_clip_control`, and whether that exists on iOS Safari is **[unverified]**. The
  fallback that works everywhere is **two passes**. The far pass draws coarse terrain and sky with near
  500 m and far 150 km. Then depth is cleared, and the near pass uses near 0.1 m and far 1 km.
  `logarithmicDepthBuffer` is the last resort, because writing `gl_FragDepth` costs early-z on phones.
- **Curvature, for display only.** The terrain, water and far-object vertex shaders lower each vertex by
  `d² / (2R)`, where d is the horizontal distance from the camera and R = 6 371 km. That is 0.08 m at 1 km
  (invisible), 6.4 m at 9 km (today's horizon), 31 m at 20 km and 196 m at 50 km **[computed]**. Physics
  and gameplay stay flat. Without this, the view across Exmouth Gulf from the Cape Range would show
  coastlines and islands that the real horizon hides.

### 1.6 North, bearings, distance and time

- **Convergence γ(x,z):** the angle between grid north (−z) and true north. geo.js computes the true-north
  unit vector by finite difference, `normalize(toGame(lat+ε, lon) − toGame(lat, lon))`, so no sign
  convention can go wrong. The compass, the "North is up" map label, the sun azimuth, wind directions and
  any authored bearing go through it.
- **Scale k(x,z):** one game metre is 1/k real metres. The odometer, trip distance, fuel burn per real
  kilometre, the speedometer and the "Exmouth 150 km" signs divide by k. Physics stays in game metres. The
  driving feel differs by at most 3.5 % in the far north and in Tasmania, and by under 1 % on the cape.
  This is a choice to confirm: it keeps road signs and travel times honest.
- **Solar time** comes from longitude: the sun position uses (lat, lon, UTC game time, day of year). §6
  has the details.

### 1.7 Tile addressing (shared by data, rendering, physics, objects and the server)

- Level L has tile edge S_L = 2^(22−L) m: L0 = 4 194 km, L9 = 8 192 m, L14 = 256 m.
- `i = floor(x / S_L)` and `j = floor(z / S_L)`. These are exact in float64.
- The key is `L·2^28 + i·2^14 + j`, which fits under 2^32 for L ≤ 14 and is an exact integer in a JS
  number. Avoid bitwise operators on it (they are signed 32-bit). URLs use `L/i/j`.
- **An L9 tile is the "world cell"** for objects, persistence and server interest (§7d). It is also the
  largest region where float32 local offsets stay at or under 1 mm (R2).

---

## 2. Terrain at continental scale

### 2.1 Sources (the elevation agent owns the choice; these are the requirements)

- **The shipped ground must be bare-earth (a DTM).** Copernicus GLO-30 is a surface model (DSM): canopy
  and buildings are baked into its heights (licensing memo §3.1). Forest country (the east coast, the
  south-west, the tropical north) would come out as raised blobs.
- **Base:** Geoscience Australia's 1-second SRTM-derived DEM-S (smoothed, with vegetation offsets removed,
  CC BY 4.0), if the elevation agent confirms it. Copernicus GLO-30 is the cross-check and fills gaps.
  SRTM is the public-domain fallback. **No FABDEM-based product** (it is non-commercial, memo §3.2).
- **Detail regions:** GA 5 m LiDAR DEMs (CC BY 4.0) where they exist, then state LiDAR by licence. The
  licence of each ingested tile is recorded in the pipeline's manifest.
- **Near-shore bathymetry:** GA AusBathyTopo 250 m (CC BY) for lagoon and gulf floor shading, clamped at
  −50 m. **[unverified]**: the resolution and the current release.
- **Coastline:** prefer GA's coastline (CC BY) to OSM's, so the terrain layer stays free of ODbL (§4.1).

### 2.2 The pyramid

Tile counts come from a coarse 75-point outline of the mainland and Tasmania (area 7.60 M km², against
about 7.69 M km² true) rasterised at 1 km **[computed]**. The real coastline is more crinkled, so allow
+10 %. Bytes per tile are **[estimate]**, to be measured in step (b).

| L | Tile edge | Spacing | Tiles on land and coast | Heights (≈ KB/tile) | Heights total | Material total (≈ 15 KB/tile) |
|---|---|---|---|---|---|---|
| 0 to 5 | 4 194 to 131 km | 16 384 to 512 m | 727 (1, 4, 13, 46, 149, 514) | 30 | 22 MB | 11 MB |
| 6 | 65.5 km | 256 m | 1 915 | 30 | 57 MB | 29 MB |
| 7 | 32.8 km | 128 m | 7 366 | 28 | 206 MB | 110 MB |
| 8 | 16.4 km | 64 m | 28 868 | 25 | 722 MB | 433 MB |
| **9** | **8.19 km** | **32 m** | **114 279** | 22 | **2.5 GB** | 1.7 GB |
| 10 | 4.10 km | 16 m | (454 772) | — | not shipped: synthesised | — |
| 11 | 2.05 km | 8 m | detail regions only | 30 | ~72 MB per 100 × 100 km region | 36 MB |
| 12 | 1.02 km | 4 m | hero tracks and sites only | 30 | small | small |
| 13 and 14 | 512 m / 256 m | 2 m / 1 m | never shipped: synthesised near the player (§2.8) | — | — | — |

The national total to L9 is about 153 k tiles: heights about 3.5 to 3.9 GB, material about 2.3 to 2.5 GB.

Why stop the national data at L9: the source is about 30 m, so a 16 m L10 would be four times the bytes
for no new information. A detail region is any area with LiDAR, and a few high-value touring corridors
could have it too.

### 2.3 Tile format (sketch for the ADR)

- **Heights:** 257 × 257 corner-aligned samples (256 intervals), plus a 1-sample apron on every side,
  which makes 259². The apron gives seamless normals without fetching neighbours. The quantisation is
  global: `h = 0.05·q − 50 m` with q a uint16, so the range is −50 to 3 226 m (Australia runs from −15 to
  2 228 m). Encoding: a 2D Lorenzo predictor (`a + b − c`) on q, residuals as int16, then `deflate-raw`.
- **Material:** 256² cell-centred texels, 4 bytes each: biome/landcover class, vegetation cover 0 to 255,
  water frequency 0 to 255, and soil/geology class. Compressed with `deflate-raw`.
- **Container:** a 16-byte header (magic, version, layer, L, i, j, payload length), then the payload.
  The worker decodes it with `DecompressionStream('deflate-raw')`. That works on any static host and does
  not depend on the CDN honouring `Content-Encoding`. Brotli via `Content-Encoding: br` is a later
  option, if measurement shows it about 15 % smaller and the chosen CDN passes it through unchanged
  **[unverified per CDN]**.
- **Existence bitsets:** one bit per possible tile, per level and layer. L9 is 512² bits, which is 32 KB.
  The client never asks for an ocean tile that does not exist, so there are no 404 storms.

### 2.4 Pipeline (offline: `tools/world-pipeline/`)

1. Fetch the sources. This needs the owner to allow the hosts; `roads-osm.md` §1 shows them blocked.
   Record the licence of every file.
2. `gdalwarp` each source into the game frame (a PROJ string with the §1.2 parameters, then the E0 and N1
   shift). Use `-r average` for downsampling and `-r cubic` for upsampling. Run the DEM-S/Copernicus seam
   check on overlaps: flag any 1 km block where they differ by more than 15 m RMS.
3. Cut the tiles bottom-up. L9 comes from the 32 m mosaic. Each coarser level comes from a 2× box filter
   of the level below, so the levels nest. Write a tile only if it touches land or lies within 2 km of the
   coast.
4. Encode, hash and write `manifest.json`: frame parameters, layer licences, levels and the per-region
   max L. **The pipeline is deterministic:** the same inputs give the same tile hashes, and step (b) tests
   that.
5. Cost: a 1-arcsec mosaic of Australia is about 18 G pixels including sea **[estimate]**. That is hours
   on one workstation with about 50 GB of scratch disk, not days.

**Shared code.** geo.js (the projection and tile maths), the road-profile function (today's
`roadProfile`) and the detail-synthesis function live in **one** JS module each. The Node pipeline, the
browser worker and (in step d) the server all import them, so all three compute the same ground.

### 2.5 Client terrain: CDLOD

Step (a) keeps today's CPU cell builder (`buildCell` reading `sample()`). Step (b) replaces it with
**CDLOD** (Strugar 2009, continuous distance-dependent LOD):

- **Selection:** a quadtree walk over the levels each frame. A node at level L is drawn when the camera is
  within `c·S_L`; otherwise it subdivides if its children's data is resident, or else it stands in for
  them. That means no holes, matching today's far-mesh stand-in rule. `c` is 2.0 on HIGH and 1.5 on LOW.
- **Drawing:** one shared grid mesh (64² on HIGH, 32² on LOW; the finest two levels use 128² or 64², the
  same as today's `seg0`). It is an `InstancedMesh` with per-instance node origin (relative to the render
  origin), size, texture-array layer, morph range and per-tile texture phase. **Terrain takes 2 to 4 draw
  calls in total.**
- **Heights on the GPU:** a `DataArrayTexture` of `R16UI` (259², one layer per resident tile), read with
  `texelFetch` on a `usampler2DArray` in the vertex shader. Decode: `h = base + q·step` per layer. Shipped
  tiles use step 0.05 m. Near tiles synthesised in the client use a finer per-tile step (1 mm to 5 cm, set
  by the tile's height range). WebGL2 guarantees 16 vertex texture units and 256 array layers, so plan for
  at most 256 resident tiles per array. Normals are central differences in the shader, using the apron.
  The three.js wiring is **[unverified against r186]**: `RedIntegerFormat` / `internalFormat = 'R16UI'`,
  and per-layer updates via `DataArrayTexture.addLayerUpdate`. The fallback is
  `renderer.copyTextureToTexture` or a raw `texSubImage3D`.
- **Morph:** in the outer 30 % of a node's range, vertices morph toward the parent grid, so the switch is
  continuous with no popping.
- **Fallback path:** if a device fails the `R16UI` vertex-fetch check, the worker builds CPU meshes per
  node with skirts (today's method, moved off the main thread). This costs more memory and is kept for
  compatibility.

### 2.6 Cracks

CDLOD morphing closes T-junctions between levels. The heights still differ slightly where a fine node
reads L9 data and the coarse node next to it reads box-filtered L8 data. To cover that:

- every node draws a 2 m skirt (today's cells already have skirts), and
- the probe in step (b) renders 20 fixed views of black terrain over a white clear, with skirts off and
  then on, and counts white pixels inside the terrain silhouette. The target is 0 with skirts on.

### 2.7 Micro-detail that does not change the real shape

Data at 32 m cannot carry wheel ruts, ledges, ripples or gilgai, so the client adds them. The rule:
**every procedural layer is mean-corrected per DEM cell.**

```
base(x,z)   = Catmull-Rom interpolation of the finest data tile  (passes through every real sample)
delta(x,z)  = Σ biome detail layers (zero-mean gradient noise, wavelengths 0.5–24 m, amplitude from material + slope)
delta      -= boxFilter(delta, 32 m)        // summed-area table over the 257² synth grid; cheap
h           = base + delta, then roads (§4.3), channels (§3.5) and hero stamps override in that order
```

- **Biome detail recipes** (data-driven, `CATALOGUE.terrainDetail`):
  - dune crest sharpening and slip faces on mapped linear dunes (Simpson, Great Victoria, Strzelecki);
  - 5 to 15 cm ripples on loose sand (normal map near the camera, not geometry);
  - rock steps and terraces on rocky slopes, by geology: sandstone ledges, laterite breakaway cap rock
    using today's `capProfile`, and granite as rounded slabs;
  - gilgai hummocks on cracking-clay plains (from the soil grid);
  - claypans and salt-crust flats as flattening.
- **Gibber and bulldust** are surfaces, not geometry (§3.3).
- **Corrugations** on unsealed roads (0.5 to 1 m wavelength, 3 to 8 cm) are finer than the 1 m physics
  grid, so they become a **tyre-contact displacement** in `vehicle.js`, driven by the road's surface and
  traffic class. They are not heightfield geometry. A test checks that tyre-level displacement averages to
  zero.
- **Test:** over 1 000 random 32 m cells, the mean of `delta` is under 3 cm, and the synthesised height at
  every DEM sample point equals the data within 5 cm.

### 2.8 Near-field synthesis and the physics patch

- **The world worker synthesises L12 to L14 tiles** (1 km at 4 m, 512 m at 2 m, 256 m at 1 m) in rings
  around the wagon. Each runs the shared `groundAt` composition over a 257² grid and takes about 5 to
  15 ms in a worker **[estimate]**. At 110 km/h the L14 ring needs about 0.6 tiles a second **[computed]**,
  which is about 1 % of one worker.
- **One copy.** The worker transfers each synth tile's `Uint16Array` (plus base and step) to the main
  thread. The main thread uploads it to the height array **and** keeps it for CPU height queries. The
  render mesh at the finest LOD and the Jolt heightfield read **the same samples**, so wheels neither sink
  nor float.
- **Physics:** `phys.js` keeps today's design: a 96 × 96 patch at 1 m ahead of the wagon
  (`joltPatchSamples`, `joltPatchSpacing`, `joltPatchRowsPerFrame` in `config.js`). `fillRows` now copies
  rows from the cached L14 tiles instead of evaluating procedural height per sample. That is far cheaper,
  so the patch can be bigger or built in one frame. `mOffset` is relative to the physics origin P (R4).
- **`World.height(x,z)` anywhere:** bilinear from the finest cached tile. If nothing is cached there
  (bots, signs or roos beyond the ring), it calls `groundAt(x,z)` directly, which is the same function the
  worker runs, so the result is the same.

---

## 3. Surfaces, vegetation and rocks from data

### 3.1 Data layers (the land-cover agent owns the final choice; all believed CC BY 4.0, to verify)

| Need | Dataset | Resolution |
|---|---|---|
| What grows there | NVIS Major Vegetation Groups and Subgroups (present-day extent) | ~100 m |
| What is on the ground each year | DEA Land Cover (Landsat, annual, Level 3 and 4: lifeform, cover, water seasonality); DLCD as a coarse cross-check | 25 m (DLCD 250 m) |
| Sand, clay, depth to rock (bogging, gilgai, bulldust) | Soil and Landscape Grid of Australia (TERN/CSIRO) | 90 m |
| Rock type and colour (laterite, granite, sandstone, limestone, basalt) | GA Surface Geology of Australia 1:1M | vector |
| Water: channels and how often wet | GA Surface Hydrology lines and polygons; DEA Water Observations from Space (WOfS) summary | vector / 25 m |
| Ground colour (optional) | DEA GeoMAD / geomedian (Landsat or Sentinel-2), as a low-frequency **macro tint** only | 25 m / 10 m |
| Climate zone (weather tables) | BoM Köppen climate classification grids **[licence unverified]** | ~5 km |

**Decision for the user.** The brief says "Avoid … satellite imagery". The licensing memo (§3.4) reads
that as commercial imagery and finds open Sentinel-2 and DEA products acceptable. The macro tint (which
gives the Pilbara's real red and the white of salt lakes) needs the user to confirm that reading. It is
optional, and the game works without it.

### 3.2 Biomes

The pipeline reduces the layers to a **biome class plus modifiers** per 32 m texel. The client turns
those into ground layers, scatter and surfaces through data tables (`CATALOGUE.biomes`), not code.

| Biome | Main sources | Ground layers (photo sets) | Scatter (near: meshes; mid: impostors) | Driving surfaces |
|---|---|---|---|---|
| Red centre (sand plains, dunes, ranges) | NVIS hummock grassland, desert oak/mulga; soil sand %; geology | pindan/red sand, red rock, gibber, claypan | spinifex, desert oak, mulga, termite mounds (north), boulders | soft sand, gibber, bulldust, rock |
| Tropical savanna (Kimberley, Top End, Cape York) | NVIS tropical eucalypt woodland, grassland; WOfS | laterite gravel, black soil, grass | woollybutt and stringybark, pandanus, boab (Kimberley), cathedral termite mounds, tall grass | gravel, black soil (bog when wet), creek sand, rock |
| Coastal heath and dunes | NVIS heath, naturally bare sand; coastline distance | white sand, wet sand, limestone, heath | coastal heath, dune grass, banksia, saltbush | beach sand, wet sand, limestone |
| Mallee | NVIS mallee woodland and shrubland | sandy loam, red-brown sand | multi-stemmed mallee, porcupine grass, saltbush | sand, loam |
| Wheatbelt | DEA LC cultivated; NVIS cleared | paddock (seasonal colour), gravel, salt scald | fence lines, salmon gums along roads, wheat bins (hero), salt lakes | gravel, loam (mud when wet), salt crust |
| Alpine | NVIS alpine; elevation over 1 400 m | tussock, granite, snow (weather) | snow gums, tussock, granite tors | gravel, mud, snow, rock |
| Rainforest | NVIS rainforest and vine thicket | dark loam, leaf litter, wet rock | dense canopy (impostor-heavy), vines, tree ferns | mud, roots, creek crossings |
| Nullarbor | NVIS chenopod shrubland; limestone geology | limestone, pale loam | saltbush, bluebush; treeless | limestone, loam |
| Plus: mangroves and tidal flats, salt lakes, river red gum corridors | NVIS mangroves; WOfS; hydrology | mud, salt, creek bed | mangroves, river red gums (the existing ForgeGUI gum) | mud, salt crust, creek sand |

The current game already has a lot of this. Its 8 ground layers (`LAYERS` in world.js: pindan, rock, sand,
wetsand, grass, mud, gravel, creekbed) and its scatter kinds (spinifex, shrub, saltbush, tree, gum,
duneGrass, boulder) become the first "Pilbara coast" palette. A tile can use up to **8 layers from a
16 to 24 layer palette**. The tile's material header lists its 8 palette indices, so the shader stays an
8-way blend, as today.

### 3.3 From data to the shader

- The worker computes per-vertex layer weights for near tiles, as today's `layerWeights()` does, from
  biome, cover, water frequency, soil, slope, curvature and road distance. It writes them as two RGBA8
  splat layers per tile, in a second texture array.
- Far nodes use the shipped material tile directly: the class gives a palette colour, modulated by the
  macro tint.
- **New surfaces for `vehicle.js` `CATALOGUE.surfaces`:**
  - bulldust: deep powder, high drag, low grip;
  - black soil: fine when dry, a bog when wet (tied to `Weather` wetness);
  - gibber: stony, hard on tyres;
  - salt crust: it can break through to mud;
  - corrugation: tyre displacement, §2.7.

### 3.4 Scatter

`plantCell` becomes a worker job per L11 tile (2 km).

- It stays deterministic: hashed on the global tile indices, as `hash2` is today.
- Densities and kinds per biome are data.
- Placement keeps today's rules: off roads, off water, nothing on cliff faces, rocks in clusters.
- Output goes to tile-local instance buffers (R2).
- Distance tiers, as a starting point: meshes within 150 m (LOW) or 400 m (HIGH); octahedral impostors to
  1 km or 3 km; beyond that the forest is only canopy colour and a slight height lift in the terrain
  material. **Dense forest is the biggest draw and memory risk on phones**, so its numbers must be
  measured in step (c).
- Rocks follow geology, using today's 6 hull shapes with per-geology tint and proportions: granite tors
  are rounded and large; sandstone is blocky; laterite is flat, dark and varnished; limestone is pale and
  pitted (the Pinnacles and Cape Range). Big rocks still become Jolt colliders through `collidersNear`.

### 3.5 Water and coast

- **The coast** comes from a signed distance to the GA coastline, stored as a channel or small layer per
  tile. It drives the beach and wet-sand bands, the surf and the sea mask. It replaces `coastX(z)`.
- **Tides.** Sea level is 0 plus a regional tide (`tide(t, region)`), with real ranges: about 2 m at
  Exmouth and up to about 10 m at Broome and Derby **[estimate, source to confirm]**. The tide sets
  beaches, crossings such as Yardie Creek's sand bar, and the existing fishing tide preferences.
- **Creeks and rivers** become channel stamps along GA hydrology lines: width and depth by stream order,
  carved into the synthesised ground the way `creekX`/`CREEK_BED` work today. Water in them depends on
  permanence (WOfS) and recent rain (`Weather`), so ephemeral creeks run after storms.
- **Fords and floodways:** an OSM road crossing a channel without a `bridge=*` tag. Each one becomes the
  game's ford logic at a real place.
- **Lakes and salt lakes:** from hydrology polygons and WOfS. Dry salt lakes are a surface, not water.

---

## 4. Roads and places

### 4.1 Keeping the licences apart

The coordinator's note and the licensing memo (§3.3) both set this rule.

| Bundle (own URL prefix and LICENSE file) | Contents | Licence |
|---|---|---|
| `terrain/` | heights, material, coast distance, hydrology channels | CC BY 4.0, plus the Copernicus credit where used |
| `odbl/` | OSM roads with their profiles, OSM POIs, OSM areas (beach, sand, wetland, if used) | **ODbL 1.0**. Published on a public "Map data" page, with the scripts and the snapshot date. |
| `hero/` | hand-made sites, stamps, hero tracks, signs, jobs, fictional business names | ours |
| `map/` | pre-rendered map raster tiles (a produced work from all three) | ours, with attributions |

Rules:

- The **runtime composes** the bundles in memory: terrain, then the OSM road shaping, then hero stamps.
  Nothing composed is written back to a shipped file. Road shaping is not baked into the height tiles.
- **Hero tracks are hand-drawn geometry.** They connect to the OSM network by snapping at runtime, never by
  copying OSM coordinates into the hero bundle.
- POIs are imported with `brand`, `operator` and business `name` stripped (memo §2.5). The client gives
  each fuel stop, roadhouse and caravan park a deterministic fictional name from its OSM id.
- Sensitive areas (memo §2.3 and §2.5) are a `hero/`-side exclusion layer:
  - Uluṟu cannot be driven or climbed: a collider fence and no recovery or camp spots on sacred sites;
  - Pine Gap and other defence prohibited areas are generic fenced land with no detail.
  - The cultural consultation before Central Australia, the Kimberley or Arnhem Land ships is a
    production dependency of step (c).

### 4.2 The road pipeline

1. **Source.** The Overpass host is blocked in this container (`roads-osm.md` §1). The plan therefore
   assumes the **Geofabrik `australia-latest.osm.pbf`** extract (about 1 GB **[unverified size]**) once the
   owner allows `download.geofabrik.de`, filtered locally with `osmium tags-filter`. The prepared Overpass
   queries stay usable for the cape box if `overpass-api.de` is allowed. **Fallback for step (a):** Main
   Roads WA's road network (CC BY 4.0, memo §3.1). It has the numbered roads but not every 4WD track.
2. **Graph.** Build ways split at junction nodes. Keep `highway`, `surface`, `tracktype`, `4wd_only`,
   `smoothness`, `width`, `lanes`, `bridge`, `ford`, `access`, `seasonal`, `name` and `ref`. Defaults
   follow `roads-osm.md` §5: an untagged `track` is unsealed, never paved.
3. **Profiles.** Run today's `roadProfile` (Gaussian smoothing over `smoothM`, easing into the host road,
   relaxing to the grade limit) on the DEM, per class. Majors are profiled first, so minors can join them.
   Bridges interpolate straight between abutments. The result is a design height `hc` per road vertex,
   **shipped in the `odbl/` road tile**. The client never needs neighbouring DEM tiles to profile a road.
4. **Tiles.** L9 road tiles hold polylines in tile-local units: uint16 at 0.25 m, delta and varint coded,
   with `hc` quantised the same way as heights. Segments within 30 m outside the tile are included
   (`ROAD_PAD`), so shaping at the edges is complete. Coarser map levels: L6 (sealed roads and named
   tracks, simplified) and L3 (highways).
5. **Size:** about 0.2 to 0.3 GB nationally **[estimate; `roads-osm.md` has no counts yet]**.

### 4.3 Ribbons and shaping in the client

- **Shaping** is today's `sample()` road logic: flatten under the carriageway; cut and fill batters out to
  `reach`; ruts on dirt; camber and steps on named hard sections. It runs in the worker's synthesis over
  **only the roads in that tile's segment index**. This fixes the O(all roads) loops (§0.1).
  `nearRoads(x,z)` returns a compact list of nearby hits (`{road, d, t, i, side}`), not an array with one
  slot per road. Callers that loop `World.ROADS`, such as `index.html`'s camp check and the GPS, switch to
  `World.roadsNear(x, z, r)`.
- **Ribbons** are built per L11 tile from the road tiles: tile-local, using today's materials and the
  `aMix` sand/mud masks. They stitch across tiles by (way id, vertex index). LOD 0 is within 1 km; beyond
  that, roads are painted into the terrain material as a coarse line mask.
- **Road class to look and feel** goes through a data table: bitumen (single-lane country highway with
  gravel shoulders), gravel, graded dirt, sand track, rocky 4WD.

### 4.4 Places

- **Towns, fuel, camps, rest areas, water, dump points, boat ramps, lookouts and national parks** come
  from OSM POIs (in the `odbl/` bundle), plus place names from the Composite Gazetteer (if its licence
  checks out, memo §2.1).
- They go in **per L6 tiles** (65 km) for detail. A national index for the map (towns, fuel, campsites;
  about 1 to 2 MB) is loaded lazily when the map opens.
- Names are data, with dual names, display order, source and date checked (memo §2.2).

### 4.5 Hero locations on top

- The **roadhouse workshop**, **Beer Hill**, **the Breakaway** and the **hidden beach camp** become
  `hero/` sites with real anchors.
- A **stamp** generalises today's `PADS`, `beerHill()`, `POCKETS` and `LANE_RUTS`:
  `{anchor, bearing, kind: pad|hill|pocket|ruts|ledges|channel, params, feather}`. It blends against the
  synthesised ground the way `bhBase` does now: the base level is the real ground averaged under the
  stamp's footprint.
- **The North West Cape already has the real thing.** The Yardie Creek sand-bar crossing is a famous
  4WD creek and sand crossing. The Cape Range gorge roads (Charles Knife Road, Shothole Canyon Road) are
  real. The coast has real dunes. Siting is the level designer's call. Two constraints:
  - Keep the fictional roadhouse away from real businesses (for example the real Minilya Roadhouse).
  - Put Beer Hill on land where sand driving is plausible. Off-track dune driving in Cape Range National
    Park is not allowed in real life; that rule could become a ranger mechanic.

---

## 5. Hosting and streaming

### 5.1 Layout and caching

```
/world/manifest.json                      short TTL (60 s): current version, frame, layers, licences, regions
/world/v{N}/exists/{layer}-L{L}.bits      immutable
/world/v{N}/terrain/{h|m}/{L}/{i}/{j}.tah immutable, Cache-Control: public, max-age=31536000, immutable
/world/v{N}/odbl/roads/{L}/{i}/{j}.tar    immutable    (+ /world/odbl/LICENSE, the public data page)
/world/v{N}/hero/{region}.json            immutable
/world/v{N}/map/{L}/{i}/{j}.webp          immutable
```

- **Object storage plus a CDN with Australian edge locations.** Egress is the cost driver. Cloudflare R2
  (no egress fee) or S3 with CloudFront are the obvious pair; the prices are **[unverified]**. That choice
  belongs to devops-engineer.
- Use one file per tile over HTTP/2 or HTTP/3. A single-archive format (PMTiles-style range requests) is
  possible later, but some CDNs will not cache multi-GB objects **[unverified]**.
- Content-addressed versions mean a release never invalidates the cache. Only `manifest.json` changes.

### 5.2 Storage totals [estimate]

| Layer | National to L9 | Notes |
|---|---|---|
| Heights | 3.5 to 3.9 GB | §2.2 |
| Material | 2.3 to 2.5 GB | §2.2 |
| OSM roads, POIs, areas | 0.2 to 0.3 GB | §4.2 |
| Map rasters, L0 to L8 (~39 k tiles at ~15 KB) | ~0.6 GB | Zoomed-in GPS views come from data already resident |
| Detail regions (L11, 8 m) | ~0.1 GB per 100 × 100 km region | Only where LiDAR exists |
| **Total** | **about 7 to 8 GB, plus regions** | |

### 5.3 What loads at start (after the title screen, which already exists)

1. The manifest (1 KB) and the existence bitsets for L0 to L8 (about 11 KB).
2. The CDLOD selection around the spawn point. HIGH (horizon 150 km) needs about 70 tiles across levels;
   LOW (horizon 30 km) about 40. At about 40 KB each (heights plus material), that is **3 MB on HIGH and
   1.6 MB on LOW** **[estimate]**.
3. Road, POI and hero data for the spawn's L6 tile: about 0.5 MB.
4. A synchronous synth of the L14 ring under the wagon, about 9 tiles and about 100 ms in the worker,
   before the handbrake releases.

**Total world data before driving is about 2 to 4 MB.** Today's bundled assets (`packed.js` 7 MB,
`packed-people.js` 15 MB) are a bigger start-up cost than the world. Fast travel to a far place repeats
steps 2 to 4, as a short "on the road" transition, not a loading screen.

### 5.4 Driving at 110 km/h (30.6 m/s) [computed rates, estimated bytes]

| Ring | New tiles per minute (ring radius 2.5 × tile edge) | Bytes per minute |
|---|---|---|
| L9 data | 1.1 | ~45 KB |
| L8 and coarser together | about 1.1 | ~45 KB |
| L11 / L12 detail regions | 4.5 / 9 | ~0.4 MB |
| L12 to L14 synthesised | 9 / 18 / 36 | 0 (worker CPU only) |

That is **0.1 to 0.5 MB a minute, or 6 to 30 MB an hour** of driving, which is fine on 4G and on
patchy outback mobile coverage.

- **Prefetch:** request L9 and road tiles 4 km ahead along the current road (or the heading off-road),
  with 60 s of look-ahead at 110 km/h. Mobile latency of 100 to 300 ms is then hidden.
- **Offline persistence:** a service worker with Cache Storage, with a budget of 200 MB on LOW and 1 GB on
  HIGH, checked with `navigator.storage.estimate()`. Safari can evict script-writable storage from sites
  that go unused **[unverified detail]**, so the cache is a speed-up, never a requirement.

### 5.5 Budgets (starting targets; step (b) measures them on real devices)

The brief notes that no real phone was available for testing.

| | LOW (phone) | HIGH (desktop) |
|---|---|---|
| Detailed view / horizon | 620 m (today's LOW `view`) / 30 km | 1 300 m / 150 km |
| Terrain draw calls | 2 to 4 (instanced CDLOD) | 2 to 4 |
| Total draws / triangles | ≤ 150 / ≤ 0.5 M | ≤ 600 / ≤ 2.5 M |
| Resident height tiles (R16UI 259²) | ≤ 128 (17 MB) | ≤ 256 (34 MB) |
| Material and splat arrays | ≤ 40 MB | ≤ 140 MB |
| Vegetation and rock instances | ≤ 15 MB, meshes to 150 m | ≤ 80 MB, meshes to 400 m, impostors to 3 km |
| World share of the JS heap | ≤ 120 MB | ≤ 400 MB |
| Main-thread world time per frame | ≤ 2 ms (uploads budgeted at ≤ 2 tile layers a frame) | ≤ 3 ms |
| Worker | 1 world worker | 2 world workers |

### 5.6 Threads

- **World worker(s):** fetch, decode, synthesise (L12 to L14), bake splats, scatter and build ribbons.
  Results come back as transferable ArrayBuffers.
- **Main thread:** CDLOD selection, uploads, physics and gameplay queries on the cached near tiles.
- **No SharedArrayBuffer.** It needs COOP/COEP cross-origin isolation, which some hosts (itch.io-style
  iframes) cannot give.

---

## 6. How today's systems carry over

| System | Today | Continental version |
|---|---|---|
| `World.height / sample / normalAt / floorAt / waterAt` | Procedural functions over ±2 km | **Same signatures.** x and z are game-frame float64. Backed by the tile caches and `groundAt`. `sample().surf` comes from biome and material plus roads. |
| `World.nearRoads`, `ROADS`, `ROAD` | Array with one slot per road; 4 global roads | Compact hit list; `roadsNear(x,z,r)`; `road(id)` looks in loaded tiles. The GPS draws loaded road tiles. |
| `World.collidersNear` | Searches 3 × 3 cells | The same, keyed by tile key. Statics are tile-local plus the physics origin. |
| `World.setOrigin / origin` | Render origin, re-centred at 200 m | Unchanged; R2 to R6 apply |
| `World.update(px, pz, budgetMs)` | Builds cells in time slices | CDLOD selection, upload budget, worker requests |
| `PLACES`, `DISCOVERIES`, `COURSES`, `PADS`, `POCKETS`, `BEER_HILL` | Literal x, z in world.js | Hero sites in `hero/` with lat/lon anchors (§1.1, §4.5). `data.js` jobs name place **ids**, not coordinates (today: `logbook: { x: 263, z: 621 }`). |
| `MESAS`, `coastX`, `creekX`, `highwayX`, `inlandRise`, `reliefH` | Procedural geography | Retired: the real DEM, coast and hydrology take over. `capProfile` lives on as breakaway sharpening where geology says cap rock (§2.7). |
| Far mesh and haze (`buildFar`, `setHaze`) | One 9 km mesh with a loaded-cell mask | CDLOD coarse levels to the horizon. Haze from weather. Curvature in the vertex shader (§1.5). |
| Water and sea | `coastX`, constant sea level, creek ribbon | Coast distance field, regional tide, channel stamps with weather-driven flow (§3.5) |
| Map and GPS (`mapStep`, `drawGps`, `drawMap`) | A 256² canvas of the 4 km box | Map raster tiles at far zoom. Near zoom is composited in the client from resident height and material tiles. Grid-north correction (§1.6). The legend changes from "Original terrain; no commercial map data" to the OSM credit line, with a link to "Map data & credits" (memo §3.5). |
| Weather (`weather.js`) | One seeded state machine | **Unchanged and still pure.** One instance per **weather cell** (an L4 tile, 262 km, or a climate zone), stepped with `seed = hash(cell)` and using per-Köppen-zone tables in `CATALOGUE.weather`: monsoon wet season and cyclones in the north, dust and clear skies in the centre, winter fronts in the south, snow in the alps. The client blends the neighbouring cells by distance. In step (d) the server owns it. The tests in `tests/weather.test.js` keep passing. |
| Day and night (`sunAt`, `nightness`, stars) | Local hour; stars fixed at 25 S | Solar elevation and azimuth from (lat, lon, game UTC, day of year). A parallel agent has started `sun.js` (NOAA equations, pure, with `tests/sun.test.js`). Feed it `toGeo(x, z)` and turn its azimuth by γ. There is one shared game clock; the sun rises about 2 h 40 min later at Exmouth than at Byron. The stars turn for the player's latitude. The HUD shows the local state time zone (WA, NT and QLD have no daylight saving). |
| Recast (`buildPatch`) | Absolute coordinates in a Float32Array | Patch-local (R5). Otherwise unchanged. Species by biome go through `wildlife.js` inputs (roos everywhere; emus, camels in the centre, wombats in the south). |
| Comps (`comps.js`) | Course in its own frame | Unchanged. The course comes from a hero site anchor and bearing. |
| Fishing | 4 habitats at fixed spots | Habitats from coast type, reef (Ningaloo), hydrology and tide. Species tables by region. |
| Physics (`phys.js`) | Absolute Jolt frame; patch from `World.height` | Physics origin P (R4). The patch copies from the synth tiles (§2.8). |
| Bot convoy | Follows `ROAD.track` | Follows the road graph from road tiles |
| Saves | x, z in the 4 km frame | lat/lon plus a frame version. Old saves start a new trip, or are migrated by translating the old frame onto the chosen site. |

---

## 7. Shippable steps, each one playable

### Step (a): the North West Cape in the current engine

**Region:** the `roads-osm.md` box (lat −23.9 to −21.75, lon 113.6 to 114.45). It runs from Vlamingh Head
and Exmouth, down the Cape Range and the Ningaloo coast, past Yardie Creek to Coral Bay and the
Minilya–Exmouth Road. In the game frame it is 123 × 247 km, at x 116 to 239 km and z 1 735 to 1 982 km:
496 L9 tiles, many of them sea **[computed]**.

It stays a one-shot. The rule is that it plays offline, so the region ships as packed files (like
`packed.js`) using **the step (b) tile format**. That way the pipeline is written once. Expect about 150
to 250 land and coast L9 tiles at about 40 KB, which is roughly 6 to 10 MB per bundle **[estimate]**.

Sub-steps, each playable:

1. **a1. `geo.js` and `tests/geo.test.js`. No data needed. This is the first task.**
   - Implement: GRS80 LCC forward and inverse; `toGame(lat, lon)` and `toGeo(x, z)`; `k(x,z)`,
     `trueNorth(x,z)` and `gamma(x,z)`; tile maths and keys.
   - Tests:
     - The lat/lon → game → lat/lon round trip is within 1 mm at 50 points across Australia.
     - The forward results match PROJ (`cs2cs`, installable from PyPI) within 1 mm at the §1.2 control
       points.
     - k at 18 S and at 36 S is 1.00000.
     - Tile key round trips work, and tile bounds nest across levels.
     - The sign of `trueNorth` at Exmouth is right.
2. **a2. Precision foundation, still on today's procedural 4 km world.** Apply R2 to R6:
   - cell-local terrain and ribbons;
   - tile-local instances;
   - per-tile texture phase in the terrain and rock shaders;
   - patch-local Recast;
   - the physics origin in `phys.js`;
   - tile keys instead of `i*100+j`.

   Then **translate the whole existing world to the cape's game coordinates** (a fixed offset of about
   x 172 km, z 1 760 km). The game plays exactly as before, but at Exmouth's real address. This proves the
   floating-origin contract before any real data arrives.
3. **a3. Real ground.**
   - Build the region from the DEM, with GA coastline and bathymetry, in `tools/region-build`.
   - `rawH` becomes Catmull-Rom of the region tiles plus the mean-preserving detail (§2.7).
   - Retire `MESAS`, `coastX` and `creekX`.
   - The far mesh follows the player out to 20 km on the 32 m grid.
   - Hero roads stay as hand-drawn stand-ins until a4.
4. **a4. Real roads and places.**
   - Bring in OSM (or the Main Roads WA fallback) through the road pipeline (§4.2) into an **`odbl/`
     packed file kept separate** from the hero file.
   - Rework `nearRoads` and `roadRibbon` to use per-tile indices.
   - POIs come in with fictional business names.
   - Add Yardie Creek as a real ford.
5. **a5. Biome and material** for the cape's palette: limestone range, red sand plain, coastal dunes and
   heath, mangrove and tidal flats on Exmouth Gulf, and the reef lagoon.
6. **a6. Hero relocation.** The roadhouse, Beer Hill, the Breakaway and the hidden camp become hero sites
   with lat/lon anchors, placed by the level designer. `data.js` jobs use place ids.
7. **a7. Map, GPS, sun and stars by lat/lon, and credits.** Add the "Map data & credits" screen (memo §3.5),
   and give every new asset file its `assets/provenance.yaml` entry (one-shot rule).

**Files touched (all in `prototypes/tourn-aus/`):**

- New:
  - `geo.js`
  - `region.js` (tile decode and sampling, pure, node-testable)
  - `assets/region-nwcape-terrain.js` (CC BY)
  - `assets/region-nwcape-odbl.js` (ODbL)
  - `assets/region-nwcape-hero.js` (ours)
  - `tools/region-build.py` or `.mjs`
  - `tests/geo.test.js`, `tests/region.test.js`, `tests/terrain-detail.test.js`
- Edited:
  - `world.js` (Part 1 geography split into pure files; Part 2 cells, instances, shaders, far mesh, map)
  - `phys.js` (physics origin)
  - `index.html` (script tags, Recast patches, GPS and map, sun and stars, credits, spawn)
  - `data.js` (places and jobs by id, biomes, surfaces)
  - `config.js` (new tunables with value, min, max and step: detail amplitudes, `physOriginRecentre`,
    far ring)
  - `vehicle.js` (k-corrected odometer and fuel; corrugation displacement)
  - `assets/provenance.yaml`
  - `brief.md`, via the brief's own update path

**Risks:**

- The data hosts are blocked (Overpass is confirmed blocked). a1 and a2 do not need data.
- `sample()` cost with hundreds of roads, until the a4 index lands.
- DEM artefacts: SRTM striping, coastal noise, and DSM canopy in the mangroves.
- **Real distances change the game.** Exmouth to Coral Bay is about 150 km by road; Minilya to Exmouth is
  about 220 km **[estimate]**. The tank range, the day clock and the time to the first sand all need the
  game designer.
- Dist bundle size grows by about 10 to 20 MB.

**Probes and tests that prove it:**

- `node tests/geo.test.js`, `node tests/region.test.js`, `node tests/terrain-detail.test.js`:
  - heights at DEM sample points within 5 cm;
  - mean of `delta` under 3 cm per 32 m cell;
  - road centreline within 5 cm of `hc`, and no step steeper than the road's `grade`;
  - the same inputs give the same tile hash.
- **Precision probe (a2).** Park the wagon on flat ground at the translated coordinates and record the
  Jolt body position for 10 s at rest, then crawl at 0.3 m/s in 4L.
  - Pass: position noise σ under 0.5 mm at rest, and crawl speed steady within 1 %.
  - Run the same probe with the physics origin switched off. It must fail visibly (0.25 m steps at
    x ≈ 2×10^6), which shows the mechanism is the fix.
- **Visual.** Screenshots from 5 fixed viewpoints: Vlamingh Head lighthouse looking south, the Charles
  Knife Canyon rim, Yardie Creek mouth, Coral Bay beach, and the Minilya–Exmouth Road at Learmonth. They
  are retained in `prototypes/tourn-aus/evidence/` and set beside reference photos we are allowed to use
  (own, CC or permitted), never traced.
- **Perf.** An autopilot drive on the Minilya–Exmouth Road at 110 km/h for 10 min.
  - Measure p95 frame time on LOW and HIGH, against today's numbers on the same machine.
  - Pass: the cell queue never starves (no hole frames), and `Phys.stats.lastPatchMs` is at or below
    today's.
- **Leak.** Take a heap snapshot and `renderer.info.memory` at spawn, run 20 teleports between Exmouth and
  Coral Bay, then measure again. Pass: within ±5 % of the baseline, with geometry and texture counts back
  to the baseline.

### Step (b): the tile pipeline and CDLOD terrain over 500 km

**Area:** the L3 tile (0, 3), 524 × 524 km (x 0 to 524 km, z 1 573 to 2 097 km). It holds Exmouth,
Onslow, Nanutarra, Minilya, Carnarvon, the Kennedy Range, Gascoyne Junction and Mt Augustus
**[computed]**. Tom Price and Karijini lie just east, in tile (1, 3). The North West Coastal Highway
gives long 110 km/h runs to test streaming.

**Precondition (decision):** network tile loading breaks the one-shot "plays offline" rule unless the
tiles are served same-origin. Two choices:

- (i) run `/setup-engine` and grow the game into the project root first (the brief's own build order,
  step 2), with code under the Web code root `src/`; or
- (ii) serve about 0.2 to 0.3 GB of tiles same-origin from `prototypes/tourn-aus/assets/world/` and stay
  a one-shot a little longer.

**Recommended: (i).** Workers, a tile cache and CDLOD are production systems, not throwaway code.

**Files touched (after the grow):**

- `tools/world-pipeline/` (fetch, warp, tile, encode, manifest; Python with GDAL, plus Node for the
  shared JS)
- `src/world/geo.ts` (ported from a1)
- `src/world/tiles/` (addressing, fetch, cache, existence bitsets)
- `src/world/terrain/cdlod.ts`, `terrain-material.ts` (shaders)
- `src/world/worker/world-worker.ts` (decode, synth, splat, scatter, ribbons)
- `src/world/ground.ts` (`groundAt`, shared)
- `src/physics/ground-patch.ts`
- `tests/unit/world/*`, `tests/integration/world/*` (Vitest and Playwright, the Web test root)

**Risks:**

- Device support for `R16UI` vertex fetch (keep the CPU-mesh fallback, §2.5).
- Main-thread upload hitches.
- Pipeline correctness at tile edges.
- Choosing a CDN (devops-engineer).
- The 256-layer array limit.

**Probes:**

- **Pipeline determinism:** two runs give identical hashes.
- **Seam test:** for every pair of adjacent tiles at every level, the shared edge samples are bit-equal.
- **Crack probe:** §2.6.
- **Streaming soak:** a scripted 30-minute drive at 110 km/h from Minilya to Carnarvon and back to
  Exmouth.
  - Pass: zero hole frames; under 1 % of frames show a node coarser than the selection wanted; network
    under 1 MB a minute; resident tiles inside the §5.5 caps; JS heap growth under 5 % between minute 5
    and minute 30.
- **Device matrix:** p95 frame time on one mid-range Android phone, one iPhone and one desktop, recorded
  in `production/qa/`. This is the first measurement on real phones.

### Step (c): the continent at coarse LOD, with detailed regions

**Content:**

- The pipeline runs for all of Australia, L0 to L9.
- Detail regions at L11 and L12 where GA 5 m data exists, starting with the hero regions.
- National roads from Geofabrik and the national POI index.
- All 8 biome palettes.
- The world map with fast travel.
- Regional weather, the day and night by longitude, and curvature on the horizon.
- The cultural-site and defence exclusion layers.

**Files:** pipeline configuration and region list; `CATALOGUE.biomes`, `terrainDetail` and the
weather-zone data files; the sky and sun module; map UI (with ui-programmer); impostor baking for forests
(with technical-artist).

**Risks:**

- Storage and egress, about 7 to 8 GB stored.
- Biome art workload: 8 palettes of ground photo sets and models.
- Forest density on phones.
- OSM gaps in remote country (`roads-osm.md` §5).
- **Cultural consultation** before Central Australia, the Kimberley or Arnhem Land go public (memo §2.3).
- Uluṟu imagery in marketing (memo §2.4).

**Probes:**

- **Tile report:** counts and bytes per level within ±20 % of §2.2, or this plan's table is corrected.
- **Summit check:** heights within ±15 m of published values at Kosciuszko (2 228 m), Uluṟu summit
  (863 m ASL), Mt Augustus (1 106 m) and Mt Ossa (1 617 m). Coastal samples at the sea read 0 ± 1 m.
- **Sun check:** on one date, sunrise at Exmouth and at Byron each match the NOAA solar calculator within
  2 minutes.
- **The 20-place tour:** fast travel to 20 named places across all 8 biomes, with a retained screenshot
  of each in `production/qa/evidence/` and lead sign-off. Suggested places: Cable Beach, the Gibb River
  Road, Kakadu, Karijini, Mt Augustus, Big Red, Kati Thanda, Wilpena, Coober Pedy, Eucla, the Mallee at
  Ouyen, the Wheatbelt at Merredin, Margaret River, Falls Creek, Cradle Mountain, the Daintree, K'gari,
  the Old Telegraph Track, the Uluṟu viewing area, and Exmouth.

### Step (d): world cells ready for multiplayer

**The world side of a 1500-player lobby.** The server design belongs to the multiplayer agent.

- **The world cell is an L9 tile** (§1.7). Server-owned persistent objects (player camps, recovered or
  abandoned vehicles, dropped gear) are stored per cell. Interest is the cell plus its 8 neighbours
  (24 km). Full-rate updates go only to players within about 2 km (the radius is the server's choice).
- **The shared ground.** The server imports the same `geo`, `ground` and `roadProfile` modules, so it can
  check positions: wheels near `groundAt`, speed against surface and grade. It works with a tolerance of
  about 5 cm, because `Math.sin`/`exp` results can differ by an ulp between JS engines. Synthesis avoids
  transcendental functions in hashing (integer hashes, as `hash2` does today).
- **Remote cars** become Jolt kinematic bodies only within 100 m. Between 100 and 500 m they are drawn
  meshes; beyond that, impostors; and on the map, dots.
- **Crowding.** Expect 1500 players to bunch at hero sites. Comps get a queue or per-run instancing;
  workshop interiors are per player; camp placement reuses today's `campHere` rules plus a per-cell cap.
- **Wire format** follows R7.

**Files:** `src/world/cells.ts` (shared with the server package), `src/net/world-sync.ts`, and
server-side world modules, coordinated with the multiplayer agent.

**Risks:**

- Hot cells, where everyone is at Beer Hill on launch day.
- Floating-point determinism across browsers.
- Griefing with camps on roads.
- Persistence cost.

**Probes:**

- **Cross-engine determinism:** the synth-tile hash is identical in Node, Chromium, Firefox and WebKit
  (Playwright). If it is not identical, the measured maximum difference must be under 5 mm.
- **Cell handover:** a bot drives across 20 cell borders with no frame over budget and no
  object-ownership gaps.
- **Load:** 1500 headless bots following the road graph across the continent, with 300 of them at one
  hero site. Record server CPU and per-client downstream p95 against the multiplayer agent's targets.

---

## 8. Decisions needed

1. **The frame (§1):** one continental LCC frame, with lat/lon as the authored truth. For the
   technical-director.
2. **The pyramid and format (§2.2, §2.3):** a 2^22 m root, 256 intervals, national data to L9, R16UI on
   the GPU. For the technical-director and lead-programmer.
3. **The licence split (§4.1)**, and publishing the `odbl/` bundle. For the producer, with the licensing
   memo.
4. **The DEA/Sentinel macro tint** against the brief's "Avoid satellite imagery" (§3.1). For the user.
5. **k-corrected odometer, fuel and speedometer (§1.6).** For the game designer.
6. **Real distances and the day clock and fuel balance** in step (a). For the game designer.
7. **Grow before step (b)** (recommended), or serve tiles same-origin from the one-shot (§7b). For the
   user.
8. **Data hosts:** allow `download.geofabrik.de` (OSM), and the DEM and land-cover hosts the other agents
   name. For the owner.
9. **The CDN** (R2 or S3 with CloudFront, or another). For devops-engineer.

## 9. What this plan needs from the parallel agents

- **Elevation:**
  - the bare-earth source per region, and its licence;
  - vertical datum notes;
  - a DEM for the cape box (GeoTIFF, any CRS; the pipeline warps it);
  - LiDAR coverage for the hero regions.
- **OSM roads:** run the `roads-osm.md` queries, or the Geofabrik extract, once allowed. The cape output's
  local equirectangular frame (origin −22.825, 114.025) is fine as input: `region-build` converts it back
  to lat/lon, then to the game frame. A direct lat/lon output would be simpler.
- **Land cover:** the class mapping from NVIS MVG/MVS and DEA Land Cover to the §3.2 biomes, and per-biome
  ground-photo and model needs for the art team.
- **Multiplayer:** confirm the L9 world cell, the AOI radius, the R7 wire format and the server's use of
  the shared ground module.

---

## Appendix: how the computed numbers were made

- **Projection:** Snyder's ellipsoidal LCC (2SP) on GRS80 (a = 6 378 137 m, f = 1/298.257222101),
  lat_1 = −18, lat_2 = −36, lat_0 = 0, lon_0 = 134, in a short Python script run in this session's
  scratchpad. n = −0.45592. Scale is `k = a·F·n·t^n / (a·m)`, and convergence magnitude is `|n·(λ − 134°)|`.
  **The numbers must be cross-checked against PROJ in a1.**
- **Tile counts:** a hand-drawn 75-vertex outline of the mainland plus a 5-vertex Tasmania (area
  7.600 M km², against about 7.69 M km² true), rasterised at 1 km in the game frame. A tile is counted if
  any 1 km cell in it is land. Counts at L10 and below are area-scaled.
- **Float32 spacing:** `numpy.spacing(float32(v))`.
- **Streaming rate:** new tiles per second ≈ `2·c·v / S` for a ring of radius c·S swept at speed v, with
  c = 2.5 and v = 30.56 m/s.
- **Curvature drop:** `d² / 2R`, R = 6 371 km.
