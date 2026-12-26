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
- **3D assets are built in Blender** by a script in `tools/art/assets/`, using `tools/art/kit/blender_kit.py`. No generated or downloaded models.
- **Numbers live in `tools/art/standard.json`.** Never copy a budget into code or raise one to make an asset pass.
- **Surfaces come from `assets/materials/`** first. Add a new one through `tools/art/materials.py`.
- **Nothing ships unapproved.** Run `tools/art/check_asset.py`, make the review sheet, score it, and add it to `design/art/asset-register.md` (`design/art/approval.md`).
- **Look at the picture yourself** before giving a score, and write down its worst point. Any point under 4 means fix it, not list it.
- Models from `prototypes/` never move into the new game.
- No real makers' names, badges or distinctive designs.
