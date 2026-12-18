# TOUR'N AUS: Look Bible, Australia (research draft)

> **Status:** Draft v0.1, 2026-12-18. Art-director research for the visual reference.
> **Scope:** the whole map, with the North West Cape (the first detailed region) covered in depth.
> **Owners:** art-director (look); technical-artist (shaders, scatter, colour pipeline); user / creative-director (decisions).
> No game files were changed to write this.

---

## 0. How to read this document

**Confidence tags.** The coordinator stopped the research early. That came after the searches on North West Cape geology, Ningaloo, Yardie Creek and Vlamingh Head. Every value is tagged:

| Tag | Meaning |
|---|---|
| **[S]** | Confirmed by a source read in this research pass and linked inline. |
| **[A]** | **Approximate.** Comes from general knowledge, a photo-derived estimate or a Munsell-to-sRGB conversion. Not confirmed in this pass. **Every hex colour and every density figure is [A].** Treat them as starting values to tune by eye against reference photos, not as measurements. |
| **[calc]** | Computed from solar geometry or from the game's own code, to about ±1°. |

Section 9 lists, for each [A] value, the source that would confirm it.

**Colour convention.** Hex values are sRGB, as they would appear in a well-exposed photo of sunlit ground in mid-morning, out of shadow. Use them as albedo targets for textures and vertex colours *before* lighting. Convert them to linear before shading (see §6.9, which affects the current build).

**Contents.** §1 light, sky, seasons · §2 biome reference · §3 North West Cape · §4 palettes as config tables · §5 scatter density · §6 terrain colour rules · §7 ten things that read as real Australia, with a screenshot audit · §8 top changes and open decisions · §9 sources and verification queue.

---

## 1. Light, sky and seasons across the continent

### 1.1 Noon sun elevation by latitude and month [calc]

Elevation = 90° − |latitude − declination|, with south taken as negative. At noon the sun stands in the **north** whenever declination > latitude, and otherwise in the **south** (marked S). The mid-month declinations used are: Jan −21.3, Feb −13.0, Mar −2.4, Apr +9.6, May +18.8, Jun +23.3, Jul +21.5, Aug +13.8, Sep +2.9, Oct −8.5, Nov −18.4, Dec −23.3.

| Place (latitude) | Jan | Feb | Mar | Apr | May | Jun | Jul | Aug | Sep | Oct | Nov | Dec |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Darwin, Cape York, N Kimberley (12.5°S) | 81 S | 90 | 80 | 68 | 59 | 54 | 56 | 64 | 75 | 86 | 84 S | 79 S |
| **Exmouth, NW Cape (21.9°S)** | **89** | 81 | 71 | 59 | 49 | **45** | 47 | 54 | 65 | 77 | 87 | **89 S** |
| Alice Springs, Uluru, K'gari (23.7–25.3°S) | 88 | 79 | 69 | 57 | 48 | 43 | 45 | 53 | 63 | 75 | 85 | 90 |
| Nullarbor (Eucla), Perth (31.7–32°S) | 80 | 71 | 61 | 49 | 40 | 35 | 37 | 45 | 55 | 67 | 77 | 82 |
| Mildura, Murray, mallee, karri (34.2°S) | 77 | 69 | 58 | 46 | 37 | 33 | 34 | 42 | 53 | 64 | 74 | 79 |
| Snowy Mountains (36.5°S) | 75 | 67 | 56 | 44 | 35 | 30 | 32 | 40 | 51 | 62 | 72 | 77 |
| Hobart (42.9°S) | 68 | 60 | 50 | 38 | 28 | 24 | 26 | 33 | 44 | 56 | 66 | 70 |

**Rules for the game:**

- **The sun is in the north.** South of the Tropic of Capricorn (23.4°S), the noon sun stands in the north all year, so noon shadows point south. North of the Tropic the sun passes overhead in summer. Exmouth, at 21.9°S, just qualifies: around the December solstice its noon sun is about 1.5° *south* of overhead. [calc]
- **Sunrise azimuth** [calc]: cos(Az) = sin(declination) / cos(latitude), with Az measured from north. At Exmouth that gives about 115° (ESE) in December and about 65° (ENE) in June.
- **Tropical twilight is short.** In the tropics the sun climbs and sets steeply. Civil twilight at Exmouth lasts about 22–25 minutes and the golden light about 30–40 minutes [A]. In Hobart the golden hour lasts roughly twice as long [A].
- **Day length at Exmouth** [calc, ±10 min including refraction]: about 13 h 25 min in December and about 10 h 45 min in June.
- **Clock times at Exmouth.** Exmouth is on AWST at 114.1°E, so solar noon falls about 12:20–12:25. Sunrise is about 05:40 and sunset about 19:05 in late December; in late June, sunrise is about 07:00 and sunset about 17:50 [A; check against the Geoscience Australia sunrise calculator].
- **The current build is wrong for both seasons at the Cape.** It uses `SUNRISE 6.2` and `SUNSET 18.6`, and its sun path peaks at about 58° (`el = sin(πk)·1.05 − 0.03` rad in `index.html`) [calc]. See §7 item 5.

### 1.2 Sky and haze types [A]

| Type | When and where | Zenith | Horizon | Visibility | What it looks like |
|---|---|---|---|---|---|
| Dry and clear | Inland dry season; southern winter between fronts | `#2A64B4`–`#3A78C2` | `#BCD0E0`–`#CCDAE4` | 60–150+ km | Deep, saturated blue. Ranges 30–60 km away stay blue-violet with their form visible, never white. |
| Summer arid haze | Pilbara and Centre, Dec–Feb | `#4A80C0` | `#D2DCE2`–`#E0E4E4` | 30–60 km | A pale, glaring horizon. From late morning, heat shimmer and mirage over the plains and the bitumen. |
| Humid tropical | Wet season in the north, Nov–Apr | `#4A82C2` | `#DCE2E6`, near white | 10–30 km | Cumulus towering into cumulonimbus by afternoon, with flat bases at about 1–2 km. Storms. |
| Marine haze | Any coast with an onshore wind | `#3E78BE` | `#D6E0E6` | 15–40 km | Salt-spray haze over surf beaches and a softened sea horizon. |
| Dust | Inland ahead of fronts; Murray-Darling; Centre | Whole sky `#C9A27A` → `#A86A40` | Same | 0.1–5 km | Red-orange in iron-rich arid country, brown-grey from floodplain dust. The sun shows as a pale disc. |
| Smoke | North in the dry season (May–Nov); south in the bushfire season (Dec–Mar) | `#8FA6BE`, muted | `#BDB4A6`, brownish grey | 5–30 km | Yellowed, dimmed light and a red sun near the horizon. Blood-orange sunsets. |
| Southern winter front | Nullarbor, SW WA, Victoria, Tasmania | Overcast `#8E98A4`–`#B8C0C8` | Same | 5–20 km | Low stratocumulus, showers and drizzle. Cold. |
| Alpine | Snowy Mountains, High Country | `#1F5AAE`, very deep | `#C2D4E6` | Very clear | Fast-building cloud, fog banks, snow. |

**Shadow colour [A].** In clear dry air, blue sky light plus bounce from the ground fill the shadows. On red ground this makes shadows near the ground a warm violet-brown, and shadows higher up cool and blue. Keep the warm red-brown hemisphere ground colour the build already uses (`#7a4a30`).

### 1.3 Wet and dry seasons by region [A]

| Region | Wet | Dry | Notes |
|---|---|---|---|
| Tropical north (Kimberley, Top End, Cape York) | Monsoon Nov/Dec–Apr, after a build-up Oct–Dec | May–Oct | Cyclones Nov–Apr. Grass 2–3 m tall by the late wet. Burning through the dry. |
| Pilbara and NW Cape | Summer cyclones and tropical lows (Jan–Mar), plus winter cloudbands and fronts (May–Jul) | Aug–Dec driest | Low, erratic rain: about 250–300 mm a year at the Cape. Summer maxima about 37 °C, winter maxima about 24 °C. |
| Red Centre and deserts | Erratic summer storms | Most of the year | Frost on winter nights; summer days over 40 °C. |
| SW WA, Nullarbor, mallee, wheatbelt, SA, Victoria (Mediterranean) | Winter (May–Sep) | Summer (Dec–Mar) | The wheatbelt is green in winter and gold by November. Fire season in summer. |
| SE ranges and alpine | Year-round; snow Jun–Sep/Oct | — | Lasting snow cover above about 1,500 m. Summer wildflowers. |
| Subtropical east coast | Summer (Dec–Mar) | Late winter to spring | Humid, with storms and the remnants of cyclones. |
| Murray-Darling | Winter rain in the south, summer rain in the north | — | River levels follow rain far upstream, so floods can arrive in dry local weather. |

---

## 2. Biome reference

Each biome covers landform and rock, ground colours, plants, water, and sky and weather. All hex colours here are [A]. The config tables are in §4 and the densities in §5.

### 2.1 Pilbara and North West Cape: red ranges, spinifex plains, white beaches, fringing reef

**Landform and rock**

