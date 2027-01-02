"""Measuring a car from photographs: a make-believe car, photographed by cameras we know, has to come back the size it was."""
import os
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
sys.path[:0] = [os.path.join(ROOT, "tools/art/measure"), os.path.join(ROOT, "tools/art/carkit")]
try:
    import numpy as np
    import photofit
    import pick
    import sight
    import trace as tracing
except ImportError:
    np = None

CAR = {"hub_front": (.80, -1.48, .39), "hub_rear": (.80, 1.48, .39), "lamp": (.55, -2.1, .90), "bonnet": (.70, -2.0, 1.05), "screen_foot": (.70, -.85, 1.20), "screen_top": (.62, -.35, 1.70),
       "door_foot": (.83, .15, .48), "door_belt": (.80, .15, 1.18), "roof_back": (.60, 2.1, 1.74), "tail_foot": (.80, 2.35, .70), "tail_belt": (.74, 2.3, 1.18), "badge": (0.0, -2.12, .90)}
SIZE = (1600, 1067)
SHOTS = {"front_left": ("left", (4.0, -6.0, 1.6), 1900), "rear_left": ("left", (4.5, 5.5, 1.5), 1750), "front_right": ("right", (-4.2, -5.6, 1.7), 2000)}


def sighted():
    """The car as the solver is given it: picks from each photograph, two published sizes, and guesses that are a hand's width out."""
    rng = np.random.default_rng(7)
    data = {"photos": {}, "points": {n: [p[0] and p[0] + d[0], p[1] + d[1], p[2] + d[2]] for (n, p), d in zip(CAR.items(), rng.uniform(-.12, .12, (len(CAR), 3)))}, "centre": ["badge"],
            "known": [{"points": ["hub_front", "hub_rear"], "axis": "y", "value": 2.96, "sigma": .003}, {"point": "hub_front", "axis": "z", "value": .39, "sigma": .003},
                      {"point": "hub_rear", "axis": "z", "value": .39, "sigma": .003}, {"point": "hub_front", "axis": "y", "value": -1.48, "sigma": .003}, {"point": "hub_front", "axis": "x", "value": .80, "sigma": .003}]}
    for key, (near, place, focal) in SHOTS.items():
        cam = np.r_[photofit.untwist(photofit.aim(np.array(place), [0, 0, .9])), place, np.log(focal), SIZE[0] / 2, SIZE[1] / 2, 0.0]
        picks = {}
        for name, p in CAR.items():
            for far in (False, True) if name in ("lamp", "bonnet", "screen_top") else (False,):
                side = -1 if (near == "right") != far else 1
                u, v = photofit.project(cam, [(side * p[0], p[1], p[2])])[0]
                picks[("far:" if far else "") + name] = [u, v]
        data["photos"][key] = {"size": SIZE, "near": near, "from": [x + d for x, d in zip(place, (.5, -.4, .2))], "focal": focal * 1.15, "points": picks}
    return data


@unittest.skipIf(np is None, "needs numpy")
class PhotoFit(unittest.TestCase):
    def test_a_turn_survives_the_round_trip(self):
        r = np.array([.3, -1.1, .4])
        self.assertTrue(np.allclose(photofit.untwist(photofit.turn(r)), r))

    def test_a_point_to_the_cameras_right_and_below_lands_right_of_and_below_the_middle(self):
        cam = np.r_[photofit.untwist(photofit.aim(np.array([0, -5.0, 1.0]), [0, 0, 1.0])), 0, -5.0, 1.0, np.log(1000), 800, 500, 0]
        (u, v), = photofit.project(cam, [(1.0, 0, .5)])
        self.assertAlmostEqual(u, 1000, 6)
        self.assertAlmostEqual(v, 600, 6)

    def test_the_car_comes_back_the_size_it_was_from_either_side(self):
        f = photofit.fit(sighted())
        off = {n: 1000 * np.abs(f.xyz[f.index[n]] - p).max() for n, p in CAR.items()}
        self.assertLess(max(off.values()), 3, off)
        self.assertLess(f.errors().max(), .3)
        for i, (_, place, focal) in enumerate(SHOTS.values()):
            self.assertLess(np.linalg.norm(f.cams[i, 3:6] - place), .05)
            self.assertAlmostEqual(np.exp(f.cams[i, 6]) / focal, 1, 2)

    def test_one_bad_pick_is_named_and_does_not_bend_the_car(self):
        data = sighted()
        data["photos"]["front_left"]["points"]["screen_top"][0] += 60
        f = photofit.fit(data)
        self.assertEqual(f.names[f.p[int(np.argmax(f.errors()))]], "screen_top")
        off = {n: 1000 * np.abs(f.xyz[f.index[n]] - p).max() for n, p in CAR.items()}
        self.assertLess(off.pop("screen_top"), 40)
        self.assertLess(max(off.values()), 15, off)


