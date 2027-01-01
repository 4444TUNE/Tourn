# Measured cars

Every vehicle copies a real one, without its maker's name or badges. **Only the Patrol GQ is measured from photographs.** On 1 January 2027 the owner asked for the other sixteen with less detail, as close to the real cars as they can be without that work: they are built to [published sizes](#the-other-sixteen-published-sizes-drawn-by-eye), and their shapes are drawn by eye. This folder holds the measurements the measured one is built from. Nothing here is a photograph: the photographs stay at their links, and only the points picked on them are kept.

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

## The other sixteen: published sizes, drawn by eye

Built with the shared kit in `tools/art/carkit/`. The sizes below are the published ones, read from search results that quoted these pages, not from the pages themselves. Everything else (the line of the roof, the shape of a lamp, where a door is cut) is drawn by eye from knowing the car. **None of the sixteen has been laid over a photograph yet:** the photo libraries we may use were refusing requests that day. Do that before calling any of them a replica.

Lengths in millimetres. "Ours" is given only where it differs.

| Vehicle | The real one | Length | Width | Height | Wheelbase | Tracks | Source |
|---|---|---|---|---|---|---|---|
| `troopy` | 2004 LandCruiser 78 Troop Carrier | 5060 | 1690 | 2115, ours 2090 | 2980 | 1435, 1420 | [Carsales](https://www.carsales.com.au/research/toyota/landcruiser/2004/rv-troopcarrier/) |
| `monarch` | 2016 LandCruiser 200 | 4990 | 1980 | 1945 to 1970, ours 1946 | 2850 | 1650, 1645 | [Carsales](https://www.carsales.com.au/research/toyota/landcruiser/2016/sahara/7dfc435e-b226-4cfc-afef-efec3a5a735b/) |
| `banjo` | 1998 Hilux 4x4 single cab, steel tray | 4725 bare, 5000 with our tray | 1690, our tray 1800 | 1780 | 2850 | not found, drawn 1510, 1480 | [CarsGuide](https://www.carsguide.com.au/toyota/hilux/car-dimensions/1998) |
| `kestrel` | 2019 Hilux SR5 dual cab | 5330 | 1855 | 1815 | 3085 | 1535, 1550 | [CarExpert](https://www.carexpert.com.au/toyota/hilux/2019-sr5-2-8l-utility-4x4-diesel-manual-jjoa5gss20190101) |
| `lorikeet` | 2018 CX-5 | 4550 | 1840 | 1675 | 2700 | 1595, 1595 | [CarExpert](https://www.carexpert.com.au/mazda/cx-5/2018/dimensions) |
| `wattle` | 2007 Camry | 4815 | 1820 | 1480 | 2775 | 1575, 1565 | [Carsales](https://www.carsales.com.au/research/toyota/camry/2007/altise/) |
| `currawong` | 2008 Commodore VE SS | 4894 | 1899 | 1471 to 1476 | 2915 | 1592, 1608 | [Carsales](https://www.carsales.com.au/research/holden/commodore/2008/ss) |
| `butcherbird` | 2010 Falcon FG XR6 Turbo | 4970 | 1868 | 1453 | 2838 | 1583, 1598 | [Carsales](https://www.carsales.com.au/research/ford/falcon/2010/xr6-turbo-50th-anniversary) |
| `kingfisher` | 2013 Toyota 86 | 4240 | 1775 | 1285, or 1320 with the aerial | 2570 | 1520, 1540 | [CarExpert](https://www.carexpert.com.au/toyota/86/2013-gts-2l-coupe-rwd-petrol-manual-jo85wkgm20140101) |
| `wedgetail` | 2017 Huracan LP 610-4 | 4459 | 1924 | 1165 | 2620 | 1668, 1620 | [Lambocars](https://lambocars.com/huracan-lp610-4-specs-performance/) |
| `brolga` | 2014 Isuzu F-series, drop-side tray | none for 2014: drawn for its class | | | | | [CarsGuide, later model](https://www.carsguide.com.au/isuzu/fsr/car-dimensions/2026) |
| `stringybark` | 2012 Kenworth T409 6x4, sleeper | none clear: drawn for its class | | | | | [Kenworth brochure](https://issuu.com/loganhowell/docs/kenworth-t409-brochure_web) |
| `bullocky` | 2021 F-350 crew cab, dual rears | not found for the short tray, drawn 6350 | 2438 | 2009 to 2070 | 4060 | front drawn 1740, rear 1897 | [Ford](https://media.ford.com/content/dam/fordmedia/North%20America/US/product/2021/super-duty/21-Super-Duty-Pickup-Tech-Specs.pdf) |
| `magpie900` | 2021 MT-09 | 2090 | 795 | 1190 | 1430 | rake 25.0, trail 108 | [1000PS](https://1000ps.com/en-us/model/7490/yamaha-mt-09/2021) |
| `magpiemx` | 2022 YZ450F | 2185 | 825 | 1285 | 1485, ours 1480 | rake 26.9, trail 119, ours 26.8, 116 | [Yamaha](https://cdn2.yamaha-motor.eu/prod/product-assets/2022/YZ450F/Factsheets/2022-YZ450F_en-GB.pdf) |
| `magpietrail` | 2015 TT-R230 | 2065 | 800 | 1180 | 1385, ours 1380 | | [Yamaha](https://yamahamotorsports.com/models/tt-r230/specs) |

**What checking the sizes changed.** The Troop Carrier had been given the wide guards and 1500 mm front track of the 2007 V8, 100 mm too wide for a 2004 one. The single-cab Hilux had 3080 mm between its axles instead of 2850. The LandCruiser 200 stood 42 mm low: its roof rails sat too close to the roof.

### Their wheels and tyres

Read the same way, from search results that quoted the pages. How far across a tyre is comes from its name: [the rim plus twice the wall](https://www.bridgestone.com.au/learn/understanding-tyre-sizes).

| Vehicle | Factory tyre and rim | Ours | Source |
|---|---|---|---|
| `troopy` | 7.50R16 on split rims, or 265/70R16 on the RV | 772 mm across and 267 wide, which is the RV's tyre, on the plain steel rim | [GoAuto](https://www.goauto.com.au/amp/toyota/landcruiser-70/78-series-cab-chassis-utility/2002-04-04/34994.html) |
| `monarch` | 285/60R18 on 18 x 8, 799 mm | 772 mm: 27 mm too small, because it shares the 31-inch tyre's driving figures | [Tire Wheel Guide](https://tirewheelguide.com/sizes/toyota/land-cruiser/2014/) |
| `banjo` | 205R16 on 16 x 5.5 steel | 31-inch all-terrains on 15-inch steel: a common swap, not the factory fit | [Carsales](https://www.carsales.com.au/research/toyota/hilux/1998/no-badge/8d2ea9ae-e3e0-4153-8bfa-079228525aec) |
| `kestrel` | 265/60R18 on 18 x 7.5, 775 mm | 772 mm on an 18 | [CarExpert](https://www.carexpert.com.au/toyota/hilux/2019-sr5-2-8l-utility-4x4-diesel-automatic-jo8gwkkm20190101) |
| `lorikeet` | 225/55R19 on 19 x 7, 730 mm | 728 mm | [AutoPadre](https://www.autopadre.com/tire-and-wheel-sizes/mazda-cx-5/2018-gt-34977) |
| `wattle` | 215/60R16 on 16 x 6.5, 664 mm | 668 mm | [AutoPadre](https://www.autopadre.com/tire-and-wheel-sizes/toyota-camry/2007--46216) |
| `currawong` | 245/45R18 on 18 x 8, 678 mm | 666 mm | [Tire Wheel Guide](https://tirewheelguide.com/sizes/holden/commodore/2008/) |
| `butcherbird` | 245/40R18 on 18 x 8, 653 mm | 666 mm | [Carsales](https://www.carsales.com.au/research/ford/falcon/2011/xr6-turbo/) |
| `kingfisher` | 215/45R17 on 17 x 7, 625 mm | 626 mm | [Tire Wheel Guide](https://tirewheelguide.com/sizes/toyota/86/2013/) |
| `wedgetail` | 245/30R20 front, 305/30R20 rear: 655 and 691 mm | 655 and 690 mm | [TireSize.com](https://tiresize.com/tires/Lamborghini/Huracan/2017/LP-610-4-Coupe/) |
| `brolga` | 22.5 x 8.25, ten studs; 11R22.5 on its bigger sisters | 11R22.5 | [Isuzu](https://www.isuzu.com.au/Media/Isuzu_Files/Spec_Sheets/Current_spec_sheets/FTR%20150-260.pdf) |
| `stringybark` | nothing for this model; 11R22.5 on others of the make | 11R22.5 | [Kenworth](https://www.kenworth.com.au/wp-content/uploads/dlm_uploads/2026/04/Kenworth-T909-Specifications-2026.pdf) |
| `bullocky` | LT245/75R17 on forged 17 x 6.5, 799 mm | 810 mm, 225 wide | [AutoPadre](https://www.autopadre.com/tire-and-wheel-sizes/ford-f-350/2021-super-duty-drw-crew-cab-lariat-2575) |
| `magpie900` | 120/70ZR17 and 180/55ZR17; discs 298 and 245 mm | the same | [Motorcycle.com](https://www.motorcycle.com/specs/yamaha/standard/2021/mt/09/detail.html) |
| `magpiemx` | 80/100-21 and 120/80-19; discs 270 and 240 mm | the same | [Motorcycle.com](https://www.motorcycle.com/specs/yamaha/off-road/2022/yz/450f/detail.html) |
| `magpietrail` | 80/100-21 and 100/100-18; 220 mm disc, 130 mm drum behind | the same | [Motorcycle.com](https://www.motorcycle.com/specs/yamaha/off-road/2015/tt-r/230/detail.html) |

**What that changed.** The Hilux SR5's wheels were 17s and are now 18s. The supercar's front tyre was 680 mm across and is now 655, so the nose sits lower than the tail as it should. The motocross bike's back tyre was a 110 and is now a 120.
