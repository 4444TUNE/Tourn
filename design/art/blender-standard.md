# Blender modelling standard

How every custom 3D asset is built. The rules marked with a code are enforced by [`tools/art/check_asset.py`](../../tools/art/check_asset.py); the rest are judged by eye at review. The numbers live in [`tools/art/standard.json`](../../tools/art/standard.json) and are repeated here for reading.

## Tools

- **Blender Python (`bpy`) 5.3.1**, installed with pip on Python 3.13. Do not use Ubuntu's packaged 4.0.2: it bakes black textures without an error.
- **What this Blender can do** was tested and is written down in [blender-capabilities.md](blender-capabilities.md).
- **Every asset is a recipe**, a script in `assets/source/<category>/<name>/`, built with the factory in `tools/art/factory/`. Running it again gives the same model.
- Recipes, `.blend` files and records never ship inside the game.
- Work done by hand in Blender is welcome. Save the `.blend`, and let a script do the bake, detail levels, collision and export.

## 1. Scale, direction and origin

| Rule | Code |
|---|---|
| 1 unit is 1 metre. Sizes come from the dimension sheet, within 2% | SIZE-01 |
| The size makes sense for what it is | SIZE-02 |
| Models stand on z = 0 and face -Y in Blender (+Z in the exported file) | ORG-01 |
| Origin: `ground` (centre of the footprint), `centre` (wheels, thrown things), or `attach` (where it hinges, bolts on or is planted) | ORG-02, ORG-03 |
| Scale and rotation applied; one object per detail level | |

A part that moves (door, wheel, steering wheel, winch hook) is its own asset or named part, with its origin on its hinge or axle.

## 2. Shape and topology

| Rule | Code |
|---|---|
| Within the triangle budget for its class | GEO-01 |
| No zero-area triangles, no loose points, no inside-out faces | GEO-03 to GEO-05 |
| Shading follows the shape: no smudges or dark creases | GEO-06 |
| Spend triangles on the outline and on what catches light. Flat areas get none | |
| Round things: 20 or more sides near, 10 mid, 5 or 6 far | |
| Vehicle panels are clean quads that follow the curve, with even spacing, so reflections run smoothly | |
| Anything that bends (tyre, awning, person) has loops where it bends | |
| Parts that pass through each other are fine if the join is hidden. No faces nobody can ever see | |
| Sheets that touch in life are set apart in the game versions where nobody can see it: 4 mm near, 8 mm mid, 20 mm far. Closer, they flicker through each other | |

**Primitives are for blocking out.** A finished model never shows a plain box, cylinder or ball: it has thickness, edges, joints, fixings and a reason for its shape.

**Procedural work must be deliberate.** Use arrays, scatter and geometry nodes for bricks, bolts, tread and leaves. Seeds are fixed, and variation follows a cause: sun, water, use or repair.

## 3. Edges

Nothing man-made has a knife edge.

| Object | Radius |
|---|---|
| Sheet metal, plastic trim | 0.5 to 1.5 mm |
| Machined or cast steel | 1 to 3 mm |
| Vehicle panel edges and shut lines | 2 to 4 mm, with a real 3 to 5 mm gap |
| Brick, block | 3 to 6 mm, irregular |
| Concrete, timber | 3 to 10 mm |

Near versions model the edges that catch light at 2 m, and bake the rest into the normal texture. A long thin ridge, such as the tread on a step or a pressing in a floor, is `k.rib`, not `k.box`: its sides lean, it has no underside, and it costs less. More than a quarter of creases left sharp is a fail without a normal texture, and a flag for the reviewer with one (EDGE-01). `dry` measures this too, for anything with a material that is not baked, such as glass.

## 4. Texture layout

| Rule | Code |
|---|---|
| Every part is mapped | UV-01 |
| Unique layouts stay inside the square and never overlap | UV-02, UV-03 |
| Even scale across the model, at the density for its class | UV-04 |
| Seams go on hard corners and hidden sides. Long thin parts are cut to pack well | |
| At least 3 pixels between islands; use 70% or more of the square | |

**Density:** 1,024 pixels per metre for wheels, interiors, bikes and people; 512 for vehicle bodies, signs and props you walk up to; 256 for buildings, trees and rocks.

Buildings and roads use the shared repeating surfaces instead of their own textures. Their record says `"uv": "tiled"`.

A part that comes round again, such as a tyre's tread, may use one patch of the texture for every repeat (`uv.twins`). The record says `"uv": "repeats"`, and the checker still fails anything that overlaps without being an exact copy.

