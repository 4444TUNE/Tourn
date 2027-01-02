# Tour'n Aus rebuild: the audit

Date: 2026-12-26. Audited at commit `0cf8276`. Nothing in the game was changed.
Companions: [VISUAL-STANDARD.md](VISUAL-STANDARD.md), [ROADMAP.md](ROADMAP.md).

How it was measured: the game was run in headless Chromium with software graphics, at 1280 x 720. Draw calls,
triangles, memory and download sizes are real. **Frame rate on a real graphics card and behaviour on a real phone
have never been measured**, so nothing here claims either.

## Verdict

Tour'n Aus is a broad prototype that works: 31 quests, five vehicles, boats, bikes, caravans, motorsport, fishing and
a drivable Australia, with 27 test files passing. It is not close to a commercial game in three ways: how it looks,
how it is built, and that nothing is online. The rules, data and physics are worth keeping. The models, the renderer
layer and the single 4,103-line script are not.

## The biggest problems, in order

1. **Most of what you see is a stand-in.** Four of five vehicles and every boat, bike, caravan and building kit are
   drawn by code (eight files, 355 KB). They read as toys: thin black lines for door gaps, one flat paint value,
   no pressings, one shared wheel.
2. **The lighting is flat.** One shadow map for the whole view, no ambient occlusion, no post-processing, no edge
   smoothing on the default setting. Vehicles look like they float because nothing darkens where they meet the ground.
3. **The land is repetitive.** Trees are clumps of oversized leaf cards, there is almost no ground cover, roads are
   flat ribbons with hard edges, and cities repeat a handful of towers.
4. **It cannot grow as it is built.** 281 functions and 163 variables share one global script in a 384 KB page. No
   types, no build step, no automatic checks on push.
5. **Nothing is online.** No server, accounts, database or multiplayer in the game. Saves are plain text in the
   browser, so cash and ownership can be edited by anyone.
6. **It is heavy.** 36.7 MB to download (24.7 MB compressed) before play, none of it streamed; 393 MB of textures
   and 322 MB of script memory at the roadhouse on MEDIUM.
7. **The repository is public and its only licence file is MIT**, in the studio framework author's name. Anyone could
   read that as permission to copy the game. This has to be settled before commercial work goes in.
8. **The screens are dense.** Jobs, pause and map each show a wall of small text, and the key legend never leaves.

## The twelve areas

| Area | State | What is there | Verdict |
|---|---|---|---|
| Architecture | One page, 48 script tags, no build | Shared globals across `index.html` and the modules; order of `<script>` tags matters | Replace the shell, keep the modules |
| Source code | 1,876 KB | 23% rules and data with no engine calls, 19% art drawn by code, 16% engine layer, 42% rules and drawing mixed | Port, replace, rewrite and split, in that order |
| Functionality | Broad | 31 quests, 9 competitions, 25 fish, 4 vans, 3 boats, 4 bikes, 347 places, 37 routes | Keep the design and the numbers |
| Assets | 50 MB on disk | 6 figures, wagon body, wheel, campervan, roadhouse store and plants from ForgeGUI; 16 ground textures; 9 sounds | Keep as stand-ins until each is replaced |
| Rendering and lighting | Basic | three.js 0.186.1 on WebGL 2; ACES tone mapping; one directional shadow; sky-lit reflections | Rebuild |
| Vehicle systems | The strongest part | Four-wheel suspension, tyre pressure, sand sinkage, turbo, heat, gearbox, low range, winch, damage, towing; Jolt body | Keep the model and its tested numbers |
| Environment | Real ground, thin dressing | Copernicus height data for the continent, streaming tiles, floating origin, weather, real sun, night sky | Keep the data and streaming; replace what stands on it |
| Multiplayer | None in the game | A separate test server held 1,500 simulated players at 20 updates a second, with one CPU core 80 to 94% busy, on one machine with no real network delay | Port the test server; it has little headroom |
| Backend and database | None | No server, accounts, database or validation | Build |
| UI and menus | Working, dense | Consistent dark style, touch controls, gamepad support; the device's default font; 2 accessibility labels in the page | Redesign in React |
| Performance and loading | Heavy | 460 to 633 draw calls and 1.1 to 2.2 million triangles in ordinary views on ULTRA; about 16 s to start in a software-graphics test | Budget and stream |
| Visual quality | Prototype | See the list below | Rebuild to the standard |

