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
      name: "Brumby Wagon '91",
      note: 'Fictional late-80s/90s coil-sprung touring wagon. Simulated values.',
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
  },

  gearboxes: {
    brumby5: {
      name: 'Stock 5-speed manual',
      ratios: [3.89, 2.25, 1.42, 1.0, 0.85], reverse: 3.6,
      transferHigh: 1.0, transferLow: 2.02, finalDrive: 4.11,
      torqueRating: 480,          // N m input before wear climbs
      bellPattern: 'brumby-5spd', efficiency: 0.86,
    },
  },

  // Which bellhousing patterns can meet which, and how.
  adapters: [
    { from: 'sae-3', to: 'brumby-5spd', name: 'Bellhousing adapter plate (SAE #3 to stock 5-speed)', cost: 'price_adapter', stocked: true },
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
        { id: 'remove', name: 'Pull the stock petrol six on the engine hoist', hours: 1.25, kind: 'labour', sellOld: 'price_sellOldEngine' },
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

  // Surfaces: grip (mu), rolling resistance on hard tyres, and how each one behaves.
  surfaces: {
    bitumen: { name: 'Bitumen', mu: 1.0, rr: 0.013, soft: false, dust: 0, hard: true, color: '#3a3a3e' },
    gravel: { name: 'Gravel', mu: 0.66, rr: 0.03, soft: false, dust: 1.0, hard: true, color: '#a08a6c' },
    dirt: { name: 'Red dirt', mu: 0.72, rr: 0.035, soft: false, dust: 1.2, hard: true, color: '#9a3f24' },
    sand: { name: 'Soft sand', mu: 0.55, rr: 0.27, soft: true, dust: 0.7, hard: false, color: '#e6d6b4' },
    wetsand: { name: 'Wet sand', mu: 0.62, rr: 0.04, soft: false, dust: 0, hard: true, color: '#b9a37c' },
    mud: { name: 'Mud', mu: 0.34, rr: 0.11, soft: true, dust: 0, hard: false, color: '#5a4630' },
    grass: { name: 'Spinifex', mu: 0.6, rr: 0.05, soft: false, dust: 0.5, hard: false, color: '#8c8a48' },
    water: { name: 'Water', mu: 0.45, rr: 0.07, soft: false, dust: 0, hard: false, color: '#5b6b52' },
    rock: { name: 'Rock', mu: 0.8, rr: 0.02, soft: false, dust: 0.2, hard: true, color: '#7d3a22' },
  },
};
