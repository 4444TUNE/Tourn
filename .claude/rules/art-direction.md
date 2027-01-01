---
paths:
  - "assets/**"
  - "src/**"
  - "apps/**"
  - "packages/**"
  - "tools/art/**"
  - "design/art/**"
---

# Art Direction Rules

Anything a player can see follows `design/art/art-bible.md`.

- **Before building** something visible, read its section in `design/art/australian-identity.md` and pick references from `design/art/reference-library.json`.
- **Light, roads, plants, water, reflections and weather** follow `design/art/world-look.md`. A system isn't done until its proof picture passes.
- **Real things are built from their drawing.** Open the source before modelling, check how it is held together, and name it in the record's `sizes_from`. A size marked S or A in the identity standards is a guess until you do.
- **3D assets are built in Blender** by a recipe in `assets/source/<category>/<name>/`, using the factory in `tools/art/factory/`. Start with the `blender` skill. No generated or downloaded models.
- **Numbers live in `tools/art/standard.json`.** Never copy a budget into code or raise one to make an asset pass.
- **Surfaces come from `assets/materials/`** first. Add a new one through `tools/art/surfaces.py`.
- **Nothing ships unapproved.** Run `tools/art/check_asset.py`, make the review sheet, score it, and add it to `design/art/asset-register.md` (`design/art/approval.md`).
- **Look at the picture yourself** before giving a score, and write down its worst point. Any point under 4 means fix it, not list it.
- Models from `prototypes/` never move into the new game.
- **Vehicles are exact replicas** of the real cars they stand in for, measured as in `design/art/measured/README.md`. Say in the record which parts are not measured. The sixteen after the Gibber Wagon are lighter copies, by the owner's decision of 1 January 2027: published sizes, shapes drawn by eye, and the record says so.
- **No real makers' names, logos or badges**, on models, textures or in text players see, until there is a licence. List where each one goes in the recipe.