## Generic, placeholder, incomplete and broken

### Broken

| What | Where | Evidence |
|---|---|---|
| Choosing HIGH or ULTRA never turns on edge smoothing until the page is reloaded | `index.html:491` | The setting reads `false` after switching to ULTRA |
| The soft shadow type was removed from this three.js version, so shadows fall back to a harder one | `index.html:493` | Console warning on every start |
| Changing graphics while playing strips the plants and leaves dark untextured ground | `applyProfile`, `index.html:2740` | Still missing 60 frames later |
| The title backdrop is an empty white plain until the coast is built | title scene | Screenshot at start |
| The last line of the Jobs panel is cut off at 1280 x 720 | journal panel | Screenshot |
| Continue always restarts the day at 7:00 | `continueSave` | Known since an earlier iteration |
| Heavy understeer in 4H | `vehicle.js` tyre model | Known since an earlier iteration |

### Placeholder or generic

| What | Where |
|---|---|
| Bodies of the ute, troop carrier, dual-cab and V8 wagon | `bodies.js` |
| Boats, bikes, caravans, caravan park, motocross park, motorsport gear | `hulls.js`, `bikekit.js`, `vankit.js`, `vanpark.js`, `park.js`, `sportkit.js` |
| Fuel stations, bowsers, canopies and the roadhouse front: plain boxes, untextured pillars, black rectangles for windows | `index.html`, `facades.js`, `trade.js` |
| City towers: box, grid of windows, box on top | `towns.js`, `facades.js` |
| Street tree with a lumpy ball for a crown | `towns.js` |
| The wagon's front and rear glass: grey smears painted on, not see-through | ForgeGUI wagon body |
| The one wheel every vehicle shares: broken spokes, holes that are not round | `wheel_at.glb` |
| Six bodies shared by the player and eleven people you meet: Jess is Lotte, Jean and Bev are Shaz, Trev is Kev, Nugget and Col are Robbo | `data.js` |
| Everyone stands with arms held out from the sides | `chars.js` |
| Number plates are the same on every vehicle of a model | `bodies.js` |

### Incomplete

| What | Detail |
|---|---|
| Engine swaps | Seven engines in the catalogue, one swap job that can be done |
| Vehicle parts | Four bolt-on parts and two tyre sizes; no diff locks, no driveline breakage |
| Vehicle interiors | Simple seats and a wheel in four vehicles; no driver; doors and bonnets do not open |
| Towns | No people, traffic or parked cars; some mapped city streets run through bush with no houses |
| Roads | Straight lines between towns, not traced from the real road |
| Camping | Swag and caravans only: no tents, rooftop tents or fridges |
| Property | Houses can be bought or rented; no land, sheds, building or furniture |
| Businesses, economy | None |
| Effects | Dust, spray and rain are simple particles; Effekseer was requested and never integrated |
| Sound | Nine recordings; engines are mostly synthesised tones |

## The Blender link, precisely

The link given is `github.com/blender/blender`. It was cloned and read.

- **It is Blender's own source code**, a GitHub mirror of the development version (5.4 alpha), 488 MB. It contains no
  skill, no agent instructions and no connector.
- **Its real instructions for automation** are in `doc/python_api`: run a script with
  `blender --background --python script.py`, or install Blender as a Python module and `import bpy`.

That gives Claude Code three possible ways to use Blender:

