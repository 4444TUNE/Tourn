"""Pressed sheet: car bodies, bonnets, doors, wheel discs, canopies, caravans, hulls.

A body is one smooth skin, a function that gives a point for any (u, v). Panels are shapes cut out of that skin, so neighbours line up exactly, the gap between
them is whatever is left between their outlines, and every edge is rolled over and turned in like a real pressing. Shading comes from the skin itself, not from
the triangles, so a big flat door reflects cleanly however it was cut up.
"""
import bisect
import math

import bpy  # first: the other Blender modules only exist once this has loaded
import bmesh
from mathutils import Matrix, Vector
from mathutils.geometry import delaunay_2d_cdt

from . import uv

FACING = "facing"                                             # the shading direction each face corner asked for


def through(points):
    """A smooth line through (x, y) points that never overshoots them: a section, a waistline, a taper. Flat past both ends."""
    x, y = [p[0] for p in points], [p[1] for p in points]
    n = len(x)
    h = [x[i + 1] - x[i] for i in range(n - 1)]
    d = [(y[i + 1] - y[i]) / h[i] for i in range(n - 1)]
    m = [d[0]] + [0 if d[i - 1] * d[i] <= 0 else 3 * (h[i - 1] + h[i]) / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i]) for i in range(1, n - 1)] + [d[-1]]

    def f(at):
        if at <= x[0]:
            return y[0]
        if at >= x[-1]:
            return y[-1]
        i = bisect.bisect_right(x, at) - 1
        t = (at - x[i]) / h[i]
        return (2 * t**3 - 3 * t**2 + 1) * y[i] + (t**3 - 2 * t**2 + t) * h[i] * m[i] + (-2 * t**3 + 3 * t**2) * y[i + 1] + (t**3 - t**2) * h[i] * m[i + 1]
    return f


def ease(lo, hi, x):
    """0 below lo, 1 above hi, smooth between."""
    t = max(0.0, min(1.0, (x - lo) / (hi - lo)))
    return t * t * (3 - 2 * t)


def shape(points, steps=4):
    """An outline from corners (u, v) or (u, v, radius). Rounded corners get `steps` facets; a radius of 0, or no radius, stays a corner."""
    out, n = [], len(points)
    for i, p in enumerate(points):
        r = p[2] if len(p) > 2 else 0
        c, a, b = Vector(p[:2]), Vector(points[i - 1][:2]), Vector(points[(i + 1) % n][:2])
        if r <= 0 or steps < 1:
            out.append(c)
            continue
        u, v = (a - c).normalized(), (b - c).normalized()
        half = math.acos(max(-1, min(1, u.dot(v)))) / 2
        if half > math.pi / 2 - 0.01:
            out.append(c)
            continue
        reach = min(r / math.tan(half), 0.49 * (a - c).length, 0.49 * (b - c).length)
        r = reach * math.tan(half)
        mid = c + (u + v).normalized() * (r / math.sin(half))
        s, e = c + u * reach - mid, c + v * reach - mid
        a0, sweep = math.atan2(s.y, s.x), s.angle_signed(e)
        out += [mid + Vector((math.cos(a0 - sweep * k / steps), math.sin(a0 - sweep * k / steps))) * r for k in range(steps + 1)]
    return out


def arc(centre, radius, start, end, steps):
    """Points round part of a circle, angles in degrees from +u towards +v: a wheel arch, a lamp hole."""
    return [Vector((centre[0] + radius * math.cos(a), centre[1] + radius * math.sin(a))) for a in (math.radians(start + (end - start) * i / steps) for i in range(steps + 1))]


def _area(p):
    return sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(len(p))) / 2


