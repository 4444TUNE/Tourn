# Every vehicle on every surface, in the game

Made by `tests/integration/game/driving.mjs` on 2026-12-27: the finished build, in Chromium, with Havok running. Asphalt, gravel and sand: the W key held for five seconds from rest, then the brakes checked. Off-road: nine seconds at walking pace over the offset moguls. Each cell is the speed at the end and how far it got. Four-wheel drive is switched on where the vehicle has it, off the hard surfaces only.

Bogged is the right answer for a road car, a truck or a road bike in deep dry sand, and for the small trail bike until its tyres are let down: with 10 psi it rides away (see proving-results.md). A two-wheel drive that stops on the moguls has a wheel in the air.

| Vehicle | Asphalt | Gravel | Sand | Off-road |
|---|---|---|---|---|
| banjo | 52 km/h, 41.9 m | 38 km/h, 35.8 m | 42 km/h, 33.7 m, 4H | 6 km/h, 18.9 m, 4H |
| brolga | 45 km/h, 36.5 m | 43 km/h, 37.8 m | 0 km/h, 0.3 m, bogged | 7 km/h, 16.8 m |
| bullocky | 75 km/h, 58.5 m | 57 km/h, 45.4 m | 1 km/h, 1.2 m, 4H, bogged | 7 km/h, 19.9 m, 4H |
| butcherbird | 98 km/h, 77.3 m | 50 km/h, 37.9 m | 0 km/h, 0.6 m, bogged | 5 km/h, 16 m |
| currawong | 92 km/h, 66.6 m | 48 km/h, 36.9 m | 0 km/h, 0.5 m, bogged | 0 km/h, 12 m |
| gibber | 58 km/h, 49.1 m | 43 km/h, 34.8 m | 38 km/h, 30.9 m, 4H | 5 km/h, 18.5 m, 4H |
| kestrel | 66 km/h, 50.6 m | 57 km/h, 43.6 m | 56 km/h, 47.6 m, 4H | 7 km/h, 17.7 m, 4H |
| kingfisher | 83 km/h, 68.8 m | 46 km/h, 37.9 m | 0 km/h, 0.4 m, bogged | 5 km/h, 15.2 m |
| lorikeet | 79 km/h, 69.9 m | 72 km/h, 60.2 m | 51 km/h, 41.4 m, 4H | 8 km/h, 17.8 m, 4H |
| magpie900 | 134 km/h, 110.9 m | 59 km/h, 45.5 m | 0 km/h, 0.6 m, bogged | 11 km/h, 29.4 m |
| magpiemx | 85 km/h, 64 m | 77 km/h, 58.3 m | 39 km/h, 35.2 m | 9 km/h, 22.6 m |
| magpietrail | 65 km/h, 58.3 m | 59 km/h, 50.1 m | 1 km/h, 1.3 m, bogged | 9 km/h, 22.1 m |
| monarch | 79 km/h, 70.8 m | 74 km/h, 63.7 m | 57 km/h, 49.9 m, 4H | 4 km/h, 18.2 m, 4H |
| stringybark | 35 km/h, 24.4 m | 15 km/h, 12.9 m | 0 km/h, 0.5 m, bogged | 0 km/h, 13.2 m |
| troopy | 48 km/h, 40.5 m | 46 km/h, 40.6 m | 30 km/h, 26 m, 4H | 8 km/h, 17.8 m, 4H |
| wattle | 67 km/h, 51.4 m | 52 km/h, 39.6 m | 1 km/h, 1 m, bogged | 0 km/h, 10.4 m |
| wedgetail | 142 km/h, 114.5 m | 100 km/h, 80 m | 0 km/h, 0.9 m, 4H, bogged | 0 km/h, 15 m, 4H |
