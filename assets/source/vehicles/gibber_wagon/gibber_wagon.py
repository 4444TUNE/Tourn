"""The Gibber Wagon: a 1989 Nissan Patrol GQ (Y60) ST long wagon, right-hand drive, with a cabin, an engine bay, a chassis and everything that moves.

The outside is a replica: every edge is fitted to photographs of real cars through solved cameras and to published sizes (design/art/measured/README.md).
The maker's name and badges are left off until there is a licence; trim.BADGES keeps their places.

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

HUB, AT = shell.HUB, shell.tipped                             # bones belong to the car as it stands, so their places are tipped with it
BONES = {
    "body": ((0, 0, 0), None),
    "door_front_l": (AT((.806, shell.Outline(2).door_front + .012, .90)), "body"), "door_front_r": (AT((-.806, shell.Outline(2).door_front + .012, .90)), "body"),
    "door_rear_l": (AT((.812, shell.Outline(2).pillar + .012, .90)), "body"), "door_rear_r": (AT((-.812, shell.Outline(2).pillar + .012, .90)), "body"),
    "bonnet": (AT((0, shell.BONNET_BACK + .015, 1.262)), "body"), "barn_left": (AT((.704, 2.350, .95)), "body"), "barn_right": (AT((-.704, 2.350, .95)), "body"),
    "steering_wheel": (AT(cabin.WHEEL_AT), "body"),
    "needle_speed": (AT((cabin.GAUGES["speed"][0], cabin.GAUGE_Y, cabin.GAUGE_Z)), "body"), "needle_revs": (AT((cabin.GAUGES["revs"][0], cabin.GAUGE_Y, cabin.GAUGE_Z)), "body"),
    "axle_front": ((0, -shell.AXLE, HUB), "body"), "axle_rear": ((0, shell.AXLE, HUB), "body"),
}
LIDS = ("door_front_l", "door_front_r", "door_rear_l", "door_rear_r", "bonnet", "barn_left", "barn_right")
SHUT = ("cabin",)                                             # shaded with everything closed; the rest is shaded open, so a jamb is not a black hole
SEAMS = ("paint",)                                            # but the walls of its shut lines are dark: in the photos every gap is a black line
BARE = ("mirror", "paint_cup", "paint_shade")
BRIGHT = ("alu", "step", "nose", "rib")                                      # bare metal that throws the sky back up at the paint round it: the sills over the side steps are as light as the doors (st1, st2)
SETS = finish.SETS
HIDDEN = finish.HIDDEN
EYES = tuple(AT(p) for p in ((cabin.DRIVER, 0, 1.48), (-cabin.DRIVER, 0, 1.44), (0, -.35, 1.15), (0, .60, 1.42), (-.45, .75, 1.38), (.45, .75, 1.38), (0, 1.70, 1.30), (cabin.DRIVER, -.55, .88)))   # seats, footwell and cargo space: nothing here may be a hole


def lean(degrees):
    """The way a tilted face points into the car, seen from the driver's seat, in the game's axes. Turning about it is clockwise to the driver."""
    a = math.radians(degrees)
    return [0, round(-math.sin(a), 4), round(math.cos(a), 4)]


def swing(axis, degrees):
    return {"axis": axis, "open": degrees}


JOINTS = {
    "door_front_l": swing([0, 1, 0], -66), "door_front_r": swing([0, 1, 0], 66), "door_rear_l": swing([0, 1, 0], -68), "door_rear_r": swing([0, 1, 0], 68),
    "bonnet": swing([1, 0, 0], -52), "barn_left": swing([0, 1, 0], -105), "barn_right": swing([0, 1, 0], 100),
    "steering_wheel": {"axis": lean(cabin.COLUMN)},
    "needle_speed": {"axis": lean(cabin.GAUGE_LEAN), "from": -130, "to": 130, "top": 180}, "needle_revs": {"axis": lean(cabin.GAUGE_LEAN), "from": -130, "to": 130, "top": 6000},
}

RECORD = {
    "id": "gibber_wagon",
    "class": "hero_vehicle",
    "size_m": [1.958, 1.586, 4.821],                          # over the mirrors, from the mud flaps to the roof, front bumper to spare wheel cover; no wheels
    "origin": "half way between the axles, on the ground",
    "references": ["gq-st-front", "gq-st-rear", "gq-dx-front", "gq-dx-rear", "gq-red-front", "gq-red-rear", "headlamp-seven-inch", "plates-wa"],
    "sizes_from": "The real car: wheelbase, tracks, length, width and height as published for the 1989-96 Patrol GQ wagon with flares; every outside edge from photographs measured through solved cameras "
                  "(design/art/measured). The dash's layout, door cards, seat pattern and engine bay are not measured yet",
    "licence": "own work",
    "notes": "Replica of a 1989 Nissan Patrol GQ (Y60) ST long wagon, without the maker's name or badges. Right-hand drive, km/h. No wheels: they are their own asset. Moving parts are bones; see joints.",
    "paint": {"colour": finish.PAINT, "upper": finish.UPPER, "dust": finish.SOIL},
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
    return shell.tip(k.join(out, "gibber_wagon"))


def after(o):
    """A second texture layout that says which lamp each face is, so one small strip of colours in the game lights them all."""
    c.lamp_strip(o)


def collision():
    """Nose, bonnet, cabin, load space, glasshouse, bars and chassis: plain lumps, tipped like the rest."""
    def slab(name, x0, x1, y0, y1, z0, z1, top=None, draw=0.0):
        """A box whose top may be narrower by `draw` and run over a different length."""
        t = top or (y0, y1)
        return col.hull(name, [AT((x, y, z0)) for x in (x0, x1) for y in (y0, y1)] + [AT((x, y, z1)) for x in (x0 + draw, x1 - draw) for y in t])
    return [
        slab("nose", -.84, .84, -2.15, -.95, .62, 1.10), slab("bonnet", -.80, .80, -2.12, -.85, 1.10, 1.27, (-1.90, -.85), .10), slab("middle", -.85, .85, -1.02, 1.02, .46, 1.18), slab("tail", -.87, .87, 1.02, 2.37, .56, 1.18),
        slab("glasshouse", -.77, .77, -.85, 2.31, 1.18, 1.68, (-.43, 2.15), .09), slab("roof", -.68, .68, -.43, 2.16, 1.68, 1.765, (-.20, 1.95), .12),
        slab("bar_front", -.90, .90, -2.30, -2.05, .50, .71), slab("bar_rear", -.86, .86, 2.30, 2.51, .45, .67), slab("chassis", -.46, .46, -1.95, 2.20, .33, .60), slab("spare", -.64, .14, 2.36, 2.60, .68, 1.44),
    ]