## 5. Textures

Three maps for every solid material: **colour**, **normal**, and **shade + roughness + metal** packed in red, green and blue.

| Rule | Code |
|---|---|
| All three present, and not blank | TEX-01, TEX-03 |
| Power-of-two size, no larger than the class allows | TEX-02 |
| Baked at twice the size and averaged down, so lettering and painted edges are smooth. The kit does this | |
| Colour stays between 30 and 240 in brightness | TEX-04 |
| Colour and roughness both vary across the surface | TEX-05, TEX-06 |
| Metal is 0 or 1, not in between | TEX-07 |
| No light, shadow or highlight painted into the colour | |

| Material | Colour range | Roughness | Metal |
|---|---|---|---|
| Car paint, clean / dusty | any, 40 to 235 | 0.25 to 0.4 / 0.6 to 0.9, plus clear coat | 0 |
| Bare or galvanised steel | 140 to 190 | 0.35 to 0.7 | 1 |
| Rust | `#4A2417` to `#9C5A33` | 0.85 to 0.95 | 0 |
| Rubber | 38 to 60 | 0.75 to 0.95 | 0 |
| Plastic trim | 35 to 70 | 0.5 to 0.75 | 0 |
| Brick, limestone | 90 to 215 | 0.75 to 0.95 | 0 |
| Chip seal | 45 to 150 | 0.6 to 0.85 | 0 |
| Red earth | `#7E3A22` to `#BF8063` | 0.9 to 1.0 | 0 |
| Leaves | grey-green, 60 to 130 | 0.4 to 0.6, light passes through | 0 |
| Glass | clear, faint green edge | 0.02 to 0.1 | 0 |

**Wear follows cause.** The kit puts dust on top faces, in corners, in run-off streaks and up from the road. Paint wears through on edges. Blotchy noise spread evenly is a fail.

## 6. Shared surfaces

`tools/art/surfaces.py` builds each surface from real geometry at real size, then bakes it so it repeats without a seam. The results are in `assets/materials/`.

| Surface | Repeats every | Use |
|---|---|---|
| `brick_cream`, `brick_red` | 1.92 x 2.06 m | Houses, fences, shops |
| `limestone_block` | 2.0 x 2.1 m | Retaining walls, entries |
| `roof_steel`, `roof_rust` | 1.52 x 1.80 m | Roofs, sheds, tanks |
| `roof_tile` | 1.2 x 1.32 m | Older houses |
| `chip_seal` | 1.0 x 1.0 m | Sealed roads |
| `red_gravel` | 1.5 x 1.5 m | Outback roads, yards |
| `asphalt` | 1.5 x 1.5 m | Worn town and highway bitumen |
| `sand` | 2.0 x 2.0 m | Beaches, dunes, sand tracks |
| `dirt` | 2.0 x 2.0 m | Red ground, dirt tracks |
| `rock` | 2.4 x 2.4 m | Rock steps, slabs |
| `mud` | 1.8 x 1.8 m | Ruts, creek edges |

Repeats must not show within 30 m: the game blends a second scale, dirt decals and damage over them.

## 7. Triangle budgets

| Class | Near | Mid | Far | Draw calls | Texture |
|---|---|---|---|---|---|
| Player vehicle (no wheels) | 80,000 | 25,000 | 3,000 | 12 | 2 x 2048 |
| Boat | 60,000 | 18,000 | 2,500 | 10 | 2048 |
| Motorbike | 40,000 | 12,000 | 2,000 | 6 | 2048 |
| Caravan | 30,000 | 9,000 | 1,500 | 6 | 2048 |
| Named character | 25,000 | 10,000 | 2,500 | 2 | 2048 |
| Traffic vehicle | 20,000 | 6,000 | 1,000 | 3 | 1024 |
| Wheel | 12,000 | 3,000 | 600 | 1 | 1024 |
| House or shop | 12,000 | 3,000 | 300 | 3 | shared |
| Animal | 12,000 | 3,500 | 600 | 1 | 1024 |
| Tree | 10,000 | 2,500 | card | 2 | 1024 |
| Rock | 4,000 | 1,000 | 200 | 1 | 1024 |
| Roadside item | 3,000 | 800 | 80 | 1 | 1024 |
| Prop | 3,000 | 800 | none | 1 | 1024 |
| Shrub | 2,500 | 600 | card | 1 | 1024 |

