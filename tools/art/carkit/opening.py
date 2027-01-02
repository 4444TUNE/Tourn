"""Doors, bonnets and tailgates that open: the pressing outside, the shell and trim inside, and the frame in the body that they shut against.

Everything a door carries hangs on its bone, so the game can swing it. Outlines are places (see car.py) on the car's left; the right-hand door is its reflection.
"""
import math

from factory import bodywork as b
from factory import carparts as c_
from factory.shapes import box, lathe, sweep
from mathutils import Vector

from .cabin import grown, reveal
from .car import facing, mirror, turn_over

DEEP, FLANGE, TRIM = .050, .054, .090                          # how far in: a door's inner shell, the lip its seal sits on, the trim of the cabin


def under(skin, p, deep, turn=1):
    """A place on a map, `deep` metres into the car."""
    e = 2e-3
    a, q, r = (Vector(skin(*w)) for w in ((p[0], p[1]), (p[0] + e, p[1]), (p[0], p[1] + e)))
    return a - (q - a).cross(r - a).normalized() * deep * turn


def spaced(ring, apart=.004):
    """An outline without points too close together to make a face between."""
    return [Vector(p[:2]) for i, p in enumerate(ring) if (Vector(p[:2]) - Vector(ring[i - 1][:2])).length > apart]


def hinge(hull, y, z, deep=.022, back=.012):
    """Where a side door turns: just inside its front edge."""
    return hull.side(y, z)[0] - deep, y + back, z


def way_out(o, mid, out=True):
    """Face the walls of an opening in towards its middle, or the edges of a door out from it."""
    s = sum((g.center - mid).dot(g.normal) * g.area for g in o.data.polygons)
    return turn_over(o) if (s < 0) == out else o


def inset(ring, by, floor=None):
    """An opening's outline drawn in by `by`, point for point, and no lower than `floor`: the sill stands up behind the foot of a door."""
    return [Vector((q.x, max(q.y, floor))) if floor is not None else q for q in grown(ring, -by)]


def shell(c, line, panes, deep=DEEP, chart="wrap", mat="paint_dark", card_mat="vinyl", belt=None, frame="paint_dark"):
    """The inside of anything that opens: its inner pressing, the edge that joins that to the skin, and the walls of its windows."""
    if c.far:
        return
    skin, m = c.h.chart(chart), c.m
    ring = spaced(b.grow(c.on(line, chart), -.0035))
    inner = grown(ring, -.012)
    step = .18 if c.near else .4
    face = lambda u, v: skin(-u, v)
    turned = lambda r: [Vector((-p[0], p[1])) for p in r][::-1]
    holes = [b.grow(c.on(p, chart), -.004) for p in panes]
    c.add(b.panel("door_inner", face, turned(inner), m[mat], [turned(b.grow(q, -.001)) for q in holes], lift=deep, step=step, rows=(belt,) if belt else (), roll=0, turn=0, steps=0))
    rows = [[under(skin, p, .007) for p in ring], [under(skin, p, deep * .55) for p in ring], [under(skin, p, deep) for p in inner]]
    o = b.grid("door_edge", rows if c.near else [rows[0], rows[2]], m[mat], around=True, smooth=35)
    c.add(way_out(o, sum(rows[0], Vector()) / len(ring)))
    for q in holes:
        r = reveal(skin, q, deep, m["black"], .010 if c.near else 0)
        c.add(r if isinstance(r, list) else [r])


def side_door(c, bone, line, panes, handle=None, belt=None, card=None, border=.012, step=.085, glass=True):
    """A side door and everything on it. handle is (y, z[, options]) for fittings.pull_handle; card (front y, back y, bottom z, top z) of its trim; belt the height its window starts at."""
    from . import fittings as fit
    with c.riding(bone):
        c.sheet("door", line, holes=panes, step=step * (1 if c.near else 2.6), lines=c.folds(False))
        for p in panes:
            window(c, p, border)
        if c.far:
            return
        before = len(c.parts)
        shell(c, line, panes, belt=belt)
        if card:
            trim(c, card, front="front" in bone)
        mirror_from(c, before)
        if handle:
            fit.pull_handle(c, *handle[:2], **(handle[2] if len(handle) > 2 else {}))