def _tidy(poly, step, ccw, us=(), vs=()):
    """No doubled points, the right way round, and no run longer than `step`. Straight edges are cut at the panel's own lines of points, so edge and middle agree."""
    p = [Vector(q[:2]) for q in poly]
    p = [q for i, q in enumerate(p) if (q - p[i - 1]).length > 1e-5]
    if (_area(p) > 0) != ccw:
        p.reverse()
    out = []
    for i, a in enumerate(p):
        b = p[(i + 1) % len(p)]
        for along, marks in ((0, us), (1, vs)):
            if marks and abs(a[1 - along] - b[1 - along]) < 1e-6:
                lo, hi = sorted((a[along], b[along]))
                room = 0.2 * step
                stops = sorted((m for m in marks if lo + min(room, 0.004) < m < hi - min(room, 0.004)), reverse=a[along] > b[along])
                out += [a] + [a.lerp(b, (m - a[along]) / (b[along] - a[along])) for m in stops]
                break
        else:
            along = None
        if along is not None:
            continue
        k = max(1, math.ceil((b - a).length / step - 1e-6))
        out += [a.lerp(b, j / k) for j in range(k)]
    return out


def _outward(ring):
    """At each point of a ring, the way out of the sheet, and how far a corner must move to shift both its sides by one."""
    out = []
    for i, p in enumerate(ring):
        a, b = (p - ring[i - 1]).normalized(), (ring[(i + 1) % len(ring)] - p).normalized()
        t = a + b
        t = t.normalized() if t.length > 1e-6 else b
        out.append((Vector((t.y, -t.x)), 1 / max(0.35, t.dot(b))))
    return out


def _inside(p, ring):
    odd = False
    for i in range(len(ring)):
        a, b = ring[i - 1], ring[i]
        if (a.y > p.y) != (b.y > p.y) and p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x:
            odd = not odd
    return odd


def _clear(p, ring, gap, closed=True):
    """Whether a point keeps `gap` away from every side of a ring, or of an open run."""
    for i in range(0 if closed else 1, len(ring)):
        a, b = ring[i - 1], ring[i]
        d = b - a
        t = max(0, min(1, (p - a).dot(d) / max(d.length_squared, 1e-12)))
        if (a + d * t - p).length_squared < gap * gap:
            return False
    return True


def _meet(poly, lines):
    """The outline with a point added wherever a crease line runs off the panel, and those points."""
    p, out, hits = [Vector(q[:2]) for q in poly], [], []
    for i, a in enumerate(p):
        b, on = p[(i + 1) % len(p)], []
        for run in lines:
            for c, d in zip(run, run[1:]):
                c, d = Vector(c), Vector(d)
                e, f, w = b - a, d - c, c - a
                den = e.x * f.y - e.y * f.x
                if abs(den) < 1e-12:
                    continue
                t, u = (w.x * f.y - w.y * f.x) / den, (w.x * e.y - w.y * e.x) / den
                if -1e-9 <= t <= 1 + 1e-9 and -1e-9 <= u <= 1 + 1e-9:
                    on.append(min(1.0, max(0.0, t)))
        out.append(a)
        for t in sorted(on):
            q = a.lerp(b, t)
            hits.append(q)
            if (q - out[-1]).length > 0.004 and (q - b).length > 0.004:
                out.append(q)
    return out, hits


def _runs(lines, rings, step, room):
    """Crease lines as short pieces of points that lie on the panel, `room` clear of its edges."""
    out = []
    lies = lambda q: _inside(q, rings[0]) and not any(_inside(q, h) for h in rings[1:]) and all(_clear(q, r, room) for r in rings)

    def last(q, off):
        """The furthest point from q towards `off` that still lies on the panel, so a crease runs right up to the edge it meets and does not stop a whole step short."""
        for _ in range(8):
            mid = q.lerp(off, .5)
            q, off = (mid, off) if lies(mid) else (q, mid)
        return q
    for run in lines:
        run, piece, was = [Vector(q) for q in run], [], None
        for a, b in zip(run, run[1:]):
            k = max(1, math.ceil((b - a).length / step))
            for j in range(k + (b is run[-1])):
                q = a.lerp(b, j / k)
                if lies(q):
                    if was is not None and not piece and (tip := last(q, was) - q).length > .3 * step:
                        piece.append(q + tip)
                    piece.append(q)
                elif piece:
                    if (tip := last(piece[-1], q) - piece[-1]).length > .3 * step:
                        piece.append(piece[-1] + tip)
                    out.append(piece)
                    piece = []
                was = q
        if piece:
            out.append(piece)
    return out


