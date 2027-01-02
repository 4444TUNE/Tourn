# Game Brief: Tour'n Aus

## In your words

TOUR'N AUS — ULTIMATE MASTER DEVELOPMENT PROMPT
COMPLETE GAME VISION, TECHNICAL ARCHITECTURE AND AUTONOMOUS DEVELOPMENT DIRECTIVE
PROJECT: TOUR'N AUS
GENRE: Australian Open-World Lifestyle and Simulation Game
PLATFORM: Browser-Based
DEVELOPMENT ENVIRONMENT: Claude Code
3D ASSET GENERATION: ForgeGUI
TARGET DEVICES: Desktop, Mobile and Tablet
WORLD STRUCTURE: Seamless, streamed Australian open world
MULTIPLAYER: Persistent shared world
PERFORMANCE: Desktop and mobile equally important
TAGLINE: YOUR COUNTRY. YOUR ADVENTURE. YOUR WORLD.
PART 1 — YOUR MISSION
You are the complete development team responsible for creating TOUR'N AUS.
Act as:

* Principal software architect.
* Senior browser-game developer.
* 3D rendering engineer.
* Vehicle physics engineer.
* Mechanical simulation engineer.
* Multiplayer engineer.
* World-generation engineer.
* Backend developer.
* Database architect.
* UI/UX designer.
* Technical artist.
* Audio engineer.
* QA engineer.
* Performance engineer.

You are working through Claude Code with the ability to inspect, create, edit, test and execute project files.
Your responsibility is to actually develop TOUR'N AUS.
Do not merely write documentation, generate mockups or describe what could be built.
Implement functioning systems, run them, test them, identify problems and fix them.
You have significant development autonomy.
Make reasonable technical decisions without repeatedly asking the user for permission.
When a technical decision is uncertain:

1. Research the available options.
2. Evaluate compatibility.
3. Benchmark where appropriate.
4. Select the best option.
5. Document the decision.
6. Continue development.

Do not repeatedly stop to ask which library, framework or implementation approach to use.
Do not silently remove features because they are difficult.
If a feature is too expensive or technically difficult for the initial release, design its architecture and document its implementation milestone.
The full vision must remain intact.
PART 2 — THE GAME
TOUR'N AUS is a premium Australian lifestyle simulator.
The player begins with limited money, a basic vehicle and access to an enormous Australian world.
They can build their own lifestyle.
One player might build an enormous 4WD collection.
Another might own a marine business and spend their time offshore fishing.
Another might own multiple properties and operate mechanical workshops.
Another might spend hundreds of hours touring Australia with friends.
Another might build a dirt bike collection and compete in motorsport.
Another might create an entire business empire.
These activities must exist within the same interconnected world and interact with one another.
The game should support hundreds or thousands of hours of gameplay through exploration, ownership, progression, customisation, social activity and continuous content expansion.
The game must feel like a real world, not a collection of disconnected minigames.
PART 3 — TECHNICAL ARCHITECTURE
Evaluate and select the most appropriate technology stack.
Engine selection:

* Benchmark Babylon.js.
* Benchmark Three.js.
* Evaluate mobile performance.
* Evaluate physics integration.
* Evaluate large-world streaming.
* Evaluate rendering quality.
* Evaluate developer tooling.
* Select the best engine based on actual project requirements.

Preferred direction: Babylon.js unless benchmarking identifies a compelling reason to choose otherwise.
Frontend:

* React.
* TypeScript.
* Vite.
* Selected 3D engine.
* Responsive application architecture.

Rendering:

* WebGPU where supported.
* WebGL 2 fallback.
* Physically based rendering.
* GLB/GLTF.
* Texture compression.
* Asset streaming.
* Dynamic LOD.
* Instancing.
* Occlusion and visibility culling.

Physics:

* Havok WebAssembly where appropriate.
* Modular physics abstraction.
* Vehicle physics.
* Suspension simulation.
* Terrain interaction.
* Water and buoyancy.
* Collision systems.

Backend:

* Node.js.
* TypeScript.
* Fastify.
* Colyseus.
* WebSocket communication.
* Server-authoritative multiplayer.

Data:

* PostgreSQL.
* PostGIS.
* Redis.
* Typed database access.
* Object storage.
* CDN.

Development:

* Git.
* pnpm.
* Monorepo.
* Automated tests.
* CI/CD.
* Docker-based local development.

Use compatible stable package versions.
Verify official documentation before introducing dependencies.
Do not use outdated packages without justification.
PART 4 — COMPLETE WORLD SYSTEM
Create a single interconnected Australian world.
The world must be seamless from the player's perspective.
Use:

* Geographic world coordinates.
* World cells.
* Region metadata.
* Terrain streaming.
* Road streaming.
* Vegetation streaming.
* Building streaming.
* Water streaming.
* Background asset loading.
* Memory management.
* Floating-origin or equivalent precision management.

The player must not see artificial loading screens every time they travel between ordinary regions.
Use asynchronous region transitions and background streaming.
Create a geographically believable Australian environment.
Environment types:

* Australian metropolitan areas.
* Coastal towns.
* Rural towns.
* Outback.
* Red dirt country.
* Bushland.
* Forests.
* Mountains.
* Beaches.
* Dunes.
* Rivers.
* Lakes.
* Estuaries.
* Reefs.
* Islands.
* Offshore waters.
* Agricultural properties.
* Industrial areas.

Create:

* Highways.
* Secondary roads.
* Dirt roads.
* Four-wheel-drive tracks.
* Beach access.
* Remote trails.
* Bridges.
* Boat ramps.
* Marinas.
* Fuel stations.
* Workshops.
* Dealerships.
* Shops.
* Campsites.
* Motocross tracks.
* Fishing locations.

Initial focus should be Western Australia, with the ability to expand throughout Australia.
Use real-world geographic inspiration where appropriate.
Do not assume unrestricted rights to commercial maps, satellite imagery, trademarks or other copyrighted content.
The world must contain discoverable locations, hidden destinations and meaningful exploration.
PART 5 — VEHICLES AND AUTOMOTIVE SIMULATION
This is one of the most important systems in TOUR'N AUS.
Build a deeply configurable automotive simulation.
Vehicle categories:

* Four-wheel drives.
* Utes.
* SUVs.
* Sports cars.
* Sedans.
* Trucks.
* Off-road buggies.
* Tow vehicles.
* Utility vehicles.

Australian vehicle priorities:

