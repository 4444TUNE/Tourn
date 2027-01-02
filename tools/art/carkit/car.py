"""The parts every car has, cut from its hull or stood on it.

Places are written the way they are read off a photograph, and turned into the surface's own map here:
    S(y, z) from the side    F(x, z) from in front    B(x, z) from behind (x still to the car's left)    T(x, y) from above    E(x, y) from above, on a lid that carries on from the nose or the tail
A third number is the radius of that corner. Everything is made for the car's left; `both` adds the right.
"""
import math
from contextlib import contextmanager

import bmesh
import factory as k
from factory import bodywork as b
from factory import carparts as c
from factory import uv
from mathutils import Matrix, Vector

S, F, B, T, E = (lambda *p, t=t: (t, *p) for t in "sfbte")
GAP = .0021                                                   # half of a shut line


def arch(y, z, r, start=0.0, end=180.0, n=14, squash=1.0, low=None):
    """Side places round a wheel opening, from behind the wheel over the top to in front of it: angles from straight back, upwards. low carries both ends down to that height."""
    run = [S(y + r * math.cos(a), z + r * squash * math.sin(a)) for a in (math.radians(start + (end - start) * i / n) for i in range(n + 1))]
    return run if low is None else [S(run[0][1], low)] + run + [S(run[-1][1], low)]


def fair(points, n=4):
    """A smooth run through some places seen from one side, `n` steps between each pair."""
    t, p = points[0][0], [Vector(q[1:3]) for q in points]
    p = [p[0] * 2 - p[1]] + p + [p[-1] * 2 - p[-2]]
    out = []
    for a, q, r, d in zip(p, p[1:], p[2:], p[3:]):
        for i in range(n):
            s = i / n
            at = .5 * ((2 * q) + (r - a) * s + (2 * a - 5 * q + 4 * r - d) * s * s + (3 * q - a - 3 * r + d) * s ** 3)
            out.append((t, at.x, at.y))
    return out + [(t, *p[-2])]


