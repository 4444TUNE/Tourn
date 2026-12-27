# What our Blender can do

Every line here was tried, not assumed. Try them all again after changing the Blender version (about a minute):

```bash
.venv-art/bin/python tools/art/capabilities.py capabilities.json
```

## What is connected

The connected repository is [blender/blender](https://github.com/blender/blender): **Blender's own source code**. It holds no skill, plugin or remote control for Claude. What it does hold is Blender's documentation, which is what we followed:

| Document in that repository | What we took from it |
|---|---|
| `doc/python_api/rst/info_advanced_blender_as_bpy.rst` | Blender can be loaded as a Python module (`bpy`), with no window |
| `doc/python_api/rst/info_tips_and_tricks.rst` | Running scripts in the background, passing arguments, clean exits |
| `doc/python_api/rst/info_gotchas_*.rst` | Names being changed on a clash, stale data after an edit, what operators need |

So the pipeline runs **Blender 5.3.1 as a Python module**, pinned in `tools/art/standard.json`. Our own skill for using it is [`.claude/skills/blender`](../../.claude/skills/blender/SKILL.md).

## Results

| Asked for | Works | What was seen |
|---|---|---|
| Direct control of a session | Yes | One Blender stayed open through 3 separate commands and kept its scene |
| Running Python scripts | Yes | A script ran with its own arguments, and a broken one returned an error code |
| Background running | Yes | 3 Blenders ran side by side with no window and did not mix |
| Making scenes | Yes | A metric scene with camera, sun and physical sky |
| Making meshes | Yes | From plain numbers, from bevelled shapes, and from geometry nodes |
| Making materials | Yes | A node material was built and baked to a texture |
| Rendering | Partly | **Cycles works, on the processor.** Eevee and Workbench need a graphics card and stop Blender here, so nothing uses them |
| Saving projects | Yes | A `.blend` was saved, closed, opened again and matched |
| Exporting GLB | Yes | Exported with the official exporter, read back and measured the same |

## Not available

- **A Blender window on your own computer.** Nothing connects to one. The `.blend` files open there normally.
- **A graphics card.** Rendering is slower. A finished asset takes about three to five minutes to build and one to two for its review sheet.
- **Ubuntu's packaged Blender 4.0.2** is also on this machine. It bakes black textures without an error, so the factory refuses any version but the pinned one.
