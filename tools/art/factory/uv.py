"""Texture layout: unwrapping, real-size tiling, and measuring how good a layout is."""
import math

import bpy  # first: the other Blender modules only exist once this has loaded
import bmesh
import numpy as np
from mathutils.kdtree import KDTree


FINE = "fine"                                                 # how much texture a face gets, against 1 for everything else
TWIN, HOME = "twin", "home"                                    # copies of a part that repeats, and where each of their corners is on the first one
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


def twins(o, home):
    """Let every repeat of a part share the first one's patch of the picture, so a tyre's tread gets the dots of one piece of it many times over.

    `home(centre, normal)` says which repeat a face belongs to, counted from 0, and the turn that carries it back onto the first; None for faces that do not repeat.
    The repeats must be cut into the same triangles. The record of the finished asset says "uv": "repeats".
    """
    which = o.data.attributes.new(TWIN, "INT", "FACE")
    back = o.data.attributes.new(HOME, "FLOAT_VECTOR", "CORNER")
    for p in o.data.polygons:
        found = home(p.center, p.normal)
        if found:
            which.data[p.index].value = found[0] + 1
            for i in p.loop_indices:
                back.data[i].vector = found[1] @ o.data.vertices[o.data.loops[i].vertex_index].co
    return o


def share(o):
    """Give the repeats marked by `twins` the first one's place in the finished layout."""
    me = o.data
    if TWIN not in me.attributes:
        return
    which, back, uv = me.attributes[TWIN].data, me.attributes[HOME].data, me.uv_layers.active.data
    corners = lambda p: [(tuple(back[i].vector), i) for i in p.loop_indices]
    middle = lambda q: tuple(sum(c[0][j] for c in q) / len(q) for j in range(3))
    first = [corners(p) for p in me.polygons if which[p.index].value == 1]
    tree = KDTree(len(first))
    for n, q in enumerate(first):
        tree.insert(middle(q), n)
    tree.balance()
    for p in me.polygons:
        if which[p.index].value < 2:
            continue
        mine = corners(p)
        _, n, off = tree.find(middle(mine))
        pairs = [(i, *min((math.dist(at, a), j) for a, j in first[n])) for at, i in mine]
        if off > 1e-4 or max(d for _, d, _ in pairs) > 1e-4 or len({j for _, _, j in pairs}) != len(mine):
            raise RuntimeError("%s: a repeat has a face at %s that the first one does not" % (o.name, [round(x, 3) for x in p.center]))
        for i, _, j in pairs:
            uv[i].uv = uv[j].uv
    me.polygons.foreach_set("hide", [False] * len(me.polygons))
    for name in (TWIN, HOME):
        me.attributes.remove(me.attributes[name])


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


def _tangled(o, most=0.004):
    """The pieces that lie partly on top of themselves, so two places on the car would share one patch of texture: lists of face numbers.

    A crumpled piece bakes into black shards: the shade of whichever face was drawn last lands on all of them.
    """
    o.data.calc_loop_triangles()
    uv, tris = np.empty(len(o.data.loops) * 2, np.float32), o.data.loop_triangles
    o.data.uv_layers.active.data.foreach_get("uv", uv)
    corner, face = np.empty(len(tris) * 3, np.int32), np.empty(len(tris), np.int32)
    tris.foreach_get("loops", corner)
    tris.foreach_get("polygon_index", face)
    q = uv.reshape(-1, 2)[corner.reshape(-1, 3)].astype(np.float64)
    own, out = np.empty(len(o.data.polygons), np.int32), []
    pieces = _pieces(o)
    for k, piece in enumerate(pieces):
        own[piece] = k
    order = np.argsort(own[face], kind="stable")
    for piece, mine in zip(pieces, np.split(order, np.cumsum(np.bincount(own[face], minlength=len(pieces)))[:-1])):
        if o.data.polygons[piece[0]].hide or not len(mine):  # a hidden piece is a repeat, which `share` lays on the first one later
            continue
        t = q[mine]
        size = np.ptp(t.reshape(-1, 2), 0)
        if size.max() < 1e-7:                                # Blender gives up on a piece without an error, and leaves all of it on one point
            if sum(o.data.polygons[f].area for f in piece) > 1e-7:
                out.append(piece)
            continue
        if len(mine) < 3:
            continue
        cell = max(size.max() / 700, min(size.min() / 40, size.max() / 90), 1e-12)
        t = (t - t.reshape(-1, 2).min(0)) / cell
        grid = np.zeros(np.ceil(size / cell).astype(int)[::-1] + 1, np.int32)
        for a, b, c in t:
            turn = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            if abs(turn) < 1e-9:
                continue
            lo, hi = np.floor(np.minimum(np.minimum(a, b), c)).astype(int), np.ceil(np.maximum(np.maximum(a, b), c)).astype(int)
            x, y = np.arange(lo[0], hi[0]) + 0.5, (np.arange(lo[1], hi[1]) + 0.5)[:, None]
            inside = np.ones((len(y), len(x)), bool)
            for p, r in ((a, b), (b, c), (c, a)):
                inside &= ((r[0] - p[0]) * (y - p[1]) - (r[1] - p[1]) * (x - p[0])) * turn > 0
            grid[lo[1]:hi[1], lo[0]:hi[0]] += inside
        if (grid > 1).sum() > most * max(1, (grid > 0).sum()):
            out.append(piece)
    return out