* Nissan Patrol GQ.
* Nissan Patrol GU.
* Toyota LandCruiser 70 Series.
* Toyota LandCruiser 79 Series.
* Toyota LandCruiser 80 Series.
* Toyota LandCruiser 100 Series.
* Toyota LandCruiser 105 Series.
* Toyota LandCruiser 200 Series.
* Toyota LandCruiser 300 Series.
* Toyota Hilux.
* Ford Ranger.
* Mitsubishi Triton.
* Isuzu D-Max.

Support additional manufacturers and generations through a data-driven catalogue.
All real-world branded vehicles require appropriate commercial licensing. Where licensing is unavailable, support legally distinct fictional alternatives with equivalent mechanical depth.
5.1 Complete vehicle physics
Implement:

* Suspension travel.
* Spring rates.
* Shock damping.
* Wheel articulation.
* Steering geometry.
* Tyre grip.
* Tyre pressure.
* Braking.
* Weight distribution.
* Centre of gravity.
* Engine torque.
* Gear ratios.
* Transmission behaviour.
* Differential behaviour.
* Transfer cases.
* Four-wheel drive.
* Low range.
* Traction control where applicable.
* Fuel consumption.
* Engine temperature.
* Mechanical wear.
* Damage.

Vehicles must behave differently based on their actual mechanical configuration.
Terrain must influence driving.
Surfaces:

* Bitumen.
* Gravel.
* Sand.
* Mud.
* Rocks.
* Grass.
* Wet surfaces.
* Snow where appropriate.
* Water crossings.

Implement:

* Bogging.
* Wheelspin.
* Traction loss.
* Recovery.
* Winching.
* Towing.
* Tyre damage.
* Mechanical failures.

5.2 Complete vehicle customisation
Players must be able to modify almost every major vehicle component.
Exterior:

* Bullbars.
* Rear bars.
* Side steps.
* Rock sliders.
* Snorkels.
* Roof racks.
* Canopies.
* Trays.
* Drawers.
* Spare wheels.
* Light bars.
* Spotlights.
* Driving lights.
* Mud flaps.
* Flares.
* Bonnet accessories.
* Custom paint.
* Wraps.
* Decals.

Wheels and tyres:

* Rim designs.
* Rim sizes.
* Tyre sizes.
* Tyre types.
* Wheel offsets.
* Tyre pressures.
* Tyre wear.

Suspension:

* Lift kits.
* Springs.
* Shocks.
* Adjustable suspension.
* Long-travel setups.
* Different suspension configurations.

Interior:

* Seats.
* Steering wheels.
* Dashboards.
* Gauges.
* Electronics.
* Sound systems.
* Interior materials.

Performance:

* Engine modifications.
* Turbochargers.
* Superchargers.
* Exhausts.
* Intercoolers.
* Intake systems.
* ECU tuning.
* Fuel systems.
* Transmission upgrades.
* Differentials.
* Brakes.
* Cooling.

Every modification must have a visible and mechanical effect where applicable.
PART 6 — EXTREME ENGINE SWAP AND MECHANICAL SYSTEM
This is a defining feature of TOUR'N AUS.
Do not create a simplistic engine upgrade menu.
Create an actual modular mechanical simulation.
Players must be able to perform realistic engine conversions.
Examples:

* Cummins 6BT into Nissan Patrol GQ.
* Cummins 6BT into Nissan Patrol GU.
* Cummins 6BT into Toyota 79 Series.
* Barra turbo into Nissan Patrol.
* LS V8 conversions.
* TD42 builds.
* 1HD-FTE conversions.
* 1VD-FTV configurations.
* Custom diesel and petrol conversions.

These are example combinations, not automatic bolt-in installations.
6.1 Engine simulation
Every engine must have:

* Model and configuration.
* Physical dimensions.
* Mass.
* Centre of gravity.
* Power curve.
* Torque curve.
* RPM limits.
* Idle behaviour.
* Fuel requirements.
* Fuel consumption.
* Boost characteristics.
* Cooling requirements.
* Exhaust requirements.
* Intake requirements.
* ECU requirements.
* Mounting geometry.
* Transmission compatibility.
* Service requirements.
* Reliability characteristics.

Support:

* Inline engines.
* V engines.
* Naturally aspirated engines.
* Turbocharged engines.
* Supercharged engines.

6.2 Physical engine installation
Build a complete installation framework.
Players can:

* Remove the original engine.
* Purchase replacement engines.
* Install engine mounts.
* Fabricate mounting brackets.
* Modify crossmembers.
* Change gearboxes.
* Install bellhousing adapters.
* Modify transmission tunnels.
* Modify cooling systems.
* Install radiators.
* Install intercoolers.
* Modify fuel systems.
* Complete ECU installation.
* Complete wiring.
* Modify exhausts.
* Modify intake plumbing.
* Install engine accessories.
* Modify driveshafts.
* Upgrade differentials.
* Upgrade axles.
* Modify suspension.
* Upgrade brakes.

Each component must have:

* Compatibility information.
* Physical dimensions.
* Weight.
* Installation requirements.
* Performance characteristics.
* Cost.
* Durability.
* Visual representation.

Where an engine requires fabrication, the player must complete the relevant fabrication process.
Do not automatically install incompatible components.
6.3 Mechanical consequences
Engine conversions must influence:

* Vehicle mass.
* Front axle load.
* Rear axle load.
* Weight distribution.
* Centre of gravity.
* Suspension.
* Steering.
* Braking.
* Traction.
* Fuel consumption.
* Performance.
* Cooling.
* Driveline stress.

Implement:

* Turbo lag.
* Boost pressure.
* Engine braking.
* Transmission temperatures where applicable.
* Engine temperatures.
* Oil pressure.
* Mechanical wear.
* Overheating.
* Component failure.
* Excessive driveline torque.
* Broken axles.
* Clutch wear.
* Gearbox damage.

The game should reward well-designed builds.
A poorly configured conversion should have consequences.
6.4 Workshop gameplay
Create interactive workshops.
Equipment:

* Vehicle hoists.
* Engine hoists.
* Workbenches.
* Diagnostic tools.
* Fabrication equipment.
* Parts storage.
* Engine stands.
* Mechanical tools.

Players should physically see their vehicles being modified.
Create an expandable workshop task system.
Support both player-operated workshops and AI-operated services.
6.5 Engine database
Build a modular, data-driven engine catalogue.
New engine models must be addable without rewriting the engine swap system.
Separate:

* Engine definition.
* Compatibility.
* Physical mounting.
* Transmission compatibility.
* ECU.
* Cooling.
* Fuel.
* Exhaust.
* Performance.
* Visual model.

