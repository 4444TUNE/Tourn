"""Trays for the backs of utes: what sits behind a single or a dual cab in place of a tub.

Origin: the top of the deck, in the middle of the front of the headboard, so a car says only where that point goes. Backwards is +y as everywhere.
Sizes are read from makers' published lists: 2,526 x 1,850 mm for a single cab and 1,826 x 1,850 mm for a dual cab, a headboard 1,015 mm high on a 79, drop sides 240 mm high, a 4 mm floor.
"""
import math

import factory as k
from factory import bodywork as b
from factory import carparts as c

from . import finish, trucks
from . import fittings as fit
from .car import Car, facing, join, outward

SINGLE, DUAL = 2.526, 1.826                                   # how long the two are
HALF, HEAD, SIDE = .925, 1.015, .240


def extrusion(car, name, profile, y0, y1, mat, both=False, along="y", at=(0, 0), caps=True):
    """A section pushed straight along the tray (or across it): `profile` is (x, z) round its outline, or (y, z) for one across."""
    ends = [[((p + at[0], y, q + at[1]) if along == "y" else (y, p + at[0], q + at[1])) for p, q in profile] for y in (y0, y1)]
    mid = [sum(v[i] for r in ends for v in r) / (2 * len(profile)) for i in range(3)]
    return car.add(outward(b.grid(name, ends, car.m[mat], around=True, caps=caps, smooth=25), mid), both=both)


def planks(car, half, y0, y1, mat="alu", wide=.185):
    """The floor: extruded planks side by side, each with its grip ribs, running the length of the tray."""
    n = max(1, round(2 * half / wide))
    w = 2 * half / n
    if car.detail:
        return fit.block(car, "floor", (2 * half, y1 - y0, .024), (0, (y0 + y1) / 2, -.012), mat, 0)
    line = []
    for i in range(n):
        x = -half + i * w
        line += [(x, -.005), (x + .004, 0)]
        for r in range(1, 6):
            at = x + w * r / 6
            line += [(at - .006, 0), (at - .0035, .0022), (at + .0035, .0022), (at + .006, 0)]
        line += [(x + w - .004, 0)]
    line.append((half, -.005))
    top = b.grid("floor", [[(x, y, z) for x, z in line] for y in (y0, y1)], car.m[mat], smooth=20)
    under = b.grid("floor_under", [[(x, y, -.024) for x in (-half, half)] for y in (y0, y1)], car.m[mat])
    car.add([facing(top, (0, 0, 1)), facing(under, (0, 0, -1))])


def board(half_long, tall, ribs=3, thick=.026):
    """Outline of a drop side seen end on: a hollow board with grooves down its outer face, a rolled top and a hinge bead at its foot. (out, up)."""
    out = [(-thick, 0), (-.004, 0), (0, .006)]
    for i in range(ribs):
        z = tall * (i + 1) / (ribs + 1)
        out += [(0, z - .010), (-.005, z - .006), (-.005, z + .006), (0, z + .010)]
    return out + [(0, tall - .016), (.005, tall - .010), (.005, tall - .003), (0, tall), (-thick, tall), (-thick - .003, tall - .006), (-thick - .003, tall - .014), (-thick, tall - .018)]


def catch(car, x, y, z, way="side"):
    """An over-centre catch: its base, its lever and the hook it pulls on."""
    if car.far:
        return
    s = (lambda a, q, r: (a, q, r)) if way == "side" else (lambda a, q, r: (q, a, r))
    at = (lambda o, q, r: (x + o, y + q, z + r)) if way == "side" else (lambda o, q, r: (x + q, y + o, z + r))
    fit.block(car, "catch_base", s(.006, .038, .062), at(.003, 0, -.030), "plated", .002, both=True)
    if car.near:
        fit.block(car, "catch_lever", s(.010, .022, .088), at(.014, 0, -.018), "plated", .003, both=True)
        fit.block(car, "catch_hook", s(.006, .010, .050), at(.010, 0, .040), "plated", 0, both=True)
        fit.block(car, "catch_keeper", s(.014, .034, .012), at(.007, 0, .062), "plated", .002, both=True)


