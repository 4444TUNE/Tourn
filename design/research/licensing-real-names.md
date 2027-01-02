# Licensing memo: real vehicles, real places and open map data in TOUR'N AUS

- **Date:** 18 December 2026
- **For:** the owner of TOUR'N AUS (browser 4WD touring game; possible paid early access, sold worldwide; one map of all of Australia; lobbies of up to 1500 players)
- **Status:** research memo, plain English. Nothing in the game was changed.
- **Related:** `design/research/roads-osm.md` §4 (OpenStreetMap duties, file by file). This memo agrees with it and does not repeat it in full.

> **This is not legal advice.** It is a researched summary written by an AI
> assistant, not by a lawyer, and nobody has looked at your specific facts.
> Trade mark, design and consumer law differ by country and change over time.
> Use this memo to decide what to ask, then see an Australian IP lawyer before
> you put any real brand into a public build or a store page, before you sign
> any licence, and the day you receive a letter from a rights holder. Section
> 4.5 lists when, and where to find one.

**How to read the labels.** A sentence with a link reports what that source
says. A sentence marked *My reading* is my interpretation and has not been
tested by a court or confirmed by a lawyer. Some primary pages (the OSMF
guidelines, the Copernicus licence PDF and the federal legislation register)
could not be opened directly from the research environment, so their wording
here comes from indexed copies and summaries. Those points are marked
**(verify)**: read the original before relying on them.

---

## Owner's decision, 28 December 2026

The owner wants **exact replicas** of the real cars, not lookalikes. So the shapes, grilles, lamps and
lines copy the real car, and section 1.7's "change the signature cues" and "stranger test" no longer apply.

