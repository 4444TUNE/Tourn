# Every vehicle on every surface, in the game

Made by `tests/integration/game/driving.mjs` on 2027-01-01: the finished build, in Chromium, with Havok running. Asphalt, gravel and sand: the W key held for five seconds from rest, then the brakes checked. Off-road: nine seconds at walking pace over the offset moguls. Each cell is the speed at the end and how far it got. Four-wheel drive is switched on where the vehicle has it, off the hard surfaces only.

Bogged is the right answer for a road car, a truck or a road bike in deep dry sand, and for the small trail bike until its tyres are let down: with 10 psi it rides away (see proving-results.md). A two-wheel drive that stops on the moguls has a wheel in the air.

| Vehicle | Asphalt | Gravel | Sand | Off-road |
|---|---|---|---|---|
| banjo | 55 km/h, 46.1 m | 38 km/h, 34.1 m | 44 km/h, 41.8 m, 4H | 7 km/h, 20.4 m, 4H |
| brolga | 47 km/h, 40.1 m | 44 km/h, 41.7 m | 0 km/h, 0.4 m, bogged | 6 km/h, 18 m |
| bullocky | 76 km/h, 60.9 m | 57 km/h, 46.4 m | 1 km/h, 1.3 m, 4H, bogged | 5 km/h, 20.7 m, 4H |
| butcherbird | 98 km/h, 77 m | 49 km/h, 36.5 m | 0 km/h, 0.6 m, bogged | 7 km/h, 16.3 m |
| currawong | 93 km/h, 67.8 m | 50 km/h, 40.8 m | 0 km/h, 0.5 m, bogged | 0 km/h, 12 m |
| gibber | 51 km/h, 43.1 m | 46 km/h, 39.5 m | 38 km/h, 31.5 m, 4H | 8 km/h, 20.2 m, 4H |
| kestrel | 68 km/h, 53.7 m | 61 km/h, 49.4 m | 56 km/h, 49.9 m, 4H | 5 km/h, 18 m, 4H |
| kingfisher | 84 km/h, 71.5 m | 49 km/h, 39.2 m | 0 km/h, 0.5 m, bogged | 7 km/h, 15.4 m |
| lorikeet | 78 km/h, 68.8 m | 73 km/h, 61.9 m | 52 km/h, 44.9 m, 4H | 6 km/h, 18.1 m, 4H |
| magpie900 | 133 km/h, 109 m | 62 km/h, 50.1 m | 0 km/h, 0.6 m, bogged | 12 km/h, 29.9 m |
| magpiemx | 96 km/h, 81.8 m | 80 km/h, 62.3 m | 39 km/h, 37.7 m | 9 km/h, 23.9 m |
| magpietrail | 66 km/h, 59.2 m | 59 km/h, 51.7 m | 1 km/h, 1.3 m, bogged | 9 km/h, 22.5 m |
| monarch | 77 km/h, 66.7 m | 75 km/h, 67.7 m | 57 km/h, 48.1 m, 4H | 6 km/h, 18.6 m, 4H |
| stringybark | 34 km/h, 26.9 m | 19 km/h, 14.9 m | 0 km/h, 0.6 m, bogged | 0 km/h, 13.2 m |
| troopy | 50 km/h, 44.8 m | 46 km/h, 39.5 m | 32 km/h, 30.2 m, 4H | 5 km/h, 20.2 m, 4H |
| wattle | 69 km/h, 54.3 m | 53 km/h, 40.5 m | 1 km/h, 1.1 m, bogged | 0 km/h, 10.5 m |
| wedgetail | 140 km/h, 112.3 m | 98 km/h, 78 m | 1 km/h, 1 m, 4H, bogged | 0 km/h, 9.9 m, 4H |
