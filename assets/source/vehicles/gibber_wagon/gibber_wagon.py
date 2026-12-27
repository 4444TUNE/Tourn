"""The Gibber Wagon: an early-90s boxy touring wagon, right-hand drive, with a cabin, an engine bay, a chassis and everything that moves.

The work is split up:  shell  the painted panels     trim   glass, lamps, bars, mirrors     cabin  dash, seats, door cards
                       under  chassis and engine     finish  materials and texture sets

Axes: x to the car's left, y backwards, z up; zero is on the ground, half way between the axles. The game turns that into x left, y up, z forward.
Its wheels are a separate asset, so any set can go on it.
"""
import math

import cabin
import finish
import shell
import trim
import under

import factory as k
from factory import bodywork as b
from factory import carparts as c
from factory import collision as col

HUB = shell.TYRE
BONES = {
    "body": ((0, 0, 0), None),
    "door_front_l": ((.862, shell.Outline(2).door_front, .90), "body"), "door_front_r": ((-.862, shell.Outline(2).door_front, .90), "body"),
    "door_rear_l": ((.866, shell.Outline(2).pillar, .90), "body"), "door_rear_r": ((-.866, shell.Outline(2).pillar, .90), "body"),
    "bonnet": ((0, shell.BONNET_BACK, 1.170), "body"), "tailgate": ((0, 2.310, .549), "body"), "hatch": ((0, 2.205, 1.790), "body"),
    "steering_wheel": (cabin.WHEEL_AT, "body"),
    "needle_speed": ((cabin.GAUGES["speed"][0], cabin.GAUGE_Y, cabin.GAUGE_Z), "body"), "needle_revs": ((cabin.GAUGES["revs"][0], cabin.GAUGE_Y, cabin.GAUGE_Z), "body"),
    "axle_front": ((0, -shell.AXLE, HUB), "body"), "axle_rear": ((0, shell.AXLE, HUB), "body"),
}
LIDS = ("door_front_l", "door_front_r", "door_rear_l", "door_rear_r", "bonnet", "tailgate", "hatch")
SHUT = ("cabin",)                                             # shaded with everything closed; the rest is shaded open, so a shut line is not a black hole
BARE = ("mirror",)
SETS = finish.SETS
EYES = ((cabin.DRIVER, 0, 1.60), (-cabin.DRIVER, 0, 1.55), (0, -.35, 1.20), (0, .60, 1.50), (-.50, .75, 1.45), (.50, .75, 1.45), (0, 1.70, 1.40), (cabin.DRIVER, -.55, .90))   # seats, footwell and cargo space: nothing here may be a hole


def lean(degrees):
    """The way a tilted face points into the car, seen from the driver's seat, in the game's axes. Turning about it is clockwise to the driver."""
    a = math.radians(degrees)
    return [0, round(-math.sin(a), 4), round(math.cos(a), 4)]


def swing(axis, degrees):
    return {"axis": axis, "open": degrees}


JOINTS = {
    "door_front_l": swing([0, 1, 0], -66), "door_front_r": swing([0, 1, 0], 66), "door_rear_l": swing([0, 1, 0], -68), "door_rear_r": swing([0, 1, 0], 68),
    "bonnet": swing([1, 0, 0], -52), "tailgate": swing([1, 0, 0], -90), "hatch": swing([1, 0, 0], 82),
    "steering_wheel": {"axis": lean(cabin.COLUMN)},
    "needle_speed": {"axis": lean(cabin.GAUGE_LEAN), "from": -130, "to": 130, "top": 180}, "needle_revs": {"axis": lean(cabin.GAUGE_LEAN), "from": -130, "to": 130, "top": 6000},
}

RECORD = {
    "id": "gibber_wagon",
    "class": "hero_vehicle",
    "size_m": [2.246, 1.784, 4.883],                          # over the mirrors, from the mud flaps to the tip of the aerial, bar to tow tongue; no wheels
    "origin": "half way between the axles, on the ground",
    "references": ["wagon-photo-front", "wagon-photo-side", "wagon-photo-dash", "headlamp-seven-inch", "plates-wa"],
    "sizes_from": "No drawing: length, width, height, wheelbase and track are the game's own figures (vehicles.json, gibber). Lamp size is the 7 inch sealed beam's, plate size the state's; "
                  "every panel, the grille, lamps' surrounds and dash are our own design",
    "licence": "own work",
    "notes": "Fictional early-90s touring wagon, our own design. Right-hand drive, km/h. No wheels: they are their own asset. Moving parts are bones; see joints.",
    "paint": {"colour": finish.PAINT, "dust": finish.SOIL},
    "joints": JOINTS,
}


def build(detail):
    m = finish.materials()
    panels, o = shell.shell(m, detail)
    parts = [(bone, p) for bone, ps in panels.items() for p in ps] + trim.outside(m, o, detail) + cabin.inside(m, o, detail) + under.beneath(m, o, detail)
    out = []
    for bone, p in parts:
        if bone:                                             # springs and shafts come tied to two bones already
            b.bind(p, bone)
        out += [p, b.other_side(p)] if (bone or "").endswith("_l") else [p]
    return k.join(out, "gibber_wagon")


def after(o):
    """A second texture layout that says which lamp each face is, so one small strip of colours in the game lights them all."""
    c.lamp_strip(o)


def collision():
    """Bonnet end, cabin, load space, glasshouse, bars and chassis: plain lumps."""
    def slab(name, x0, x1, y0, y1, z0, z1, top=None, draw=0.0):
        """A box whose top may be narrower by `draw` and run over a different length."""
        t = top or (y0, y1)
        return col.hull(name, [(x, y, z0) for x in (x0, x1) for y in (y0, y1)] + [(x, y, z1) for x in (x0 + draw, x1 - draw) for y in t])
    return [
        slab("nose", -.87, .87, -2.20, -.95, .60, 1.10), slab("bonnet", -.84, .84, -2.16, -.85, 1.10, 1.19), slab("middle", -.90, .90, -1.02, 1.02, .46, 1.24), slab("tail", -.88, .88, 1.02, 2.33, .54, 1.24),
        slab("glasshouse", -.86, .86, -.90, 2.30, 1.24, 1.80, (-.48, 2.20), .08), slab("roof", -.77, .77, -.47, 2.18, 1.80, 1.87, (-.20, 2.02), .12),
        slab("bar_front", -.93, .93, -2.40, -2.12, .50, .72), slab("bar_rear", -.90, .90, 2.20, 2.42, .50, .68), slab("chassis", -.48, .48, -1.95, 2.20, .33, .60),
    ]