def headboard(car, half, head, mesh=True, mat="alu"):
    """A frame the width of the tray: solid to the cab's waist, open mesh over its back window, and a lug at each end for a ladder."""
    block, near = fit.block, car.near
    post, y = .050, .025
    for x in (half - post / 2,):
        block(car, "head_post", (post, post, head + .015), (x, y, head / 2 - .010), mat, .006, both=True)
    block(car, "head_top", (2 * half - 2 * post, post, post), (0, y, head - post / 2), mat, .006)
    sill = .430
    block(car, "head_panel", (2 * half - 2 * post, .018, sill - .01), (0, y, sill / 2), mat, .002)
    if car.far:
        return block(car, "ladder_lug", (.040, .040, .090), (half - post / 2, y, head + .045), mat, 0, both=True)
    block(car, "head_rail", (2 * half - 2 * post, .044, .040), (0, y, sill), mat, .005)
    for z in (.10, .20, .31) if near else ():
        block(car, "head_swage", (2 * half - 2 * post - .06, .006, .012), (0, y + .011, z), mat, .002)
    for x in (-.30, .30):                                    # the uprights each side of the window
        block(car, "head_upright", (.034, .038, head - sill - .05), (x, y, (head + sill) / 2 - .010), mat, .004)
    if mesh:
        n, m = (36, 9) if near else (16, 4)
        for i in range(1, n):
            x = (half - post) * (2 * i / n - 1)
            car.add(c.rod("mesh_wire", [(x, y, sill + .015), (x, y, head - post)], .0022 if near else .004, car.m[mat], 4, 0, 0))
        for i in range(1, m):
            z = sill + (head - post - sill) * i / m
            car.add(c.rod("mesh_wire", [(-half + post, y + .004, z), (half - post, y + .004, z)], .0022 if near else .004, car.m[mat], 4, 0, 0))
    lug = [(-.020, 0), (.020, 0), (.020, .075), (.012, .090), (-.012, .090), (-.020, .075)]
    for x in (half - post / 2,):
        extrusion(car, "ladder_lug", [(x + p, head + q) for p, q in lug], y - .020, y + .020, mat, both=True)


def sides(car, half, long, tall, mat="alu"):
    """Two drop sides and a tailboard, the coaming they hinge on, the posts that hold them at the back, and the rail to tie ropes to."""
    block, near = fit.block, car.near
    foot, post = -.012, .046
    y0, y1 = .062, long - post - .004
    coaming = [(-.040, -.100), (-.004, -.100), (0, -.096), (0, -.066), (-.006, -.060), (-.006, -.046), (0, -.040), (0, -.018), (-.005, -.013), (-.040, -.013)] if near else [(-.040, -.100), (0, -.100), (0, -.013), (-.040, -.013)]
    shape = board(0, tall) if near else [(-.026, 0), (0, 0), (0, tall), (-.026, tall)]
    extrusion(car, "coaming", [(half + p, q) for p, q in coaming], 0, long, mat, both=True)
    extrusion(car, "coaming_back", [(long + p, q) for p, q in coaming], -half + .04, half - .04, mat, along="x")
    extrusion(car, "drop_side", [(half + p, foot + q) for p, q in shape], y0, y1, mat, both=True)
    extrusion(car, "tail_board", [(long + p, foot + q) for p, q in shape], -half + post + .004, half - post - .004, mat, along="x")
    block(car, "tail_post", (post, post, tall + .020), (half - post / 2, long - post / 2, foot + tall / 2 + .006), mat, .005, both=True)
    if car.far:
        return
    for i in range(n := 5 if long > 2 else 4):                # hinges: a knuckle on the coaming under each board
        y = y0 + .12 + (y1 - y0 - .24) * i / (n - 1)
        block(car, "hinge", (.016, .070, .030), (half + .003, y, foot - .002), mat, .004, both=True)
    for i in range(4):
        block(car, "hinge", (.070, .016, .030), (-half + .20 + (2 * half - .40) * i / 3, long + .003, foot - .002), mat, .004)
    catch(car, half, y0 + .020, foot + tall - .070)
    catch(car, half, y1 - .020, foot + tall - .070)
    catch(car, half - post - .030, long, foot + tall - .070, "back")
    rail = -.130                                             # the rope rail hangs under the coaming
    fit.hoop(car, "rope_rail", [(half - .020, .10, -.098), (half - .012, .10, rail), (half - .012, long - .12, rail), (half - .020, long - .12, -.098)], .0070, "plated" if mat != "steel" else mat, .02, both=True, sides=6)
    for i in range(1, 5 if near else 1):
        y = .10 + (long - .22) * i / 5
        fit.hoop(car, "rope_rail_stay", [(half - .020, y, -.098), (half - .012, y, rail)], .0060, "plated", 0, both=True, sides=5)


