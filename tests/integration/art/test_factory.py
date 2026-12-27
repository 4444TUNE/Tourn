"""Every tool in the Blender factory does what it says, in the real Blender. Run: .venv-art/bin/python -m unittest discover -s tests/integration/art

With any other Python, one test starts the pinned Blender and runs all of these in it.
"""
import math
import os
import subprocess
import sys
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
sys.path.insert(0, os.path.join(ROOT, "tools/art"))
try:
    import factory as k
    import bpy
    import numpy as np
    from factory import asset, bake, collision, export, lod, mesh, uv
except ImportError:
    k = None


@unittest.skipIf(k, "already in Blender")
class Outside(unittest.TestCase):
    def test_all_of_these_in_the_pinned_blender(self):
        import make
        p = subprocess.run([make.blender(), "-W", "ignore", os.path.abspath(__file__)], capture_output=True, text=True)
        self.assertEqual(p.returncode, 0, p.stdout[-1500:] + p.stderr[-3000:])


def bounds(o):
    return [f(v.co[i] for v in o.data.vertices) for f in (min, max) for i in range(3)]


@unittest.skipUnless(k, "needs Blender")
class Factory(unittest.TestCase):
    def setUp(self):
        k.start()
        self.m = k.painted("m", "#888888")

    def close(self, a, b, tol=0.001):
        self.assertTrue(all(abs(x - y) <= tol for x, y in zip(a, b)), "%s is not %s" % (a, b))

    def sound(self, o, open_ends=0):
        f = mesh.faults(o)
        self.assertEqual((f["loose"], f["empty"], f["crowded"], f["inside_out"], f["open"]), (0, 0, 0, 0, open_ends), o.name)

    # shapes -----------------------------------------------------------------------------------------------------------
    def test_shapes_are_closed_the_right_size_and_the_right_way_out(self):
        sq = [(-.1, -.1), (.1, -.1), (.1, .1), (-.1, .1)]
        made = {"box": (k.box("b", (1, .5, .2), (0, 0, .1), self.m, .01, 2), [-.5, -.25, 0, .5, .25, .2]),
                "plate": (k.plate("p", sq, .01, self.m, 0, .002, 1), [-.1, 0, -.1, .1, .01, .1]),
                "lathe": (k.lathe("l", [(0, 0), (.2, 0), (.2, 1), (0, 1)], 32, self.m), [-.2, -.2, 0, .2, .2, 1]),
                "ring": (k.ring("r", sq, [(x / 2, y / 2) for x, y in sq], .01, self.m), [-.1, 0, -.1, .1, .01, .1]),
                "sweep": (k.sweep("s", sq, [(0, 0, 0), (0, 0, 1), (0, 0, 2)], self.m), [-.1, -.1, 0, .1, .1, 2]),
                "loft": (k.loft("f", [[(x * w, y * w, z) for x, y in sq] for z, w in ((0, 1), (1, 2), (2, 1))], self.m), [-.2, -.2, 0, .2, .2, 2]),
                "bolt": (k.wire("w", [[(0, 0, 0), (0, 0, 1)]], .01, self.m, 12), [-.01, -.01, 0, .01, .01, 1])}
        for name, (o, want) in made.items():
            with self.subTest(name):
                self.sound(o)
                self.close(bounds(o), want, 0.002)

    def test_a_closed_sweep_has_no_ends(self):
        circle = [(math.cos(a), math.sin(a), 0) for a in (i * math.tau / 24 for i in range(24))]
        self.sound(k.sweep("hoop", [(-.1, -.1), (.1, -.1), (.1, .1), (-.1, .1)], circle, self.m, closed=True))

    def test_lettering_is_the_height_asked_for_and_the_hand_painted_kind_is_repeatable(self):
        a = bounds(k.words("H", 0.1, (0, 0, 1), 0.001, self.m))
        self.close([a[5] - a[2]], [0.1], 0.004)
        b, c = (k.words("H", 0.1, (0, 0, 1), 0.001, self.m, hand=0.006) for _ in range(2))
        self.assertEqual(bounds(b), bounds(c))
        self.assertNotEqual(bounds(b), a)

    # mesh -------------------------------------------------------------------------------------------------------------
    def test_copies_and_mirroring_keep_faces_outward(self):
        o = k.mirrored(k.box("b", (.2, .2, .2), (1, 0, 0), self.m))
        self.close(bounds(o), [-1.1, -.1, -.1, 1.1, .1, .1])
        self.sound(o)
        self.assertEqual(k.triangles(k.copies(k.box("c", (1, 1, 1), (0, 0, 0), self.m), [k.Matrix.Translation((2 * i, 0, 0)) for i in range(5)])), 60)

    def test_dents_push_in_where_told_and_nowhere_else(self):
        o = k.lathe("l", [(0, 0)] + [(.3, i / 20) for i in range(21)] + [(0, 1)], 64, self.m)
        was = [v.co.copy() for v in o.data.vertices]
        k.dents(o, [((.3, 0, .5), .15, (-.02, 0, 0))])
        moved = [(v.co - w).length for v, w in zip(o.data.vertices, was)]
        self.close([max(moved)], [.02])
        self.assertTrue(all(d == 0 for d, w in zip(moved, was) if (w - k.Vector((.3, 0, .5))).length > .15))

    def test_faults_finds_each_fault(self):
        box = lambda: k.box("b", (1, 1, 1), (0, 0, 0), self.m)
        o = box()
        o.data.flip_normals()
        self.assertEqual(mesh.faults(o)["inside_out"], 1)
        for name, spoil in (("loose", lambda b: b.verts.new((5, 5, 5))), ("open", lambda b: k.bmesh.ops.delete(b, geom=[next(iter(b.faces))], context="FACES_ONLY"))):
            o, b = box(), k.bmesh.new()
            b.from_mesh(o.data)
            spoil(b)
            b.to_mesh(o.data)
            self.assertGreater(mesh.faults(o)[name], 0, name)

    # geometry nodes ---------------------------------------------------------------------------------------------------
    def test_wire_follows_its_path_and_sags(self):
        run = k.nodes.sagging((0, 0, 1), (4, 0, 1), 0.10)
        o = k.wire("w", [run, [(0, 1, 0), (0, 1, 1)]], .002, self.m, 6)
        self.sound(o)
        self.close([min(v.co.z for v in o.data.vertices if abs(v.co.x - 2) < .01)], [0.898])
        self.assertTrue(any(e.use_seam for e in o.data.edges))
        self.sound(k.wire("loop", [[(math.cos(i), math.sin(i), 0) for i in range(6)]], .01, self.m, 6, closed=True))

    def test_along_spaces_things_evenly(self):
        post = k.box("post", (.1, .1, .1), (0, 0, 0), self.m)
        o = k.along("row", [(0, 0, 0), (10, 0, 0)], post, 2.5)
        self.assertEqual(k.triangles(o), 5 * 12)
        self.assertEqual(sorted({round(v.co.x / 2.5) for v in o.data.vertices}), [0, 1, 2, 3, 4])

    def test_scatter_repeats_keeps_off_steep_ground_and_picks_every_kind(self):
        ground = k.box("g", (10, 10, 4), (0, 0, -2), self.m)          # flat top, sheer sides
        what = [k.box("s%d" % i, (.02 * (i + 1),) * 3, (0, 0, 0), self.m) for i in range(2)]
        a, b = (k.scatter("stones", ground, what, 2.0, seed=3) for _ in range(2))
        self.assertEqual([tuple(v.co) for v in a.data.vertices], [tuple(v.co) for v in b.data.vertices])
        self.assertTrue(100 < k.triangles(a) / 12 < 300, k.triangles(a) / 12)
        self.assertGreater(min(v.co.z for v in a.data.vertices), -0.05)
        self.assertNotEqual([tuple(v.co) for v in a.data.vertices][:8], [tuple(v.co) for v in k.scatter("other", ground, what, 2.0, seed=4).data.vertices][:8])

    # texture layout ---------------------------------------------------------------------------------------------------
    def test_no_rounded_part_folds_when_unwrapped(self):
        sq = [(-.3, -.1), (.3, -.1), (.3, .1), (-.3, .1)]
        for steps in (1, 2, 3):
            for o in (k.box("b", (1, .5, .2), (0, 0, 0), self.m, .02, steps), k.plate("p", sq, .02, self.m, 0, .004, steps)):
                with self.subTest("%s %d" % (o.name, steps)):
                    uv.unwrap(o, 512)
                    a = uv.layout(o, 512)
                    self.assertLess(a["folded"], 0.01)
                    self.assertGreater(a["used"], 0.25)
                    self.assertLess(a["high"] / a["low"], 1.3)

    def test_layout_notices_a_fold(self):
        o = k.box("b", (1, 1, 1), (0, 0, 0), self.m)
        uv.unwrap(o, 512)
        for d in o.data.uv_layers.active.data:
            d.uv.x -= 0.335 if d.uv.x > 0.335 else 0               # slide the second column of faces onto the first
        self.assertGreater(uv.layout(o, 512)["folded"], 0.9)

    def test_box_map_is_true_to_size_and_never_mirrored(self):
        o = uv.box_map(k.box("b", (3, 3, 3), (0, 0, 0), self.m), (1.5, 1.5))
        for p in o.data.polygons:
            a, b, c = (o.data.uv_layers.active.data[i].uv for i in list(p.loop_indices)[:3])
            self.assertAlmostEqual((b - a).length, 2.0, 4)
            self.assertGreater((b - a).cross(c - a), 0, tuple(p.normal))

    # detail levels and collision ----------------------------------------------------------------------------------------
    def test_reduce_reaches_its_target_and_keeps_the_outline(self):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5)
        rock = k.roughen(bpy.context.object, .5, .1, 2)
        small = lod.reduce(rock, 400, "small")
        self.assertTrue(360 <= k.triangles(small) <= 400, k.triangles(small))
        self.assertLess(lod.drift(small, rock), 0.05)

    def test_hulls_are_convex_closed_small_and_cover_what_they_stand_for(self):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5, radius=.5)
        ball = bpy.context.object
        for h in (collision.hull("ball", ball), collision.upright("post", .1, 2), collision.lying("drum", .3, .9, (0, 0, 1)), collision.block("box", (1, 2, 3), (0, 0, 0))):
            with self.subTest(h.name):
                self.sound(h)
                self.assertTrue(h.name.startswith("col_"))
                self.assertLessEqual(k.triangles(h), collision.LIMIT)
                for p in h.data.polygons:
                    self.assertTrue(all((v.co - p.center).dot(p.normal) < 1e-4 for v in h.data.vertices), "dented")
        self.close(bounds(collision.block("b", (1, 2, 3), (0, 0, 0))), [-.5, -1, -1.5, .5, 1, 1.5])

    # baking and export --------------------------------------------------------------------------------------------------
    def test_the_bake_carries_colour_across_and_notices_when_it_cannot(self):
        red = k.Surface("red")
        red.base = k.colour("#C03020")
        high, low = (k.box("b", (1, 1, 1), (0, 0, 0), red.done(), .02, s) for s in (4, 1))
        low.name = low.data.name = "thing_lod0"
        bake.bake(low, high, 64)
        i = bpy.data.images["thing_lod0_color"]
        px = list(i.pixels)[(32 * 64 + 32) * 4:][:3]
        self.close(px, [0xC0 / 255, 0x30 / 255, 0x20 / 255], 0.03)
        self.assertEqual([m.name for m in low.data.materials], ["thing_lod0"])
        self.assertEqual(sorted(x.name for x in bpy.data.images if x.packed_file), ["thing_lod0_color", "thing_lod0_normal", "thing_lod0_orm"])
        far = k.box("far_lod0", (1.6, 1.6, 1.6), (0, 0, 0), self.m)
        self.assertRaisesRegex(RuntimeError, "nothing of the detailed version", bake.bake, far, high, 64)

    def test_an_export_is_read_back_and_a_wrong_one_is_caught(self):
        o = k.box("thing", (1, 2, 3), (0, 0, 1.5), self.m)
        with tempfile.TemporaryDirectory() as d:
            path = os.path.join(d, "thing.glb")
            export.export([o], path, textures=False)
            export.lighten(path)                                   # nothing to swap in a file without textures
            count = len(bpy.data.objects)
            export.read_back(path, [o], textures=False)
            self.assertEqual(len(bpy.data.objects), count)
            o.data.transform(k.Matrix.Scale(1.01, 4))
            self.assertRaisesRegex(RuntimeError, "size or place", export.read_back, path, [o], False)

    def test_an_export_without_surface_directions_is_caught(self):
        grey = k.painted("m", "#888888")
        high, low = (k.lathe("can", [(0, 0), (.1, 0), (.1, .3), (0, .3)], 12, grey) for _ in range(2))
        low.name = low.data.name = "can_lod0"
        five = k.bmesh.new()
        five.from_mesh(low.data)
        k.bmesh.ops.dissolve_limit(five, angle_limit=0.01, verts=five.verts, edges=five.edges)      # its ends become twelve-sided faces
        five.to_mesh(low.data)
        bake.bake(low, high, 64)
        with tempfile.TemporaryDirectory() as d:
            path = os.path.join(d, "can.glb")
            export.export([low], path)
            self.assertRaisesRegex(RuntimeError, "surface directions", export.read_back, path, [low])
            mesh.split(low)
            export.export([low], path)
            export.read_back(path, [low])

    def test_no_bump_points_into_the_surface(self):
        """A wire lying on a drum once came out with black dashes: its lower faces were baked from inside the drum."""
        grey = k.painted("m", "#888888")
        def tied(name, sides, round_, thick):
            ring = [(0, (.29 + thick) * math.cos(t), (.29 + thick) * math.sin(t)) for t in (2 * math.pi * i / round_ for i in range(round_))]
            can = k.lathe("can", [(0, -.05), (.29, -.05), (.29, .05), (0, .05)], round_, grey, "X", cuts=(1, 2))
            return k.join([can, k.wire("tie", [ring], thick, grey, sides, closed=True)], name)
        high, low = tied("tied", 10, 90, .0021), tied("tied_lod0", 4, 30, .0042)
        bake.bake(low, high, 512, reach=0.016)
        a = np.array(k.bpy.data.images["tied_lod0_normal"].pixels[:]).reshape(-1, 4)
        self.assertGreater(a[:, 2].min(), 0.5)
        self.assertLess(np.abs(np.linalg.norm(a[:, :3] * 2 - 1, axis=1) - 1).max(), 0.03)

    # whole assets -------------------------------------------------------------------------------------------------------
    def test_a_recipe_over_budget_or_badly_named_is_refused(self):
        recipe = 'import factory as k\nTEXTURES = [64, 32]\nRECORD = {"id": "%s", "class": "prop"}\nm = k.painted("m", "#888888")\n' \
                 'def build(d):\n    return k.lathe("x", [(0, 0)] + [(.2, i / 60) for i in range(60)] + [(0, 1)], %d, m)\ndef collision():\n    return []\n'
        with tempfile.TemporaryDirectory() as d:
            for name, seg, why in (("tin", 400, "allows"), ("tin_v2", 8, "version")):
                path = os.path.join(d, "assets/source/props", name, name + ".py")
                os.makedirs(os.path.dirname(path))
                with open(path, "w") as f:
                    f.write(recipe % (name, seg))
                with self.subTest(name):
                    self.assertRaisesRegex(ValueError, why, asset.produce, path, None, False, os.path.join(d, "out"))
            self.assertRaisesRegex(ValueError, "own folder", asset.produce, path.replace("tin_v2", "tin"), None, True)


if __name__ == "__main__":
    unittest.main()
