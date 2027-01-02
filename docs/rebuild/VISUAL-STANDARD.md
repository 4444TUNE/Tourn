# Tour'n Aus visual quality standard

> Now part of the [art bible](../../design/art/art-bible.md), which adds the Australian standards, the Blender rules
> and the approval steps. Asset budgets are enforced from `tools/art/standard.json`; that file wins if a number differs.

Applies to every asset, scene and screen from Milestone 1. A thing that fails does not go in the game, even as a
placeholder in a shared build. Budget figures are targets until Milestone 1 proves them on a real phone and computer.

## The test

An asset is photographed in the game, not only in Blender: at 2 m, 10 m and 50 m, at 7 am, noon, sunset and night, on
desktop and phone settings. It is scored 0 to 5 on eight points:

1. Silhouette and proportion against reference photos and a written dimension sheet
2. Edges
3. Materials
4. Wear and dirt
5. Lighting response and grounding
6. Detail that matches the viewing distance
7. Fit with the assets beside it
8. Budget

**Pass: every point at 4 or more.** Hero assets also need the owner's yes. The pictures, scores and fixes are kept.

## Rules

**Shape**
- Real metres, within 2% of the dimension sheet. Three or more reference photos per hero asset, used for proportion and
  never copied as textures.
- No bare boxes. Every hard edge is bevelled or has a baked rounded edge.
- Things that open on the real object are separate parts: doors, bonnet, tailgate, wheels, glass, lights.
- Vehicles are exact, measured replicas of real cars at full detail, shown under their real names (owner's decision, 2 January 2027). Logos and badges stay off the models until there is a licence. The sixteen lighter copies made before that are being replaced, 4x4s first.

**Materials**
- Physically based: colour, roughness, metal, normal and shade textures. No pure black or pure white.
- Roughness always varies. Nothing larger than half a metre is one flat colour.
- 1,024 pixels per metre on wheels and interiors, 512 on vehicle bodies and props you walk up to, 256 on buildings.
- Glass is see-through with something behind it. Lamps have a lens and a reflector.
- Dust and wear collect where they would: low, in corners, on edges, behind wheels. Never even blotches.

**Land**
- No visible tiling within 30 m. No leaf card larger than a hand at 2 m.
- Ground cover everywhere the real place has it.
- Roads have camber, a broken shoulder, patches, tyre marks and guide posts, and they curve.
- No two neighbouring buildings alike. No two trees side by side with the same shape and turn.
- Plants belong to the region they stand in.

**Light**
- Cascaded sun shadows, contact darkening under everything that touches the ground, edge smoothing on every setting.
- One exposure for the whole scene; red dirt must not clip and shade must not go grey.
- Four approved reference scenes (7 am, noon, sunset, night). A change that makes any of them worse does not merge.

**People**
- No two named characters share a face. Standing people have weight on their feet and arms at rest.

**Screens**
- While driving: speed, GPS, one goal, one message. Everything else appears only when it matters.
- One main action per screen. No panel covers more than 40% of the screen on desktop.
- Text 14 px or larger with 4.5:1 contrast. Touch targets 44 px. Every control works by touch, keys and gamepad.

## Budgets

| Asset | Near (triangles) | Mid | Far | Textures | Draw calls |
|---|---|---|---|---|---|
| Player vehicle, no wheels | 80,000 | 25,000 | 3,000 | 2 sets at 2048 | 12 |
| Wheel | 12,000 | 3,000 | 600 | 1024 | 1 |
| Traffic vehicle | 20,000 | 6,000 | 1,000 | 1 set at 1024, shared | 3 |
| Named character | 25,000 | 10,000 | 2,500 | 2048 | 2 |
| Tree | 10,000 | 2,500 | picture card | shared per species | shared |
| House or shop | 12,000 | 3,000 | 300 | shared trim sheets | 3 |
| Prop | 3,000 | 800 | none | shared sheet | 1 |

| Whole scene | Desktop, HIGH | Phone |
|---|---|---|
| Frame rate | 60 | 30 or better, steady |
| Draw calls | 600 | 200 |
| Triangles | 2,500,000 | 500,000 |
| Texture memory | 500 MB | 180 MB |
| Download before driving | 15 MB | 8 MB |

Textures ship as KTX2, meshes as meshopt. Phones start at each asset's mid version.

## Checked by script before anyone looks

Scale and orientation, triangle and texture budgets, missing detail levels, overlapping or missing texture mapping,
flipped faces, loose geometry, non-varying roughness, naming, a collision shape, and an entry in the provenance file.

## Never ships

Untextured surfaces, floating objects, flickering overlaps, visible popping within 30 m, stretched textures,
baked-in shadows that disagree with the sun, unreviewed generated models, default fonts, walls of text.