def works(car, half, long, rails=.385, deep=.190, mat="alu", axle=None):
    """What holds it all up: cross bearers on two runners that sit on the car's own chassis rails, and the brackets that bolt them there. `deep` is from the deck's top to the chassis."""
    if car.far:
        return fit.block(car, "runner", (.050, long - .10, deep - .07), (rails, long / 2, -.07 - (deep - .07) / 2), mat, 0, both=True)
    n = round(long / .42)
    for i in range(n + 1):
        y = .050 + (long - .14) * i / n
        fit.block(car, "bearer", (2 * half - .08, .050, .046), (0, y, -.047), mat, 0)
    runner = [(-.025, 0), (.025, 0), (.025, .008), (-.017, .008), (-.017, deep - .070 - .008), (.025, deep - .070 - .008), (.025, deep - .070), (-.025, deep - .070)]
    extrusion(car, "runner", [(rails + p, q - deep) for p, q in runner], .03, long - .09, mat, both=True)
    for y in (.20, long * .5, long - .34):
        fit.block(car, "mount", (.010, .110, .150), (rails + .034, y, -deep - .010), "frame", .002, both=True)
        if car.near:
            for dy in (-.030, .030):
                for dz in (.040, -.055):
                    car.add(k.solid("mount_bolt", hexagon((rails + .039, y + dy, -deep - .010 + dz), .010, .009), car.m["plated"]), both=True)


def hexagon(at, r, out):
    """A bolt's head on a face that looks left."""
    import bmesh
    bm = bmesh.new()
    ring = [(math.cos(math.pi / 3 * i) * r, math.sin(math.pi / 3 * i) * r) for i in range(6)]
    a = [bm.verts.new((at[0], at[1] + p, at[2] + q)) for p, q in ring]
    e = [bm.verts.new((at[0] + out, at[1] + p, at[2] + q)) for p, q in ring]
    bm.faces.new(e)
    for i in range(6):
        bm.faces.new((a[i], a[(i + 1) % 6], e[(i + 1) % 6], e[i]))
    return bm


def lamps(car, half, long, plate="1TRN·079", drop=-.215, mat="alu", steel="steel"):
    """The light bar under the back of the deck: a lamp each side with stop and tail, indicator and reversing lights in it, the number plate between them and the reflectors."""
    m, near = car.m, car.near
    y = long - .055
    bar = [(-.022, -.062), (.022, -.062), (.022, -.054), (-.014, -.054), (-.014, .054), (.022, .054), (.022, .062), (-.022, .062)] if near else [(-.022, -.062), (.022, -.062), (.022, .062), (-.022, .062)]
    extrusion(car, "lamp_bar", [(y + p, drop + q) for p, q in bar], -half + .06, half - .06, mat, along="x")
    if not car.far:
        for x in (half - .30,):
            fit.block(car, "lamp_bar_stay", (.040, .012, .100), (x, y - .012, drop + .105), mat, 0, both=True)
    mid = half - .060 - .150
    if not car.far:
        fit.block(car, "lamp_body", (.290, .030, .098), (mid, y + .012, drop), "black", .008, both=True)
    face = y + .030
    for x, wide, lamp, lens in ((.092, .080, "turnLeft", "lens_amber"), (-.004, .104, "tailLeft", "lens_red"), (-.098, .078, "reverse", "lens_clear")):
        o = k.box("lamp", (wide, .016, .080), (mid + x, face, drop), m[lens], .005 if near else 0, 2 if near else 0)
        car.add(c.lit(o, lamp), both=True)
    if near:                                                 # a stop light in the middle of the red one, and a round reflector beside the lamp
        car.add(c.lit(k.box("stop", (.060, .006, .030), (mid - .004, face + .009, drop - .018), m["lens_red"], .002, 1), "brakeLeft"), both=True)
    parts = c.number_plate((0, 0, 0), m, car.detail, plate)
    from mathutils import Matrix
    car.add([b.move(q, Matrix.Translation((0, y + .032, drop - .010)) @ Matrix.Rotation(math.pi, 4, "Z")) for q in parts])
    if near:
        fit.block(car, "plate_light", (.060, .030, .018), (0, y + .040, drop + .068), "black", .004)
        car.add(c.lit(k.box("plate_lens", (.044, .018, .004), (0, y + .042, drop + .058), m["lens_clear"], 0, 0), "plate"))


def guards(car, axle, wheel, half, r=.450, wide=.300, flap=.300):
    """Moulded guards over the back wheels, a stay to hold each, and the flaps behind them. `wheel` is how far the wheels' middles are below the deck."""
    trucks.mudguard(car, axle, -wheel, r, half - wide, half - .004, 14, 166, "black", .038, n=None)
    if car.far:
        y, z = axle + r * math.cos(math.radians(14)), -wheel + r * math.sin(math.radians(14))
        return fit.block(car, "mud_flap", (wide - .010, .010, flap + .020), (half - wide / 2 - .004, y + .004, z + .010 - flap / 2), "rubber", 0, both=True)
    for a in (40, 140):
        y, z = axle + r * math.cos(math.radians(a)), -wheel + r * math.sin(math.radians(a))
        fit.hoop(car, "guard_stay", [(half - wide * .55, y, z), (half - wide * .55, y, -.070)], .009, "frame", 0, both=True, sides=6)
    from . import chassis
    y, z = axle + r * math.cos(math.radians(14)), -wheel + r * math.sin(math.radians(14))
    chassis.mud_flap(car, half - wide / 2 - .004, y + .004, z - flap, z + .020, wide - .010)
    fit.block(car, "flap_strip", (wide - .010, .006, .030), (half - wide / 2 - .004, y + .012, z), "plated", 0, both=True)


