---
name: blender
description: "Makes game-ready 3D models with real Blender, run from Python with no window: builds, bakes textures, makes detail levels and collision, exports GLB, checks and photographs the result. Use for any Blender, bpy, GLB, 3D model or game asset work, and to add or change an asset in Tour'n Aus."
argument-hint: "[what to make or change]"
user-invocable: true
allowed-tools: Read, Glob, Grep, Bash, Write, Edit
---

# Blender

Blender runs here as a Python module (`bpy`). There is no Blender window, no remote control of the person's own computer, and no graphics card.

**About the source.** This skill was written from the documentation inside [blender/blender](https://github.com/blender/blender), which is Blender's own source code, and from testing each ability. That repository contains no skill of its own. Say so if asked, and never claim an ability that is not in the table below or that you have not just tried.

| Ability | State |
|---|---|
| Run scripts, keep one session open, run several Blenders side by side | Works |
| Scenes, meshes, geometry nodes, node materials, texture baking | Works |
| Save `.blend`, export and re-import GLB | Works |
| Render with Cycles on the processor | Works, slowly |
| Render with Eevee or Workbench | **Kills the process without a graphics card. Never call them** |
| Control a Blender open on someone's computer | Not possible from here |

## Phase 1: Find out where you are

- **`tools/art/factory/` exists:** this is Tour'n Aus. Follow Phase 2A.
- **It does not:** follow Phase 2B.

Before writing files, ask "May I write this to [path]?", unless the person has already said to go ahead or the project says otherwise.

## Phase 2A: In Tour'n Aus

1. Read `design/art/blender-standard.md`, and the part of `design/art/australian-identity.md` about the thing you are making.
2. **Find its real size first.** Open a drawing or a maker's page and look at how the thing is held together. Record it in `design/art/reference-library.json`. If there is no source, say plainly which sizes are judged by eye.
3. If `.venv-art` is missing, run `bash tools/art/setup.sh`.
4. Start: `python3 tools/art/make.py new <category> <name> --class <class>`. Budgets for each class are in `tools/art/standard.json`.
5. Write `build(detail)` in the recipe with the factory's functions (`import factory as k`). Read `drum_letterbox.py` and `roo_sign.py` as examples. If a function is missing, add it to the factory with a test in `tests/integration/art/test_factory.py`.
6. Look often: `python3 tools/art/make.py look <name> --turn 30 --high 1.6 --away 3`, then open the picture.
7. Finish: `python3 tools/art/make.py dry <name>` (every check that needs no baking, in seconds: bad faces, budgets, holes seen from the seats or from outside, knife-sharp edges), then `rehearse <name>` (the whole build at an eighth of its texture size, through the real gate: soft textures, wrong colours, wrong sizes), then `build <name>`, `check`, `preview <name>` and `index`.
8. Prove it in the game: place it in `apps/game/src/data/proving-ground.json`, run `pnpm build`, `node tests/integration/game/proof.mjs`, and `node tests/integration/game/evidence.mjs <folder>`.
9. Score it in `design/art/asset-register.md` by the rules in `design/art/approval.md`, with its worst point.

Do not edit factory files while a build is running: finished assets are stamped with the factory they were made with, and would be out of date at once.

## Phase 2B: Anywhere else

1. Set up Blender 5.3.1, the version this was tested on. It needs Python 3.13:
   ```bash
   python3.13 -m venv .venv-blender && .venv-blender/bin/pip install bpy==5.3.1 pillow
   ```
   A system `blender` package is often years older, and one tested here (4.0.2) baked black textures without any error.
2. Copy `scripts/starter.py` from this skill's folder and run it as it is, to prove the setup:
   ```bash
   .venv-blender/bin/python starter.py out
   ```
   It builds a bevelled crate, saves a `.blend`, exports a GLB, loads it back, compares the two and renders a picture.
3. Replace its `build()` with the thing to make. Keep the export, the read-back and the picture.

## Phase 3: Rules that save hours

Read `references/gotchas.md` before baking, exporting or using geometry nodes. The ones that matter most:

- Work in metres, facing -Y, standing on z = 0, with scale applied.
- Build detail levels on purpose. Do not crush the near one with Decimate.
- Split every face into triangles **before** baking, so the bake, the file and the game agree.
- Load every GLB back and compare size, triangle count, materials and textures.
- Slow is normal: run separate assets as separate processes, and draft with small textures.

## Phase 4: Look, then judge

Open the pictures yourself, at the distance a player sees it and then zoomed in. A file that passes every check can still look wrong. Then look again **in the game**, because some faults only show there: sheets that flicker through each other, black dashes on thin wire, flat sides on round things.

End with one of these:

- **PASS:** built, checked, read back, and seen in the game or viewer it is for.
- **CONCERNS:** it works, and the worst thing about it is named.
- **FAIL:** a check failed or it looks wrong. Say which, and go back to Phase 2.
- **BLOCKED:** a tool, source or size is missing. Say what is needed.

## Next step

After a PASS, offer the next asset on the list, or placing this one in the world. In Tour'n Aus the order is in `docs/rebuild/ROADMAP.md`.