- **Pilbara ranges** (Hamersley, Chichester) [A]: ranges of banded iron formation and basalt with flat-topped ridges. Scree slopes of dark ironstone run down to gorges (Karijini) whose walls are layered red-brown and purple. Dry rock is `#5E2A1C`–`#8A3E26`, with dark desert varnish at `#3A2018`.
- **Breakaways and mesas** (Gascoyne, inland Pilbara) [A]: a laterite or silcrete cap rock over pale, weathered rock. The cap is dark and ferruginous (`#6A3424`). The face below it is pale pink-white to ochre (`#D8BFA0`–`#C08A5E`) and ends in a talus apron. In laterite breakaways the cap is usually **darker** than the face. A **paler** cap is right only for calcrete and limestone, as on Cape Range.
- **North West Cape**: Cape Range is a limestone anticline running about 100 km north–south, with about 450 m of structural relief [S: [DBCA Explore Parks, Mega geology](https://exploreparks.dbca.wa.gov.au/get-inspired/mega-geology)]. Its landforms are karst, gorges and stepped terraces (see §3).
- **Coast**: a fringing reef encloses a shallow lagoon along the western side of the peninsula [S: [Ningaloo Marine Park management plan 1989–1999](https://library.dbca.wa.gov.au/FullTextFiles/008618.pdf)]. Onshore come white carbonate beaches and coastal dunes [A].

**Ground [A]**

- Red earths and red sands: dry `#8E3B22`–`#B5562F`.
- Dusty tracks: `#B07050`–`#C98E70`. Tracks are paler and pinker than the ground beside them, because the fines are churned up and cover the surface.
- Wet ground: `#5E2416`–`#7A3020`.
- "Pindan" is the name for the more orange sandy soil of the Kimberley coast around Broome. On the NW Cape the soils are not usually called pindan.

**Plants [A]**

| Plant | Height | Spacing and cover | Colour |
|---|---|---|---|
| Spinifex (*Triodia*) hummocks | 0.3–1.0 m; seed heads add 0.5–1 m after good rain | 0.5–2 m across; old hummocks die from the centre into rings 2–4 m across; 30–60 % cover on sandplain | Soft spinifex (*T. epactia* / *T. pungens* group): green-grey to yellow-green, ageing to straw gold. Hard spinifex (*T. wiseana*): blue-grey-green, on stony and limestone ground. |
| *Acacia* shrubs (*A. bivenosa*, *A. tetragonophylla*, *A. sclerosperma*, *A. coriacea*) | 1–4 m | 30–200 per ha | Grey-green phyllodes. Golden flowers Jun–Sep after rain. |
| Snappy gum (*Eucalyptus leucophloia*) | 3–8 m | Sparse | White-cream bark. Grows on the rocky Pilbara hills, **not** on the Cape's coastal plain. River red gum and coolibah line the bigger creeks. |
| Seasonal colour | — | — | *Senna*, *Eremophila*, mulla mulla (*Ptilotus*, pink-purple), Sturt's desert pea (red with a black boss). |
| Termite mounds | 0.3–2 m | Patchy | The colour of the local soil. Common on red sandplain in parts of the Pilbara and Gascoyne and along the Minilya–Exmouth Road. |

**Water [A]**

- Most creeks are dry: braided beds of pale grey-pink sand and rounded cobbles (`#C9B8A4`), lined by a band of taller, greener trees.
- Gorge pools are clear, emerald to teal over pale rock (`#2E6B5A`–`#3F8C88`).
- After a cyclone, floods run opaque red-brown (`#8A4A2C`) for days.

**Sky and weather [A]:** dry and clear for most of the year, with summer haze. Cyclone season runs Nov–Apr. Dust comes ahead of fronts, and smoke from dry-season fires.

### 2.2 Red Centre and desert dunes: Simpson, Great Victoria, MacDonnell Ranges, Uluru

**Landform [A]**

- **Simpson Desert**: parallel longitudinal dunes trending roughly NNW–SSE. They are typically 10–30 m high, 0.2–1 km apart, and run for tens to hundreds of kilometres. The crests are bare, loose and sharp. Spinifex and canegrass grow on the flanks. The swales between are flat, with gibber, claypans and sometimes salt lakes. Big Red (Nappanerica) near Birdsville is about 40 m high.
- **Great Victoria Desert**: lower, better-vegetated linear dunes, trending roughly east–west, with sandplain between.
- **MacDonnell Ranges**: long parallel quartzite strike ridges, red-orange in sun and violet-grey in shade. Gaps and chasms cut through them, with permanent waterholes.
- **Uluru and Kata Tjuta**: Uluru is a monolith of arkose; Kata Tjuta is domes of conglomerate.
- **Gibber plains**: a lag of silcrete stones, polished and varnished dark chocolate to black (`#3E2A22`–`#6E3B26`), on pale clay-loam (`#C8A27C`). The stones nearly touch and cover 60–90 % of the ground.

**Ground [A]**

| Surface | Colour |
|---|---|
| Simpson dune crest | `#C4582C` (range `#B84E28`–`#D06A38`) |
| Swale | `#B0754F` |
| Claypan | dry `#C9B9A0`; wet `#8E7E66`, with sheet water |
| Great Victoria sand | `#B9572E`–`#C9663A` |
| Wet red sand | `#7A3220` |

**Plants [A]**

| Plant | Height | Spacing and cover | Look |
|---|---|---|---|
| Spinifex (*T. basedowii* and others) | 0.3–0.8 m | 20–50 % cover | Rounded hummocks |
| Sandhill canegrass (*Zygochloa paradoxa*) | 1–2 m | Clumps on dune crests | — |
| Mulga (*Acacia aneura*) | 3–8 m | From scattered to dense groves, 100–1,000+ per ha | Grey-green |
| Desert oak (*Allocasuarina decaisneana*) | 6–15 m | On deep red sand | Young trees are dark, upright poles; adults have dark, drooping crowns. |
| Ghost gum (*Corymbia aparrerinja*) | — | On ranges and creeks | Chalk-white bark |
| Coolibah | — | On floodouts | — |
| After rain | — | — | Yellow and white everlasting daisies, purple parakeelya, a green flush across the swales |

**Water [A]**

- Claypan water: milky cream-brown, `#B8A07E`.
- Rockholes and gorge pools: dark green-black, `#2D4A3E`.
- Salt lakes such as Kati Thanda–Lake Eyre: white crust, `#E8E4DA`; sometimes pink when flooded.

**Sky [A]:** the deepest dry-season blue anywhere on the map. Frosty, clear winter nights and summer storms with virga. Red dust storms. An exceptionally dark night sky.

### 2.3 Tropical savanna: Kimberley, Top End, Cape York

**Landform [A]**

- **Kimberley**: sandstone plateaus, gorges and tiered ranges (King Leopold Ranges). The Bungle Bungle domes are banded orange (iron oxide) and grey-black (cyanobacteria).
- **Top End**: lateritic plains, the Arnhem Land sandstone escarpment, and floodplains of black cracking clay.
- **Cape York**: red and yellow earths; the bauxite around Weipa is deep red.

**Ground [A]**

| Surface | Colour |
|---|---|
| Laterite and red earths | `#8E4A2C`–`#A0522D` |
| Yellow earths | `#B88A55` |
| Sandstone | `#B5673A` |
| Black-soil plain | dry `#45403A`; wet `#26231F` |
| Burnt ground | ash `#7E7A74` → black `#1F1C1A` |

**Plants [A]**

| Plant | Height | Spacing and cover | Look |
|---|---|---|---|
| Eucalypt open forest and woodland (Darwin woollybutt *E. miniata*, Darwin stringybark *E. tetrodonta*, bloodwoods) | 10–25 m | 100–300 trees per ha; 20–50 % canopy cover | — |
| Annual sorghum (spear grass) understorey | 1–3 m | — | Green in the wet (Jan–Mar), straw by May, then burnt in patches through the dry |
| Pandanus and paperbark (*Melaleuca*) | — | On creeks and swamps | — |
| Boab (*Adansonia gregorii*), Kimberley only | 5–15 m | — | Bottle-shaped trunks; bare in the dry |
| Livistona palms and cycads | — | — | — |
| Cathedral termite mounds | up to 5–8 m | — | — |
| Magnetic termite mounds | 2–4 m | — | Flat slabs aligned north–south |

**Water [A]**

| Water | Colour |
|---|---|
| Wet-season floods | Silty tan-brown, `#8C6E48` |
| Dry-season billabongs | Olive-black with waterlilies, `#3A4A30` |
| Spring-fed creeks | Clear blue-green over white sand, `#4E9A8C` |
| Estuaries (crocodile country) | Murky olive, `#6B6A48` |
| Gorge plunge pools | Deep green |

**Sky and weather [A]**

- **Wet season (Nov/Dec–Apr):** humid, towering storms, a white horizon.
- **Dry season (May–Oct):** clear mornings. Smoke from early-dry burns (May–Jul) and late-dry fires (Aug–Nov) gives orange sunsets.
- **Build-up (Oct–Dec):** heavy heat and haze.

### 2.4 Nullarbor

**Landform [A]:** a vast, flat, essentially treeless limestone plain. It is karst country, with dolines, blowholes and large caves. It ends at the Bunda Cliffs on the Great Australian Bight, which are about 60–120 m high and sheer, with cream-white limestone over darker, browner lower beds.

**Ground [A]:** a thin red-brown calcareous loam (`#93603F`–`#B47E55`), with calcrete and limestone rubble showing through (`#C4B8A2`–`#E0D8C8`). After rain the loam darkens to `#6A4430`.

**Plants [A]**

- Bluebush (*Maireana sedifolia*): 0.5–1.2 m, silvery blue-grey.
- Saltbush (*Atriplex vesicaria*): 0.3–0.6 m, grey-green.
- Together they form a low chenopod shrubland with 10–30 % cover, shrubs 1–4 m apart.
- Myall (*Acacia papyrocarpa*) and mallee woodland grow at the plain's edges.
- Short-lived grasses turn green briefly after winter rain.

**Water [A]:** there is no surface water on the plain, because it drains through the karst. At the cliffs the Southern Ocean is deep navy-teal (`#1E4E6E`–`#123A5A`), with heavy swell and white foam.

**Sky [A]:** an enormous sky over a dead-flat horizon. Low grey cloud on winter cold fronts, dust, and summer heat.

### 2.5 Mallee and wheatbelt

**Landform [A]:** gently undulating plains with granite inselbergs, like Wave Rock's grey-pink granite with dark vertical streaks. Chains of salt lakes and sandplain. Cleared farmland, with remnant bush left in strips along the roads.

**Ground [A]**

| Surface | Colour |
|---|---|
| Yellow sandplain | `#C9B48A` |
| Red-brown loam | `#8E4E30` |
| Grey clay | `#8C8478` |
| Salt-lake crust | `#ECEAE4`, with red samphire at the edges (`#8E3A36`) |

**Plants [A]**

- **Mallee eucalypts:** multi-stemmed from a lignotuber, 2–8 m tall, 20–40 % canopy cover, about 500–1,500 stems per ha. Glossy olive leaves and bark that sheds in ribbons.
- **Spinifex** (*Triodia scariosa*) grows under the Murray mallee.
- **Heath** of banksia and grevillea grows on the sandplain.
- **Woodland remnants:** salmon gum (*E. salmonophloia*, about 20–25 m tall, with salmon-pink bark in summer), wandoo (white bark) and York gum.

**Crops [A]**

| Crop | Colour |
|---|---|
| Wheat and barley | Green Jun–Aug (`#6F9A3A`) → gold Oct–Dec (`#D7B868`) → stubble (`#CDB98F`) |
| Canola | Yellow Aug–Sep, `#E8C91E` |
| Ploughed fallow | `#8E6A4A` |

**Water [A]:** brown farm dams (`#8A7556`). Salt-lake water is milky aqua (`#A9C8C0`) and sometimes pink.

**Sky [A]:** a Mediterranean climate. In autumn, dust blows off the paddocks and smoke rises from stubble burning.

### 2.6 Temperate forests: karri, jarrah, mountain ash

**Landform [A]**

- **SW WA:** jarrah grows on the laterite plateau, which river valleys cut through; karri grows on the deep loams of the high-rainfall south.
- **Victoria and Tasmania:** steep ranges with tall wet forest in the gullies.

**Ground [A]:** lateritic gravel `#9A5A36`, karri loam `#6A3A26`, leaf litter `#6B5236` (wet: `#3E3022`). The floor is a mosaic of logs, bark strips and litter, with very little bare soil.

**Plants [A]**

| Plant | Height | Look |
|---|---|---|
| Karri (*E. diversicolor*) | up to about 80–90 m | Smooth bark, pale grey-cream, shedding in summer to show salmon-orange |
| Jarrah (*E. marginata*) | 30–40 m | Rough, stringy red-brown bark |
| Marri (*Corymbia calophylla*) | — | Honey-coloured flowers and large gumnuts |
| Understorey: karri hazel, karri wattle, bracken | 3–8 m | Dense |
| Mountain ash (*E. regnans*) | up to about 90–100 m | — |
| Tree ferns (*Dicksonia antarctica*) | 2–6 m | In gullies |

- Canopy colour runs from dark green (`#3E5230`) to blue-green (`#4C5E48`).
- Big trees stand 20–150 per ha.

**Water [A]:** SW WA rivers are tannin-stained, tea-black in deep water (`#3A2A18`) and amber in the shallows (`#6E4A26`). Victorian mountain streams run clear over brown stones.

**Light [A]:** moist air, dappled green light and shafts of sun through mist. Long golden summer evenings at these higher latitudes.

### 2.7 Alpine: Snowy Mountains, Victorian High Country

**Landform [A]**

- **Kosciuszko:** a rounded high plateau. Mt Kosciuszko (2,228 m) is Australia's highest point. Granite tors, boulder fields, glacial cirque lakes such as Blue Lake, and deep valleys.
- **Victorian High Country:** the basalt Bogong High Plains and steep forested spurs.

**Ground and rock [A]:** granite grus `#B8ADA0` and dark, peaty alpine humus `#3A3028`. The tors are `#A7A39B`, with orange (`#C78A3A`) and black (`#3A3734`) lichen.

**Plants [A]**

| Plant | Height | Look |
|---|---|---|
| Snow gum (*E. pauciflora*) | 3–10 m | Twisted and multi-stemmed. Bark streaked cream, olive, red and grey, brightest after rain. Forms subalpine woodland up to the treeline at about 1,800–1,850 m. |
| Tussock grass (*Poa*), above the treeline | — | Silver-gold, `#B9AD7E` |
| Heath | — | `#5E6A48` |
| Herbfields | — | White snow daisies and yellow billy buttons, Dec–Feb |
| Sphagnum bogs | — | — |
| Alpine ash (*E. delegatensis*) forest, below the snow gums | — | Grey dead "stags" above dense regrowth, after the 2003, 2006 and 2019–20 fires |

**Water [A]:** clear, cold streams over granite (`#6E8C8A`); tea-coloured bog pools (`#4A3A22`).

**Snow and weather [A]:** the snow season runs roughly June to September or October. Sunlit snow is `#F4F6F8`; snow in shade turns blue (`#B8C6D8`). Mild summers with fast afternoon storms, fog, and possible frost in any month.

### 2.8 Subtropical rainforest: Gondwana Rainforests (Lamington, Border Ranges, Dorrigo)

**Landform [A]:** eroded shield-volcano calderas (the Tweed caldera around Mt Warning), basalt cliffs and plateaus, deep valleys and waterfalls.

**Ground [A]:** red-brown basalt krasnozem, `#6E3524` (wet: `#4A2418`). It is almost always hidden under litter and roots. Moss on rock is `#4F6B32`.

**Plants [A]**

- A closed canopy in several layers, 30–45 m tall, covering 85–95 % of the sky. Only a few percent of open-sky light reaches the floor.
- Hoop pine (*Araucaria cunninghamii*) emerges above the canopy.
- Strangler figs with buttress roots; booyong.
- Bangalow and piccabeen palms, 10–20 m.
- Epiphytes (staghorn, elkhorn and bird's-nest ferns) and lianas.
- Mossy Antarctic beech (*Nothofagus moorei*) on high, cold sites.
- Foliage is `#2E4A2A` in shade and `#5E7A34` in sun.

**Water [A]:** clear creeks over dark basalt (`#4A5E4A`); waterfalls with white foam and spray.

**Sky [A]:** often misty or cloudy on the heights, with summer storms and humid haze.

### 2.9 Coastal heath and dunes: K'gari, Stockton Bight

**Landform [A]**

- **K'gari (Fraser Island):** the world's largest sand island, about 120 km long. High dunes, coloured sand cliffs, perched freshwater dune lakes and rainforest growing on sand. Its long surf beach is used as a highway at low tide.
- **Stockton Bight (NSW):** a mobile dune field more than 30 km long, often described as the largest moving coastal sand mass in the southern hemisphere. Its bare dunes reach about 30–40 m.

**Ground [A]**

| Surface | Colour |
|---|---|
| Quartz beach | dry `#E9DFC8`; wet `#B8AA90` |
| Dune sand | `#EEE6D2` |
| Stockton bare dunes | `#E6D8BC` |
| K'gari coloured sands | orange `#C8763A`, red `#A8452E`, yellow `#D9B060`, white `#EDE7D8` |

**Plants [A]**

- **Beach spinifex** (*Spinifex sericeus*) sends silvery runners across the foredune: 0.2–0.5 m tall, 10–40 % cover. It is a different plant from desert *Triodia*, and the game should keep the two apart.
- **Pigface** (*Carpobrotus*), with pink-purple flowers.
- **Coastal wattle and coastal tea tree**, 1–4 m, on the hind dunes.
- **Wallum heath** (banksia, grass trees, *Melaleuca*), 0.5–3 m, on the sandplain.
- **She-oaks** (*Casuarina*) along the edge of the beach.
- **Satinay and kauri rainforest** on K'gari's older dunes.

**Water [A]**

- Perched lakes come in two kinds. White-silica lakes like Lake McKenzie run from pale shallows (`#9FDCD8`) to deep blue (`#2E7FA6`). Tannin lakes are brown, `#4A2A16`.
- Creeks run crystal clear over white sand.
- Surf: nearshore green-teal `#3E8C9A`, deeper water `#1E5E86`, foam `#F4F6F4`.

**Sky [A]:** humid, with salt-spray haze, summer storms and trade-wind cloud.

### 2.10 Murray-Darling floodplains

**Landform [A]:** flat alluvial plains. Meandering rivers with high cut banks and sand bars, anabranches, and billabongs (oxbows). Lunettes on the east side of lakes. Red sandy mallee rises between the floodplains.

**Ground [A]:** grey cracking clay, crazed into polygons: `#7A7064` dry, `#3E3830` wet. Red sandy rises `#A8643E`; river sand bars `#D8C8A8`.

**Plants [A]**

| Plant | Height | Spacing | Look |
|---|---|---|---|
| River red gum (*E. camaldulensis*) | 15–30 m | In belts along the channels, 10–30 m apart; 40–150 per ha in forests such as Barmah | Massive leaning trunks; smooth, mottled grey-white-cream bark; sparse grey-olive crowns |
| Black box (*E. largiflorens*) | 10–15 m | On the higher floodplain | Dark, rough bark |
| Coolibah | — | Further north, on the Darling | — |
| Lignum (*Duma florulenta*) | 1–3 m | In swamps | Tangled grey-green shrubs |
| Dead trees ("stags") | — | Standing in billabongs | Grey |

**Water [A]**

| Water | Colour |
|---|---|
| Murray | Olive-green-brown, `#5E6A4A` |
| Darling | Milky café-au-lait clay, `#8A7A5A` |
| Billabongs | Olive, `#4A5238`, with mirror reflections |
| Blackwater after floods | Tea-dark, `#2E2416` |
| Algal blooms | Bright green in hot, low-flow summers |

**Sky [A]:** hot, dry summers with dust storms. Morning fog over the rivers in winter.

---

## 3. North West Cape in detail

### 3.1 Cross-section from west to east

1. **Indian Ocean.** Deep blue beyond the reef. Ningaloo is a fringing barrier reef enclosing a shallow lagoon on the western side of the Cape Range Peninsula [S: [Ningaloo plan 1989–99](https://library.dbca.wa.gov.au/FullTextFiles/008618.pdf)].
   - The habitat zones run reef crest → reef flat → lagoon, and the lagoon includes shallow sands [S: [Commonwealth Ningaloo marine resources review](https://www.agriculture.gov.au/sites/default/files/documents/ningaloo-marine-resources.pdf), section headings].
   - The lagoon is a few hundred metres to a few kilometres wide [A]. The reef comes closest to shore at Turquoise Bay and Coral Bay [A].
2. **Beach.** White carbonate sand made of shell and coral grit, very bright. Limestone rock platforms at the points [A].
3. **Coastal dunes.** Low, white to cream, with beach spinifex and shrubs [A].
4. **Coastal plain.** A few kilometres wide [A]. Orange-tan to red sand over limestone, with spinifex and low *Acacia* shrubland. Dry outwash fans from the gorges cross it.
5. **Terraces.** The range rises in steps: flat benches separated by escarpments. As the range rose, its margins built up fringing lagoon deposits, and continued uplift turned them into terraces [S: [DBCA cave report](https://library.dbca.wa.gov.au/FullTextFiles/200111.pdf); [WA Museum, geomorphology of Cape Range–Exmouth Gulf](https://museum.wa.gov.au/research/records-supplements/records/geomorphology-and-late-cenozoic-geomorphological-evolution-cape)].
6. **Cape Range.** A limestone plateau and ridges, up to roughly 300 m high [A].
   - Gorges cut deep into both flanks. On the west are Yardie Creek and Mandu Mandu Gorge [S: [DBCA Mandu Mandu](https://exploreparks.dbca.wa.gov.au/site/mandu-mandu-gorge); [DBCA Yardie Creek](https://exploreparks.dbca.wa.gov.au/site/yardie-creek)].
   - On the east is Shothole Canyon [S: [WASG Cape Range karst](https://wasg.org.au/wa-caving-areas/cape-range/cape-range-karst)], along with Charles Knife Canyon [A].
7. **East side.** A plain slopes down to Exmouth Gulf. On it are Exmouth town, the naval communication station's masts and Learmonth, and the gulf shore is lined with mangroves [A].

### 3.2 Cape Range limestone

**Geology [S unless marked]**

- **Three main units**, oldest and lowest first:
  - **Mandu Calcarenite:** chalky to marly. It shows in the lower parts of the gorges, especially Shothole Canyon [S: [WASG](https://wasg.org.au/wa-caving-areas/cape-range/cape-range-karst)].
  - **Tulki Limestone:** hard and crystalline, white in its top layers and pinkish lower down. It holds most of the caves [S: [WASG](https://wasg.org.au/wa-caving-areas/cape-range/cape-range-karst); [DBCA cave report](https://library.dbca.wa.gov.au/FullTextFiles/200111.pdf)].
  - **Trealla Limestone:** youngest and highest, and largely eroded off the top of the range [S].
- **Structure:** an anticline about 100 km long north–south with about 450 m of structural relief [S: [DBCA Mega geology](https://exploreparks.dbca.wa.gov.au/get-inspired/mega-geology)]. The terraces are cut into the Tulki Limestone and the Pilgramunna Formation [S: [WA Museum](https://museum.wa.gov.au/research/records-supplements/records/geomorphology-and-late-cenozoic-geomorphological-evolution-cape)].
- **Archaeology:** Mandu Mandu Gorge holds archaeological material about 30,000–34,000 years old. Sources differ on the exact figure [S].

**Look direction [A]**

- **Weathered surfaces** are grey to buff (`#9E968A`–`#BFAE92`), with dark grey-black streaks of lichen and staining. The texture is karst: pitted and honeycombed, with solution flutes and sharp-rimmed cavities.
- **Gorge cliff faces** are dominated by orange-red to rust iron staining (`#B5653A`–`#C98A55`). Yardie Creek is described as having "red limestone cliffs" [S: [Coral Coast, Yardie Creek](https://www.australiascoralcoast.com/destination/exmouth/cape-range-national-park/yardie-creek)]. Fresh breaks are pale cream (`#DCD2BE`) and the lower bands pink (`#D2A88E`). Caves and overhangs show as black holes.
- **Gorge floors** are rubble of pale limestone cobbles, angular to rounded (`#D8D0C0`). The chalky Mandu shows white at the base (`#E2DCCC`).
- **The plateau top** is limestone pavement and rubble, with spinifex in the soil pockets. Between 30 % and 70 % of the rock is exposed.
- **Do not reuse the inland breakaway look for Cape Range.** From a distance the range reads as pale grey-buff with orange-rust gorges, stepped terraces and caves. It is not red rock with pale caps.

### 3.3 Coastal plain and the Minilya–Exmouth Road [A]

- **The road.** The Minilya–Exmouth Road leaves the North West Coastal Highway at the Minilya roadhouse and runs about 220 km north to Exmouth, passing the Coral Bay turn-off on the way. It crosses flat to gently rolling red sandplain covered in spinifex hummock grassland, with scattered *Acacia* shrubs, termite mounds in patches and low red dunes in places.
- **What a driver sees.** Long straight bitumen with red shoulders, white guide posts and cattle grids. Roos and emus at dawn and dusk under a big sky. Nearing Exmouth, the long, low line of Cape Range rises on the left.
- **The west-side coastal plain** is paler: more tan-orange sand than the red plain to the east. Limestone shows through, among spinifex, *Acacia* and low heath. Tracks to the beaches cross white dunes.

### 3.4 Yardie Creek

**Confirmed [S: [DBCA Yardie Creek](https://exploreparks.dbca.wa.gov.au/site/yardie-creek); [Coral Coast](https://www.australiascoralcoast.com/destination/exmouth/cape-range-national-park/yardie-creek); [Yardie Creek boat tours](https://www.australiascoralcoast.com/products/yardie-creek-boat-tours)]**

- **Setting:** a gorge with sheer red limestone cliffs.
- **Walks:** a gentle 1.2 km nature walk with lookouts over the gorge, the creek mouth and the reef, and a gorge trail of about 2 km graded Class 4.
- **Access:** one-hour boat tours run from a jetty. The gorge is about 90 minutes' drive from Exmouth.
- **Wildlife:** black-flanked rock-wallabies are often seen resting on the steep cliffs. Ospreys and sea eagles nest in small caves in the cliff face. Egrets, nankeen night herons and brahminy kites are also reported.

**Approximate [A]**

- **Water:** permanent, deep, still and clear. It reads blue-green to deep teal inside the gorge (`#2F6F78`) and turquoise near the mouth.
- **The mouth:** a sand bar closes it for much of the time. The coast track crosses it as a 4WD crossing whose depth varies.
- **Plants:** figs and shrubs on the ledges, sedges and reeds at the waterline.
- **Mangroves at the mouth: not confirmed in this pass.** The Cape's known mangrove stands are at Mangrove Bay and along Exmouth Gulf. Check before placing mangroves at Yardie (see §9).

**Game use:** the signature is the orange-red cliffs, the dark cave holes, wallabies on the ledges and glassy water.

### 3.5 Turquoise Bay, Osprey Bay and the west-coast beaches [A]

- **Turquoise Bay:** a white sand point with lagoon water right off the beach and the reef close in. It is known for a drift snorkel, carried along the shore by a current. The water runs from pale aqua at the edge to vivid turquoise.
- **Osprey Bay:** a small bay with a campground. Ospreys build stick nests on the headlands and on poles.
- **Other beaches** share the same palette: Sandy Bay, Lakeside, Mandu, Neds Camp, and Oyster Stacks, which has limestone stacks at the water's edge.

### 3.6 Ningaloo lagoon colours [A]

Colours as seen from the shore with a high sun on a calm day:

| Zone | Depth | Bottom | sRGB |
|---|---|---|---|
| Swash and wet sand | 0 | Sand | `#D8D2C2` |
| Edge | 0–0.3 m | White sand | `#D4EFE8` |
| Shallows | 0.3–1.5 m | White sand | `#A6E6DE` → `#6FD6D2` |
| Lagoon sand | 1.5–4 m | White sand | `#3EC4C8` → `#22A7BA` |
| Coral bommies, algae and seagrass patches | 1–5 m | Coral or algae | `#4F6A68`, `#5C564F` (brown-violet-olive patches) |
| Reef flat at low tide | 0–0.5 m | Reef pavement | `#8C7A60`, with pools |
| **Reef crest** | Breaking | — | A **white line**, `#F4F6F4`, unbroken except at the passes |
| Outside the reef | 10–30 m | Sand and reef | `#1A74A6` → `#135C92` |
| Offshore | 50 m+ | — | `#0C3F78` → `#08305E` |

**How the colours change:**

- With a high sun the lagoon is at its most saturated.
- With a low sun the surface reflects the sky, and the water turns grey-white.
- Afternoon southerlies add whitecaps and lower the saturation.
- Cloud shadows lay dark patches over the water.
- The defining signal is the white line of surf on the reef crest, a few hundred metres to a kilometre or more offshore.

### 3.7 Vlamingh Head Lighthouse

**Confirmed [S: [inHerit, Vlamingh Head Lighthouse Group](https://inherit.dplh.wa.gov.au/Public/Inventory/Details/af859959-f162-47f5-b7bf-f2c7baa99357); [Shire of Exmouth history factsheet](https://www.exmouth.wa.gov.au/profiles/exmouth/assets/clientdata/factsheets_history.pdf); [WA Museum, Exmouth tourism: lighthouse](https://museum.wa.gov.au/exmouth-our-town/exmouth-tourism/tourism-sea-and-land/tourism-fishing/tourism-camping/tourism-lighth); [Wikipedia](https://en.wikipedia.org/wiki/Vlamingh_Head_Lighthouse)]**

- **History:** it stands on Vlamingh Head, north of Exmouth near the tip of the cape. Shipwrecks prompted it, including the SS *Mildura* in 1907. Building began in November 1911 (one source says 1910), and it was commissioned in 1912.
- **Construction:** shuttered stone. The Heritage Council calls it a good representative example of that construction from the early 1900s.
- **Status:** it no longer operates; Wikipedia gives 1969 as the year it was deactivated. It has been restored, and the Shire says it can still run on a kerosene lamp.
- **The heritage group** includes the keepers' quarters, now part of a caravan park, and a WWII radar site nearby.
- **The view:** it is one of the few places in Australia where you can watch both sunrise and sunset over the sea.

**Look [A]:** a short white tower with a lantern, on a hilltop lookout above the tip of the cape. Humpbacks are visible offshore in season. **Check colours and proportions against heritage photographs before modelling.**

### 3.8 Exmouth town [A]

- **Origin:** the town was built in the late 1960s to support the naval communication station (Harold E. Holt).
- **The masts:** the station's very-low-frequency radio masts stand on the plain north of town. The tallest is about 387 m, and red obstruction lights show at night. They are the dominant vertical landmark for tens of kilometres.
- **The town:** low-rise, with single-storey homes and wide red-dirt verges. A marina lies to the south and a small centre in the middle. Emus and roos wander through. Learmonth airport is about 35 km south.
- **The light:** the sun rises over Exmouth Gulf and sets behind Cape Range.

### 3.9 Coral Bay [A]

- A small settlement about 150 km south of Exmouth, on Bills Bay.
- Coral gardens start within metres of a white beach, in a pale turquoise lagoon.
- Red dunes and sandplain run down to meet the white sand.
- There is a resort, caravan parks and a boat ramp at nearby Maud's Landing, and boats take visitors out to see manta rays.

### 3.10 Vegetation list with game roles [A]

| Plant | Where | Height (m) | Spread (m) | Dry-season colour | After rain / in flower | Game kind |
|---|---|---|---|---|---|---|
| Soft spinifex (*Triodia epactia* / *pungens* group) | Sandplain | 0.3–0.8 (seed heads to 1.5) | 0.5–2 | Straw-olive `#B7A066` | Green `#8E9A5C`; golden seed haze `#D9C890` | `spinifex` |
| Hard spinifex (*T. wiseana*) | Limestone, stony slopes | 0.3–0.6 | 0.5–1.5 | Blue-grey `#8A9478` | Greener | `spinifexHard` (new) |
| *Acacia* shrubs (*A. bivenosa*, *A. tetragonophylla*, *A. sclerosperma*, *A. coriacea*) | Plain and slopes | 1–4 | 1–4 | Grey-green `#7B8462` | Gold flowers `#E9C33A`, Jun–Sep | `shrub` |
| Snakewood (*Acacia xiphophylla*) | Inland plains along the Minilya road (check the range) | 3–6 | 3–6 | Dark grey-green `#5E6650` | — | `treeSmall` (new) |
| Corkwood (*Hakea lorea*) | Sandplain | 3–6 | 2–3 | Grey-green pendulous needles, corky bark | Cream-yellow flower spikes | `treeSmall` |
| *Eremophila*, *Senna*, mulla mulla (*Ptilotus*), saltbush | Plain | 0.3–2 | 0.4–1.5 | Grey to silver-grey | Purple, yellow and pink flowers | `shrubFlower` / `saltbush` |
| Rock figs (*Ficus* spp.) | Gorge walls and cliffs | 2–8 | Roots spread over the rock | Dark glossy green `#3F5A32` | — | `figCliff` (new) |
| Beach spinifex (*Spinifex longifolius*) | Foredunes | 0.3–0.8 | Runners | Silver-green `#A9AE88` | — | `duneGrass` |
| Thick-leaved fan flower (*Scaevola crassifolia*) and other dune shrubs | Dunes | 0.5–1.5 | 1–3 | Olive `#6E7A50` | Pale mauve flowers | `duneShrub` (new) |
| Grey mangrove (*Avicennia marina*) | Mangrove Bay, Exmouth Gulf | 2–6 | Dense stands | Olive-grey-green `#5E6E46`, with pencil-like breathing roots (pneumatophores) | — | `mangrove` (new) |
| Stilt mangrove (*Rhizophora stylosa*) | Gulf creeks | 2–6 | Prop roots | Glossy green `#4F6236` | — | `mangrove` |
| River red gum (*E. camaldulensis*) | Larger creeks inland (Gascoyne, Pilbara); scarce on the Cape | 10–20 | 8–15 | `#6F7A58`, pale mottled trunk | — | `gum`, on drainage lines only |

### 3.11 Fauna for the game

| Animal | Where | When | Size | Look | Behaviour |
|---|---|---|---|---|---|
| Red kangaroo (*Osphranter rufus*) [A] | Open plains, road verges | Dawn, dusk and night; in shade at midday | Big males stand about 1.5–1.8 m | Males red-brown; females blue-grey | Mobs of 2–10 graze the green pick on the verges. They freeze in headlights and bound across roads. |
| Euro / common wallaroo (*Osphranter robustus*) [A] | Range slopes, rocky country | Dawn and dusk | Stands about 1–1.2 m | Stocky and shaggy, dark grey to rusty | Alone or in small groups. Hops more upright. Shelters in caves and overhangs in the heat. |
| Black-flanked rock-wallaby (*Petrogale lateralis*) | **Yardie Creek cliffs [S]** | Rests on the cliffs [S]; most active morning and evening [A] | Body about 0.5 m, long tail [A] | Grey-brown, with a dark stripe along the flank, a pale cheek stripe and a dark-tipped tail [A] | Sure-footed leaps between ledges. Never seen on the open plain [A]. |
| Emu [A] | Plains; Exmouth town | All day | 1.5–1.9 m | Shaggy brown-grey feathers, blue skin on the neck | Pairs and small groups. Fathers walk with striped chicks in spring and summer. |
| Sand goanna (*Varanus gouldii*) [A] | Sandplain, dunes | Hot days | 1–1.4 m | Brown with yellow spots | Crosses tracks; rears up on its hind legs. |
| Perentie (*V. giganteus*) [A] | Rocky ranges | Hot days | Up to about 2 m or more | Dark, with cream spots | A rare encounter. |
| Marine turtles: green, loggerhead, hawksbill [A] | Nesting beaches | Nesting about Nov–Mar, hatchlings about Jan–Apr, at night | Shell about 1 m | — | **Morning visual:** paired flipper tracks from the water up to a body pit. |
| Whale shark [A] | Outside the reef | About Mar–Jul, sometimes into Aug | 4–12 m | Grey-blue with white spots | Slow, near the surface. |
| Humpback whale [A] | Offshore; visible from Vlamingh Head | About Jun–Nov | 12–16 m | Dark | Spouts and breaches. |
| Manta ray [A] | Coral Bay | Year-round | 3–5 m wingspan | Black above, white below | — |
| Osprey, white-bellied sea eagle, brahminy kite | Cliffs and coast | Year-round | — | — | Nest in cliff caves at Yardie [S]. Ospreys build stick nests on poles [A]. |
| Galah, little corella, budgerigar, wedge-tailed eagle [A] | Plain | — | — | — | Noisy flocks. Eagles feed on roadkill. |

### 3.12 A day at the Cape (December / June) [A unless marked calc]

| Time | Sky | Light | Land and sea | Life |
|---|---|---|---|---|
| Pre-dawn, about 05:10 / 06:35 | Navy to teal, with an orange band in the east | Blue, no direct sun | From the west coast, the range is a black silhouette. From Exmouth, the gulf is a mirror. | Roos on the roads; emus |
| Sunrise, about 05:40 / 07:00 [calc] | Low gold sun: ESE in December, ENE in June | Warm, with long shadows, lasting only about 30–40 min | East faces glow. The west-coast plain only catches direct sun once it clears the range. | Fresh turtle tracks on the beaches in summer |
| Morning, 07:00–10:00 | Blue deepening | Crisp white-gold | The lagoon is calm and glassy, and at its clearest. | Wallabies on the ledges; birds active |
| Midday, 11:00–14:00 | Deep blue zenith over a pale, hazy horizon | **December: sun at 89° [calc], shadows pool right under objects. June: 45° from the north [calc].** | The lagoon at its most saturated. Mirage on the bitumen and the plain. | Animals in the shade |
| Afternoon, 14:00–17:00 | Haze building | Warm | A strong southerly sea breeze in summer brings whitecaps and blowing sand, and the lagoon loses clarity. | — |
| Sunset, about 19:05 / 17:50 [calc] | Orange-pink. On the west coast the sun sets over the sea; at Exmouth it sets behind the range. | Low and warm | The range glows orange-red. The sea turns silver-pink, then steel grey. | Roos and emus come out |
| Night | Very dark, with the Milky Way overhead | Starlight only. The red mast lights show north of Exmouth. | — | Turtles nest Nov–Mar |

### 3.13 A year at the Cape [A]

| Months | Weather | Land | Sea | Life |
|---|---|---|---|---|
| Jan–Feb | Hottest (about 37 °C) and humid, with cyclone risk. Occasional heavy rain from lows and cyclones. | Flash floods turn the gorges and fords brown. Spinifex greens after rain. | Warm. Calm mornings, southerly afternoons. | Turtle nesting peaks; hatchlings |
| Mar–Apr | Hot, with the cyclone risk tailing off | A green flush if rain fell | Coral spawning (Mar–Apr, after the full moon) | Whale sharks arrive |
| May–Jul | Mild (24–29 °C). Winter cloudbands and fronts bring some rain. | Wildflowers begin; wattles turn gold. | Whale sharks; humpbacks from June | — |
| Aug–Oct | Dry, clear and windy; the best visibility of the year | Wildflowers, including Sturt's desert pea. Spinifex is straw-coloured by October. | Humpbacks with calves | Emu chicks |
| Nov–Dec | Heating up; strong southerlies; possible smoke from fires | The driest time: straw-gold to grey | — | Turtles mate and start nesting |

---

## 4. Palettes per biome (config tables) [A]

### 4.1 Roles

Every biome uses the same role names, so blending two biomes is a straight lerp of their palettes. The roles extend the current `COL` object in `world.js` (`dirt`, `dirtDark`, `grass`, `sand`, `duneSand`, `wetsand`, `mud`, `gravel`, `bitumen`, `rock`, `rockDark`, `shallow`, `mid`, `deep`, `creekBed`). A dash (`—`) means the role doesn't apply in that biome; code should fall back to the neighbouring coastal palette.

**Every value in these tables is approximate.** Tune them by eye against reference photos, and convert sRGB to linear first (see §6.9).

### 4.2 Table A: northern and arid biomes

| Role | nwCape | pilbara | centre | savanna | nullarbor |
|---|---|---|---|---|---|
| soilDry | `#A4502C` | `#A0482A` | `#A8492A` | `#9A4E2E` | `#A06A48` |
| soilDark | `#7E3A22` | `#7A3420` | `#84391F` | `#6E3420` | `#7E5034` |
| soilWet | `#6E2E1C` | `#5E2416` | `#6A2A18` | `#5A2A1A` | `#6A4430` |
| track (dusty) | `#BF8063` | `#B87458` | `#C07A58` | `#B47A58` | `#BC9070` |
| clayDry (flat, claypan, black soil) | `#C9B8A0` | `#C4AE96` | `#C9B9A0` | `#45403A` | `#C4B8A2` |
| clayWet | `#8E7E66` | `#8A7660` | `#8E7E66` | `#26231F` | `#8E8472` |
| rock | `#B3A58E` (limestone) | `#7A3A24` (ironstone) | `#A44C2E` (quartzite) | `#B5673A` (sandstone) | `#D8D0BE` (limestone) |
| rockDark | `#9A5030` (rust stain) | `#3E2018` (varnish) | `#5A2E2A` | `#3C3530` | `#8C7A64` |
| rockPale (fresh break, cap) | `#DCD2BE` | `#C9A07A` | `#C9A27C` | `#D2A070` | `#E8E0D0` |
| sandBeach | `#F1ECE1` (carbonate) | `#E8DCC4` | — | `#E6D8BC` | `#EDE6D6` |
| sandBeachWet | `#CFC5B2` | `#BFB29A` | — | `#B9A88C` | `#BDB3A0` |
| sandDune | `#EADFCB` | `#B8582F` (red dune) | `#C4582C` | `#C9A070` | `#E2D6BE` |
| grassMature | `#B7A066` | `#B4A064` | `#B4A468` | `#C8B07A` | `#B4A878` |
| grassFresh | `#8E9A5C` | `#8C9A5A` | `#8F9E60` | `#6E8F3A` | `#9AA456` |
| grassSeed | `#D9C890` | `#D8C68C` | `#D6C894` | `#D4BE86` | `#CFC490` |
| shrubLeaf | `#7B8462` | `#78825E` | `#6E7660` (mulga) | `#6A7A48` | `#8E9A8E` (bluebush) |
| treeLeaf | `#5E6E46` (fig, mangrove) | `#6F7A58` | `#55604B` (desert oak) | `#5F7046` | `#9AA088` |
| bark | `#8A7E70` | `#E6E2D6` (snappy gum) | `#F2F0EA` (ghost gum) | `#D8CDB8` (paperbark) | `#8A7E6E` |
| burnt | `#2A2522` | `#2B2623` | `#2A2522` | `#1F1C1A` | `#2A2724` |
| flower | `#E9C33A` (wattle) | `#B58AC0` (mulla mulla) | `#E8D04A` (everlasting) | `#E07A2A` (woollybutt) | `#E8D86A` |
| waterCreek | `#2F6F78` | `#2E6B5A` | `#2D4A3E` | `#8C6E48` (flood) | — |
| waterShallow | `#6FD6D2` | `#4E9A8C` | `#B8A07E` (claypan) | `#4E9A8C` | `#3E8C9A` |
| waterMid | `#22A7BA` | `#3A7E6E` | `#3E5A48` | `#6B6A48` | `#1E4E6E` |
| waterDeep | `#0C3F78` | `#1E4A44` | `#22332C` | `#2A3424` | `#123A5A` |
| skyZenith | `#2F6CB8` | `#2C68B6` | `#2766B5` | `#3F78B8` | `#2E6AB0` |
| skyHorizon | `#C4D6E2` | `#C2D4E0` | `#C6D6E3` | `#D8DEE2` | `#C9D6E0` |
| haze | `#C9D4DC` | `#C8D0D8` | `#CBD2D8` | `#CFCFC8` | `#CCD4DA` |

### 4.3 Table B: southern, wet and coastal biomes

| Role | mallee | forest | alpine | rainforest | coastal | murray |
|---|---|---|---|---|---|---|
| soilDry | `#9A5A38` | `#6A3A26` | `#5A4A3A` | `#6E3524` | `#C9B48A` | `#A8643E` |
| soilDark | `#7A4428` | `#4A2A1C` | `#3A3028` | `#4E2818` | `#8A7458` | `#7E4A2E` |
| soilWet | `#5E3420` | `#3A2418` | `#2E2620` | `#4A2418` | `#6E5E46` | `#5E3422` |
| track | `#C4A07E` | `#8A5E44` | `#8E8274` | `#7A4A34` | `#D8CCB0` | `#B89474` |
| clayDry | `#8C8478` | `#6B5236` (litter) | `#3A3028` (peat) | `#5A3A26` | `#B8A890` | `#7A7064` |
| clayWet | `#5A544C` | `#3E3022` | `#241E18` | `#3A2618` | `#7E705C` | `#3E3830` |
| rock | `#9C948A` (granite) | `#8C8478` | `#A7A39B` (granite) | `#4A4A44` (basalt) | `#C8763A` (coloured sand) | `#8E7E6A` |
| rockDark | `#3A3632` | `#3A3430` | `#3A3734` | `#2A2A26` | `#A8452E` | `#4A4038` |
| rockPale | `#C8BEB0` | `#B8AE9E` | `#D4D0C8` | `#8C8A80` | `#EDE7D8` | `#D8C8A8` |
| sandBeach | `#E8DCC4` | `#E6DCC6` | — | — | `#E9DFC8` | `#D8C8A8` (river bar) |
| sandBeachWet | `#B8AA90` | `#B4A88E` | — | — | `#B8AA90` | `#A89878` |
| sandDune | `#C9B48A` | `#E0D4B8` | — | — | `#EEE6D2` | `#C9A47A` |
| grassMature | `#C9B27C` | `#9A8E5E` | `#B9AD7E` (tussock) | `#6E7A3E` | `#A9AE88` (beach spinifex) | `#B8A878` |
| grassFresh | `#7E9A48` | `#4E6A2E` | `#8C9A5E` | `#5E7A34` | `#7E8E52` | `#7E9248` |
| grassSeed | `#D7B868` (wheat) | `#B8A872` | `#D2C690` | `#A8A060` | `#C8C08E` | `#CDBE8A` |
| shrubLeaf | `#5E6A44` | `#4A5E34` | `#5E6A48` | `#3A5A2A` | `#5E6A46` | `#7A8266` (lignum) |
| treeLeaf | `#66744A` | `#3E5230` | `#6A7A5A` | `#2E4A2A` | `#4E5A3E` | `#5E6A4A` |
| bark | `#C9BBA6` | `#E2DCCF` (karri) | `#E6DCC6` (snow gum) | `#8C857A` | `#9A8E80` | `#C9C0B2` (red gum) |
| burnt | `#2A2522` | `#1E1A18` | `#24201E` | `#1E1A16` | `#24201C` | `#2A2522` |
| flower | `#E8C91E` (canola) | `#F2EEE0` (marri) | `#F2F0E8` (snow daisy) | `#E8E0C8` | `#D9A23A` (banksia) | `#E8D25A` |
| waterCreek | `#8A7556` (dam) | `#3A2A18` (tannin) | `#6E8C8A` | `#4A5E4A` | `#4A2A16` (tannin) | `#8A7A5A` (Darling) |
| waterShallow | `#A9C8C0` (salt lake) | `#6E4A26` | `#8EAAA6` | `#6E8A72` | `#9FDCD8` | `#9A8C6A` |
| waterMid | `#6E8C88` | `#4A3420` | `#3E5A6A` | `#3E5242` | `#3E8C9A` | `#5E6A4A` (Murray) |
| waterDeep | `#3E5E5A` | `#2A1E12` | `#1E3A5A` | `#24342A` | `#1E5E86` | `#3E4A34` |
| skyZenith | `#3A73B8` | `#4A7EBE` | `#2A62B0` | `#4A7EBE` | `#4A82C0` | `#3A74B8` |
| skyHorizon | `#CCD8E0` | `#D2DCE2` | `#C8D8E6` | `#D0D6D4` | `#DCE4E8` | `#D0D8DC` |
| haze | `#D0D4D4` | `#C8CED0` | `#D4DCE4` | `#D0D6D4` | `#D8E0E4` | `#D4D2CA` |

Extra roles for alpine only: `snowLit #F4F6F8`, `snowShade #B8C6D8`.

### 4.4 North West Cape config, ready to drop in [A]

The snippet below is written as a new `BIOME_PALETTE` table. The comments map it onto the current `COL` keys so the region can be switched over in one step.

```js
// sRGB targets: APPROXIMATE, tune by eye against reference photos.
// Convert to linear before use as vertex colours (new THREE.Color(hex) does this; raw hex/255 does not).
BIOME_PALETTE.nwCape = {
  soilDry: '#A4502C',      // COL.dirt     (now #a5482b)
  soilDark: '#7E3A22',     // COL.dirtDark (now #7e3420)
  soilWet: '#6E2E1C',
  track: '#BF8063',        // dusty track: paler and pinker than the ground beside it
  clayDry: '#C9B8A0', clayWet: '#8E7E66',   // calcrete and claypan flats
  rock: '#B3A58E',         // COL.rock     (now #8b3a21): Cape Range limestone, weathered grey-buff
  rockDark: '#9A5030',     // COL.rockDark (now #5d2716): rust staining on gorge cliffs
  rockPale: '#DCD2BE',     // fresh breaks, Mandu chalk, cap
  sandBeach: '#F1ECE1',    // COL.sand     (now #ead9b6): carbonate beach, whiter than quartz
  sandBeachWet: '#CFC5B2', // COL.wetsand  (now #c3aa83)
  sandDune: '#EADFCB',     // COL.duneSand (now #e8d2a6)
  grassMature: '#B7A066',  // COL.grass    (now #8f6e3a): straw-olive spinifex
  grassFresh: '#8E9A5C', grassSeed: '#D9C890',
  shrubLeaf: '#7B8462', treeLeaf: '#5E6E46', bark: '#8A7E70',
  burnt: '#2A2522', ash: '#8A8680', flower: '#E9C33A',
  waterCreek: '#2F6F78',   // Yardie Creek gorge water
  waterShallow: '#6FD6D2', // COL.shallow (now #bfe2d2)
  waterMid: '#22A7BA',     // COL.mid     (now #4cb3be)
  waterDeep: '#0C3F78',    // COL.deep    (now #1d5a86)
  creekBed: '#C9B8A4',     // COL.creekBed (now #5d5238): dry, pale sand-and-cobble bed
  skyZenith: '#2F6CB8', skyHorizon: '#C4D6E2', haze: '#C9D4DC',
};
// Ningaloo depth bands, sun high, calm, over white sand: [depth m, sRGB]. Approximate.
SEA_BANDS.nwCape = [
  [0.0, '#D4EFE8'], [0.3, '#A6E6DE'], [1.5, '#6FD6D2'], [3.0, '#3EC4C8'], [5.0, '#22A7BA'],
  [10, '#1A74A6'], [30, '#135C92'], [60, '#0C3F78'], [200, '#08305E'],
];
SEA_PATCHES.nwCape = { coral: '#5C564F', algae: '#4F6A68', reefFlat: '#8C7A60', crestFoam: '#F4F6F4' };
```

**A physically based alternative for the water shader [A].** Colour can come from Beer–Lambert absorption over the bottom's albedo instead of from bands. Pure water absorbs roughly 0.34 /m at red (650 nm), 0.056 /m at green (550 nm) and 0.009 /m at blue (450 nm). These are textbook pure-water values, not confirmed in this pass; coastal water absorbs more. Over white sand, this produces the turquoise ramp on its own.

---

## 5. Scatter density tables [A]

### 5.1 How to read the counts, and where the build stands

- Counts are plants per hectare (10,000 m²) at full realism. Cover % is the share of the ground under canopy, seen from above.
- **Current build [calc from `world.js` / `index.html`]:**
  - `plantCell()` makes `1400 × vegDensity` attempts per 256 m cell, and a cell is 6.55 ha. That is about 214 attempts per ha at ULTRA, about 171 at HIGH and about 49 at LOW.
  - On `grass` ground, 80 % of attempts become spinifex: about 137 hummocks per ha at HIGH.
  - On `dirt` ground, 25 % become spinifex: about 43 per ha.
- **Real spinifex plains have roughly 1,500–5,000 hummocks per ha [A].** For example, 40 % cover with hummocks averaging 1.0–1.5 m across works out to 0.4 × 10,000 m² ÷ (π × 0.75² to π × 0.5²) ≈ 2,260–5,090 per ha.
- **The build is therefore about 10–30 times too sparse.** This is the main reason the screenshots read as bare red ground.

### 5.2 North West Cape zones

| Zone | Type | Plants per ha | Height (m) | Crown / diameter (m) | Cover % | Pattern |
|---|---|---|---|---|---|---|
| **Spinifex sandplain** (Minilya road, east plain) | Soft spinifex | 1,500–4,000 | 0.3–0.8 (seed heads to 1.5) | 0.5–2.0 | 30–60 | Near-random with a minimum spacing of about 0.6 × diameter. Rings in old stands. |
| | *Acacia* shrubs | 30–150 | 1–4 | 1–4 | 3–10 | Clumps of 2–6, denser along drainage lines |
| | Small trees (corkwood, snakewood) | 0–10 | 3–6 | 2–5 | 0–3 | Isolated |
| | Low shrubs (*Eremophila*, *Senna*, saltbush) | 50–300 | 0.3–1.5 | 0.4–1.5 | 2–8 | Scattered |
| | Termite mounds | 0–40, patchy | 0.3–1.5 | 0.3–1.0 at the base | < 1 | Patches of tens, with none in between |
| | Rocks | 0 on sand | — | — | — | Gravel lags on low rises only |
| **West coastal plain** | Spinifex (soft and hard) | 1,000–3,000 | 0.3–0.7 | 0.5–1.5 | 20–50 | — |
| | *Acacia* and heath | 100–400 | 0.5–2.5 | 0.5–2 | 5–15 | — |
| | Limestone outcrop and rubble | — | — | — | 5–30 of the ground | Low rises and creek edges |
| **Limestone slopes and plateau** | Hard spinifex | 800–2,500 | 0.3–0.6 | 0.5–1.2 | 15–40 | In soil pockets only |
| | Shrubs | 20–150 | 0.5–2 | 0.5–2 | 2–8 | — |
| | Exposed rock | — | — | — | 30–70 | Pavement and rubble |
| | Boulders on talus | 50–400 | 0.3–2 | — | — | At the foot of cliffs and escarpments only |
| **Gorge** | Rock figs | 5–40 | 2–8 | 2–6 | — | Clustered on the walls at seeps and cracks |
| | Shrubs and sedges near water | 200–1,000 | 0.5–2 | — | — | Waterline band |
| | Cobbles | — | — | — | 40–80 of the floor | Pale limestone |
| **Coastal dunes** | Beach spinifex | 300–1,500 clumps | 0.3–0.8 | Runner patches | 10–40 | Use patches, not single plants |
| | Dune shrubs (*Scaevola* etc.) | 100–600 | 0.5–1.5 | 1–3 | 10–40 | Hind dune |
| | Bare blowouts | — | — | — | 10–40 of the dune area | Wind-scoured hollows |
| **Mangal** (Mangrove Bay, Exmouth Gulf) | *Avicennia* | 2,000–10,000 stems | 2–6 | — | 60–90 | Pneumatophores at 100–400 per m², drawn as a texture or decal, not instances |
| **Beach and intertidal** | — | 0 | — | — | — | Brown wrack and shells along the high-tide line. Turtle tracks Nov–Mar. |

### 5.3 Other biomes in summary

| Biome | Ground layer | Shrub layer | Tree layer | Other |
|---|---|---|---|---|
| Pilbara ranges | Spinifex 1,500–4,000/ha, 0.3–1 m, 30–60 % | *Acacia*, *Senna* 50–300/ha, 1–3 m | Snappy gum 5–40/ha, 3–8 m, 2–10 % | Rock 20–60 % on slopes; termite mounds 0–30/ha on the plains |
| Simpson dunes | Crests 0–5 % cover; flanks spinifex 500–2,000/ha plus canegrass 20–200 clumps/ha at 1–2 m; swales 10–40 % | 20–100/ha in the swales | About 0; coolibah 5–30/ha on floodouts | Gibber 60–90 % on stony swales |
| Great Victoria | Spinifex 1,000–3,000/ha, 20–50 % | 50–200/ha | Marble gum, mallee, desert oak 5–60/ha | — |
| Mulga and MacDonnells | Spinifex on the hills, 20–50 % | — | Mulga 100–1,000+/ha, 3–8 m, 10–40 %; ghost gum 2–10/ha | — |
| Tropical savanna | Grass 60–100 % in the wet, 1–3 m | 100–500/ha | Eucalypts 100–300/ha, 10–25 m, 20–50 % canopy | Termite mounds 5–100/ha; pandanus 50–300/ha along creeks |
| Nullarbor | Bluebush and saltbush 800–2,500/ha, 0.3–1.2 m, 10–30 % | — | 0 | Limestone rubble 5–30 % |
| Mallee | Spinifex or heath 10–40 % | — | Mallee 500–1,500 stems/ha (150–500 plants), 2–8 m, 20–40 % | — |
| Wheatbelt paddock | Crop 100 % (a texture, not instances) | — | Remnant strips along roads 20–100/ha; paddock trees 0–2/ha | — |
| Karri and jarrah | Litter 90 %+ | Understorey 1,000–5,000/ha, 1–8 m | Big trees 30–150/ha, 30–80 m, 50–80 % canopy | Fallen logs |
| Mountain ash | Litter and ferns | — | 20–100 large trees/ha | Tree ferns 100–1,000/ha in gullies |
| Alpine | Above the treeline: tussock 60–90 %, 0.3–0.6 m | Heath 1,000–5,000/ha, 0.3–1.5 m | Snow gum 100–600/ha, 3–10 m, 20–50 % (subalpine) | Granite boulders 0–200/ha |
| Subtropical rainforest | Ferns and seedlings, dense | Palms 50–400/ha | Trees over 10 cm thick 400–1,000+/ha; canopy 30–45 m, 85–95 % | Vines, epiphytes |
| Coastal heath and dunes | Foredune beach spinifex 10–40 % | Heath 2,000–10,000/ha, 0.5–3 m, 40–80 % | Casuarina and banksia 20–200/ha | Bare dunes (Stockton) 100 % sand |
| Murray floodplain | Grass and herbs 20–70 %, seasonal | Lignum 100–800/ha in swamps | Red gum 40–150/ha in forest, 5–20/ha in woodland, 15–30 m; black box 10–60/ha | Dead stags in billabongs |

### 5.4 Level-of-detail rule: preserve cover, not count

- **Near field (0–60 m):** true-density instances with full meshes. Jitter each instance by about ±8 % in value and ±5° in hue.
- **Mid field (60–250 m):** one instance stands in for *k* plants. Scale it by √k and divide the count by *k*, so cover % stays the same. Use clump meshes.
- **Far field (beyond 250 m):** no instances; the terrain colour carries the vegetation. Set `ground = mix(soil, vegetationColour, cover × 0.85)` and add a fine stipple texture (olive-gold dots on red) at a 1–4 m wavelength. A distant spinifex plain then reads olive-gold over red, not salmon.
- **Contact shadow:** every hummock and shrub needs a dark ring of contact shadow or AO at its base (multiply about 25–40 %). On bright red ground under a high sun, this is what makes a plant sit *on* the ground. Without it, plants look pasted on.

---

## 6. Terrain colour rules [A]

**Inputs per point:**

| Input | Meaning |
|---|---|
| `P` | Biome palette (§4) |
| `s` | Slope, in degrees |
| `hr` | Relative height within about 500 m (0 = valley floor, 1 = ridge) |
| `m` | Moisture, 0–1 (rain wetness, distance to water, hollows) |
| `dW` | Distance to water, in metres |
| `dC` | Signed distance to the coastline, in metres |
| `dR` | Distance to a road or track, in metres |
| `bA` | Burn age |
| `c` | Vegetation cover |

### 6.1 Slope

| Slope | Ground | Vegetation cover |
|---|---|---|
| < 8° | Soil or sand, by surface type | Full |
| 8–20° | Mix soil toward gravel and rubble (`soilDark` plus 30 % `rock`) | × (1 − (s − 8)/24) |
| 20–35° | Talus and scree: 50–90 % rock rubble. Boulders scatter here. | × 0.3 |
| > 35° | Bare rock face, with strata. In limestone: honeycomb pitting and iron staining, with a paler cap. In laterite: a darker cap. | 0 (cliff figs excepted) |

**In the current shader**, rock starts only at about 37° and is full by about 55–60° [calc]. The auto-shader uses `smoothstep(0.2, 0.42, 1 − n.y)`, and the cliff projection uses `smoothstep(0.22, 0.5, …)`. Move the rubble onset down to about 20° and bare rock to about 35°.

### 6.2 Relative height

- **Valley floors (`hr` < 0.2):** more alluvium (paler sand and clay flats), moisture +0.2, cover +30 %. Trees are allowed here, on the drainage lines.
- **Crests (`hr` > 0.8):** exposed rock and calcrete +20 %, cover −20 %, stunted shrubs.
- **Absolute altitude** matters only in the alpine biome: the treeline is at about 1,800 m, and the snow line moves with the season.

### 6.3 Moisture

- **Albedo:** × (1 − 0.40·m). **Saturation:** × (1 + 0.15·m). **Roughness:** falls toward 0.2 at m = 1 (0.35 for sand).
- **Red earth** goes from `#A4502C` dry to about `#6E2E1C` wet. **Carbonate sand** darkens much less: `#F1ECE1` → `#CFC5B2`.
- **Drying times:** sand surfaces dry in 1–3 hours of sun, red earth in 4–12 hours, clay in 1–3 days. Tracks dry before verges because the ground is compacted.
- The build's existing wet shader (`alb*alb*1.3`, × 0.7) matches this direction well. Keep it.

### 6.4 Distance to water

| `dW` | Effect |
|---|---|
| 0–2 m | Wet band: dark and glossy, with pebbles at a creek |
| 2–10 m | Damp band: fresh green grass, mud cracks as it dries |
| 10–40 m | Riparian belt: about 10× the trees of the plain, 3× the shrubs, leaves 15 % more saturated |
| > 40 m | Plain |

**Dry creekbeds** (no surface water) are braided channels of pale sand and cobbles (`#C9B8A4`), 2–30 m wide, between low, steep banks. **They keep their tree line.** This green thread across red country is one of the strongest "Australia" reads (§7, item 4).

### 6.5 Distance to the coast (NW Cape west coast)

**Bands from sea to land:**

1. Deep water.
2. The reef crest's white surf line, about 300–1,500 m offshore.
3. Lagoon depth bands (§3.6) with coral patches.
4. Wet sand: the tidal band, 5–30 m wide. Ningaloo's tidal range is small, about 1–2 m.
5. Dry beach, 20–60 m (`#F1ECE1`), very bright, with a brown wrack line at high-tide mark.
6. Foredune with beach spinifex, 10–50 m.
7. White-cream dunes with shrubs, 100–500 m.
8. **A transition band, 30–150 m, where white sand thins over red** (mixed pinkish tan, about `#D9B49A`).
9. Coastal plain, then the terraces, then the range.

**Rule:** carbonate white never sits directly against saturated red without that pink-tan blend band. The one exception is where a dune front advances over red ground; there the edge is sharp but wavy.

### 6.6 Roads, tracks and dust

- **Gravel and dirt roads:** the surface is the local soil lightened 12–20 % and desaturated 10–20 % by fines and dust. In arid red country, roads are paler than the land beside them.
- **Verges:** graded windrows 0.3–0.6 m high on both sides. Plants within 1–3 m of the road edge are filmed in dust, with leaf colour mixed 30–50 % toward the track colour. The dusting fades out by about 20–50 m downwind.
- **Wheel ruts:** darker when wet, paler and polished when dry.
- **Bitumen highways:** `#3A3A3D`, weathering toward `#5A5550`, with red dust in the cracks. White edge lines and centre dashes. Red-dirt shoulders.

### 6.7 Fire mosaic (spinifex and savanna country)

A burn-age field made of patches 50 m to 5 km across. Burn edges are often straight where they follow tracks and firebreaks, and irregular elsewhere.

| Burn age | Look |
|---|---|
| 0–2 weeks | Black `#1F1C1A` with white-grey ash `#8A8680`; standing burnt shrubs |
| 1–6 months | Grey-red ground with green resprouting tufts |
| 1–3 years | Small, green-yellow young hummocks |
| 5+ years | Mature gold hummocks, with rings forming |

Drive both cover and grass colour from this field.

### 6.8 Aspect (southern hemisphere)

North-facing slopes are the sunny, dry side; south-facing slopes are cooler and moister. In forest, alpine and mallee country, add about 15 % cover and push the green on south faces. Snow lingers on south- and east-facing (lee) slopes.

### 6.9 Colour management check (for the technical-artist)

- **The suspected problem.** `world.js` turns hex into 0–1 floats directly (`C()` divides by 255), and `colorAt()` writes those floats into vertex colours. Three.js (r152 and later, with ColorManagement on) treats vertex colours as **linear**. An sRGB hex used this way therefore renders lighter and pinker than intended. `#A5482B`, for example, would display near `#D29172` [calc].
- **Why it matters.** This matches the salmon far-field ground in the screenshots.
- **The fix.** Convert first, either with `new THREE.Color(hex)`, which converts sRGB to linear under ColorManagement, or with an explicit pow-2.2 step. Otherwise every hex value in this document will render about a stop too light.
- **Check this before tuning any colours.** The photographed near layers use textures with `SRGBColorSpace`, so they are probably right already. The far vertex-colour terrain is the part to check.

**Macro variation.** Real red country varies by ±10–20 % in value over 20–200 m (sand against gravel, plus subtle relief). The existing `uMacroA`/`uMacroB` handles this, and its range can stay.

---

## 7. Ten things that make a scene read as real Australia, and the screenshot audit

Each item says what reads as real, what a generic desert does instead, and what the current evidence screenshots get right and wrong. Evidence is in `/home/user/tourn/prototypes/tourn-aus/evidence/`.

**1. The right red, and how it varies.**
- *Real:* iron-oxide red-brown that turns orange in low sun. Tracks are dusty pink, ground is darker red under plants, calcrete and limestone show pale, and sand is white. *Generic desert:* a single beige-yellow or a flat orange.
- *Right:* the hue family is correct. The photographed near ground, with its small stones and cracks, reads as real soil (`iteration-13-dawn`, the roadhouse apron in `iteration-11-clear`).
- *Wrong:* mid- and far-field ground is a uniform, saturated salmon-orange (`iteration-12-hill`, `iteration-12-pits`, `iteration-10-air`): "terracotta tile". Tracks are not paler than the land beside them. The colour pipeline may be inflating the problem (§6.9).

**2. Spinifex as a field of hummocks.**
- *Real:* rounded olive-gold domes at 30–60 % cover, nearly touching, with rings in old stands. From a distance the plain reads olive-gold stippled over red. *Generic desert:* bare sand, or scattered bunchgrass.
- *Right:* the near-camera hummock model has the right needle-fan form (foreground of `iteration-13-dawn`).
- *Wrong:* it is about 10–30 times too sparse (§5.1). The straw "grass" layer shows as large blotches, like camouflage or pasture, not hummock stipple (`iteration-8-overview`, `iteration-10-air`). There are no contact shadows.

**3. Eucalypt and acacia silhouettes, in the right places.**
- *Real:* open, see-through crowns, with grey-olive foliage clumped at the branch tips and leaves hanging edge-on. On the Cape's coastal plain, trees are rare; 1–4 m *Acacia* shrubs make up the vertical layer, and gums line the creeks. *Generic:* lollipop or broccoli trees spread evenly.
- *Right:* pale, leaning trunks, and gums placed along the creek.
- *Wrong:* white-trunked gums are scattered evenly across the open plain (`iteration-12-hill`, `iteration-11-clear`). This is the generic "Aussie" signal, in a habitat where it doesn't belong. The crowns are dense, dark blue-green icosahedron clumps (broccoli). The saltbush stand-ins are saturated blue-silver balls (`iteration-12-hill`).

**4. The green thread: drainage lines.**
- *Real:* dry sandy creekbeds cross the red plain, each lined by taller, greener trees, with water only in pools. *Generic desert:* a full river, or nothing.
- *Wrong:* from the air the creek is a continuous pale-blue ribbon (`iteration-10-air`, `iteration-8-overview`). At grazing angles it looks like ice (`iteration-3-ford`). It reflects too much sky and is too wide and too continuous. Keep the ford crossing, but make it a pool in a dry, braided sand-and-cobble bed lined by red gums.

**5. The light: a high, hard sun and a deep blue sky.**
- *Real:* at the Cape the December noon sun is at 89°, so shadows sit under objects; in June it is at 45° from the north. The sky is deep blue in dry air, and twilight is short.
- *Right:* the dawn sky gradient and the warm low light on red ground are convincing (`iteration-13-dawn`, `iteration-13-low-morning-camp`). The night is navy with stars, with ranges in silhouette (`iteration-13-camp-evening`).
- *Wrong:* the sun path is fixed at about 58° maximum, with fixed rise and set times of 6:12 and 18:36. The midday sky is pale and milky, with a near-white horizon (`iteration-12-face`, `iteration-12-pits`, `iteration-12-hill`). Distant ranges a few kilometres away are low-contrast lavender-grey.

**6. Clean air and long views.**
- *Real:* in the dry season you can see 60–150 km. Ranges 20–40 km away still read blue-violet, with their form visible.
- *Wrong:* a uniform blue-white haze washes out the ground beyond about 1–2 km, and the sea with it (`iteration-12-from-lip`, `iteration-8-overview`). Make haze depend on season and weather (§1.2). At `hazeCap` 0.72 the haze is too heavy for a dry, clear day; the current value suits humid summer or marine haze.

**7. The reef and the lagoon's white line.**
- *Real:* a white surf line on the reef crest offshore, lagoon bands of aqua and turquoise with brown-violet coral patches, and deep blue beyond.
- *Right:* the shallow → mid → deep colour ramp exists in `COL`.
- *Wrong:* the evidence shows no reef-crest line and no coral patches. Seen from land, the sea reads pale grey (`iteration-12-from-lip`). A midday shot of the coast is needed to judge this properly.

**8. Breakaways and limestone with the right geology.**
- *Right:* the mesa shapes, with cap rock, strata and talus aprons (`iteration-10-air`), make good inland Gascoyne and Pilbara breakaways. The boulders are convincingly flat-faced.
- *Wrong:*
  - On laterite breakaways the cap should be darker than the face, not paler.
  - Cape Range itself needs pale grey-buff limestone with orange-rust gorges, terraces and caves.
  - Boulders are scattered evenly over flat ground like dropped potatoes (`iteration-13-dawn`, `iteration-13-low-morning-camp`). They belong at the foot of slopes and on stony rises, and never on sandplain.

**9. Termite mounds and local markers.**
- *Real:* mounds in the local soil colour along the Minilya road. White guide posts with reflectors, cattle grids, roadhouse signs, a windmill and tank, yellow diamond kangaroo and emu warning signs.
- *Wrong:* no termite mounds appear in the evidence, and the scatter kinds in `world.js` (`spinifex, shrub, saltbush, tree, gum, duneGrass`) don't include one. Road furniture is sparse.

**10. Dust and life.**
- *Real:* red dust plumes. Roadside plants and the lower panels of vehicles filmed with dust. Roos and emus at dawn and dusk, eagles, flocks of galahs.
- *Right:* roos with eye-shine in the headlights (`iteration-13-roo-headlights`), the campfire's pool of light, and the dust plume.
- *Wrong:* roadside plants carry no dust, and no birds appear in the daytime shots.

**Other screenshot notes**

- **Beer Hill:** its sand reads flat and grey-pink (`iteration-12-face`). Coastal carbonate sand should be a brighter white-cream, with ripple relief and a crisp, shadowed slip face.
- **Beach camp at twilight** (`iteration-13-low-beach-camp`): the grey-brown dune walls are plausible for that light, but the dune crests have no vegetation.
- **Breakaway walls:** the pale-cap, red-face strata work for some inland breakaways (see item 8).

---

## 8. Top changes, and open decisions

### 8.1 Priorities, in order

1. **Real sun and seasonal sky.** Compute the sun's position from latitude (21.9°S), longitude (114.1°E), day of year and AWST hour, including real sunrise and sunset times. Tie the sky to the season: a deep blue dry-season zenith, with haze set by weather and season (§1).
2. **Spinifex at true cover.** Use the cover-preserving LOD (§5.4). Replace the straw blotch layer with hummock stipple, and add contact shadows.
3. **Fix and vary the ground colour.** First apply the sRGB → linear conversion to vertex colours (§6.9). Then use the `nwCape` palette with dusty pale tracks, darker red under plants, calcrete and limestone patches, and the white-to-red coastal blend band (§6.5).
4. **Right plants in the right places.** Remove gums from the open plain and make *Acacia* shrubs the main vertical layer. Put gums and figs only on drainage lines and in gorges. Add termite mounds and dust-coated verges, and fix the saltbush colour.
5. **Water and the range.**
   - Creek: a dry braided bed with a pool at the ford, and less sky reflection.
   - Sea: a white reef-crest line, lagoon bands and coral patches.
   - Cape Range: pale limestone terraces with orange-rust gorges.

### 8.2 Open decisions (for the user / creative director)

**1. Fidelity of the region.** The brief's slice is a fictional "Pindan coast". The new direction is the real North West Cape. *Pindan* is a Kimberley soil, not a Cape one.
- **Faithful NW Cape (recommended):** follow real geology, plants and places as above. Players who know the Cape will recognise it.
- **Composite "Pindan coast":** keep the fictional red-pindan look and borrow Cape features. This gives more freedom but reads less authentic.

**2. The default season for the slice.** The night sky in the build is set for December.
- **Dry-season winter, June–August (recommended):** the clearest air and the most flattering 45° sun. Whale sharks and humpbacks offshore, wildflowers on land.
- **December, as now:** an overhead, harsh sun, haze and cyclone risk, with turtles nesting. Dramatic, but flat light for most of the day.

---

## 9. Sources and verification queue

### 9.1 Sources read in this pass (all cited inline)

- DBCA library, Cape Range cave report (stratigraphy, cave-bearing Tulki, terraces): https://library.dbca.wa.gov.au/FullTextFiles/200111.pdf
- WA Museum, Wyrwoll et al., geomorphology and Late Cenozoic evolution of the Cape Range–Exmouth Gulf region: https://museum.wa.gov.au/research/records-supplements/records/geomorphology-and-late-cenozoic-geomorphological-evolution-cape
- WA Speleological Group, Cape Range karst: https://wasg.org.au/wa-caving-areas/cape-range/cape-range-karst
- DBCA Explore Parks, Mega geology: https://exploreparks.dbca.wa.gov.au/get-inspired/mega-geology
- DBCA Explore Parks, Mandu Mandu Gorge: https://exploreparks.dbca.wa.gov.au/site/mandu-mandu-gorge
- DBCA Explore Parks, Yardie Creek: https://exploreparks.dbca.wa.gov.au/site/yardie-creek
- Australia's Coral Coast, Yardie Creek: https://www.australiascoralcoast.com/destination/exmouth/cape-range-national-park/yardie-creek
- Australia's Coral Coast, Yardie Creek Boat Tours: https://www.australiascoralcoast.com/products/yardie-creek-boat-tours
- Ningaloo Marine Park management plan 1989–1999 (DBCA library): https://library.dbca.wa.gov.au/FullTextFiles/008618.pdf
- Commonwealth Ningaloo marine resources literature review: https://www.agriculture.gov.au/sites/default/files/documents/ningaloo-marine-resources.pdf
- inHerit, Vlamingh Head Lighthouse Group: https://inherit.dplh.wa.gov.au/Public/Inventory/Details/af859959-f162-47f5-b7bf-f2c7baa99357
- Shire of Exmouth, history factsheet: https://www.exmouth.wa.gov.au/profiles/exmouth/assets/clientdata/factsheets_history.pdf
- WA Museum, Exmouth our town (lighthouse): https://museum.wa.gov.au/exmouth-our-town/exmouth-tourism/tourism-sea-and-land/tourism-fishing/tourism-camping/tourism-lighth
- Wikipedia, Vlamingh Head Lighthouse: https://en.wikipedia.org/wiki/Vlamingh_Head_Lighthouse

### 9.2 To confirm next (every [A] claim of consequence)

| Claim | Source to check |
|---|---|
| Cape Range vegetation, spinifex species, figs, fauna, the Yardie Creek mouth (sand bar? mangroves?) | DBCA *Cape Range National Park Management Plan* (No. 65); FloraBase (florabase.dpaw.wa.gov.au) for *Triodia epactia*, *T. wiseana*, *Acacia bivenosa*, *Ficus* spp., *Avicennia marina*, *Spinifex longifolius*, *Scaevola crassifolia* |
| Lagoon widths, reef-crest distance, tidal range, coral and sand cover | *Ningaloo Marine Park and Muiron Islands Management Plan 2005–2015* (DBCA); CSIRO Ningaloo Collaboration Cluster biodiversity report (https://research.csiro.au/ningaloo/wp-content/uploads/sites/59/2018/09/Project_1c_Ningaloo-Cluster-Final-Report-Biodiversity.pdf, found but not read) |
| Whale shark, humpback, turtle, manta and coral-spawning seasons | DBCA Ningaloo wildlife pages; Ningaloo Turtle Program |
| Exmouth and Learmonth temperature, rainfall, winds, cyclone history | Bureau of Meteorology climate statistics, Learmonth Airport and Exmouth Town |
| Sunrise and sunset times, twilight | Geoscience Australia sunrise / sunset / twilight calculator |
| Exmouth town history; mast heights | Shire of Exmouth; Department of Defence (Naval Communication Station Harold E. Holt) |
| Minilya–Exmouth Road length, termite mounds, snakewood range | Main Roads WA; DPIRD rangeland survey of the Carnarvon Basin (vegetation and soil colour, Munsell); FloraBase *Acacia xiphophylla* |
| Desert dune heights, spacing, orientation; Nullarbor and Bunda Cliffs; gibber | Geoscience Australia "Deserts" and landform pages; SA DEW Simpson Desert parks; Nullarbor National Park (SA) |
| Savanna structure, fire seasons | Tropical Savannas CRC / North Australian Fire Information (NAFI); CSIRO savanna publications |
| Karri, jarrah, mountain ash heights | DBCA forest pages; Parks Victoria; FloraBase / VicFlora |
| Alpine treeline, snow season | NSW NPWS Kosciuszko National Park; Parks Victoria Alpine National Park; BOM snow climatology |
| K'gari and Stockton facts | Queensland Parks K'gari; NSW NPWS Worimi Conservation Lands |
| Murray-Darling vegetation and water colour | Murray-Darling Basin Authority; NSW DPE wetlands |
| All hex colours | Field photographs with a colour chart (Munsell soil chart or ColorChecker) per biome; until then, tune by eye against licensed or self-shot reference photos. No copyrighted images go into the game. |