These are ceilings, not targets. A guide post needs 200.

## 8. Detail levels

| Rule | Code |
|---|---|
| Every level the class asks for exists and is in budget | LOD-01, LOD-02 |
| Each is at most half the one before | LOD-03 |
| The outline moves no more than 3% (mid) or 8% (far) | LOD-04 |

Each level is **built**, not crushed: drop bolts, then straps, then rounding, then sides. Automatic reduction is only for rocks and ground.

## 9. Collision

| Rule | Code |
|---|---|
| Its own file, `name.col.glb` | COL-01 |
| A few closed convex shapes, within the class limit, 128 triangles each at most | COL-02 to COL-04 |
| Matches the model's size within 5% | COL-05 |

Ramps, kerbs and steps are smoothed enough that a wheel rolls over them. Leaves, wires and loose trim have none.

## 10. Files and names

```
assets/source/roads/roo_sign/      roo_sign.py       the recipe
                                   roo_sign.blend    the project, saved by the build
assets/exports/roads/roo_sign/     roo_sign.lod0.glb near      roo_sign.col.glb      collision
                                   roo_sign.lod1.glb mid       roo_sign.asset.json   its record
                                   roo_sign.lod2.glb far
assets/previews/roads/             roo_sign.webp     its review sheet
```

| Rule | Code |
|---|---|
| Names are lowercase words joined by underscores: `roo_sign`, `ute_dual_cab`. No version numbers, no `final`, no `.001` | NAME-01 |
| The name is the same in the folder, files, meshes, materials, textures and record. Meshes end in `_lod0`, `_lod1`, `_col` | NAME-02 |
| The record says which category folder it belongs in | SET-07 |

- These GLBs are the masters: uncompressed geometry, WebP textures at the quality in `standard.json`.
- **Bump textures are saved separately, and better.** Photograph compression eats faint, smooth changes first, and in a bump
  texture those are the rounded edges of a panel. It left rows of small square dents in the first wagon's guards, plain to
  see from 2 m. Each one is now saved exactly if it fits in `bump_kb`, or else at the best quality that does.
- The game's build step will compress them (meshopt geometry, KTX2 textures). That step is part of Milestone 0 and does not exist yet.
- The record holds class, category, true size, origin, script, Blender version, references and licence. Missing any is a fail (SET-01 to SET-05).
- `sizes_from` lists the library entries the sizes were read from, and each must be a drawing, specification or maker's page (SET-06). A thing with no drawing, such as a car measured from photographs, says in a sentence how it was measured and which parts were not, which a person then reads.

## 11. What the factory does for you

| Job | Where | Notes |
|---|---|---|
| Modelling shapes | `factory/shapes.py` | `box`, `rib`, `lathe`, `tube`, `plate`, `ring`, `sweep`, `loft`, `bolt`, `words`, `drawn` |
| Working on meshes | `factory/mesh.py` | `join`, `mirrored`, `copies`, `round_edges`, `dents`, `roughen`, and `faults`, which finds bad geometry |
| Geometry nodes | `factory/nodes.py` | `wire`, `along` (chains, posts), `scatter` (stones, tufts), `sagging` |
| Car bodies | `factory/bodywork.py` | Panels cut out of a curved skin with rolled edges and even shut lines, the matching inner skin, glass, seals, and `skeleton`/`fit` for everything that moves |
| Car parts | `factory/carparts.py` | Lamps, handles, mirrors, wipers, plates, seats' rolls, springs, dampers, hoses, and `lit`, which ties a part to a lamp |
| Whole vehicles, lighter | `tools/art/carkit/` | One kit for every vehicle after the first. `hull` works a body's shape out from a few sections; `modern.cut` and `modern.shell` cut it into panels, glass and lamps from lines written as places (`F` from the front, `S` from the side, `T` from above); `trucks`, `bikes`, `wheels`, `cabin` and `fittings` do the rest. A wheel goes stale only when `car.py`, `finish.py` or `wheels.py` changes; a body when any file of the kit does |
| Materials | `factory/materials.py` | Paint, worn paint, rust, galvanised steel, fence wire, timber, concrete, rubber, plastic, glass |
| Texture layout | `factory/uv.py` | Unwraps, packs, and measures the result |
| Baking | `factory/bake.py` | Works out its own reach. Refuses a bad layout or a surface with nothing to bake from |
| Detail levels | `factory/lod.py` | Budgets, how far the outline moved, and automatic reduction for rocks |
| Collision | `factory/collision.py` | Boxes, uprights, drums lying down, and hulls |
| Export | `factory/export.py` | Writes each GLB, then loads it back and compares size, triangles, materials and textures |
| Review pictures | `factory/preview.py` | Four times of day, 2, 10 and 50 m, textures and layout |

