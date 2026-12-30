# Measured cars

Every vehicle is an exact replica of a real one, without its maker's name or badges. This folder holds the measurements each one is built from. Nothing here is a photograph: the photographs stay at their links, and only the points picked on them are kept.

## How a car is measured

1. **Pick one real car:** year, trim and body. Two photographs of the same car, one from the front quarter and one from the rear quarter on the same side, are the base. More cars of the same body fill in what those two hide.
2. **Use only licensed photographs:** public domain, CC0, CC BY or CC BY-SA. Add each to the [reference library](../reference-library.md) with its author.
3. **Pick points** on each photograph (corners of panels, windows, lamps, wheels) and write them in `<car>.json` with the published sizes: wheelbase, tracks, length, width, height.
4. **Solve:** `python3 tools/art/measure/photofit.py design/art/measured/<car>.json` works out where each camera stood and where every point is in metres, and writes `<car>.solved.json`. Look at what it says about each point: a point that disagrees was picked wrongly.
5. **Build, then lay it over the photographs:** `tools/art/measure/overlay.py` draws the model through each photograph's own camera. A line off the real edge is a wrong size. Fix the model, not the picture.
6. **Measure what still looks off** without solving again: `tools/art/measure/sight.py` turns the same edge picked on two photographs into a place in metres, and says how far apart the two sight lines pass. Two photographs taken from nearly the same place, once one is mirrored, cannot do this: the lines pass close together whatever the depth is. Give `sight.py` one pick and a surface already known (`x=`, `y=` or `z=`) instead.
7. **Photograph it in the game from the same spot:** `node tests/integration/game/model-evidence.mjs <folder> <vehicle> as-<photo>` puts the game's camera where the real photographer stood. Lay the two side by side, whole first and then piece by piece at full size: a car can look right whole and still have a dozen wrong pieces. If the front wheels were turned, give the photograph a `steer` in `<car>.json` (degrees, right is positive). Most cars are photographed under cloud, so judge colour with `as-<photo>-cloud`, which puts the game's car under cloud too, not at 7 am or noon.
8. **Say what was not measured** in the recipe's `sizes_from`.

Rubber, steel and paint sizes that photographs cannot give (tread depth, stud circle) come from published listings and are named in the record.

## Nissan Patrol GQ (Y60) long wagon

Files: [gq-wagon.json](gq-wagon.json), [gq-wagon.solved.json](gq-wagon.solved.json). Used by `gibber_wagon` and `touring_wheel`.

The car copied is the **1989 ST** in the first two photographs: low roof, round sealed-beam lamps, navy over silver, white eight-window steel wheels. Its bull bar and roof bars are not factory parts, so the bumpers come from the 1988 DX.