class Car:
    def __init__(self, hull, m, detail):
        self.h, self.m, self.detail, self.parts = hull, m, detail, []
        self.near, self.far = detail == 0, detail == 2
        self.n = {0: 4, 1: 2, 2: 0}[detail]
        self.steps = 2                                       # how finely a pressing's edge rolls over, close to; 1 where a car has many panels
        self.bone = "body"                                   # what parts hang on unless they say otherwise

    # --- keeping parts --------------------------------------------------------------------------------------------------------------------------------------------
    def add(self, part, bone=None, both=False):
        """Keep a part, or a list of them. `both` adds their reflections, with left lamps turned into right ones, on the right-hand door if they hang on a left-hand one."""
        bone = bone or self.bone
        for p in part if isinstance(part, (list, tuple)) else [part]:
            if p is None:
                continue
            self.parts.append((bone, p))
            if both:
                self.parts.append((bone[:-2] + "_r" if bone.endswith("_l") else bone, mirror(p)))
        return part

    @contextmanager
    def riding(self, bone):
        """Everything added inside the `with` hangs on this bone: a door with all that is screwed to it."""
        was, self.bone = self.bone, bone
        try:
            yield self
        finally:
            self.bone = was

    # --- places ---------------------------------------------------------------------------------------------------------------------------------------------------
    def at(self, p):
        """Where a place is in space."""
        t, a, q = p[0], p[1], p[2]
        h = self.h
        return Vector({"s": lambda: h.side(a, q), "f": lambda: h.front(a, q), "b": lambda: h.back(-a, q), "t": lambda: h.top(a, q), "e": lambda: h.top(a, q)}[t]())

    def on(self, points, chart="wrap"):
        """Places as an outline on one of the hull's maps, corners and all."""
        out = []
        for p in self.fine(points):
            if not isinstance(p[0], str):                    # already on the map
                out.append(tuple(p))
                continue
            r = p[3] if len(p) > 3 else 0
            if chart == "wrap":
                h = self.h
                u, v = {"s": h.s, "f": h.f, "b": h.b, "t": h.t, "e": lambda x, y: h.t(x, y, True)}[p[0]](p[1], p[2])
            else:
                x, y, z = self.at(p)
                u, v = {"top": (x, y), "front": (x, z), "back": (-x, z), "side": (y, z)}[chart]
            out.append((u, v, r))
        return b.shape(out, self.n)

    def fine(self, points):
        """The same places with more between them. A line is straight where it was picked, and only points close together keep it so on every map that shares it."""
        long = {0: .07, 1: .20, 2: 9}[self.detail]
        out = []
        for p, q in zip(points, list(points[1:]) + [None]):
            out.append(p)
            if q is not None and isinstance(p[0], str) and p[0] == q[0]:
                n = math.ceil(math.hypot(q[1] - p[1], q[2] - p[2]) / long)
                out += [(p[0], p[1] + (q[1] - p[1]) * i / n, p[2] + (q[2] - p[2]) * i / n) for i in range(1, n)]
        return out

    def whole(self, half, end):
        """A full outline from its left half, as the wrap has it: `half` runs from the middle of the car to the middle again. end is "front" or "back"."""
        line = self.on(half)
        mid = self.h.u0 if end == "front" else self.h.u1
        return list(line) + [Vector((2 * mid - p[0], p[1])) for p in line[::-1]]

    def other(self, points, end):
        """An outline on the car's left, turned over to its right, for a hole in a panel that runs the full width."""
        mid = self.h.u0 if end == "front" else self.h.u1
        return [Vector((2 * mid - p[0], p[1])) for p in self.on(points)[::-1]]

    def across(self, half, chart="top"):
        """The same on a map seen square on."""
        line = self.on(half, chart)
        return list(line) + [Vector((-p[0], p[1])) for p in line[::-1]]

    def folds(self, shoulder=True):
        """Lines for a side panel to bend along, close to: round the wheel arches, along what is pressed into the side and, unless shoulder is False, where the side rolls over into the top."""
        if not self.near:
            return []
        h = self.h
        return [self.on([("s", *p) for p in run]) for run in h.pressed] + (h.shoulder(h.front_at, h.back_at) if shoulder else [])

    # --- sheet ----------------------------------------------------------------------------------------------------------------------------------------------------
    def sheet(self, name, points, mat="paint", holes=(), chart="wrap", gap=GAP, both=True, bone=None, keep=True, **kw):
        """One pressing. Outlines are nominal: each edge stands back by half a gap, so neighbours that share a line leave one between them."""
        skin = self.h.chart(chart)
        line, holes = self.on(points, chart), [self.on(q, chart) for q in holes]
        g = gap if self.near else gap * .8 if self.detail == 1 else 0
        if g:
            line, holes = b.grow(line, -g), [b.grow(q, g if gap > 0 else 0) for q in holes]
        style = {0: dict(step=.075, roll=.0030, turn=.013, steps=self.steps), 1: dict(step=.20, roll=0, turn=.010, steps=0), 2: dict(step=.55, roll=0, turn=0, steps=0)}[self.detail]
        if not self.near:
            kw = {a: q for a, q in kw.items() if a not in ("roll", "turn", "steps", "step")}
        o = b.panel(name, skin, line, self.m[mat], holes, **{**style, **kw})
        return self.add(o, bone, both) if keep else o

    def flat(self, name, points, mat, lift=0.0, holes=(), chart="wrap", both=True, grow=0.0, keep=True, step=None, **kw):
        """A skin with no edge to it: glass, print, what lies behind something."""
        line = self.on(points, chart)
        o = b.panel(name, self.h.chart(chart), b.grow(line, grow) if grow else line, self.m[mat], [self.on(q, chart) for q in holes], lift=lift, step=step or {0: .11, 1: .25, 2: .6}[self.detail], roll=0, turn=0, steps=0, **kw)
        return self.add(o, both=both) if keep else o

    def window(self, pane, rim=.016, chart="wrap", both=True, mat="gloss", deep=.0035, band=None, glass=True, under=.004):
        """Glass in its black border. rim is how wide the border is, over the glass's edge; under how far it runs on beneath the metal round it; band a separate outline for the border's outside."""
        if glass:
            self.flat("glass", pane, "gloss" if self.far else "glass", -deep - .001, chart=chart, both=both, grow=.004)
        if not self.far and (rim or band):
            line = self.on(pane, chart)
            outer = self.on(band, chart) if band else b.grow(line, .0005)
            for lift in (-deep, -deep - .0016):              # one skin to see from outside and one from the driver's seat
                o = b.panel("glass_border", self.h.chart(chart), b.grow(outer, under), self.m[mat], [b.grow(line, -rim) if rim else line], lift=lift, step=.12 if self.near else .3, roll=0, turn=0, steps=0)
                if lift < -deep:
                    turn_over(o)
                self.add(o, both=both)

    def ribbon(self, name, path, wide, mat, lift=.004, chart="wrap", both=True, roll=.002, turn=.008, keep=True, taper=None):
        """A moulding or strip `wide` across, along places on the car. taper gives its width at each place instead."""
        p = [Vector(q[:2]) for q in self.on(path, chart)]
        w = [x / 2 for x in (taper or [wide] * len(p))]
        up, low = [], []
        for i, q in enumerate(p):
            t = (p[min(i + 1, len(p) - 1)] - p[max(i - 1, 0)]).normalized()
            n = Vector((-t.y, t.x))
            up.append(q + n * w[i if taper else 0])
            low.append(q - n * w[i if taper else 0])
        o = b.panel(name, self.h.chart(chart), low + up[::-1], self.m[mat], lift=lift, step=.10 if self.near else .3, roll=roll if self.near else 0, turn=turn if not self.far else 0, steps=1 if self.near else 0)
        return self.add(o, both=both) if keep else o

    def seam(self, *paths, chart="wrap", wide=.030, both=True, deep=.0125):
        """The dark behind a shut line, so you never look through one: a strip laid along it in space, which no fold of a map can twist."""
        if self.far:
            return
        skin, e, long = self.h.chart(chart), 1e-3, .07 if self.near else .16
        for path in paths:
            p, run = [Vector(q[:2]) for q in self.on(path, chart)], []
            for q, r in zip(p, p[1:]):
                n = max(1, math.ceil((r - q).length / long))
                run += [q.lerp(r, i / n) for i in range(n)]
            at = []
            for q in run + [p[-1]]:
                c_ = Vector(skin(*q))
                if at and (c_ - at[-1][0]).length < .012:
                    continue
                n = (Vector(skin(q.x + e, q.y)) - c_).cross(Vector(skin(q.x, q.y + e)) - c_).normalized()
                at.append((c_, at[-1][1] if at and n.dot(at[-1][1]) < .6 else n))
            rows = []
            for i, (c_, n) in enumerate(at):
                way = at[min(i + 1, len(at) - 1)][0] - at[max(i - 1, 0)][0]
                out = way.cross(n).normalized() * wide / 2
                rows.append([c_ - n * deep - out, c_ - n * deep + out])
            if len(rows) > 1:
                o = b.grid("seam", rows, self.m["void"], smooth=180)
                self.add(facing(o, at[len(at) // 2][1]) if len(at) < 3 else along(o, [q[1] for q in at]), both=both)

    def well(self, points, deep, mat="void", way=(0, 1, 0), shrink=.94, chart="wrap", both=True, floor=None, lift=-.002, keep=True):
        """A hollow behind a hole: walls that run back `deep` metres along `way`, and a floor."""
        line = self.on(points, chart)
        skin = self.h.chart(chart)
        rim = [Vector(skin(p[0], p[1])) for p in line]
        mid, way = sum(rim, Vector()) / len(rim), Vector(way).normalized()
        flat = [mid + (p - mid) * shrink + way * deep for p in rim]
        rim = [p + way * -lift for p in rim]
        o = b.grid("well", [rim, flat], self.m[mat], around=True, smooth=30)
        if sum((mid + way * deep * .5 - f.center).dot(f.normal) * f.area for f in o.data.polygons) < 0:
            turn_over(o)
        e = b.grid("well_floor", [flat], self.m[floor or mat]) if False else cap("well_floor", flat, self.m[floor or mat], -way)
        return self.add([o, e], both=both) if keep else [o, e]

    # --- lamps ----------------------------------------------------------------------------------------------------------------------------------------------------
    def bulb(self, x, z, r, lamp, deep=.05, kind="reflector", both=True, front=True, back=0.0):
        """A round light inside a lamp, `deep` behind the surface: a projector's glass ball in its dark tube, a bright bowl, or a ring of light."""
        if self.far:
            return
        p = self.at(F(x, z) if front else B(x, z))
        way = -1 if front else 1
        at = (x, p.y - way * deep, z)
        n, m, out = c.seg(self.detail, 20, 10), self.m, []
        turn = (90, 0, 0) if front else (-90, 0, 0)
        face = lambda o, good=True: b.stand(upward(o), at, turn)
        if kind == "projector":
            out += [face(k.lathe("lamp_tube", [(r * 1.30, .012), (r * 1.24, .016), (r * 1.06, .006), (r * 1.0, -.014)], n, m["bowl"])), c.lit(face(k.lathe("lamp_ball", [(r * 1.0, -.012), (r * .92, .002), (r * .60, .014), (0, .019)], n, m["beam"])), lamp)]
        elif kind == "ring":
            out += [c.lit(face(k.lathe("lamp_ring", [(r, 0), (r * .97, .006), (r * .80, .006), (r * .76, 0)], n, m["led"])), lamp)]
        else:
            out += [c.lit(face(k.lathe("lamp_bowl", [(r, .012), (r * .90, -.010), (r * .62, -.032), (r * .22, -.046), (0, -.048)], n, m["bowl"])), lamp), c.lit(face(k.lathe("lamp_bulb", [(r * .17, -.046), (r * .17, -.016), (r * .10, -.008), (0, -.006)], c.seg(self.detail, 8, 5), m["led"])), lamp)]
        self.add(out, both=both)

    def lens(self, name, points, mat, lamp, lift=0.0, chart="wrap", both=True, gap=.0015, **kw):
        """A moulded lens, flush with the body, that one lamp lights."""
        if self.far:
            kw = {}
        o = self.sheet(name, points, mat, chart=chart, gap=gap, both=False, keep=False, lift=lift, **{"roll": .002, "turn": .008, **kw})
        self.add(c.lit(o, lamp), both=both)

    def head(self, line, bulbs=(), deep=.07, inner="void", floor="void", shrink=.90, cover=True, chart="wrap"):
        """A modern headlamp: a clear cover flush with the body over a dark box with its lights in it. bulbs are (x, z, r, lamp, kind, how deep)."""
        if self.far:
            o = self.flat("lamp_far", line, "beam", 0, chart=chart, keep=False, both=False)
            return self.add(c.lit(o, "headLeft"), both=True)
        self.well(line, deep, inner, (-.35, .94, 0), shrink, chart, floor=floor)
        if cover:
            o = self.sheet("lamp_cover", line, "glass", chart=chart, both=False, keep=False, gap=.0012, roll=.0025, turn=0, steps=1)
            self.add(o, both=True)
        for q in bulbs:
            self.bulb(*q[:4], deep=q[5] if len(q) > 5 else .035, kind=q[4] if len(q) > 4 else "reflector")


def turn_over(o):
    """Face a part the other way, and the directions its skin gave its shading with it, or it is lit from behind."""
    o.data.flip_normals()
    kept = o.data.attributes.get(b.FACING)
    for c in kept.data if kept else ():
        c.vector = -Vector(c.vector)
    return o


def cap(name, ring, mat, way):
    """A flat lid on a ring of points, looking along `way`."""
    bm = bmesh.new()
    bm.faces.new([bm.verts.new(p) for p in ring])
    bm.normal_update()                                       # the cut needs to know which way the ring faces, or it fills in the hollows of one that is not round
    bmesh.ops.triangulate(bm, faces=bm.faces, ngon_method="EAR_CLIP")
    bm.normal_update()
    if sum(f.normal.dot(way) * f.calc_area() for f in bm.faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    import bpy
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def upward(o):
    """Face an open dish or dome, made looking up, upwards."""
    if sum(f.normal.z * f.area for f in o.data.polygons) < 0:
        turn_over(o)
    return o


def outward(o, *middle):
    """Face a closed lump out from a point inside it."""
    mid = Vector(middle[0] if len(middle) == 1 else middle)
    if sum(f.normal.dot(f.center - mid) * f.area for f in o.data.polygons) < 0:
        turn_over(o)
    return o


def facing(o, way):
    """Face a sheet the way `way` says."""
    if sum(f.normal.dot(Vector(way)) * f.area for f in o.data.polygons) < 0:
        turn_over(o)
    return o


def along(o, normals):
    """Face a strip of two-point rows the way each row's own normal looks."""
    v = o.data.vertices
    if sum(f.normal.dot(normals[min(f.vertices) // 2]) * f.area for f in o.data.polygons) < 0:
        turn_over(o)
    return o


def mirror(o):
    """The same part on the car's right, its left lamps now right ones."""
    r = b.other_side(o)
    a = r.data.attributes.get(c.LAMP)
    if a:
        for d in a.data:
            if d.value and c.LAMPS[d.value - 1].endswith("Left"):
                d.value = c.LAMPS.index(c.LAMPS[d.value - 1].replace("Left", "Right")) + 1
    return r


def soft_box(name, rows, mat, sides=16, power=5.0, caps=True):
    """A rounded block skinned through (centre, half width along x, half height along z) slices."""
    out = []
    for (x, y, z), w, h in rows:
        ring = []
        for j in range(sides):
            a = 2 * math.pi * (j + .5) / sides
            cs, sn = math.cos(a), math.sin(a)
            ring.append((x + w * math.copysign(abs(cs) ** (2 / power), cs), y, z + h * math.copysign(abs(sn) ** (2 / power), sn)))
        out.append(ring)
    mid = sum((Vector(r[0]) for r in rows), Vector()) / len(rows)
    return outward(b.grid(name, out, mat, around=True, caps=caps, smooth=50), mid)


def join(car, name):
    """Everything as one object, tied to its bones."""
    out = []
    for bone, p in car.parts:
        if bone:
            b.bind(p, bone)
        out.append(p)
    return heal(k.join(out, name))


def heal(o, short=3e-4):
    """Close up edges too short to see: where a grid line meets an outline a hair from one of its points, the face between them has no area."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    tiny = [e for e in bm.edges if e.calc_length() < short]
    if tiny:
        bmesh.ops.dissolve_degenerate(bm, dist=short, edges=tiny)
        thin = [f for f in bm.faces if f.calc_area() < 1e-9]
        bmesh.ops.delete(bm, geom=thin, context="FACES_ONLY")
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
        bm.to_mesh(o.data)
    bm.free()
    return o
