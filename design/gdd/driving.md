# Vehicles, driving and traffic

Status: the simulation, the modification rules, driving in the browser and traffic work and are tested. Finished
vehicle models are the open part: see [What each vehicle looks like today](#what-each-vehicle-looks-like-today).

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

All seventeen can be driven. **None has a finished body yet.** Each is drawn as a test chassis: an open frame at its true
size with its real wheels, suspension, seats, right-hand wheel, dash, mirrors and working lamps. It is for the test
ground only and must not ship. Bodies are built in Blender one at a time and go through `design/art/approval.md`.
