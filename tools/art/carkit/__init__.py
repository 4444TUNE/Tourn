"""One kit for every car after the first: a body shape worked out from measurements, and the parts cut from it or stood on it.

    hull      the shape itself, and flat maps of it to cut panels from
    car       panels, glass, lamps, hollows; places written the way they are read off photographs
    fittings  mirrors, handles, wipers, plates, wheel arches, floor, axles, pipes
    cabin     linings, dash, dials, seats: the plain sort
    opening   doors, bonnets and tailgates that swing, with their shells, trim, jambs and seals
    engines   engines and everything round them under a bonnet
    chassis   ladder frames, live axles and wishbones, shafts, gearboxes, exhausts, tanks
    inside    whole cabins for cars whose doors open
    wheels    wheels and tyres from a short description
    trucks    upright cabs, chassis, decks, tanks, mudguards
    bikes     motorbikes: lofted tanks and seats, plastics, forks, engines, bars
    finish    materials and texture sets
"""
import math  # noqa: F401

import factory as k  # noqa: F401
from factory import bodywork as b  # noqa: F401
from factory import carparts as c  # noqa: F401
from mathutils import Matrix, Vector  # noqa: F401

from . import bikes, cabin, chassis, engines, finish, fittings, hull, inside, modern, opening, trucks  # noqa: F401
from .car import GAP, B, Car, E, F, S, T, arch, cap, facing, fair, join, mirror, outward, soft_box, upward  # noqa: F401
from .hull import Hull, fold, lip, ridge  # noqa: F401
from .recipe import body_lumps, recipe  # noqa: F401
