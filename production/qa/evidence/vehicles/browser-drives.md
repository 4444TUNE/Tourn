# Every vehicle on every surface, in the game

Made by `tests/integration/game/driving.mjs` on 2026-12-30: the finished build, in Chromium, with Havok running. Asphalt, gravel and sand: the W key held for five seconds from rest, then the brakes checked. Off-road: nine seconds at walking pace over the offset moguls. Each cell is the speed at the end and how far it got. Four-wheel drive is switched on where the vehicle has it, off the hard surfaces only.

Bogged is the right answer for a road car, a truck or a road bike in deep dry sand, and for the small trail bike until its tyres are let down: with 10 psi it rides away (see proving-results.md). A two-wheel drive that stops on the moguls has a wheel in the air.

| Vehicle | Asphalt | Gravel | Sand | Off-road |
|---|---|---|---|---|
| banjo | 53 km/h, 43.6 m | 38 km/h, 34.9 m | 43 km/h, 39.4 m, 4H | 7 km/h, 19.7 m, 4H |
| brolga | 50 km/h, 47.5 m | 43 km/h, 39.2 m | 0 km/h, 0.4 m, bogged | 7 km/h, 17.1 m |
| bullocky | 79 km/h, 67.8 m | 61 km/h, 53.4 m | 1 km/h, 1.4 m, 4H, bogged | 6 km/h, 21.1 m, 4H |
| butcherbird | 104 km/h, 89.4 m | 53 km/h, 45.6 m | 0 km/h, 0.6 m, bogged | 4 km/h, 17.4 m |
| currawong | 100 km/h, 84 m | 53 km/h, 41.4 m | 0 km/h, 0.5 m, bogged | 0 km/h, 12 m |
| gibber | 55 km/h, 49.7 m | 51 km/h, 47.6 m | 39 km/h, 34.3 m, 4H | 7 km/h, 19.3 m, 4H |
| kestrel | 75 km/h, 69.5 m | 65 km/h, 58.8 m | 57 km/h, 54 m, 4H | 7 km/h, 19.1 m, 4H |
| kingfisher | 85 km/h, 73 m | 48 km/h, 39.8 m | 0 km/h, 0.5 m, bogged | 5 km/h, 16.5 m |
| lorikeet | 82 km/h, 78.5 m | 78 km/h, 75.8 m | 53 km/h, 50.5 m, 4H | 5 km/h, 18.5 m, 4H |
| magpie900 | 136 km/h, 119.7 m | 59 km/h, 46.1 m | 0 km/h, 0.7 m, bogged | 12 km/h, 30 m |
| magpiemx | 90 km/h, 71.4 m | 82 km/h, 64.9 m | 39 km/h, 36.8 m | 9 km/h, 23.7 m |
| magpietrail | 67 km/h, 61.7 m | 60 km/h, 51.1 m | 1 km/h, 1.3 m, bogged | 9 km/h, 21.9 m |
| monarch | 80 km/h, 75.5 m | 77 km/h, 73 m | 59 km/h, 58.6 m, 4H | 7 km/h, 19.4 m, 4H |
| stringybark | 34 km/h, 26.1 m | 15 km/h, 12.6 m | 0 km/h, 0.6 m, bogged | -1 km/h, 13.1 m |
| troopy | 50 km/h, 44.7 m | 49 km/h, 46.1 m | 31 km/h, 27.8 m, 4H | 9 km/h, 19.2 m, 4H |
| wattle | 73 km/h, 62.7 m | 53 km/h, 41.3 m | 1 km/h, 1.1 m, bogged | 0 km/h, 10.3 m |
| wedgetail | 143 km/h, 116.5 m | 96 km/h, 74.9 m | 1 km/h, 1 m, 4H, bogged | 0 km/h, 9.9 m, 4H |
