// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-14
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html); the tweak panel, an add-on, writes them back here.
// All mechanical numbers are SIMULATED / GAME-SCALED, not factory specifications.
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  volume: { value: 0.5, min: 0, max: 1, step: 0.05 },

  // ---- Time and the day -------------------------------------------------------------------
  timeScale: { value: 40, min: 1, max: 240, step: 1 },        // in-game seconds per real second
  dayStartHour: { value: 7, min: 5, max: 10, step: 0.25 },     // hour the day (and each lost day) starts
  // The real sun (sun.js) for this place and date sets sunrise, sunset, dusk, dawn and the sky: Exmouth,
  // North West Cape, on Western Australian time. The trip starts on dayOfYear and each day moves the date on.
  siteLat: { value: -21.93, min: -44, max: -10, step: 0.01 },      // degrees, south negative
  siteLon: { value: 114.13, min: 112, max: 154, step: 0.01 },      // degrees east
  utcOffset: { value: 8, min: 8, max: 11, step: 0.5 },             // hours ahead of UTC (AWST 8, ACST 9.5, AEST 10)
  dayOfYear: { value: 349, min: 1, max: 365, step: 1 },            // the trip's first day: 349 = 15 December
  darkSunDeg: { value: -12, min: -18, max: -6, step: 0.5 },        // sun this far below the horizon = full dark (stars out, night sounds)
  tiredHour: { value: 22, min: 19, max: 27, step: 0.25 },      // the driver is tired: one warning to make camp
  sleepHour: { value: 24.5, min: 20, max: 28, step: 0.25 },    // past this the driver pulls over and sleeps in the cab
  lateWakeHour: { value: 9.5, min: 6, max: 12, step: 0.25 },   // waking stiff in the cab, this late the next morning
  campFromHour: { value: 15, min: 0, max: 22, step: 0.5 },     // camp anywhere: the earliest you can set up
  campMaxSlope: { value: 0.16, min: 0.02, max: 0.6, step: 0.01 }, // steepest ground a swag goes down on (rise over run)
  campRoadGap: { value: 6, min: 0, max: 60, step: 1 },         // m off a road or track's edge to camp
  campTownGap: { value: 90, min: 0, max: 400, step: 10 },            // m from a town street before you can camp
  campLapseSec: { value: 7, min: 2, max: 20, step: 0.5 },      // real s the night at camp takes to pass
  campWakeHour: { value: 6.5, min: 5, max: 9, step: 0.25 },    // up with the sun after a night in the swag
  nightHorizon: { value: 1.5, min: 1, max: 3, step: 0.1 },         // night sky at the horizon over the haze colour: the ranges' silhouettes
  twilightHaze: { value: 0.25, min: 0.1, max: 1, step: 0.05 },    // horizon haze brightness with the sun on the horizon (1 = as by day); eases out by 7:00
  starlight: { value: 0.5, min: 0, max: 2, step: 0.05 },        // sky fill on a moonless night: how much of the country you can make out
  campCarGap: { value: 5, min: 3, max: 10, step: 0.5 },           // m: the fire this far from the wagon at least, so the kit clears it
  campPackMin: { value: 12, min: 0, max: 60, step: 1 },        // min to roll the swag and pack the kit away
  hazeCap: { value: 0.72, min: 0.3, max: 1, step: 0.02 },      // distant ground: how washed out it is where the fog would hide it
  hazeFar: { value: 9000, min: 2000, max: 20000, step: 500 },   // metres: the haze over the far ranges thickens out to here
  skyTurbidity: { value: 2.6, min: 1, max: 10, step: 0.1 },   // lower = deeper blue sky, higher = hazier
  skyRayleigh: { value: 1.5, min: 0.3, max: 4, step: 0.1 },
  // weather (weather.js): game hours between turns, how fast the sky moves to the new kind, the ground
  weatherHours: { value: 3, min: 0.5, max: 12, step: 0.5 },        // game h between rolls of the weather
  weatherBlendHours: { value: 0.6, min: 0.05, max: 3, step: 0.05 }, // game h for the sky to settle on a new kind
  wetHours: { value: 1.2, min: 0.1, max: 6, step: 0.1 },           // game h of full rain to soak the ground
  dryHours: { value: 3.5, min: 0.5, max: 24, step: 0.5 },          // game h of sun to dry it
  wetGrip: { value: 1, min: 0, max: 2, step: 0.05 },               // scale on each surface's wet grip loss
  rainDrops: { value: 2400, min: 0, max: 6000, step: 100 },        // streaks around the camera in heavy rain (LOW draws a third)
  dustMotes: { value: 1400, min: 0, max: 5000, step: 100 },        // drifting dust in a dusty wind (LOW draws a third)
  lightningPerHour: { value: 18, min: 0, max: 120, step: 1 },      // strikes a game hour at full storm
  rainFog: { value: 0.45, min: 0.1, max: 1, step: 0.05 },          // the view in heavy rain, as a share of the clear view
  dustFog: { value: 0.35, min: 0.1, max: 1, step: 0.05 },          // the view in a full dust wind
  bwWetWarn: { value: 0.4, min: 0, max: 1, step: 0.05 },          // ground this wet: the Breakaway trailhead warns it is greasy
  titleHour: { value: 17.6, min: 6, max: 19, step: 0.1 },      // the light on the title screen (golden hour: the real sun 18 degrees up)
  // ---- Interface ---------------------------------------------------------------------------
  keysHintSec: { value: 75, min: 0, max: 600, step: 5 },       // seconds the key strip shows after a trip starts
  trayOpenSec: { value: 5, min: 2, max: 20, step: 1 },         // a phone's More buttons stay up this long after the last tap (s)
  maxMsgs: { value: 2, min: 1, max: 5, step: 1 },              // road messages on screen at once

  // ---- Money (AUD, game values) -------------------------------------------------------------
  startCash: { value: 4200, min: 500, max: 20000, step: 50 },  // $ at the start of a run
  startFuel: { value: 18, min: 2, max: 90, step: 1 },          // litres in the tank at the start
  tankSize: { value: 90, min: 40, max: 180, step: 5 },         // litres
  fuelPrice: { value: 2.1, min: 0.5, max: 5, step: 0.05 },     // $ per litre at the roadhouse
  fuelScale: { value: 15, min: 1, max: 40, step: 0.5 },        // game-scaled burn: one short trip stands in for a long touring day
  towBase: { value: 400, min: 0, max: 3000, step: 25 },        // $ call-out fee
  towPerKm: { value: 250, min: 0, max: 2000, step: 25 },       // $ per km from the roadhouse
  towFarPerKm: { value: 5, min: 0, max: 50, step: 0.5 },       // $ per road km for a tow out on the continent, to the nearest town (simulated)
  repairCooked: { value: 700, min: 0, max: 5000, step: 25 },   // $ head gasket and cooling repair after a cooked engine
  repairFlooded: { value: 600, min: 0, max: 5000, step: 25 },  // $ drain cylinders, oil change after a flooded engine
  repairGearbox: { value: 1100, min: 0, max: 5000, step: 25 }, // $ secondhand gearbox after a failure
  repairRolled: { value: 500, min: 0, max: 5000, step: 25 },   // $ panel and roof rack after a rollover
  repairTyre: { value: 180, min: 0, max: 1000, step: 10 },     // $ replace a destroyed tyre at the roadhouse

  // ---- Workshop prices (AUD) ----------------------------------------------------------------
  price_tyres33: { value: 1250, min: 0, max: 5000, step: 10 },
  price_lift: { value: 950, min: 0, max: 5000, step: 10 },
  price_snorkel: { value: 450, min: 0, max: 3000, step: 10 },
  price_compressor: { value: 320, min: 0, max: 2000, step: 10 },
  price_radiatorHD: { value: 420, min: 0, max: 3000, step: 10 },
  price_engineIronbark: { value: 1800, min: 0, max: 10000, step: 25 },
  price_sellOldEngine: { value: 300, min: 0, max: 3000, step: 25 },
  price_adapter: { value: 380, min: 0, max: 3000, step: 10 },
  price_mountSteel: { value: 60, min: 0, max: 500, step: 5 },
  price_fuelSystem: { value: 220, min: 0, max: 2000, step: 10 },
  price_wiring: { value: 70, min: 0, max: 1000, step: 5 },
  price_intake: { value: 90, min: 0, max: 1000, step: 5 },
  price_exhaust: { value: 260, min: 0, max: 2000, step: 10 },
  // ---- car yards and property (iteration 23, garage.js). Every figure is simulated, not a quote or a real price ----
  price_v_brumby: { value: 11500, min: 1000, max: 120000, step: 250 },   // $ a typical example (typical km, 90% condition)
  price_v_banjo: { value: 6900, min: 1000, max: 120000, step: 250 },
  price_v_troopy: { value: 32000, min: 1000, max: 120000, step: 250 },
  price_v_kestrel: { value: 41000, min: 1000, max: 120000, step: 250 },
  price_v_monarch: { value: 58000, min: 1000, max: 120000, step: 250 },
  gameYear: { value: 2026, min: 2000, max: 2040, step: 1 },              // the year on the calendar, for a vehicle's age
  yardKmPerYear: { value: 12500, min: 5000, max: 30000, step: 500 },     // km a typical vehicle does a year
  yardKmLoss: { value: 0.12, min: 0, max: 0.5, step: 0.01 },             // share of its value lost per 100,000 km over typical
  modResale: { value: 0.5, min: 0, max: 1, step: 0.05 },                 // share of the upgrades' cost a buyer pays for
  yardTradeIn: { value: 0.78, min: 0.4, max: 1, step: 0.01 },            // share of market value a yard gives you
  yardMargin: { value: 0.12, min: 0, max: 0.5, step: 0.01 },             // the yard's mark-up on market value
  yardStock: { value: 5, min: 2, max: 8, step: 1 },                      // vehicles on a yard's lot each week
  financeDeposit: { value: 0.15, min: 0, max: 1, step: 0.05 },           // yard finance: share down
  financeRate: { value: 0.08, min: 0, max: 0.5, step: 0.01 },            // flat charge on what is borrowed
  financeDays: { value: 60, min: 7, max: 365, step: 1 },                 // repaid each morning over this many days
  house_locality: { value: 62000, min: 10000, max: 2000000, step: 1000 },// $ a typical house, by the size of the town
  house_town: { value: 165000, min: 10000, max: 2000000, step: 1000 },
  house_city: { value: 420000, min: 10000, max: 3000000, step: 1000 },
  house_capital: { value: 640000, min: 10000, max: 3000000, step: 1000 },
  rent_locality: { value: 34, min: 5, max: 500, step: 1 },               // $ a day to rent a typical house
  rent_town: { value: 52, min: 5, max: 500, step: 1 },
  rent_city: { value: 74, min: 5, max: 500, step: 1 },
  rent_capital: { value: 96, min: 5, max: 500, step: 1 },
  rentBondDays: { value: 28, min: 0, max: 60, step: 1 },                 // the bond: this many days' rent, back at the end
  homeDeposit: { value: 0.1, min: 0, max: 1, step: 0.05 },               // home loan: share down
  stampDuty: { value: 0.035, min: 0, max: 0.1, step: 0.005 },            // transfer duty on a purchase (flat, simulated)
  homeRate: { value: 0.06, min: 0, max: 0.5, step: 0.01 },               // flat charge on what is borrowed
  homeDays: { value: 365, min: 30, max: 3650, step: 5 },                 // repaid each morning over this many days
  homeSell: { value: 0.94, min: 0.5, max: 1.2, step: 0.01 },             // share of the price a sale brings back
  lateFee: { value: 25, min: 0, max: 500, step: 5 },                     // $ added each morning bills are overdue
  houseSaleShare: { value: 0.04, min: 0, max: 0.3, step: 0.01 },         // share of suburban houses with a For Sale board
  yardDrawM: { value: 360, min: 100, max: 1500, step: 10 },              // m: a yard's cars are drawn within this
  saleDrawM: { value: 220, min: 50, max: 800, step: 10 },                // m: For Sale boards are drawn within this
  yardFuel: { value: 0.35, min: 0.05, max: 1, step: 0.05 },              // share of a tank a yard leaves in what it sells
  dealHours: { value: 0.5, min: 0, max: 6, step: 0.25 },                 // hours the paperwork takes
  weldMissHours: { value: 0.25, min: 0, max: 2, step: 0.05 },  // in-game hours a missed weld costs
  weldZone: { value: 0.16, min: 0.04, max: 0.5, step: 0.01 },  // width of the good-weld zone (0-1 of the bar)
  weldSpeed: { value: 0.9, min: 0.2, max: 3, step: 0.05 },     // sweeps per second of the weld marker

  // ---- Vehicle physics ----------------------------------------------------------------------
  substeps: { value: 4, min: 1, max: 12, step: 1 },            // physics substeps per 1/60 s
  joltPhysics: { value: 1, min: 0, max: 1, step: 1 },          // 1: Jolt owns the body (rocks, trees, body contact); 0: the classic sim
  joltPatchSamples: { value: 96, min: 32, max: 160, step: 8 },  // ground heightfield samples per side under the wagon
  joltPatchSpacing: { value: 1, min: 0.5, max: 2, step: 0.25 }, // m between ground samples
  joltPatchRowsPerFrame: { value: 8, min: 1, max: 96, step: 1 },// ground rows built per frame ahead of the wagon
  joltEdgeMinCos: { value: 0.35, min: 0.1, max: 1, step: 0.05 },// steepest rock edge a tyre pushes against (cos of the angle)
  impactMsgSpeed: { value: 3, min: 0.5, max: 15, step: 0.5 },   // m/s into a solid that rattles you
  impactDamageSpeed: { value: 8, min: 2, max: 30, step: 0.5 },  // m/s into a solid that bends something
  impactWear: { value: 0.012, min: 0, max: 0.2, step: 0.002 },  // engine wear per m/s over that (radiator, mounts)
  // damage (damage.js): what a hit bends, cracks or holes, and what Kev charges. Game values, not crash-test figures.
  dmgMinSpeed: { value: 2.5, min: 0.5, max: 10, step: 0.25 },      // m/s into a surface before anything bends
  dmgScale: { value: 9, min: 2, max: 30, step: 0.5 },              // m/s over that which wrecks the part that took it
  dmgBodyShare: { value: 0.35, min: 0, max: 1, step: 0.05 },       // how much of a hit the panels take (the roof twice)
  dentDepthPerMs: { value: 0.026, min: 0, max: 0.1, step: 0.002 }, // m of dent per m/s over the threshold
  dentMax: { value: 0.3, min: 0.02, max: 0.5, step: 0.01 },        // m: deepest one dent goes
  dentRadius: { value: 0.3, min: 0.05, max: 1, step: 0.05 },       // m: a light dent's width (radius)
  dentRadiusPerMs: { value: 0.035, min: 0, max: 0.2, step: 0.005 },// m wider per m/s over
  dentKeep: { value: 60, min: 5, max: 200, step: 5 },              // dents the body remembers (the oldest go first)
  dmgRadiatorLoss: { value: 0.8, min: 0, max: 1, step: 0.05 },     // share of cooling a wrecked radiator loses
  dmgSteerPull: { value: 0.05, min: 0, max: 0.2, step: 0.005 },    // rad the wheels hold off-centre at worst
  dmgShockMin: { value: 2.2, min: 0.5, max: 8, step: 0.1 },        // m/s into the bump stop before a shock bends
  dmgShockScale: { value: 4, min: 0.5, max: 20, step: 0.5 },       // m/s over that which blows it
  dmgShockDamp: { value: 0.7, min: 0, max: 1, step: 0.05 },        // share of damping a blown shock loses
  dmgShockSag: { value: 0.045, min: 0, max: 0.15, step: 0.005 },   // m a blown corner sits lower
  dmgRimMin: { value: 3, min: 0.5, max: 12, step: 0.25 },          // m/s a tyre hits a rock face before the rim bends
  dmgRimScale: { value: 6, min: 1, max: 30, step: 0.5 },           // m/s over that which wrecks the rim
  dmgRimWobble: { value: 0.035, min: 0, max: 0.15, step: 0.005 },  // rad of wobble a wrecked rim puts in the wheel
  dmgPunctureChance: { value: 0.22, min: 0, max: 1, step: 0.02 },  // chance of a torn sidewall per m/s over (max 0.9)
  dmgSumpLeak: { value: 0.0025, min: 0, max: 0.02, step: 0.0005 }, // share of the oil a split sump loses a second (all of it: seized)
  dmgPanelCost: { value: 2400, min: 0, max: 10000, step: 50 },     // $ panel beating a wrecked body
  dmgRadiatorCost: { value: 460, min: 0, max: 3000, step: 10 },    // $ new radiator (soldering: under half)
  dmgAlignCost: { value: 150, min: 0, max: 2000, step: 10 },       // $ tie rod and alignment (to double)
  dmgShockCost: { value: 220, min: 0, max: 2000, step: 10 },       // $ a shock fitted
  dmgRimCost: { value: 190, min: 0, max: 2000, step: 10 },         // $ a steel rim fitted
  dmgLightCost: { value: 95, min: 0, max: 1000, step: 5 },         // $ a headlight
  dmgScreenCost: { value: 420, min: 0, max: 3000, step: 10 },      // $ a windscreen
  dmgSumpCost: { value: 280, min: 0, max: 3000, step: 10 },        // $ weld the sump, new oil
  springScale: { value: 1, min: 0.4, max: 2, step: 0.05 },
  damperScale: { value: 1, min: 0.3, max: 2.5, step: 0.05 },
  gripScale: { value: 1, min: 0.4, max: 1.6, step: 0.02 },
  lateralGrip: { value: 0.55, min: 0.1, max: 1, step: 0.01 },  // fraction of side slip cancelled per substep
  slideFactor: { value: 0.82, min: 0.4, max: 1, step: 0.01 },  // sliding friction vs peak
  steerMaxDeg: { value: 34, min: 15, max: 45, step: 1 },
  steerRate: { value: 2.4, min: 0.5, max: 8, step: 0.1 },      // rad/s the wheel turns under key steering
  steerSpeedReduce: { value: 0.55, min: 0, max: 0.9, step: 0.05 }, // steering lock removed at 100 km/h (assist)
  aeroCdA: { value: 1.7, min: 0.5, max: 3, step: 0.05 },       // m^2, a boxy wagon with a roof rack
  hillHold: { value: 1, min: 0, max: 1, step: 1 },             // 1: brakes hold when stopped with no input (assist)
  autoShift: { value: 1, min: 0, max: 1, step: 1 },            // 1: automatic shifting until Q/E is pressed
  autoHoldAcc: { value: 0.3, min: -2, max: 2, step: 0.1 },      // the automatic holds its gear flat out unless gaining this much speed (m/s/s)
  autoHoldSec: { value: 5, min: 0, max: 20, step: 0.5 },       // s the automatic keeps the lower gear after changing down flat out, so it does not hunt on a climb
  autoKickFrac: { value: 0.45, min: 0, max: 1, step: 0.05 },   // flat out on a climb the automatic kicks down below this far from shiftDown to shiftUp

  // ---- Tyres and sand -----------------------------------------------------------------------
  roadPsi: { value: 36, min: 20, max: 45, step: 1 },           // highway pressure (start)
  sandRR36: { value: 0.27, min: 0.05, max: 0.6, step: 0.01 },  // soft-sand rolling resistance at 36 psi
  sandRR18: { value: 0.085, min: 0.02, max: 0.4, step: 0.005 },// soft-sand rolling resistance at 18 psi
  sandGripLowPsi: { value: 0.35, min: 0, max: 1, step: 0.05 }, // extra sand grip at the lowest pressure
  chopGrip: { value: 0.05, min: 0, max: 0.8, step: 0.01 },     // churned sand (Beer Hill's face): grip lost where it is fully churned
  chopRR: { value: 1.5, min: 0, max: 4, step: 0.1 },           // churned sand: extra rolling resistance (x the sand's own); saps a run's momentum
  sinkRate: { value: 0.11, min: 0, max: 1, step: 0.01 },       // m of sinkage per second of wheelspin (per m/s slip)
  sinkRecover: { value: 0.05, min: 0, max: 1, step: 0.01 },    // m per second recovered while rolling
  sinkMax: { value: 0.24, min: 0.05, max: 0.5, step: 0.01 },   // m
  airDownMinPerPsi: { value: 0.5, min: 0, max: 5, step: 0.1 }, // in-game minutes per psi let out (all four)
  airUpMinPerPsi: { value: 2.5, min: 0, max: 10, step: 0.1 },  // in-game minutes per psi with a compressor
  tyreHeatRate: { value: 0.0016, min: 0, max: 0.02, step: 0.0001 }, // low pressure at speed on hard ground
  spareChangeMin: { value: 25, min: 0, max: 120, step: 1 },    // in-game minutes to fit the spare

  // ---- Engine heat and failure --------------------------------------------------------------
  radiatorStock: { value: 1.55, min: 0.3, max: 5, step: 0.05 },// kW per degree C of cooling at full airflow
  radiatorHD: { value: 2.65, min: 0.3, max: 6, step: 0.05 },
  thermalMass: { value: 40, min: 5, max: 200, step: 1 },       // kJ per degree C
  warnTemp: { value: 105, min: 90, max: 130, step: 1 },
  damageTemp: { value: 112, min: 95, max: 140, step: 1 },
  seizeTemp: { value: 124, min: 100, max: 160, step: 1 },
  gearboxStress: { value: 0.018, min: 0, max: 0.2, step: 0.001 }, // damage per second per 100% over the torque rating
  clutchHeatCap: { value: 600, min: 100, max: 3000, step: 50 },    // kJ of slip the clutch soaks up before it smokes and fades
  clutchCoolSec: { value: 60, min: 10, max: 300, step: 5 },        // s for a hot clutch to shed most of its heat

  // ---- Water --------------------------------------------------------------------------------
  intakeStock: { value: 0.74, min: 0.3, max: 1.5, step: 0.01 },// m above ground at stock height
  intakeSnorkel: { value: 1.95, min: 1, max: 2.6, step: 0.01 },
  splashSpeed: { value: 3.2, min: 0.5, max: 10, step: 0.1 },   // m/s in water before the bow splash rises
  splashRise: { value: 0.32, min: 0, max: 1, step: 0.01 },     // m the splash adds at the intake
  waterDrag: { value: 900, min: 0, max: 5000, step: 50 },      // N per m/s per m of depth

  // ---- Winch --------------------------------------------------------------------------------
  winchForce: { value: 32000, min: 5000, max: 80000, step: 500 }, // N, single line pull
  winchSpeed: { value: 0.35, min: 0.05, max: 2, step: 0.05 },  // m/s line speed
  winchRange: { value: 36, min: 10, max: 80, step: 1 },        // m of cable

  // ---- Camera and feel ----------------------------------------------------------------------
  camDist: { value: 7.4, min: 3, max: 20, step: 0.1 },
  towCamUp: { value: 1.7, min: 0, max: 6, step: 0.1 },             // m higher the chase camera stands behind a 6 m boat on its trailer
  camHeight: { value: 2.5, min: 0.5, max: 10, step: 0.1 },
  camLag: { value: 5, min: 1, max: 20, step: 0.5 },            // follow stiffness
  dustRate: { value: 1, min: 0, max: 3, step: 0.05 },

  // ---- Bot convoy ---------------------------------------------------------------------------
  botLead: { value: 55, min: 15, max: 200, step: 5 },          // m the convoy bot drives ahead
  botMaxSpeed: { value: 11, min: 2, max: 30, step: 0.5 },      // m/s on the track
  // ---- First run: easy mode (the convoy to camp, until it is done once) ----------------------
  easyFirstRun: { value: 1, min: 0, max: 1, step: 1 },          // 1: the first convoy run is forgiving; 0: full sim from the start
  assistSand: { value: 0.7, min: 0, max: 1, step: 0.05 },       // share of the sand's drag and dig taken away, and grip added
  assistRescueSec: { value: 4, min: 1, max: 15, step: 0.5 },    // s bogged before Dazza snatches you out, free
  easyBotLead: { value: 26, min: 10, max: 80, step: 1 },        // m Dazza drives ahead on the easy run
  easyBotSpeed: { value: 7.5, min: 3, max: 15, step: 0.5 },     // m/s, his top speed on the easy run (27 km/h)
  assistDamage: { value: 0.5, min: 0, max: 1, step: 0.05 },     // share of a crash's speed ignored for damage (scaled by assistSand)
  guideArrows: { value: 14, min: 0, max: 40, step: 1 },         // glowing chevrons on the track ahead of you (0: none)
  guideGap: { value: 5, min: 2, max: 12, step: 0.5 },           // m between chevrons
  easyOffRoute: { value: 22, min: 8, max: 60, step: 1 },        // m off the track before Dazza radios the way back
  easyRooClear: { value: 250, min: 0, max: 1000, step: 10 },    // m either side of the convoy track with no roos about on the easy first run
  // ---- Precision (phys.js) ----
  physOriginRecentre: { value: 4000, min: 0, max: 20000, step: 250 }, // m from the physics origin before it moves to the wagon (0: never)
  // ---- Australia (aus.js): the real continent around the hand-built map ----
  ausOn: { value: 1, min: 0, max: 1, step: 1 },                    // 1: the continent's ground outside the 4 km map (0: the old far country)
  ausView: { value: 9000, min: 2000, max: 40000, step: 500 },     // m of continent terrain drawn around the player
  ausBudget: { value: 3, min: 0.5, max: 12, step: 0.5 },           // ms a frame for building continent tiles
  ausSplit: { value: 1.1, min: 0.8, max: 2, step: 0.05 },          // a tile splits when the player is nearer than this x its size (more: finer, more tiles)
  ausFogNear: { value: 1400, min: 200, max: 8000, step: 100 },     // m: out on the continent the air clears (the map keeps its own haze)
  ausFogFar: { value: 6500, min: 1000, max: 30000, step: 250 },
  ausHazeCap: { value: 0.5, min: 0, max: 1, step: 0.02 },          // how washed out the ground is at ausFogFar
  ausAirBand: { value: 1500, min: 100, max: 6000, step: 100 },     // m past the map's edge over which the air clears
  ausVegDist: { value: 420, min: 0, max: 1200, step: 20 },         // m of bush planted around the player out on the continent (0: none)
  ausVegDensity: { value: 1, min: 0, max: 3, step: 0.1 },          // tries a chunk, x 320 (then rainfall decides what grows)
  vegLod: { value: 1, min: 0, max: 1, step: 1 },                   // 1: plants far off are drawn as simpler stand-ins (lod.js); 0: the full model everywhere
  vegNearM: { value: 60, min: 10, max: 400, step: 5 },              // m within which a tree is its full model (and casts a shadow); small plants x0.5
  vegMidM: { value: 170, min: 20, max: 800, step: 10 },             // m within which it is the simplified model; beyond, a picture on crossed cards
  vegMidShare: { value: 0.18, min: 0.03, max: 0.6, step: 0.01 },    // share of the model's triangles the simplified one keeps
  vegMidShade: { value: 0.97, min: 0.6, max: 1, step: 0.01 },      // brightness of the simplified plants (their merged leaves catch a little more light)
  vegCardShade: { value: 0.97, min: 0.4, max: 1, step: 0.01 },      // brightness trim on the far plants' pictures (they miss the shadows a model's leaves cast on each other)
  vegLodStep: { value: 16, min: 4, max: 64, step: 4 },              // m you move before the plants are sorted into their distance bands again
  // ---- Places and driving between them (places.js): all trip figures are simulated ----
  travelRoadFactor: { value: 1.3, min: 1, max: 2, step: 0.05 },   // road km for each km as the crow flies (roads wander)
  travelKmh: { value: 78, min: 40, max: 110, step: 1 },           // average speed between places, stops included (km/h)
  travelDayHours: { value: 9, min: 4, max: 16, step: 0.5 },       // hours at the wheel a day; the rest of it is a night in the swag
  travelLper100: { value: 15, min: 6, max: 30, step: 0.5 },       // the wagon's fuel use on a long run (L/100 km)
  travelLandR: { value: 15000, min: 1000, max: 40000, step: 500 },// how far from a place's point to look for dry ground to stop on (m)
  travelPullUp: { value: 70, min: 0, max: 500, step: 5 },         // you pull up this far south of a place's point, facing it and its name board (m)
  placeNearKm: { value: 6, min: 1, max: 30, step: 1 },            // within this of a place the HUD names it; further out, km and a direction
  placeSignKm: { value: 3, min: 0, max: 10, step: 0.5 },          // a place's name board stands for you to see once you are this close (km)
  mapMaxZoom: { value: 40, min: 4, max: 120, step: 1 },           // the Australia map's closest zoom (1 shows the whole country)
  mapBuildMs: { value: 10, min: 1, max: 40, step: 1 },            // ms a frame spent drawing the Australia map's ground while it is open
  gpsFarKm: { value: 24, min: 6, max: 80, step: 2 },              // out on the continent the GPS shows this many km across
  gpsFarPx: { value: 144, min: 64, max: 256, step: 16 },          // and draws its ground this many pixels square, redrawn as you drive
  // ---- Dirt bikes (bikes.js, dirt.js)
  bikeSubsteps: { value: 4, min: 2, max: 12, step: 1 },             // physics substeps per 1/60 s for a bike's springs
  bikeAssist: { value: 1, min: 0, max: 1, step: 0.1 },              // help staying on: levels the bike in the air, stops a wheelie looping, forgives hard landings
  bikeAirHelp: { value: 13, min: 0, max: 60, step: 1 },             // how strongly that help turns the bike to meet the landing
  bikeLean: { value: 0.96, min: 0.4, max: 1.2, step: 0.02 },        // rad: the furthest a bike leans
  bikeShift: { value: 0.17, min: 0, max: 0.4, step: 0.01 },         // m the rider can move their weight forward or back
  bikeSlide: { value: 0.75, min: 0, max: 3, step: 0.05 },           // rad/s the back steps out when the throttle spins it in a corner
  bikeBrake: { value: 1, min: 0.3, max: 2, step: 0.05 },            // braking effort
  bikeFeet: { value: 170, min: 0, max: 500, step: 10 },             // N your boots push with to get a bike going in the soft
  bikeCrashV: { value: 9.4, min: 4, max: 20, step: 0.2 },           // m/s into the ground that throws you off (30% more with the help on)
  bikeDrown: { value: 0.62, min: 0.2, max: 1.5, step: 0.02 },       // m of water that drowns the engine
  bikeFuelScale: { value: 5, min: 1, max: 30, step: 0.5 },          // bikes burn this many times real fuel
  bikeWearK: { value: 0.85, min: 0, max: 5, step: 0.05 },           // points of condition a fall takes for every m/s past walking pace
  bikeRepairMin: { value: 30, min: 0, max: 500, step: 5 },          // $ the smallest repair costs
  bikeRepair: { value: 0.0024, min: 0, max: 0.02, step: 0.0002 },   // of its new price, for each point of condition put back
  bikeSell: { value: 0.72, min: 0.1, max: 1, step: 0.02 },          // of its new price a tidy bike brings second hand
  bikeKmLoss: { value: 0.0009, min: 0, max: 0.01, step: 0.0001 },   // of its value lost each kilometre ridden
  bikeReach: { value: 2.3, min: 1, max: 5, step: 0.1 },             // m from a bike you can get on it
  bikeHitV: { value: 5.2, min: 1, max: 20, step: 0.2 },             // m/s into a tree or a post that throws you off
  bikeBounce: { value: 0.25, min: 0, max: 0.8, step: 0.05 },        // how much of a bump comes back at you
  bikeThrow: { value: 0.88, min: 0, max: 1.2, step: 0.02 },         // share of the bike's speed a thrown rider keeps
  bikeSkid:  { value: 6, min: 2, max: 20, step: 0.5 },              // m/s2 the ground takes off a rider sliding on it
  bikeDownSec: { value: 2.6, min: 0.8, max: 8, step: 0.1 },         // s after a fall before you are back on
  bikeCamDist: { value: 4.0, min: 2, max: 12, step: 0.1 },          // m the chase camera sits behind the bike
  bikeCamHeight: { value: 1.75, min: 0.5, max: 6, step: 0.05 },     // m above it
  bikeCamLag: { value: 9, min: 1, max: 30, step: 0.5 },             // how tightly it follows
  bikeCamTilt: { value: 0.16, min: 0, max: 1, step: 0.02 },         // how much of the bike's lean the chase camera takes
  bikeViewM: { value: 260, min: 40, max: 800, step: 10 },           // m a parked bike is drawn from
  bikeDust: { value: 1, min: 0, max: 4, step: 0.1 },                // roost off the back wheel
  bikeLight: { value: 230, min: 0, max: 800, step: 10 },              // the headlight's strength after dark
  bikePaint: { value: 160, min: 0, max: 2000, step: 10 },           // $ for a new set of plastics
  bikeRackR: { value: 3.2, min: 1, max: 8, step: 0.1 },             // m from the back of the wagon a bike can be loaded
  bikeFetch: { value: 70, min: 0, max: 1000, step: 5 },             // $ for the park's ute to come and get a bike on the start map
  bikeFetchKm: { value: 1.6, min: 0, max: 20, step: 0.1 },          // and a kilometre beyond it
  bikeLoanM: { value: 320, min: 60, max: 2000, step: 10 },          // m from a loan bike left lying about before somebody brings it back
  parkViewM: { value: 850, min: 200, max: 2500, step: 50 },         // m the motocross park's buildings and pegs are drawn from
  mxCutM: { value: 45, min: 10, max: 200, step: 5 },                // m ahead of where you left the track that you may come back on
  mxEdge: { value: 2.6, min: 0, max: 10, step: 0.2 },               // m past the edge of the dirt that still counts as on the track
  mxGateSec: { value: 3.2, min: 0.5, max: 10, step: 0.1 },          // s under the gate before it can drop
  mxGateVar: { value: 1.6, min: 0, max: 6, step: 0.1 },             // and up to this much longer, so nobody can guess it
  mxMaxSec: { value: 480, min: 60, max: 1800, step: 10 },           // s before the club calls a race off
  mxLaps: { value: 3, min: 1, max: 10, step: 1 },                   // laps in an open race
  mxLapsJunior: { value: 2, min: 1, max: 10, step: 1 },             // laps in the Joey Cup
  mxPace: { value: 0.95, min: 0.5, max: 1.3, step: 0.01 },          // how hard the locals ride: 1 is their best lap
  mxPrize1: { value: 420, min: 0, max: 5000, step: 10 },            // $ for winning, once a day in each class
  mxPrize2: { value: 240, min: 0, max: 5000, step: 10 },
  mxPrize3: { value: 130, min: 0, max: 5000, step: 10 },
  mxPrizeJunior: { value: 0.5, min: 0, max: 2, step: 0.05 },        // of that for the Joey Cup
  mxPractice: { value: 2, min: 0, max: 3, step: 1 },                // locals out practising when you turn up (none on LOW)
  mxElbow: { value: 0.95, min: 0, max: 2, step: 0.05 },            // m of room the locals keep between each other side by side
  mxHearM: { value: 60, min: 0, max: 300, step: 5 },                // m you hear another bike from
  repMxWin: { value: 6, min: 0, max: 50, step: 1 },                 // reputation for a first win in a class
  // The sea (sea.js): simulated waves, sized by the wind; the seabed offshore
  seaSwell: { value: 0.34, min: 0, max: 2, step: 0.02 },            // m of swell always there (significant height)
  seaWindK: { value: 0.0055, min: 0, max: 0.02, step: 0.0005 },     // m of wind waves per (m/s of wind) squared
  seaWindMax: { value: 1.9, min: 0.2, max: 4, step: 0.1 },          // the most the wind waves build to
  seaBudget: { value: 1.2, min: 0.2, max: 8, step: 0.2 },           // ms a frame spent reading the seabed for the water's colour
  // ---- Boats (boats.js, marine.js)
  boatFuelScale: { value: 6, min: 1, max: 30, step: 0.5 },          // boats burn this many times real fuel: a trip out costs something in a short day
  boatGroundSand: { value: 0.8, min: 0, max: 10, step: 0.1 },       // hull damage from running onto sand
  boatGroundReef: { value: 5, min: 0, max: 30, step: 0.5 },         // and onto reef
  boatHitMin: { value: 2, min: 0.5, max: 8, step: 0.1 },            // m/s below which touching the bottom does nothing
  boatLearnK: { value: 0.2, min: 0, max: 1, step: 0.05 },           // share of any knock Trev's tinny takes on your first run (the Sea legs job)
  boatKnockK: { value: 0.7, min: 0, max: 5, step: 0.05 },           // hull damage for hitting a jetty or a boat, times speed over boatHitMin squared
  boatTouchDepth: { value: 1.15, min: 0.4, max: 2.5, step: 0.05 },  // m of water shallow enough to step out of a boat
  boatReach: { value: 5.5, min: 2, max: 15, step: 0.5 },            // m from the hull you can climb aboard
  boatDockR: { value: 13, min: 4, max: 40, step: 1 },               // m from a berth you can tie up
  boatDockKn: { value: 4, min: 1, max: 12, step: 0.5 },             // and the most speed
  boatFishKn: { value: 2.2, min: 0.5, max: 8, step: 0.1 },          // slow enough to fish from
  boatAnchorKn: { value: 3, min: 0.5, max: 10, step: 0.5 },         // slow enough to drop the anchor
  boatAnchorMax: { value: 55, min: 10, max: 200, step: 5 },         // m of water the anchor reaches the bottom in
  boatScope: { value: 1.9, min: 1.1, max: 6, step: 0.1 },           // rode let out, times the depth
  trollKn: { value: 6.5, min: 3, max: 12, step: 0.5 },              // knots the boat holds while it trolls
  trollRate: { value: 2.4, min: 0.2, max: 12, step: 0.1 },          // bites on a trolled lure, times a still one: it covers ground
  trollHook: { value: 0.55, min: 0, max: 1, step: 0.05 },           // chance a hit on a trolled lure hooks itself
  trollHolders: { value: 0.25, min: 0, max: 1, step: 0.05 },        // more of them with rod holders
  boatBite: { value: 1.5, min: 0.2, max: 8, step: 0.1 },            // bites over the side, times off the beach, before the fish under you count
  seaCurrent: { value: 0.18, min: 0, max: 1.5, step: 0.02 },        // m/s the tide runs along the coast at its strongest
  boatSpray: { value: 1, min: 0, max: 3, step: 0.1 },               // spray off the bow
  boatCamDist: { value: 6.4, min: 3, max: 16, step: 0.2 },          // m behind the stern the camera sits
  boatCamHeight: { value: 2.9, min: 1, max: 8, step: 0.1 },         // and above the deck
  seaGloom: { value: 1, min: 0, max: 4, step: 0.05 },              // and of a heavy grey sky by day
  seaNight: { value: 1, min: 0, max: 5, step: 0.05 },              // how much of the night sky the sea gives back
  boatShove: { value: 1.3, min: 0, max: 5, step: 0.1 },            // m/s a boat slides back off the sand while you hold astern
  boatDeckLight: { value: 14, min: 0, max: 100, step: 1 },         // the light over the deck after dark
  dashFootM: { value: 60, min: 5, max: 1000, step: 5 },            // on foot, the wagon's dials show within this many metres of it
  boatLight: { value: 90, min: 0, max: 400, step: 5 },              // how bright the light bar is
  boatViewM: { value: 900, min: 200, max: 3000, step: 50 },         // m at which a parked boat is drawn
  hireDay: { value: 60, min: 0, max: 1000, step: 5 },               // $ a day for Trev's tinny
  boatFuelPrice: { value: 2.35, min: 0.5, max: 8, step: 0.05 },     // $ a litre at the marina
  boatSell: { value: 0.78, min: 0.2, max: 1, step: 0.01 },          // share of the new price a sound used boat brings
  boatRepair: { value: 0.0022, min: 0, max: 0.02, step: 0.0001 },   // $ per point of hull damage, times the boat's price
  boatRepairMin: { value: 9, min: 0, max: 200, step: 1 },           // the least it costs a point
  boatPaint: { value: 650, min: 0, max: 5000, step: 10 },              // $ to respray a hull at Pindan Marine
  boatTruck: { value: 240, min: 0, max: 5000, step: 10 },           // $ for Trev to fetch your boat from somewhere on the start map
  boatTruckKm: { value: 2.2, min: 0, max: 20, step: 0.1 },          // and a kilometre beyond it
  rescueBase: { value: 180, min: 0, max: 3000, step: 10 },          // $ marine rescue costs
  rescueKm: { value: 45, min: 0, max: 500, step: 5 },               // and a kilometre of tow
  rescueHours: { value: 1.5, min: 0, max: 12, step: 0.25 },         // game hours it takes
  hitchR: { value: 13, min: 3, max: 30, step: 0.5 },                // m from a trailer's coupling you can hitch up
  launchDepth: { value: 0.22, min: 0.05, max: 1, step: 0.01 },      // m of water at the trailer's wheels to float a boat off
  loadR: { value: 26, min: 5, max: 80, step: 1 },                   // m a boat can be from the trailer to winch it on
  towDrag: { value: 0.022, min: 0, max: 0.2, step: 0.002 },         // a trailer's rolling resistance on hard ground, share of its weight
  towDragSoft: { value: 0.07, min: 0, max: 0.4, step: 0.005 },      // and in the soft
  towAccel: { value: 0.8, min: 0, max: 1.2, step: 0.05 },           // how much of the trailer's own weight the wagon feels speeding up and slowing
  backMaxKmh: { value: 9, min: 3, max: 40, step: 1 },              // km/h you back a trailer at with backHelp on
  backHelp: { value: 1, min: 0, max: 1, step: 1 },                  // 1: reversing, you steer the trailer and the wagon works out its own wheel
  // ---- Caravans and camper trailers (vans.js, touring.js): weights, prices and figures are simulated ----
  vanGearKg: { value: 250, min: 0, max: 800, step: 10 },            // kg of your gear in a van (x the van's own share)
  swayBase: { value: 45, min: 0, max: 120, step: 1 },               // km/h a van would start to wag at with nothing on the ball
  swayPerShare: { value: 800, min: 0, max: 2000, step: 10 },        // and km/h more for each whole share of its weight on the ball (0.1 is 80)
  swayCtlKmh: { value: 20, min: 0, max: 60, step: 1 },              // km/h that sway control adds
  swayDamp: { value: 0.24, min: 0.02, max: 0.6, step: 0.01 },       // how fast a wag dies away at a crawl
  swayGust: { value: 0.05, min: 0, max: 1, step: 0.01 },            // rad/s2 a gust gives it for each m/s of wind
  swayRoad: { value: 0.04, min: 0, max: 1, step: 0.01 },            // rad/s2 the road itself gives it
  swaySteer: { value: 0.5, min: 0, max: 3, step: 0.05 },            // and a yank on the wheel
  swayPull: { value: 0.3, min: 0, max: 1, step: 0.05 },             // how much of the wag the vehicle feels at the ball
  vanShake: { value: 0.035, min: 0, max: 1, step: 0.005 },          // % of condition a second, 10 km/h over what a van takes on that road
  vanSell: { value: 0.8, min: 0.2, max: 1, step: 0.05 },            // share of the price Jess gives for one
  vanRepair: { value: 0.0011, min: 0, max: 0.01, step: 0.0001 },    // share of the price for each % of condition put right
  vanRepairMin: { value: 9, min: 0, max: 200, step: 1 },            // $ a %, at least
  vanPaint: { value: 850, min: 0, max: 5000, step: 10 },            // $ to change the stripes
  vanFridgeA: { value: 2.1, min: 0, max: 10, step: 0.1 },           // Ah an hour the fridge draws
  vanLightA: { value: 1.6, min: 0, max: 10, step: 0.1 },            // and the lights, after dark
  vanCookL: { value: 6, min: 0, max: 50, step: 1 },                 // L of water to cook and wash up
  vanNightL: { value: 22, min: 0, max: 120, step: 1 },              // L a night: a shower, a cuppa, teeth
  vanRestBed: { value: 0.8, min: 0, max: 3, step: 0.1 },            // hours later you tire after a night in a proper bed
  vanRestMeal: { value: 0.7, min: 0, max: 3, step: 0.1 },           // and after a good dinner
  vanSetSec: { value: 4.5, min: 1, max: 15, step: 0.5 },            // real s setting up or packing up takes
  vanSetHelp: { value: 0.6, min: 0.2, max: 1, step: 0.05 },         // time it takes with company to help
  vanWindMax: { value: 11, min: 3, max: 40, step: 0.5 },            // m/s of wind an awning without walls stands
  vanUseR: { value: 4.2, min: 1, max: 12, step: 0.1 },              // m from a van's side you can use it from
  vanHitchR: { value: 9, min: 3, max: 20, step: 0.5 },              // m from a van's coupling you can hitch up
  vanFlat: { value: 0.11, min: 0.02, max: 0.5, step: 0.01 },        // rise over run you can level a van on
  vanLateFee: { value: 0.5, min: 0, max: 2, step: 0.05 },           // x a day's hire on top for each day it is late
  vanFetch: { value: 180, min: 0, max: 2000, step: 10 },            // $ to have a van trucked back to the park
  vanFetchKm: { value: 1.1, min: 0, max: 10, step: 0.1 },           // and $ a km past the first few
  vanNightKeep: { value: 2, min: 0, max: 10, step: 0.5 },           // days longer fish keep in a cold van fridge
  campApart: { value: 400, min: 50, max: 5000, step: 50 },          // m between two camps for the log to call them different
  siteFee: { value: 38, min: 0, max: 300, step: 1 },                // $ a night on a powered site
  siteSide: { value: 1.4, min: 0.3, max: 4, step: 0.05 },          // m a van can be off the middle of a site, across
  siteAlong: { value: 2.6, min: 0.5, max: 8, step: 0.1 },           // and along
  siteTurn: { value: 0.28, min: 0.05, max: 0.8, step: 0.01 },        // rad off square
  loanJerry: { value: 20, min: 0, max: 60, step: 5 },                // litres Jess tips in when the tank is under half and she lends you the camper
  siteHelpSec: { value: 20, min: 0, max: 120, step: 5 },              // seconds of trying before somebody offers to back Col's van in for you
  siteHelp: { value: 15, min: 0, max: 200, step: 5 },               // $ for Jess's offsider to back it in for you
  vanViewM: { value: 420, min: 60, max: 2000, step: 20 },           // m vans are drawn from
  vanCamUp: { value: 1.5, min: 0, max: 6, step: 0.1 },              // m higher the chase camera stands to see over a van
  vanAtOnce: { value: 3, min: 1, max: 6, step: 1 },                 // vans you can own
  reward_firstTow: { value: 280, min: 0, max: 3000, step: 10 },
  reward_greyNomads: { value: 220, min: 0, max: 3000, step: 10 },
  reward_threeCamps: { value: 500, min: 0, max: 5000, step: 10 },
  reward_sealegs: { value: 150, min: 0, max: 3000, step: 10 },
  reward_cay: { value: 260, min: 0, max: 3000, step: 10 },
  reward_fad: { value: 340, min: 0, max: 3000, step: 10 },
  reward_firstRide: { value: 260, min: 0, max: 3000, step: 10 },
  reward_spinifex: { value: 280, min: 0, max: 3000, step: 10 },
  reward_mxRace: { value: 300, min: 0, max: 3000, step: 10 },
  reward_bikeHill: { value: 350, min: 0, max: 3000, step: 10 },
  reward_mxLap: { value: 150, min: 0, max: 3000, step: 10 },            // the club's tin, for a first lap on the board
  ausSeaKm: { value: 40, min: 5, max: 200, step: 5 },              // the sea plane shows within this many km of the coast
  // ---- Roads and roadhouses across the continent (roads.js): prices are simulated ----
  roadDrawM: { value: 1600, min: 200, max: 6000, step: 100 },      // m of highway, gravel road and track drawn around the player
  roadStep: { value: 6, min: 2, max: 20, step: 1 },                // m between the road ribbon's cross-sections (less: smoother corners)
  roadBudget: { value: 1.5, min: 0.2, max: 8, step: 0.1 },         // ms a frame for building road pieces
  stopKm: { value: 4, min: 0, max: 12, step: 0.5 },                // a town's roadhouse is built once you are this close (km; 0: none)
  stopRoadM: { value: 1500, min: 100, max: 1500, step: 50 },       // look this far from a town's point for its road (m)
  stopBack: { value: 30, min: 16, max: 80, step: 1 },              // the roadhouse stands this far off the road's centre line (m)
  stopMarkCity: { value: 1, min: 0.8, max: 2, step: 0.01 },        // fuel and repairs in a capital or city cost this x the base price
  stopMarkTown: { value: 1.08, min: 0.8, max: 2, step: 0.01 },     // in a town
  stopMarkRemote: { value: 1.25, min: 0.8, max: 2.5, step: 0.01 }, // at a locality or a remote community
  stopFuelHintL: { value: 25, min: 0, max: 80, step: 1 },          // out on the continent, below this many litres the goal line points to the nearest roadhouse
  stopGarageHourMin: { value: 30, min: 0, max: 120, step: 5 },     // the garage's least time on a job (min)
  startAnywhereCash: { value: 1500, min: 0, max: 20000, step: 100 },// a trip started at a town of your choosing begins with this much cash
  // ---- Towns and cities (towns.js): generated street grids, not traced from maps ----
  townOn: { value: 1, min: 0, max: 1, step: 1 },                    // lay out the towns and cities near you (0: open country only)
  townKm: { value: 5, min: 1, max: 20, step: 0.5 },                 // a town is laid out once you are this far beyond its edge (km; tall skylines sooner)
  townCapitalR: { value: 3600, min: 1500, max: 6000, step: 100 },   // radius of a capital's street grid (m)
  townCityR: { value: 1900, min: 800, max: 4000, step: 100 },       // radius of a city's (m)
  townTownR: { value: 800, min: 300, max: 2000, step: 50 },         // radius of a town's (m)
  townLocalityR: { value: 300, min: 120, max: 800, step: 20 },      // radius of a locality's gravel lanes (m)
  townBlockScale: { value: 1, min: 0.7, max: 1.5, step: 0.05 },     // block size, street to street (1: 140 m capitals to 100 m localities)
  townSkyScale: { value: 1, min: 0, max: 1.5, step: 0.05 },         // tower heights, times each city's approximate skyline
  townParkShare: { value: 0.07, min: 0, max: 0.3, step: 0.01 },     // share of suburban blocks left as parks
  townDrawM: { value: 900, min: 200, max: 2500, step: 50 },         // houses and shops are drawn this far (m); towers always while laid out
  townDetailM: { value: 300, min: 0, max: 1200, step: 20 },         // fences, windows, carports and driveways this far (m)
  townNearM: { value: 140, min: 0, max: 400, step: 10 },            // letterboxes, bins, garden beds and side windows this far (m; 0: none)
  townTexPx: { value: 512, min: 128, max: 1024, step: 128 },        // pixels a side of each painted wall and roof (halved on phones and LOW)
  townStreetDrawM: { value: 1000, min: 200, max: 3000, step: 50 },  // streets drawn this far (m)
  townBudget: { value: 3, min: 0.5, max: 12, step: 0.5 },           // ms a frame for laying out towns and building their meshes
  // street lights (lamps.js; where they stand: towns.js LAMPS)
  lampOn: { value: 1, min: 0, max: 1, step: 1 },                    // the towns' street lights and the roadhouse canopy lights (0: none, the poles gone too)
  lampPoleM: { value: 350, min: 60, max: 1200, step: 10 },          // poles drawn this far (m)
  lampPoolM: { value: 260, min: 0, max: 1000, step: 10 },           // pools of light on the road this far (m)
  lampGlowM: { value: 3000, min: 0, max: 6000, step: 100 },         // the lamps' glow seen this far at night (m): a town as a grid of lights
  lampStep: { value: 24, min: 4, max: 120, step: 2 },               // how far you move before the lamps near you are gathered again (m)
  lampPool: { value: 0.5, min: 0, max: 2, step: 0.02 },             // brightness of a pool of light on the road
  lampGlow: { value: 1, min: 0, max: 3, step: 0.05 },               // brightness of a lamp's glow
  lampLight: { value: 30, min: 0, max: 200, step: 1 },              // strength of a real lamp light on the wagon (candela, at a 7.5 m pole)
  lampLights: { value: 2, min: 0, max: 4, step: 1 },                // real lights following you from lamp to lamp (none on LOW)
  lampSwap: { value: 12, min: 1, max: 40, step: 1 },                // how far (m) a real light fades over as it is handed to the next lamp
  lampComp: { value: 0.8, min: 0, max: 1, step: 0.05 },             // how much of a lamp's pool its real light takes over (so it is no brighter)
  lampMinPx: { value: 2.2, min: 0.5, max: 6, step: 0.1 },           // a far lamp's glow is kept this many pixels wide
  lampGlowSize: { value: 3, min: 0.5, max: 10, step: 0.1 },         // a near lamp's glow, metres across
  lampHeightMs: { value: 0.6, min: 0.1, max: 5, step: 0.1 },        // ms a frame for finding the ground under far lamps (their glows wait for it)
  lampDusk0: { value: 0.06, min: 0, max: 1, step: 0.01 },           // the street lights start coming on at this nightness (0 day, 1 night)
  lampDusk1: { value: 0.3, min: 0, max: 1, step: 0.01 },            // and are fully on by this
  // ---- Chassis extras (vehicle.js) ----
  antiRollFront: { value: 26000, min: 0, max: 80000, step: 1000 },   // N/m between left and right compression
  antiRollRear: { value: 14000, min: 0, max: 80000, step: 1000 },
  tyreForceLift: { value: 0.35, min: 0, max: 1, step: 0.05 },        // tyre forces act this far up toward the CG (roll feel)
  bumpStopK: { value: 260000, min: 50000, max: 800000, step: 10000 },
  bodyContactK: { value: 160000, min: 20000, max: 600000, step: 10000 },
  diffCoupling: { value: 0.25, min: 0, max: 1, step: 0.05 },          // 0 open diffs, 1 locked
  shiftTime: { value: 0.35, min: 0.1, max: 1.5, step: 0.05 },         // s of no drive during a shift
  rolloverSec: { value: 2.5, min: 0.5, max: 8, step: 0.5 },           // s on its side before it counts as rolled
  fuelScrewDetune: { value: 0.75, min: 0.5, max: 1, step: 0.05 },     // boost torque kept with the fuel screw wound back
  dustCake: { value: 0.004, min: 0, max: 0.05, step: 0.001 },         // how fast red dust cakes the lower panels
  // ---- Jobs and reputation ------------------------------------------------------------------
  reward_convoy: { value: 300, min: 0, max: 3000, step: 10 },     // $ for finishing the convoy run
  reward_breakaway: { value: 400, min: 0, max: 3000, step: 10 },  // $ for climbing the Breakaway and signing the logbook
  reward_bogged: { value: 150, min: 0, max: 3000, step: 10 },     // $ from the backpackers
  reward_diesel: { value: 200, min: 0, max: 3000, step: 10 },     // $ from Kev for the diesel run-in
  reward_explorer: { value: 250, min: 0, max: 3000, step: 10 },   // $ from Shaz for the three places
  reward_recovery: { value: 220, min: 0, max: 3000, step: 10 },   // $ per recovery call-out
  repDiscountAt: { value: 45, min: 0, max: 200, step: 1 },        // reputation for the locals' parts discount
  repDiscount: { value: 0.1, min: 0, max: 0.5, step: 0.01 },      // fraction off workshop parts and labour
  stuckResist: { value: 4200, min: 1000, max: 40000, step: 500 },  // N of winch load before a bogged vehicle moves
  stuckFreeDist: { value: 4, min: 2, max: 40, step: 0.5 },       // m it must move to be free
  talkRange: { value: 8, min: 2, max: 20, step: 0.5 },            // m from the car to talk (on foot: a third of it)
  stepUp: { value: 0.6, min: 0.2, max: 2, step: 0.05 },            // m you can step up on foot (a kerb, not a jetty)
  walkSpeed: { value: 1.7, min: 0.8, max: 3, step: 0.1 },          // m/s on foot (the walk clip's stride is matched to it)
  runMul: { value: 1.8, min: 1, max: 3, step: 0.1 },               // holding Shift: walking speed times this (the run clip)
  peopleAnimRange: { value: 70, min: 10, max: 300, step: 5 },      // m: locals nearer than this breathe, shift and wave; further, the pose holds
  peopleLookRange: { value: 12, min: 0, max: 40, step: 1 },        // m: locals nearer than this turn their heads to you
  idleSway: { value: 0.35, min: 0, max: 1, step: 0.05 },           // how much of the idle clip's torso swing the locals keep (they face front on average)
  talkCamDist: { value: 2.2, min: 1.5, max: 6, step: 0.1 },        // m from the person you talk to, for the over-the-shoulder shot
  // ---- Fishing (fishing.js). Simulated, game-scaled ------------------------------------------------
  biteBase: { value: 0.025, min: 0.005, max: 0.5, step: 0.005 },      // bites per second per unit of species weight
  biteCap: { value: 2.5, min: 0.5, max: 8, step: 0.1 },              // the most the spot's weights add up to
  risingTideMul: { value: 1.35, min: 1, max: 3, step: 0.05 },         // bites on a rising tide
  tidePeriod: { value: 12.42, min: 6, max: 26, step: 0.01 },          // hours between high tides
  tidePhase: { value: 0.8, min: 0, max: 6.3, step: 0.1 },
  tideRange: { value: 2.2, min: 0, max: 8, step: 0.1 },               // m, low to high (shown, simulated)
  offRangeMul: { value: 0.3, min: 0, max: 1, step: 0.05 },            // a species outside its cast distance
  lureMoveMul: { value: 1.5, min: 0, max: 4, step: 0.1 },             // lure bites while you work it
  lureStillMul: { value: 0.15, min: 0, max: 1, step: 0.05 },          // lure bites while it sits
  sizeSkew: { value: 1.8, min: 0.5, max: 4, step: 0.1 },              // higher: more small fish, rarer big ones
  strikeWindow: { value: 0.9, min: 0.2, max: 3, step: 0.05 },         // s to strike once it takes
  hookChance: { value: 0.82, min: 0.2, max: 1, step: 0.01 },          // a strike in the window hooks up
  luckyRigBonus: { value: 0.08, min: 0, max: 0.3, step: 0.01 },       // Robbo's rig: better hook-ups
  castCycle: { value: 1.5, min: 0.5, max: 4, step: 0.1 },             // s for the cast meter to rise and fall
  castFlight: { value: 0.9, min: 0.2, max: 3, step: 0.1 },            // s the sinker is in the air
  reelSpeed: { value: 2.6, min: 0.5, max: 8, step: 0.1 },             // m/s of line wound in on a beaten fish
  retrieveSpeed: { value: 1.6, min: 0.3, max: 6, step: 0.1 },         // m/s winding in a bait or working a lure
  reelLoad: { value: 0.15, min: 0, max: 0.6, step: 0.01 },            // winding adds this much of the line's strength
  reelJolt: { value: 0.3, min: 0, max: 1, step: 0.01 },               // winding against a run or a jump: times the fish's pull
  runSpeed: { value: 4.2, min: 0.5, max: 12, step: 0.1 },             // m/s a fresh fish runs, before its dash
  runRate: { value: 0.6, min: 0, max: 3, step: 0.05 },                // runs per second, times the species' runs
  jumpRate: { value: 0.5, min: 0, max: 3, step: 0.05 },               // jumps per second of run, times the species' jumps
  staminaK: { value: 7, min: 1, max: 30, step: 0.5 },                 // higher: fish last longer
  staminaBack: { value: 0.03, min: 0, max: 0.3, step: 0.01 },         // stamina a fish gets back on a light line
  tiredAt: { value: 0.12, min: 0, max: 0.5, step: 0.01 },             // stamina below this and it's beaten
  shoreRunDist: { value: 10, min: 0, max: 40, step: 1 },              // m: one last run at the shore if it has the energy
  shoreRunAt: { value: 0.35, min: 0, max: 1, step: 0.05 },
  dragMin: { value: 0.25, min: 0.05, max: 0.6, step: 0.05 },          // drag 1 as a fraction of breaking strain
  dragMax: { value: 0.85, min: 0.5, max: 1.2, step: 0.05 },           // drag 5
  snapTime: { value: 0.25, min: 0.05, max: 2, step: 0.05 },           // s over breaking strain before the line goes
  slackTime: { value: 1.6, min: 0.3, max: 6, step: 0.1 },             // s of slack line before the hook falls out
  slackKg: { value: 0.25, min: 0, max: 2, step: 0.05 },               // kg: below this the line counts as slack
  tearFrom: { value: 0.6, min: 0.2, max: 1, step: 0.05 },            // tension (fraction of breaking strain) that starts tearing soft mouths
  tearChance: { value: 1.6, min: 0, max: 10, step: 0.1 },             // per s, times the species' softMouth and how far past tearFrom
  snagChance: { value: 0.12, min: 0, max: 1, step: 0.01 },            // per s on a run near structure, times the species' snag
  landDist: { value: 2, min: 0.5, max: 8, step: 0.5 },                // m: it's in the shallows, landed
  wadeDepth: { value: 0.3, min: 0, max: 1.2, step: 0.05 },            // m of water you can wade into on foot
  fishReach: { value: 18, min: 4, max: 40, step: 1 },                 // m from the water's edge you can fish from
  eskyKg: { value: 40, min: 5, max: 200, step: 5 },                   // kg the esky holds
  staleMul: { value: 0.6, min: 0, max: 1, step: 0.05 },               // counter price for a day-old fish
  spoilDays: { value: 2, min: 1, max: 7, step: 1 },                   // days until a kept fish is no good
  repRelease: { value: 1, min: 0, max: 10, step: 1 },                 // reputation for releasing a legal fish over 1.5x legal
  dinnerKg: { value: 1.5, min: 0.2, max: 10, step: 0.1 },             // kg of fish the camp eats for dinner
  dinnerScore: { value: 60, min: 0, max: 1000, step: 10 },            // trip score per kg cooked at camp
  price_pilchard: { value: 9, min: 0, max: 100, step: 1 },            // $ a pack
  price_squid: { value: 11, min: 0, max: 100, step: 1 },
  price_prawn: { value: 12, min: 0, max: 100, step: 1 },
  price_lure: { value: 16, min: 0, max: 100, step: 1 },
  price_heavyRod: { value: 220, min: 0, max: 3000, step: 10 },
  reward_wetline: { value: 40, min: 0, max: 3000, step: 10 },
  reward_tailor: { value: 120, min: 0, max: 3000, step: 10 },
  reward_mulloway: { value: 350, min: 0, max: 3000, step: 10 },
  reward_barra: { value: 260, min: 0, max: 3000, step: 10 },
  reward_fryer: { value: 90, min: 0, max: 3000, step: 10 },
  // Competitions (comps.js): the rules every timed run goes by
  compStageKmh: { value: 3, min: 0.5, max: 10, step: 0.5 },         // stopped enough to stage in a start box
  compBoxLen: { value: 8, min: 2, max: 30, step: 1 },               // m of start box either side of the box mark
  compStallKmh: { value: 2, min: 0.5, max: 10, step: 0.5 },         // slower than this...
  compStallSec: { value: 2.5, min: 0.5, max: 10, step: 0.5 },       // ...for this long and the run is over
  compRollBack: { value: 4, min: 0.5, max: 20, step: 0.5 },         // m slid back from the best point ends a run
  compMaxSec: { value: 60, min: 10, max: 300, step: 5 },            // a run's time limit
  compCoolSec: { value: 6, min: 0, max: 30, step: 1 },              // s the result stays up before you can stage again
  reward_beerHillTop: { value: 500, min: 0, max: 3000, step: 10 },  // $ the first time over Beer Hill's lip, from the locals' tin
  repBeerHillRecord: { value: 15, min: 0, max: 100, step: 1 },      // reputation for first taking the top of the Beer Hill board
  // Roos (wildlife.js): how many, when, and what they do when a car comes
  rooMax: { value: 10, min: 0, max: 30, step: 1 },                  // most roos about at once
  rooDay: { value: 0.03, min: 0, max: 1, step: 0.01 },              // share of rooMax about in the middle of the day
  rooNight: { value: 0.45, min: 0, max: 1, step: 0.01 },            // share about through the night
  rooDawnPeak: { value: 6, min: 4, max: 9, step: 0.1 },             // hour the morning feed peaks (all rooMax about)
  rooDuskPeak: { value: 18.8, min: 16, max: 21, step: 0.1 },        // hour the evening feed peaks
  rooPeakW: { value: 1.2, min: 0.3, max: 4, step: 0.1 },            // game h either side of a peak it fades over
  rooSpawnMin: { value: 70, min: 20, max: 200, step: 5 },           // m from the car a mob turns up, nearest
  rooSpawnMax: { value: 160, min: 40, max: 300, step: 5 },          // ...and farthest
  rooDespawn: { value: 240, min: 80, max: 500, step: 10 },          // m behind or away a roo is let go
  rooSpawnEvery: { value: 1.2, min: 0.2, max: 10, step: 0.1 },      // real s between tries for a new mob
  rooAlert: { value: 45, min: 5, max: 120, step: 1 },               // m a moving car makes a roo stand up and look
  rooCalmSec: { value: 5, min: 0, max: 30, step: 0.5 },             // real s a roo that has fled ignores the car
  rooCrossChance: { value: 0.35, min: 0, max: 1, step: 0.05 },      // chance an alerted roo bolts across in front
  rooCrossSpeed: { value: 6, min: 0, max: 30, step: 0.5 },          // m/s the car must be doing to draw a bolt across
  rooFreezeChance: { value: 0.4, min: 0, max: 1, step: 0.05 },      // chance a roo in the headlights freezes
  rooHopSpeed: { value: 3.5, min: 0.5, max: 10, step: 0.5 },        // m/s grazing hops
  rooFleeSpeed: { value: 11, min: 3, max: 18, step: 0.5 },          // m/s flat out (a big red can do more)
  rooHitMin: { value: 4, min: 0.5, max: 15, step: 0.5 },            // m/s closing speed for a strike, not a nudge
  rooHitFactor: { value: 0.3, min: 0.05, max: 1.5, step: 0.05 },    // share of the closing speed the bar and body take as a hit
  rooHitSlow: { value: 0.12, min: 0, max: 0.6, step: 0.01 },        // share of the car's speed a strike takes off
  rooNavHalf: { value: 40, min: 15, max: 100, step: 5 },            // m half-width of the Recast navmesh patch around a mob
  rooNavCell: { value: 0.8, min: 0.3, max: 2, step: 0.1 },          // m navmesh cell (Recast cs)
  rooNavGrid: { value: 2, min: 0.5, max: 6, step: 0.5 },            // m between the ground heights the patch is built from
  // Pindan Motorsport Ground (sport.js, sportkit.js, motorsport.js)
  mudPaddle: { value: 0.75, min: 0, max: 3, step: 0.05 },           // deep mud (vehicle.js): how much more a fast-spinning wheel grips by throwing it
  mudPaddleV: { value: 11, min: 1, max: 40, step: 0.5 },            // m/s of tread speed that takes
  mudDrag: { value: 0.36, min: 0, max: 2, step: 0.01 },             // of the weight on a wheel that holds it back with mud up to its hub
  mudStir: { value: 0.2, min: 0, max: 1, step: 0.01 },             // of that weight it takes just to turn it in there
  mudWade: { value: 95, min: 0, max: 1000, step: 5 },               // N for each m deep at 1 m/s, growing with the square of the speed
  mudBelly: { value: 1.6, min: 0, max: 5, step: 0.05 },             // of the car's weight that drags for each m of mud over its belly
  mudFloorSink: { value: 0.03, min: 0, max: 0.3, step: 0.005 },     // m a spinning wheel can dig into the firm floor under it
  sportViewM: { value: 1500, min: 200, max: 5000, step: 50 },       // m from the ground's edge its strip, pit and tracks are drawn
  sportNearM: { value: 620, min: 100, max: 3000, step: 20 },        // m from the start line its people, signs and stands are
  dragStageM: { value: 1.7, min: 0.3, max: 6, step: 0.1 },          // m short of the line that still counts as staged
  dragHoldSec: { value: 1.3, min: 0.1, max: 6, step: 0.1 },         // s both of you sit still before the lights start
  dragAmberSec: { value: 0.6, min: 0.1, max: 2, step: 0.05 },       // s between the lamps
  dragRollM: { value: 0.35, min: 0.05, max: 2, step: 0.05 },        // m off the line before the clock starts
  dragMaxSec: { value: 60, min: 20, max: 300, step: 5 },            // s before a run down the strip is called off
  dragReact: { value: 0.5, min: 0, max: 2, step: 0.05 },            // s after the green the sharpest local's nose crosses the line; yours takes about 0.6 from your foot going down
  dragSlack: { value: 0.35, min: 0, max: 3, step: 0.05 },           // up to this many seconds slower than their best a local runs on the day
  dragRung: { value: 60, min: 0, max: 1000, step: 10 },             // $ for beating a local the first time, times how far up the board they are
  trialEdge: { value: 1.4, min: 0, max: 6, step: 0.1 },             // m past the edge of the trial that still counts as on it
  trialBoxM: { value: 11, min: 3, max: 30, step: 1 },               // m of start box before the trial's line
  trialPegSec: { value: 5, min: 0, max: 60, step: 1 },              // s for each peg knocked down
  trialPullSec: { value: 20, min: 0, max: 120, step: 1 },           // s for a pull on the winch, or being put back on
  trialCutM: { value: 16, min: 4, max: 60, step: 1 },               // m ahead of where you left it that you may come back on
  trialMaxSec: { value: 600, min: 60, max: 3600, step: 30 },        // s before the trial is called off
  raceLaps: { value: 2, min: 1, max: 10, step: 1 },                 // laps in the Butte Dash
  raceCutM: { value: 60, min: 10, max: 300, step: 5 },              // m ahead of where you left the circuit that you may come back on
  raceEdge: { value: 4, min: 0, max: 20, step: 0.5 },               // m past the edge of the circuit that still counts as on it
  raceGateSec: { value: 3.4, min: 0.5, max: 10, step: 0.1 },        // s on the grid before the lights can change
  raceMaxSec: { value: 900, min: 60, max: 3600, step: 30 },         // s before a race is called off
  racePace: { value: 1, min: 0.5, max: 1.3, step: 0.01 },           // how hard the locals race: 1 is their best lap
  raceKeepM: { value: 70, min: 10, max: 2000, step: 10 },           // m ahead of you a local starts to ease off, so nobody races alone
  racePrize1: { value: 600, min: 0, max: 5000, step: 50 },          // $ for winning the Dash, once a day
  racePrize2: { value: 350, min: 0, max: 5000, step: 50 },
  racePrize3: { value: 200, min: 0, max: 5000, step: 50 },
  meetPrize1: { value: 500, min: 0, max: 5000, step: 50 },          // $ for a run good enough for first at the day's meet, once a day
  meetPrize2: { value: 300, min: 0, max: 5000, step: 50 },
  meetPrize3: { value: 150, min: 0, max: 5000, step: 50 },
  sportAgainMin: { value: 3, min: 0, max: 60, step: 1 },            // minutes to get back to a start line
  sportPullMin: { value: 6, min: 0, max: 120, step: 1 },            // minutes for Nev to hook you up and pull you out
  sportHearM: { value: 90, min: 0, max: 400, step: 5 },             // m you hear another engine from
  repSportWin: { value: 8, min: 0, max: 50, step: 1 },              // reputation for a first win or a new board leader
  reward_sportFirst: { value: 150, min: 0, max: 3000, step: 10 },   // for a first result on the strip or the circuit
  reward_mudOut: { value: 600, min: 0, max: 5000, step: 50 },       // for getting right across the mud pit
  reward_trial: { value: 250, min: 0, max: 3000, step: 10 },        // for a first trip round the trial
  reward_openDay: { value: 250, min: 0, max: 3000, step: 10 },
  reward_trialDay: { value: 400, min: 0, max: 3000, step: 10 },
  reward_dashDay: { value: 450, min: 0, max: 3000, step: 10 },
  reward_shield: { value: 1500, min: 0, max: 10000, step: 50 },
  mudHealSec: { value: 45, min: 2, max: 600, step: 1 },             // s the ruts in the mud pit take to close over again
};
