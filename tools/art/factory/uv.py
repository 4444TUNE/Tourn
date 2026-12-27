"""Texture layout: unwrapping, real-size tiling, and measuring how good a layout is."""
import math

import bpy  # first: the other Blender modules only exist once this has loaded
import bmesh
import numpy as np


def unwrap(o, px, angle=50):
    """Cut texture seams at real corners and at marked rings, flatten, and pack at one even scale."""
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bm = bmesh.new()
    bm.from_mesh(o.data)
    for e in bm.edges:
        if len(e.link_faces) != 2 or math.degrees(e.calc_face_angle(0)) > angle:
            e.seam = True
    bm.to_mesh(o.data)
    bm.free()
    if not o.data.uv_layers:
        o.data.uv_layers.new(name="UVMap")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.unwrap(method="ANGLE_BASED", margin=0)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    for gap in (0, 3.3 / px):                                # the first pass fills the square, so the second one's gap is a true three pixels
        bpy.ops.uv.pack_islands(rotate=True, margin_method="ADD", margin=gap, shape_method="CONCAVE")
    bpy.ops.object.mode_set(mode="OBJECT")


def box_map(o, tile):
    """Lay a shared surface over an object at true size: `tile` is its repeat in metres. Each face uses the direction it looks along."""
    uv = (o.data.uv_layers.active or o.data.uv_layers.new(name="UVMap")).data
    for p in o.data.polygons:
        k = max(range(3), key=lambda i: abs(p.normal[i]))
        a, b = {0: (1, 2), 1: (0, 2), 2: (0, 1)}[k]
        flip = -1 if (p.normal[k] < 0) != (k == 1) else 1    # so lettering and brick bonds are never mirrored
        for i in p.loop_indices:
            c = o.data.vertices[o.data.loops[i].vertex_index].co
            uv[i].uv = (flip * c[a] / tile[0], c[b] / tile[1])
    return o


def layout(o, px):
    """How good a layout is: the share of the square it uses, the share that lies on top of itself, and the pixels per metre of its least and most detailed tenths."""
    o.data.calc_loop_triangles()
    uv, area, used, grid = o.data.uv_layers.active.data, [], [], np.zeros((512, 512), np.int32)
    for t in o.data.loop_triangles:
        a, b, c = (np.array(uv[i].uv) * 512 for i in t.loops)
        area.append(t.area)
        used.append(abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2 / 512 ** 2)
        lo, hi = np.maximum(np.floor(np.minimum(np.minimum(a, b), c)), 0).astype(int), np.minimum(np.ceil(np.maximum(np.maximum(a, b), c)), 512).astype(int)
        x, y = np.meshgrid(np.arange(lo[0], hi[0]) + 0.5, np.arange(lo[1], hi[1]) + 0.5)
        turn = 1 if (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0 else -1
        side = lambda p, q: ((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])) * turn
        grid[lo[1]:hi[1], lo[0]:hi[0]] += (side(a, b) > 0) & (side(b, c) > 0) & (side(c, a) > 0)
    area, used = np.array(area), np.array(used)
    ok = area > 1e-10
    d = np.sqrt(used[ok] / area[ok]) * px
    order = np.argsort(d)
    share = np.cumsum(area[ok][order]) / area[ok].sum()
    return {"used": float(used.sum()), "folded": float((grid > 1).sum() / max(1, (grid > 0).sum())), "low": float(d[order][np.searchsorted(share, 0.1)]),
            "high": float(d[order][min(len(d) - 1, np.searchsorted(share, 0.9))])}
