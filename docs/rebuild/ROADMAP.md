# Tour'n Aus rebuild roadmap

No dates are given: the length of each milestone is not known until Milestone 1 shows how many review rounds a
vehicle takes. A milestone starts when everything it needs has passed.

| | Milestone | Needs | Done when |
|---|---|---|---|
| 0 | Foundations | your go-ahead; the repository made private and its licence settled | The 27 test files pass on every push. One command turns a Blender script into a checked file showing in a blank Babylon scene |
| 1 | One perfect kilometre | 0 | One kilometre of coast road, one wagon, one roadhouse, four times of day, all passing the visual standard. Frame rate measured on a real phone and a real computer. Owner approves the look, and Babylon stays or goes |
| 2 | The first mission, rebuilt | 1 | A new player finishes the child-friendly convoy in the new app. Recorded driving times match. The new app takes over the link |
| 3 | Accounts and a trusted server | 0 (runs beside 2) | Log in on two devices and see the same garage. Editing the browser cannot create money |
| 4 | Driving together | 2 and 3; paid hosting | Two real phones on mobile data drive in convoy. A 1,500-player test passes with realistic network delay |
| 5 | Australia at the new standard | 1 | Drive between two towns with no loading screen, real road shapes, regional plants and buildings, traffic and people |
| 6 | The garage and the fleet | 1 | Every vehicle passes the standard, with interiors, opening parts and visible engine swaps |
| 7 | Water, bikes, camping, motorsport | 2, 5 and 6 | Each activity matches the old game's features and passes the standard |
| 8 | Property, businesses, economy | 3 and 5 | Buy land, build a shed, run a shop. No way found to duplicate money |
| 9 | Paid beta | 4 and 8; legal advice | Payments checked by the server, privacy and support in place, licences cleared, load tested |

## Exact order for Milestones 0 and 1

**Milestone 0**

1. Tag the current game as the reference copy and stop adding features to it.
2. Repository private, own licence for the game, framework's MIT notice kept for its own files. (Owner's clicks.)
3. Pin Blender 5.3.1 in the cloud environment so every session has it. `tools/art/setup.sh` installs it; saving that to the
   environment needs your approval.
4. New app beside the old one: pnpm, Vite, strict TypeScript, React, Babylon.js pinned. **Started**: `apps/game` runs, with a small proving ground to walk around, real light at four times of day, collision and the first assets. React comes in with the first real screen.
5. Move the 20 rules and data files into a typed package. Their tests run on every push.
6. The asset checker and the review sheet: three distances, four times of day, scores kept. **Built**, including the photographs taken in the game.
7. The Blender kit: bevels, trims, paint, rubber, glass, galvanised iron, red dust, baking, detail levels, collision. **Built**, as an asset factory that makes one asset or a whole folder of them: `tools/art/`.

**Milestone 1**

8. Light first: sky, real sun, cascaded shadows, contact darkening, smoothing, haze, exposure. Approve the four scenes with
   plain grey shapes.
9. Ground: one height tile, the ground material on both WebGL and WebGPU.
10. The wheel, to a pass. It is the first asset through the gate and sets how many rounds to expect.
11. The road kit: bitumen, shoulder, gravel, guide posts, signs, culvert.
12. Plants: spinifex, coastal gum, wattle, dry grass, rocks.
13. The hero wagon: body, glass and lamps, interior, opening parts, damage zones, detail levels, collision.
14. The driving model. **Built new, not moved**: 17 vehicles, modifications, damage, trailers and left-side traffic on a test ground, `design/gdd/driving.md`.
15. The roadhouse: building, canopy, bowsers, signs, workshop bay.
16. The driving screen: speed, GPS, one goal, touch controls.
17. Engine and tyre sound.
18. Performance pass to budget, then the real phone test.
19. Owner review: approve the look, and decide Babylon stays or goes.

Nothing from Milestones 2 to 9 starts early except the accounts work, which does not depend on the look.

## How assets get made

Reference photos and dimension sheet, Blender script, automatic check, review sheet, fix, repeat until it passes, then
export. Every asset keeps its script and `.blend` source. The order is chosen by how long players look at it: the hero wagon,
road, plants, roadhouse, then people, other vehicles, towns, caravans, bikes, boats.

The six existing people stay until Milestone 2 is done. Making convincing people is the weakest part of scripted
Blender, so a base figure made with a Blender human generator will be tested first and its licence checked.

## Risks

| Risk | Answer |
|---|---|
| Scripted vehicles never pass the standard | Known by step 13. The fallback is one artist-made base body, adapted by script |
| Babylon misses the phone budget | The stop point at step 19, before anything else is ported |
| The rebuild loses features that work | The old game stays playable, and its tests and recorded times are the checklist |
| 1,500 players in one place | The test server had little headroom; split by region before raising the cap |
| Real road shapes | Needs a licensed source; OpenStreetMap needs attribution and has share-alike terms to check |
| Scope | One activity at a time, each finished to the standard before the next |

## Needed from the owner

1. A go-ahead for Milestones 0 and 1.
2. The repository made private, and a decision on the game's licence.
3. A phone to test on at step 18.
4. A hosting budget before Milestone 4.
5. Licences for the real vehicle names before a paid or public release, or a release build made with `VITE_NAMES=own`.
