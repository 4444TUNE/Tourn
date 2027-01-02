"""What people bolt on to go touring: roof platforms, recovery boards, awnings, rooftop tents, driving lights, aerials.

Each is its own asset, so any car can wear it. Sizes are the makers' published ones; the shapes are ours, with no maker's name or badge.
Backwards is +y as everywhere, so a thing on a roof points the way the car does.
"""
import math

import bmesh
import factory as k
from factory import bodywork as b
from factory import carparts as c

from . import finish
from . import fittings as fit
from .car import Car, facing, join, outward
from .trays import extrusion


def materials():
    """The car kit's own, and the few only camping gear is made of."""
    m = finish.materials()
    M = k.moulded
    m.update(satin=k.painted("satin", "#1D1E20", .55, .04, dust=.05, fade=0, soil=finish.SOIL, patchy=.2),
             board=M("board", "#D9501A", .55, .05, soil=finish.SOIL), canvas=k.woven("canvas", "#3B3F3C", "#4A4F4B", dust=.06, worn=.1), shell=k.painted("shell", "#2B2D2F", .50, .04, dust=.05, fade=.02, soil=finish.SOIL, patchy=.2),
             chip=finish.smooth_lens("chip", "#E3C55A"), strap=k.woven("strap", "#1E1F21", "#2A2B2D", dust=.04, worn=.1), cream=k.woven("cream", "#8F8A7C", "#A19B8B", dust=.05, worn=.1))
    return m


EVERYTHING = tuple(dict.fromkeys(finish.TRIM + finish.CABIN + finish.UNDER)) + ("board", "canvas", "shell", "strap", "cream")


