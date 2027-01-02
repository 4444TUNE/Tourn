"""What the builder wants to know about a car besides its shape: its record, its bones, its textures and the lumps it bumps into things with."""
import math

from factory import carparts as c
from factory import collision as col

from . import finish
from .cabin import joints

BODY = ((0, 0, 0), None)


def recipe(name, build, hull, size, notes, sizes_from, references, colour, axles, hub, dash=None, eyes=(), bones=None, more_joints=None, sets=None, lumps=None, low=.24, dust=finish.SOIL, origin="half way between the axles, on the ground", kind="road_vehicle", vehicle=True, opens=()):
    """Everything a recipe file must have, by name: put it in the file's globals.

    axles   where each axle is along the car, front first: the second and any more ride as axle_rear (and axle_rear_2)
    dash    (steering wheel's place, its dials' places, column angle, top speed, revs), or None for a bike
    lumps   lines across the car at which its collision shape is cut: each stretch between two is one plain lump
    opens   what swings: (bone, its hinge (x, y, z), "up" for an upright hinge or "flat" for one across the car, degrees to open). A bone ending in _l gets its twin on the right. What opens is
            shaded open, so a door's edge is not a black hole, but the walls of its shut lines go dark
    """
    joint = ["axle_front", "axle_rear", "axle_rear_2"]
    have = {"body": BODY, **{j: ((0, y, hub if not isinstance(hub, (list, tuple)) else hub[i]), "body") for i, (j, y) in enumerate(zip(joint, axles))}}
    moving = {}
    if dash:
        wheel, dials, column, top, revs = dash
        have["steering_wheel"] = (wheel, "body")
        have.update({"needle_" + n: (at, "body") for n, at in dials.items()})
        moving = joints(column, top, revs)
    lids = []
    for bone, (x, y, z), way, turn in opens:
        axis = [0, 1, 0] if way == "up" else [1, 0, 0]
        for name, side in ((bone, 1), (bone[:-2] + "_r", -1)) if bone.endswith("_l") else ((bone, 1),):
            have[name] = ((side * x, y, z), "body")
            moving[name] = {"axis": axis, "open": turn * (side if way == "up" else 1)}
            lids.append(name)
    have.update(bones or {})
    record = {"id": name, "class": kind, "size_m": size, "origin": origin, "references": list(references), "sizes_from": sizes_from, "licence": "own work", "notes": notes,
              "paint": {"colour": colour, "dust": dust}, "joints": {**moving, **(more_joints or {})}}
    return {"RECORD": record, "BONES": have, "SETS": sets or finish.sets(), "HIDDEN": finish.UNDER, "EYES": tuple(eyes), "SHUT": ("cabin",), "SEAMS": ("paint",) if lids else (), "BARE": ("mirror",), "BRIGHT": (), "LIDS": tuple(lids),
            "build": build, "after": c.lamp_strip, "collision": lambda: lumps() if callable(lumps) else body_lumps(hull, lumps, low)}


def body_lumps(hull, cuts=None, low=.24, name="lump"):
    """The car's own shape as a row of plain lumps, cut across at `cuts`."""
    a, b = hull.start + .02, hull.end - .02
    cuts = [a, *(cuts or [a + (b - a) * i / 6 for i in range(1, 6)]), b]
    out = []
    for i, (p, q) in enumerate(zip(cuts, cuts[1:])):
        points = []
        for y in (p, (p + q) / 2, q):
            top = hull.top(0, y)[2]
            for z in (low, low + (top - low) * .35, low + (top - low) * .62, low + (top - low) * .86):
                x = max(.25, hull.side(y, z)[0] - .01)
                points += [(x, y, z), (-x, y, z)]
            wide = max(.2, hull.side(y, top - .09)[0] * .8)
            points += [(s * wide, y, hull.top(wide, y)[2]) for s in (1, -1)] + [(0, y, top)]
        out.append(col.hull("%s_%d" % (name, i), points))
    return out
