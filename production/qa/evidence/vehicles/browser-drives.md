# Every vehicle on every surface, in the game

Made by `tests/integration/game/driving.mjs` on 2026-12-28: the finished build, in Chromium, with Havok running. Asphalt, gravel and sand: the W key held for five seconds from rest, then the brakes checked. Off-road: nine seconds at walking pace over the offset moguls. Each cell is the speed at the end and how far it got. Four-wheel drive is switched on where the vehicle has it, off the hard surfaces only.

Bogged is the right answer for a road car, a truck or a road bike in deep dry sand, and for the small trail bike until its tyres are let down: with 10 psi it rides away (see proving-results.md). A two-wheel drive that stops on the moguls has a wheel in the air.

| Vehicle | Asphalt | Gravel | Sand | Off-road |
|---|---|---|---|---|
| banjo | 50 km/h, 38.8 m | 37 km/h, 34.7 m | 41 km/h, 33.6 m, 4H | 5 km/h, 18.7 m, 4H |
| brolga | 46 km/h, 37.8 m | 42 km/h, 35.5 m | 0 km/h, 0.3 m, bogged | 6 km/h, 16.7 m |
| bullocky | 72 km/h, 53.8 m | 56 km/h, 44 m | 1 km/h, 1.3 m, 4H, bogged | 7 km/h, 20 m, 4H |
| butcherbird | 99 km/h, 79.1 m | 48 km/h, 36.1 m | 0 km/h, 0.6 m, bogged | 5 km/h, 15.4 m |
| currawong | 90 km/h, 64 m | 48 km/h, 34.5 m | 0 km/h, 0.5 m, bogged | 0 km/h, 12 m |
| gibber | 51 km/h, 42.1 m | 43 km/h, 34.7 m | 39 km/h, 33.4 m, 4H | 7 km/h, 19.3 m, 4H |
| kestrel | 67 km/h, 52.7 m | 59 km/h, 45.5 m | 54 km/h, 43.7 m, 4H | 6 km/h, 17.9 m, 4H |
| kingfisher | 81 km/h, 66.5 m | 44 km/h, 34.9 m | 0 km/h, 0.5 m, bogged | 6 km/h, 15.8 m |
| lorikeet | 77 km/h, 66.7 m | 71 km/h, 58.8 m | 51 km/h, 40.3 m, 4H | 6 km/h, 18.1 m, 4H |
| magpie900 | 129 km/h, 101.2 m | 57 km/h, 41.8 m | 0 km/h, 0.6 m, bogged | 11 km/h, 29.4 m |
| magpiemx | 84 km/h, 60.9 m | 76 km/h, 57.9 m | 39 km/h, 33.8 m | 9 km/h, 22.4 m |
| magpietrail | 65 km/h, 56.8 m | 59 km/h, 48.1 m | 1 km/h, 1.3 m, bogged | 9 km/h, 22 m |
| monarch | 76 km/h, 64.3 m | 73 km/h, 61.9 m | 56 km/h, 45 m, 4H | 5 km/h, 18.4 m, 4H |
| stringybark | 32 km/h, 22.1 m | 14 km/h, 9.7 m | 0 km/h, 0.5 m, bogged | 0 km/h, 13.2 m |
| troopy | 49 km/h, 42.4 m | 45 km/h, 38.7 m | 30 km/h, 25.7 m, 4H | 7 km/h, 17.5 m, 4H |
| wattle | 67 km/h, 50.5 m | 52 km/h, 38.8 m | 1 km/h, 1 m, bogged | 0 km/h, 10.4 m |
| wedgetail | 141 km/h, 111.9 m | 98 km/h, 77.7 m | 1 km/h, 1 m, 4H, bogged | 0 km/h, 9.9 m, 4H |
