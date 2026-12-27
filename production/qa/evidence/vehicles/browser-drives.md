# Every vehicle on every surface, in the game

Made by `tests/integration/game/driving.mjs` on 2026-12-27: the finished build, in Chromium, with Havok running. Asphalt, gravel and sand: the W key held for five seconds from rest, then the brakes checked. Off-road: nine seconds at walking pace over the offset moguls. Each cell is the speed at the end and how far it got. Four-wheel drive is switched on where the vehicle has it, off the hard surfaces only.

Bogged is the right answer for a road car, a truck or a road bike in deep dry sand, and for the small trail bike until its tyres are let down: with 10 psi it rides away (see proving-results.md). A two-wheel drive that stops on the moguls has a wheel in the air.

| Vehicle | Asphalt | Gravel | Sand | Off-road |
|---|---|---|---|---|
| banjo | 53 km/h, 43.8 m | 38 km/h, 35.4 m | 42 km/h, 34.2 m, 4H | 6 km/h, 18.9 m, 4H |
| brolga | 46 km/h, 38.6 m | 43 km/h, 37.6 m | 0 km/h, 0.4 m, bogged | 6 km/h, 18.1 m |
| bullocky | 80 km/h, 69.6 m | 57 km/h, 45.6 m | 1 km/h, 1.4 m, 4H, bogged | 8 km/h, 20.4 m, 4H |
| butcherbird | 97 km/h, 76.8 m | 51 km/h, 39.9 m | 0 km/h, 0.6 m, bogged | 6 km/h, 15.8 m |
| currawong | 100 km/h, 82.2 m | 48 km/h, 35.2 m | 0 km/h, 0.5 m, bogged | 0 km/h, 12 m |
| gibber | 60 km/h, 53.3 m | 49 km/h, 44.4 m | 38 km/h, 31.6 m, 4H | 6 km/h, 20.8 m, 4H |
| kestrel | 69 km/h, 56.2 m | 59 km/h, 46.3 m | 58 km/h, 59.2 m, 4H | 5 km/h, 18.2 m, 4H |
| kingfisher | 86 km/h, 75 m | 48 km/h, 40.5 m | 0 km/h, 0.5 m, bogged | 5 km/h, 15.8 m |
| lorikeet | 79 km/h, 69.9 m | 75 km/h, 67 m | 52 km/h, 43.2 m, 4H | 5 km/h, 18.6 m, 4H |
| magpie900 | 133 km/h, 108.4 m | 60 km/h, 46.6 m | 0 km/h, 0.6 m, bogged | 11 km/h, 29.4 m |
| magpiemx | 91 km/h, 71.8 m | 78 km/h, 60.1 m | 39 km/h, 37.6 m | 9 km/h, 22.7 m |
| magpietrail | 68 km/h, 63.8 m | 60 km/h, 56.4 m | 1 km/h, 1.3 m, bogged | 9 km/h, 22.5 m |
| monarch | 80 km/h, 73.4 m | 74 km/h, 63.7 m | 56 km/h, 47 m, 4H | 5 km/h, 18.5 m, 4H |
| stringybark | 34 km/h, 26 m | 19 km/h, 14.6 m | 0 km/h, 0.6 m, bogged | 0 km/h, 13.4 m |
| troopy | 51 km/h, 47.4 m | 47 km/h, 43.4 m | 32 km/h, 30.3 m, 4H | 9 km/h, 18.7 m, 4H |
| wattle | 72 km/h, 61.1 m | 55 km/h, 43 m | 1 km/h, 1.1 m, bogged | 0 km/h, 10.4 m |
| wedgetail | 146 km/h, 124.6 m | 100 km/h, 80.8 m | 1 km/h, 1 m, 4H, bogged | 0 km/h, 9.9 m, 4H |