What stays as it was: the makers' names, logos and badges are left off every model, texture, store page
and trailer until there is a licence (the owner's own brief, Part 5).

What that leaves open, *my reading*, not legal advice:

- An Australian design registration lasts 10 years at most, so any on a 1989 body has run out. Bodies less
  than 10 years old, such as a current dual-cab, could still be registered. Check the register before one of those ships.
- A maker could still say the shape alone suggests they approved the game (passing off, consumer law), and
  some makers register shapes as trade marks. Without names or badges, and with a plain "not connected with
  any car maker" line in the game and on the store page, that risk is lower but not gone.
- **See an IP lawyer before the first paid or public release with replica bodies in it** (section 4.5).

## Owner's decision, 2 January 2027

The owner wants the cars' **real names** in the game. They are in, in a data pack of their own (`apps/game/src/data/vehicles/names.json`),
as section 4.1 suggests. A build made with `VITE_NAMES=own` leaves the pack out completely and shows our own names.
Logos and badges are still off the models. **The advice below has not changed:** before a paid or public release, either hold a
licence or ship the own-names build, and see an IP lawyer first.

---

## Bottom line

1. **Ship with fictional vehicles, engines and aftermarket brands by default.**
   That is what your brief already says (`brief.md`, Part 5: "All real-world
   branded vehicles require appropriate commercial licensing"). The research
   supports it. Big studios licence real cars, and licences come with approval
   rights. Small studios that skip licensing, such as BeamNG, use invented
   brands. The one well-known "we didn't need a licence" win, Humvee v
   Activision, is a US free-speech decision. It does not carry over to
   Australia, and the US Supreme Court has since narrowed it.
2. **Add a per-vehicle naming switch, but keep real names out of the public
   build until a licence exists.** A browser game sends all of its data to
   every player, so a hidden real name in `data.js` is still published. Real
   names belong in a separate data pack that only a licensed build includes
   (§4.1).
3. **Keep real brands off the store page, the trailer, screenshots, tags, ads
   and merchandise until you hold a licence.** Marketing is where using a mark
   looks most like branding your own product. That makes it the riskiest place
   under every legal system looked at here.
4. **Real place names and real terrain are generally fine,** with four
   exceptions. Sacred and culturally restricted sites need care and
   consultation. Uluṟu-Kata Tjuṯa has its own image-permit regime. Real
   businesses are trade marks. Place names change, so keep them in data.
5. **The open data you named can all be used in a paid game, with attribution.**
   Copernicus DEM, SRTM, Geoscience Australia (CC BY 4.0), Sentinel-2 and
   OpenStreetMap are all usable. OpenStreetMap is the one with real strings
   attached: the road data you derive and ship must stay under the ODbL and be
   offered to players. Your code, art and vehicles are not affected.
6. **Check your fictional names too.** "Brumby", the name of the prototype's
   wagon, appears to be a registered Subaru trade mark for cars in Australia
   (Subaru sold the Brumby ute here until 1994). The risk is modest, but it
   is a needless collision. Run a clearance search on every invented brand
   before it goes on a store page.

---

## 1. Vehicle names, logos and shapes

### 1.1 What the car makers can rely on

There are four overlapping kinds of protection. In practice, the first two
cause most of the trouble for games.

| Right | What it covers | How long | Does it reach a game? |
|---|---|---|---|
| **Registered trade mark** | Names (LANDCRUISER, PATROL, HILUX), logos and badges. It can also cover a **shape**: under Australian law a "sign" includes shape, colour and sound ([Deakin Law Review on s 6](https://classic.austlii.edu.au/au/journals/DeakinLawRw/2001/4.pdf); [IP Australia, shape marks](https://manuals.ipaustralia.gov.au/trademark/3.-shape-three-dimensional-trade-marks)). | As long as it is renewed | Yes. It is the main risk, especially in marketing. |
| **Unregistered "trade dress" / passing off / consumer law** | The overall look of a well-known vehicle, and any suggestion that the maker approved your product. | As long as the reputation lasts | Yes, mainly through "implied endorsement" claims. |
| **Registered design** | The appearance of a product as registered. | Australia: 5 years, renewable once, so **10 years at most** ([IP Australia fees and renewal](https://ipaustralia.gov.au/designs/timeframes-and-fees); [business.gov.au](https://business.gov.au/planning/protect-your-brand-idea-or-creation/designs)). | Unlikely in Australia. Unsettled in the EU (see below). |
| **Copyright** | The maker's photos, brochures, CAD files, and any 3D model someone else built. | Long | Yes, if you copy their files or images. Not for an original model you build yourself. |

**Trade marks: makers register beyond cars.** Toyota holds an Australian
registration that lists toy vehicles and video game machines (class 28) as
well as class 9 goods ([IP Australia record 1925702](https://search.ipaustralia.gov.au/trademarks/search/view/1925702/details); it is a figurative mark, so check exactly what it covers). Nissan's PATROL word
mark is registered for vehicles in class 12 ([record 557979, third-party mirror, verify on the register](https://www.trademarkelite.com/australia/trademark/trademark-detail/557979/PATROL)).
*My reading:* assume every model name in your brief is a registered mark
somewhere you sell, and that badges and logos are too.

**Trade dress: shapes can be protected without a registration.** In the US,
Ferrari stopped a kit-car maker from selling replicas of the Daytona Spyder
and Testarossa because the body shapes were protected trade dress ([Ferrari v Roberts, 944 F.2d 1235 (6th Cir. 1991)](https://law.resource.org/pub/us/case/reporter/F2/944/944.F2d.1235.90-5734.html)).
In 2020 the US International Trade Commission found that Mahindra's Roxor
infringed Jeep's trade dress, but not Jeep's registered grille marks. Later
that year it cleared a redesigned Roxor ([ITC publication](https://usitc.gov/publications/337/pub5257.pdf); [Carscoops, Dec 2020](https://www.carscoops.com/2020/12/itc-rules-2021-mahindra-roxor-doesnt-violate-jeeps-trade-dress-but-fca-isnt-done-fighting/)).
That second ruling matters for you: **changing enough design elements can
take a vehicle outside the protected look.** In Australia the equivalent
risk runs through passing off and the Australian Consumer Law. Section
29(1)(h) bans falsely representing that you have a "sponsorship, approval or
affiliation", and intent to mislead is not required ([Consumer Affairs Victoria](https://www.consumer.vic.gov.au/businesses/fair-trading/advertising-and-promotions/false-or-misleading-representations); [ACCC v Employsure, FCAFC 2021](https://www.judgments.fedcourt.gov.au/judgments/Judgments/fca/full/2021/2021fcafc0142)).

**Registered designs: older models are probably clear, at least in Australia.**
An Australian design registration lasts 10 years at most (links above). Your
priority list (GQ and GU Patrol, 70 to 200 Series LandCruisers) is mostly
older than that. Any launch-era design registration on those bodies will
have expired. Newer bodies, such as the LandCruiser 300 Series, could still
be registered. Car makers do register body-panel designs in Australia; the
Holden spare-parts case turned on them ([GM Global Technology v S.S.S. Auto Parts [2019] FCA 97, Clayton Utz summary](https://www.claytonutz.com/insights/2019/february/green-light-for-the-spare-parts-defence-to-design-infringement)).
Australian infringement is tied to making or selling a **product in relation
to which the design is registered** ([Designs Act 2003 s 71, as explained in Australian Designs Law](https://oercollective.caul.edu.au/aust-designs-law/chapter/infringement/); [Act](https://www.legislation.gov.au/Current/C2004A01232)).
*My reading:* a game is not a car, so an Australian car design registration
is unlikely to reach a 3D model in a game. **The EU is different and
unsettled.** Its reformed design law, mostly in force since 1 May 2025, now
counts non-physical products such as virtual goods and GUIs as "products"
([HSF Kramer](https://www.hsfkramer.com/notes/ip/2025-05/eu-design-reform-begins-key-provisions-of-eu-regulation-2024-2822-effective-from-1-may); [Pinsent Masons](https://www.pinsentmasons.com/en-gb/out-law/analysis/eu-design-law-reform-explained-for-businesses)).
Whether that lets a maker stop a close digital copy of a currently
registered car has not been tested. This is one reason to keep current
models fictional for EU sales.

**Copyright: do not buy your way in with stock 3D models.** On TurboSquid,
models of branded cars are usually labelled "editorial use only". Editorial
models cannot be upgraded for game use, and you need explicit rights from the
IP holder ([TurboSquid licence limits](https://www.turbosquid.com/help/en/articles/14829413-what-are-the-limitations-and-upgrade-policies-for-3d-model-licenses-on-turbosquid); [TurboSquid licence](https://www.turbosquid.com/licensing)).
Ford goes further: every Ford model sold there needs Ford's approval for
**any** use, and Ford can refuse or revoke ([TurboSquid, Ford restrictions](https://www.turbosquid.com/help/en/articles/9937458-ford-license-restrictions)).
The same logic applies to AI-generated bodies. *My reading:* if a prompt
names a real vehicle, the output may copy its look, so keep prompts generic
and compare the result against the real thing (§1.7).

### 1.2 How other games handle it

- **Licensed (Forza, Gran Turismo, SnowRunner).** SnowRunner's store page
  advertises vehicles "from brands such as Ford, Chevrolet, and Freightliner"
  ([Steam](https://store.steampowered.com/app/1465360/SnowRunner)). Licences
  come with conditions. Manufacturers reportedly look at how the brand is
  displayed, whether the game has violence, and whether there is a damage
  model, and Wreckfest's developers have said makers limit how far a car may
  deform ([racinggames.gg](https://racinggames.gg/article/the-real-reason-racing-games-ditch-licensed-cars-for-fictional-brands); secondary source).
  Licences can be exclusive: EA held Porsche's video game rights until 2016,
  so other studios had to go through EA ([racinggames.gg](https://racinggames.gg/article/why-some-automakers-still-avoid-street-racing-games-and-why-toyota-came-back)).
  Makers can also simply refuse. Toyota's road cars were left out of Forza
  Motorsport 7 and Need for Speed from 2017 ([The Drive](https://www.thedrive.com/news/29510/toyota-backtracks-on-why-it-wont-license-cars-to-video-games-like-need-for-speed); [The Drive on FM7](https://www.thedrive.com/article/13256/forza-motorsport-wont-include-any-toyota-road-cars)).
  Toyota has since returned. Its cars appear in Forza Horizon 6, and in 2026
  it publicly sought licensees for the TOYOTA and GAZOO Racing brands
  ([Xbox Wire Japan, May 2026](https://news.xbox.com/ja-jp/2026/05/18/forza-horizon-6-toyota-story/); [Toyota newsroom](https://global.toyota/jp/newsroom/corporate/44716723.html)).
  Ford has a published route for licence requests: BrandUse@Ford.com
  ([Ford Global Brand Licensing](https://corporate.ford.com/about/brands/licensing.html)).
- **Fictional (BeamNG.drive).** BeamNG has no real manufacturers because of
  licensing costs. Its vehicles resemble real ones (Gavril is Ford-like, ETK
  is BMW-like) without using their names or badges ([Wikipedia: BeamNG.drive](https://en.wikipedia.org/wiki/BeamNG.drive)).
  This is the model your brief already follows ("Brumby Wagon", "Coastline 4.2",
  "Ironbark 5.9" in `data.js`).
- **Unlicensed and sued (US).** AM General sued Activision over Humvees in
  Call of Duty. On 31 March 2020 the court gave Activision summary judgment
  under the US *Rogers v Grimaldi* free-speech test: the Humvees added
  realism, which gave them artistic relevance, and nothing explicitly misled
  players about endorsement ([AIPLA](https://www.aipla.org/detail/news/2020/04/08/activision-beats-humvee-trademark-claims-over-call-of-duty); [Eric Goldman](https://blog.ericgoldman.org/?p=20999)).
  In the Bell helicopter dispute over Battlefield 3, EA also argued free
  speech. That case was settled and dismissed in 2013, and an earlier 2010
  deal had licensed Textron's IP for previous Battlefield games
  ([Engadget](https://www.engadget.com/2013/08/16/ea-settles-battlefield-3-and-textron-helicopter-lawsuit/); [Kotaku](https://kotaku.com/ea-ends-first-amendment-claim-to-use-real-world-helicop-1159651214)).
- **Why Humvee does not help you much.**
  1. In 2023 the US Supreme Court held that *Rogers* does not apply when a mark
     is used as a source identifier for your own product
     ([Jack Daniel's v VIP Products](https://law.justia.com/cases/federal/us/599/22-148/); [DWT summary](https://www.dwt.com/insights/2023/06/scotus-jack-daniels-trademark-rogers-test)).
     *My reading:* a game sold as "drive a real LandCruiser 79" looks more like
     branding than like expression.
  2. Australia has no express constitutional free-speech guarantee. It has
     only a narrow implied freedom of political communication
     ([Australian Human Rights Commission](https://humanrights.gov.au/our-work/rights-and-freedoms/freedom-information-opinion-and-expression)),
     and no *Rogers*-style test.
- **An EU analogy that helps a little.** In *Opel v Autec* (CJEU, 2007), a toy
  maker put the Opel logo on a faithful scale model. The court said this
  could only be stopped if it affected the functions of the trade mark.
  Germany's highest court later held that a car maker cannot use its marks to
  stop scale-model replicas ([CJEU judgment via IPPT](https://www.ippt.eu/sites/default/files/2007/IPPT20070125_ECJ_Opel.pdf); [IPKat on the BGH ruling](https://ipkitten.blogspot.com/2010/01/bgh-decides-in-opel-toy-car-case-opel.html)).
  It concerns toys and German consumer expectations, not games. Treat it as
  an argument a lawyer might run, not a permission.

### 1.3 What descriptive ("referential") use might allow

Every legal system looked at here lets you *refer* to someone else's product
in some way. The edges differ.

- **Australia.** Infringement needs use of the sign **"as a trade mark"**, that
  is, as a badge of origin for your own goods (Trade Marks Act 1995 s 120). The
  High Court held that "instant Botox® alternative" on a competing product was
  *not* use as a trade mark ([Self Care IP v Allergan [2023] HCA 8](https://www.hcourt.gov.au/cases-and-judgments/judgments/judgments-1998-current/self-care-ip-holdings-pty-ltd-v-allergan-australia-pty-ltd); [Clayton Utz](https://www.claytonutz.com/insights/2023/march/reputation-and-consumer-confusion-in-trade-mark-infringement-proceedings-the-high-court-weighs-in)).
  There are also defences: good-faith use to indicate a characteristic or
  intended purpose of goods (s 122(1)(b)), and good-faith use to show the
  intended purpose of goods "in particular as accessories or spare parts"
  (s 122(1)(c)). You must prove good faith
  ([Dundas Lawyers](https://www.dundaslawyers.com.au/trade-mark-infringement-the-good-faith-defence/); [Nokia case on s 122(1)(c)](https://www.judgments.fedcourt.gov.au/judgments/Judgments/fca/single/2003/2003fca0924); [Act](https://www.legislation.gov.au/C2004A04969/2024-05-17/text), verify current wording).
- **EU and UK.** Article 14(1)(c) of the Trade Mark Directive allows use "for
  the purpose of identifying or referring to goods or services as those of the
  proprietor", with accessories and spare parts as an example, but only in
  line with honest practices ([Directive 2015/2436](https://eur-lex.europa.eu/eli/dir/2015/2436/oj)).
  Putting the maker's sign *on* your own product goes beyond referential use
  ([Audi v GQ, CMS summary](https://cms.law/en/gbr/legal-updates/pre-branded-spare-parts-cjeu-has-its-say-in-audi-trade-mark-case)).
- **US.** "Nominative fair use" lets you name a product to refer to it, using
  no more of the mark than you need and without suggesting sponsorship.
  Toyota itself lost such a case against Lexus brokers ([Toyota v Tabari, 9th Cir. 2010](https://law.justia.com/cases/federal/appellate-courts/ca9/07-55344/07-55344-2011-02-25.html); [Ninth Circuit jury instruction 15.26](https://www.ce9.uscourts.gov/jury-instructions/civil/chapter-15/15-26-defenses-nominative-fair-use/)).

**What this means for TOUR'N AUS (my reading):**

| Use | Rough position |
|---|---|
| A parts listing in a *licensed* build: "Long-range tank, fits LandCruiser 79" | Ordinary referential use. It is what real parts catalogues do. The licence covers it anyway. |
| The same phrase in a *fictional* build | It refers to a car that is not in your game, so it adds nothing and invites the question "why mention it?". Leave it out. |
| A character's line: "she's built like an old 60 Series" | Low risk. A passing cultural reference, not your product's brand. Avoid making it a selling point. |
| The real name as the **name of the vehicle** players buy and drive | Not descriptive. This is using the mark as the name of your in-game product. Needs a licence. |
| Badges, logos, grille emblems on the model | Needs a licence. This is close to the Audi v GQ "affixing" problem. |
| The store page saying "inspired by the LandCruiser 79" or "drive a real Patrol" | Highest risk. It uses the mark to sell your product and can suggest affiliation (ACL s 29(1)(h)). Do not do this without a licence. |

Referential-use defences are arguments you make *after* a complaint
arrives. They do not stop a letter or a store takedown.

### 1.4 Free prototype versus paid game

- **Infringement is tied to trade.** Australian trade mark infringement
  requires use in the course of trade. Courts treat "was this use in the
  course of trade?" as a live question ([Henley Arch v Henley Constructions [2021] FCA 1369](https://www.judgments.fedcourt.gov.au/judgments/Judgments/fca/single/2021/2021fca1369); [LegalVision](https://legalvision.com.au/trade-mark-not-infringement/)).
  The Australian Consumer Law likewise applies to conduct "in trade or
  commerce".
- *My reading:* a **private** prototype, run locally or shown to a few
  testers, carries very little risk. A **public free** build of a game you
  plan to sell is probably still "in the course of trade", because it
  promotes a commercial product. Do not count on "it's free" as protection.
  **Paid early access** is plainly trade.
- **Store review and takedowns.** Steam checks your content-survey answers
  against your build and store page, and gives rights holders separate
  copyright (DMCA) and trade mark complaint forms
  ([Steamworks content survey](https://partner.steamgames.com/doc/gettingstarted/contentsurvey)).
  Under Valve's SDK agreement you are solely responsible for your software
  and must cover Valve's costs if claims arise
  ([Steamworks SDK Access Agreement](https://partner.steamgames.com/documentation/sdk_access_agreement)).
  *My reading:* for a small studio, the realistic worst case is a demand
  letter plus delisting, at the worst moment (launch). A lawsuit is possible
  but less common.
- **Scale.** A 1500-player lobby game with a public store page is far more
  visible than a prototype. Visibility, not size, is what draws a rights
  holder's attention.

### 1.5 Engines and aftermarket brands

- **Cummins (6BT).** CUMMINS is a registered mark ([US record](https://trademarks.justia.com/771/90/cummins-77190246.html)).
  Cummins' own brand guidelines for partner companies say use of its trade
  marks "is strictly prohibited without express written permission"
  ([Cummins GOEM brand guidelines, 2023](https://www.cummins.com/sites/default/files/2023-08/Cummins-GOEM-Brand-Guidelines-2023.pdf)).
  That shows how Cummins approaches its brand. *My reading:* "6BT" on its
  own is a model code, but in a 4WD game it plainly points at Cummins. Keep
  your fictional "Ironbark 5.9 Turbo-Diesel" until you hold a licence.
- **Ford "Barra".** "Barra" is the nickname of Ford Australia's inline six,
  after the barramundi ([Wikipedia: Ford Barra engine](https://en.wikipedia.org/wiki/Ford_Barra_engine)).
  I could not confirm that Ford holds a BARRA registration in Australia. A
  US BARRA mark belongs to an unrelated Belgian company
  ([US record](https://www.trademarkelite.com/trademark/trademark-detail/79379022/BARRA)).
  *My reading:* treat it as Ford-associated, check the IP Australia register,
  and keep engine swaps fictional. Your fishing quest's "barra" is the fish,
  and that is fine.
- **ARB, TJM, Marks 4WD Adaptors.**
  - ARB describes itself as Australia's largest maker and distributor of
    4x4 accessories ([ARB](https://www.arb.com.au/about/)). ARB Corporation
    holds trade marks ([Justia list](https://trademarks.justia.com/owners/arb-corporation-limited-5297584)).
    It already licenses: its gear is sold as Ford Licensed Accessories for
    Ranger and Everest ([City Ford](https://www.cityford.com.au/arb-parts-and-accessories)).
  - TJM 4x4 has been owned by Aeroklas since 2010 ([TJM](https://www.tjm.com.au/about-us/))
    and is marketed with ® ([CarID](https://www.carid.com/tjm-4x4/info/about.html)).
  - Marks 4WD Adaptors sells bellhousing and transfer-case adaptors for
    GQ/GU Patrols ([example kit](https://www.marks4wd.com/mfk605cda.html); [transfer case adaptor](https://www.marks4wd.com/mfk92580e.html)).
  - The same rules apply to all three as to car makers: names and logos on
    parts, shop signs or the store page need permission.
  - *My reading:* these companies sell to exactly your players, so a
    co-promotion or parts licence may be easier to win than an OEM vehicle
    licence. Ask once the game has an audience.
- **Do not copy catalogues.** Product photos and catalogue text are
  copyright. Write your own part descriptions and simulated figures, as
  `data.js` already does ("Simulated values").

### 1.6 Your fictional names need checking too

- **BRUMBY.** IP Australia's register shows a BRUMBY word mark in class 12
  (automobiles, parts and accessories) owned by Subaru Corporation. It was
  filed 4 December 2009, with renewal due 4 December 2029
  ([IP Australia record](https://search.ipaustralia.gov.au/trademarks/search/view/1335016/details); confirm the record number when you search). Subaru sold the Brumby ute in Australia from 1978
  to 1994 ([Wikipedia: Subaru BRAT](https://en.wikipedia.org/wiki/Subaru_BRAT); [CarsGuide](https://www.carsguide.com.au/car-reviews/used-car-review-subaru-brumby-1984-1994-13339)).
  *My reading:* a game is not a car, and "brumby" is an everyday Australian
  word, so the legal risk is modest. However, a "Brumby Wagon '91" on a store
  page or on merchandise invites a letter. Rename it, or clear it with a
  lawyer, before it reaches marketing.
- **Place-name brands.** Place names are not automatically free to use as
  product brands. Private parties hold KAKADU marks, for example one for
  cosmetics ([IP Australia record 1080310](https://search.ipaustralia.gov.au/trademarks/search/view/1080310/details)),
  and search results also showed a KAKADU CARAVANS mark (verify).
- **Process.** Before any fictional brand, engine name or the title
  TOUR'N AUS itself goes on a store page, search
  [IP Australia](https://search.ipaustralia.gov.au/trademarks/search/quick),
  the USPTO and EUIPO in the vehicle (12), games (9, 28, 41) and clothing
  (25) classes. Consider registering TOUR'N AUS once it is cleared.

### 1.7 Making a fictional vehicle "legally distinct"

> Replaced for this game by the owner's decision above. Kept as the fallback if a maker objects.

There is no safe percentage of change. Courts compare overall impression
(the Roxor example in §1.1). *My reading,* as practical steps:

- Keep the **category** (boxy coil-sprung wagon, solid axles, 79-style
  single-cab ute). Change the **signature cues**: grille pattern, headlight
  shape, bonnet and guard lines, badge position, tail-light shape.
- Never use real badges, real wordmarks, or a badge shaped like a real one.
- Run a stranger test. Show the silhouette and front three-quarter view to
  people who know 4WDs. If they name the exact real model without
  hesitating, rework the front end.
- Keep the mechanical realism (engine layouts, swaps, axle types). Facts
  about how engines and drivetrains work are not owned by anyone. Only
  names, logos and distinctive looks are.

---

## 2. Place names, at continent scale

### 2.1 Real place names and terrain

- **Names.** Geographic names are hard to monopolise. Trade mark examiners
  treat place names as words other traders legitimately need
  ([IP Australia manual, geographical names](https://manuals.ipaustralia.gov.au/trademark/15.-geographical-names); [LegalVision](https://legalvision.com.au/can-i-use-a-geographical-name-for-my-trade-mark)).
  Games set in real Australian places already exist. Forza Horizon 3 used
  Byron Bay, Surfers Paradise, the Yarra Valley and Coober Pedy in a
  compressed Australia ([Wikipedia: Forza Horizon 3](https://en.wikipedia.org/wiki/Forza_Horizon_3); [Stevivor interview](https://stevivor.com/features/interviews/forza-horizon-3s-australia-map-and-city-selection-explained-by-art-director-ben-penrose/)).
  *My reading:* naming real towns, roads, rivers, tracks and national parks
  is low risk.
- **Source of names.** For a whole-continent map, use the official
  **Composite Gazetteer of Australia** (searchable and downloadable through
  ICSM, [ICSM](https://www.icsm.gov.au/what-we-do/place-names/australian-place-names)).
  It is listed as CC BY 4.0 in one catalogue ([Research Data Australia](https://researchdata.edu.au/composite-gazetteer-australia/3952931))
  but "Licence Not Specified" in another ([data.gov.au](https://data.gov.au/data/dataset/composite-gazetteer-of-australia)).
  **Confirm the licence on the download you use.**
- **Terrain.** The shape of the land is a fact. Rebuilding it from licensed
  elevation data is fine, subject to the data licences in §3.

### 2.2 Names change: keep every name in data

- **K'gari** was officially renamed from Fraser Island on 7 June 2023 to
  recognise the Butchulla people ([Queensland Government](https://resources.qld.gov.au/land-property/initiatives/kgari/about)).
  In December 2026 Queensland opened consultation on a dual name, "Fraser
  Island (K'gari)", which the Butchulla corporation opposes
  ([NIT, 14 Dec 2026](https://nit.com.au/14-12-2026/28027/queensland-proposes-restoring-fraser-island-name-alongside-kgari); [The New Daily](https://www.thenewdaily.com.au/news/state/qld/2026/12/15/fraser-island-rename)).
- **Uluṟu / Ayers Rock** has been dual-named since 1993, with the order
  reversed in 2002 ([NT Place Names Register](https://www.ntlis.nt.gov.au/placenames/view.jsp?id=10532); [Parks Australia](https://parksaustralia.gov.au/uluru/about/ayers-rock-or-uluru)).
  The NT says a dual name should appear in full in official documents, but
  either part may be used alone elsewhere
  ([NT Place Names Committee](https://placenames.nt.gov.au/how-places-are-named/aboriginal-or-dual-naming-of-a-geographic-feature)).
- **Offensive names are being removed.** Queensland discontinued ten
  localities containing a racial slur in 2017 ([RTÉ](https://www.rte.ie/news/2017/0829/900697-australia-placenames)).
  NSW reviews complaints one name at a time ([NSW GNB](https://www.nsw.gov.au/about-nsw/place-naming/offensive-names)).
  An older gazetteer or OSM snapshot can still contain such names.
- **Get spellings right.** Monopoly Go was criticised for misspelling Uluru
  and misrepresenting Dreaming stories ([Pedestrian](https://www.pedestrian.tv/news/monopoly-go-misrepresentation-dreamtime-misspelling-uluru/)).
- **Practice:** store names as data (official name, dual name, display
  order, source, date checked). Refresh from the gazetteer before each
  release, run an offensive-name check, and render diacritics such as Uluṟu
  and Kata Tjuṯa correctly.

### 2.3 Aboriginal place names, Country and cultural sites

- **Scale.** About 30% of Australia is owned or controlled by Aboriginal and
  Torres Strait Islander people under native title and land-rights
  arrangements ([AAP FactCheck](https://www.aap.com.au/factcheck/indigenous-ownership-and-control-figure-vastly-overstated/); [Productivity Commission, Closing the Gap target 15A](https://www.pc.gov.au/closing-the-gap-data/dashboard/outcome-area/land-and-waters)).
  A map of the whole continent is substantially a map of Country.
- **Law versus protocol.** Using a gazetted Aboriginal place name is not
  restricted. Sacred sites, stories, designs, rock art and ceremonies are a
  different matter. These fall under Indigenous Cultural and Intellectual
  Property (ICIP). Australian law gives ICIP limited protection, so
  practice is set by protocols. Creative Australia's Protocols (built on Dr
  Terri Janke's True Tracks principles) are mandatory for projects it funds
  and widely treated as the standard
  ([Creative Australia](https://creative.gov.au/investment-and-development/protocols-and-resources/protocols-for-using-first-nations-cultural-and-intellectual-property-in-the-arts/); [WIPO Magazine](https://www.wipo.int/en/web/wipo-magazine/articles/working-ethically-with-indigenous-cultural-and-intellectual-property-australia-launches-new-protocols-55714)).
  For screen work, see Screen Australia's *Pathways & Protocols*
  ([Screen Australia](https://www.screenaustralia.gov.au/doing-business-with-us/pathways-and-protocols-a-filmmakers-guide/)).
- **The risk is mainly reputational, and real.**
  - Adelaide's 2020 Minecraft map was criticised for leaving out Kaurna
    presence without consultation ([SBS NITV](https://www.sbs.com.au/nitv/article/2020/05/31/computer-game-project-draws-fire-undermining-adelaides-true-history)).
  - A game that let players kill Aboriginal people was pulled from stores in
    2016, and the NSW Aboriginal Land Council urged developers to consult
    ([Pro Bono Australia](https://probonoaustralia.com.au/?p=576763)).
- **Uluṟu specifically.** The climb closed permanently on 26 October 2019
  ([Parks Australia](https://parksaustralia.gov.au/uluru/discover/culture/uluru-climb)).
  Anangu do not want images promoting the climb, and photographing listed
  sensitive sites, including parts of the north-east face, is prohibited
  ([UKTNP media guidelines, 2022](https://uluru.gov.au/static/27cb169f475f558b006a4173fbd846f0/uktnp-document-uktnp-media-guidelines-apr22.pdf); [sensitive sites brochure](https://api.parksaustralia.gov.au/sites/default/files/2022-11/document/uktnp-document-UKTNP-sensitivephotographysitesbrochure.pdf)).
- **What to do (my reading):**
  - Model the land, but do not put racing lines, campsites, climbing
    routes, digging or recovery challenges on known sacred or restricted
    sites.
  - Do not reproduce rock art, Dreaming stories or designs without consent
    and payment.
  - Make it impossible to drive or climb on Uluṟu.
  - Budget for a paid First Nations cultural consultant before the map
    covers Central Australia, the Kimberley or Arnhem Land. Through them,
    reach the relevant land councils.
  - Credit Traditional Owners in the game, and in-world, show that
    permits are needed to cross Aboriginal land. That is also good realism.

### 2.4 National park rules on commercial imagery

Park rules mostly control **taking or using pictures of the park**, not
modelling it from public data. They still matter to you in three ways.

| Park / agency | Rule | Source |
|---|---|---|
| **Uluṟu-Kata Tjuṯa** (Commonwealth) | A permit is needed to capture **or use** images, footage or **artwork** of the park for commercial or public purposes, including reusing an existing image. Fees: $250/day filming, $20/day photography, artwork or audio. Advertising images showing the north-east face, rock art or Anangu must be Director-approved. | [Media guidelines](https://parksaustralia.gov.au/uluru/media-guidelines); [Media enquiries](https://parksaustralia.gov.au/uluru/media-enquiries); [Parks Australia news](https://parksaustralia.gov.au/news/information-about-film-and-photography-uluru-kata-tjuta-national-park/); [fees](https://onlineservices.environment.gov.au/node/1326) |
| **Kakadu** (Commonwealth) | A permit is needed for commercial filming, photography, art or audio. Rock art sites need park staff present and possibly Traditional Owners. Drones are prohibited without a permit. | [Kakadu permits](https://parksaustralia.gov.au/kakadu/plan/permits) |
| **WA parks (DBCA)** | A commercial filming licence under the CALM Act 1984 is needed for commercial images or footage in national parks, marine parks, state forests and reserves. Allow at least four weeks. | [DBCA](https://www.dbca.wa.gov.au/licences-and-permits/commercial-filming); [ABLIS](https://ablis.business.gov.au/service/wa/commercial-filming-licence/48736) |
| **NT and SA parks** | Similar commercial filming and photography permits. | [NT](https://nt.gov.au/leisure/parks-reserves/permits-for-parks/permits-for-commercial-photos-filming-in-parks/introduction); [SA](https://cdn.environment.sa.gov.au/environment/docs/commercial-filming-guidelines-fact.pdf) |

*My reading:*
- **Reference trips.** Photos, video or drone footage you shoot in a park
  for textures, trailers or "photos to look at" are commercial capture. You
  need the permit, and drones are banned in Uluṟu-Kata Tjuṯa and Kakadu.
- **The in-game model.** A landscape built from elevation data is probably
  outside these regimes. Uluṟu-Kata Tjuṯa's rules are written to include
  "artwork" depicting the rocks, so treat it as the exception. Contact the
  park media office before a recognisable Uluṟu appears in **marketing**,
  and keep it out of the trailer and store capsule until you have an answer.
- **Other photos.** Photos found online are copyright. Use them to look at,
  never to trace or use as textures.

### 2.5 Other continent-scale traps

- **Real businesses come in with OpenStreetMap.** OSM tags fuel stations,
  shops and car dealers with `brand=*` and `brand:wikidata=*`. The
  Name Suggestion Index uses those to fetch the brand's official logo
  ([OSM wiki: Key:brand](https://wiki.openstreetmap.org/wiki/Key:brand); [Name Suggestion Index](https://wiki.openstreetmap.org/wiki/Name_Suggestion_Index)).
  An all-Australia import will bring in thousands of real business names. A
  roadhouse, pub or servo shown with its real name and logo is using its
  trade mark, and suggests affiliation (ACL s 29(1)(h), §1.1). *My reading:*
  strip `brand`, `operator` and business `name` tags on import, and generate
  fictional business names.
- **Defence areas.** It is an offence to make a photograph "or other
  document" relating to the Pine Gap prohibited area. A December 2026
  amendment replaces that offence with a substantially similar one
  ([Department of Defence, Dec 2026](https://www.defence.gov.au/news-events/releases/2026-12-02/record-statement-defence-legislation-amendment-accelerating-capability-protecting-bases-act-2026); [Defence (Special Undertakings) Act 1952](https://www.legislation.gov.au/C1952A00019/latest)).
  *My reading:* leave Pine Gap and other defence prohibited areas as generic
  fenced land with no detail. Do not model the facilities.
- **Player content.** With 1500-player lobbies, players will name camps and
  paint liveries. *My reading:*
  - Add terms of use that ban third-party logos.
  - Add a report button and a takedown process.
  - Give livery editors no real badge stamps.

---

## 3. Data licences

### 3.1 Summary

| Dataset | Licence | Paid game OK? | Attribution text (adapt the year) | Watch out for |
|---|---|---|---|---|
| **Copernicus DEM GLO-30 / GLO-90** | Copernicus WorldDEM licence: free of charge, worldwide ([licence PDF](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf); [AWS registry](https://registry.opendata.aws/copernicus-dem/)) | Believed yes, but I could not confirm explicit commercial-use wording. **(verify)** | Modified data: "produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved" ([Earth Engine catalogue](https://developers.google.com/earth-engine/datasets/catalog/COPERNICUS_DEM_GLO30); [Copernicus Data Space](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM)) | It is a **surface** model, so tree canopy and buildings are baked into the heights ([data.gov](https://catalog.data.gov/dataset/copernicus-glo-90-digital-surface-model)). |
| **SRTM** (NASA/USGS) | US public domain ([USGS catalogue](https://data.usgs.gov/datacatalog/data/USGS:EROS5e83a3ee1af480c5)); shared "without restriction" ([NASA LP DAAC](https://earthdata.nasa.gov/data/catalog/lpcloud-srtmgl1-003)) | Yes | Citation requested, e.g. "SRTM 1 Arc-Second Global, USGS EROS, doi:10.5066/F7PR7TFT" | Version 3 void fills come from other sources. |
| **Geoscience Australia** (1-second DEMs, 5 m LiDAR DEM, DEA Sentinel-2) | CC BY 4.0 for most products ([5 m DEM](https://developers.google.com/earth-engine/datasets/catalog/AU_GA_AUSTRALIA_5M_DEM); [DEA Sentinel-2](https://knowledge.dea.ga.gov.au/data/product/dea-surface-reflectance-sentinel-2c-msi/)) | Yes | "Based on [title] by Geoscience Australia, © Commonwealth of Australia, CC BY 4.0" ([GA attribution guide](https://ga.gov.au/copyright/copyright-attributing-material-sources-from-geoscience-australias-website)) | Not every product is CC BY. A GA-hosted composite DEM that includes FABDEM is **CC BY-NC-SA** (non-commercial) ([Research Data Australia](https://researchdata.edu.au/seamless-composite-high-basin-australia/3654460)). State LiDAR through ELVIS varies, and newer Queensland LiDAR must be bought ([WA ELVIS](https://catalogue.data.wa.gov.au/app/elvis-elevation-information-system); [QLD](https://qldglobe.information.qld.gov.au/help-info/data.html)). |
| **OpenStreetMap** | ODbL 1.0 ([text](https://opendatacommons.org/licenses/odbl/1-0/)) | Yes | "© OpenStreetMap contributors", linked to openstreetmap.org/copyright | Share-alike for your derived road data (§3.3). |
| **Sentinel-2** (Copernicus) | Free, full and open under EU law ([Sentinel data legal notice](https://sentinel.esa.int/documents/247904/690755/Sentinel_Data_Legal_Notice); [licence rev. 1](https://ads.atmosphere.copernicus.eu/licences/ec-sentinel)) | Yes, for the data. The Copernicus Data Space *portal's own* content is non-commercial ([CDSE terms](https://dataspace.copernicus.eu/node/10)). | "Contains modified Copernicus Sentinel data [Year]" | 10 m pixels suit ground colour and biome maps, not close-up textures. |
| **Main Roads WA road network** (CC BY alternative for the first region) | CC BY 4.0 on the WA catalogue ([Main Roads WA](https://catalogue.data.wa.gov.au/dataset/mrwa-road-network)); some mirrors list other versions | Yes | Per CC BY 4.0 | Covers numbered roads and paths, not every 4WD track. |
| **GA Composite Gazetteer** (place names) | CC BY 4.0 on some listings, "not specified" on another (§2.1) | Likely yes **(verify)** | Per CC BY 4.0 | Confirm the licence first. |

CC BY 4.0 lets you give credit "in any reasonable manner based on the medium,
means, and context". Credit should name the title, author, source and
licence, and say if you changed it ([CC BY 4.0 legal code](https://creativecommons.org/licenses/by/4.0/legalcode.en); [CC attribution practices](https://wiki.creativecommons.org/wiki/Recommended_practices_for_attribution)).

### 3.2 Elevation for a whole-continent map

*My reading* of a sensible stack, all commercial-safe:

- GA's 1-second national DEMs or Copernicus GLO-30 as the base everywhere.
- GA 5 m LiDAR DEMs (CC BY 4.0) where they exist, mostly populated and
  coastal areas.
- SRTM as a public-domain fallback.
- Skip FABDEM-based products: they are non-commercial.

Record the licence of every tile you ingest. State LiDAR licences differ.

### 3.3 OpenStreetMap: attribution and share-alike

`roads-osm.md` §4 already sets this out file by file. The key points:

- **Attribution.** The OSMF Attribution Guideline was adopted on 25 June
  2021. Attribution must reach everyone who sees the map or produced work,
  placed near it or where users would expect credits. For games, the
  guideline allows the credit in the game view, during play, or on a splash
  screen at startup **(verify exact wording)**
  ([OSMF Attribution Guidelines](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines); [games section quoted on legal-talk, 2023](https://lists.openstreetmap.org/pipermail/legal-talk/2023-September/009199.html)).
- **Produced work vs derivative database.**
  - The game as players see it (rendered roads, terrain, screenshots) is a
    **produced work**. You may license it on your own terms, with the OSM
    notice ([OSMF Licence FAQ](https://osmfoundation.org/wiki/Licence_and_Legal_FAQ); [Produced Work guideline](https://osmfoundation.org/wiki/Community_Guidelines/Produced_Work_-_Guideline)).
  - The road and place files you derive from OSM (simplified, re-projected,
    re-tagged) are a **derivative database**. If you publicly use it, or a
    produced work made from it, you must offer that database under the
    ODbL. Alternatively you can offer a file of your changes or the method
    (for example your scripts) ([ODbL 4.4/4.6 via OSM wiki](https://wiki.openstreetmap.org/wiki/Open_Data_License/Alteration_Files_-_Guideline); [Closed issues on 4.5(b)](https://wiki.openstreetmap.org/wiki/Open_Data_License/Closed_Issues)).
  - In a 2021 legal-talk thread about game worlds generated from OSM, the
    answer was that the generated dataset is a derivative or collective
    database whatever its format. Server-side generation does not avoid
    this, because players still receive the data ([legal-talk, Feb 2021](https://lists.openstreetmap.org/pipermail/legal-talk/2021-February/009055.html); community view, not a ruling).
- **At 1500-player, whole-continent scale (my reading):**
  - Every client that downloads Australian road data is receiving a
    derivative database, so the ODbL offer must cover all of it. Publish
    the derived OSM layers, or your conversion scripts plus the OSM
    snapshot date, on a public "Map data" page linked from the credits.
  - Keep OSM-derived layers in separate files from your own hand-made
    tracks, missions, props and fictional businesses, and from CC BY road
    data. If you merge them into one database, the merged file becomes
    ODbL, and mixing CC BY 4.0 into ODbL needs care.
  - Your engine, vehicles, art, audio and server code are not covered by
    the ODbL.
- **Data quality and credit lessons.** Microsoft Flight Simulator turned a
  bad OSM height value into a 212-storey tower in Melbourne
  ([Hackaday](https://hackaday.com/2020/08/21/microsoft-flight-simultors-data-insanity-spawn-enourmous-buildings-an-anomalies-from-openstreetmap)),
  and OSM contributors complained they could not find the credit
  ([OSM talk, Aug 2020](https://lists.openstreetmap.org/pipermail/talk/2020-August/085454.html)).
  Validate imported values, and make the credit easy to find.

### 3.4 Imagery and "look at maps and photos"

- **Sentinel-2 and DEA products are open** (table above). They fit the brief's
  rule against commercial satellite imagery.
- **Google Maps, Google Earth and Street View are not open.** Google's terms
  bar redistributing any part of Google Maps, creating a product or service
  based on it, and mass-downloading its content
  ([Google Maps additional terms, Australia](https://www.google.com/intl/en_au/help/terms_maps/)).
  Look at Google to understand a place. Never trace roads from it, sample
  its imagery or use it as texture.
- **Photos online** are copyright. Use them as reference only. Textures
  should come from your own photos (with park permits where needed, §2.4),
  CC0 libraries, or paid licences.

### 3.5 What the game must show, and where

*My reading of the combined duties:*

1. **On every map-like screen** (world map, GPS, minimap): a small
   permanent line, "© OpenStreetMap contributors". On a click target, add
   "Map data" linking to the full credits.
2. **A "Map data & credits" screen,** reachable from the main menu and the
   pause menu, listing every dataset with its licence and link. Draft text:

   > Roads and places: © OpenStreetMap contributors, available under the Open
   > Database License (openstreetmap.org/copyright). Our OSM-derived map data
   > is available at [map-data page] under the ODbL.
   > Elevation: produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and
   > © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the
   > European Union and ESA; all rights reserved. Based on [product titles] by
   > Geoscience Australia, © Commonwealth of Australia, CC BY 4.0. SRTM data
   > courtesy of NASA/USGS.
   > Imagery: Contains modified Copernicus Sentinel data [Year].
   > Place names: based on the Composite Gazetteer of Australia, [licence].
   > We acknowledge the Traditional Owners of the Country this game depicts.
   > All vehicles, engines, parts and businesses are fictional. Any
   > resemblance to real products is not an endorsement.

3. **A splash screen** at startup carrying the OSM credit. The OSMF games
   guidance allows this as one option **(verify)**.
4. **The store page and website:** a short "Map data" credit and a link to
   the credits page and to the ODbL data offer.
5. **Inside the build:** a `THIRD-PARTY-NOTICES` file, and the ODbL notice
   inside each OSM-derived data file. `roads-osm.md` says this is already
   done for the prepared files.
6. **Trailers and screenshots** that show OSM-derived maps: credit in the
   description.

---

## 4. Recommendation

### 4.1 A naming switch that really keeps real names out

The catalogue in `data.js` is already data-driven with fictional names. A
proposal, not implemented:

- **Default build:** contains only fictional names, models and badge
  textures. The switch `naming.mode` defaults to `fictional`.
- **Licensed pack:** a separate file, for example `licensed-names.js`, holds
  the real names, badges and marketing strings for **only** the entries
  covered by a signed licence. Each entry carries a licence record:
  licensor, agreement reference, territories, start and end dates, and what
  it covers (name, badge, body shape, store use, damage-model approval).
- **Runtime rule:** a real name shows only if `naming.mode` is `real`, the
  entry has a licence record, and the player's region is within its
  territories. Otherwise it falls back to the fictional name.
- **Why a separate file:** a browser game ships its JavaScript to every
  player. A real name hidden behind a switch inside the default bundle is
  still published. The licensed pack must not be in public builds until a
  licence exists.
- **Build check:** a script that lists any real marks it finds in the public
  bundle. It should be an observation, not a verdict, because "Ranger",
  "Patrol" and "barra" are also ordinary words. A person reviews the list
  before each release.

### 4.2 Store pages and marketing

Until a licence is signed, keep real brand names, badges and recognisable
real-model shots out of all of these:

- the title and capsule art
- tags and the description
- trailers and screenshots
- ads and social posts
- the press kit and merchandise

Describe the game by what it does instead: "classic Aussie 4WDs, engine
swaps, real Australian terrain". Do not write "inspired by the LandCruiser".

### 4.3 Order of work

1. Now: keep the fictional catalogue and rename "Brumby" or clear it (§1.6).
   Clearance-search all fictional names and the game title.
2. Before any public build: the credits screen and OSM data offer (§3.5),
   stripped OSM brand tags (§2.5), and the name data with dual names (§2.2).
3. Before the map reaches Central Australia, the Kimberley or Arnhem Land:
   engage a First Nations cultural consultant, and agree a list of sites to
   leave out of gameplay (§2.3).
4. When the game has an audience: approach aftermarket brands first, then
   OEM licensing (Ford's BrandUse@Ford.com; Toyota's 2026 licensee call).
   Expect approval rights over looks, damage and marketing, possibly
   exclusivity, and fees.
5. Only after signing: fill the licensed pack and switch those entries on in
   the licensed territories.

### 4.4 Risk summary (my assessment, not legal advice)

| Choice | Chance of a complaint | If it happens |
|---|---|---|
| Fictional vehicles, real terrain, open data properly credited | Low | Little to fix |
| Real place names, gazetted Aboriginal names, correct spellings | Low | — |
| Gameplay on sacred sites, or Uluṟu in marketing without contacting the park | Medium | Public criticism, possible permit issue, rework |
| "Brumby" (Subaru mark) on the store page | Low to medium | Letter, rename at a bad time |
| Real model names in a public free build | Medium | Letter, takedown |
| Real names or badges in paid early access or on the store page, unlicensed | High | Letter, delisting near launch, possible claim. Worse in the US and EU if a current model is copied closely. |
| OSM data without the credit or the ODbL offer | Medium | Community complaints, licence breach until fixed. Easy to avoid. |
| Tracing Google imagery or using web photos as textures | Medium | Removal demands, rework |

### 4.5 When to see an IP lawyer, and where

See an Australian IP lawyer:

- **before** any real vehicle, engine or aftermarket name, badge or
  recognisable likeness appears in a public build, trailer or store page
- **before** signing any licence (approval rights, exclusivity, territories,
  damage rules and termination are all negotiable)
- **before** settling the fictional brand names and the TOUR'N AUS title
  (clearance search and registration)
- **before** shipping the ODbL data offer, if you merge OSM data with other
  sources
- **before** showing Uluṟu or other culturally significant sites in
  marketing
- **the day a letter arrives.** Do not ignore it, do not admit anything, and
  do not argue the merits before getting advice.

Starting points:

- The **Arts Law Centre of Australia** gives one-on-one advice over the
  phone, booked through an online form, and publishes game-development
  guides ([services](https://www.artslaw.com.au/services/); [game design guide](https://www.artslaw.com.au/information-sheet/game-design-and-development/); [film and game queries accepted](https://www.artslaw.com.au/film-and-game-queries-now-accepted/)). Check that you are eligible.
- **IP Australia's IP First Response** has general IP guidance
  ([IP First Response](https://ipfirstresponse.ipaustralia.gov.au/)).
- For sales into the US and EU, ask your Australian lawyer to involve local
  counsel before launch in those markets.

---

## Sources

Every source is linked where it is used above. The main primary sources:

- Trade Marks Act 1995 (Cth): https://www.legislation.gov.au/C2004A04969/2024-05-17/text
- Designs Act 2003 (Cth): https://www.legislation.gov.au/Current/C2004A01232
- Self Care IP v Allergan [2023] HCA 8: https://www.hcourt.gov.au/cases-and-judgments/judgments/judgments-1998-current/self-care-ip-holdings-pty-ltd-v-allergan-australia-pty-ltd
- Jack Daniel's v VIP Products (2023): https://law.justia.com/cases/federal/us/599/22-148/
- Toyota v Tabari (9th Cir. 2010): https://law.justia.com/cases/federal/appellate-courts/ca9/07-55344/07-55344-2011-02-25.html
- Ferrari v Roberts (6th Cir. 1991): https://law.resource.org/pub/us/case/reporter/F2/944/944.F2d.1235.90-5734.html
- Opel v Autec (CJEU 2007): https://www.ippt.eu/sites/default/files/2007/IPPT20070125_ECJ_Opel.pdf
- EU Trade Mark Directive 2015/2436: https://eur-lex.europa.eu/eli/dir/2015/2436/oj
- ODbL 1.0: https://opendatacommons.org/licenses/odbl/1-0/
- OSMF Attribution Guidelines: https://osmfoundation.org/wiki/Licence/Attribution_Guidelines
- Copernicus WorldDEM-30 licence: https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf
- Sentinel data legal notice: https://sentinel.esa.int/documents/247904/690755/Sentinel_Data_Legal_Notice
- Geoscience Australia attribution: https://ga.gov.au/copyright/copyright-attributing-material-sources-from-geoscience-australias-website
- CC BY 4.0 legal code: https://creativecommons.org/licenses/by/4.0/legalcode.en
- Uluṟu-Kata Tjuṯa media guidelines (2022): https://uluru.gov.au/static/27cb169f475f558b006a4173fbd846f0/uktnp-document-uktnp-media-guidelines-apr22.pdf
- Creative Australia First Nations ICIP Protocols: https://creative.gov.au/investment-and-development/protocols-and-resources/protocols-for-using-first-nations-cultural-and-intellectual-property-in-the-arts/
