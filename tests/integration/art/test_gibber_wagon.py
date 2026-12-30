"""The GQ's recipe against what was measured, and faults it has had before. Builds two of its parts in Blender: .venv-art/bin/python -W ignore tests/integration/art/test_gibber_wagon.py"""
import json
import os
import sys
import unittest
from unittest import mock

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
sys.path[:0] = [os.path.join(ROOT, "tools/art"), os.path.join(ROOT, "assets/source/vehicles/gibber_wagon")]
try:
    import factory as k
    from factory import carparts as c
except ImportError:
    raise unittest.SkipTest("needs Blender's Python: .venv-art/bin/python")
import finish  # noqa: E402
import shell as s  # noqa: E402
import trim  # noqa: E402

MEASURED = json.load(open(os.path.join(ROOT, "design/art/measured/gq-wagon.json")))


class GibberWagon(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        k.start()
        with mock.patch.object(k, "beam", wraps=k.beam) as painted:
            m = finish.materials()
        cls.painted = painted.call_args.args[1]
        panels, outline = s.shell(m, 1)
        cls.parts = [p for ps in panels.values() for p in ps] + [p for _, p in trim.outside(m, outline, 1)]

    def made_of(self, name):
        """The corners, on the finished car, of every left-hand face with this material."""
        out = []
        for o in self.parts:
            slots = {i for i, x in enumerate(o.data.materials) if x and x.name.split(".")[0] == name}
            out += [s.tipped(tuple(o.data.vertices[v].co)) for f in o.data.polygons if f.material_index in slots for v in f.vertices]
        return [p for p in out if p[0] > 0]

    def test_what_is_painted_on_the_lamps_comes_down_with_the_body(self):
        lamp = self.made_of("beam")
        middle = [(min(p[i] for p in lamp) + max(p[i] for p in lamp)) / 2 for i in (0, 2)]
        for got, want in zip(self.painted, middle):
            self.assertAlmostEqual(got, want, delta=.002)
        front = [p for p in self.made_of("lens_amber") if p[1] < -1.9]
        self.assertAlmostEqual((finish.AMBER[0][0] + finish.AMBER[-1][0]) / 2, (min(p[2] for p in front) + max(p[2] for p in front)) / 2, delta=.008)

    def lamps_of(self, parts, name):
        """Which lamps light the faces of this material, on the car's left and on its right."""
        out = {True: set(), False: set()}
        for o in parts:
            slots, marks = {i for i, x in enumerate(o.data.materials) if x and x.name.split(".")[0] == name}, o.data.attributes.get(c.LAMP)
            for f in o.data.polygons:
                if f.material_index in slots:
                    out[f.center.x > 0].add(c.LAMPS[marks.data[f.index].value - 1] if marks else None)
        return out

    def test_the_clear_lenses_are_not_on_the_tail_lamps(self):
        front = [o for o in self.parts if o.data.vertices and o.data.vertices[0].co.y < 0]
        self.assertEqual(self.lamps_of(front, "lens_clear"), {True: {"parkLeft"}, False: {"parkRight"}})
        near = [p for _, p in trim.tail(finish.materials(), s.Outline(0), 0)]
        self.assertEqual(self.lamps_of(near, "lens_clear")[True], {"plate"})

    def test_the_gutter_is_as_high_as_it_was_measured(self):
        lip = [v.co for o in self.parts if o.name.split(".")[0] == "gutter" for v in o.data.vertices if v.co.x > 0]
        stations = sorted({round(p.y, 3) for p in lip})
        low = []
        for y in stations:
            here = [p for p in lip if abs(p.y - y) < .002]
            low.append((y, min(p.z for p in here if p.x > max(q.x for q in here) - .002)))
        for y, z in MEASURED["gutter"]["under"]:
            (y0, z0), (y1, z1) = next((p, q) for p, q in zip(low, low[1:]) if p[0] <= y <= q[0])
            self.assertAlmostEqual(z0 + (z1 - z0) * (y - y0) / (y1 - y0), z, delta=MEASURED["gutter"]["within"], msg="at y = %g" % y)

    def test_everything_painted_wears_the_same_lacquer(self):
        self.assertEqual({finish.materials()[n].get("coat") is not None for n in finish.PAINTED}, {True})

    def test_the_sill_stops_over_the_side_step_where_it_was_measured(self):
        sills = [o for o in self.parts if o.name.split(".")[0] == "sill"]
        self.assertEqual(len(sills), 2)
        for o in sills:
            face = [v.co for v in o.data.vertices if abs(v.co.x) > .79]
            self.assertAlmostEqual(min(p.z for p in face), MEASURED["sill"]["foot"], delta=MEASURED["sill"]["within"])

    def test_the_front_door_hangs_as_it_was_measured(self):
        want, o = MEASURED["front_door"], s.Outline(0)
        for v in (.75, .90):
            across = lambda ring: sorted(p.x + (q.x - p.x) * (v - p.y) / (q.y - p.y) for p, q in zip(ring, ring[1:] + ring[:1]) if (p.y > v) != (q.y > v))
            guard, front, rear = (across(ring) for ring in (o.guard, o.front_door, o.rear_door))
            self.assertAlmostEqual(rear[0] - front[-1], want["gap_behind"], delta=.0003)
            self.assertAlmostEqual(front[0] - max(u for u in guard if u < front[0]), want["gap_ahead"], delta=.0003)
            self.assertAlmostEqual(s.front_frame(front[-1], v)[0] - s.rear_frame(rear[0], v)[0], want["proud"], delta=.0004)
        self.assertAlmostEqual(s.front_frame(-.4, .9)[0], s.side(-.4, .9)[0], delta=1e-6)      # and nowhere else

    def test_the_back_corner_covers_the_roof_it_runs_into(self):
        """Where the two lie level they show through each other in torn patches."""
        for part in (.50, .55, .62, .69, .77, .90):
            for t in (.35, .45, .55, .65, .75):
                x, y, z = s.corner(s.TURN + s.ROUND * part, s.HEAD + s.CORNER_UP * t)
                self.assertGreater(z - s.roof_at(x, y)[2], .0025, (part, t))

    def test_the_roof_and_what_runs_into_it_are_shaded_as_one_pressing(self):
        seen = 0
        for o in self.parts:
            if o.name.split(".")[0] not in ("quarter", "pillar", "header"):
                continue
            face = o.data.attributes[s.b.FACING].data
            for loop in o.data.loops:
                x, y, z = o.data.vertices[loop.vertex_index].co
                if x > 0 and s.HEAD + .02 < z and y < s.ROOF_BACK - .004 and x < s.roof(s.ROOF_HALF, y)[0] and abs(z - s.roof_at(x, y)[2]) < .002:
                    u, v = s.roof_spot(x, y)
                    if u > s.ROOF_HALF - .01:
                        continue
                    p, q, r = (k.Vector(s.roof(*c)) for c in ((u, v), (u - 1e-4, v), (u, v + 1e-4)))
                    self.assertGreater(k.Vector(face[loop.index].vector).dot((r - p).cross(q - p).normalized()), .99, (o.name, x, y, z))
                    seen += 1
        self.assertGreater(seen, 10)


if __name__ == "__main__":
    unittest.main()