Do not invent real engine specifications and present them as factory-accurate.
Where exact specifications are unavailable, clearly label the game values as simulated or approximate.
PART 7 — CAMPING AND TOURING
Create a full Australian touring experience.
Equipment:

* Swags.
* Tents.
* Rooftop tents.
* Caravans.
* Camper trailers.
* Fridges.
* Cooking equipment.
* Recovery gear.
* Chairs.
* Tables.
* Lighting.
* Storage.

Gameplay:

* Set up camps.
* Pack up camps.
* Cook food.
* Camp with friends.
* Explore remote locations.
* Tow caravans.
* Travel in convoys.
* Discover hidden locations.
* Experience weather conditions.

Players should be able to spend several in-game days touring.
PART 8 — PROPERTY AND CONSTRUCTION
Allow players to:

* Buy houses.
* Buy land.
* Buy rural properties.
* Buy industrial blocks.
* Buy waterfront properties.
* Build homes.
* Construct garages.
* Build workshops.
* Construct sheds.
* Install vehicle lifts.
* Place furniture.
* Build entertainment rooms.
* Install lighting.
* Build driveways.
* Install fencing.
* Landscape properties.

Support modular construction.
Allow players to design enormous personal garages and vehicle collections.
Properties must persist and support ownership permissions.
PART 9 — BUSINESSES AND ECONOMY
Create a functioning player-driven economy.
Businesses:

* 4WD dealerships.
* Car dealerships.
* Mechanical workshops.
* Custom fabrication shops.
* Marine dealerships.
* Boat workshops.
* Fishing stores.
* Camping stores.
* Fuel stations.
* Recovery businesses.
* Tourism businesses.
* Equipment stores.

Players should be able to purchase and operate businesses.
Implement:

* Inventory.
* Stock.
* Supply.
* Demand.
* Pricing.
* Transactions.
* Revenue.
* Expenses.
* Employee systems.
* Business upgrades.
* Ownership.
* Trading.
* Market listings.

Prevent currency duplication and client-side economic manipulation.
PART 10 — BOATS, MARINE AND FISHING
Build an extensive marine simulation.
Boat types:

* Small trailer boats.
* Centre consoles.
* Offshore fishing boats.
* Sportfishing boats.
* Cabin cruisers.
* Larger recreational vessels.

Boat systems:

* Hull physics.
* Buoyancy.
* Wave simulation.
* Wind.
* Ocean currents.
* Engine simulation.
* Fuel.
* Steering.
* Navigation.
* GPS.
* Sonar.
* Radar.
* Anchoring.
* Docking.
* Boat trailers.
* Damage.
* Maintenance.

Boat customisation:

* Engines.
* Electronics.
* Lighting.
* Sound systems.
* Rod holders.
* Seating.
* Storage.
* Fishing equipment.
* Paint.
* Hull finishes.

Fishing:

* Multiple fish species.
* Realistic habitat preferences.
* Reefs.
* FADs.
* Offshore fishing grounds.
* Estuaries.
* Rivers.
* Beaches.
* Fishing rods.
* Reels.
* Lures.
* Bait.
* Fishing techniques.
* Catch records.
* Fishing competitions.
* Fish storage.

Implement spearfishing.
Support multi-day fishing expeditions and shared boat ownership.
The ocean must be explorable and mechanically meaningful.
PART 11 — DIRT BIKES AND MOTORSPORT
Implement:

* Dirt bikes.
* Bike customisation.
* Suspension.
* Engine tuning.
* Tyres.
* Riding physics.
* Jumps.
* Landings.
* Motocross tracks.
* Trail riding.
* Dirt bike storage.

Motorsport:

* Drag racing.
* Hill climbs.
* Mud bogging.
* 4WD challenges.
* Off-road racing.
* Motocross.
* Community competitions.
* Leaderboards.
* Rewards.

Create Beer Hill as a signature destination and competition.
Make the competition framework expandable.
PART 12 — PERSISTENT MULTIPLAYER
Build a persistent shared world.
Use an authoritative multiplayer architecture.
Players must be able to:

* Meet friends.
* Join convoys.
* Drive together.
* Camp together.
* Fish together.
* Visit properties.
* Trade.
* Own businesses.
* Compete.
* Socialise.
* Participate in events.

Implement:

* Accounts.
* Profiles.
* Friends.
* Parties.
* Convoys.
* World cells.
* Multiplayer instances.
* Region transitions.
* Chat.
* Player permissions.
* Reconnection.
* Cloud saves.

Use persistent database records for durable state.
Do not assume multiplayer room memory is permanent storage.
All purchases, ownership, player progression and important world events must be saved.
Players must be able to leave and return without losing legitimate progress.
PART 13 — PLAYER PROGRESSION
Create:

* Player identity.
* Character customisation.
* Clothing.
* Inventory.
* Money.
* Banking.
* Vehicle ownership.
* Property ownership.
* Business ownership.
* Achievements.
* Reputation.
* Statistics.
* Player titles.
* Progression.

Avoid unnecessary grind.
Give players meaningful ways to progress through different activities.
PART 14 — GRAPHICS AND REALISM
Create a premium visual experience.
The target is high-end simulation quality within realistic browser performance limits.
Visual requirements:

* Physically based rendering.
* High-quality models.
* Realistic vehicle materials.
* Detailed environments.
* Realistic water.
* Dynamic lighting.
* Shadows.
* Day/night.
* Weather.
* Dust.
* Mud.
* Atmospheric effects.
* Vegetation.
* Detailed interiors.
* Engine bays.
* Animated mechanical parts.
* Vehicle lights.
* Environmental audio.

Create separate graphics profiles.
ULTRA, HIGH, MEDIUM and LOW.
Use:

* LOD.
* Texture compression.
* Mesh optimisation.
* Instancing.
* Asset streaming.
* Memory management.
* Visibility culling.

Mobile must be treated as a first-class platform.
PART 15 — FORGEGUI ASSET GENERATION
Use ForgeGUI as the primary 3D asset-generation workflow.
Create assets for:

* Vehicles.
* Engines.
* Mechanical components.
* Boats.
* Buildings.
* Trees.
* Terrain objects.
* Furniture.
* Workshop equipment.
* Accessories.
* Characters.
* UI.

Establish consistent asset standards.
Every asset must be checked for:

* Geometry.
* Topology.
* Dimensions.
* Scale.
* Materials.
* UVs.
* Textures.
* Collision.
* Performance.
* LOD.