def mirror_from(c, start):
    """Reflect every part added since `start` onto the other side, and onto that side's door."""
    for bone, p in list(c.parts[start:]):
        c.parts.append((bone[:-2] + "_r" if bone and bone.endswith("_l") else bone, mirror(p)))


def window(c, pane, rim=.012, chart="wrap", both=True, rubber="rubber", proud=.0022, wide=.011):
    """Glass, its black border and the rubber round it that stands a little proud of the paint."""
    c.window(pane, rim, chart, both)
    if c.near and wide:
        line = c.on(pane, chart)
        c.add(b.panel("window_rubber", c.h.chart(chart), b.grow(line, wide * .55), c.m[rubber], [b.grow(line, -wide * .45)], lift=proud, step=.14, roll=.0016, turn=proud + .003, steps=1), both=both)


def trim(c, card, front=True, deep=DEEP):
    """A door card: its pad, a cloth panel, armrest, grab handle, window winder or switches, latch, speaker and a pocket. card is (y0, y1, z0, z1[, options])."""
    y0, y1, z0, z1, *more = card
    o = dict(winder=True, cloth=True, pocket=True, speaker=front, mat="vinyl", cut=None, arm=.58)
    o.update(more[0] if more else {})
    m, h, near = c.m, c.h, c.near
    inner = lambda u, v: h.wrap(-u, v)
    face = lambda y, z: h.side(y, z)[0]
    turned = lambda r: [Vector((-p[0], p[1])) for p in r][::-1]
    kw = dict(step=.3, roll=.004 if near else 0, turn=.016, steps=1 if near else 0)
    pad = o["cut"] or [(y0, z0, .03), (y1, z0, .03), (y1, z1, .02), (y0, z1, .02)]
    c.add(b.panel("door_card", inner, turned(b.shape([(*p, .025)[:3] for p in pad], c.n)), m[o["mat"]], lift=deep + .014, **kw))
    long, mid = y1 - y0, (y0 + y1) / 2
    high = z1 - z0
    if o["cloth"]:
        r = [(y0 + long * .22, z0 + high * .66, .02), (y1 - .05, z0 + high * .66, .02), (y1 - .05, z1 - .035, .02), (y0 + long * .22, z1 - .035, .02)]
        c.add(b.panel("card_cloth", inner, turned(b.shape(r, c.n)), m["cloth"], lift=deep + .019, **{**kw, "turn": .008}))
    za = z0 + high * o["arm"]
    x = face(mid, za) - deep - .040
    ya, yb = mid - long * .16, y1 - long * .12
    rows = [((x + .004, ya, za), .022, .018, 0), ((x, ya + .012, za), .034, .026, 0), ((x, yb - .012, za + .008), .034, .028, 0), ((x + .004, yb, za + .008), .022, .018, 0)]
    c.add(c_.cushion("armrest", rows, m["vinyl"], c_.seg(c.detail, 12, 7)))
    if not near:
        return
    at = lambda y, z, d=0.0: (face(y, z) - deep - .016 - d, y, z)
    flat = lambda part, place: c.add(b.stand(part, place, (0, -90, 0)))
    if o["winder"]:
        w = y0 + long * .40
        flat(lathe("winder_hub", [(.022, 0), (.020, .012), (0, .014)], 12, m["black"]), at(w, za - .085))
        a, e = at(w, za - .085, .014), at(w + .075, za - .115, .022)
        c.add(c_.rod("winder", [a, e], .0065, m["chrome"], 6))
        flat(lathe("winder_knob", [(.010, 0), (.011, .018), (.007, .026), (0, .027)], 10, m["black"]), e)
    else:
        for i in range(2):
            c.add(box("window_switch", (.020, .032, .010), (x, ya + .07 + .045 * i, za + .033), m["black"], .003, 1))
    latch = at(y0 + long * .17, z0 + high * .80)
    c.add(box("latch_cup", (.008, .115, .052), latch, m["black"], .006, 1))
    c.add(box("latch", (.010, .072, .016), (latch[0] - .006, latch[1] + .004, latch[2]), m["satin"], .004, 1))
    if o["pocket"]:
        q = [(y0 + .06, z0 + .03, .02), (y1 - .08, z0 + .03, .02), (y1 - .08, z0 + high * .27, .02), (y0 + .06, z0 + high * .27, .02)]
        c.add(b.panel("door_pocket", inner, turned(b.shape(q, 3)), m[o["mat"]], lift=deep + .040, step=.3, roll=.005, turn=.024, steps=1))
    if o["speaker"]:
        flat(lathe("speaker", [(.078, 0), (.076, .007), (.067, .009), (.063, .005), (0, .009)], 14, m["black"]), at(y0 + .125, z0 + high * .44, 0))