def toolbox(car, half, y0, y1, top=-.110, tall=.400, deep=.430, mat="alu"):
    """A box under the tray ahead of the wheel: a folded body, a door with a raised edge, a pull handle with its lock, and a hinge along the top."""
    mid, long, z = (y0 + y1) / 2, y1 - y0, top - tall / 2
    fit.block(car, "toolbox", (deep, long, tall), (half - .020 - deep / 2, mid, z), mat, .006, both=True)
    if car.far:
        return
    fit.block(car, "toolbox_door", (.016, long - .030, tall - .034), (half - .014, mid, z - .002), mat, .005, both=True)
    if car.near:
        fit.block(car, "toolbox_panel", (.006, long - .110, tall - .114), (half - .006, mid, z - .002), mat, .003, both=True)
        fit.block(car, "toolbox_hinge", (.014, long - .040, .012), (half - .012, mid, top - .014), mat, .003, both=True)
    fit.block(car, "toolbox_dish", (.006, .105, .072), (half - .002, mid, z + .020), "black", .004, both=True)
    if car.near:
        fit.block(car, "toolbox_handle", (.012, .060, .026), (half + .004, mid, z + .030), "plated", .004, both=True)
        car.add(c.rod("toolbox_lock", [(half, mid, z - .002), (half + .006, mid, z - .002)], .0095, car.m["plated"], 10, 0, 0), both=True)


def alloy(car, long=SINGLE, half=HALF, head=HEAD, tall=SIDE, axle=1.25, wheel=.66, rails=.385, deep=.190, boxes=True, plate="1TRN·079", mat="alu"):
    """A whole tray in aluminium. `axle` is how far behind the headboard the back wheels are, and `wheel` how far below the deck."""
    planks(car, half - .040, .050, long - .010, mat)
    headboard(car, half, head, mat=mat)
    sides(car, half, long, tall, mat)
    works(car, half, long, rails, deep, mat)
    lamps(car, half, long, plate, mat=mat)
    guards(car, axle, wheel, half)
    if boxes and axle - .450 - .06 > .45:
        toolbox(car, half, .060, axle - .450 - .030, mat=mat)


def materials():
    """The car kit's own, with the tray's aluminium bare: dull from the mill, never polished."""
    m = finish.materials()
    m["alu"] = k.plated("alu", "#B6B9BB", .46, .10, soil=finish.SOIL)
    return m


def recipe(name, long, notes, references, sizes_from, **how):
    """What a tray's recipe file must have, by name: put it in the file's globals."""
    everything = tuple(dict.fromkeys(finish.TRIM + finish.CABIN + finish.UNDER))
    half, head, tall = how.get("half", HALF), how.get("head", HEAD), how.get("tall", SIDE)
    slab = lambda tag, x0, x1, y0, y1, z0, z1: k.collision.hull(tag, [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)])
    record = {"id": name, "class": "vehicle_part", "size_m": [round(2 * half + .038, 3), round(long + .019, 3), round(head + .090 + .851, 3)], "origin": "on top of the deck, in the middle of the front of the headboard",
              "references": list(references), "sizes_from": sizes_from, "licence": "own work", "notes": notes, "paint": {"colour": "#B6B9BB", "dust": finish.SOIL}, "joints": {}}

    def build(detail):
        car = Car(None, materials(), detail)
        alloy(car, long, **how)
        return join(car, name)
    return {"RECORD": record, "BONES": {"body": ((0, 0, 0), None)}, "SETS": [{"trim": (everything, 2048), "lamp": (finish.LAMP, 256)}, {"rest": (everything + finish.LAMP, 512)}, {"rest": (everything + finish.LAMP, 256)}],
            "HIDDEN": (), "BARE": (), "BRIGHT": (), "build": build, "after": c.lamp_strip,
            "collision": lambda: [slab("deck", -half, half, 0, long, -.20, .02), slab("headboard", -half, half, 0, .05, .02, head), slab("left", half - .03, half, .05, long, .02, tall), slab("right", -half, .03 - half, .05, long, .02, tall),
                                  slab("tail", .03 - half, half - .03, long - .03, long, .02, tall)]}