| Key | Photograph | Author | Licence | Used for |
|---|---|---|---|---|
| `st1` | [1989 ST, front](https://commons.wikimedia.org/wiki/File:1989_Nissan_Patrol_(GQ)_ST_wagon_(2015-06-15)_01.jpg) | OSX | Public domain | The car itself: nose, side, screen, dash top, seat tops |
| `st2` | [1989 ST, rear](https://commons.wikimedia.org/wiki/File:1989_Nissan_Patrol_(GQ)_ST_wagon_(2015-06-15)_02.jpg) | OSX | Public domain | The car itself: tail, barn doors, spare, wheel and tyre |
| `dx1` | [1988 DX, front](https://commons.wikimedia.org/wiki/File:1988_Nissan_Patrol_(GQ)_DX_wagon_(2012-08-07)_01.jpg) | FotoSleuth | CC BY 2.0 | Left side, factory front bumper, scuttle |
| `dx2` | [1988 DX, rear](https://commons.wikimedia.org/wiki/File:1988_Nissan_Patrol_(GQ)_DX_wagon_(2012-08-07)_02.jpg) | FotoSleuth | CC BY 2.0 | Left rear, factory rear bumper, roof lip |
| `red1` | [Y60 4.2 SGL-D, front](https://commons.wikimedia.org/wiki/File:Nissan_Patrol_Y60_4.2_SGL-D_Passion_Red_01.jpg) | Ethan Llamas | CC BY-SA 4.0 | Side pressings, gutter |
| `red2` | [Y60 4.2 SGL-D, rear](https://commons.wikimedia.org/wiki/File:Nissan_Patrol_Y60_4.2_SGL-D_Passion_Red_02.jpg) | Ethan Llamas | CC BY-SA 4.0 | Side and tail pressings |
| `sgl` | [Y60 2.8 SGL-D](https://commons.wikimedia.org/wiki/File:Nissan_Patrol_Y60_2.8_SGL-D_4x4_1995.jpg) | Ethan Llamas | CC BY-SA 4.0 | Side pressings, gutter |

The last three have a higher roof and other trim, so only the panels all of them share come from them.

**Published sizes:** 4810 mm long with the spare, 1930 mm wide with flares, 1815 mm high, wheelbase 2970 mm, tracks 1580 and 1585 mm ([CarExpert](https://www.carexpert.com.au/nissan/patrol/1996--jj8ks8s819960201), [CarsGuide](https://www.carsguide.com.au/nissan/patrol/car-dimensions/1994?id=DNlT), [Carsales](https://www.carsales.com.au/research/nissan/patrol/1991/gli/)).

**The body sits nose-down** by 19 mm in every metre, as the real one does: 15.5 mm in the solved photographs, and 3.5 mm more once the wheels stand where the game's do. The recipe builds it level and tips it at the end.

**How high it rides over its wheels** is measured from the middle of the wheel, not from the ground (`stance` in `gq-wagon.json`). In the photographs the wheels' middles come out 385 mm over the ground at the back and 393 mm at the front, which is more than a loaded 31 inch tyre stands: in the game it is 362 mm. So the body is lowered with the wheels, and the gap between tyre and arch stays the photographed one. `st1` rides 12 mm lower at the front than the others because of the steel bull bar bolted to it, which ours does not have.

**The roof is therefore about 1757 mm over the ground, and the published height is 1815 mm.** The photographs give the height of these cars as they stood in 2012 and 2015, on springs more than twenty years old. The published figure is for a new one. We copy the car in the photographs.

**Read off afterwards with `sight.py`,** from `st2` and `dx2`: the back roof corner (the gutter stops part-way round it, and the rain lip over the doors is a piece of its own), the arch along the top of the rear doors, and the whole rear bumper (corners, black over-riders, step, towing eye). Where the two photographs both show an edge they agree to within about 10 mm. From `st1`, checked against `dx1`, `red1` and `sgl`: the front corner of the guard, where it rolls over the lamps, the bonnet's shut line round it, the grey strip under it and how far the lamp panel reaches. `st1` and `dx1` are the same view mirrored, so each of these is one pick on a known surface.

**Laid over the photographs a second time, piece by piece at full size,** and rebuilt where a piece was off:

| Piece | Traced in | How closely they agree |
|---|---|---|
| Rear arch's front leg: where it slants, folds and falls back to the flare | `st1`, `red1`, `st2` | 2 mm |
| Rear flare's foot, where it leans in and curls under the door | `st1`, `red1`, `st2` | 2 mm |
| Front flare's foot | `st1`, `sgl` | 5 mm |
| Front arch's rear leg: the edges of the flare and the sharp edge of the silver beside it | `st2`, `red2` | 4 mm on average, 12 mm at the worst |
| The same leg where it meets the guard, a soft bend with no hard line to pick | `st2`, `red2` | 9 to 12 mm |
| Front mud flap, and how it wraps round behind the flare | `st2`, `red2`, `dx2`; its front from `st1` | Not compared point by point |
| Hood over the number plate: its crease, and how its ends run back to the door | `st2` and `dx2`, each crossed with the hood's own section | The two agree within 6 mm |
| Rear mud flap: its inner edge, the round of its corner, its foot | `st2`, `dx2` | The two agree within 4 mm |
| Pressing round the top and outer corner of the tail lamp | `st2` | One photograph |
| Bottom lip of the lamp panel, and the guard's corner beside it | `st1`, `red1`, `dx1` | 5 to 10 mm. How far back the lip runs is the least sure |
| Air slots under the windscreen, their number and slant | `st1` | One photograph |
| Gutter: it bows up over the doors and falls 22 mm to the back, and at the back corner it melts into the post | all seven; its end from `st2`, `dx2` | 5 mm (`gutter` in `gq-wagon.json`) |
| How the front door hangs: 2.6 mm between it and the back door, standing 2.1 mm proud of it, so that gap shows from behind and hides from in front; 0.8 mm and level ahead (`front_door` in `gq-wagon.json`) | `st1`, `st2` | About 1 mm. The widths are what makes the black lines read as wide as the real ones, not a gauge in the gap. The step is spread along the whole of each door, as a stiff door hangs. It is this car's own fit: the DX leans the other way |
| Where the sill stops over the side step, 463 mm up on the level body (`sill` in `gq-wagon.json`) | `st1`, `st2` | 1 mm, at twelve places |
| Headlamp surround: where its slope folds into the flat round the lamp | `st1`, `dx1`, `red1`, `sgl` | By eye, side by side: not measured |
| Rear bumper's end, its bolts, and the ledge over the tail lamp | `st2` | One photograph |
| Corner post and its vent, the pattern inside the tail lamp | `st2` | One photograph |
| Wipers: where they pivot, the arms, the bow of the blades along the glass, the holes in the bridges | `st1`, `dx1` | 5 to 40 mm between the two cars, whose arms are not parked alike. `st1` is followed |
| Tyre tread: rows, repeat, grooves, cuts, the four slits in each block, the ribs round the shoulder | `st1`, its shoulder also from `st2` | By eye, side by side. The slits' width and depth are chosen so that they read as they do in the photo |
| Door handles: the bar's bevels | `st1`, `st2` | One pair of photographs, about 1 px (4 mm) |
| Door handles: the scoop under the bar | `st1` and `red1` from in front, `st2` and `red2` from behind | By eye. It is the same at both ends: whichever end is further off shows wide and pale, and the floor behind the bar is dark. How deep it is, 27 mm, is what makes the two show as they do |
| The black rubber strip where the back door's bottom corner meets the arch's foot | `st1`, and `red1` to check | 8 mm wide. The two cars differ by about 10 mm in height, and `st1` is followed |
| The waist crease behind the rear wheel, which falls 4 mm on its way to the tail lamp | `st2`, `dx2` | 1 to 2 mm |
| The side's section and the back doors' ledge, drawn as even pressings from fold to fold | the points already measured | Within 1 mm on the side and .1 mm on the back doors. A curve through every point wavered between them, and the paint's reflections broke into steps |
| Front indicator: the amber's colour, up its height | `st1` | Colour set to that photograph's, light for light, under the same cloud. In full sun it has no photograph to go by |
| Tail lamp: the red, amber and clear of each patch | `st2` | Within a tenth in brightness for nearly every patch, under the same cloud |
| Paint: the silver and the navy, under lacquer | `st1`, `st2` | Silver within a tenth in brightness on doors, guard and quarter, under the same cloud; the bonnet's mirrored sky within an eighth. The navy sides mirror whatever stands beside the car, houses in the photographs and open ground in the game, so they are not compared |
| Windows | `st1`, `st2` | Not compared with a photograph: ordinary clear glass, reflecting off both faces by Fresnel's equations |
| Side step and rear step: how pale the aluminium is on the tread, the ribs and the upright face | `st1`, `st2` | Within a tenth on the side step's tread; the upright faces are up to a seventh darker than the real ones from behind |
| Side step: both ends and their black caps | `st1`, `st2` | About 10 mm: the ends are round, with no hard edge to pick. The small screw on top of each cap is left out |

**Known to differ, outside:** the real one's lower doors mirror its own side step, and are a little paler there for it. Ours mirror only the sky and the ground. For the same reason the strip of vents below the windscreen is paler in ours: the real one mirrors the windscreen.

**Our own on it:** the name on the spare cover, the tyre drawing beside it, the number plate and the tyre's lettering stand where the real ones do, in the same size, but are not the makers'.

**No tow bar:** the 1989 ST has none, only the towing eye on its plate. A tow bar is a part to add.

**Not measured yet,** because no licensed photograph has been found: how the dash is laid out, the door cards, the pattern on the seats, the engine bay, and the underbody. They are built to look right for a car of this age and are not claimed to be exact.
