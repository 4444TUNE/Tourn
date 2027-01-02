# Vehicles, driving and traffic

Status: the simulation, the modification rules, driving in the browser and traffic work and are tested. All seventeen
vehicles have a body: one measured from photographs, sixteen lighter copies that are being rebuilt the same way. See [What each vehicle looks like today](#what-each-vehicle-looks-like-today).

## Overview

Seventeen vehicles in eleven kinds, each worked out from its own numbers: weight and where it sits, springs, tyres,
engine curve, gears, diffs, brakes. Nothing about how a vehicle behaves is written for that vehicle in code. It is all
in `apps/game/src/data/vehicles/`, so a new vehicle is a new entry, not a new program.

## Player fantasy

You can feel what you are driving. The troop carrier is slow and leans, and walks up things nothing else will. The
V8 sedan is lovely on the bitumen and hopeless twenty metres into a beach. When you change a part, the change is there
the next time you turn the wheel.

## Detailed rules

**The vehicle.** Each wheel has its own suspension, load, slip and surface. Solid axles tilt as one piece. Power goes
engine, clutch or converter, gearbox, transfer case, diffs, each of which can slip, lock or break. Every wheel reads
the ground under it, so two wheels on gravel and two on bitumen pull to one side.

**Ground.** Asphalt, gravel, dirt, sand, mud, rock and grass each have their own grip. Sand and mud give way: a tyre
sinks until its footprint carries the load, and a spinning wheel digs. Letting tyres down makes the footprint longer,
which is why a wagon bogged at road pressure drives out at 18 psi.

**Water** lifts, drags and drowns an engine whose intake goes under. A snorkel raises the intake.

**Damage** bends the body where it was hit and reaches the parts behind: radiator, steering, axles, lamps.

**Doors and lids.** On a finished vehicle all four doors, the bonnet, the tailgate and the hatch open and shut. Walk up,
look at one and press G; the screen names what you are looking at. At the wheel G is your own door, up to 8 km/h. Getting
in or out opens and shuts the driver's door for you. A crash can still dent them, and a dented vehicle still opens.

**Inside.** The driver's view is from the real seat. The speedometer and rev counter are real dials whose needles follow
the simulation, the wheel turns as far as the steering box says, and the dials light up with the headlights.

**Hands.** Keys and on-screen pedals ease on. The wheel gives less lock the faster you go and follows a slide. On soft
ground a held pedal backs off when the wheel starts to dig, as a foot would; a controller trigger is left alone.

**Australian.** Steering wheel on the right. Everyone keeps left. Speeds in km/h. White edge lines, 3 m dashes with 9 m
gaps, an unbroken line through bends.

**Traffic.** Drivers keep left, hold the limit (heavy vehicles 100 at most), slow for bends, give way at the line, to
the right where nothing is marked, and to oncoming cars when turning right. They indicate, pass only over a broken line
with a clear road, turn lights on at dusk and dip them for anyone within 200 m. They drive the same vehicles, through the
same physics, as the player.

**Modifications.** Engine, turbo, supercharger, exhaust, lift, lowering, wheels and tyres, bars, snorkel, rack,
canopy and tune all change weight, strength, air or ground clearance, never a hidden bonus. An engine swap is refused or
costed on real grounds: does it fit the bay, which mounts, which gearbox adapter, enough cooling, the right fuel,
wiring, exhaust and driveshaft, and will the diffs live. Paint is stored on the build; the workshop screen is not built.

## Formulas

| What | How | Where |
|---|---|---|
| Tyre force | one slip curve for driving, braking and cornering together: peak grip × load, less as the load goes past the tyre's rating | `sim/tyre.ts` |
| Sinking | pressure under the tyre ÷ the ground's stiffness, to a power; plus what the wheel has dug | `sim/tyre.ts` |
| Weight transfer | not a formula: it falls out of the springs, dampers and centre of gravity, 240 times a second | `sim/vehicle.ts` |
| Engine | torque curve × throttle, plus boost that takes time to arrive, less friction | `sim/engine.ts` |
| Following distance | Intelligent Driver Model: speed, gap and closing speed | `traffic/motorist.ts` |

## Edge cases

- On its roof: R puts it back on its wheels. Off the edge of the map: turned round onto the nearest road.
- A parked vehicle left alone for 1.2 s goes to sleep and costs nothing until something touches it.
- A slow computer draws fewer pictures but the driving still runs at full speed.
- A road car in deep sand stays stuck. That is the game, not a fault.

## Dependencies

Babylon.js draws it, Havok handles bodies hitting each other, and the test ground is `apps/game/src/data/test-ground.json`.

## How it is lit

The sky pictures were made over endless red dirt, so they throw red light up under everything. On grey bitumen that turned
white cars pink. `world/bounce.ts` takes that red back out and puts in the colour of the ground that is really there, from a
map of the land with a cell every 2 m. So a wagon on red dirt goes red along its doors, and the same wagon on the skid pan
does not. The side away from the sun gets less, because its own shadow lies on that ground. Reflections in paint, chrome and
glass use the same map, at the spot the mirrored sight line really meets the ground. Rough things such as tyres look all
round, so what they pick up is mostly the ground at their feet.

Inside a cabin the light is dimmer, more even and less coloured: `cabin` in `data/driving.json`, and `bay` for under the bonnet
and the floor. Window glass is nearly black apart from a little dust, so you see the sky in it by day (`glass.dust`). A
coloured lens swallows most of the daylight that falls on it, which keeps an unlit indicator orange in low sun (`glass.lens`).

## Tuning knobs

`data/vehicles/*.json` for vehicles, engines, gearboxes, tyres, parts, trailers, surfaces and damage. `data/driving.json`
for hands, lamps and cameras. `data/traffic.json` for drivers. Every figure is a **game value, simulated or approximate**.
None is a maker's figure, and no real make is named.

## Acceptance criteria

| Must be true | Proved by |
|---|---|
| Every vehicle driven on asphalt, gravel, sand and the off-road course in the simulation | `pnpm proving` → [numbers](../../production/qa/evidence/vehicles/proving-results.md) |
| The same, in the finished game in a browser, with key presses | `tests/integration/game/driving.mjs` → [numbers](../../production/qa/evidence/vehicles/browser-drives.md) |
| Unit tests pass, and fail when the code they cover is broken | `pnpm test` |
| Traffic keeps left, keeps the limit and hits nobody over repeated runs | `tests/unit/game/traffic/` |
| Dust, spray, lamps, dents, cockpit, list and touch screen looked at | `tests/integration/game/vehicle-evidence.mjs` → [pictures](../../production/qa/evidence/vehicles/) |

**Not proved:** a real phone, a real controller, and frame rate on a real graphics card. The test machine has none of them.

## What each vehicle looks like today

All seventeen can be driven, and all seventeen have a body and wheels of their own, built in Blender. The game shows the cars'
real names (owner, 2 January 2027). They come from `names.json`; a build made with `VITE_NAMES=own` leaves that file out and
shows our own names, for a release without a licence. Logos and badges stay off the models until there is one.

**The Gibber Wagon (`gibber`) is the measured one:** a 1989 Nissan Patrol GQ ST, worked out from photographs of real ones
([how](../art/measured/README.md)). It has a full cabin, engine bay, chassis and live axles, and seven things that open.

**The other sixteen are lighter copies, and the owner has turned them down** (2 January 2027: "they look nothing like they are
supposed to"). Every one is to be rebuilt off photographs at the Patrol's full detail, 4x4s first, with more 4x4s added: see
[the 4x4 scene](../research/aussie-4x4-scene.md). Until its turn comes a vehicle keeps its lighter body. Their length, width, height, wheelbase and tracks are the published ones wherever they could be
found ([table and sources](../art/measured/README.md#the-other-sixteen-published-sizes-drawn-by-eye)). Their shapes are drawn
by eye and **have not been laid beside a photograph yet.**

| Vehicle | Copy of |
|---|---|
| `troopy` Mulga Troop Carrier | 2004 Toyota LandCruiser 78 Troop Carrier |
| `monarch` Monarch V8 Wagon | 2016 Toyota LandCruiser 200 |
| `banjo` Banjo Single-Cab | 1998 Toyota Hilux 4x4 single cab, steel tray |
| `kestrel` Kestrel Dual-Cab | 2019 Toyota Hilux SR5 |
| `lorikeet` Lorikeet AWD | 2018 Mazda CX-5 |
| `wattle` Wattle Sedan | 2007 Toyota Camry |
| `currawong` Currawong V8 | 2008 Holden Commodore VE SS |
| `butcherbird` Butcherbird Turbo Six | 2010 Ford Falcon FG XR6 Turbo |
| `kingfisher` Kingfisher Coupe | 2013 Toyota 86 |
| `wedgetail` Wedgetail V10 | 2017 Lamborghini Huracán |
| `brolga` Brolga Eight-Pallet | 2014 Isuzu F-series, drop-side tray |
| `stringybark` Stringybark Prime Mover | 2012 Kenworth T409 6x4, sleeper |
| `bullocky` Bullocky Tow Rig | 2021 Ford F-350 crew cab, dual rears |
| `magpie900` Magpie 890 | 2021 Yamaha MT-09 |
| `magpiemx` Magpie MX 450 | 2022 Yamaha YZ450F |
| `magpietrail` Magpie Trail 230 | 2015 Yamaha TTR230 |

On these sixteen the doors, bonnets and tailgates do not open, and there is no engine under a bonnet; on the three bikes the
engine is there to be seen. Headlamps, tail and stop lamps, indicators, reversing lamps, steering wheel, dials and suspension work as
they do on the Gibber, and so do the bikes' forks and swingarms. The MX bike has no lamps, like the real one. A vehicle whose body is not in the catalogue falls back to the test chassis, an open frame at its true size, which must not ship.

New ones are made with the shared kit in `tools/art/carkit/`, one recipe each in `assets/source/vehicles/`, and go through
`design/art/approval.md`.

Known gaps on all of them: mirrors show sky and ground, not what is behind you; bars, racks, lifts and other parts
change how it drives but not yet how it looks; a bigger tyre scales the whole wheel, rim and all.
