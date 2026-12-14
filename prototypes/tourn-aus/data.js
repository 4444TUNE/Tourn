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

  // ---- People, jobs and places they point at ----------------------------------------------------
  // Everyone here is fictional. x, z are world metres (the roadhouse is at 952, 330). 'look' colours
  // the code-drawn stand-in until the ForgeGUI figure named in 'model' has loaded.
  npcs: {
    shaz: {
      name: 'Shaz', role: 'runs Pindan Roadhouse and its pumps', x: 935.5, z: 321.5, yaw: -2.1, model: 'npc_shaz',
      look: { top: '#b49a6a', legs: '#33415a', skin: '#c99272', hat: null, apron: '#b8711c' },
      idle: [
        "Fuel's two-ten a litre. Don't look at me like that, it came eleven hundred k on a truck.",
        "Air down at the beach track sign. Every summer some bloke doesn't, and I send Kev out with the snatch strap.",
        "Pies are from yesterday. Still good. Probably.",
        "The creek's up after the rain inland. Walk it in slow or you'll be drinking it through your intake.",
      ],
    },
    kev: {
      name: 'Kev', role: 'bush mechanic, roadhouse workshop', x: 966.5, z: 357.5, yaw: 2.2, model: 'npc_kev',
      look: { top: '#2b3a5c', legs: '#2b3a5c', skin: '#b67f5c', hat: '#7a5a36' },
      idle: [
        "That petrol six will go forever if you don't cook it. Watch the temp gauge in the soft stuff.",
        "Want real grunt? The Ironbark diesel. Heavy as sin, but it pulls like a tractor.",
        "Bring her into the bay when you want work done. Lift, tyres, snorkel, the lot.",
        "A good build is a balanced build. Big torque and a stock gearbox end in a bucket of bits.",
      ],
    },
    backpackers: {
      name: 'Finn', role: 'backpacker; Lotte is minding the van', follow: 'van', model: 'npc_backpacker',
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
    dazza: { name: 'Dazza', role: 'convoy lead (a bot), on the radio', radio: true },
  },

  // Things to pick up for a job: shown only while a job's current step wants them.
  pickups: {
    crate: { x: 435.8, z: -637.6, item: 'adapter', name: 'rusty crate in the lean-to', text: 'take the adapter plate from the crate' },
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
        { text: 'Set up camp: stop in the clearing and press Enter.', ev: 'camp', at: 'camp' },
      ],
      reward: { cash: 'reward_convoy', rep: 15 },
    },
    sundowner: {
      name: 'Sundowner', from: 'dazza', untilHour: 17.5,
      brief: "Dazza on the radio: \"Camp set by half five and the first cold one's on me.\"",
      steps: [
        { text: 'Have camp set up at the hidden beach before 17:30.', ev: 'camp', before: 17.5, at: 'camp' },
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
