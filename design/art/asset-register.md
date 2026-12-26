# Asset register

Every asset, its last passed step, and the worst thing about it. Steps and scoring are in [approval.md](approval.md).

**Approved for the new game: 0.** Approval needs photographs taken in the rebuilt game, which does not run yet. `bench` is the highest status open today.

## New assets

Scores, in order: silhouette, edges, materials, wear, lighting and grounding, distance, neighbours, budget. These are the builder's own scores; nobody else has reviewed them yet.

| Asset | Class | Status | Scores | Worst point | Sheet |
|---|---|---|---|---|---|
| `roo_sign` | roadside | bench | 5, 4, 4, 4, 4, 4, 4, 5 | Does not light up in headlights yet: the game's lighting has to do that. The ground meets the post too cleanly: it needs loose stones or a tuft | [sheet](reviews/roo_sign.webp) |

**What the process caught on the first asset,** as a guide to how many rounds to expect: 12 triangles with no area, a wrong size on its own record, a footing brighter than the ground, a post that stood on nothing, rivets that read as punctuation, and speckle from a fault in the kit. The script found the first two. Looking at the sheet found the rest.

Beside its neighbours, in a Blender test scene: [sign, road and ground](reviews/roadside.webp).

## Shared surfaces

Judged on the [material board](reviews/materials.webp). A surface is only approved on an asset, in the game.

| Surface | Status | Worst point |
|---|---|---|
| `brick_cream` | bench | Mortar is very clean and even |
| `brick_red` | bench | Dark bricks are a little too regular |
| `limestone_block` | bench | Colour steps between blocks are strong from far away |
| `roof_steel` | bench | Too tidy: no dents, dust in the valleys or lifted laps |
| `roof_rust` | bench | Evenly light rust: a badly rusted roof needs patches laid over it |
| `roof_tile` | bench | Every tile in a column is lit the same way; needs small tilts |
| `chip_seal` | bench | Fresh and even: needs wheel tracks, patches and bleeding laid over it |
| `red_gravel` | bench | Flat at a distance until the ground blend breaks it up |

## Models from the old game

Run through the same check. **None can move into the new game.** They stay in `prototypes/` as a reference for size and gameplay.

All 18 also have no far versions, no collision shape and no record, which count for three of the fails in every row.

| Model | Checked as | Fails | What else is wrong |
|---|---|---|---|
| `brumby_body` | hero vehicle | 6 | not saved at real size (the old game stretches it); smudged shading; knife edges; glass is painted on; colours too black or white |
| `campervan` | caravan | 7 | not saved at real size (the old game stretches it); inside-out faces; knife edges; glass is painted on; colours too black or white |
| `wheel_at` | wheel | 5 | smudged shading; knife edges; colours too black or white; soft textures |
| `char_finn` | character | 3 | smudged shading |
| `char_kev` | character | 4 | colours too black or white |
| `char_lotte` | character | 3 | smudged shading |
| `char_player` | character | 3 | geometry and textures are sound |
| `char_robbo` | character | 4 | smudged shading; colours too black or white |
| `char_shaz` | character | 5 | inside-out faces; smudged shading; colours too black or white |
| `roo` | animal | 4 | colours too black or white |
| `coastal_gum` | tree | 4 | not saved at real size (the old game stretches it); smudged shading; knife edges |
| `redgum` | tree | 4 | not saved at real size (the old game stretches it); smudged shading; knife edges |
| `saltbush` | shrub | 6 | inside-out faces; smudged shading; knife edges; same shine all over; soft textures |
| `spinifex` | shrub | 4 | inside-out faces; smudged shading; knife edges |
| `wattle` | shrub | 5 | over its triangle budget; smudged shading; knife edges; texture layout spills out |
| `boulder` | rock | 3 | geometry and textures are sound |
| `roadhouse_store` | building | 6 | not saved at real size (the old game stretches it); inside-out faces; smudged shading; knife edges; glass is painted on |
| `swag` | prop | 3 | geometry and textures are sound |

The test wheel from the Blender trial also stays out: it is over budget (14,868 triangles against 12,000), its textures are soft (295 pixels per metre against 1,024), and it has no far versions, collision shape or record.

**How to read this.** A clean row here means the machine found nothing, not that the model looks good. The people, the boulder and the swag have sound geometry, so they are the most useful as references.

## Exceptions

None.