**Big things with many surfaces and moving parts,** such as a vehicle, use a longer recipe. `gibber_wagon` is the example.

| In the recipe | What it does |
|---|---|
| `SETS` | Which materials share a texture set at each level, and how big it is. Paint, trim, cabin, underside, lamps and glass stay apart, because the game treats each differently |
| `BONES`, and `joints` in the record | What moves, where it turns, and how far it opens. The game reads the record; nothing is written twice |
| `LIDS`, `SHUT` | What is lifted out of the way while shade is baked, so a shut line is not a black hole, and which sets are shaded closed |
| `BARE` | Surfaces that take no baked shade, such as a mirror |
| `EYES` | Places a person can look from. The build stops if more than `seen_through_max` of what they see is the back of a face. Every asset is also looked at from outside, all the way round, whether it has `EYES` or not |
| `HIDDEN` | Materials nobody should see from those places, such as chassis paint and springs. They count the same way, so a rail that comes up through the load floor stops the build |
| `paint` in the record | The colour and dust it was baked with, so the game can repaint it without a new bake |
| `lit(part, lamp)` | Says which lamp a part belongs to. The game shines only those faces, and only where their own colour is pale. A lens, a reflector and the figures on a dial shine; the black round them doesn't |

The export also packs directions, layouts and bone shares into smaller numbers, and leaves the lamp layout off anything without a lamp. It is checked by loading the file back.

**Big smooth surfaces need calm wear.** `painted`, `moulded` and `weather` take `patchy`, from 0 (even) to 1 (blotchy). Something the size of a letterbox can take the usual .55. A door, a bumper or a dash looks like a cloudy sky at that, so vehicles use .2 to .35. Dark paint needs far less dust than pale paint: .045 turned a navy door purple in the game, and .012 is right.

**Car paint is colour under clear lacquer.** Give `painted` a `coat`, which is how rough the lacquer is (.06), and make `rough` the colour underneath (.38 to .40). Without the coat, silver paint comes out as bare polished metal, because the game rounds metal to all or nothing. Everything that shares its texture set needs the same coat, or the set goes without.

**Two colours that meet on a panel** are laid out apart, so the line between them is as sharp as the shape. Long thin strips are cut to fit the square; one strip longer than the texture used to shrink everything beside it.

Use what is there before writing new geometry code. Add what is missing to the factory, with a test.

## Commands

Set up the pinned Blender once. It needs Python 3.13:

```bash
bash tools/art/setup.sh
```

Start a new asset from the template:

```bash
python3 tools/art/make.py new props water_tank
```

See a rough version from any angle while working on it (under a minute):

```bash
python3 tools/art/make.py look drum_letterbox --turn 30 --high 1.6 --away 3
```

Run every check the build makes before it bakes (faults, triangle budgets, gaps you can see through from the seats or from outside, knife-sharp edges, and drift between detail levels) in seconds. Do this before each build, because a car takes half an hour to bake:

```bash
python3 tools/art/make.py dry drum_letterbox
```

Rehearse the whole build through the real gate. It is laid out at full size but baked at an eighth of it, so a wheel takes about 20 seconds and a car two minutes. It finds what `dry` cannot see: soft textures, colours no real surface has, faces lit from behind, and sizes that do not match the record. Do this before any bake longer than a few minutes, and always when a shared kit changes:

```bash
python3 tools/art/make.py rehearse drum_letterbox
```

Build one, a category, or everything that is out of date:

```bash
python3 tools/art/make.py build drum_letterbox
```

```bash
python3 tools/art/make.py build --category roads
```

```bash
python3 tools/art/make.py all
```

`all` builds, checks, makes review sheets and writes the game's list. Each asset gets its own Blender, so one bad recipe cannot stop the others, and `-j 4` runs four at once.

Test the checker, then the factory, then every finished asset:

```bash
python3 -m unittest discover -s tests/unit/art
```

```bash
.venv-art/bin/python -W ignore tests/integration/art/test_factory.py
```

```bash
python3 -m unittest tests/integration/art/test_project_assets.py
```

Prove the assets in the game:

```bash
pnpm build && node tests/integration/game/proof.mjs
```