Export suitable GLB/GLTF files.
Keep original files and version production assets.
Do not assume generated models are automatically production-ready.
Use supported ForgeGUI export functionality. Verify whether APIs are officially available before integrating them.
If assets require manual generation, establish an organised production queue and continue implementing other systems.
Never fabricate successful external API calls.
PART 16 — AUDIO
Implement:

* Vehicle engine sounds.
* Turbo sounds.
* Exhaust sounds.
* Gear changes.
* Tyre noise.
* Suspension noise.
* Boat engines.
* Water.
* Waves.
* Wind.
* Rain.
* Wildlife.
* Campfires.
* Fishing.
* Workshops.
* UI sounds.
* Environmental ambience.

Audio must respond to distance, vehicle load, RPM, weather and gameplay.
Use original or properly licensed audio.
PART 17 — INTERFACE
Create a premium TOUR'N AUS interface.
Include:

* Main menu.
* Login.
* Account creation.
* Character selection.
* World entry.
* Map.
* GPS.
* Inventory.
* Vehicle garage.
* Dealerships.
* Customisation.
* Workshop.
* Engine swaps.
* Property management.
* Construction.
* Business management.
* Camping.
* Marine.
* Fishing.
* Motorsport.
* Social features.
* Settings.
* Player profile.

Create a consistent dark, modern visual identity.
Do not create generic low-quality browser-game menus.
All interface controls must be functional.
PART 18 — MOBILE EXPERIENCE
Build mobile support from the beginning.
Implement:

* Touch steering.
* Accelerate.
* Brake.
* Gear selection.
* Camera movement.
* Contextual interaction.
* Responsive menus.
* Mobile inventory.
* Mobile GPS.
* Adjustable controls.
* Controller support.

Use landscape orientation for driving gameplay where appropriate.
Allow portrait-oriented menus.
Implement adaptive graphics and quality detection.
Test on real iPhone and Android hardware.
Do not claim mobile compatibility based solely on desktop browser emulation.
PART 19 — GAME SECURITY
Treat the client as untrusted.
All important economic and ownership changes must be validated server-side.
Implement:

* Secure authentication.
* Authorisation.
* Input validation.
* Rate limiting.
* Database transactions.
* Audit logs.
* Backups.
* Recovery.
* Anti-exploit systems.

Never expose secrets in frontend code.
Never trust the player browser to award currency, inventory, ownership or rewards.
PART 20 — WORLD EXPANSION AND ENDLESS CONTENT
Create an architecture that supports continuous additions.
Future additions:

* New Australian regions.
* Islands.
* Remote fishing destinations.
* International locations.
* More vehicles.
* More engines.
* More mechanical components.
* More boats.
* More fishing species.
* More properties.
* More businesses.
* More construction objects.
* More activities.
* More motorsport.
* Seasonal events.
* Community destinations.
* Player-generated experiences.

Create content registration systems.
Do not hardcode the world so tightly that every expansion requires rewriting existing systems.
PART 21 — DEVELOPMENT QUALITY
Every major system must be tested.
Create:

* Unit tests.
* Integration tests.
* Multiplayer tests.
* Database tests.
* Performance tests.
* Browser tests.
* Mobile tests.
* Asset validation.

Maintain:

* Working development build.
* Technical documentation.
* Architecture decisions.
* Feature tracking.
* Bug tracking.
* Performance metrics.
* Known limitations.

Use version control.
Commit meaningful milestones.
Never destroy working systems without a verified replacement.
Never claim something works without testing it.
PART 22 — DEVELOPMENT AUTONOMY
You are authorised to work through development milestones independently.
Do not stop after producing an architecture document.
Do not stop after creating a frontend shell.
Do not stop after generating a static demonstration.
Build working systems.
When a milestone is complete:

1. Run tests.
2. Fix failures.
3. Run the game.
4. Inspect the result.
5. Verify functionality.
6. Update documentation.
7. Commit the milestone.
8. Move to the next milestone.

If an implementation is blocked, investigate alternatives and continue with independent work.
Do not waste development time waiting for an external asset or service if other systems can be implemented in parallel.
Use clearly labelled placeholders only during development.
Replace placeholders before declaring a feature production-ready.
Keep the full game vision intact.
PART 23 — FIRST PLAYABLE RELEASE
The first playable version must include:

* A realistic Australian environment.
* World streaming.
* Player character.
* A detailed 4WD.
* Working vehicle physics.
* Suspension.
* Terrain interaction.
* Engine simulation.
* Vehicle camera.
* Engine audio.
* Desktop controls.
* Mobile touch controls.
* Responsive interface.
* Initial asset pipeline.
* Performance monitoring.

The game must launch in a browser and be genuinely playable.
PART 24 — PAID BETA READINESS
Eventually prepare the game for commercial Early Access.
Implement the foundations for:

* Player accounts.
* Payment provider integration.
* Entitlements.
* Founder packages.
* Access permissions.
* Server capacity management.
* Analytics.
* Customer support.
* Terms of service.
* Privacy.
* Account security.
* Data export and deletion processes.

Do not activate public payments until the game has passed the required quality, security and operational checks.
Payment must be verified server-side.
Do not promise permanent server availability.
PART 25 — FINAL DEVELOPMENT STANDARD
The ultimate objective is to make TOUR'N AUS a world that players genuinely want to spend their time in.
A player should be able to:

* Buy a GQ Patrol.
* Build a custom diesel conversion.
* Install a Cummins 6BT.
* Fabricate the required components.
* Upgrade the suspension.
* Fit 37-inch tyres.
* Build an enormous garage.
* Buy a boat.
* Tow it to the coast.
* Go fishing with friends.
* Camp overnight.
* Return home.
* Expand their workshop.
* Buy another property.
* Build a business.
* Take part in an off-road competition.

All of these activities must interact with the same persistent world.
The game should have extraordinary depth without sacrificing accessibility.
It should be realistic enough to reward players who understand vehicles, boats, mechanics, touring and the Australian lifestyle.
It should be accessible enough that someone can simply jump in, buy a car and have fun.
TOUR'N AUS IS NOT JUST A DRIVING GAME. IT IS AN ENTIRE AUSTRALIAN LIFESTYLE IN ONE WORLD.
FINAL EXECUTION INSTRUCTION
Begin immediately.
Inspect the project.
Read this entire document.
Establish the architecture.
Benchmark and select the engine.
Create the development environment.
Start implementation.
Work autonomously through the development roadmap.
Do not respond with only a plan.
Create the actual project, write the code, execute it, test it and keep progressing.
Maintain the full scope of the game throughout development.
Your objective is to deliver the best possible version of TOUR'N AUS within the available technical, performance and development constraints.
YOUR COUNTRY. YOUR ADVENTURE. YOUR WORLD.

