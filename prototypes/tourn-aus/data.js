// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-14
//
// The catalogue: data-driven vehicles, engines, gearboxes, tyres, parts and workshop jobs.
// Every name here is FICTIONAL and every number is SIMULATED (game values, not factory specs).
// Prices and tunable knobs are not here: an entry names its config key (cost: 'price_x') and the
// game reads tune[key]. New engines and parts are added as entries; the swap system reads them.
'use strict';

window.CATALOGUE = {
  vehicles: {
    brumby: {
      name: "Gibber Wagon '91",
      note: 'Fictional late-80s/90s coil-sprung touring wagon. Simulated values.',
      towKg: 2500,                 // kg it may tow with brakes on the trailer, simulated
      chassisMass: 1790,          // kg without engine and wheels
      wheelbase: 2.58,            // m: matched to the ForgeGUI body's wheel arches (0.517 model units x 5)
      track: 1.58,                // m
      cgHeightBase: 0.86,         // m above ground at stock ride with stock tyres
      dims: { length: 4.77, width: 1.86, height: 1.42 }, // sprung box for inertia
      model: { file: 'brumby_body', scale: 5.0, rotY: Math.PI / 2, axleMidX: -0.0567, wheelY: -0.14, frontX: -0.315 }, // body GLB placement
      engineBayZ: 1.18,           // m forward of the wheelbase centre: where the engine mass sits
      susRest: 0.36,              // m free length from mount to wheel centre
      susTravel: 0.30,            // m of compression before the bump stop
      springFront: 46000,         // N/m at the wheel, stock coils
      springRear: 44000,
      damperFront: 3600,          // N s/m
      damperRear: 3500,
      brakeTorque: 3600,          // N m per wheel at full pedal
      handbrakeTorque: 2600,      // rear wheels
      wheelInertia: 1.6,          // kg m^2 per wheel and tyre, stock
      clearanceStock: 0.22,       // m under the diffs at stock ride
      stockEngine: 'coastline42',
      gearbox: 'brumby5',
      mountPattern: 'brumby-petrol6',
      bellPattern: 'brumby-5spd',
      year: 1991, price: 'price_v_brumby', tank: 0, kind: 'wagon', model3d: true,
      colours: ['#e8e2d2'],       // the ForgeGUI body has its own paint
      blurb: 'The bush classic: coil springs all round, a lazy petrol six and room for a swag. Parts in every town.',
    },
    // ---- the car yards' roster (iteration 23). Bodies are drawn in code (bodies.js); every name is fictional and every
    // number simulated. shape: where the body is for the collision box and the contact points (vehicle.js derive,
    // phys.js addCar); a key left out takes the Gibber Wagon's value.
    banjo: {
      name: "Banjo Single-Cab '98",
      note: 'Fictional late-90s single-cab tray ute. Simulated values.',
      towKg: 3500,                 // kg it may tow with brakes on the trailer, simulated
      chassisMass: 1150, wheelbase: 3.08, track: 1.51, cgHeightBase: 0.80,
      dims: { length: 5.05, width: 1.80, height: 1.75 },
      engineBayZ: 1.45, susRest: 0.36, susTravel: 0.28,
      springFront: 38000, springRear: 42000, damperFront: 3000, damperRear: 3200,   // torsion bars up front, leaves under a light tray
      brakeTorque: 3000, handbrakeTorque: 2200, wheelInertia: 1.6, clearanceStock: 0.21,
      stockEngine: 'dingo27', gearbox: 'banjo5', mountPattern: 'banjo-petrol4', bellPattern: 'banjo-5spd',
      shape: { bellyY: 0.28, bellyZ: 1.6, roofY: 1.72, roofZ: [0.12, 0.72], beltY: 0.98, sill: 0.42, bumpF: 0.52, bumpR: 0.55, halfW: 0.85, cabHalfW: 0.8, cab: [0.02, 1.25], trayY: 1.22, intakeZ: 1.9, snorkelZ: 1.2, pushZ: 1.65 },
      body: { style: 'single' },
      year: 1998, price: 'price_v_banjo', tank: 70, kind: 'ute',
      colours: ['#f2f0ea', '#b72d24', '#2f4d7a', '#d8d2c0', '#3f5f3a'],
      blurb: 'Light, cheap and honest. A steel tray that takes anything, a petrol four that will not win a drag race. Skips about when the tray is empty.',
    },
    troopy: {
      name: "Mulga Troopy '04",
      note: 'Fictional 2000s troop-carrier wagon. Simulated values.',
      towKg: 3000,                 // kg it may tow with brakes on the trailer, simulated
      chassisMass: 1800, wheelbase: 2.98, track: 1.55, cgHeightBase: 0.98,
      dims: { length: 4.95, width: 1.87, height: 1.98 },
      engineBayZ: 1.35, susRest: 0.38, susTravel: 0.28,
      springFront: 52000, springRear: 60000, damperFront: 3800, damperRear: 4200,   // leaves all round: stiff, carries a tonne
      brakeTorque: 3800, handbrakeTorque: 2600, wheelInertia: 1.6, clearanceStock: 0.24,
      stockEngine: 'redgum42', gearbox: 'troopy5', mountPattern: 'mulga-diesel6', bellPattern: 'mulga-5spd',
      shape: { bellyY: 0.32, bellyZ: 1.6, roofY: 2.02, roofX: 0.82, roofZ: [-2.35, 0.5], beltY: 1.05, sill: 0.47, bumpF: 0.56, bumpR: 0.55, halfW: 0.88, cabHalfW: 0.84, cab: [-2.42, 0.88], intakeDY: 0.12, intakeZ: 1.8, pushZ: 1.65 },
      body: { style: 'troopy' },
      year: 2004, price: 'price_v_troopy', tank: 180, kind: 'wagon',
      colours: ['#efece4', '#c9b48a', '#6d7a5e', '#a43a2a', '#8a8f8c'],
      blurb: 'A tall steel box on leaf springs with a diesel six that never dies. Two tanks, room to sleep inside. Slow on the bitumen, unstoppable off it.',
    },
    kestrel: {
      name: "Kestrel Dual-Cab '19",
      note: 'Fictional late-2010s dual-cab ute. Simulated values.',
      towKg: 3500,                 // kg it may tow with brakes on the trailer, simulated
      chassisMass: 1650, wheelbase: 3.08, track: 1.55, cgHeightBase: 0.84,
      dims: { length: 5.33, width: 1.86, height: 1.81 },
      engineBayZ: 1.4, susRest: 0.36, susTravel: 0.27,
      springFront: 48000, springRear: 52000, damperFront: 3400, damperRear: 3800,   // coils up front, leaves under the tub
      brakeTorque: 4200, handbrakeTorque: 2600, wheelInertia: 1.6, clearanceStock: 0.23,
      stockEngine: 'kestrel28', gearbox: 'kestrel6', mountPattern: 'kestrel-4', bellPattern: 'kestrel-6at',
      shape: { bellyY: 0.30, bellyZ: 1.6, roofY: 1.82, roofX: 0.76, roofZ: [-1.02, 0.42], beltY: 1.02, sill: 0.45, bumpF: 0.55, bumpR: 0.58, halfW: 0.9, cabHalfW: 0.82, cab: [-1.1, 1.15], trayY: 1.3, intakeZ: 1.95, snorkelZ: 1.1, pushZ: 1.8 },
      body: { style: 'dual' },
      year: 2019, price: 'price_v_kestrel', tank: 80, kind: 'ute',
      colours: ['#f3f3f1', '#1f2124', '#8e9396', '#7a1f1c', '#2a4f6e', '#c47a1c'],
      blurb: 'The tradie\'s favourite: four doors, a tub, a punchy 2.8 turbo-diesel and a six-speed auto. Comfortable on the highway, capable on the track.',
    },
    monarch: {
      name: "Monarch V8 Wagon '16",
      note: 'Fictional 2010s full-size luxury wagon. Simulated values.',
      towKg: 3500,                 // kg it may tow with brakes on the trailer, simulated
      chassisMass: 2150, wheelbase: 2.85, track: 1.64, cgHeightBase: 0.92,
      dims: { length: 4.99, width: 1.98, height: 1.90 },
      engineBayZ: 1.3, susRest: 0.37, susTravel: 0.29,
      springFront: 56000, springRear: 54000, damperFront: 4200, damperRear: 4200,
      brakeTorque: 5200, handbrakeTorque: 3000, wheelInertia: 1.6, clearanceStock: 0.23,
      stockEngine: 'monarch45', gearbox: 'monarch6', mountPattern: 'monarch-v8', bellPattern: 'monarch-6at',
      shape: { bellyY: 0.31, bellyX: 0.76, bellyZ: 1.55, roofY: 1.9, roofX: 0.82, roofZ: [-2.1, 0.25], beltY: 1.05, beltX: 0.99, sill: 0.47, bumpF: 0.56, bumpR: 0.56, halfW: 0.94, cabHalfW: 0.86, cab: [-2.4, 0.95], intakeZ: 1.8, pushZ: 1.6 },
      body: { style: 'luxwagon' },
      year: 2016, price: 'price_v_monarch', tank: 138, kind: 'wagon',
      colours: ['#f1f1ef', '#2b2d30', '#a7aaab', '#5c4a3a', '#33465a'],
      blurb: 'The big one: a twin-turbo diesel V8, leather, two tanks and the weight to match. Tows anything, eats highways, guzzles when you push it.',
    },
  },

  engines: {
    coastline42: {
      name: 'Coastline 4.2 Petrol Six',
      layout: 'inline-6', aspiration: 'naturally aspirated', fuel: 'petrol',
      note: 'Stock engine. Simulated curve, not a real product specification.',
      mass: 265, cylinders: 6, idle: 720, redline: 4800, launch: 1700,
      shiftUp: 3900, shiftDown: 1700,
      torque: [[600, 190], [1200, 255], [2000, 292], [2800, 315], [3200, 320], [4000, 300], [4800, 250], [5200, 200]],
      engineBrake: 55,            // N m at redline, scales with rpm
      bsfc: 0.36, idleLph: 1.4,   // litres per kWh, litres per hour at idle
      heatFrac: 0.30, inertia: 0.22,
      boost: null,
      mountPattern: 'brumby-petrol6', bellPattern: 'brumby-5spd', coolingNeed: 1.0,
      ecu: 'carburettor, distributor', sound: 'petrol6',
      dims: { length: 0.98, width: 0.62, height: 0.72 },
    },
    ironbark59: {
      name: 'Ironbark 5.9 Turbo-Diesel',
      layout: 'inline-6', aspiration: 'turbocharged', fuel: 'diesel',
      note: 'Industrial-style turbo-diesel six. Fictional; simulated values.',
      mass: 445, cylinders: 6, idle: 680, redline: 3000, launch: 1250,
      shiftUp: 2500, shiftDown: 1250,
      torque: [[500, 260], [800, 330], [1200, 420], [1600, 480], [1900, 520], [2300, 500], [2700, 450], [3000, 380], [3300, 200]],
      engineBrake: 95,
      bsfc: 0.235, idleLph: 1.0,
      heatFrac: 0.38, inertia: 0.42,
      boost: { maxBar: 1.2, startRpm: 1000, fullRpm: 1800, lag: 0.9, torqueGain: 0.25 },
      mountPattern: 'industrial-6', bellPattern: 'sae-3', coolingNeed: 1.45,
      ecu: 'mechanical injection pump, stop solenoid', sound: 'diesel6',
      dims: { length: 1.08, width: 0.70, height: 0.86 },
    },
    redline60: {
      name: 'Redline 6.0 V8 Petrol',
      layout: 'V8', aspiration: 'naturally aspirated', fuel: 'petrol',
      note: 'Catalogue entry to show compatibility checks. Fictional; simulated values.',
      mass: 210, cylinders: 8, idle: 750, redline: 6000, launch: 1900,
      shiftUp: 5200, shiftDown: 2200,
      torque: [[700, 280], [2000, 420], [4000, 520], [5000, 500], [6000, 430]],
      engineBrake: 60, bsfc: 0.33, idleLph: 1.8, heatFrac: 0.30, inertia: 0.2,
      boost: null,
      mountPattern: 'v8-gen', bellPattern: 'v8-gen', coolingNeed: 1.2,
      ecu: 'standalone ECU and loom', sound: 'v8',
      dims: { length: 0.75, width: 0.72, height: 0.70 },
      price: 'price_engineIronbark',
    },
    dingo27: {
      name: 'Dingo 2.7 Petrol Four',
      layout: 'inline-4', aspiration: 'naturally aspirated', fuel: 'petrol',
      note: 'The Banjo\'s stock four. Fictional; simulated values.',
      mass: 170, cylinders: 4, idle: 800, redline: 5200, launch: 1800, shiftUp: 4300, shiftDown: 1800,
      torque: [[700, 150], [1500, 200], [2500, 230], [3600, 240], [4400, 225], [5000, 195], [5400, 150]],
      engineBrake: 40, bsfc: 0.34, idleLph: 1.1, heatFrac: 0.30, inertia: 0.15, boost: null,
      mountPattern: 'banjo-petrol4', bellPattern: 'banjo-5spd', coolingNeed: 1.0,
      ecu: 'electronic injection', sound: 'petrol4', dims: { length: 0.7, width: 0.6, height: 0.7 },
    },
    redgum42: {
      name: 'Redgum 4.2 Diesel Six',
      layout: 'inline-6', aspiration: 'naturally aspirated', fuel: 'diesel',
      note: 'The Troopy\'s stock diesel. Fictional; simulated values.',
      mass: 300, cylinders: 6, idle: 650, redline: 3600, launch: 1200, shiftUp: 2900, shiftDown: 1200,
      torque: [[600, 180], [1000, 240], [1400, 270], [1800, 285], [2200, 280], [2800, 260], [3400, 215], [3600, 150]],
      engineBrake: 80, bsfc: 0.25, idleLph: 0.9, heatFrac: 0.36, inertia: 0.35, boost: null,
      mountPattern: 'mulga-diesel6', bellPattern: 'mulga-5spd', coolingNeed: 1.0,
      ecu: 'mechanical injection pump', sound: 'diesel6', dims: { length: 1.0, width: 0.65, height: 0.8 },
    },
    kestrel28: {
      name: 'Kestrel 2.8 Turbo-Diesel Four',
      layout: 'inline-4', aspiration: 'turbocharged', fuel: 'diesel',
      note: 'The Kestrel\'s stock common-rail four. Fictional; simulated values.',
      mass: 230, cylinders: 4, idle: 750, redline: 3800, launch: 1400, shiftUp: 3200, shiftDown: 1400,
      torque: [[600, 140], [1000, 230], [1400, 320], [1600, 365], [2400, 370], [2800, 345], [3200, 300], [3600, 240], [3800, 150]],
      engineBrake: 60, bsfc: 0.225, idleLph: 0.8, heatFrac: 0.34, inertia: 0.2,
      boost: { maxBar: 1.6, startRpm: 1100, fullRpm: 1600, lag: 0.5, torqueGain: 0.35 },
      mountPattern: 'kestrel-4', bellPattern: 'kestrel-6at', coolingNeed: 1.0,
      ecu: 'common-rail ECU', sound: 'diesel4', dims: { length: 0.8, width: 0.65, height: 0.78 },
    },
    monarch45: {
      name: 'Monarch 4.5 Twin-Turbo Diesel V8',
      layout: 'V8', aspiration: 'twin-turbocharged', fuel: 'diesel',
      note: 'The Monarch\'s stock V8. Fictional; simulated values.',
      mass: 350, cylinders: 8, idle: 650, redline: 4000, launch: 1300, shiftUp: 3300, shiftDown: 1300,
      torque: [[600, 200], [1000, 320], [1400, 440], [1600, 480], [2600, 480], [3000, 450], [3400, 380], [3800, 300], [4000, 180]],
      engineBrake: 90, bsfc: 0.23, idleLph: 1.2, heatFrac: 0.34, inertia: 0.35,
      boost: { maxBar: 1.5, startRpm: 1000, fullRpm: 1500, lag: 0.45, torqueGain: 0.35 },
      mountPattern: 'monarch-v8', bellPattern: 'monarch-6at', coolingNeed: 1.0,
      ecu: 'common-rail ECU', sound: 'diesel8', dims: { length: 0.9, width: 0.85, height: 0.8 },
    },
  },

  gearboxes: {
    brumby5: {
      name: 'Stock 5-speed manual',
      ratios: [3.89, 2.25, 1.42, 1.0, 0.85], reverse: 3.6,
      transferHigh: 1.0, transferLow: 2.02, finalDrive: 4.11,
      torqueRating: 480,          // N m input before wear climbs
      bellPattern: 'brumby-5spd', efficiency: 0.86,
    },
    banjo5: { name: 'Banjo 5-speed manual', ratios: [3.95, 2.21, 1.42, 1.0, 0.85], reverse: 4.0, transferHigh: 1.0, transferLow: 2.28, finalDrive: 4.3, torqueRating: 330, bellPattern: 'banjo-5spd', efficiency: 0.87 },
    troopy5: { name: 'Mulga 5-speed manual', ratios: [4.31, 2.33, 1.44, 1.0, 0.84], reverse: 4.0, transferHigh: 1.0, transferLow: 2.49, finalDrive: 4.3, torqueRating: 430, bellPattern: 'mulga-5spd', efficiency: 0.86 },
    kestrel6: { name: 'Kestrel 6-speed auto', ratios: [3.6, 2.09, 1.49, 1.2, 1.0, 0.8], reverse: 3.3, transferHigh: 1.0, transferLow: 2.57, finalDrive: 3.73, torqueRating: 560, bellPattern: 'kestrel-6at', efficiency: 0.85, auto: true },
    monarch6: { name: 'Monarch 6-speed auto', ratios: [3.33, 1.96, 1.36, 1.0, 0.77, 0.63], reverse: 3.1, transferHigh: 1.0, transferLow: 2.62, finalDrive: 3.73, torqueRating: 800, bellPattern: 'monarch-6at', efficiency: 0.85, auto: true },
  },

  // Which bellhousing patterns can meet which, and how.
  adapters: [
    { from: 'sae-3', to: 'brumby-5spd', name: 'Bellhousing adapter plate (SAE #3 to stock 5-speed)', cost: 'price_adapter', stocked: true },
    { from: 'sae-3', to: 'mulga-5spd', name: 'Bellhousing adapter plate (SAE #3 to the Troopy\'s 5-speed)', cost: 'price_adapter', stocked: true },
    { from: 'v8-gen', to: 'brumby-5spd', name: 'V8 to stock 5-speed adapter', stocked: false, why: 'no adapter stocked here; needs a different gearbox' },
  ],

  tyres: {
    at31: { name: '31" all-terrain (stock)', radius: 0.394, width: 0.265, mass: 24, sandGrip: 1.0, cost: null, hours: 0 },
    at33: { name: '33" all-terrain', radius: 0.419, width: 0.315, mass: 29, sandGrip: 1.15, cost: 'price_tyres33', hours: 0.75 },
  },

  parts: {
    lift50: {
      name: '50 mm lift kit (heavy-duty coils and shocks)',
      cost: 'price_lift', hours: 1.5,
      effect: 'Ride height +50 mm, clearance up, springs +22%, damping +30%, centre of gravity +45 mm.',
    },
    snorkel: {
      name: 'Raised air intake (snorkel)',
      cost: 'price_snorkel', hours: 1.0,
      effect: 'Air intake moves from the guard to roof height: deep creek crossings stop flooding the engine.',
    },
    compressor: {
      name: 'On-board air compressor',
      cost: 'price_compressor', hours: 0.5,
      effect: 'Lets you pump the tyres back up away from the roadhouse.',
    },
    radiatorHD: {
      name: 'Heavy-duty 3-core radiator',
      cost: 'price_radiatorHD', hours: 1.0,
      effect: 'About 70% more cooling. Needed to work the diesel hard in low range.',
    },
  },

  // The engine conversion job: the ordered steps the player must complete. 'weld' steps are a
  // fabrication task played in the workshop; 'part' steps buy and fit a part.
  swapJobs: {
    ironbark59: {
      engine: 'ironbark59',
      price: 'price_engineIronbark',
      steps: [
        { id: 'remove', name: 'Pull the stock engine on the engine hoist', hours: 1.25, kind: 'labour', sellOld: 'price_sellOldEngine' },
        { id: 'mounts', name: 'Fabricate engine mount brackets', hours: 0.75, kind: 'weld', welds: 3, cost: 'price_mountSteel' },
        { id: 'crossmember', name: 'Notch and plate the front crossmember for the sump', hours: 0.5, kind: 'weld', welds: 2 },
        { id: 'adapter', name: 'Fit the bellhousing adapter plate', hours: 0.5, kind: 'part', adapter: 'sae-3' },
        { id: 'install', name: 'Lower the Ironbark in on the engine hoist', hours: 0.75, kind: 'labour' },
        { id: 'fuel', name: 'Diesel lift pump, filters and return line', hours: 0.5, kind: 'part', cost: 'price_fuelSystem' },
        { id: 'wiring', name: 'Wire the stop solenoid, starter and gauges', hours: 0.5, kind: 'part', cost: 'price_wiring' },
        { id: 'intake', name: 'Intake plumbing to the turbo', hours: 0.25, kind: 'part', cost: 'price_intake' },
        { id: 'exhaust', name: 'Fabricate a 3-inch dump pipe and exhaust', hours: 0.75, kind: 'weld', welds: 3, cost: 'price_exhaust' },
        { id: 'start', name: 'Bleed the fuel system and test start', hours: 0.25, kind: 'check' },
      ],
    },
  },

  // You on foot: the rigged ForgeGUI figure (assets/models/char_player.glb) and how tall you stand, in metres.
  player: { rig: 'player', height: 1.78 },

  // ---- People, jobs and places they point at ----------------------------------------------------
  // Everyone here is fictional. x, z are world metres (the roadhouse is at 952, 330). 'look' colours
  // the code-drawn stand-in until the rigged ForgeGUI figure named in 'rig' (assets/models/char_<rig>.glb, with its
  // anim_<rig>_<clip>.glb clips) has loaded; height is metres tall. followSide: which side of the vehicle they stand;
  // waves: they wave for help while their vehicle is bogged.
  npcs: {
    shaz: {
      name: 'Shaz', role: 'runs Pindan Roadhouse, its pumps and the counter', x: 935.5, z: 321.5, yaw: -2.1, rig: 'shaz', height: 1.66, counter: true,
      look: { top: '#b49a6a', legs: '#33415a', skin: '#c99272', hat: null, apron: '#b8711c' },
      idle: [
        "Fuel's two-ten a litre. Don't look at me like that, it came eleven hundred k on a truck.",
        "Air down at the beach track sign. Every summer some bloke doesn't, and I send Kev out with the snatch strap.",
        "Pies are from yesterday. Still good. Probably.",
        "The creek's up after the rain inland. Walk it in slow or you'll be drinking it through your intake.",
      ],
    },
    kev: {
      name: 'Kev', role: 'bush mechanic, roadhouse workshop', x: 966.5, z: 357.5, yaw: 2.2, rig: 'kev', height: 1.80,
      look: { top: '#2b3a5c', legs: '#2b3a5c', skin: '#b67f5c', hat: '#7a5a36' },
      idle: [
        "That petrol six will go forever if you don't cook it. Watch the temp gauge in the soft stuff.",
        "Want real grunt? The Ironbark diesel. Heavy as sin, but it pulls like a tractor.",
        "Bring her into the bay when you want work done. Lift, tyres, snorkel, the lot.",
        "A good build is a balanced build. Big torque and a stock gearbox end in a bucket of bits.",
      ],
    },
    backpackers: {
      name: 'Finn', role: 'backpacker; Lotte is minding the van', follow: 'van', waves: true, rig: 'finn', height: 1.84,
      look: { top: '#d8d2c0', legs: '#3f7f8f', skin: '#e0a888', hat: '#c8462e' },
      idle: [
        "Lotte wanted to see the hidden beach. I wanted to drive on the sand at 36 psi. We have learned things today.",
        "We have biscuits. You want a biscuit? They are a bit sandy.",
      ],
      idleDone: [
        "We go to the roadhouse for pies now. Shaz says they are from yesterday but still good.",
        "Next time we let the air out first. Lesson learned!",
      ],
    },
    lotte: {
      name: 'Lotte', role: 'backpacker, minding the van while Finn digs', follow: 'van', followSide: -1, rig: 'lotte', height: 1.70,
      look: { top: '#c9a3c0', legs: '#4a4f6a', skin: '#e8b898', hat: null },
      idle: [
        "Finn says the sand is soft because of the moon. I say it is because he did not let the tyres down.",
        "We have been digging for one hour with a frying pan. It is not a good shovel.",
        "The man at the roadhouse said 'she'll be right'. I am still waiting for her to be right.",
      ],
      idleDone: [
        "Now I let the air out myself. Eighteen psi. Finn is not allowed to touch the tyres any more.",
        "We saw a sea eagle this morning at the hidden beach! Worth the digging. Nearly.",
      ],
    },
    dazza: { name: 'Dazza', role: 'convoy lead (a bot), on the radio', radio: true },
    trev: {
      name: 'Trev', role: 'runs Pindan Marine at the boat ramp', x: -1178.5, z: 1001.5, yaw: 0.25, rig: 'kev', height: 1.76, marine: true,
      look: { top: '#1f6f8a', legs: '#c9b78e', skin: '#b67f5c', hat: '#e8e4d8' },
      idle: [
        "Glass off this morning. Wind gets up after lunch most days, so go early.",
        "Birds working? That's bait on top, and something's underneath it.",
        "Put the trailer wheels in till the mudguards are wet. No further, or your brakes'll hate you.",
        "Fish the edge, not the middle. Edge of the reef, edge of the drop-off, edge of the tide.",
      ],
    },
    bev: {
      name: 'Bev', role: 'runs Pindan Motorsport Ground', x: 780.6, z: 106.6, yaw: 0.5, rig: 'shaz', height: 1.66, sport: true,
      look: { top: '#1f6fb8', legs: '#2c2f36', skin: '#c98f6a', hat: '#e9e2d0' },
      idle: [
        "Left hand on the wheel, right foot in the carpet, eyes on the green one. That's drag racing.",
        "Everybody lets their tyres down for the pit. The clever ones do it before they go in.",
        "The trial's the one the young blokes hate. You can't win it with your right foot.",
        "Somebody goes top of the Shield most years. Usually Smithy. I'd pay to see that change.",
        "Nev's pulled out four hundred cars and never charged for one. Buy him a snag.",
      ],
    },
    nugget: {
      name: 'Nugget', role: 'runs the motocross park and Pindan Dirt Bikes', x: 890.2, z: 420.2, yaw: 3.7, rig: 'robbo', height: 1.72, dirt: true,
      look: { top: '#c8501f', legs: '#2c2f36', skin: '#b67f5c', hat: '#17181a' },
      idle: [
        "Look where you want to go, not at the thing you're about to hit. Works every time.",
        "Stand up over the rough stuff. Your knees are the best suspension you'll ever own.",
        "Back off before the corner, then gas it out. Slow in, fast out. Everyone does it the other way round once.",
        "Come up short on a jump and it hurts. Roll it slow the first lap and have a look at the landing.",
        "The Joey out front is for anybody. Bring it back with both wheels and we're square.",
      ],
    },
    jess: {
      name: 'Jess', role: 'runs Pindan Caravan Park', x: -964.4, z: 974.2, yaw: Math.PI - 0.35, rig: 'lotte', height: 1.70, van: true,
      look: { top: '#c9a3c0', legs: '#4a4f6a', skin: '#e8b898', hat: null },
      idle: [
        "Heavy stuff goes over the wheels. Load up the back and the whole van'll wag like a dog's tail.",
        "If she starts to sway, get off the pedals and hold the wheel straight. Don't brake. Everybody wants to brake.",
        "Backing in? Go slow, get out and look, and remember nobody here learned in a day. We do have chairs out, though.",
        "Paperbark Crossing's free and it's lovely. Bring your own water and take your rubbish home.",
      ],
    },
    col: {
      name: 'Col', role: 'touring with Jean, eleven years so far', x: -985.4, z: 923.4, yaw: 0.25, rig: 'robbo', height: 1.74, van: true,
      look: { top: '#9cc3d8', legs: '#3f5f6f', skin: '#a8714e', hat: '#d8cfb4' },
      idle: [
        "We only came for a fortnight. That was eleven years ago.",
        "Best camp in the country? The next one. Jean writes them all down.",
        "I've backed this van onto every kind of site there is. Jean's hand signals are a language of their own.",
      ],
    },
    jean: {
      name: 'Jean', role: 'navigates; keeps the touring log', x: -983.7, z: 922.3, yaw: 0, rig: 'shaz', height: 1.62, van: true,
      look: { top: '#b49a6a', legs: '#33415a', skin: '#c99272', hat: null },
      idle: [
        "Four hundred and twelve camps in the book. Ironstone Rest got three stars. Lovely sunrise, no tap.",
        "Col drives, I navigate, and we've only been lost when he's said we weren't.",
        "Give it two nights anywhere. The first night you're still driving.",
      ],
    },
    robbo: {
      name: 'Robbo', role: 'fishes the surf below the hidden beach camp', beach: 13, z: -318, yaw: -1.4, rig: 'robbo', height: 1.74,
      look: { top: '#9cc3d8', legs: '#3f5f6f', skin: '#a8714e', hat: '#d8cfb4' },
      idle: [
        "Tailor come through at first and last light. In between you're feeding the toadies.",
        "Read the beach: the darker water's the gutter. That's where the fish sit. Cast past the white water.",
        "Lure? Keep it moving. A lure sitting still is just a bit of rubber.",
        "Drag's your friend. Too tight and the big one busts you off; too loose and it empties your spool.",
      ],
      idleDone: [
        "Still got the photo of your mulloway on me phone. Shows everyone at the roadhouse. Twice.",
        "Moon's right tonight. Might see you on the sand.",
      ],
    },
  },

  // Things to pick up for a job: shown only while a job's current step wants them.
  pickups: {
    crate: { x: 435.8, z: -637.6, item: 'adapter', name: 'rusty crate in the lean-to', text: 'take the adapter plate from the crate', got: 'Got it: a heavy cast plate wrapped in an oily hessian sack.' },
    // carry: false, nothing to take away; the cairn stands at World.PLACES.bwTop
    logbook: { x: 263, z: 621, item: 'logbook', carry: false, name: 'the logbook tin on the summit cairn', text: 'sign the logbook in the tin',
      got: 'You sign the logbook under forty years of names, dates and "she made it!". The whole coast is laid out below you.' },
  },

  // Bogged vehicles that a winch can pull out. The van is there from the first morning; a recovery
  // job puts the ute at one of the 'spots' (picked with the seeded rng).
  stuck: {
    van: { what: 'van', name: "Lotte and Finn's campervan", x: 94.0, z: 90.6, yaw: 2.6, model: 'campervan', scale: 4.6, rotY: Math.PI / 2 },
    ute: { what: 'ute', name: 'a bogged tourist ute', spots: [[-545, -157, 1.9], [-693, -155, -1.2], [-921, -245, 2.3]] },
  },

  // Jobs. Steps finish on an event (ev), a place (reach), or a named test (test); see quests.js.
  // 'at' names what the marker points at: a place, 'npc:<id>', 'pickup:<id>', 'stuck' or 'nextDiscovery'.
  // Rewards name config keys (cash: 'reward_x'); rep is reputation points.
  quests: {
    morning: {
      name: 'Morning at Pindan', main: true,
      brief: 'First light at the roadhouse. Shaz knows the coast, and the tank is nearly dry.',
      steps: [
        { text: "Say g'day to Shaz out by the bowser: stop or walk up beside her and press Enter.", ev: 'talk', npc: 'shaz', at: 'npc:shaz',
          line: "Morning, love. Dazza's waiting at the beach track sign for the convoy run to the hidden beach. Fill her up before you go: it's a long way to the next bowser and the sand drinks fuel. And if you're after work, ask me or Kev." },
        { text: 'Fill the tank at the bowser: stop beside it and press Enter.', test: 'fuelAtLeast', value: 60, at: 'bowser' },
      ],
      reward: { rep: 5 }, next: 'convoy',
    },
    convoy: {
      name: 'Convoy to the coast', main: true,
      brief: 'Dazza leads the run from the beach track sign to the hidden beach camp.',
      steps: [
        { text: 'Meet Dazza at the beach track sign: south on the highway, then west on the gravel.', reach: 'sign', r: 45, start: 'sundowner' },
        { text: 'Air down to 18 psi for the sand: stop, then press T until it reads 18.', test: 'psiAtMost', value: 18, at: 'sign' },
        { text: 'Follow the track through the sand pockets and walk the creek crossing under 11 km/h.', test: 'crossedFord', at: 'ford' },
        { text: 'Over the dunes to the hidden beach camp.', reach: 'camp', r: 22 },
        { text: 'Set up camp: stop in the clearing and press Enter.', ev: 'camp', at: 'camp', where: 'beach' },
      ],
      reward: { cash: 'reward_convoy', rep: 15 },
    },
    settle: {
      name: 'Somewhere to park it', anywhere: true,
      brief: 'There is a car yard on the main road of every town, and For Sale boards in the streets behind it. A second vehicle needs somewhere to live.',
      steps: [
        { text: 'Have a look round a car yard: pull onto the lot and stop to look the cars over.', ev: 'yard', at: 'yard' },
        { text: 'Get a place of your own: stop beside a For Sale board in the back streets and rent or buy the house.', test: 'hasHome', at: 'sale' },
        { text: 'Put a second vehicle in the garage: at a yard, buy one and keep the one you came in.', test: 'twoVehicles', at: 'yard' },
      ],
      reward: { rep: 20 },
    },
    sundowner: {
      name: 'Sundowner', from: 'dazza', untilHour: 17.5, notEasy: true,   // not on the easy first run
      brief: "Dazza on the radio: \"Camp set by half five and the first cold one's on me.\"",
      steps: [
        { text: 'Have camp set up at the hidden beach before 17:30.', ev: 'camp', before: 17.5, at: 'camp', where: 'beach' },
      ],
      reward: { rep: 10 }, failText: 'The sun beat you to the beach. Dazza drank your beer.',
    },
    bogged: {
      name: 'Bogged on the beach track', giver: 'backpackers',
      brief: 'Two backpackers have their campervan buried to the hubs in a sand pocket off the beach track.',
      offer: [
        "Oh thank god, a real four-wheel drive! We are stuck since this morning. The van just digs and digs.",
        "Lotte says you have a winch on the front? Can you pull us out?",
      ],
      steps: [
        { text: 'Stop 15 to 30 m from the mint campervan, facing it. Hook the winch on (G), then hold G to reel it out of the sand.', ev: 'freed', what: 'van', at: 'stuck:van' },
        { text: 'Check on Finn and Lotte.', ev: 'talk', npc: 'backpackers', at: 'npc:backpackers',
          line: "You are a legend! Here, for your fuel. And Lotte says sorry I called your car a bus." },
      ],
      reward: { cash: 'reward_bogged', rep: 12 },
    },
    partsRun: {
      name: "Parts run to the shearers' hut", giver: 'kev', requires: ['morning'],
      brief: "Kev has the diesel, but not the plate that bolts its bellhousing to your gearbox. There's one at the old shearers' hut.",
      offer: [
        "Thinking about that diesel swap, eh? I've got the Ironbark, but not the adapter plate for the bellhousing.",
        "There's one in the lean-to at the old shearers' hut, north-west of here in the scrub. No road in: you'll have to pick a line. Fetch it and I'll fit it for nothing.",
      ],
      steps: [
        { text: "Drive cross-country to the old shearers' hut, north-west through the scrub (the marker on the GPS).", reach: 'hut', r: 40 },
        { text: 'Find the adapter plate in the lean-to: walk up to the rusty crate and press Enter.', ev: 'pickup', item: 'adapter', at: 'pickup:crate' },
        { text: 'Bring the adapter plate back to Kev at the workshop.', ev: 'talk', npc: 'kev', at: 'npc:kev',
          line: "Ripper. That's an SAE number three to your five-speed, the real deal. It's yours when you do the swap, no charge." },
      ],
      reward: { rep: 10, flag: 'freeAdapter' },
    },
    dieselHeart: {
      name: 'Diesel heart', giver: 'kev', requires: ['morning'],
      brief: 'Kev wants to hear his Ironbark diesel run in your wagon.',
      offer: [
        "Do the Ironbark swap in my bay and put two k on it. Then come and tell me how she pulls.",
        "Mounts and the exhaust are welding jobs. You do the welding; I'll hold the torch steady.",
      ],
      steps: [
        { text: 'Do the Ironbark diesel swap in the workshop bay: drive in and press Enter.', test: 'engineIs', value: 'ironbark59', at: 'bay' },
        { text: 'Put 2 km on the new diesel.', test: 'kmSinceStep', value: 2 },
        { text: 'Tell Kev how she pulls.', ev: 'talk', npc: 'kev', at: 'npc:kev',
          line: "Hear that? That's a proper engine note. Wind the fuel screw back if you're keeping the stock box, or you'll bring me a gearbox in a bucket." },
      ],
      reward: { cash: 'reward_diesel', rep: 15 },
    },
    explorer: {
      name: 'Pindan explorer', giver: 'shaz', requires: ['morning'],
      brief: 'Shaz has a wall of photos of people who found the three places tourists never find.',
      offer: [
        "Three spots on this coast the tourists never find: the old shearers' hut in the scrub, the red cliff lookout up north, and the boiler off a wreck down the south beach.",
        "Find all three and your photo goes on the wall. And I'll pay your fuel.",
      ],
      steps: [
        { text: "Find the three hidden places: the shearers' hut, the cliff lookout and the wreck boiler.", test: 'foundAll', at: 'nextDiscovery' },
        { text: 'Tell Shaz you found them all.', ev: 'talk', npc: 'shaz', at: 'npc:shaz',
          line: "Look at you, a proper local. Here's your fuel money, and the photo's going up next to the one of Kev with the croc." },
      ],
      reward: { cash: 'reward_explorer', rep: 15 },
    },
    recovery: {
      name: 'Recovery call-out', giver: 'shaz', requires: ['bogged'], repeatable: true, limitHours: 10,
      brief: 'A tourist has called in a ute bogged in the dunes past the creek. Shaz pays what the tow truck would have charged.',
      offer: [
        "Got a call on the HF: a ute's bogged to the axles in the dunes past the creek. Tourist, naturally.",
        "Go pull him out and I'll pay you what the tow truck would have cost me. Before dark, mind.",
      ],
      onStart: 'spawnUte', onFail: 'removeUte',
      steps: [
        { text: 'Find the bogged ute in the dunes past the creek (the marker on the GPS).', reach: 'stuck:ute', r: 40 },
        { text: 'Winch the ute out: face it, hook on with G, hold G to reel.', ev: 'freed', what: 'ute', at: 'stuck:ute', hook: 'uteLeaves' },
        { text: 'Back to Shaz at the roadhouse to get paid.', ev: 'talk', npc: 'shaz', at: 'npc:shaz',
          line: "He rang already. Said you were a gentleman and a scholar. Here's your money, and there'll be more calls." },
      ],
      reward: { cash: 'reward_recovery', rep: 6 }, failText: 'Too slow: another rig got to him first.',
    },
    wetLine: {
      name: 'Wet a line', giver: 'robbo',
      brief: 'Robbo has fished this beach for forty years and reckons anyone can catch a feed if they read the water.',
      offer: [
        "You fish? No? Mate. You're camped on the best gutter on the coast.",
        "Here, take half my pilchards. Walk down to the wet sand, face the water and press Enter. Hold to cast, let go to send it. When the rod tip loads up, strike.",
      ],
      onStart: 'giftBait',
      steps: [
        { text: 'Catch any fish: walk to the water\'s edge, press Enter to fish, hold Space to cast, strike (Space) when it takes.', ev: 'catch', at: 'npc:robbo' },
        { text: 'Show Robbo your catch.', ev: 'talk', npc: 'robbo', at: 'npc:robbo',
          line: "There you go! Didn't even fall in. Keep the legal ones for the esky, put the little fellas back, and Shaz'll buy what you don't eat." },
      ],
      reward: { cash: 'reward_wetline', rep: 6 },
    },
    tailorTime: {
      name: 'Change of light', giver: 'robbo', requires: ['wetLine'],
      brief: 'Tailor run the beach at dawn and dusk. Robbo wants two for the smoker.',
      offer: [
        "Tailor. Blue-green, teeth like a pocketknife, they hunt the gutter when the light changes.",
        "Bring me two for the smoker. Pilchard or a lure, cast long, dawn or dusk. Mind your drag, they shake their heads.",
      ],
      steps: [
        { text: 'Land two tailor: surf or rocks, pilchard or lure, a long cast, best at dawn or dusk.', ev: 'catch', what: 'tailor', count: 2, at: 'npc:robbo' },
        { text: 'Bring them to Robbo.', ev: 'talk', npc: 'robbo', at: 'npc:robbo',
          line: "Beauties. These'll go in the smoker tonight. Here, for your fuel. You're getting the hang of this." },
      ],
      reward: { cash: 'reward_tailor', rep: 8 },
    },
    ghost: {
      name: 'Ghost of the gutter', giver: 'robbo', requires: ['tailorTime'],
      brief: 'Mulloway: big, silver, and they come in close after dark. Robbo has chased a metre fish here for years.',
      offer: [
        "There's mulloway in this gutter. Proper ones. They come in at dusk and through the night, deep at the back of the gutter.",
        "Fresh squid, longest cast you've got, and drag set so it can run. Get me one over ninety centimetres and I'll give you my lucky rig.",
      ],
      steps: [
        { text: 'Land a mulloway over 90 cm: a long cast into the deep gutter or by the wreck, squid or pilchard, dusk into night.', ev: 'catch', what: 'mulloway', atLeast: { len: 90 }, at: 'npc:robbo' },
        { text: 'Tell Robbo.', ev: 'talk', npc: 'robbo', at: 'npc:robbo',
          line: "Over the metre mark? Get out. Forty years! Here, the lucky rig's yours. Don't you dare lose it in the wreck." },
      ],
      reward: { cash: 'reward_mulloway', rep: 15, flag: 'luckyRig' },
    },
    barraCreek: {
      name: 'Barra in the creek', giver: 'kev', requires: ['wetLine'],
      brief: 'Kev swears there is a barramundi under the snag by the ford. He has lost three lures to it.',
      offer: [
        "Between you and me, there's a barra under the snag just down from the ford. Took three of my lures.",
        "Soft plastic, dawn or dusk, and keep it out of the timber: when it runs, lock up and turn its head. Land one and I'll throw in labour.",
      ],
      steps: [
        { text: 'Land a barramundi in the creek by the ford: a lure kept moving, dawn or dusk, high drag near the snags.', ev: 'catch', what: 'barramundi', where: 'creek', at: 'ford' },
        { text: 'Tell Kev about it.', ev: 'talk', npc: 'kev', at: 'npc:kev',
          line: "A barra! Out of my creek! I'm both proud and annoyed. Here's your cash, and don't tell anyone which snag." },
      ],
      reward: { cash: 'reward_barra', rep: 12 },
    },
    breakaway: {
      name: 'Up the Breakaway', giver: 'kev', requires: ['morning'],
      brief: "The flat-topped mesa north of the beach track has a 4WD track up its south face, and a logbook on the cairn up top.",
      offer: [
        "See that flat-top north of the beach track sign? That's the Breakaway. There's a track up the south face: a lean across the scree, then the Steps, rock ledges straight up through the cap.",
        "Low range, first gear, and let her idle up. Pick your line so a wheel climbs the slabs and the diff doesn't. There's a logbook in a tin on the cairn. Sign it and I'll pay you for the bragging.",
      ],
      steps: [
        { text: 'Drive to the Breakaway trailhead: west on the gravel, then north on the marked track to the brown sign.', reach: 'bwSign', r: 22 },
        { text: 'Lock it in: stop, press F for 4WD, then L for low range.', test: 'lowRange', at: 'bwSign' },
        { text: 'Climb the Breakaway: across the scree, up the Steps through the cap rock, then over the top to the cairn.', reach: 'bwTop', r: 18 },
        { text: 'Sign the logbook: walk up to the cairn and press Enter.', ev: 'pickup', item: 'logbook', at: 'pickup:logbook' },
        { text: 'Tell Kev you made it.', ev: 'talk', npc: 'kev', at: 'npc:kev',
          line: "Signed the book, eh? Bet you found my name from ninety-four. Here, you've earned it. Coming down, stay in low first and let the engine hold her: ride the brakes on the Steps and you'll be going down on your roof." },
      ],
      reward: { cash: 'reward_breakaway', rep: 15 },
    },
    beerHill: {
      name: 'Have a crack at Beer Hill', giver: 'kev', requires: ['morning'],
      brief: 'The big sandhill off the beach track, past the creek. The locals keep everyone\'s times on a board by the pits.',
      offer: [
        "Heard of Beer Hill? Big sandhill north of the beach track, past the creek. First one over the lip on a Saturday gets shouted the esky, so the locals keep times on a board.",
        "Air right down, lock in four-wheel drive and use every metre of the run-up. Lift off on the face and you're done. Have a crack, then tell me how you went.",
      ],
      steps: [
        { text: 'Drive to Beer Hill: out the beach track past the creek ford, then north at the BEER HILL sign.', reach: 'bhStart', r: 16 },
        { text: 'Have a run: stop in the start box, then give it everything up the lane.', ev: 'comp', id: 'beerHill', what: 'run', at: 'bhStart' },
        { text: 'Get over the lip. Not there? 15 psi, 4WD high and the whole run-up, then more grunt from the workshop.', ev: 'comp', id: 'beerHill', what: 'finish', at: 'bhTop' },
        { text: 'Tell Kev your time.', ev: 'talk', npc: 'kev', at: 'npc:kev',
          line: "Over the top, eh? Now you'll want to go quicker. They always do. That's how I sold Dazza his diesel." },
      ],
      reward: { rep: 10 },
    },
    seaLegs: {
      name: 'Sea legs', giver: 'trev', sea: true, requires: ['morning'],
      brief: 'Trev at the Pindan boat ramp will lend you his little green tinny for a first run out to the yellow buoy.',
      offer: [
        "Never driven a boat? Easier than that truck of yours. No clutch, no gears, nothing to bog.",
        "Take my green tinny, no charge. Out to the yellow buoy, drop the pick, catch me anything with fins, and bring her home.",
      ],
      onStart: 'lendTinny',
      steps: [
        { text: 'Walk out along the jetty to the green tinny and press Enter to step aboard.', ev: 'aboard', at: 'berth' },
        { text: 'Take her out to the yellow buoy: W to go, A and D to steer.', reach: 'buoy', r: 60 },
        { text: 'Stop by the buoy, drop the anchor (F), then press Enter to fish. Any fish will do.', ev: 'catch', at: 'buoy' },
        { text: 'Pull the anchor (F) and head back to the jetty. Come in slowly and press Enter to tie up.', ev: 'tied', at: 'jetty' },
        { text: 'Tell Trev how it went.', ev: 'talk', npc: 'trev', at: 'npc:trev',
          line: "And you brought her back the right way up! There's your day's pay. When you want to go further, hire her off me, or buy something bigger." },
      ],
      reward: { cash: 'reward_sealegs', rep: 8 },
    },
    cayRun: {
      name: 'Turtle Cay', giver: 'trev', sea: true, requires: ['seaLegs'],
      brief: 'A white sand island sits on its own reef, north-west of the ramp. The coral trout live round its edge.',
      offer: [
        "See that bit of white out past the point? Turtle Cay. Sand, birds, and a ring of reef with trout in every hole.",
        "Go and stand on it, then bring back a coral trout off the edge. Go in slow: the dark patches are reef, and reef wins.",
      ],
      steps: [
        { text: 'Run across to Turtle Cay, ease her up on the sand and press Enter to step ashore.', test: 'onCay', at: 'cay' },
        { text: 'Catch a coral trout on the reef round the cay: anchor over the dark water, pilchards or a lure.', ev: 'catch', what: 'trout', at: 'cayReef' },
        { text: 'Take the news back to Trev.', ev: 'talk', npc: 'trev', at: 'npc:trev',
          line: "Off the edge, eh? Good on you. Half the town's been out there and never got one. Mind you don't tell them which hole." },
      ],
      reward: { cash: 'reward_cay', rep: 10 },
    },
    fadRun: {
      name: 'Gold under the FAD', giver: 'trev', sea: true, requires: ['seaLegs'],
      brief: 'An orange buoy is moored in deep water so that fish gather under it. Mahi mahi, if you are lucky.',
      offer: [
        "There's a big orange buoy out in the deep stuff. A FAD: fish aggregating device. Fancy name for a bit of shade.",
        "Mahi mahi sit under it, gold as a sunset. Troll a lure past it (T), or stop and throw a pilchard. Bring one home and I'll shout you a fill.",
      ],
      steps: [
        { text: 'Run out to the Pindan FAD, the orange buoy past the drop-off.', reach: 'fad', r: 70 },
        { text: 'Catch a mahi mahi: troll a lure past the buoy (T), or stop and cast to it.', ev: 'catch', what: 'mahi', at: 'fad' },
        { text: 'Show Trev.', ev: 'talk', npc: 'trev', at: 'npc:trev',
          line: "Would you look at the colour of that. They fade in minutes, you know. You had to be there. Good fishing." },
      ],
      reward: { cash: 'reward_fad', rep: 12 },
    },
    ownBoat: {
      name: 'A boat of your own', giver: 'trev', requires: ['seaLegs'],
      brief: 'Buy a boat, put it behind the wagon and launch it yourself.',
      offer: [
        "Hiring's fine, but a boat on your own trailer goes where you go. Any beach, any ramp, right round the country.",
        "Have a look at what's in the yard. Launch her yourself and get her back on the trailer, and I'll knock the rust off your reputation.",
      ],
      steps: [
        { text: 'Buy a boat at Pindan Marine: talk to Trev, or press Enter by the boats in the yard.', test: 'hasBoat', at: 'npc:trev' },
        { text: 'Hitch the trailer: park near it in the yard, stop, and press Enter.', test: 'towingBoat', at: 'trailer' },
        { text: 'Back down a ramp or firm beach till the trailer wheels are wet, stop, and press Enter to launch.', ev: 'launched', at: 'ramp' },
        { text: 'Get her back on the trailer: back the empty trailer into the water near the boat and press Enter.', ev: 'loaded', at: 'ramp' },
      ],
      reward: { rep: 20 },
    },
    firstRide: {
      name: 'First ride', giver: 'nugget', dirt: true, requires: ['morning'],
      brief: 'Nugget at the motocross park has a little Joey 110 anyone can borrow. Ride it round five cones, then one lap at your own pace.',
      offer: [
        "Never ridden? That's the Joey 110 out the front. No clutch, no hurry. My nan could ride it, and she did.",
        "Go round my five orange cones, then one easy lap of the track. Roll over the jumps, you don't have to leave the ground.",
      ],
      onStart: 'cones',
      steps: [
        { text: 'Walk up to the Joey 110 beside the shed and press Enter to get on.', ev: 'mount', at: 'loanBike' },
        { text: 'Ride up to each of the five cones: W to go, A and D to steer.', test: 'conesDone', at: 'cone' },
        { text: 'Now one lap of the track, as slow as you like. Follow the pegs to the chequered line, then all the way round.', ev: 'lap', what: 'pindanMx', at: 'mxLap' },
        { text: 'Tell Nugget how it went.', ev: 'talk', npc: 'nugget', at: 'npc:nugget',
          line: "Upright the whole way round? Mostly? Close enough! That's a rider, that is. Here, the club puts in for first-timers." },
      ],
      reward: { cash: 'reward_firstRide', rep: 8 },
    },
    bushLoop: {
      name: 'The Spinifex Loop', giver: 'nugget', dirt: true, requires: ['firstRide'],
      brief: 'A single track through the spinifex, west of the motocross track. Follow the orange pegs all the way round.',
      offer: [
        "Track's fun, but the bush is what bikes are for. There's a trail out the back: the Spinifex Loop.",
        "Bit over a kilometre, orange pegs the whole way, one good hill. Ride it round and tell me you didn't grin.",
      ],
      steps: [
        { text: 'Ride out to the start of the Spinifex Loop, west of the track.', reach: 'spinifex', r: 14 },
        { text: 'Follow the orange pegs all the way round, back to where you started.', ev: 'lap', what: 'spinifex', at: 'trailLap' },
        { text: 'Tell Nugget about it.', ev: 'talk', npc: 'nugget', at: 'npc:nugget',
          line: "There it is! There's the grin. Take a bike touring with you and there's a trail like that behind every town." },
      ],
      reward: { cash: 'reward_spinifex', rep: 8 },
    },
    firstTow: {
      name: 'Hitch up', giver: 'jess', requires: ['morning'],
      brief: 'Jess has a little camper trailer you can borrow. Tow it to Paperbark Crossing, spend the night, and bring it back.',
      offer: [
        "Never towed? Perfect. That's the loan camper at the far end of the row along the front fence, the green Bandicoot. She follows like a puppy.",
        "Take her down the road to Paperbark Crossing, by the creek. Fold her out, cook some tea, get a good night's sleep and bring her back.",
        "There's water, gas and a bag of snags in the kitchen. Steady round the corners and you won't know she's there.",
      ],
      onStart: 'loanVan',
      steps: [
        { text: "Hitch up Jess's loan camper: pull up just in front of it, stop, and press Enter.", ev: 'hitchedVan', what: 'loan', at: 'loanVan' },
        { text: 'Tow it to Paperbark Crossing: back along the gravel to the creek. Take the corners wide and there is no hurry.', test: 'vanAtPaperbark', at: 'paperbark' },
        { text: 'Stop on the flat ground, then press Enter to set up camp.', ev: 'vanSet', at: 'myVan' },
        { text: 'Cook some tea: go up to the camper, press Enter and pick what goes in the pan.', ev: 'cooked', at: 'myVan' },
        { text: 'Turn in for the night: go up to the camper and press Enter.', ev: 'vanNight', at: 'myVan' },
        { text: 'Pack up, and tow the camper back to Pindan Caravan Park.', test: 'loanHome', at: 'vanpark' },
        { text: 'Tell Jess how it went.', ev: 'talk', npc: 'jess', at: 'npc:jess',
          line: "Look at you! Not a scratch on her. That's the whole secret: go slow, get the kettle on, watch the stars. If you want one for longer I hire them out, and there's a few for sale in the yard." },
      ],
      reward: { cash: 'reward_firstTow', rep: 10 },
    },
    greyNomads: {
      name: 'Tea with Col and Jean', giver: 'col', requires: ['firstTow'],
      brief: 'Col has done his shoulder. Back their pop-top onto site 5 for them, and stay for tea.',
      offer: [
        "You look handy. I've done me shoulder and she's booked onto site 5, over there by the fig. Would you back our van in for us?",
        "Take your time. Jean'll wave. Nobody's ever worked out what the waving means, so just go slow and look behind you.",
        "Then stop for tea! There's a barbecue in the camp kitchen and we've enough steak for a football team.",
      ],
      onStart: 'colVan',
      steps: [
        { text: "Hitch up Col and Jean's pop-top: pull up in front of it, stop, and press Enter.", ev: 'hitchedVan', what: 'col', at: 'colVan' },
        { text: 'Back it onto site 5: drive past the site, then reverse in. Steer the way you want the van to go. Line it up on the slab.', test: 'colOnSite', at: 'colSite' },
        { text: 'Unhitch: stop, and press Enter.', test: 'colParked', at: 'colSite' },
        { text: 'Cook tea for three on the barbecue in the camp kitchen: walk up to it and press Enter.', ev: 'cooked', what: 'kitchen', at: 'campKitchen' },
        { text: 'Join them at the fire: walk to the fire pit and press Enter.', ev: 'camp', where: 'park', at: 'parkFire' },
        { text: "Say g'day to Col in the morning.", ev: 'talk', npc: 'col', at: 'npc:col',
          line: "Morning! Four stars, Jean gave last night. That's the highest since Ironstone. Here, take this, and don't argue. We'll see you up the road." },
      ],
      reward: { cash: 'reward_greyNomads', rep: 12 },
    },
    threeCamps: {
      name: 'Three nights out', giver: 'jess', requires: ['firstTow'], anywhere: true,
      brief: 'Hire or buy a van and spend three nights in three different places.',
      offer: [
        "One night's a sleepover. Three nights in three places, that's touring.",
        "Take one of ours or buy your own, I don't mind. Somewhere with a view, somewhere by water, somewhere with nobody for a hundred k. The log's on the van's own panel.",
      ],
      steps: [
        { text: 'Get a van or camper: hire or buy one from Jess at Pindan Caravan Park.', test: 'hasVan', at: 'npc:jess' },
        { text: 'Spend three nights in it, at three different camps. The touring log counts them.', test: 'threeCamps' },
        { text: 'Show Jess the log.', ev: 'talk', npc: 'jess', at: 'npc:jess',
          line: "Three from three. You've got the look now: bit dusty, no idea what day it is. Welcome to the club." },
      ],
      reward: { cash: 'reward_threeCamps', rep: 20 },
    },
    openDay: {
      name: 'Open day', giver: 'bev',
      brief: "It's open day at Pindan Motorsport Ground: one run down the strip and one go in the mud pit, whatever you drive.",
      offer: [
        "G'day! Open day today, so it's free and nobody minds how you go. Shopping trolleys welcome.",
        "Have a run down the strip, then have a go in the mud. Everybody gets stuck in the mud, that's what it's for. Nev will pull you out.",
      ],
      steps: [
        { text: 'Drive on to the strip and line up. Stop on the line, wait for the green light, then go!', ev: 'comp', id: 'quarter', what: 'run', at: 'msLine' },
        { text: 'Now the mud pit: stop in front of the arch, then drive in and see how far you get.', ev: 'comp', id: 'mudBog', what: 'run', at: 'msBog' },
        { text: 'Go and tell Bev how it went.', ev: 'talk', npc: 'bev', at: 'npc:bev',
          line: "Ha! Look at the state of you. The wash bay's by the pit. You're on the boards now, so there's no getting out of it." },
      ],
      reward: { cash: 'reward_openDay', rep: 8 },
    },
    trialDay: {
      name: 'The slow way round', giver: 'bev', requires: ['openDay'],
      brief: 'Get all the way round the 4WD trial. Pegs and pulls only cost you seconds.',
      offer: [
        "Any goose can go fast in a straight line. The trial sorts out who can drive.",
        "Seven obstacles. Four-wheel drive, low range, tyres down a bit, and look where your wheels are going. Take all day if you like. If one beats you, press R: Nev lifts you past it, and it only costs twenty seconds.",
      ],
      steps: [
        { text: 'Finish the 4WD trial: stop at the start line, then go when you are ready.', ev: 'comp', id: 'pindanTrial', what: 'finish', at: 'msTrial' },
        { text: 'See Bev.', ev: 'talk', npc: 'bev', at: 'npc:bev',
          line: "All the way round and the doors still shut. That's proper driving, that." },
      ],
      reward: { cash: 'reward_trialDay', rep: 10 },
    },
    dashDay: {
      name: 'Round the Butte', giver: 'bev', requires: ['openDay'],
      brief: 'Race the locals round the Butte and come home in the first three.',
      offer: [
        "I've got three for the Dash and four spots on the grid. You see my problem.",
        "Roll up to the line past the strip and I'll call them over. Mind the first corner, it's further round than it looks.",
      ],
      steps: [
        { text: 'Drive to the Butte Dash grid, stop, and press Enter to line up.', ev: 'grid', what: 'butteDash', at: 'msDash' },
        { text: 'Finish in the first three. Lose, and you can line up again.', ev: 'podium', what: 'butteDash', at: 'msDash' },
        { text: 'See Bev for your share.', ev: 'talk', npc: 'bev', at: 'npc:bev',
          line: "Best finish we've had all month! Well, it was the only one. Good on you." },
      ],
      reward: { cash: 'reward_dashDay', rep: 12 },
    },
    shieldDay: {
      name: 'The Pindan Shield', giver: 'bev', requires: ['trialDay', 'dashDay'],
      brief: 'Points from five boards: the quarter, the mud pit, the trial, the Dash and Beer Hill. Get into the first three on the Shield.',
      offer: [
        "You've been on every bit of dirt I own. Time you had a proper crack at the Shield.",
        "Ten points for top of a board, down to one for eighth. The quarter, the mud, the trial, the Dash and Beer Hill all count. Get into the first three and your name goes on it. In paint, not chalk.",
      ],
      steps: [
        { text: 'Get into the first three on the Pindan Shield. The points are in your journal, under Comps.', test: 'shieldTop3' },
        { text: 'See Bev.', ev: 'talk', npc: 'bev', at: 'npc:bev',
          line: "Well, there it is. In paint. Don't touch it, it's still wet." },
      ],
      reward: { cash: 'reward_shield', rep: 25 },
    },
    raceDay: {
      name: 'Race day', giver: 'nugget', dirt: true, requires: ['firstRide'],
      brief: 'Line up under the start gate and race the locals. The Joey Cup on a borrowed bike counts.',
      offer: [
        "We're one short on the gate, and four bikes looks better than three. You in?",
        "Roll up under the gate at the end of the straight and I'll call the riders. When it drops, hold it flat to the first corner. Come home in the first three and there's something in it for you.",
      ],
      steps: [
        { text: 'Ride up to the start gate, stop, and press Enter to line up.', ev: 'grid', at: 'mxGate' },
        { text: 'Finish in the first three. Lose, and you can line up again.', ev: 'podium', at: 'mxGate' },
        { text: 'See Nugget for your share.', ev: 'talk', npc: 'nugget', at: 'npc:nugget',
          line: "You were flying! Well, some of the time you were falling with style. Good racing. Same again next week?" },
      ],
      reward: { cash: 'reward_mxRace', rep: 12 },
    },
    bikeHill: {
      name: 'Two wheels up Beer Hill', giver: 'nugget', dirt: true, requires: ['raceDay'],
      brief: 'Take a dirt bike of your own out to Beer Hill and ride it over the top.',
      offer: [
        "The four-wheel-drive mob reckon Beer Hill's theirs. Nobody's told the bikes.",
        "Soft sand eats knobbies. Fit a paddle tyre, hold it flat out before you touch the slope, and sit back. Put your name on that board.",
      ],
      steps: [
        { text: 'Get a bike of your own from Pindan Dirt Bikes.', test: 'hasBike', at: 'npc:nugget' },
        { text: 'Ride Beer Hill over the top on it. Load the bike on the rack to drive it out there.', ev: 'comp', id: 'beerHillBike', what: 'finish', at: 'bhTop' },
        { text: 'Bring the news back to Nugget.', ev: 'talk', npc: 'nugget', at: 'npc:nugget',
          line: "Over the top on two wheels! I'm putting a photo up in the shed. Next one's on you, but." },
      ],
      reward: { cash: 'reward_bikeHill', rep: 15 },
    },
    fryer: {
      name: 'Fish for the fryer', giver: 'shaz', requires: ['wetLine'], repeatable: true, limitHours: 30,
      brief: 'Fish and chips on the menu if somebody brings in fresh fish. Shaz pays above the counter price.',
      offer: [
        "Truckies keep asking for fish and chips. Bring me three kilos of fresh fish in your esky and I'll pay over the counter price.",
      ],
      steps: [
        { text: 'Get 3 kg of legal fish in the esky.', test: 'eskyKgAtLeast', value: 3, at: 'npc:robbo' },
        { text: 'Bring the fish to Shaz at the roadhouse.', ev: 'talk', npc: 'shaz', at: 'npc:shaz', hook: 'handFish', require: { test: 'eskyKgAtLeast', value: 3, fail: "That's not three kilos, love. Back to the beach." },
          line: "Lovely and fresh. The fryer's hot. Here you go, and some." },
      ],
      reward: { cash: 'reward_fryer', rep: 5 }, failText: 'The truckies had the steak instead.',
    },
  },

  // ---- Fishing (fishing.js). Every size, weight, legal length, bag limit and price is SIMULATED ----
  // habitats: surf (the beach gutters), rocks (under the lookout), creek (the ford creek), wreck (the
  // gutter by the wreck boiler); from a boat: flats (open sand), reef, ship (a wreck out deep), fad, deep. Weights 0-1 for each habitat and bait; when: multipliers by time of
  // day; range: m of line out where it feeds; len: cm; legal: cm; wa: kg = wa * (len/100)^3;
  // fight: pull per kg; runs/jumps: how often; dash: run speed; snag: busts you off in structure;
  // nibble: s of taps before it takes; selfHook: chance it hooks itself if you miss the strike;
  // thief: chance it steals the bait instead of taking; price: $ per kg at the counter.
  // look: colours and shape for the drawn catch card and the fish in the 3D world.
  fish: {
    whiting: { name: 'Sand whiting', habitats: { surf: 1, creek: 0.5, flats: 0.7 }, baits: { prawn: 1, squid: 0.4, pilchard: 0.2, lure: 0.1 }, when: { dawn: 1, day: 1.2, dusk: 1, night: 0.4 },
      range: [5, 35], len: [20, 42], legal: 25, bag: 20, wa: 9, fight: 1.3, runs: 0.4, jumps: 0, dash: 0.7, snag: 0, nibble: 2.4, selfHook: 0.1, price: 22, softMouth: 0.5,
      note: 'Shallow gutters close in. Prawn, a light touch, patience.', look: { body: '#d9cfae', back: '#b3a275', belly: '#f4f0e3', fin: '#e3c77a', depth: 0.2, tail: 'fork', pattern: 'plain' } },
    dart: { name: 'Swallowtail dart', habitats: { surf: 1 }, baits: { prawn: 0.8, pilchard: 0.7, lure: 0.5, squid: 0.4 }, when: { dawn: 1, day: 1.2, dusk: 1, night: 0.3 },
      range: [5, 40], len: [25, 50], legal: 0, bag: 10, wa: 15, fight: 2, runs: 0.8, jumps: 0, dash: 1, snag: 0, nibble: 0.6, selfHook: 0.2, price: 8, softMouth: 0.2,
      note: 'Feisty in the white water. Fun, not much on the plate.', look: { body: '#c9d3d6', back: '#8fa3ad', belly: '#f2f5f4', fin: '#2e2e2e', depth: 0.4, tail: 'swallow', pattern: 'spots' } },
    tailor: { name: 'Tailor', habitats: { surf: 1, rocks: 1 }, baits: { pilchard: 1, lure: 0.9, squid: 0.4, prawn: 0.15 }, when: { dawn: 1.8, day: 0.35, dusk: 1.8, night: 0.8 },
      range: [30, 100], len: [30, 75], legal: 30, bag: 8, wa: 11, fight: 1.6, runs: 1, jumps: 0.3, dash: 1.1, snag: 0, nibble: 0.2, selfHook: 0.3, price: 14, softMouth: 0.4,
      note: 'Hunts the gutter at the change of light. Long cast, pilchard or lure.', look: { body: '#9fb6b0', back: '#4f7f86', belly: '#e9efe9', fin: '#c7b26a', depth: 0.25, tail: 'fork', pattern: 'plain' } },
    mulloway: { name: 'Mulloway', habitats: { surf: 0.6, wreck: 1, creek: 0.15, ship: 0.5 }, baits: { squid: 1, pilchard: 0.8, lure: 0.5, prawn: 0.2 }, when: { dawn: 0.8, day: 0.2, dusk: 1.4, night: 1.8 },
      range: [45, 130], len: [50, 140], legal: 50, bag: 2, wa: 10, fight: 1, runs: 0.7, jumps: 0, dash: 1, snag: 0.3, nibble: 1.2, selfHook: 0.15, price: 18, softMouth: 1, rarity: 0.45,
      note: 'The ghost of the gutter. Deep water, after dark, fresh squid.', look: { body: '#bdb9ad', back: '#7f7a6a', belly: '#efece2', fin: '#8a7f70', depth: 0.26, tail: 'round', pattern: 'plain' } },
    threadfin: { name: 'Threadfin salmon', habitats: { creek: 1, surf: 0.5 }, baits: { prawn: 1, lure: 0.9, pilchard: 0.5, squid: 0.4 }, when: { dawn: 1.3, day: 0.8, dusk: 1.3, night: 1 },
      range: [10, 70], len: [40, 115], legal: 45, bag: 3, wa: 11, fight: 1.25, runs: 0.8, jumps: 0.2, dash: 1, snag: 0.2, nibble: 0.8, selfHook: 0.15, price: 20, softMouth: 0.7,
      note: 'Muddy edges and the creek. Prawn on the bottom.', look: { body: '#d1cfbe', back: '#8c8a76', belly: '#f3f1e6', fin: '#e0c77a', depth: 0.25, tail: 'fork', pattern: 'threads' } },
    barramundi: { name: 'Barramundi', habitats: { creek: 1, wreck: 0.15 }, baits: { lure: 1, prawn: 0.7, pilchard: 0.3, squid: 0.3 }, when: { dawn: 1.6, day: 0.5, dusk: 1.6, night: 1.2 },
      range: [5, 40], len: [45, 120], legal: 55, bag: 2, wa: 13, fight: 1.35, runs: 0.9, jumps: 0.9, dash: 1.1, snag: 0.7, nibble: 0.1, selfHook: 0.2, price: 26, rarity: 0.6,
      note: 'Sits on the snags. Lure kept moving at the change of light. Jumps: ease off.', look: { body: '#c3c6b8', back: '#5b6b58', belly: '#f1efe6', fin: '#7b7b62', depth: 0.3, tail: 'round', pattern: 'plain' } },
    jack: { name: 'Mangrove jack', habitats: { creek: 0.7, wreck: 0.9, rocks: 0.3 }, baits: { lure: 1, squid: 0.8, pilchard: 0.6, prawn: 0.5 }, when: { dawn: 1.2, day: 0.7, dusk: 1.4, night: 1.3 },
      range: [5, 40], len: [30, 65], legal: 35, bag: 5, wa: 19, fight: 2.6, runs: 1.3, jumps: 0, dash: 1.3, snag: 1, nibble: 0.1, selfHook: 0.3, price: 24,
      note: 'Hits hard and runs for the timber. High drag or lose it.', look: { body: '#b9563a', back: '#7a2f1f', belly: '#d98f6b', fin: '#a04a32', depth: 0.36, tail: 'round', pattern: 'plain' } },
    bream: { name: 'Pikey bream', habitats: { creek: 1, rocks: 0.3, wreck: 0.3 }, baits: { prawn: 1, squid: 0.5, pilchard: 0.4, lure: 0.4 }, when: { dawn: 1, day: 1, dusk: 1.1, night: 0.8 },
      range: [3, 30], len: [20, 42], legal: 25, bag: 10, wa: 18, fight: 1.6, runs: 0.6, jumps: 0, dash: 0.8, snag: 0.5, nibble: 2, selfHook: 0.1, price: 18,
      note: 'Picks at bait around snags and rock. Strike on the real take.', look: { body: '#a8a8a0', back: '#4f514c', belly: '#dcdcd4', fin: '#3f3f3a', depth: 0.42, tail: 'fork', pattern: 'plain' } },
    trevally: { name: 'Golden trevally', habitats: { surf: 0.5, rocks: 0.7, wreck: 0.8, flats: 0.6, reef: 0.5, ship: 0.6 }, baits: { lure: 1, squid: 0.7, pilchard: 0.6, prawn: 0.3 }, when: { dawn: 1.2, day: 1, dusk: 1.2, night: 0.4 },
      range: [20, 80], len: [40, 100], legal: 0, bag: 10, wa: 18, fight: 1.9, runs: 1.2, jumps: 0, dash: 1.2, snag: 0.2, nibble: 0.1, selfHook: 0.4, price: 12,
      note: 'Gold flash and a long first run. Structure and lures.', look: { body: '#e3c35a', back: '#9d8a3e', belly: '#f3e7b0', fin: '#e8b52f', depth: 0.42, tail: 'fork', pattern: 'bars' } },
    queenfish: { name: 'Queenfish', habitats: { rocks: 1, surf: 0.6, flats: 0.6, reef: 0.2 }, baits: { lure: 1, pilchard: 0.6, squid: 0.3 }, when: { dawn: 1.3, day: 1, dusk: 1.3, night: 0.2 },
      range: [30, 100], len: [50, 115], legal: 0, bag: 4, wa: 8.2, fight: 1.4, runs: 1.1, jumps: 1, dash: 1.4, snag: 0, nibble: 0.1, selfHook: 0.3, price: 9, softMouth: 0.5,
      note: 'Leaps clear of the water. Fast lures off the rocks.', look: { body: '#d6dde0', back: '#5b7f95', belly: '#f5f6f2', fin: '#d9c46a', depth: 0.3, tail: 'fork', pattern: 'spots' } },
    flathead: { name: 'Bar-tailed flathead', habitats: { creek: 0.7, surf: 0.5, flats: 0.5 }, baits: { lure: 0.9, prawn: 0.8, pilchard: 0.6, squid: 0.5 }, when: { dawn: 0.9, day: 1.2, dusk: 0.9, night: 0.4 },
      range: [3, 30], len: [30, 70], legal: 30, bag: 10, wa: 9, fight: 0.8, runs: 0.4, jumps: 0, dash: 0.6, snag: 0.1, nibble: 0.6, selfHook: 0.2, price: 20,
      note: 'Lies in the sand close in. Bounce a lure along the bottom.', look: { body: '#a8916f', back: '#6d5b42', belly: '#efe6d2', fin: '#c27b3a', depth: 0.16, tail: 'round', pattern: 'bars' } },
    mackerel: { name: 'Spanish mackerel', habitats: { rocks: 0.6, reef: 1.6, fad: 2.4, ship: 2, deep: 1.2 }, baits: { lure: 1, pilchard: 0.7 }, when: { dawn: 1.5, day: 0.8, dusk: 1.3, night: 0.1 },
      range: [60, 130], len: [70, 150], legal: 90, bag: 2, wa: 8, fight: 1.55, runs: 1.4, jumps: 0.1, dash: 1.6, snag: 0, nibble: 0, selfHook: 0.5, price: 22, rarity: 0.25,
      note: 'Rare off the rocks. From a boat, troll a lure past the reef edge or a FAD at first light.', look: { body: '#c7d0d6', back: '#3c5d78', belly: '#f2f4f2', fin: '#5a6c7a', depth: 0.18, tail: 'lunate', pattern: 'bars' } },
    shark: { name: 'Bronze whaler', habitats: { surf: 0.5, wreck: 0.5, reef: 0.6, ship: 0.8, deep: 0.5 }, baits: { pilchard: 1, squid: 0.6 }, when: { dawn: 0.8, day: 0.4, dusk: 1.2, night: 1.8 },
      range: [50, 130], len: [110, 240], legal: 0, wa: 8.5, fight: 0.9, runs: 1, jumps: 0, dash: 1.2, snag: 0, nibble: 0.4, selfHook: 0.5, price: 0, rarity: 0.18,
      release: true, releaseWhy: 'A shark: photo, then back in the water.', note: 'Big, brown and not for the esky. Strong line and a light drag.',
      look: { body: '#8f8f7a', back: '#6e6a54', belly: '#e8e6dc', fin: '#6e6a54', depth: 0.2, tail: 'shark', pattern: 'plain' } },
    toadfish: { name: 'Toadfish', habitats: { surf: 0.5, creek: 0.8, rocks: 0.3, wreck: 0.3, flats: 0.4 }, baits: { prawn: 1, squid: 0.8, pilchard: 0.7, lure: 0.1 }, when: { dawn: 1, day: 1.1, dusk: 1, night: 1 },
      range: [0, 999], len: [12, 24], legal: 0, wa: 31, fight: 0.5, runs: 0.2, jumps: 0, dash: 0.5, snag: 0, nibble: 1.5, selfHook: 0.3, price: 0, thief: 0.55,
      release: true, releaseWhy: 'Toadfish are poisonous: back it goes.', note: 'Bait thief. Everyone catches one.',
      look: { body: '#c9c08a', back: '#5a5a3a', belly: '#f2efe0', fin: '#9a9363', depth: 0.42, tail: 'round', pattern: 'spots' } },
    // ---- from a boat (marine.js). range is for casting off the shore: over the side of a boat it does not count
    stripey: { name: 'Stripey snapper', habitats: { flats: 1, reef: 0.9 }, baits: { prawn: 1, squid: 1, pilchard: 0.8, lure: 0.5 }, when: { dawn: 1.1, day: 1.2, dusk: 1.1, night: 0.7 },
      range: [5, 60], len: [20, 40], legal: 0, bag: 30, wa: 19, fight: 1.7, runs: 0.5, jumps: 0, dash: 0.8, snag: 0.1, nibble: 0.8, selfHook: 0.35, price: 12,
      note: 'Always hungry. Any bait on any bit of bottom.', look: { body: '#d9c56a', back: '#8a6d2c', belly: '#f6efcf', fin: '#e2b13c', depth: 0.42, tail: 'fork', pattern: 'bars' } },
    trout: { name: 'Coral trout', habitats: { reef: 1, ship: 0.4 }, baits: { pilchard: 1, lure: 0.9, squid: 0.6, prawn: 0.3 }, when: { dawn: 1.5, day: 1, dusk: 1.4, night: 0.3 },
      range: [20, 80], len: [35, 85], legal: 45, bag: 2, wa: 14.5, fight: 1.8, runs: 1.1, jumps: 0, dash: 1.2, snag: 0.8, nibble: 0.1, selfHook: 0.25, price: 45,
      note: 'Hits once, then bolts for its cave. Lock the drag and turn it.', look: { body: '#c8472f', back: '#8c2a1c', belly: '#eaa58c', fin: '#b23a26', depth: 0.3, tail: 'round', pattern: 'spots' } },
    spangled: { name: 'Spangled emperor', habitats: { reef: 1, flats: 0.6 }, baits: { squid: 1, prawn: 0.9, pilchard: 0.8, lure: 0.5 }, when: { dawn: 1.1, day: 0.8, dusk: 1.4, night: 1.5 },
      range: [15, 80], len: [35, 80], legal: 41, bag: 3, wa: 16, fight: 1.9, runs: 1, jumps: 0, dash: 1.1, snag: 0.5, nibble: 0.8, selfHook: 0.2, price: 24, softMouth: 0.1,
      note: 'Feeds along the sand beside the reef, best after dark.', look: { body: '#d9c890', back: '#8c8a5a', belly: '#f6f0d8', fin: '#6fa8c0', depth: 0.38, tail: 'fork', pattern: 'spots' } },
    emperor: { name: 'Red emperor', habitats: { reef: 0.35, ship: 0.9, deep: 0.5 }, baits: { squid: 1, pilchard: 0.9, prawn: 0.5, lure: 0.3 }, when: { dawn: 1.2, day: 0.9, dusk: 1.3, night: 1 },
      range: [30, 90], len: [40, 90], legal: 41, bag: 2, wa: 18, fight: 1.7, runs: 0.9, jumps: 0, dash: 1, snag: 0.4, nibble: 0.6, selfHook: 0.2, price: 38, rarity: 0.8,
      note: 'Deep water, a big bait on the bottom. The best eating out here.', look: { body: '#d9483a', back: '#a42c26', belly: '#f3b9a6', fin: '#c8352c', depth: 0.42, tail: 'fork', pattern: 'bars' } },
    rankin: { name: 'Rankin cod', habitats: { reef: 0.5, ship: 0.8, deep: 0.3 }, baits: { squid: 1, pilchard: 1, lure: 0.6, prawn: 0.4 }, when: { dawn: 1.1, day: 1, dusk: 1.1, night: 0.6 },
      range: [30, 90], len: [40, 95], legal: 45, bag: 2, wa: 15, fight: 1.4, runs: 0.6, jumps: 0, dash: 0.9, snag: 0.7, nibble: 0.2, selfHook: 0.3, price: 30,
      note: 'All mouth. Sits tight to the bottom, so get it up off it quickly.', look: { body: '#7a5a44', back: '#4a3428', belly: '#cdb59c', fin: '#5a4234', depth: 0.32, tail: 'round', pattern: 'spots' } },
    giant: { name: 'Giant trevally', habitats: { reef: 0.6, ship: 0.6 }, baits: { lure: 1, pilchard: 0.5, squid: 0.3 }, when: { dawn: 1.5, day: 0.7, dusk: 1.5, night: 0.3 },
      range: [30, 90], len: [60, 145], legal: 0, bag: 2, wa: 18.5, fight: 1.15, runs: 1.4, jumps: 0, dash: 1.5, snag: 0.5, nibble: 0, selfHook: 0.5, price: 6, rarity: 0.4,
      note: 'The reef bully. Bring the heavy rod, and hang on.', look: { body: '#b9bfbf', back: '#4e5a5e', belly: '#e9ebe6', fin: '#3a4246', depth: 0.42, tail: 'fork', pattern: 'plain' } },
    cobia: { name: 'Cobia', habitats: { ship: 0.7, fad: 0.5, reef: 0.15 }, baits: { squid: 1, pilchard: 0.9, lure: 0.8 }, when: { dawn: 1.1, day: 1, dusk: 1.1, night: 0.4 },
      range: [30, 90], len: [70, 150], legal: 0, bag: 2, wa: 9, fight: 1.4, runs: 0.9, jumps: 0.1, dash: 1.1, snag: 0.3, nibble: 0.1, selfHook: 0.4, price: 20, rarity: 0.5,
      note: 'Follows big shapes: wrecks, buoys, sharks. Looks like a shark itself.', look: { body: '#5a4a3e', back: '#33291f', belly: '#e9e2d2', fin: '#2c241c', depth: 0.2, tail: 'lunate', pattern: 'plain' } },
    mahi: { name: 'Mahi mahi', habitats: { fad: 3, deep: 0.25 }, baits: { lure: 1, pilchard: 1, squid: 0.8 }, when: { dawn: 1.2, day: 1.2, dusk: 1, night: 0.2 },
      range: [30, 90], len: [50, 130], legal: 50, bag: 3, wa: 7.5, fight: 1.7, runs: 1.1, jumps: 1, dash: 1.4, snag: 0, nibble: 0, selfHook: 0.5, price: 26, softMouth: 0.3,
      note: 'Lives under the FADs. Gold and green, and never still. Jumps: ease off.', look: { body: '#d8c23a', back: '#1f8a6a', belly: '#f3e79a', fin: '#1a6ea0', depth: 0.28, tail: 'lunate', pattern: 'spots' } },
    longtail: { name: 'Longtail tuna', habitats: { deep: 0.9, fad: 0.7, flats: 0.12 }, baits: { lure: 1, pilchard: 0.7 }, when: { dawn: 1.5, day: 0.8, dusk: 1.2, night: 0.1 },
      range: [40, 90], len: [55, 115], legal: 0, bag: 3, wa: 13, fight: 1.75, runs: 1.6, jumps: 0, dash: 1.7, snag: 0, nibble: 0, selfHook: 0.5, price: 18, rarity: 0.6,
      note: 'Pure speed. Troll fast, and let the first run go.', look: { body: '#c3ccd4', back: '#1f3550', belly: '#f2f4f5', fin: '#d9b93a', depth: 0.26, tail: 'lunate', pattern: 'plain' } },
    wahoo: { name: 'Wahoo', habitats: { deep: 0.6, fad: 0.7 }, baits: { lure: 1, pilchard: 0.4 }, when: { dawn: 1.4, day: 0.9, dusk: 1.1, night: 0.1 },
      range: [40, 90], len: [80, 170], legal: 0, bag: 1, wa: 6, fight: 1.5, runs: 1.7, jumps: 0.1, dash: 1.8, snag: 0, nibble: 0, selfHook: 0.5, price: 22, rarity: 0.35,
      note: 'The fastest run in the sea. A trolled lure, way out wide.', look: { body: '#aebccb', back: '#1c3f66', belly: '#eef1f3', fin: '#2a4766', depth: 0.17, tail: 'lunate', pattern: 'bars' } },
    sailfish: { name: 'Sailfish', habitats: { deep: 0.6, fad: 0.35 }, baits: { lure: 1, pilchard: 0.6 }, when: { dawn: 1, day: 1.2, dusk: 0.8, night: 0 },
      range: [40, 90], len: [150, 260], legal: 0, bag: 1, wa: 3, fight: 0.95, runs: 1.6, jumps: 1.4, dash: 1.7, snag: 0, nibble: 0, selfHook: 0.35, price: 0, rarity: 0.25,
      release: true, releaseWhy: 'A sailfish: a photo beside the boat, then away it goes.', note: 'The one people cross the country for. Trolled lures in deep water. Always let go.',
      look: { body: '#6f8fae', back: '#17304f', belly: '#e6ebee', fin: '#23408a', depth: 0.17, tail: 'lunate', pattern: 'bars' } },
  },
  // Bait and lures: what you put on the hook. pack: how many a purchase gives; price: a config key.
  // lure: bites come while you wind it in, and it comes back unless a fish busts you off.
  baits: {
    pilchard: { name: 'Pilchards', short: 'Pilchard', pack: 6, price: 'price_pilchard', scent: 1.15 },
    squid: { name: 'Squid', short: 'Squid', pack: 4, price: 'price_squid', scent: 1.05 },
    prawn: { name: 'Prawns', short: 'Prawn', pack: 8, price: 'price_prawn', scent: 1 },
    lure: { name: 'Soft plastic lures', short: 'Lure', pack: 1, price: 'price_lure', lure: true },
  },
  // Rods: lineKg is the breaking strain; castMax the longest cast in m; spool the line on the reel.
  rods: {
    starter: { name: 'Old surf rod', lineKg: 8, castMax: 75, spool: 170, reelMul: 1 },
    heavy: { name: 'Long-cast surf rod', lineKg: 15, castMax: 110, spool: 280, reelMul: 1.25, price: 'price_heavyRod' },
  },

  // ---- Competitions (comps.js) ------------------------------------------------------------------
  // A comp is a course laid out in the world (World.COURSES[course]) and the rules and board here.
  // kind 'climb' ranks a run that fails by how high up the course it got; 'sprint' by how far along.
  // first: paid the first time you finish (cash names a config key); record: the first time you top
  // the board. The locals are fictional and every time and rig on their board is SIMULATED.
  comps: {
    beerHill: {
      name: 'Beer Hill', kind: 'climb', course: 'beerHill', sign: 'BEER HILL',
      blurb: 'The big sandhill off the beach track. Stop in the start box at the bottom of the run-up, then give it everything: the clock runs from the start line to the flags on the lip.',
      rules: 'One at a time. Stay between the pegs. Stall, slide back or leave the lane and the run is over, but your best height still goes on the board.',
      first: { cash: 'reward_beerHillTop', rep: 10 },
      record: { rep: 'repBeerHillRecord', title: 'King of Beer Hill' },
      locals: [
        { name: 'Smithy', rig: 'tube buggy, big V8', time: 7.6 },
        { name: 'Dazza', rig: 'diesel-swapped wagon on 33s', time: 8.4 },
        { name: 'Kev', rig: 'long-travel tray-back', time: 9.7 },
        { name: 'Jacko', rig: 'turbo ute on 35s', time: 11.2 },
        { name: 'Shaz', rig: 'roadhouse ute, stock', time: 13.4 },
        { name: 'Macca', rig: 'stock wagon, 26 psi', frac: 0.57 },
        { name: 'Finn', rig: 'hired campervan', frac: 0.21 },
      ],
    },
    // On two wheels up the same hill: bike: true makes it a comp for whatever you are riding.
    beerHillBike: {
      name: 'Beer Hill on a bike', kind: 'climb', course: 'beerHill', bike: true,
      blurb: 'The same sandhill on two wheels. Ride up to the start box, stop, and give it everything.',
      rules: 'Stop in the start box and the clock runs from the line to the flags on the lip. Fall off or leave the lane and the run is over, but your best height still counts.',
      first: { cash: 'reward_beerHillTop', rep: 8 },
      record: { rep: 'repBeerHillRecord', title: 'Queen or King of the Sandhill' },
      locals: [
        { name: 'Smithy', rig: 'MX 450, race engine, paddle', time: 4.72 },
        { name: 'Jacko', rig: 'MX 125, paddle tyre', time: 5.9 },
        { name: 'Shaz', rig: 'Trail 230, race engine, paddle', time: 6.75 },
        { name: 'Macca', rig: 'Joey 110, for a bet', frac: 0.46 },
      ],
    },
    // Laps (comps.js lapStep, dirt.js): circuit is one of CATALOGUE.circuits; bikes: who it is for (left out: everyone);
    // laps: a race of that many against racers (name, bike, skill 0..1, which figure and colours). Times are SIMULATED.
    mxOpen: {
      name: 'Pindan Open', kind: 'lap', circuit: 'pindanMx', bikes: ['trail', 'mx125', 'mx450'], sub: 'ONE LAP  .  BIG BIKES', laps: 'mxLaps',
      blurb: 'The big bikes on the motocross track. Cross the chequered line for a flying lap, or stop at the start gate to race.',
      rules: 'A lap counts when you ride all of it. Leave the track and come back on where you left it. Races start when the gate drops.',
      first: { cash: 'reward_mxLap', rep: 5 }, record: { rep: 'repMxWin', title: 'Fastest in the Dirt' },
      locals: [{ name: 'Smithy', rig: 'MX 450, race engine', time: 48.71 }, { name: 'Jacko', rig: 'MX 125, race pipe', time: 52.36 }, { name: 'Shaz', rig: 'MX 450', time: 55.9 }, { name: 'Macca', rig: 'Trail 230', time: 59.48 }, { name: 'Kev', rig: 'Trail 230, tools and all', time: 66.2 }],
      racers: [{ name: 'Smithy', bike: 'mx450', skill: 0.84, rig: 'kev', shell: '#e0562a', num: 1 }, { name: 'Jacko', bike: 'mx125', skill: 0.66, rig: 'player', shell: '#1f6fb8', num: 23 }, { name: 'Macca', bike: 'trail', skill: 0.46, rig: 'robbo', shell: '#e8b322', num: 88 }],
    },
    joeyCup: {
      name: 'Joey Cup', kind: 'lap', circuit: 'pindanMx', bikes: ['joey'], sub: 'ONE LAP  .  JOEY 110S ONLY', laps: 'mxLapsJunior', junior: true,
      blurb: 'Everybody on the smallest bike in the shed. A good place to start, and the closest racing of the lot.',
      rules: 'A lap counts when you ride all of it. Leave the track and come back on where you left it. Races start when the gate drops.',
      first: { cash: 'reward_mxLap', rep: 4 }, record: { rep: 'repMxWin', title: 'Joey Cup Champion' },
      locals: [{ name: 'Shaz', rig: 'Joey 110', time: 60.85 }, { name: 'Kev', rig: 'Joey 110, knees out', time: 65.73 }, { name: 'Macca', rig: 'Joey 110', time: 71.45 }, { name: 'Robbo', rig: 'Joey 110, in thongs', time: 79.3 }],
      racers: [{ name: 'Shaz', bike: 'joey', skill: 0.42, rig: 'kev', shell: '#d9342b', num: 4 }, { name: 'Jacko', bike: 'joey', skill: 0.3, rig: 'player', shell: '#1f6fb8', num: 23 }, { name: 'Macca', bike: 'joey', skill: 0.18, rig: 'robbo', shell: '#e8b322', num: 88 }],
    },
    spinifex: {
      name: 'Spinifex Loop', kind: 'lap', circuit: 'spinifex', sub: 'ONE LAP OF THE BUSH TRAIL',
      blurb: 'A bush single track, a bit over a kilometre round. Start at the sign west of the motocross track and follow the orange pegs.',
      rules: 'All the way round from the sign, any bike. Lose the trail and pick it up where you left it.',
      first: { cash: 'reward_mxLap', rep: 5 }, record: { rep: 'repMxWin', title: 'Bush Champion' },
      locals: [{ name: 'Smithy', rig: 'MX 450', time: 80.1 }, { name: 'Jacko', rig: 'MX 125', time: 84.4 }, { name: 'Kev', rig: 'Trail 230', time: 90.7 }, { name: 'Shaz', rig: 'Joey 110', time: 103.2 }],
    },
    // Pindan Motorsport Ground (sport.js, sportkit.js, motorsport.js). car: true keeps a lap comp off the bikes. The locals turn up in
    // what sportRigs says. Every time and distance here is SIMULATED, set against measured runs of the game's own vehicles.
    quarter: {
      name: 'Pindan Quarter', kind: 'drag', course: 'quarter', sub: 'STANDING QUARTER MILE  .  402 METRES',
      blurb: 'Two lanes, one set of lights, a quarter of a mile. Beat the local beside you and the next one up lines up.',
      rules: 'Stop on the line and hold still. Three ambers count down; go on the green. Leave early and it is a red light: you lose the heat, but the time still counts.',
      first: { cash: 'reward_sportFirst', rep: 5 }, record: { rep: 'repSportWin', title: 'Quickest in the Quarter' },
      locals: [{ name: 'Smithy', rig: 'tube buggy, big V8', time: 15.24 }, { name: 'Jacko', rig: 'turbo ute on 33s', time: 16.31 }, { name: 'Dazza', rig: 'diesel-swapped wagon', time: 17.38 }, { name: 'Kev', rig: 'tray-back, tools out', time: 18.36 }, { name: 'Macca', rig: 'stock wagon', time: 19.42 }, { name: 'Shaz', rig: 'roadhouse ute, stock', time: 20.65 }, { name: 'Finn', rig: 'hired campervan', time: 24.6 }],
    },
    mudBog: {
      name: 'Pindan Mud Pit', kind: 'sprint', course: 'mudBog', sub: '62 METRES OF IT  .  FURTHEST WINS',
      blurb: 'Sixty-two metres of mud that gets deeper as you go. Most people stop half way. Nev pulls everybody out for nothing.',
      rules: 'Stop in the box behind the arch, then drive in and keep going. Where you stop is your mark; get out the far end and it goes on time. Soft tyres, four-wheel drive and wheel speed get you there.',
      first: { cash: 'reward_mudOut', rep: 10 }, record: { rep: 'repSportWin', title: 'Boss of the Bog' },
      locals: [{ name: 'Smithy', rig: 'tube buggy, big V8', time: 8.12 }, { name: 'Nev', rig: 'his old grey tractor', time: 21.4 }, { name: 'Jacko', rig: 'turbo ute on 33s, 18 psi', frac: 0.79 }, { name: 'Dazza', rig: 'diesel-swapped wagon', frac: 0.66 }, { name: 'Kev', rig: 'tray-back, 20 psi', frac: 0.56 }, { name: 'Shaz', rig: 'roadhouse ute, stock', frac: 0.46 }, { name: 'Macca', rig: 'stock wagon, 36 psi', frac: 0.38 }, { name: 'Finn', rig: 'hired campervan', frac: 0.07 }],
    },
    pindanTrial: {
      name: 'Pindan 4WD Trial', kind: 'trial', circuit: 'pindanTrial', sub: 'SEVEN OBSTACLES  .  TIME PLUS PENALTIES',
      blurb: 'Seven obstacles, once round. It is about where you put your wheels, not how fast you get there.',
      rules: 'Stop at the start line, then go when you like. Keep between the red and white pegs: five seconds for each one you knock down, twenty for a pull on the winch or for being lifted past an obstacle (R).',
      first: { cash: 'reward_trial', rep: 8 }, record: { rep: 'repSportWin', title: 'Master of the Trial' },
      locals: [{ name: 'Dazza', rig: 'diesel-swapped wagon', time: 64.2 }, { name: 'Kev', rig: 'tray-back, low range', time: 72.8 }, { name: 'Smithy', rig: 'tube buggy, nine pegs', time: 81.4 }, { name: 'Macca', rig: 'stock wagon', time: 93.6 }, { name: 'Shaz', rig: 'roadhouse ute, stock', time: 108.3 }, { name: 'Jacko', rig: 'turbo ute, in a hurry', time: 121.9 }, { name: 'Finn', rig: 'hired campervan', frac: 0.09 }],
    },
    butteDash: {
      name: 'Butte Dash', kind: 'lap', circuit: 'butteDash', car: true, sub: 'ONE LAP  .  1.7 KM OF DIRT', laps: 'raceLaps',
      blurb: 'Off-road racing: a dirt circuit round the Butte with whoops, jumps and long slides. Four on the grid.',
      rules: 'Stop on the grid and line up to race, or cross the line any time for a flying lap. Leave the track and come back on where you left it.',
      first: { cash: 'reward_sportFirst', rep: 6 }, record: { rep: 'repSportWin', title: 'King or Queen of the Butte' },
      locals: [{ name: 'Smithy', rig: 'tube buggy, big V8', time: 84.3 }, { name: 'Jacko', rig: 'turbo ute on 33s', time: 91.7 }, { name: 'Dazza', rig: 'diesel-swapped wagon', time: 98.4 }, { name: 'Kev', rig: 'tray-back', time: 105.9 }, { name: 'Shaz', rig: 'roadhouse ute, stock', time: 113.2 }, { name: 'Macca', rig: 'stock wagon', time: 121.5 }],
      racers: [{ name: 'Jacko', skill: 0.5, top: 35, acc: 3.1 }, { name: 'Dazza', skill: 0.38, top: 33, acc: 2.8 }, { name: 'Shaz', skill: 0.24, top: 31, acc: 2.5 }],
    },
  },

  // What each local brings to Pindan Motorsport Ground: one of vehicles with a build and a paint, or something drawn for them (draw).
  sportRigs: {
    Finn: { draw: 'van' }, Shaz: { v: 'banjo', paint: '#f2f0ea' }, Macca: { v: 'brumby', paint: '#c9b48a' }, Kev: { v: 'banjo', paint: '#3f5f3a', lift: true }, Dazza: { v: 'brumby', paint: '#b8562c', tyres: 'at33', lift: true, snorkel: true },
    Jacko: { v: 'kestrel', paint: '#2a4f6e', tyres: 'at33', lift: true }, Smithy: { draw: 'buggy' }, Nev: { draw: 'tractor' },
  },
  // The boards that count for the Pindan Shield, and take turns to be the day's meet.
  shield: ['quarter', 'mudBog', 'pindanTrial', 'butteDash', 'beerHill'],

  // ---- Boats (boats.js floats them, hulls.js draws them, marine.js is the marina and the helm) ----------------------
  // Fictional boats and engines; every size, weight, speed and price is SIMULATED.
  // len, beam, depth (keel to gunwale) in m; mass of the bare hull in kg; deadrise: how steep the V is; windage: m2 of
  // side for the wind to push; topKn: flat out with the engine it comes with; box: kg the ice box holds.
  boats: {
    tin: { name: 'Mudlark 4.2', kind: 'Aluminium tinny', draw: 'tinny', len: 4.2, beam: 1.85, depth: 0.62, mass: 165, deadrise: 0.12, windage: 1.6, engine: 'mako30', engines: ['mako15', 'mako30', 'mako40'], tank: 25, topKn: 23, box: 30, price: 8900,
      colours: ['#2f7f6b', '#c4502e', '#1d6fa5', '#d9a11f'], blurb: 'Goes anywhere there is a foot of water. Tows behind anything. Keep it close in when it blows.' },
    con: { name: 'Salt Runner 5.9', kind: 'Centre console', draw: 'console', len: 5.9, beam: 2.3, depth: 0.95, mass: 950, deadrise: 0.3, windage: 4, engine: 'mako150', engines: ['mako115', 'mako150', 'mako200'], tank: 150, topKn: 37, box: 80, price: 62000,
      colours: ['#1d6fa5', '#1f2a33', '#2f7f6b', '#c23b2e'], blurb: 'Fish it from any side. Quick, dry enough, and happy out at the FADs on a good day.' },
    cab: { name: 'Pelican 7.6 Offshore', kind: 'Cabin boat', draw: 'cabin', len: 7.6, beam: 2.5, depth: 1.15, mass: 2250, deadrise: 0.33, windage: 9, engine: 'mako300', engines: ['mako200', 'mako300', 'mako350'], tank: 380, topKn: 38, box: 160, price: 148000,
      colours: ['#c4502e', '#23415f', '#3b4a42', '#8a1f2a'], blurb: 'Big shoulders, a cabin to get out of the wind, and the range to go wide. Wants a proper tow rig.' },
  },
  // hp at the propeller; kg; idle and redline rpm; lph flat out and idleLph ticking over.
  boatEngines: {
    mako15: { name: 'Mako 15', hp: 15, kg: 48, idle: 900, redline: 5800, lph: 6, idleLph: 0.6, price: 3200 },
    mako30: { name: 'Mako 30', hp: 30, kg: 62, idle: 850, redline: 5800, lph: 11, idleLph: 0.8, price: 5200 },
    mako40: { name: 'Mako 40', hp: 40, kg: 96, idle: 800, redline: 6000, lph: 14.5, idleLph: 0.9, price: 7400 },
    mako115: { name: 'Mako 115', hp: 115, kg: 165, idle: 700, redline: 6000, lph: 40, idleLph: 1.6, price: 16500 },
    mako150: { name: 'Mako 150', hp: 150, kg: 220, idle: 650, redline: 5800, lph: 52, idleLph: 2, price: 21000 },
    mako200: { name: 'Mako 200', hp: 200, kg: 230, idle: 650, redline: 6000, lph: 68, idleLph: 2.4, price: 28500 },
    mako300: { name: 'Mako 300', hp: 300, kg: 290, idle: 650, redline: 6000, lph: 98, idleLph: 3, price: 41000 },
    mako350: { name: 'Mako 350', hp: 350, kg: 305, idle: 650, redline: 6200, lph: 114, idleLph: 3.4, price: 49000 },
  },
  // What Trev bolts on. Each one does something and shows on the boat.
  boatOpts: {
    sounder: { name: 'Fish-finder', price: 1450, kg: 3, fx: 'Shows the bottom, reef and fish under you.' },
    holders: { name: 'Rod holders', price: 380, kg: 4, fx: 'Trolled lures hook up more often.' },
    box: { name: 'Big ice box', price: 690, kg: 22, fx: 'Doubles the fish you can bring home.' },
    lights: { name: 'Light bar', price: 520, kg: 5, fx: 'Lights the water ahead at night (H).', not: ['tin'] },
  },
  // ---- Caravans and camper trailers (vans.js, vankit.js). All fictional; every weight, price and figure is simulated ----------
  // len, beam, h: the body in m, closed up; bar: the drawbar, body to ball; axles; tare: kg empty; atm: kg it may weigh loaded;
  // ball: kg on the tow ball as built; gear: x tune.vanGearKg of your things; water L, ah battery, solar W; fridge: kg of fish it
  // keeps; tough 0..1: how much rough road it takes; cda: m2 of wind; setup, pack: minutes; warmth: how good a night you get in it.
  vans: {
    bandicoot: { name: 'Bandicoot Soft-floor', kind: 'Camper trailer', draw: 'camper', len: 2.25, beam: 1.85, h: 1.32, bar: 1.65, axles: 1, tare: 950, atm: 1500, ball: 95, gear: 0.7, water: 80, ah: 100, solar: 0, fridge: 20, beds: 2, tough: 0.88, cda: 1.2, setup: 25, pack: 35, warmth: 0.7, price: 13900, hire: 75,
      colours: ['#4f6b4a', '#c4502e', '#38424c', '#c2a36a'], blurb: 'Tows behind anything and goes anywhere the wagon does. Folds out into a canvas room with the kitchen on the tailgate.' },
    quokka: { name: 'Quokka 15 Pop-top', kind: 'Pop-top van', draw: 'pop', len: 4.6, beam: 2.2, h: 2.2, bar: 1.4, axles: 1, tare: 1450, atm: 1950, ball: 150, gear: 1, water: 95, ah: 100, solar: 160, fridge: 30, beds: 2, tough: 0.42, cda: 3.6, setup: 14, pack: 16, warmth: 0.9, price: 28900, hire: 120,
      colours: ['#3f7f8f', '#c98a2e', '#a8433a', '#5a6f4a'], blurb: 'Roof down on the road, roof up in camp. Light enough for the old wagon and happy anywhere with a proper road to it.' },
    wombat: { name: 'Wombat 18', kind: 'Family caravan', draw: 'van', len: 5.6, beam: 2.4, h: 2.55, bar: 1.5, axles: 2, tare: 1920, atm: 2490, ball: 210, gear: 1.4, water: 160, ah: 150, solar: 300, fridge: 45, beds: 4, tough: 0.34, cda: 5.2, setup: 12, pack: 14, warmth: 1, price: 52900, hire: 165,
      colours: ['#2f5f8f', '#7a4a7f', '#b8711c', '#3b6b52'], blurb: 'Bunks, a shower and a real kitchen. Close to all the old wagon may pull, so pack it over the wheels. One for the bitumen and good gravel.' },
    wallaroo: { name: 'Wallaroo 19 Outback', kind: 'Off-road caravan', draw: 'offroad', len: 5.9, beam: 2.45, h: 2.62, bar: 1.75, axles: 2, tare: 2500, atm: 3300, ball: 280, gear: 1.8, water: 220, ah: 300, solar: 600, fridge: 60, beds: 2, tough: 0.9, cda: 5.8, setup: 12, pack: 14, warmth: 1, price: 84900, hire: 230,
      colours: ['#d06a22', '#2f8f83', '#b23a2e', '#d9a11f'], blurb: 'Independent suspension, a big battery and water for a week. Goes where vans usually do not, behind something that can pull it.' },
  },
  vanOpts: {
    battery: { name: 'Second battery', price: 1100, kg: 14, fx: '100 amp hours more: another night or two away from power.' },
    solar: { name: 'Extra solar', price: 650, kg: 16, fx: '200 watts more on the roof or the lid.' },
    sway: { name: 'Sway control', price: 900, kg: 6, fx: 'Brakes one wheel at a time to stop a wag: about 20 km/h more before it starts.' },
    annexe: { name: 'Awning walls', price: 780, kg: 22, fx: 'Keeps the wind out: the awning stays up in a blow.' },
  },
  // What goes in the pan. rate: how fast a side cooks (share of done a second); worth: how good a dinner it is done right.
  tucker: {
    snags: { name: 'Snags and onion', price: 14, rate: 0.13, worth: 0.8, what: 'the snags' },
    steak: { name: 'Steak and spuds', price: 26, rate: 0.19, worth: 1, what: 'the steak' },
    fish: { name: 'Your own fish', price: 0, rate: 0.23, worth: 1, what: 'the fish' },
  },
  // Things moored or sunk offshore that hold fish. x, z: metres on the start map; r: how far round it the fish hang.
  seaMarks: {
    buoy: { name: 'the yellow buoy', kind: 'buoy', x: -1470, z: 1024, r: 34 },
    fad: { name: 'Pindan FAD', kind: 'fad', x: -2160, z: 1360, r: 46 },
    ship: { name: 'Wreck of the Coral Maid', kind: 'ship', x: -1730, z: 1890, r: 44 },
    fadWide: { name: 'Wide FAD', kind: 'fad', x: -5400, z: 1500, r: 52 },
  },

  // ---- Dirt bikes (bikes.js rides them, bikekit.js draws them, dirt.js is the shed, the races and the rider) -----------
  // Fictional bikes; every size, weight, power and price is SIMULATED.
  // kg: ready to ride; wb: wheelbase, r: wheel radius, travel: of the springs, hc: how high the middle of bike and rider
  // sits, all in m; torque: [rpm, Nm] at the crank; gears: engine turns to one of the wheel; crank: how heavy the engine
  // spins (kg m2); launch: rpm the clutch bites at flat out; skill: how good the locals on one are at racing it.
  bikes: {
    joey: { name: 'Magpie Joey 110', kind: 'Learner bike', cc: 110, stroke: 4, kg: 74, wb: 1.1, r: 0.255, travel: 0.17, hc: 0.68, scale: 0.78, idle: 1500, launch: 4200, redline: 8600, crank: 0.0035, tyres: 'trail', tank: 3.8, price: 2890,
      torque: [[1500, 5.2], [3000, 7.4], [5000, 8.4], [6500, 8], [7500, 6.9], [8600, 4.8]], gears: [32, 21.5, 15.8, 12.4],
      colours: ['#d9342b', '#1f6fb8', '#2f9e54', '#e8b322'], blurb: 'Small, light and gentle, with no clutch to fuss over. Everyone at the park learnt on one, and half of them still steal goes on it.' },
    trail: { name: 'Magpie Trail 230', kind: 'Trail bike', cc: 230, stroke: 4, kg: 113, wb: 1.4, r: 0.33, travel: 0.25, hc: 0.79, scale: 0.96, idle: 1400, launch: 4300, redline: 8800, crank: 0.0052, tyres: 'trail', tank: 8, price: 6490,
      torque: [[1400, 12], [3000, 17.5], [5000, 19.6], [6500, 19.2], [8000, 16.4], [8800, 13]], gears: [36, 25.5, 19.4, 15.4, 12.7, 10.8],
      colours: ['#2f7f4f', '#d9342b', '#e6e2d6', '#c8772e'], blurb: 'Pulls from nothing, sips fuel and starts every time. The one to take out bush.' },
    mx125: { name: 'Magpie MX 125', kind: 'Two-stroke motocross', cc: 125, stroke: 2, kg: 93, wb: 1.45, r: 0.335, travel: 0.305, hc: 0.83, scale: 1, idle: 1700, launch: 7600, redline: 12200, crank: 0.0028, tyres: 'soft', tank: 7.2, price: 9900,
      torque: [[1700, 5], [5000, 10], [7500, 17.5], [9000, 22.6], [10500, 24.4], [11500, 21.5], [12200, 14]], gears: [35, 26.4, 21, 17.2, 14.6, 12.7],
      colours: ['#1f6fb8', '#e8b322', '#f0ede4', '#1f2226'], blurb: 'Nothing, nothing, then everything. Light as a feather. Keep it screaming and it flies.' },
    mx450: { name: 'Magpie MX 450', kind: 'Open motocross', cc: 450, stroke: 4, kg: 109, wb: 1.48, r: 0.34, travel: 0.31, hc: 0.84, scale: 1.02, idle: 1700, launch: 5200, redline: 11200, crank: 0.0075, tyres: 'soft', tank: 6.8, price: 14900,
      torque: [[1700, 28], [4000, 41], [6500, 48], [8000, 47], [9500, 42], [11200, 30]], gears: [25.5, 19, 15.2, 12.6, 10.7],
      colours: ['#e0562a', '#1f2226', '#2f9e54', '#1f6fb8'], blurb: 'More bike than most people need. It will wheelie in third if you only think about it.' },
  },
  bikeParts: {
    engine: {
      stock: { name: 'Standard engine', price: 0, kg: 0, power: 1, fx: '' },
      pipe: { name: 'Race pipe', price: 690, kg: -1.2, power: 1.07, fx: 'A bit more power, a lot more noise.' },
      bore: { name: 'Big-bore kit', price: 1450, kg: 0.6, power: 1.17, fx: 'Bigger barrel and piston. More pull everywhere.' },
      race: { name: 'Race engine', price: 2350, kg: -0.8, power: 1.28, fx: 'Barrel, cam, map and pipe, set up together.' },
    },
    susp: {
      stock: { name: 'Standard springs', price: 0, kg: 0, stiff: 1, damp: 1, travel: 1, crash: 1, fx: '' },
      revalve: { name: 'Revalved fork and shock', price: 780, kg: 0, stiff: 1.12, damp: 1.35, travel: 1, crash: 1.15, fx: 'Set for your weight. Lands softer and tracks straighter.' },
      works: { name: 'Works fork and shock', price: 2600, kg: -1.6, stiff: 1.16, damp: 1.6, travel: 1.08, crash: 1.35, fx: 'The good stuff: soaks up landings that would throw you off.' },
    },
    tyres: {   // grip: times the ground's own; float: how much soft sand drags at them
      trail: { name: 'Trail tyres', price: 230, grip: { bitumen: 0.95, gravel: 1.05, dirt: 1.08, loam: 1.02, sand: 1, mud: 1, grass: 1.1, rock: 1.05, other: 1 }, float: 0.62, fx: 'Good at everything, best at nothing.' },
      soft: { name: 'Soft-ground knobbies', price: 260, grip: { bitumen: 0.78, gravel: 1, dirt: 1.16, loam: 1.24, sand: 1.2, mud: 1.45, grass: 1.25, rock: 0.92, other: 1 }, float: 0.52, fx: 'Tall blocks that dig into loam, sand and mud.' },
      hard: { name: 'Hard-ground knobbies', price: 260, grip: { bitumen: 0.9, gravel: 1.2, dirt: 1.3, loam: 1.16, sand: 0.95, mud: 0.95, grass: 1.2, rock: 1.12, other: 1 }, float: 0.62, fx: 'Low, close blocks for baked dirt, gravel and rock.' },
      paddle: { name: 'Paddle tyre', price: 340, grip: { bitumen: 0.6, gravel: 0.8, dirt: 0.95, loam: 1.05, sand: 1.75, mud: 1.2, grass: 0.95, rock: 0.65, other: 0.85 }, float: 0.34, fx: 'Scoops for soft sand. Beer Hill in one go.' },
    },
    gearing: {
      short: { name: 'Short gearing', price: 90, ratio: 1.14, fx: 'Harder off the line, slower flat out.' },
      standard: { name: 'Standard gearing', price: 90, ratio: 1, fx: '' },
      tall: { name: 'Tall gearing', price: 90, ratio: 0.88, fx: 'Lazier off the line, faster flat out.' },
    },
    extras: {
      guards: { name: 'Hand guards and bash plate', price: 240, kg: 1.6, save: 0.4, fx: 'A fall does less damage.' },
      light: { name: 'LED headlight', price: 210, kg: 0.7, fx: 'Ride after dark (H).' },
      tank: { name: 'Long-range tank', price: 390, kg: 1.4, litres: 6, fx: 'Six more litres for the bush.' },
      seat: { name: 'Gripper seat and grips', price: 160, kg: 0, fx: 'Easier to hold a wheelie.' },
    },
  },
  // Where bikes race (mx.js). x, z: the middle, on the start map; pts: the line, in riding order from the start; w: half the
  // width; bank: how high the outside of a tight corner stands; jumps: s metres round from the line, everything else in m.
  // skill: the least skill (0 to 1) a local needs before they will try to clear it.
  circuits: {
    pindanMx: { name: 'Pindan Motocross Park', x: 800, z: 400, w: 4.5, bank: 1.3, box: 9,
      pts: [[52, 52], [52, 5], [52, -38], [46, -66], [26, -78], [9, -64], [5, -34], [5, 2], [2, 34], [-12, 53], [-30, 46], [-37, 20], [-38, -22], [-41, -62], [-56, -82], [-72, -68], [-75, -30], [-75, 16], [-74, 60], [-62, 86], [-36, 95], [-4, 95], [26, 96], [46, 82]],
      jumps: [
        { kind: 'roller', s: 44, len: 16, h: 0.6 },
        { kind: 'table', s: 184, up: 9, top: 7, down: 10, h: 1.5, skill: 0.35 },
        { kind: 'whoops', s: 226, n: 2, gap: 13, h: 0.7 },
        { kind: 'double', s: 342, up: 10, gap: 12, down: 10, h: 1.8, dip: 0.35, skill: 0.62 },
        { kind: 'roller', s: 386, len: 16, h: 0.8 },
        { kind: 'whoops', s: 486, n: 8, gap: 5.2, h: 0.36 },
        { kind: 'table', s: 542, up: 11, top: 12, down: 12, h: 2.2, skill: 0.55 },
        { kind: 'whoops', s: 656, n: 3, gap: 13, h: 0.75 },
      ] },
    // A single track through the bush: the land as it lies (flat), no jumps built, pegs to follow.
    spinifex: { name: 'Spinifex Loop', x: 0, z: 0, w: 2.2, flat: true, start: 0,
      pts: [[700, 400], [688, 345], [656, 288], [602, 248], [548, 238], [506, 274], [516, 328], [478, 364], [432, 334], [398, 356], [418, 408], [470, 432], [456, 490], [482, 552], [530, 596], [590, 572], [634, 612], [690, 642], [736, 604], [742, 556], [694, 532], [652, 484], [684, 446]] },
    // For four wheels (sport.js, motorsport.js). The off-road circuit: out beside the drag strip, round the butte, home over the hills.
    butteDash: { name: 'Butte Dash', car: true, x: 0, z: 0, w: 5.4, bank: 0.8, box: 14,
      pts: [[768, -48], [766, -110], [759, -180], [769, -260], [757, -335], [767, -415], [755, -490], [762, -555], [784, -618], [815, -640], [842, -662], [852, -705], [845, -752], [812, -784], [768, -784], [738, -757], [731, -705], [716, -640], [690, -575], [700, -505], [676, -435], [692, -355], [670, -275], [692, -195], [676, -115], [688, -48], [708, -20], [738, -11], [760, -22]],
      jumps: [
        { kind: 'roller', s: 118, len: 22, h: 0.8 },
        { kind: 'whoops', s: 262, n: 5, gap: 9, h: 0.34 },
        { kind: 'table', s: 432, up: 15, top: 9, down: 17, h: 1.35, skill: 0.3 },
        { kind: 'roller', s: 1010, len: 24, h: 1 },
        { kind: 'table', s: 1180, up: 16, top: 11, down: 18, h: 1.6, skill: 0.3 },
        { kind: 'whoops', s: 1395, n: 3, gap: 13, h: 0.7 },
        { kind: 'roller', s: 1560, len: 20, h: 0.7 },
      ] },
    // The obstacle ring. gates: metres into an obstacle where a pair of pegs stands (left out: at both ends); half: how far each is from the middle.
    pindanTrial: { name: 'Pindan Trial', car: true, x: 0, z: 0, w: 4.1, bank: 0, box: 8,
      pts: [[829, 66], [829, 28], [829, -10], [829, -46], [833, -55.5], [842.5, -59.5], [852, -55.5], [856, -46], [856, -10], [856, 32], [856, 78], [852, 87.5], [842.5, 91.5], [833, 87.5], [829, 78]],
      obstacles: [
        { kind: 'moguls', name: 'The moguls', s: 9, n: 5, gap: 5.2, h: 0.46 },
        { kind: 'logs', name: 'Two logs', s: 44, len: 10, at: [2.5, 7.5], r: [0.17, 0.22], skew: [0.1, -0.16] },
        { kind: 'climb', name: 'The Wall', s: 61, up: 12, top: 6, down: 13, h: 4.3, gates: [2, 15, 29] },
        { kind: 'slope', name: 'The lean', s: 159, len: 27, tilt: 0.3, gates: [7, 20] },
        { kind: 'rocks', name: 'The rock garden', s: 194, len: 15, gap: 1.5, sc: [0.3, 0.46] },
        { kind: 'hole', name: 'The soup', s: 217, len: 17, d: 0.64, lip: 0.28 },
        { kind: 'trench', name: 'The washouts', s: 243, len: 12, d: 0.42, w: 0.95 },
      ] },
  },

  // ---- Pindan Motorsport Ground (sport.js lays it out, sportkit.js stands things on it, motorsport.js runs it) ---------------
  // An old station airstrip beside the highway, north of the gravel turn-off. yaw Math.PI is north. All metres.
  sport: {
    name: 'Pindan Motorsport Ground', box: [650, -815, 884, 200], mown: [690, -90, 884, 200], skirt: 3.6, bogSkirt: 5.5, gateHalf: 1.95,
    // x, z: the middle of the start line; len: the quarter mile; shut: braking room after it; back: seal behind the line; hw: half the
    // seal's width; lanes: the middle of each lane across it; level: [metres past the line, height]
    strip: { x: 800, z: 40, yaw: Math.PI, len: 402.3, shut: 226, back: 46, hw: 8, verge: 2.5, batter: 15, lanes: [3.7, -3.7], lane: 3.3, level: [[0, 18.3], [402, 22.2], [628, 21.8]] },
    // d0, d1: how deep the mud is over the firm floor, going in and at the far end; pow: under 1 it drops away early, then levels out; lip: how far down the mud's top lies
    bog: { x: 735, z: 92, yaw: Math.PI, len: 62, hw: 6, d0: 0.14, d1: 0.5, pow: 0.5, lip: 0.12, box: 9 },
    pits: { x: 770, z: 122, r: 30, ease: 14, h: 17.9, gravel: [[765, 140, 779, 196], [786, 84, 822, 124], [728, 100, 760, 128], [820, 78, 850, 116]] },
  },

  // Weather: what each kind drifts the sky towards (cloud 0..1, mean wind m/s, dust 0..1, rain 0..1),
  // and the chance of each kind coming next when the weather turns (weather.js). Rain only follows cloud.
  weather: {
    start: 'clear',
    kinds: {
      clear: { name: 'Clear', short: 'Clear', cloud: 0.1, wind: 3.5, dust: 0, rain: 0 },
      breezy: { name: 'Fresh sea breeze', short: 'Breezy', cloud: 0.3, wind: 8.5, dust: 0.1, rain: 0 },
      dusty: { name: 'Dusty easterly', short: 'Dust', cloud: 0.25, wind: 12, dust: 0.85, rain: 0 },
      overcast: { name: 'Overcast', short: 'Cloud', cloud: 0.8, wind: 6, dust: 0, rain: 0 },
      showers: { name: 'Showers', short: 'Showers', cloud: 0.9, wind: 7.5, dust: 0, rain: 0.45 },
      storm: { name: 'Thunderstorm', short: 'Storm', cloud: 1, wind: 14, dust: 0, rain: 1, lightning: true },
    },
    next: {
      clear: { clear: 0.5, breezy: 0.3, dusty: 0.08, overcast: 0.12 },
      breezy: { clear: 0.35, breezy: 0.3, dusty: 0.15, overcast: 0.2 },
      dusty: { breezy: 0.4, dusty: 0.3, clear: 0.15, overcast: 0.15 },
      overcast: { overcast: 0.3, showers: 0.35, storm: 0.1, breezy: 0.15, clear: 0.1 },
      showers: { showers: 0.3, overcast: 0.35, storm: 0.1, clear: 0.15, breezy: 0.1 },
      storm: { showers: 0.45, overcast: 0.35, storm: 0.2 },
    },
  },

  // Surfaces: grip (mu), rolling resistance on hard tyres, and how each one behaves.
  // wet: the share of grip a fully soaked surface loses (simulated); below zero, rain packs it firmer.
  surfaces: {
    bitumen: { name: 'Bitumen', mu: 1.0, rr: 0.013, soft: false, dust: 0, hard: true, wet: 0.25, color: '#3a3a3e' },
    gravel: { name: 'Gravel', mu: 0.66, rr: 0.03, soft: false, dust: 1.0, hard: true, wet: 0.12, color: '#a08a6c' },
    ramp: { name: 'Boat ramp', mu: 0.85, rr: 0.02, soft: false, dust: 0, hard: true, wet: 0.2, color: '#a9a79f' },
    dirt: { name: 'Red dirt', mu: 0.72, rr: 0.035, soft: false, dust: 1.2, hard: true, wet: 0.45, color: '#9a3f24' },
    // cushion: how much of a body hit the ground passes on (damage.js); soft sand and water give, rock does not
    sand: { name: 'Soft sand', mu: 0.55, rr: 0.27, soft: true, dust: 0.7, hard: false, wet: -0.15, color: '#e6d6b4', cushion: 0.45 },
    wetsand: { name: 'Wet sand', mu: 0.62, rr: 0.04, soft: false, dust: 0, hard: true, wet: 0, color: '#b9a37c', cushion: 0.8 },
    mud: { name: 'Mud', mu: 0.34, rr: 0.11, soft: true, dust: 0, hard: false, wet: 0.1, color: '#5a4630', cushion: 0.5 },
    grass: { name: 'Spinifex', mu: 0.6, rr: 0.05, soft: false, dust: 0.5, hard: false, wet: 0.22, color: '#8c8a48', cushion: 0.9 },
    water: { name: 'Water', mu: 0.45, rr: 0.07, soft: false, dust: 0, hard: false, wet: 0, color: '#5b6b52', cushion: 0.35 },
    loam: { name: 'Track loam', mu: 0.8, rr: 0.042, soft: false, dust: 0.9, hard: true, wet: 0.4, color: '#7c3b24' },   // ripped and watered pindan, on the motocross track
    rock: { name: 'Rock', mu: 0.8, rr: 0.02, soft: false, dust: 0.2, hard: true, wet: 0.3, color: '#7d3a22' },
  },
};