def recipe(name, make, size, origin, notes, references, sizes_from, lumps, texture=1024, lit=False, colour="#1D1E20"):
    """What an accessory's recipe file must have, by name. `make(car)` adds its parts; `lumps` are boxes ((x0, x1), (y0, y1), (z0, z1)) to bump into."""
    record = {"id": name, "class": "vehicle_part", "size_m": list(size), "origin": origin, "references": list(references), "sizes_from": sizes_from, "licence": "own work", "notes": notes,
              "paint": {"colour": colour, "dust": finish.SOIL}, "joints": {}}

    def build(detail):
        car = Car(None, materials(), detail)
        make(car)
        return join(car, name)

    def collision():
        return [k.collision.hull("lump_%d" % i, [(x, y, z) for x in box[0] for y in box[1] for z in box[2]]) for i, box in enumerate(lumps)]
    near = {"trim": (EVERYTHING, texture), "lamp": (finish.LAMP + ("chip",), 256)} if lit else {"trim": (EVERYTHING + finish.LAMP + ("chip",), texture)}
    rest = EVERYTHING + finish.LAMP + ("chip",)
    return {"RECORD": record, "BONES": {"body": ((0, 0, 0), None)}, "SETS": [near, {"rest": (rest, max(128, texture // 4))}, {"rest": (rest, max(64, texture // 8))}], "HIDDEN": (), "BARE": (), "BRIGHT": (), "build": build,
            "after": c.lamp_strip, "collision": collision}


def punched(name, outline, holes, z0, z1, mat):
    """A sheet with holes right through it, lying flat: `outline` and `holes` are (x, y) rings, and it is z0 to z1 thick."""
    bm = bmesh.new()
    rings = [[bm.verts.new((*p, z1)) for p in ring] for ring in (outline, *holes)]
    edges = [bm.edges.new((r[i], r[(i + 1) % len(r)])) for r in rings for i in range(len(r))]
    faces = [f for f in bmesh.ops.triangle_fill(bm, use_beauty=True, edges=edges)["geom"] if isinstance(f, bmesh.types.BMFace)]
    for f in faces:
        f.normal_update()
        if f.normal.z < 0:
            f.normal_flip()
    low = {v: bm.verts.new((v.co.x, v.co.y, z0)) for v in list(bm.verts)}
    for f in faces:
        bm.faces.new([low[v] for v in reversed(f.verts)])
    for r in rings:
        for i in range(len(r)):
            a, e = r[i], r[(i + 1) % len(r)]
            bm.faces.new((a, e, low[e], low[a]))
    return k.solid(name, bm, mat, 30)


def rounded(w, h, r, n=3, at=(0, 0)):
    """A rectangle with its corners rounded, as a ring of points."""
    out = []
    for cx, cy, start in ((w / 2 - r, h / 2 - r, 0), (r - w / 2, h / 2 - r, 90), (r - w / 2, r - h / 2, 180), (w / 2 - r, r - h / 2, 270)):
        out += [(at[0] + cx + r * math.cos(math.radians(start + 90 * i / n)), at[1] + cy + r * math.sin(math.radians(start + 90 * i / n))) for i in range(n + 1)]
    return out


# ---- the roof platform

def platform(car, long=2.128, wide=1.426, high=.047, slats=None, legs=(), foot=.110, lean=.0, fairing=True):
    """A flat rack: two side rails with a channel to bolt things in, slats across it, corner castings, a wind deflector, and a leg at each `legs` y down to the gutter `foot` below."""
    mat, near, block = "satin", car.near, fit.block
    half, n = wide / 2, slats or max(5, round(long / .165))
    rail = [(-.030, 0), (0, 0), (0, .014), (-.006, .016), (-.006, .030), (0, .032), (0, high - .004), (-.004, high), (-.030, high)] if near else [(-.030, 0), (0, 0), (0, high), (-.030, high)]
    extrusion(car, "rail", [(half + p, q) for p, q in rail], -long / 2 + .032, long / 2 - .032, mat, both=True)
    for end in (-1, 1):
        y = end * (long / 2)
        shape = [(y + end * p, q) for p, q in rail]
        extrusion(car, "rail_end", shape, -half + .032, half - .032, mat, along="x")
        for s in (1, -1):
            if near:                                         # the cast corners, rounded off outside
                ring = [(half - .034, long / 2 - .034), (half - .034, long / 2), (half - .018, long / 2), (half - .005, long / 2 - .005), (half, long / 2 - .018), (half, long / 2 - .034)]
                rows = [[(s * x, end * yy, z) for x, yy in ring] for z in (-.001, high + .001)]
                mid = (s * (half - .02), end * (long / 2 - .02), high / 2)
                car.add(outward(b.grid("corner", rows, car.m["black"], around=True, caps=True, smooth=40), mid))
    slat = [(-.040, -.014), (-.014, -.014), (-.010, -.0095), (.010, -.0095), (.014, -.014), (.040, -.014), (.040, -.004), (.036, 0), (.007, 0), (.005, -.006), (-.005, -.006), (-.007, 0), (-.036, 0), (-.040, -.004)] if near else [(-.040, -.014), (.040, -.014), (.040, 0), (-.040, 0)]
    for i in range(n):
        y = (-long / 2 + .078) + (long - .156) * i / (n - 1)
        if car.far and i % 2 and i != n - 1:
            continue
        extrusion(car, "slat", [(y + p * (2.0 if car.far else 1), high - .004 + q) for p, q in slat], -half + .016, half - .016, mat, along="x", caps=True)
    if car.far:
        for y in legs:
            block(car, "leg", (.030, .060, foot), (half - .020 - lean / 2, y, -foot / 2), mat, 0, both=True)
        return
    for x in (.36,):                                         # the two spines under the slats
        extrusion(car, "spine", [(x - .016, .004), (x + .016, .004), (x + .016, .030), (x - .016, .030)], -long / 2 + .02, long / 2 - .02, mat, both=True)
    for y in legs:
        rows = [[(half - .006 - d, y - w, z), (half - .006 - d, y + w, z), (half - .034 - d, y + w, z), (half - .034 - d, y - w, z)] for z, w, d in ((.012, .060, 0), (-.012, .056, 0), (-foot * .55, .034, lean * .6), (-foot + .022, .036, lean), (-foot, .040, lean))]
        car.add(outward(b.grid("leg", rows, car.m[mat], around=True, caps=True, smooth=40), (half - .02, y, -foot / 2)), both=True)
        block(car, "leg_clamp", (.014, .070, .034), (half + .002 - lean, y, -foot + .010), mat, .003, both=True)
        if near:
            for dy in (-.018, .018):
                car.add(c.rod("leg_bolt", [(half - .004, y + dy, .022), (half + .004, y + dy, .022)], .0065, car.m["plated"], 6, 0, 0), both=True)
            car.add(c.rod("clamp_bolt", [(half + .006 - lean, y, -foot + .012), (half + .016 - lean, y, -foot + .012)], .0065, car.m["plated"], 6, 0, 0), both=True)
    if fairing:                                              # the deflector: a bent sheet ahead of the front rail
        y0, ws = -long / 2 - .004, [(i / 8 * 2 - 1) * (half - .05) for i in range(9)]
        bow = lambda x: -.030 * (1 - (x / half) ** 2)
        face = [[(x, y0 - .070 + bow(x) + .078 * t + .010 * t * t, -foot + .030 + (foot + high - .036) * t) for x in ws] for t in (0, .5, 1)]
        car.add(facing(b.grid("fairing", face, car.m["black"], smooth=60), (0, -1, 0)))
        car.add(facing(b.grid("fairing_back", [[(x, y + .003, z) for x, y, z in r] for r in face], car.m["black"], smooth=60), (0, 1, 0)))


# ---- recovery boards

def boards(car, long=1.150, wide=.330, thick=.085, count=2):
    """Recovery boards, nested: ramped ends, a dished middle full of teeth, handholds through both sides."""
    near, m = car.near, car.m["board"]
    each = (thick - .046) / max(1, count - 1)                # how much each board adds to the stack
    for i in range(count):
        z, top = each * i, i == count - 1
        L, W = long / 2, wide / 2
        nose = [(W - .060, -L), (W - .018, -L + .030), (W, -L + .085)]
        side = nose + [(x, -y) for x, y in reversed(nose)]
        outline = side + [(-x, y) for x, y in reversed(side)]
        holes = [rounded(.026, .105, .012, 3 if near else 1, (s * (W - .024), y)) for s in (1, -1) for y in (-.36, -.12, .12, .36)] if not car.far and (top or near) else []
        car.add(punched("board", outline, holes, z + .004, z + .012, m))
        # the turned-down rim all round
        rim = [(x * .995, y * .998) for x, y in outline]
        drop = .030 if i == 0 else each + .004
        car.add(outward(b.grid("board_rim", [[(x, y, z + .006 - drop * t * (0 if i == 0 else 1) + (-.004 if i == 0 else 0) * t) for x, y in rim] for t in (0, 1)], m, around=True, smooth=40), (0, 0, z)))
        if not top or car.far:
            continue
        # the raised ribs each side of the channel, and the teeth in it
        for s in (1, -1):
            rows = [[(s * x, y, z + .012 + h) for x, h in ((.118, -.002), (.114, .026 * f), (.098, .030 * f), (.094, -.002))] for y, f in ((-L + .050, .05), (-L + .150, 1), (L - .150, 1), (L - .050, .05))]
            car.add(outward(b.grid("board_rib", rows, m, smooth=40), (s * .106, 0, z - .2)))
        rows, cols = (15, 4) if near else (8, 2)
        for r in range(rows):
            y = -L + .145 + (long - .29) * r / (rows - 1)
            for q in range(cols):
                x = (q - (cols - 1) / 2) * (.046 if near else .092) + (.011 if r % 2 else -.011)
                w, h = (.015, .020) if near else (.030, .018)
                ring = lambda f, zz: [(x + w * f * a, y + w * f * e, zz) for a, e in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                car.add(outward(b.grid("tooth", [ring(1, z + .010), ring(.45, z + .012 + h)], m, around=True, caps=(False, True), smooth=20), (x, y, z)))
    if car.far:
        return
    for y in (-.235, .235):                                  # the pins that hold them on a rack, with their wing nuts
        top = each * (count - 1) + .012
        for s in (1, -1):
            car.add(c.rod("pin", [(s * (wide / 2 - .024), y + .118, -.012), (s * (wide / 2 - .024), y + .118, top + .030)], .006, car.m["plated"], 8 if near else 5, 0, 0))
            fit.block(car, "pin_nut", (.044, .018, .016), (s * (wide / 2 - .024), y + .118, top + .022), "black", .004)


# ---- awning

def awning(car, long=2.620, size=.150):
    """A rolled awning in its zipped bag, on two brackets: it lies along the car's left, the footpath side, and its back is at x = 0."""
    near, n = car.near, 14 if car.near else 8 if not car.far else 6
    r = size / 2
    ys = [-.5, -.497, -.47, -.25, 0, .25, .47, .497, .5] if near else [-.5, -.47, 0, .47, .5] if not car.far else [-.5, .5]

    def ring(t):
        pinch = 1 if abs(t) < .48 else .82 if abs(t) < .4985 else .55
        if car.far:
            pinch = 1
        sag = .006 * math.sin(t * 19) if near else 0
        out = []
        for i in range(n):
            a = 2 * math.pi * (i + .5) / n
            cs, sn = math.cos(a), math.sin(a)
            p, q = math.copysign(abs(cs) ** .72, cs), math.copysign(abs(sn) ** .72, sn)
            out.append((.018 + r + r * pinch * p, t * long, r * pinch * q * (1 - .06 * (q < 0)) + sag))
        return out
    car.add(outward(b.grid("bag", [ring(t) for t in ys], car.m["canvas"], around=True, caps=True, smooth=60), (.018 + r, 0, 0)))
    if car.far:
        return
    back = [(.022, -.030), (0, -.030), (0, .030), (.022, .030)]
    extrusion(car, "awning_rail", back, -long / 2 + .05, long / 2 - .05, "satin")
    for t in (-.36, 0, .36):                                 # the straps and their buckles
        y = t * long
        loop = [(.018 + r + (r + .004) * math.copysign(abs(math.cos(a)) ** .72, math.cos(a)), (r + .004) * math.copysign(abs(math.sin(a)) ** .72, math.sin(a))) for a in (2 * math.pi * (i + .5) / 18 for i in range(18))]
        car.add(outward(b.grid("strap", [[(x, y + d, z) for x, z in loop] for d in (-.019, .019)], car.m["strap"], around=True, smooth=60), (.018 + r, y, 0)))
        if near:
            fit.block(car, "buckle", (.014, .052, .060), (.018 + 2 * r + .005, y, .010), "black", .004)
    if near:                                                 # the zip along its lower outside edge
        car.add(c.rod("zip", [(.018 + r * 1.80, -long * .47, -r * .62), (.018 + r * 1.80, long * .47, -r * .62)], .0045, car.m["black"], 6, 0, 0))
        fit.block(car, "zip_pull", (.006, .026, .012), (.018 + r * 1.86, long * .455, -r * .68), "plated", .002)
    for t in (-.27, .27):
        fit.block(car, "bracket", (.008, .060, .110), (-.004, t * long, -.012), "satin", .002)
        fit.block(car, "bracket_foot", (.070, .060, .008), (-.035, t * long, -.066), "satin", .002)
        if near:
            for dy in (-.016, .016):
                car.add(c.rod("bracket_bolt", [(-.040, t * long + dy, -.066), (-.040, t * long + dy, -.054)], .0065, car.m["plated"], 6, 0, 0))


# ---- rooftop tent, shut

def tent(car, long=2.170, wide=1.330, high=.165):
    """A hard-shell clamshell tent, shut: two aluminium trays closed on a fold of canvas, hinged at the front and latched at the back."""
    near, m, block = car.near, car.m, fit.block
    L, W = long / 2, wide / 2
    plan = lambda grow, r=.045: [(x, y) for x, y in rounded(wide - 2 * grow, long - 2 * grow, r, 4 if near else 2 if not car.far else 1)]

    def skin(name, rows, mat, caps, mid):
        car.add(outward(b.grid(name, [[(x, y, z) for x, y in plan(g)] for g, z in rows], m[mat], around=True, caps=caps, smooth=35), mid))
    low, top = .030 + .050, .030 + .066
    skin("tray", [(.012, .030), (.002, .034), (0, .042), (0, low)], "shell", (True, False), (0, 0, .06))
    skin("canvas", [(.014, low - .004), (.010, (low + top) / 2), (.014, top + .004)], "cream", False, (0, 0, .09))
    skin("lid", [(0, top), (0, high - .016), (.005, high - .006), (.020, high)], "shell", (False, True), (0, 0, .12))
    skin("seal_low", [(.016, low), (0, low)], "rubber", False, (0, 0, low - 1))
    skin("seal_top", [(.016, top), (0, top)], "rubber", False, (0, 0, top + 1))
    for x in (.42,):                                         # the rails it bolts down by
        extrusion(car, "mount_rail", [(x - .020, 0), (x + .020, 0), (x + .020, .032), (x - .020, .032)], -L + .10, L - .10, "alu", both=True)
    if car.far:
        return
    for x in (0, .20, .40):                                  # pressed stiffeners along the lid
        rows = [[(x - .030, y, high - .001), (x - .020, y, high + .005 * f), (x + .020, y, high + .005 * f), (x + .030, y, high - .001)] for y, f in ((-L + .14, 0), (-L + .18, 1), (L - .18, 1), (L - .14, 0))]
        car.add(facing(b.grid("stiffener", rows, m["shell"], smooth=30), (0, 0, 1)), both=x > 0)
    for s in (1, -1):                                        # accessory channels down both sides
        rail = [(s * W, high - .060), (s * (W + .010), high - .060), (s * (W + .010), high - .050), (s * (W + .004), high - .047), (s * (W + .004), high - .037), (s * (W + .010), high - .034), (s * (W + .010), high - .024), (s * W, high - .024)]
        extrusion(car, "channel", rail if near else [rail[0], rail[1], rail[6], rail[7]], -L + .09, L - .09, "satin")
    for x in (.40,):                                         # latches at the back, hinges at the front
        block(car, "latch_base", (.060, .008, .040), (x, L + .004, .060), "plated", .002, both=True)
        block(car, "latch", (.034, .014, .082), (x, L + .012, .090), "plated", .004, both=True)
        block(car, "latch_keep", (.050, .010, .026), (x, L + .005, .124), "plated", .002, both=True)
        block(car, "hinge", (.140, .008, .070), (x, -L - .004, .090), "satin", .002, both=True)
        car.add(c.rod("hinge_pin", [(x - .070, -L - .010, .088), (x + .070, -L - .010, .088)], .007, m["satin"], 8 if near else 5, 0, 0), both=True)
    if near:
        for y in (-.55, .55):
            for x in (.42,):
                block(car, "clamp", (.060, .060, .012), (x, y, .002), "satin", .002, both=True)
        car.add(c.rod("pull_strap", [(-.06, L + .002, .106), (-.05, L + .016, .070), (.05, L + .016, .070), (.06, L + .002, .106)], .006, m["strap"], 6, .02, 3))


# ---- lights

def both_lamps(o):
    """Light these faces with the headlamps, each half with the one on its side. A surface with only one lamp on it loses its lamp layout when it is exported."""
    mark = o.data.attributes.get(c.LAMP) or o.data.attributes.new(c.LAMP, "INT", "FACE")
    mark.data.foreach_set("value", [c.LAMPS.index("headLeft" if p.center.x >= 0 else "headRight") + 1 for p in o.data.polygons])
    return o


def spotlight(car, across=.229, deep=.097):
    """A round LED driving light on its bracket: a finned body, a rim, and the small deep bowls its light comes from."""
    near, m = car.near, car.m
    R, n = across / 2, {0: 32, 1: 16, 2: 8}[car.detail]
    z0 = R + .012
    turn = lambda o: b.stand(o, (0, 0, z0), (90, 0, 0))      # made looking up, turned to look forwards
    face = deep * .5                                         # how far its lens is ahead of the foot

    def spun(name, rows, mat, glow=False):
        o = k.lathe(name, rows, n, m[mat], smooth=40)
        mid = sum(r for r, _ in rows) / len(rows), sum(h for _, h in rows) / len(rows)
        o = turn(o)
        o = facing(o, (0, -1, 0)) if name != "spot_body" else outward(o, (0, -(face - deep * .5), z0))
        return car.add(both_lamps(o) if glow else o)
    end = face - deep - (0 if near else .009)               # from further off the fins are part of the body
    spun("spot_body", [(0, end), (R * .55, end), (R * .80, face - deep * .72), (R * .97, face - deep * .36), (R, face - .012), (R, face - .004), (R * .985, face), (R * .93, face), (R * .915, face - .006), (R * .905, face - .018)], "satin")
    if car.far:
        spun("spot_lens", [(R * .93, face - .003), (0, face)], "lens_clear", True)
    else:
        rows = [(0, 1), (R * .36, 6), (R * .70, 12)] if near else [(0, 1), (R * .56, 7)]
        cup, sides = R * (.158 if near else .20), 12 if near else 6
        spots = [(r * math.cos(a), r * math.sin(a)) for r, count in rows for a in (2 * math.pi * (i + .5 * (r > R * .5)) / count for i in range(count))]
        circle = lambda x, y, r, sides: [(x + r * math.cos(2 * math.pi * (i + .5) / sides), y + r * math.sin(2 * math.pi * (i + .5) / sides)) for i in range(sides)]
        plate = punched("spot_face", circle(0, 0, R * .925, n), [circle(x, y, cup, sides) for x, y in spots], face - .014, face - .010, m["gloss"])
        car.add(turn(plate))
        for x, y in spots:                                   # a bright little bowl behind each hole, and the light at the bottom of it
            o = k.lathe("spot_cup", [(0, -.020), (cup * .28, -.019), (cup * .80, -.006), (cup * 1.02, 0)] if near else [(0, -.018), (cup * 1.02, 0)], sides, m["bowl"], smooth=60)
            car.add(both_lamps(facing(b.stand(o, (x, -(face - .0125), z0 + y), (90, 0, 0)), (0, -1, 0))))
            car.add(both_lamps(facing(b.grid("chip", [[(x + q * cup * .30, -(face - .0125) + .0175, z0 + y + w * cup * .30) for q in (-1, 1)] for w in (-1, 1)], m["chip"]), (0, -1, 0))))
    if near:
        for i in range(20):                                  # cooling fins round the back
            a = 2 * math.pi * i / 20
            rows = [(R * .50, face - deep - .004), (R * .78, face - deep * .78), (R * .96, face - deep * .40), (R * .985, face - deep * .40), (R * .84, face - deep * .80), (R * .52, face - deep - .010)]
            ca, sa, t = math.cos(a), math.sin(a), .0022
            ring = lambda d: [(r * ca - d * sa, -h, z0 + r * sa + d * ca) for r, h in rows]
            car.add(outward(b.grid("fin", [ring(-t), ring(t)], m["satin"], around=True, caps=True, smooth=20), (R * .72 * ca, -(face - deep * .6), z0 + R * .72 * sa)))
    if not car.far:                                          # a bent steel bracket: a foot, and an arm up each side
        arm = [(-R - .006, 0, z0), (-R - .006, 0, .004), (R + .006, 0, .004), (R + .006, 0, z0)]
        o = k.sweep("spot_bracket", [(-.002, -.016), (.002, -.016), (.002, .016), (-.002, .016)], c.bend(arm, .020, 3 if near else 1), m["satin"])
        car.add(o)
        for s in (1, -1):
            car.add(c.rod("spot_bolt", [(s * (R - .004), 0, z0), (s * (R + .014), 0, z0)], .009, m["plated"], 8 if near else 5, 0, 0))
    else:
        fit.block(car, "spot_bracket", (2 * R + .028, .032, .004), (0, 0, .004), "satin", 0)


def light_bar(car, long=1.016, high=.045, deep=.060):
    """A single-row LED light bar: a finned extrusion, a cup for every light, and a foot at each end."""
    near, m = car.near, car.m
    h, z0 = high / 2, high / 2 + .018
    back = []
    if near:
        for i in range(5):                                   # the cooling fins, seen in its section
            z = h - 2 * h * i / 4
            back += [(deep / 2, z + .0015), (deep / 2, z - .0015)] + ([(deep / 2 - .018, z - .0015), (deep / 2 - .018, z - 2 * h / 4 + .0015)] if i < 4 else [])
    front = -deep / 2 + (0 if car.far else .016)             # its front is a shallow trough: the face with the lights in it sits just inside the lips
    ring = [(front, -h), (front, h)] + (back or [(deep / 2, h), (deep / 2, -h)])
    extrusion(car, "bar", [(y, z0 + z) for y, z in ring], -long / 2 + .010, long / 2 - .010, "satin", along="x")
    for s in (1, -1):
        fit.block(car, "bar_end", (.012, deep + .002, high + .004), (s * (long / 2 - .006), 0, z0), "satin", .003)
    if car.far:
        for x, which in ((-long / 4 + .012, "headRight"), (long / 4 - .012, "headLeft")):
            car.add(c.lit(k.box("bar_lens", (long / 2 - .03, .004, high - .010), (x, -deep / 2 - .001, z0), m["lens_clear"]), which))
        return
    n, sides = (20, 12) if near else (10, 6)
    pitch = (long - .050) / n
    cup, face = min(pitch * .44, h * .80), -deep / 2 + .0045
    spots = [-long / 2 + .025 + pitch * (i + .5) for i in range(n)]
    circle = lambda x: [(x + cup * math.cos(2 * math.pi * (i + .5) / sides), cup * math.sin(2 * math.pi * (i + .5) / sides)) for i in range(sides)]
    half = long / 2 - .010
    car.add(b.stand(punched("bar_face", [(-half, -h), (half, -h), (half, h), (-half, h)], [circle(x) for x in spots], -.003, 0, m["gloss"]), (0, face, z0), (90, 0, 0)))
    for x in spots:
        o = k.lathe("bar_cup", [(0, -.011), (cup * .30, -.010), (cup * .82, -.003), (cup * 1.02, .001)], sides, m["bowl"], smooth=60)
        car.add(c.lit(facing(b.stand(o, (x, face + .002, z0), (90, 0, 0)), (0, -1, 0)), "headLeft" if x > 0 else "headRight"))
        car.add(c.lit(facing(b.grid("chip", [[(x + q * cup * .32, face + .0105, z0 + w * cup * .32) for q in (-1, 1)] for w in (-1, 1)], m["chip"]), (0, -1, 0)), "headLeft" if x > 0 else "headRight"))
    lip = [(-deep / 2, h), (-deep / 2, h - .005), (-deep / 2 + .018, h - .005), (-deep / 2 + .018, h)]
    for s in (1, -1):
        extrusion(car, "bar_lip", [(y, z0 + s * z) for y, z in lip], -long / 2 + .010, long / 2 - .010, "satin", along="x")
    for s in (1, -1):
        x = s * (long / 2 + .004)
        fit.block(car, "bar_foot", (.005, .034, z0 + .010), (x, 0, (z0 + .010) / 2), "satin", .001)
        fit.block(car, "bar_foot", (.040, .034, .005), (x - s * .018, 0, .0025), "satin", .001)
        car.add(c.rod("bar_bolt", [(x - s * .004, 0, z0), (x + s * .010, 0, z0)], .008, m["plated"], 6, 0, 0))


# ---- radio

def aerial(car, long=1.200):
    """A UHF aerial: a bracket foot, a sprung base and a fibreglass whip that tapers."""
    near, m, n = car.near, car.m, {0: 12, 1: 7, 2: 3}[car.detail]
    if car.far:
        return car.add(c.tapered("aerial_whip", [(0, 0, 0, .022), (0, 0, .150, .013), (0, 0, long, .004)], m["black"], n))
    fit.block(car, "aerial_foot", (.044, .044, .005), (0, 0, .0025), "satin", .001)
    rows = [(0, 0, .005, .016), (0, 0, .020, .016), (0, 0, .021, .012), (0, 0, .034, .012)]
    car.add(c.tapered("aerial_base", rows, m["black"], n))
    if near:                                                 # the spring, as rings with a groove between each
        rows = []
        for i in range(11):
            z = .034 + i * .0065
            rows += [(0, 0, z, .0105), (0, 0, z + .0022, .0128), (0, 0, z + .0044, .0128), (0, 0, z + .0065, .0105)]
        car.add(c.tapered("aerial_spring", rows, m["plated"], n))
    else:
        car.add(c.tapered("aerial_spring", [(0, 0, .034, .0125), (0, 0, .106, .0125)], m["plated"], n))
    car.add(c.tapered("aerial_whip", [(0, 0, .104, .0130), (0, 0, .150, .0120), (0, 0, .156, .0080), (0, 0, long * .45, .0070), (0, 0, long - .012, .0042), (0, 0, long, .0030)], m["black"], n))
