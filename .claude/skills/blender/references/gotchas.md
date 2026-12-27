# Blender from Python: what goes wrong

Tested on Blender 5.3.1 as a Python module. The documents named are in `doc/python_api/rst/` of [blender/blender](https://github.com/blender/blender).

## Running

- Start every script with `bpy.ops.wm.read_factory_settings(use_empty=True)`, or the default cube comes along.
- `bpy` holds one scene for the whole process. Build separate assets in separate processes. (`info_advanced_blender_as_bpy.rst`)
- Never use threads that touch `bpy`. (`info_gotchas_threading.rst`)
- `scene.render.engine = "CYCLES"` always. Eevee and Workbench stop the whole process when there is no graphics card.
- After `bpy.ops` calls that add or remove data, fetch objects again by name. Old Python references can crash Blender. (`info_gotchas_crashes.rst`)
- Blender renames on a clash (`crate.001`). Remove the old datablock before reusing a name, and check names in the export.

## Materials

- `material.use_nodes = True` is no longer needed, and warns.
- Read shader inputs by name (`"Base Color"`, `"Roughness"`, `"Metallic"`), never by number.

## Geometry nodes in 5.3

- Object Info gives `Transform`, `Location`, `Rotation`, `Scale`, `Geometry`.
- Curve to Points gives `Points`, `Tangent`, `Normal`, `Rotation`. Feed that `Rotation` straight into Instance on Points.
- Random Value and Compare choose their type with `data_type`, and each type has its own sockets.
- Run the tree once and keep the result as plain mesh, so nothing in the export depends on a modifier.

## Texture layout and baking

- Every bevelled part needs a seam around its bevel. Without one, 45 degree bevels fold the layout over itself and parts bake black.
- Measure the layout: share of the square used, and share folded over itself. Refuse a bad one.
- Work out how far the bake must look from the real gap between the two versions. Too short leaves holes, too long hits the wrong part.
- A baked bump can point **into** the surface where a ray hit the wrong thing. It lights up black in a game. Replace any whose blue is near or below half with a flat one.
- Bake colour, roughness and metal at twice the size and average down, or printed edges come out as staircases. Average colour as light, not as stored numbers.
- Shade (ambient occlusion) needs only the shape: swap in a plain material and it bakes ten times faster.

## Exporting

- Export tangents (`export_tangents=True`). They are silently left out if any face has more than four corners, so split faces into triangles first.
- Metal must be exactly 0 or 1.
- Set baked images to `Non-Color` during the export to avoid embedding a colour profile, and check that the pixels did not change.
- Run the official glTF validator on the result.
- Saving a float picture as `.hdr` with Blender bends its light to suit a screen. Write the file yourself, or read it back and compare.

## In a game

- Sheets that touch in life must be set apart in the game versions, more for the far ones: 4, 8 and 20 mm worked.
- In Babylon.js, set `scene.useRightHandedSystem = true` before loading, or models come in mirrored.
- Babylon's character controller settles up to 15 cm in the air unless `keepContactTolerance` is lowered.
- A sky box with six huge faces can jump in front of the ground. Use a divided dome that does not write depth.
