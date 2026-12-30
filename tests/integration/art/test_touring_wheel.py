"""The GQ's tyre and faults its tread has had. Builds it in Blender: .venv-art/bin/python -W ignore tests/integration/art/test_touring_wheel.py"""
import math
import os
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
sys.path[:0] = [os.path.join(ROOT, "tools/art"), os.path.join(ROOT, "assets/source/vehicles/touring_wheel")]
try:
    import factory as k
except ImportError:
    raise unittest.SkipTest("needs Blender's Python: .venv-art/bin/python")
import touring_wheel as w  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402


class TouringWheel(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        k.start()
        rubber = k.painted("rubber", "#333333", .8, 0)
        parts = [w.carcass(rubber, "hi"), *w.tread(rubber, "hi")]
        cls.trees = [BVHTree.FromPolygons([v.co[:] for v in o.data.vertices], [p.vertices[:] for p in o.data.polygons]) for o in parts]

    def deep(self, u, v):
        """How far under the tread's surface the first rubber is, u across and v round the tyre."""
        up = Vector((0, math.sin(v / w.R), math.cos(v / w.R)))
        hits = [t.ray_cast(Vector((u, 0, 0)) + up * .42, -up, .1)[3] for t in self.trees]
        return min(h for h in hits if h is not None) - (.42 - w.CROWN(abs(u)))

    def test_every_block_has_its_four_thin_slits(self):
        """They were once listed the wrong way round, so the outline crossed itself and every slit was filled in."""
        long = 2 * math.pi * w.R / w.PITCH
        for q, (c, start) in enumerate(w.ROWS):
            for u, t in ((c + .0110, .676), (c + .0110, .963), (c - .0110, .705), (c - .0110, .405)):
                with self.subTest(row=q, at=(round(u, 4), t)):
                    self.assertGreater(self.deep(u, -(start + t) * long), .005)
                    self.assertLess(self.deep(u, -(start + t) * long + .003), .0005)      # and there is rubber beside it

    def test_the_bake_can_see_to_the_bottom_of_every_cut(self):
        """It looks 8 mm in. Past that it paints plain rubber, as if there were no cut."""
        for i in range(400):
            self.assertLess(self.deep(-.098 + .196 * (i % 20) / 19, .04 * (i // 20) / 20), .0078)


if __name__ == "__main__":
    unittest.main()
