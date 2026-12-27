# Asset approval

No asset goes in the game until it has passed every step here. That includes stand-ins. Models from the old game are not carried over at all.

## The steps

| Step | What happens | Who | Passes when |
|---|---|---|---|
| 1. Brief | Record started: class, true size, where it is used, references picked | Builder | References are in the library: 3 or more for a major asset. `sizes_from` names the drawings the sizes came from, or gives the reason there are none |
| 2. Blockout | Plain shape at true size, next to a 1.75 m person | Builder | Silhouette is recognisable at 50 m with no texture |
| 3. Machine check | `make.py check`: our own rules, and the official glTF validator | Script | No FAIL. Every LOOK is answered in the record |
| 4. Bench sheet | `make.py preview`: four times of day, 2, 10 and 50 m, textures and layout | Builder | All eight points score 4 or 5 |
| 5. In the game | Same views photographed in the game with `tests/integration/game/evidence.mjs`, beside approved neighbours, on a desktop and a real phone | Builder | Still 4 or more on all eight, and frame rate holds |
| 6. Yes | Major assets only | Project owner | A plain yes, with the date |

**The status is the last step passed.** Only `approved` assets load in a release build. Major assets are the ones marked `"hero": true` in `standard.json`: player vehicles, bikes, boats, caravans, wheels and named people.

The rebuilt game now runs, so step 5 can be done except for the real phone. Until a phone is tested, `in game` is the highest status available.

## The eight points

Score each 0 to 5. **4 is the pass mark on every one.** A high score never makes up for a low one.

| Point | 4 looks like | 2 looks like |
|---|---|---|
| Silhouette and proportion | You could name it in black at 50 m | Right idea, wrong stance |
| Edges | Every edge catches a thin highlight | Paper-cut corners |
| Materials | You know what it is made of without colour | Everything is the same plastic |
| Wear and dirt | You can say what caused each mark | Even, blotchy noise |
| Lighting and grounding | It sits, with contact shade and dust at its base | It floats |
| Detail for the distance | Nothing pops or blurs at 2, 10 or 50 m | Good at one distance only |
| Fit with its neighbours | Same scale, wear and colour as the set | Looks brought in from another game |
| Budget | Inside every limit | Over, with a promise to fix it |

## Rules

- **Score against photographs,** not against the last version.
- **Write down the worst thing** about every asset, even when it passes.
- **Two fails on the same point** means going back to step 2, not another texture pass.
- **One weak asset holds the set.** A finished scene is scored as a whole, and its weakest item is fixed first.
- **Changing an approved asset** sends it back to step 3.
- **Exceptions are written in the register** with a reason and an end date. There is no verbal pass.
- Any single point under 4 stops the asset. Nobody can wave through step 3.

## Keeping it honest

`tests/integration/art` fails if any model in `assets/` breaks a rule, has no record, or is missing from the register. Run it before every commit that touches art. It is not yet automatic: Milestone 0 makes it run on every push.

**What the checks cannot see.** The first `roo_sign` passed every rule and scored 4 or 5 on every point, and it was built wrong. It had rails that small Australian signs do not have, a round post, half a metre too little height and a plate two thirds the right size. Nobody had opened the drawing. Rule SET-06 now asks where the sizes came from, but only a person can tell whether the drawing was followed. So for anything real:

- Open the drawing or a photograph **before** the blockout, not after the score.
- Check how it is **held together**, not only its outline.
- A size marked S or A in the [identity standards](australian-identity.md) is a guess until someone opens the source.

**Look at it in the game, zoomed in.** Three faults in the first two assets passed every check and looked fine on their sheets. A sign post showed through the plate bolted 2 mm in front of it. Tie wire came out with black dashes. A drum had visible flat sides. All three were obvious in the game at 2 m.

## The register

[asset-register.md](asset-register.md) lists every asset with its status, scores and worst point. `roo_sign` is the worked example: script, record, check, sheet and entry.
