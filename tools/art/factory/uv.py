"""Texture layout: unwrapping, real-size tiling, and measuring how good a layout is."""
import math

import bpy  # first: the other Blender modules only exist once this has loaded
import bmesh
import numpy as np


FINE = "fine"                                                 # how much texture a face gets, against 1 for everything else
LONG = 0.4                                                    # the longest a thin strip may be, as a share of the texture's side, before it is cut
HOLD = "hold"                                                 # corners that unfold with their neighbours like a paper box, instead of being cut


def fine(o, amount, where=None):
    """Give faces more texture (a dial at 3) or less (the hidden side of a wheel at 0.4). `where(centre, normal)` picks them; the default is all."""
    a = o.data.attributes.get(FINE) or o.data.attributes.new(FINE, "FLOAT", "FACE")
    for p in o.data.polygons:
        if where is None or where(p.center, p.normal):
            a.data[p.index].value = amount
    return o


def hold(o, where):
    """Keep a sharp corner joined in the layout. `where(edge, points)` picks edges. For small blocks: one unfolded box wastes far less of the square than five loose sides."""
    a = o.data.attributes.get(HOLD) or o.data.attributes.new(HOLD, "INT", "EDGE")
    for e in o.data.edges:
        if where(e, [o.data.vertices[i].co for i in e.vertices]):
            a.data[e.index].value = 1
    return o


def _weigh(o):
    """Scale each flattened piece by the share its faces asked for, then forget the asking."""
    if FINE not in o.data.attributes:
        return
    bm = bmesh.new()
    bm.from_mesh(o.data)
    want, uv = bm.faces.layers.float[FINE], bm.loops.layers.uv.active
    left = set(bm.faces)
    while left:
        piece, todo = [], [left.pop()]
        while todo:
            f = todo.pop()
            piece.append(f)
            for e in f.edges:
                for g in e.link_faces if not e.seam else ():
                    if g in left:
                        left.discard(g)
                        todo.append(g)
        by = piece[0][want] or 1.0
        if by != 1.0:
            for f in piece:
                for c in f.loops:
                    c[uv].uv *= by
    bm.faces.layers.float.remove(want)
    bm.to_mesh(o.data)
    bm.free()


def _pieces(o):
    """The separate pieces of a layout, as lists of face numbers."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    left, out = set(bm.faces), []
    while left:
        piece, todo = [], [left.pop()]
        while todo:
            f = todo.pop()
            piece.append(f.index)
            for e in f.edges:
                for g in e.link_faces if not e.seam else ():
                    if g in left:
                        left.discard(g)
                        todo.append(g)
        out.append(piece)
    bm.free()
    return out


def _shorten(o):
    """Cut long thin strips across. One strip longer than the texture is wide sets the scale of everything else, and leaves half the square empty. True if any were cut."""
    uv, faces, part, strips = o.data.uv_layers.active.data, o.data.polygons, {}, []
    area = 0.0
    for piece in _pieces(o):
        mid = np.array([np.mean([uv[i].uv for i in faces[f].loop_indices], 0) for f in piece])
        q = np.array([uv[i].uv for f in piece for i in faces[f].loop_indices])
        _, _, way = np.linalg.svd(q - q.mean(0), full_matrices=False)
        flat = (q - q.mean(0)) @ way.T
        long, wide = np.ptp(flat, 0)
        for f in piece:
            c = np.array([uv[i].uv for i in faces[f].loop_indices])
            area += abs(np.dot(c[:, 0], np.roll(c[:, 1], 1)) - np.dot(c[:, 1], np.roll(c[:, 0], 1))) / 2
        strips.append((piece, long, wide, ((mid - q.mean(0)) @ way[0] - flat[:, 0].min()) / max(long, 1e-9)))
    side = math.sqrt(area / 0.6)                             # about how wide the full square is, at this scale
    for piece, long, wide, at in strips:
        if long > LONG * side and long > 4 * wide:
            n = math.ceil(long / (LONG * side))
            for f, x in zip(piece, at):
                part[f] = min(n - 1, int(x * n))
    if not part:
        return False
    by = {}
    for p in faces:
        for e in p.edge_keys:
            by.setdefault(e, []).append(p.index)
    for e in o.data.edges:
        two = by.get(tuple(sorted(e.vertices)), ())
        if len(two) == 2 and part.get(two[0], 0) != part.get(two[1], 0):
            e.use_seam = True
    return True


def unwrap(o, px, angle=50):
    """Cut texture seams at real corners, at marked rings and where one material meets another, flatten, and pack at one even scale, or as `fine` asked.

    Two colours of paint that meet on a panel lie apart in the layout, each with its own colour round it, so the line between them is as sharp as the shape and not a staircase of pixels.
    """
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bm = bmesh.new()
    bm.from_mesh(o.data)
    want, kept = bm.faces.layers.float.get(FINE), bm.edges.layers.int.get(HOLD)
    for e in bm.edges:
        if len(e.link_faces) != 2 or math.degrees(e.calc_face_angle(0)) > angle and not (kept and e[kept]) or want and abs((e.link_faces[0][want] or 1) - (e.link_faces[1][want] or 1)) > 1e-4 or e.link_faces[0].material_index != e.link_faces[1].material_index:
            e.seam = True
    if kept:
        bm.edges.layers.int.remove(kept)
    bm.to_mesh(o.data)
    bm.free()
    if not o.data.uv_layers:
        o.data.uv_layers.new(name="UVMap")
    for again in (True, False):
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.unwrap(method="ANGLE_BASED", margin=0)
        bpy.ops.uv.select_all(action="SELECT")
        bpy.ops.uv.average_islands_scale()
        bpy.ops.object.mode_set(mode="OBJECT")
        if not again or not _shorten(o):
            break
    _weigh(o)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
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