def panel(name, skin, outline, mat, holes=(), step=0.10, rows=(), cols=(), roll=0.003, turn=0.012, steps=2, lift=0.0, back=0.0, lines=(), tint=None, hard=(), hard_cols=(), room=0.006, open_=()):
    """One pressing: the part of `skin` inside `outline` and outside every hole.

    skin(u, v)  a point in space. Looking at the outside, u runs left to right and v runs up, or the panel comes out facing in.
    rows, cols  extra lines of points at these v and u, where the skin has a crease. step is the spacing everywhere else.
    roll        radius of the rolled edge, `steps` facets round it; turn is how far the edge is folded back into the car.
    lift        moves the whole panel out from the skin; back above 0 closes the rear at that depth, for things seen from both sides.
    lines       creases that follow neither u nor v, as runs of (u, v) points: a wheel blister, a two-tone line. The panel is folded exactly along them.
    room        how near the panel's edges a line may run. Where it would run nearer it is left out, and with it the fold or the change of colour it draws.
    hard        the rows whose fold is a sharp one: each side keeps its own shading right up to it, as at the edge of a pressed swage. Put them in rows too.
    hard_cols   the same for folds that run up the panel, at these u. Draw each one as a line.
    open_       which holes (by number) another part carries straight on from, such as a dish: their edge is not rolled, only folded back out of sight. See carry_on.
    tint        (material, where(u, v)): a second colour on the part of the panel where where() is true. Give its edge as a row or a line, so the change is sharp.
    """
    lo, hi = [min(p[i] for p in outline) for i in (0, 1)], [max(p[i] for p in outline) for i in (0, 1)]

    def spread(a, b, fixed):
        marks = sorted({a, b, *(f for f in fixed if a < f < b)})
        out = []
        for p, q in zip(marks, marks[1:]):
            k = max(1, round((q - p) / step))
            out += [p + (q - p) * j / k for j in range(k)]
        return out[1:]
    us, vs = spread(lo[0], hi[0], cols), spread(lo[1], hi[1], rows)
    lines = [[tuple(q[:2]) for q in run] for run in lines]
    ends = []
    if lines:
        outline, ends = _meet(outline, lines)
        met = [_meet(h, lines) for h in holes]
        holes, ends = [h for h, _ in met], ends + [q for _, e in met for q in e]
    rings = [_tidy(outline, step, True, us, vs)] + [_tidy(h, step, False, us, vs) for h in holes]
    ways = [_outward(r) for r in rings]
    if not steps:
        roll = 0.0

    def at(p, deep=0.0, like=None):
        e, f = (1e-4 if p[i] < (lo[i] + hi[i]) / 2 else -1e-4 for i in (0, 1))      # feel for the slope towards the middle: past its own edge a skin may fold back on itself
        c, a, b = Vector(skin(p.x, p.y)), Vector(skin(p.x + e, p.y)), Vector(skin(p.x, p.y + f))
        du, dv = (a - c) / e, (b - c) / f
        n = du.cross(dv).normalized()
        if like and n.dot(like) < 0:                         # the skin doubles back: carry on facing the way the panel does, or its edge is folded outwards and stands up as a spike
            n = -n
        return c + n * (lift - deep), n, du, dv

    inner = [[p - w * ((0 if r - 1 in open_ else roll) * m) for p, (w, m) in zip(ring, way)] for r, (ring, way) in enumerate(zip(rings, ways))]
    flat, edges = [], []
    for r in inner:
        k = len(flat)
        flat += r
        edges += [(k + i, k + (i + 1) % len(r)) for i in range(len(r))]
    first = [sum(len(r) for r in inner[:i]) for i in range(len(inner))]
    rim_points = len(flat)
    creases = _runs(lines, inner, step, room) if lines else []
    for run in creases:
        k = len(flat)
        flat += run
        edges += [(k + i, k + i + 1) for i in range(len(run) - 1)]
        for tip, i in ((run[0], k), (run[-1], k + len(run) - 1)):  # tie the crease to the edge point where it leaves the panel
            j = min(range(rim_points), key=lambda j: (flat[j] - tip).length_squared)
            if ends and (flat[j] - tip).length < max(0.03, 0.6 * step) and min((flat[j] - e).length for e in ends) < 0.012 + 2 * roll:
                edges.append((i, j))
    near = lambda x, all_: min([abs(x - y) for y in all_ if y != x] or [step])
    for v in vs:
        for u in us:
            p = Vector((u, v))
            if _inside(p, inner[0]) and not any(_inside(p, h) for h in inner[1:]) and all(_clear(p, r, min(0.3 * step, 0.45 * near(v, vs), 0.45 * near(u, us))) for r in inner) and all(_clear(p, r, 0.22 * step, False) for r in creases):
                flat.append(p)
    got, _, tris, was, _, _ = delaunay_2d_cdt(flat, edges, [], 1, 1e-7)
    where = {o: i for i, old in enumerate(was) for o in old}
    tris = [t for t in tris if not any(_inside((got[t[0]] + got[t[1]] + got[t[2]]) / 3, h) for h in inner[1:])]
    verts, faces, facing, seams, thin, second = [], [], [], set(), [], []
    front = [at(p) for p in got]
    lies = [Vector() for _ in got]                           # which way the faces round each point really look
    for t in tris:
        t = t if _area([got[i] for i in t]) > 0 else t[::-1]
        way = (front[t[1]][0] - front[t[0]][0]).cross(front[t[2]][0] - front[t[0]][0])
        for i in t:
            lies[i] += way
    front = [(c, -n if n.dot(w) < 0 else n, du, dv) for (c, n, du, dv), w in zip(front, lies)]      # a skin can double back on itself by a hair: there its slope says inside out, and the shade and the fold with it
    verts += [q[0] for q in front]
    sided = {}

    def lean(i, middle):
        """The way the skin faces at a point, on the side of a hard fold that `middle` is on."""
        p, on = got[i], (any(abs(got[i].x - r) < 1e-4 for r in hard_cols), any(abs(got[i].y - r) < 1e-4 for r in hard))
        if not any(on):
            return front[i][1]
        over = tuple((1 if middle[j] > p[j] else -1) if on[j] else 0 for j in (0, 1))
        if (i, over) not in sided:
            sided[i, over] = at(Vector((p.x + 4e-4 * over[0], p.y + 4e-4 * over[1])))[1]
        return sided[i, over]
    for t in tris:
        t = t if _area([got[i] for i in t]) > 0 else t[::-1]
        faces.append(tuple(t))
        facing.append([lean(i, (got[t[0]] + got[t[1]] + got[t[2]]) / 3) for i in t] if hard or hard_cols else [front[i][1] for i in t])
        if tint and tint[1](*((got[t[0]] + got[t[1]] + got[t[2]]) / 3)):
            second.append(len(faces) - 1)
    for r, (ring, way, start) in enumerate(zip(rings, ways, first)):
        n, last = len(ring), [(where[start + i], front[where[start + i]][1]) for i in range(len(ring))]
        loops = [(roll * (1 - math.sin(a)), roll * (1 - math.cos(a)), a) for a in (math.pi / 2 * j / steps for j in range(1, steps + 1))] if steps and r - 1 not in open_ else []
        knife = not loops
        fold_back = turn > roll and not (back and turn > back - 1e-5)      # a closed rear is as deep as the edge goes
        if fold_back:
            loops.append((0.0, turn, math.pi / 2))
        if back:
            loops.append((0.0, back, math.pi / 2))
        for j, (off, deep, a) in enumerate(loops):
            new = []
            for i, (p, (w, m)) in enumerate(zip(ring, way)):
                c, nrm, du, dv = at(p - w * (off * m), deep, front[where[start + i]][1])
                out = du * w.x + dv * w.y
                out = (out - nrm * out.dot(nrm)).normalized()
                verts.append(c)
                new.append((len(verts) - 1, nrm * math.cos(a) + out * math.sin(a)))
            if knife and j == 0:                             # a knife edge: the fold does not share its shading with the face
                last = [(i, new[q][1]) for q, (i, _) in enumerate(last)]
            fold = j >= len(loops) - fold_back - bool(back)  # the fold is laid out by itself, in short lengths
            run = 0.0
            for i in range(n):
                q = (i + 1) % n
                faces.append((last[i][0], new[i][0], new[q][0], last[q][0]))
                facing.append([last[i][1], new[i][1], new[q][1], last[q][1]])
                if tint and tint[1](*((ring[i] + ring[q]) / 2)):
                    second.append(len(faces) - 1)
                if fold:
                    thin.append(len(faces) - 1)
                    seams.add((last[i][0], last[q][0]))
                    if i == 0 or run > 0.35:
                        seams.add((last[i][0], new[i][0]))
                        run = 0.0
                    run += (ring[q] - ring[i]).length
            last = new
        rings[r] = [i for i, _ in last]
    if back:                                                  # the rear is the front again, `back` deep
        k = len(verts)
        rim = {where[start + i]: rings[r][i] for r, start in enumerate(first) for i in range(len(rings[r]))}
        behind = {}
        for i in range(len(got)):
            if i in rim:
                behind[i] = rim[i]
            else:
                behind[i] = k
                verts.append(front[i][0] - front[i][1] * back)
                k += 1
        for t in [f for f in faces[:len(tris)]]:
            faces.append(tuple(behind[i] for i in t[::-1]))
            facing.append([-front[i][1] for i in t[::-1]])
    used = {j: i for i, j in enumerate(sorted({i for f in faces for i in f}))}      # points in a hole's way that no face took up
    if len(used) < len(verts):
        verts, faces, seams = [verts[i] for i in used], [tuple(used[i] for i in f) for f in faces], {(used[a], used[c]) for a, c in seams if a in used and c in used}
    o = sheet_mesh(name, verts, faces, facing, mat, seams, thin)
    if tint and second:
        o.data.materials.append(tint[0])
        for i in second:
            o.data.polygons[i].material_index = 1
        if len(second) == len(faces):                         # all one colour after all
            o.data.materials.pop(index=0)
    return o