@unittest.skipIf(np is None, "needs numpy")
class Sight(unittest.TestCase):
    """One more point, from cameras that are already known, one of them with a bent lens."""
    CAMS = [np.r_[photofit.untwist(photofit.aim(np.array(place), [0, 0, .9])), place, np.log(focal), 790, 540, bend] for place, focal, bend in (((4.0, 6.0, 1.6), 1900, -.08), ((-4.2, 5.6, 1.7), 2000, .03))] if np else []
    P = np.array([.63, 2.47, .54])

    def lines(self, shift=0.0):
        """The left of the car in the first photograph, its right in the second."""
        u, v = photofit.project(self.CAMS[0], [self.P])[0]
        s, w = photofit.project(self.CAMS[1], [self.P * (-1, 1, 1)])[0]
        return [sight.sight(self.CAMS[0], u + shift, v), sight.sight(self.CAMS[1], s, w, across=True)]

    def test_two_picks_from_opposite_sides_find_the_point(self):
        p, miss = sight.meet(self.lines())
        self.assertLess(np.abs(p - self.P).max(), 1e-6)
        self.assertLess(max(miss), 1e-6)

    def test_a_careless_pick_shows_as_a_miss(self):
        off, _ = sight.meet(self.lines(shift=12))
        self.assertGreater(np.linalg.norm(off - self.P), .01)
        steep = [sight.sight(self.CAMS[0], *(photofit.project(self.CAMS[0], [self.P])[0] + (0, 12))), self.lines()[1]]
        self.assertGreater(max(sight.meet(steep)[1]), .008)

    def test_one_pick_on_a_known_plane_is_enough(self):
        for axis, value in zip("xyz", self.P):
            self.assertLess(np.abs(sight.cut(self.lines()[0], axis, value) - self.P).max(), 1e-6, axis)

    def test_the_rake_is_taken_out(self):
        got = sight.cut(self.lines()[0], "y", self.P[1], rake=.0155)
        self.assertAlmostEqual(got[2], self.P[2] - .0155 * self.P[1], 6)


@unittest.skipIf(np is None, "needs numpy")
class Tracing(unittest.TestCase):
    """An edge picked on a photograph comes back as its place on the car's body."""

    def test_a_place_on_each_face_comes_home_through_a_camera(self):
        import hull as shapes
        h = shapes.Hull(sides=[(-2, [(.4, .8), (1.0, .84), (1.7, .7)]), (2, [(.4, .8), (1.0, .84), (1.7, .7)])], line=[(-2.1, 1.0), (-1, 1.1), None, (-.6, 1.6), (2.1, 1.65)], crown=[(-2, .03), (2, .03)],
                        nose=[(.4, -2.1), (1.1, -2.05)], nose_bow=[(.4, .04), (1.1, .04)], tail=[(.4, 2.1), (1.7, 2.05)], tail_bow=[(.4, .04), (1.7, .04)], corners={})
        place = np.array([5.0, -6.0, 2.2])
        cam = np.r_[photofit.untwist(photofit.aim(place, [0, 0, .9])), place, np.log(2400), 960, 600, .01]
        for kind, a, b, at in (("S", .3, .8, h.side), ("S", 1.2, 1.3, h.side), ("F", .3, .8, h.front), ("T", .3, -1.5, h.top)):
            uv, = photofit.project(cam, [at(a, b)])
            hit, off = tracing.strike(h, sight.sight(cam, *uv))
            got = tracing.place(h, hit)
            self.assertEqual(got[0], kind)
            self.assertLess(max(abs(got[1] - a), abs(got[2] - b)), .002, got)
            self.assertEqual(off, 0.0)

    def test_a_line_drawn_beside_an_edge_is_moved_onto_it(self):
        a = np.zeros((80, 120, 3))
        a[:, 60:] = 200
        got, steep = pick.snap(a, [(56.0, 20.0), (57.0, 40.0), (63.0, 60.0)], 8)
        self.assertLess(np.abs(got[:, 0] - 59.5).max(), 1.1, got)
        self.assertTrue((steep > 100).all())


if __name__ == "__main__":
    unittest.main()