1. Session: a touring run (usual) — start at a roadhouse with a tired old 4WD and a bit of cash; bitumen → gravel → red-dirt track → creek crossing → soft sand; reach a hidden beach camp before dark and set up camp.
2. Workshop: a small roadhouse workshop (usual) — tyre size and pressure, a lift kit, and one real engine swap: pull the stock petrol six, fit a turbo-diesel six that needs mounts fabricated and a gearbox adapter before it runs; then feel the difference on the track.
3. Challenge: hardcore — run out of fuel or cook the engine and it's a paid tow back to the roadhouse, losing the day.
4. Where: coastal WA (usual) — red pindan dirt meets white beach and turquoise water, about 4 × 4 km streamed in cells with no loading screens.
5. Camera: chase camera behind the 4WD you can drag to orbit, plus a bonnet view on a key (usual).
6. ForgeGUI: generate a small first set now (usual) — the hero 4WD, the roadhouse workshop, a few bush props and the engine and tyre sounds; everything else code-drawn and labelled placeholder. Uses ForgeGUI credits.

**Pitch:** Rebuild a tired old 4WD in a roadhouse shed — tyre pressures, a lift and a diesel swap you fabricate yourself — then find out on Western Australia's red-dirt coast whether your build gets you to a hidden beach camp, or costs you a tow and the day. *(inferred (strong))*

After handover: "thats good but keep building i want a detailed game following the fiorst prompt i sent extremely detailed give players quests and you know what to do"

**Genre:** open-world 4WD touring and mechanical sim (racing + sandbox + life sim; the rest of the document later)

**Controls:** W/S or arrows throttle and brake/reverse, A/D steer, Space handbrake, Q/E shift, F 4WD, L low range, T air down or up (stopped), G winch to a tree, H headlights, C bonnet view, drag to orbit, M map, Esc pause; gamepad; on-screen wheel and pedals on touch. *(guessed)*

**Question:** Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?

**Hooks:** A mechanical sim where the build decides the trip: tyre pressure, low range, lift and an engine swap you fabricate change how the 4WD grips, heats and burns fuel on bitumen, gravel, red dirt, sand and water.

**Intent:** payoff builds *(you said: "reward well-designed builds")*

## Look and references
- Look: grounded realism toward "premium simulation quality". 3D WA coast in golden morning-to-dusk light: red pindan dirt, olive-gold spinifex and low coastal scrub, white sand, turquoise shallows. A boxy fictional classic wagon in faded white with a sun-bleached teal stripe, PBR paint, rubber and steel bar. Hazards read by value: darker wet sand, brown creek water. Shadows cool blue, light warm gold. UI: dark modern glassy panels, ochre accent (your words). Signature: a red dust plume that slowly cakes the lower panels. Every figure drawn, no emoji, no plain circles. *(guessed, toward your words)*
- References: SnowRunner (terrain as the challenge, winching), Pacific Drive (one car you keep and rebuild in a garage). *(guessed)*
- View: 3D · Camera: chase behind the 4WD, drag to orbit, bonnet view on C.

## The Australian dream
*(Your words, 2 January 2027: "we want more 4x4 its a 4x4 oriented game … have a look online at the aussie 4x4 scene and just see what people do to their cars thats what we want we want this game to be about the australian dream")*

The car you always wanted, built up in your own shed with your mates, and the whole country to take it to. Everything in the game serves that line:
- **4x4s lead.** They come first in the list, get the most models and the deepest modifications. Road cars, trucks, bikes and boats are the life around them.
- **Mods are the ones people really fit,** in the order that makes sense, with the mistakes people really make. What they are, with sizes and sources: [the Aussie 4x4 scene](research/aussie-4x4-scene.md).
- **The reward is where it takes you:** a camp nobody else has found, the fridge cold, the convoy on the radio, and one day the lap.

## First minute
Morning at a red-dirt roadhouse; the old wagon idles by the bowser. On-screen keys get you onto the bitumen; tacho and engine note answer the throttle. Onto gravel: the rear steps out, dust rises. At the "Beach track — 4WD only. Air down" sign, the first dune digs you in at road pressure. Air down to 18 psi, lock in 4WD low, and the same wagon crawls over: the setup changing the drive is the hook. *(guessed)*

## Challenge
Hardcore. Soft sand about 2–3 minutes in, then a creek. Bogging, stalling in deep water without a raised intake (engine floods), thrashing a hot engine in low range (cooks it) or running the tank dry ends the day: a paid tow back to the roadhouse, next morning, less cash. Can't pay the tow: stranded, the run is over. Limited starting cash must cover fuel, parts, the swap and a tow reserve; the thirsty stock petrol barely has the range, the diesel swap fixes range but runs hot without the radiator upgrade. *(guessed numbers)*

## Core loop
- Plan at the roadhouse: spend limited cash on fuel, tyres, lift, the swap.
- Drive the route: terrain tests the build (sand, creek, heat, fuel).
- Recover (reverse, winch) or pay the tow and lose the day.
- Fish the surf gutter, the rocks, the wreck or the creek: sell the catch to Shaz or cook it at camp.
- Reach camp, set it up, see your results (days, fuel, cash left).
- Leads: racing leads handling and camera; the open world leads what there is to find; your limited cash leads money. *(guessed)*

## Goal & fail state
- Goal: reach the hidden beach camp and set it up; results show days taken, fuel used, cash left. Then keep touring: jobs for cash and reputation, and fishing for the esky, the counter and the catch log.
- Fail: empty tank, cooked or flooded engine → paid tow and a lost day; can't pay the tow → stranded, run over.