def grow(line, by):
    """An outline moved outwards by `by`, or inwards when it is negative."""
    ring = _tidy(line, 1e9, True)
    return [p + w * (by * m) for p, (w, m) in zip(ring, _outward(ring))]


def frame(name, skin, line, out, inn, mat, **more):
    """A strip following an outline, from `out` outside it to `inn` inside: window rubbers, bezels, trims."""
    return panel(name, skin, grow(line, out), mat, (grow(line, -inn),), **more)


def grid(name, rows, mat, around=False, along=False, caps=False, smooth=40, flip=False):
    """Skin a grid of points, row by row. around joins each row's end to its start; along joins the last row to the first; caps closes the two end rows, or (first, last) says which: a bowl keeps its mouth open.

    With rows running away from you and points left to right, the outside is on top; flip turns it over.
    """
    bm, n = bmesh.new(), len(rows[0])
    v = [[bm.verts.new(p) for p in r] for r in rows]
    for a, b in zip(v, v[1:] + (v[:1] if along else [])):
        for i in range(n if around else n - 1):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    for r, turn, close in zip((v[0], v[-1]), (True, False), caps if isinstance(caps, tuple) else (caps, caps)):
        if close:
            bm.faces.new(r[::-1] if turn else r)
    if around:
        for a, b in zip(v, v[1:] + (v[:1] if along else [])):
            bm.edges.get((a[0], b[0])).seam = True
    for i in range(0, len(v), 8) if len(v) > 9 else ():
        for j in range(n if around else n - 1):
            bm.edges.get((v[i][j], v[i][(j + 1) % n])).seam = True
    if flip:
        for f in bm.faces:
            f.normal_flip()
    me = bpy.data.meshes.new(name)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(smooth))
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def band(name, plan, us, section, mat, caps=(True, True), smooth=40):
    """A rail that follows the car's outline: bumpers, gutters, rubbing strips.

    plan(u) gives (x, y, nx, ny): a point on the outline and the way out from it. section is a closed list of (out, z) points, clockwise seen with outwards to the right.
    """
    rows = []
    for u in us:
        x, y, nx, ny = plan(u)[:4]
        rows.append([(x + nx * out, y + ny * out, z) for out, z in section])
    o = grid(name, rows, mat, around=True, smooth=smooth)
    middles = [sum((Vector(p) for p in r), Vector()) / len(r) for r in rows]
    middle = lambda at: min(middles, key=lambda c: (c - at).length)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    if sum(f.normal.dot(f.calc_center_median() - middle(f.calc_center_median())) * f.calc_area() for f in bm.faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    for want, r, c, away in zip(caps, (rows[0], rows[-1]), (middles[0], middles[-1]), (middles[0] - middles[1], middles[-1] - middles[-2])):
        if want:
            near = {v for v in bm.verts if any((v.co - Vector(p)).length < 1e-5 for p in r)}
            for f in bmesh.ops.contextual_create(bm, geom=[e for e in bm.edges if e.is_boundary and set(e.verts) <= near])["faces"]:
                f.normal_update()
                if f.normal.dot(away) < 0:
                    f.normal_flip()
    bm.to_mesh(o.data)
    bm.free()
    o.data.set_sharp_from_angle(angle=math.radians(smooth))
    return o


def flare(name, skin, line, section, mat, flip=False):
    """A wheel-arch flare: `section` is a list of (distance out from the opening's edge along the skin, height off the skin), pushed along the points of `line`."""
    rows = []
    for i, p in enumerate(line):
        p = Vector(p)
        a, c = Vector(line[max(0, i - 1)]), Vector(line[min(len(line) - 1, i + 1)])
        t = (c - a).normalized()
        w, e = Vector((-t.y, t.x)) * (-1 if flip else 1), 1e-4
        row = []
        for far, high in section:
            q = p + w * far
            o, du, dv = Vector(skin(q.x, q.y)), Vector(skin(q.x + e, q.y)), Vector(skin(q.x, q.y + e))
            row.append(o + (du - o).cross(dv - o).normalized() * high)
        rows.append(row)
    return grid(name, rows, mat, smooth=50, flip=flip)


def sheet_mesh(name, verts, faces, facing, mat, seams=(), thin=()):
    """An object from points, faces and the direction each face corner should be shaded. `thin` faces are edges hardly anyone sees, so they get less texture."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.attributes.new(FACING, "FLOAT_VECTOR", "CORNER").data.foreach_set("vector", [x for f in facing for n in f for x in n])
    me.shade_smooth()
    me.materials.append(mat)
    if seams:
        cut = {tuple(sorted(e)) for e in seams}
        for e in me.edges:
            if tuple(sorted(e.vertices)) in cut:
                e.use_seam = True
    if thin:
        a = me.attributes.new(uv.FINE, "FLOAT", "FACE").data
        for i in thin:
            a[i].value = 0.6
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def carry_on(o, skin, count):
    """Shade the first `count` points of a grid the way `skin(u, v)`'s own panel is shaded there, so the two read as one pressing. Each is (u, v) on the skin."""
    if not count:
        return o
    me, e = o.data, 1e-4
    want = me.attributes.new(FACING, "FLOAT_VECTOR", "CORNER").data
    way = []
    for u, v in count:
        c, a, b_ = (Vector(skin(*q)) for q in ((u, v), (u + e, v), (u, v + e)))
        way.append((c, (a - c).cross(b_ - c).normalized()))
    for loop in me.loops:
        p = me.vertices[loop.vertex_index].co
        c, n = min(way, key=lambda q: (q[0] - p).length_squared)
        if (c - p).length < 1e-5:
            want[loop.index].vector = n
    return o


def other_side(o, name=None):
    """A copy reflected across x = 0. The original stays. Parts tied to a bone ending in _l go to the one ending in _r."""
    me = o.data.copy()
    bm = bmesh.new()
    bm.from_mesh(me)
    for v in bm.verts:
        v.co.x = -v.co.x
    want = bm.loops.layers.float_vector.get(FACING)
    if want:
        for f in bm.faces:
            for c in f.loops:
                c[want].x = -c[want].x
    for f in bm.faces:
        f.normal_flip()
    bm.to_mesh(me)
    bm.free()
    new = bpy.data.objects.new(name or o.name, me)
    bpy.context.scene.collection.objects.link(new)
    for g in new.vertex_groups:                              # the copy brings its bones with it
        if g.name.endswith("_l"):
            g.name = g.name[:-2] + "_r"
    return new


def both(*parts):
    """Each part and its reflection, as one flat list."""
    return [q for p in parts for q in (p, other_side(p))]


def move(o, matrix):
    """Place a finished part. Its shading turns with it."""
    me, turn = o.data, matrix.to_3x3().inverted_safe().transposed()
    me.transform(matrix)
    if FACING in me.attributes:
        d = me.attributes[FACING].data
        for c in d:
            v = Vector(c.vector)
            c.vector = (turn @ v).normalized() if v.length_squared else v
    if matrix.determinant() < 0:
        me.flip_normals()
    return o


def bind(o, bone, share=None):
    """Tie a part to a bone. `share`, if given, says how much of each point follows it (0 to 1) for things that stretch, like springs and boots."""
    g = o.vertex_groups.get(bone) or o.vertex_groups.new(name=bone)
    if share is None:
        g.add(range(len(o.data.vertices)), 1.0, "REPLACE")
    else:
        for v in o.data.vertices:
            w = max(0.0, min(1.0, share(v.co)))
            if w > 0:
                g.add([v.index], w, "REPLACE")
    return o


def shade(o):
    """Settle the shading of a finished, triangulated mesh: big faces rule at rounded edges, and pressings keep the directions their skin gave them."""
    bpy.context.view_layer.objects.active = o
    m = o.modifiers.new("shade", "WEIGHTED_NORMAL")
    m.keep_sharp, m.weight = True, 100
    done = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    o.modifiers.remove(m)
    n = [Vector(c.vector) for c in done.corner_normals]
    bpy.data.meshes.remove(done)
    want = o.data.attributes.get(FACING)
    if want:
        for i, c in enumerate(want.data):
            v = Vector(c.vector)
            if v.length_squared > 0.25:
                n[i] = v.normalized()
        o.data.attributes.remove(o.data.attributes[FACING])
    o.data.normals_split_custom_set([tuple(v) for v in n])
    return o


def skeleton(name, bones):
    """Bones for the moving parts, {name: (place, parent or None)}. All stand straight up, so a turn in the game is a turn about the car's own axes."""
    arm = bpy.data.armatures.new(name)
    rig = bpy.data.objects.new(name, arm)
    bpy.context.scene.collection.objects.link(rig)
    bpy.ops.object.select_all(action="DESELECT")
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for n, (at, _) in bones.items():
        b = arm.edit_bones.new(n)
        b.head, b.tail = at, (at[0], at[1], at[2] + 0.1)
    for n, (_, parent) in bones.items():
        if parent:
            arm.edit_bones[n].parent = arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    return rig


def fit(o, rig, rest="body"):
    """Hang a mesh on a skeleton. Any point nobody claimed follows `rest`."""
    loose = [v.index for v in o.data.vertices if not v.groups]
    if loose:
        (o.vertex_groups.get(rest) or o.vertex_groups.new(name=rest)).add(loose, 1.0, "REPLACE")
    lost = [g.name for g in o.vertex_groups if g.name not in rig.data.bones]
    if lost:
        raise ValueError("no bones called " + ", ".join(lost))
    o.parent = rig
    o.modifiers.new("bones", "ARMATURE").object = rig
    return o


def stand(o, at=(0, 0, 0), turn=(0, 0, 0), size=1.0):
    """Turn (degrees about x, y, z) then place a part."""
    m = Matrix.Translation(at)
    for a, axis in zip(turn, "XYZ"):
        m = m @ Matrix.Rotation(math.radians(a), 4, axis)
    return move(o, m @ Matrix.Scale(size, 4))
