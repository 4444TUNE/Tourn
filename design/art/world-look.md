# World look standard

Light, air, roads, plants, water, reflections and weather: what each must do, and how we tell. Models are covered in [blender-standard.md](blender-standard.md). Regional colours, plant counts and sky types are in the [look bible](../research/look-bible-australia.md).

Numbers marked *calc* come from physics. The rest are our targets, and the performance ones stay targets until Milestone 1 measures them on a real computer and phone.

## 1. Natural light

| Rule | Pass when |
|---|---|
| The sun follows the real place, date and hour | Noon height matches the look bible's table within 1 degree, and noon shadows point south below the Tropic |
| One sun, one sky, one exposure | Nothing is lit by its own private light in daytime |
| The exposure is set for the ground and for what stands on it | By the ground alone, a car facing a low sun is bleached and its sides at noon are lost |
| Sunlit ground is far brighter than shade | 5 to 8 times at midday, 2 to 3 times under haze |
| Shade is lit by the sky and the ground | Blue-grey up high, warm red-brown near red dirt. Never black, never flat grey |
| Evening lasts as long as the place allows | 22 to 25 minutes of twilight at Exmouth |
| Night is dark | You can't read a map without a lamp. Stars, moon, fires and headlights are the only light |

**The ground light must be the ground you are on.** The sky pictures were made over endless red dirt, so by themselves they light everything from below as if it stood on red dirt, even in the middle of a bitumen car park. White paint goes pink. The game takes that red out and puts in the colour of the real ground, from a map of the land (`apps/game/src/world/bounce.ts`). Anything new that shows the sky's light must go through the same step, and any new ground must give its average colour: `surfaces.py` writes it in each `material.json`.

Nothing clips: red dirt at noon and white sand both keep their detail in the same picture.

## 2. Shadows

| Rule | Pass when |
|---|---|
| Soft the way real ones are | The edge blurs by about 9 mm for each metre between object and ground (*calc*: the sun is half a degree wide). A guide post is crisp, a power pole is not |
| Everything touches the ground | Dark contact line under every tyre, post, plant and wall, at every quality level |
| Leaves let light through | Dappled light under gums, not a solid patch |
| They hold still | No crawling, shimmer or visible join while driving at 110 km/h |

Reach: 400 m on a computer, 120 m on a phone. Past that, the ground and plant colours carry the shade.

## 3. Air and distance

- **Haze is measured, not guessed.** Contrast fades with distance as `e^(-3.9 x distance / visibility)` (*calc*). With 100 km visibility, a range 30 km away keeps 31% of its contrast; in 15 km coastal haze it is gone.
- **Far ranges go blue-violet in clear air,** never white, and keep their shape.
- **Four depths in a wide view:** ground at your feet, the middle, a far line, and the sky.
- **Heat shimmer** on bitumen above about 32 degrees, seen low and far, never up close.
- **Dust behind a vehicle** hangs, drifts with the wind, takes the colour of that ground, and is brightest with the sun behind it.

## 4. Road surfaces

A road is seven layers. A stretch missing one looks like a grey ribbon.

| Layer | What it does |
|---|---|
| 1. Shape | Camber, dips, a crest you can't see over, curves that follow the land |
| 2. Seal | Real stone chips, one of four ages |
| 3. Wheel paths | Two darker, smoother, slightly sunken tracks a lane, bleeding black in heat |
| 4. Damage | Patches with a tarred border, cracks, potholes, broken edge |
| 5. Paint | White, worn thin in the wheel paths, with thickness |
| 6. Dirt | Red dust at the edge and in cracks, gravel flicked onto bends |
| 7. Use | Skid marks, roadkill stains, tyre scraps, tracks cutting the corner |

Pass when no repeat shows from the driver's seat over 500 m, and layers 3 to 6 change at least every 200 m. Wet, muddy and rutted states change grip as well as looks.

## 5. Plants

| Rule | Pass when |
|---|---|
| Right plant, right ground | Every plant is on that region's list, and gums stand where water runs |
| Enough of them | Ground cover is inside the look bible's range (section 5). Spinifex plain: 1,500 to 4,000 clumps a hectare |
| Real crowns | You see sky through a gum. Leaves hang in clumps at the branch ends |
| Leaves behave like leaves | Shiny side, dull side, and light coming through. No leaf card bigger than a hand from 2 m |
| Wind | Grass ripples, twigs shake, trunks barely move; gusts cross the paddock together |
| No clones | Four or more shapes of each main plant, with turn, size and tint varied |
| Distance | Far plants get simpler but cover the same ground. No pop within 30 m, no bald ring around the player |
| Roadside | Dusty for the first few metres off a dirt road |

