# Tour'n Aus art bible

The look every part of the game follows. Status: in force from 26 December 2026.

| Read this for | Document |
|---|---|
| What each Australian thing looks like, with sizes | [australian-identity.md](australian-identity.md) |
| Light, shadows, air, roads, plants, water, reflections and weather | [world-look.md](world-look.md) |
| How to build it in Blender | [blender-standard.md](blender-standard.md) |
| How it gets approved | [approval.md](approval.md) |
| What to look at while building | [reference-library.md](reference-library.md) |
| Light, land, plants and colours by region | [look-bible-australia.md](../research/look-bible-australia.md) |
| The numbers the tools enforce | [`tools/art/standard.json`](../../tools/art/standard.json) |

If two documents disagree on a number, `standard.json` wins, and the other one gets fixed.

## 1. Visual identity

**Hard light, red dust, real gear.** You should know it is Australia from one still frame with no sign, animal or flag in it.

Three rules settle most arguments:

1. **The sun is the main character.** High, white and hard at midday, low and orange at the ends of the day. If a scene only works in soft light, it is not finished.
2. **Everything has been outside.** Paint is faded, steel is dusty, timber is grey. Nothing looks new unless the player just bought it.
3. **Plain things done properly.** A guide post, a wheelie bin and a colour-steel shed carry this world. They get the same care as the cars.

**What we take from other games is a quality bar, not a look:** the depth and light of Forza Horizon's landscapes, how solid and mechanical BeamNG.drive's vehicles feel, and how much of GTA's world can be used. No model, texture, livery, logo, map layout or screen design is copied from any of them.

## 2. Mood and light

| Time or weather | What it feels like | What makes it |
|---|---|---|
| First light | Cold, quiet, wide | Blue ground, warm rim on the horizon, long view, campfire smoke lying flat |
| Midday | Hard, bleached, loud with flies | Sun near overhead, short black shadows, colours washed 10 to 15%, heat shimmer on bitumen |
| Late afternoon | The reward | Red ground glows, shadows five to ten times an object's height, dust lit from behind |
| Dusk | Short and purple | 20 to 30 minutes, headlights matter, roos about |
| Night | Properly dark | Stars and Milky Way; no blue "movie night"; a fire or a roadhouse is an island |
| Dust | Close and orange | Sun a pale disc, 50 to 300 m view, no sharp shadows |
| Storm | Dark sky over lit ground | Low sun under the cloud, curtains of rain far off, wet bitumen mirrors |

Sun height comes from the real place and date (look bible, 1.1). Haze depends on season: 60 km views in the dry, 15 km in the wet (1.2).

**Every object is grounded.** It has a contact shadow, dust or debris where it meets the earth, and a reason to be there.

## 3. Shape

- **Long and low.** Houses are one storey, eaves throw a dark line, horizons are wide. Height is rare, so silos, water towers, wind pumps and radio masts are landmarks.
- **Real proportions.** Built to a dimension sheet, within 2%. No stretched wheels, chunky trim or oversized props.
- **Repetition with faults.** Fence posts lean, corrugated sheets lap unevenly, one light is out. The fault is modelled or placed, not painted on.
- **Read by silhouette at 50 m.** A bull bar, a rooftop tent, a gum tree and a windmill are each clear in black.

## 4. Colour

The land is warm and strong; what people build is pale and faded; safety colours are the only pure ones.

| Role | Colour | Used for |
|---|---|---|
| Pindan red | `#A4502C` | Arid ground, dust on everything (`#A4623F` as a film) |
| Straw olive | `#B7A066` | Dry grass and spinifex |
| Gum green | `#5E6E46` | Leaves: always grey-green, never bright |
| Coral white | `#F1ECE1` | Cape beaches |
| Lagoon | `#22A7BA` | Reef water, only over white sand in sun |
| Old bitumen | `#5A5550` | Aged seal; fresh is `#3A3A3D` |
| Cream brick | `#CDB591` | Perth houses |
| Terracotta | `#9C5237` | Tiled roofs, older brick |
| Faded steel roof | `#B9BDB6` | Colour-steel and zinc |
| Sign yellow | `#F2B411` | Warnings only, and the game's own accent |

Every hex value is a starting point to tune by eye against reference. Landscape colours by region are in the look bible, section 4.

**Limits.** Ground, plants and buildings stay between 30 and 240 on the 0 to 255 brightness scale. No pure black, no pure white. Strong saturation covers under 5% of a normal frame.

**Not by colour alone.** Hazards, ownership and mission markers also use shape or text.

## 5. People

Realistic adults and kids of every background you would meet in a WA town. Faces have pores, sun lines and stubble; clothes are work shirts, boardies, thongs, wide hats and steel caps, worn and dusty at the hems. Every named character has their own face, body and way of standing: two characters never share a model. No real person's likeness. No caricature of any people, and Aboriginal characters, art and places are only made with community guidance.

## 6. Environment

- **Build the ground first.** Road surface, shoulder, verge and drain come before anything beside them.
- **Three layers in every view:** something within 5 m, the place itself, and a far shape.
- **Cover, not count.** Far plants thin out by getting simpler, not by disappearing.
- **Order of believability:** ground, light, plants, road furniture, buildings, props, people. Fix the first weak one before adding to a later one.
- **Water is the real colour of its bed and depth.** It has a wet edge, moves with wind, and reflects the sky at low angles only.
- **Weather touches surfaces.** Rain darkens soil and lowers its roughness, puddles form in ruts, dust returns as it dries.

Every one of these has measurable rules in [world-look.md](world-look.md), with a proof picture for each part of the world.

## 7. Screens and controls

Dark, quiet and readable: near-black glass, white text, one accent (sign yellow), and the road-sign typeface Overpass, which is free to use. Menus cover at most 40% of a desktop screen while the world stays visible. While driving, only speed, gear, direction and the current job show. Text is at least 14 px with 4.5:1 contrast; touch targets are at least 44 px. In-world screens and signs are designed objects, held to the same standard as models.

## 8. Asset standards

In short: real size, rounded edges, a full texture set, dust where dust goes, three detail levels, a simple collision shape, its own record, and a passed review. The rules are in [blender-standard.md](blender-standard.md). The budgets are in `standard.json`.

## 9. References

- Real photographs lead. Other games are only used to judge quality, never as a source.
- Major assets need at least three references in the library, including one of the real thing in Australia.
- References show proportion, material and wear. They are never traced, scanned or used as textures unless their licence allows it and the asset's record says so.
- **Vehicles are exact replicas** of the real cars they stand in for (owner's decision, 28 December 2026): every panel, lamp, window and wheel to the measured size and shape. How to measure one is in [measured/README.md](measured/README.md). It is the rule for every vehicle, at the Patrol GQ's level of detail: opening doors, cabin, engine bay, chassis. The sixteen lighter copies of 1 January were rejected by the owner the next day ("they look nothing like they are supposed to"), and each is replaced as its measured body is finished. 4x4s come first: it is a 4x4 game.
- **Real names in the game's text, no logos or badges on the models.** The owner asked for the cars' real names on 2 January 2027: they live in `apps/game/src/data/vehicles/names.json`, and a build made with `VITE_NAMES=own` leaves them out for a release without a licence. Logos and badges stay off the models until there is one. Leave the plain space where each one sits and list the places in the recipe, so they can go on later as a part of their own. The risks are in [licensing-real-names.md](../research/licensing-real-names.md).

## What this replaces

Work made before today is judged by the same rules. Old models stay in the current game, where they are a useful reference for size and gameplay. None moves into the rebuild: each is made again in Blender. The [asset register](asset-register.md) lists what is wrong with each one.