def frame(c, line, floor, lip=.030, deep=FLANGE, trim_=TRIM, chart="wrap", both=True, mat="paint_dark", seal="rubber"):
    """The opening a door shuts against, in the body: its walls behind the shut line, the flange its seal runs round, and the seal. Gives the ring where the cabin's trim starts."""
    skin = c.h.chart(chart)
    ring = spaced(b.grow(c.on(line, chart), .0015))
    edge, inner = inset(ring, .002), inset(ring, lip, floor)
    if c.far:
        return inner
    before = len(c.parts)
    outer = [under(skin, p, .0105) for p in ring]
    walls = [outer, [under(skin, p, deep) for p in edge]]
    mid = sum(outer, Vector()) / len(outer)
    c.add(way_out(b.grid("jamb", walls, c.m[mat], around=True, smooth=35), mid, False))
    lap = [[under(skin, p, deep) for p in edge], [under(skin, p, deep + .001) for p in inner]]
    at = lambda g: under(skin, ring[0], 0) - under(skin, ring[0], 1)
    c.add(facing(b.grid("flange", lap, c.m[mat], around=True, smooth=35), at(0)))
    c.add(way_out(b.grid("flange_edge", [[under(skin, p, deep + .001) for p in inner], [under(skin, p, trim_) for p in inner]], c.m["vinyl"], around=True, smooth=35), mid, False))
    if c.near and seal:                                      # a round rubber on the flange, which the door squeezes
        path = [under(skin, p, deep - .002) for p in spaced(grown(inner, .008), .012)]
        c.add(sweep("door_seal", [(.0065 * math.cos(a), .0065 * math.sin(a)) for a in (2 * math.pi * i / 5 for i in range(5))], path, c.m[seal], closed=True, cut=10))
    if both:
        mirror_from(c, before)
    return inner


def sides(c, line, belt, openings=(), panes=(), deep=TRIM, lower="vinyl", upper="lining", chart="wrap"):
    """The trim of the cabin's sides behind the doors: pillars, rails and quarters. openings are the rings frame() gave back; panes windows fixed in the body."""
    if c.far:
        return
    h, m = c.h, c.m
    skin = h.chart(chart)
    inner = lambda u, v: skin(-u, v)
    turned = lambda r: [Vector((-p[0], p[1])) for p in r][::-1]
    holes = [b.grow(c.on(p, chart), -.004) for p in panes]
    before = len(c.parts)
    c.add(b.panel("side_trim", inner, turned(c.on(line, chart)), m[upper], [turned(r) for r in openings] + [turned(b.grow(q, -.0012)) for q in holes], lift=deep, step=.16 if c.near else .35, rows=(belt,), roll=0, turn=0, steps=0, tint=(m[lower], lambda u, v: v < belt)))
    for q in holes:
        r = reveal(skin, q, deep, m["vinyl"], .010 if c.near else 0)
        c.add(r if isinstance(r, list) else [r])
    mirror_from(c, before)