## 6. Water

| Rule | Pass when |
|---|---|
| Colour comes from depth and bed | The lagoon runs clear, mint, turquoise, deep blue over white sand; a river is brown or tea-coloured |
| Reflection depends on angle | About 2% straight down, 6% at 60 degrees, 35% at 80, and nearly all at the horizon (*calc*) |
| Waves belong to the wind | Ripples, chop and swell are separate, and turn with the weather. Swell wraps the reef and breaks in a white line |
| It meets the land | Foam, a thin moving edge, wet dark sand behind it, weed at the high mark |
| You can see in | Bed visible to 5 m in the lagoon, moving light on the sand to 3 m |
| Things move it | Wakes, bow spray, splashes at crossings, rings from fish and rain |

One blue sheet with a scrolling texture is a fail.

## 7. Reflections

1. **Always, on every device:** the current sky and ground colour. A red ute on red dirt shows red in its lower doors, and on bitumen it doesn't. This works today.
2. **Near places:** what is around a servo, workshop or street, captured on site.
3. **On a computer:** live reflections on paint, glass, wet road and calm water.

Pass when reflections move as you drive past, line up with the horizon, and match how rough the surface is. No studio lights in car paint, no mirrors on dry bitumen, and no reflection of something that isn't there.

## 8. Weather

| Weather | Sky and light | Air | Ground and objects |
|---|---|---|---|
| Hot and clear | White sun, hard shadows | Shimmer, 30 to 60 km | Dust lifts from traffic |
| Breeze and cloud | Shadows of clouds cross the land | Clear | Grass moves, whitecaps offshore |
| Dust | Orange sky, pale sun disc, no hard shadows | 50 to 300 m | A film settles on everything facing up |
| Shower | Dark base, bright gap beyond | Curtains of rain you can see coming | Spots, then darkening, in 2 to 5 minutes |
| Storm | Lit ground under a black sky | Lightning lights the clouds from inside | Puddles in ruts, creeks start, gutters pour |
| After rain | Washed blue, very clear | 60 km or more | Bitumen dries first in the wheel paths over 10 to 30 minutes; clay stays slick much longer |

Weather arrives from somewhere and passes. It changes grip, sight, sound and what people do. Rain never falls under a roof.

## 9. One world, one set of materials

- Every object uses the same material model, exposure and dust colour for its region.
- Surfaces come from `assets/materials/` first.
- Side by side, sharpness differs by no more than two times.
- The same thing is the same material everywhere. Galvanised steel on a sign matches a gate and a boat trailer.
- A new asset is judged standing next to approved ones.

## 10. On a phone

Phones may lose reach, resolution, live reflections and far plant count. They **never** lose real sun direction, contact shade, haze, dust and wear, ground cover near the player, or the correct colours.

## 11. Proof pictures

Each part of the world has one fixed view, photographed at 7 am, noon, sunset and night. It is the exam for that part, and it is retaken after every change to light, ground or materials.

| Picture | Must read as |
|---|---|
| Suburban street | Perth |
| Main street | A WA country town |
| Highway | The North West Coastal Highway |
| Roadhouse at dusk | A long-haul fuel stop |
| Ute at 2 m | A real, used vehicle |
| Power line and fence | Wheatbelt or station country |
| Dry creek | River gums on white sand |
| Beach | The Cape, from the colours alone |
| Station yard | A working property |
| Range at sunset | The Pilbara |
| Boat ramp | A Saturday morning launch |

**The blind test:** show the picture, with signs hidden, to someone who hasn't been told. If they don't say Australia, it fails. Scoring is the same eight points, all 4 or more ([approval.md](approval.md)).

## 12. What every future system owes

| System | Must bring |
|---|---|
| Vehicles and workshop | Dirt that builds up and washes off, parts that visibly fit, damage that bends metal and chips paint, engine bay and underbody |
| Camping | Gear with weight and fabric that sags, fire that lights faces, marks left on the ground |
| Property and building | Houses made from the shared surfaces, with gutters, meter boxes and a lived-in yard |
| Businesses and towns | Signs of our own, stock on shelves, wear at doors and counters |
| Boats and fishing | Section 6 in full, wet and dry hulls, fish that look like their species |
| Bikes and motorsport | Ground that ruts and throws dirt, riders with body weight |
| Multiplayer | Other players' things held to the same budgets and approval |
| Screens | Section 7 of the [art bible](art-bible.md) |

A system isn't finished until its pictures pass. Working code with stand-in looks stays out of the release.