| Way | What it is | Status |
|---|---|---|
| **1. Blender inside this cloud session** (recommended) | Claude writes a Python script, runs Blender with no window, looks at the rendered picture and the exported file, and corrects the script. No hand sculpting | Tested, results below |
| 2. The Higgsfield connector on this account | A hosted Blender 5.2 that runs the same kind of script. Its documentation says building, editing and rendering use no credits; its AI image, video and rented-GPU features do. About five minutes per step, no uploading our own models or files | Documented, **not tested** |
| 3. Blender open on your own computer | Higgsfield also offers a setup that lets Claude Code work in a visible Blender window. It needs an install and a Claude Code session on that computer; a cloud session cannot reach it | Documented, **not tested** |

Way 1 is the pipeline because every script lives in the project, gives the same result each time, can load our own files
and has no five-minute limit. Way 3 is worth adding later if you want to watch or hand-adjust a model.

Tested here, in this container:

| Capability | Result |
|---|---|
| Mesh building, bevels, subdivision, cut-outs, Geometry Nodes from Python | Works |
| Procedural materials baked to colour, roughness, metal, normal and shade textures | Works on 5.3.1. **On the 4.0.2 already installed, baking reports success and saves black images** |
| Detail levels, GLB export with WebP textures, saving the editable `.blend` | Works |
| Preview renders | Cycles on the CPU works (about 5 s for a small picture). Eevee does not: no graphics driver |
| Draco compression in the exporter | Not available; meshopt through glTF-Transform works instead (511 KB to 198 KB on one test) |
| The exported file in Babylon.js 9.40 | Loads correctly |

One all-terrain wheel was made as a feasibility test, entirely by script: 14,868 triangles against the current 2,706,
three detail levels, baked and exported in 92 seconds. Its shape is far better than the current wheel. It would still
**fail** the visual standard: blotchy dust, rough lettering, a ragged rim edge, and a middle detail level that is too
heavy. That is the honest measure of scripted Blender: strong on hard-edged objects, and it needs a review and fix loop
on every asset. Car bodies will take several rounds each. Convincing people from scratch are its weakest area.

Licence: Blender's FAQ says what you make with it is your property, and that published scripts using its Python API
must be under a GPL-compatible licence. The asset scripts therefore live in their own folder and never ship in the game.

## Babylon.js or three.js

You asked for Babylon.js. The same small scenes were built in both and timed on the same machine.

| | three.js 0.188 | Babylon.js 9.40 |
|---|---|---|
| Library download, compressed | 136 KB | 653 KB |
| Time per frame, 2,000 moving objects | 1.9 ms | 4.9 to 6.2 ms |
| Time per frame, 2,000 still objects | 1.8 ms | 1.6 ms (frozen) |
| Time per frame, 20,000 plants drawn as copies | 0.1 ms | 0.2 ms |
| First picture (software graphics) | 0.06 s | 1.2 s |

- Babylon is not faster, and changing engine will not by itself make the game look better. Models and light will.
- Babylon has cascaded shadows, ambient occlusion, screen reflections, temporal smoothing and a large-world mode built
  in, and one material system that covers both WebGL and WebGPU.
- The game's 20 patched three.js shaders have no path to WebGPU in three.js either, so they need rewriting both ways.
- Most other three.js code is either art that Blender replaces or drawing that has to be split from the rules anyway.

**Recommendation: go with Babylon.js, in a new app beside the current game, with a stop point.** If the first
kilometre misses its frame budget on a real phone, stop and stay on three.js before anything else is moved. The two
engines never ship in the same build.

## What stays

- Jolt physics, not Havok. The driving model is tuned to it and it has no tie to three.js.
- Recast for animal navigation.
- The vehicle model, engine and tyre figures, and the recorded driving times used as regression checks.
- The 20 files of rules and data, and the 27 test files.
- The height data, places, streaming maths, real sun and weather.
- The multiplayer test server's protocol, rather than adding Colyseus. Colyseus was on the original wish list, but this
  protocol has already been measured at 1,500 players.
- Fictional vehicle names, as a switch: since 2 January 2027 the game shows the real ones, and a build made with `VITE_NAMES=own` drops them for a release without licences from the makers.
- The current game stays playable at its link until the new one passes the same first mission.