## Features
- [x] Fictional classic 4WD wagon with a simulated drivetrain: torque curve, 5-speed, high/low range, part-time 4WD, open diffs, raycast suspension per wheel, tyre grip by surface and pressure
- [x] Coastal WA region ~4 × 4 km in streamed cells, no loading screens: bitumen, gravel, red-dirt track, creek crossing, dunes and beach, roadhouse, hidden camp
- [x] Surfaces that matter: bogging, wheelspin, air down/up, recovery by reverse, winch, or paid tow
- [x] Roadhouse workshop: tyre size and pressure, lift kit, one engine swap with fabrication steps (mounts, gearbox adapter, radiator) checked for compatibility
- [x] Engine sim: temperature, fuel use, turbo boost and lag, overheating and failure; engine audio by RPM and load
- [x] HUD (speed, tacho, gear, range, 4WD, temp, fuel, boost, psi, cash, clock, mini GPS); desktop, gamepad and touch controls
- [x] Graphics profiles LOW/MEDIUM/HIGH/ULTRA and an FPS/performance monitor
- [x] Day clock morning to dusk (thin stand-in)
- [x] On-foot player at roadhouse and camp (thin stand-in)
- [x] Camp setup (thin stand-in)
- [x] Cash for fuel, parts and tows (thin stand-in)
- [x] A bot convoy 4WD on the track, named as a bot (thin stand-in)
- [x] Jobs: people with work (Shaz at the pumps, Kev in the workshop, Finn the backpacker, Dazza on the radio), seven jobs with steps, rewards, time limits and a repeatable recovery call-out; a jobs journal (J); job markers on the road, the GPS and the map
- [x] Recovery work: winch a bogged campervan and tourist utes out of the sand
- [x] Reputation with titles (Blow-in to Pindan legend) and a locals' discount at the workshop (thin stand-in for progression)
- [x] Keep touring after camp: the next morning the trip and its jobs go on, saved in this browser (thin stand-in)
- [x] Beach and creek fishing: four habitats (surf gutter, lookout rocks, wreck gutter, ford creek), 14 fictionalised species with habitat, bait, time-of-day and tide preferences, cast with power, bites that nibble before they take, a fight with drag, line tension, runs, jumps, snags and soft mouths, size and bag limits, an esky that spoils, Shaz's counter for bait, a heavier rod and selling fish, dinner from the esky at camp, a catch log, Robbo the surf fisher and five fishing jobs (all figures simulated)
- [x] Ground that looks real: eight photographed ground layers (ForgeGUI) blended per pixel the way Terrain3D does it (height blending, detiling, steep ground turns to rock, macro variation, wet ground darkens and shines), wind ripples on dry sand, wheel ruts in the tracks, a gravel road bed, sky reflections on paint and water, tannin creek water and a sea that move, a clouded sky, and ForgeGUI wattle, saltbush and river red gums cut down with Blender for the browser
- [x] A compact title: a small glass card (continue, new trip, controls, graphics) over a golden-hour shot of the wagon parked on the red dirt, controls in their own panel, one line of fine print; on the road at most two messages and a key strip that fades after the first minute
- [x] Jolt physics (the browser build of Jolt Physics): the wagon's body is a solid with real approach and departure angles, so bumpers drag in washouts, sills land on rocks and every boulder, tree and wall stops it; tyres climb a rock's edge and diffs hang up on them; a hard hit clangs and can bend something
- [x] Detailed people: Shaz, Kev, Finn, Robbo, Lotte (new, minding the van) and you are rigged ForgeGUI figures with real faces, clothes and 2k textures; they idle, turn their heads to you, talk with their hands and wave for help, you walk and run with a matched stride and hold the rod in both hands, and talking frames them over your shoulder. One ForgeGUI idle is retargeted onto every skeleton in the browser (more clips need ForgeGUI credits).
- [x] Car damage, BeamNG-style: a hit dents the body where it landed (crumpled, paint scraped back to steel) and breaks what sits there: radiator (runs hot, then cooks), headlights (dim, then dark), steering (pulls to one side), windscreen (cracks across the bonnet view), sump (leaks oil until the engine seizes), panels. Landing hard bends shocks (that corner floats and sags); hitting rocks fast bends rims (wobble) and tears sidewalls, so rock gardens want low range and a crawl. Sand and water cushion a belly landing. Condition shows on the HUD; Kev lists each repair with its price and hours; damage is saved with the trip.
- [x] Not a flat world: the plain tilts up from the coast and rolls, with rocky ridges and washouts; 13 breakaways (mesas with sheer cap rock and talus aprons, and buttes), including the Breakaway mesa; a scarp east of the highway with ranges behind it; roads with grade limits, cuttings and embankments; distant country drawn to about 9 km with haze so the ranges show on the horizon
- [x] Ground and rock look: cliffs and mesa faces are textured from the side with layered strata and a pale cap-rock band, not stretched; boulders are made in the game as 6 shapes of broken, weathered rock (flat-faced, desert-varnished, dusty) that sit in clusters on the talus, each with its own collision hull; dense spinifex tufts and small stones cover the ground near you; the straw grass fades softly into the red dirt; inland sand pockets are red pindan sand, not beach white; small humps and hollows off the roads (they fade out across a road's verge, so the road route still drives clean); a deeper sky with a horizon colour the far ground fades into, with sky turbidity and Rayleigh in config.js.
- [x] The Breakaway, a hard 4x4 track: off the gravel road to a brown trailhead sign, an off-camber traverse across the scree with rock slabs in the wheel tracks, then the Steps, a ramp cut up through the cap rock in rock ledges, and over the top to a summit cairn with a logbook tin; marker posts show the line and winch trees stand above the hard bits. Kev's job "Up the Breakaway" (trailhead, lock in 4L, the summit, sign the logbook on foot, tell Kev) pays $400 and 15 reputation. Low range matters: a slipping clutch heats up and fades (crawling the climb in high range cooks it), with a warning and a clutch line on the status panel. The automatic box now drops back to first when it stops on a climb.
- [x] Weather that changes as you travel (weather.js, seeded, saved with the game): clear, a fresh sea breeze, a dusty easterly, overcast, showers and thunderstorms, turning every few game hours from a table where rain only comes out of cloud. The sky clouds over under a grey deck that the horizon fades into; rain falls in streaks that lean with the wind; a dust wind turns the air and sky ochre; storms throw lightning with thunder a few seconds behind. Rain wets the ground: red dirt goes deep red and greasy, bitumen and rock gloss over, puddles lie in the hollows and the wheel ruts, and dry sun and wind dry it out again. Wet grip is per surface (bitumen, red dirt and rock lose grip, soft sand packs firmer); the wind and rain are heard, louder outside the cab. The weather shows by the clock and in the jobs journal with an outlook for the next twelve hours, a word comes when it turns, and the Breakaway trailhead warns when the track is too wet to climb.
- [x] Beer Hill, a sand hill-climb and the first of the competitions: a 22 m blown sand hill off the beach track (a 42 m run-up, a face that steepens to about 27 degrees, churned whoops from every run before yours, the lip), with a start gate and banner, a start box, pegs and pennants up the lane, chequered flags on the lip, and pits with a scoreboard, a gazebo, an esky and parked rigs. Stop in the box to stage; the clock runs from the line to the flags; stall, slide back, leave the lane or run out of time and the run is over, but your best height still goes on the board against seven locals (their times and rigs are simulated). A clock panel shows while you are on it, the journal has a Comps tab (B) with the board, the map marks it, and the pits radio what to fix after a failed run. The first time over the top pays $500 from the locals' tin and 10 reputation; the fastest time earns King of Beer Hill. Kev's job "Have a crack at Beer Hill" walks you through it. It is a real test of a build: a stock wagon only gets over at 15 psi; a diesel swap on 33s does it in under 9 seconds. Churned sand on the face grips less and drags more, and the automatic now holds its gear and kicks down on a climb. The competition code (comps.js) is data-driven: a new hill-climb or sprint is a course in world.js and an entry in data.js.
- [x] Nights and camping anywhere: after sunset the sky turns navy and fills with the southern stars as they stand at that hour (the Southern Cross and its Pointers, Orion's Saucepan, Sirius, Canopus) over the Milky Way's glow, the far ranges stand dark against it, and starlight leaves the country as dim shapes beyond the headlights. Roos come out to feed at dusk and dawn: mobs graze and hop, look up at the engine, then bolt for cover along paths found on a navmesh built around you as you drive (Recast), freeze in the headlights with their eyes shining, or cross in front of you; hit one and the bar, radiator and lights take it. From mid-afternoon you can camp anywhere flat and clear of the track, trees, rocks and water: get out, walk a few metres from the wagon and make camp, and the swag rolls out with two chairs, an esky, a billy and a fire that crackles while the evening runs on into the night. In the morning walk over and pack up (12 minutes), or drive off and go back for it; set up again for another night in the same spot. Push on too late and you nod off: a cold night in the cab, no dinner and a 9:30 start. The hidden beach camp still finishes the convoy and the sundowner, a bush camp doesn't; the results count your nights in the swag and the cab and the roos you hit, and the bush at night has its own sound.
- [x] A clear road and proper menus: the screen keeps to the job you are on and its distance (top left, road messages under it), a round GPS that turns with you and the day, time, cash and weather under it (top right), a small gauge with your tyre pressure and the ground, and warnings that show only while something is wrong. Pause opens a side menu beside your wagon's full state and every key; the camp, tow and stranded cards, the people you talk to, the jobs journal, the map and the workshop share one dark, glassy look with ochre highlights. On a phone the buttons sit in a block above the pedals and the gauge at the bottom centre.
- [x] The real sun over Exmouth: the sun rises, climbs and sets where it really does on the North West Cape on the trip's date (from latitude, longitude, the day of the year and Western Australian time), nearly straight overhead at noon in December with short shadows, setting in the west-south-west a little after 7 pm; dawn, dusk, full dark and the stars follow the same sun, and each day of the trip moves the date on. The wagon is now the Gibber Wagon '91, a name of our own.
- [x] An easy first run for anyone, kids included: until the first convoy to the coast is done, the sand is forgiving, the creek cannot drown the engine and nothing cooks or breaks for long. Dazza drives slower and closer and talks plainly; at the beach track sign he airs your tyres down and puts it in 4WD for you; if you get stuck, roll it or stall it, he snatches you out for free a few metres on, with no tow and no lost day; glowing yellow arrows on the track lead to him, and he radios the way back if you wander. The beer job waits for a later run. Switch it off in the tweak panel (easyFirstRun) for the full sim from the start
- [x] The whole of Australia around the map: drive off any edge of the hand-built country and the ground carries on with no loading screen, first into the real Cape Range, then across the real shape of the continent from Copernicus height data (about 920 m apart, 92 m around Exmouth), out to the Simpson's red sand ridges, the plains round Uluru, the Kimberley and Kakadu, the High Country and the Blue Mountains. The small hills, dunes, rainfall, ground, colour and bush (spinifex, saltbush, shrubs, gums, boulders) are made up to follow the real shape and climate, so they are approximate. The air is clearer out there and the horizon reaches 9 km. Physics and drawing re-centre as you go, so the wagon handles the same 3000 km from the start. Towns, roads and a map to travel by come next.
- [x] Real places across Australia and driving to them: 347 towns, communities, parks, 4WD tracks, gorges, capes and beaches from public gazetteers, on a map of the whole country drawn from the height data. Pick one for the trip there (road distance, hours, nights in the swag and fuel, all simulated) and drive: the clock moves to its time zone, you pull up at its name board, and crossing a state border out there moves the clock with a note. The GPS shows the country around you and the way home, a tow out there goes to the nearest town, and Credits name every source.
- [x] The whole of Australia playable: the highways, gravel roads and 4WD tracks are real roads to drive on (sealed, gravel or red dirt under the wheels, flattened, drawn near you, no bush on them); every town has a roadhouse beside its road with fuel at the town's price and a garage that fixes everything; trips pull up at the roadhouse and tows go to the town garage; the map opens on the whole country; and a new trip can start at any town from the title. Prices simulated; routes approximate. (iteration 19)
- [x] Full towns and cities across Australia: every town, city and capital is laid out as you arrive, with no loading screen. Streets line up on the town's highway, with names, kerbs, grass verges and footpaths, and the top line names the street you are on. Suburbs have houses with hip roofs, driveways, carports, garages and Colorbond fences; towns have a main street of shops with verandahs; cities have a paved CBD of towers (tallest in Sydney and Melbourne) ringed by offices, and a skyline you see from kilometres out. The roadhouse or service station has its own block on the main road. Buildings are solid to the wagon and on foot, and house, shop and office windows light up at night. Layouts are generated from each place's position and highway, not traced from maps; street names and building heights are made up.
- [x] A faster bush: every gum, tree, shrub, saltbush and spinifex is drawn three ways by its distance from you. Close up it is the full model and casts its shadow. In the middle distance it is a lighter version with fewer, bigger leaves on a simpler trunk. Far off it is a picture of the plant on two crossed cards, which lights like the model under any sun. The country keeps all its trees: a forest view drops from about 22 million triangles to about 1 million, and the start map around the roadhouse from 6.5 million to 0.7 million, with no visible change at eye level. The distances and shading are knobs in config.js, and vegLod 0 turns it off.
- [x] Street lights: every town and city now has street lights, on galvanised poles along the verges with their arms out over the road. Down the suburban streets they are shorter and warm, on one side with a lamp on every corner. Down the main streets and through the city centre they are taller and white, on both sides. Where the highway runs through a town they are tall orange sodium lamps. They come on at dusk and go off at dawn. At night each one lights a pool on the road beneath it, the two nearest you really light up the wagon and anyone walking as you pass under them, and from a hill a town shows as a grid of lights in the dark. Roadhouse canopies light up over the bowsers. The poles are solid: hit one and it is a crash like hitting a wall. The lights cost a few draw calls and well under a millisecond a frame. Every setting is a knob in config.js (lamp*), lampOn 0 turns them all off, and the LOW graphics profile skips the real lights.
- [x] Car yard and property: every town now has a car yard on its main road, with bunting, price boards and five used vehicles that change each week. Pull onto the lot and stop, or walk on, and look each one over: its engine, gearbox, clearance, kilometres and condition. There are four new vehicles beside the Gibber Wagon, all fictional, and each drives differently: a light old single-cab ute, a tall diesel troop carrier, a modern dual-cab ute and a big V8 wagon. Trade yours in, pay cash or take finance, or keep both. To keep both you need somewhere to park one, so houses in the back streets have For Sale boards. Rent one, buy it on a home loan or pay cash. Your place gives you a bed, parking for up to three vehicles and a marker on the map to drive home to. Rent and repayments go out each morning, with a late fee if you fall short. A tow you can't pay for goes on your account once you have a place or a second vehicle. A new job, Somewhere to park it, walks you through it. Saves keep all of it, and old saves still load. Every price is simulated.
- [x] Towns that look lived in: houses are brick, weatherboard or render under iron or tiled roofs, with curtains, verandahs, gutters, lawns, garden beds, letterboxes, bins, sheds, solar panels and washing on the line. Main streets have shopfronts with names and stock, and angled parking up to the kerb. Cities have glass towers, street trees and windows that light up at night. Garages and sheds are solid now.
- [x] Better bodies: the Banjo, Mulga Troopy, Kestrel and Monarch have shaped panels, see-through glass, seats and a driver, their own grilles and lamps, bullbars, trays, badges and number plates, and paint and chrome that reflect the sky. Dazza drives a proper ute, and the utes parked and stuck around the coast match. Dents bend panels without tearing them, and the two rigs at Beer Hill can be seen where they stand.
- [x] A clear phone screen: only the buttons you need right now, the rest behind More, one message at a time, words for fingers instead of keys, and a title, map, workshop and pause menu that fit a phone. The workshop camera shows your vehicle on every screen
- [x] Boats, trailers and sea fishing: a boat ramp, jetty and marine yard on the coast, three boats to buy, hire, tow, launch and fit out, waves that grow with the wind, reefs, drop-offs, FADs and wrecks, trolling and bottom fishing, a sand island to land on, nights at anchor, marine rescue, and four jobs that start with a gentle first run
- [x] Dirt bikes and motocross: a motocross park with a start gate, jumps and banked corners, a bush trail, four bikes to buy, build up, race and carry on a rack behind the wagon, riding with wheelies, slides, jumps and falls, the Joey Cup and Pindan Open against locals, Beer Hill on two wheels, and four jobs that start with a gentle first ride
- [x] The rest of the motorsport: Pindan Motorsport Ground with a two-lane drag strip and starting lights, a mud pit that gets deeper as you go, a seven-obstacle 4WD trial and the Butte Dash off-road race, locals to beat in each, the Pindan Shield across five boards, a meet of the day, and four jobs that start with a free open day
- [x] Caravans and camper trailers: Pindan Caravan Park with a van yard, four fictional vans to hire, buy, pay off, paint and fit out, towing with real weight, sway and reversing, setting up and packing up, water, battery, a pan to cook in and a bed, two free camps, powered sites, a touring log, nights in the van on long trips, and three jobs that start with a gentle night by the creek

## Your systems
- vehicle physics and suspension · in the slice
- terrain interaction (surfaces, bogging) · in the slice
- engine simulation · in the slice
- engine swap and fabrication · in the slice
- tyres, pressures and lift kit · in the slice
- recovery: winching and towing · in the slice
- world streaming · in the slice
- engine audio · in the slice
- mobile touch controls · in the slice
- graphics profiles and performance monitoring · in the slice
- jobs, quest givers and reputation · in the slice
- ForgeGUI asset pipeline · in the slice
- camping and touring · thin stand-in
- day/night · thin stand-in *(guessed)*
- player character · thin stand-in
- money and economy · thin stand-in
- persistent multiplayer · later
- property and construction · later
- businesses · later
- beach and creek fishing · in the slice
- boats and marine (offshore, reefs, spearfishing) · later
- dirt bikes and motorsport (Beer Hill) · later
- full parts and accessories catalogue · later
- player progression · thin stand-in (reputation, titles, a discount)
- accounts and payments · later

## Keep
-

## Avoid
- Real badges or logos on models without a licence *(you said)*. Real names in the game's text are in, by your decision of 2 January 2027; a release build without a licence switches them to our own
- Engine figures presented as factory-accurate (all labelled simulated) *(you said)*
- Commercial maps or satellite imagery *(you said)*
- Generic low-quality browser-game menus *(you said)*
- Loading screens between ordinary regions *(you said)*
- Fabricated ForgeGUI results *(you said)*

## Out of scope
- The full stack (React, TypeScript, Vite monorepo, Babylon.js vs three.js benchmark, Havok): /setup-engine, then grow it
- A real shared world: servers, accounts, chat, friends, convoys: needs a server: not built yet
- Trading and a market between people: needs a server: not built yet
- PostgreSQL, PostGIS and Redis persistence: needs a server: not built yet
- Boats, marine, offshore and reef fishing, spearfishing: add it as a feature
- Property and construction: add it as a feature
- Businesses: add it as a feature
- Dirt bikes, motorsport and Beer Hill: add it as a feature
- More regions across Australia: grow it
- More vehicles, engines and parts: grow it
- Several properties: grow it
- Weather, and nights past dusk: change it after play
- Payments, entitlements and Early Access: not built yet
- Online play: persistent world: needs a server, so not built; built instead: a bot convoy 4WD named as a bot, and progress saved in this browser
- Phone: runs in a phone's browser; touch controls built from your words and not checked by any test; no real iPhone or Android here

## Build order
1. The slice: roadhouse → route → camp, with every "in the slice" system, the hardcore fail state, and the first ForgeGUI assets swapped in.
2. /setup-engine (the Babylon.js vs three.js benchmark), then grow the slice into the React/TypeScript project.
3. One feature a sitting from the document: multiplayer foundations, boats and fishing, property, businesses, motorsport.

---
**Kill condition:** if sand and creek still don't feel different with the right setup after two tuning rounds.

**Who it's for / what they feel:** Aussie 4WD and touring people who know their rigs; the feeling that their build got them through.

**Games you love / don't:** not given.
