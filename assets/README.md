# Assets

| Folder | What is in it | Edit by hand? |
|---|---|---|
| `source/<category>/<name>/` | The recipe (`name.py`) and the Blender project it saves (`name.blend`) | The recipe, yes. The `.blend` is rebuilt each time |
| `exports/<category>/<name>/` | What the game loads: `name.lod0.glb` near, `lod1`, `lod2`, `name.col.glb` collision, and `name.asset.json`, its record | No |
| `exports/index.json` | The list of finished assets the game reads | No |
| `previews/<category>/` | A review sheet for each asset | No |
| `materials/<name>/` | Shared repeating surfaces: brick, roofing, gravel, bitumen | Through `tools/art/surfaces.py` |
| `textures/skies/` | The light for each time of day | Through `tools/art/skies.py` |

**Categories:** `buildings`, `vehicles`, `roads`, `infrastructure`, `vegetation`, `terrain`, `marine`, `characters`, `props`. Empty ones are waiting for their first asset.

The scripts that build all this are in `tools/art/`. How to use them: [blender-standard.md](../design/art/blender-standard.md#commands).

Only what is listed in `exports/index.json`, plus the materials and skies, ships with the game. Recipes, `.blend` files and records never do.