def bonnet(c, half, ribs=((.10, .12), (.55, .45)), deep=.018, bone="bonnet", lines=(), step=.08, rolled=.0032):
    """A bonnet, hinged at the windscreen: its skin and the pressed frame under it. `half` is its outline from the middle of the nose out and back to the middle; ribs (across, along) shares where the frame's bars run."""
    line = c.across(half)
    with c.riding(bone):
        c.sheet("bonnet", line, chart="top", both=False, step=step if c.near else .22, lines=lines if c.near else (), roll=rolled)
        if c.far:
            return
        skin = c.h.top
        inner = grown(spaced(b.grow(line, -.006)), -.010)
        turned = [Vector((-p[0], p[1])) for p in inner][::-1]
        c.add(b.panel("bonnet_inner", lambda u, v: skin(-u, v), turned, c.m["paint_dark"], lift=deep, step=.2 if c.near else .5, roll=0, turn=0, steps=0))
        if c.near:
            y0, y1 = min(p[1] for p in line), max(p[1] for p in line)
            wide = max(p[0] for p in line)
            bar = lambda run: c.add(rib(c, run, deep))
            front, back = y0 + .09, y1 - .10
            bar([(-wide * .84, front), (wide * .84, front)])
            bar([(-wide * .84, back), (wide * .84, back)])
            for s in (1, -1):
                bar([(s * wide * .84, front), (s * wide * .86, back)])
                bar([(s * wide * .16, back), (s * wide * .62, front)])


def rib(c, run, deep, wide=.07, high=.016):
    """A pressed bar under a lid, lying against its inner skin."""
    a, d = (Vector(p) for p in run)
    side = Vector((-(d - a).y, (d - a).x)).normalized()
    rows = []
    for i in range(7):
        p = a.lerp(d, i / 6)
        row = []
        for off, drop in ((-.5, 0), (-.28, 1), (.28, 1), (.5, 0)):
            q = p + side * wide * off
            x, y, z = c.h.top(q.x, q.y)
            row.append((x, y, z - deep - high * drop + (.001 if not drop else 0)))
        rows.append(row)
    return facing(b.grid("bonnet_rib", rows, c.m["paint_dark"], smooth=30), (0, 0, -1))


def tail_door(c, bone, line, panes, deep=.055, belt=None, border=.016, half=False, step=.08, card=None, lines=()):
    """A door in the back of the car, seen from behind. line is an outline on the wrap; half says it runs the full width and only its left half is given."""
    whole = (lambda q: c.whole(q, "back")) if half else c.on
    ring, holes = whole(line), [whole(p) for p in panes]
    with c.riding(bone):
        c.sheet("tail_door", ring, holes=holes, both=False, step=step if c.near else step * 2.6, lines=lines if c.near else ())
        for q in holes:
            window(c, q, border, both=False)
        if c.far:
            return
        shell(c, ring, holes, deep, belt=belt)
        if card:
            skin = c.h.wrap
            us = [p[0] for p in ring]
            u0, u1, (z0, z1) = min(us) + .05, max(us) - .05, card
            pad = b.shape([(-u1, z0, .03), (-u0, z0, .03), (-u0, z1, .03), (-u1, z1, .03)], c.n)
            c.add(b.panel("gate_card", lambda u, v: skin(-u, v), pad, c.m["vinyl"], lift=deep + .010, step=.3, roll=.004 if c.near else 0, turn=.014, steps=1 if c.near else 0))


def moulding(c, name, path, section, mat, chart="wrap", both=True, upright=True, caps=True, smooth=40, bone=None, taper=None):
    """A strip with a section of its own pushed along places on the car: gutters, rubbers, rubbing strips, flares. section is (out from the body, up) points going round it; upright keeps `up` straight up, as a gutter's is, and otherwise it lies along the body."""
    skin = c.h.chart(chart)
    at = spaced(c.on(path, chart), .010)
    rows = []
    for i, p in enumerate(at):
        o = under(skin, p, 0)
        n = (o - under(skin, p, 1)).normalized()
        go = (under(skin, at[min(i + 1, len(at) - 1)], 0) - under(skin, at[max(i - 1, 0)], 0)).normalized()
        up = Vector((0, 0, 1)) if upright else n.cross(go)
        if upright:
            n = Vector((n.x, n.y, 0)).normalized()
        elif up.z < 0 and abs(up.z) > .3:
            up = -up
        k = taper(i / max(1, len(at) - 1)) if taper else 1
        rows.append([o + n * (e * k) + up * (q * k) for e, q in section])
    o = b.grid(name, rows, c.m[mat], around=True, caps=caps, smooth=smooth)
    mids = [sum(r, Vector()) / len(r) for r in rows]
    if sum(min(((f.center - q).length, (f.center - q).dot(f.normal)) for q in mids)[1] * f.area for f in o.data.polygons) < 0:
        turn_over(o)
    return c.add(o, bone, both)