def _part(o, piece, facing):
    """Cut a piece up: by which of six ways its faces look, or, when they all look one way or that is not wanted, in half across its length."""
    faces, half = o.data.polygons, {}
    if facing:
        for f in piece:
            n = faces[f].normal
            k = max(range(3), key=lambda i: abs(n[i]))
            half[f] = (k, n[k] > 0)
    if len(set(half.values())) < 2:
        mid = np.array([faces[f].center for f in piece])
        along = (mid - mid.mean(0)) @ np.linalg.svd(mid - mid.mean(0), full_matrices=False)[2][0]
        half = dict(zip(piece, along > np.median(along)))
    by = {}
    for f in piece:
        for e in faces[f].edge_keys:
            by.setdefault(e, []).append(f)
    for e in o.data.edges:
        two = by.get(tuple(sorted(e.vertices)), ())
        if len(two) == 2 and half[two[0]] != half[two[1]]:
            e.use_seam = True


def _untangle(o):
    """Lay every piece that landed on itself again: first with the slower method that never turns a face over, then in smaller and smaller parts."""
    for go in range(7):
        bad = _tangled(o)
        if not bad:
            return
        for piece in bad if go else ():
            _part(o, piece, go == 1)
        want = {f for piece in bad for f in piece}
        bpy.context.scene.tool_settings.mesh_select_mode = (False, False, True)      # by faces, or the points still selected pull every face back in
        o.data.polygons.foreach_set("select", [i in want for i in range(len(o.data.polygons))])
        bpy.ops.object.mode_set(mode="EDIT")                 # and no uv.select_all here: it selects the whole part again
        bpy.ops.uv.unwrap(method="MINIMUM_STRETCH", margin=0)
        bpy.ops.object.mode_set(mode="OBJECT")
    _stop_if(o, _tangled(o))


def _stop_if(o, bad):
    worst = max(bad, key=len, default=None)
    if worst:
        raise RuntimeError("%s: a part of %d faces at %s cannot be laid flat without folding over itself; it needs seams" % (o.name, len(worst), [round(x, 2) for x in np.mean([o.data.polygons[f].center for f in worst], 0)]))


def unwrap(o, px, angle=50):
    """Cut texture seams at real corners, at marked rings and where one material meets another, flatten, and pack at one even scale, or as `fine` asked.

    Two colours of paint that meet on a panel lie apart in the layout, each with its own colour round it, so the line between them is as sharp as the shape and not a staircase of pixels.
    """
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bm = bmesh.new()
    bm.from_mesh(o.data)
    want, kept, twin = bm.faces.layers.float.get(FINE), bm.edges.layers.int.get(HOLD), bm.faces.layers.int.get(TWIN)
    for e in bm.edges:
        if len(e.link_faces) != 2 or math.degrees(e.calc_face_angle(0)) > angle and not (kept and e[kept]) or want and abs((e.link_faces[0][want] or 1) - (e.link_faces[1][want] or 1)) > 1e-4 or twin and e.link_faces[0][twin] != e.link_faces[1][twin] or e.link_faces[0].material_index != e.link_faces[1].material_index:
            e.seam = True
    if kept:
        bm.edges.layers.int.remove(kept)
    for q in bm.faces if twin else ():                       # only the first of a part's repeats is laid out; `share` puts the others on it
        q.hide = q[twin] > 1
    bm.to_mesh(o.data)
    bm.free()
    if not o.data.uv_layers:
        o.data.uv_layers.new(name="UVMap")
    for again in (True, False):
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.unwrap(method="ANGLE_BASED", margin=0)
        bpy.ops.object.mode_set(mode="OBJECT")
        _untangle(o)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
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
    _stop_if(o, _tangled(o))                                 # looked at again as it will be baked: anything after the last look could have spoiled it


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
        if o.data.polygons[t.polygon_index].hide:            # a repeat, which will share the first one's place
            continue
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
