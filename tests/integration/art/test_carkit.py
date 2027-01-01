"""The tools that make vehicles do what they say, in the real Blender: pressed panels, parts the right way out, several texture sets, bones, lamps. Run with the rest of this folder."""
import io
import json
import math
import os
import re
import struct
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
sys.path.insert(0, os.path.join(ROOT, "tools/art"))
try:
    import factory as k
    import bpy
    import bmesh
    import numpy as np
    from PIL import Image
    from mathutils import Matrix, Vector
    from factory import asset, bake, bodywork as b, carparts as c, export, mesh, preview, uv
except ImportError:
    k = None


@unittest.skipIf(k, "already in Blender")
class Outside(unittest.TestCase):
    def test_all_of_these_in_the_pinned_blender(self):
        import make
        p = subprocess.run([make.blender(), "-W", "ignore", os.path.abspath(__file__)], capture_output=True, text=True)
        self.assertEqual(p.returncode, 0, p.stdout[-1500:] + p.stderr[-3000:])


FLAT = lambda u, v: (u, 0, v)                                  # a wall facing you, which is -Y
SQUARE = [(-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5)]


def area_facing(o, way):
    """Square metres facing `way`, less those facing the other way."""
    return sum(p.area * p.normal.dot(Vector(way)) for p in o.data.polygons)


def outward(o, middle):
    """The share of a part's area that faces away from its own middle line: 1 is all of it. `middle(point)` is the nearest place on that line."""
    good = sum(p.area for p in o.data.polygons if p.normal.dot(p.center - Vector(middle(p.center))) > 0)
    return good / sum(p.area for p in o.data.polygons)


def flat_colour(name, hexa):
    s = k.Surface(name)
    s.base = k.colour(hexa)
    return s.done()


def pixels(name):
    i = bpy.data.images[name]
    return np.array(i.pixels[:]).reshape(i.size[1], i.size[0], 4)


def under(o, image, where):
    """The mean colour in a baked texture under the faces `where(polygon)` picks."""
    a, at = pixels(image), o.data.uv_layers[0].data
    h, w = a.shape[:2]
    got = []
    for p in o.data.polygons:
        if where(p):
            q = [at[i].uv for i in p.loop_indices]
            for i in range(1, len(q) - 1):
                for r, t in ((x / 12, y / 12) for x in range(1, 12) for y in range(1, 12 - x)):
                    u = q[0] + (q[i] - q[0]) * r + (q[i + 1] - q[0]) * t
                    got.append(a[min(h - 1, int(u.y * h)), min(w - 1, int(u.x * w)), :3])
    return np.mean(got, 0)


@unittest.skipUnless(k, "needs Blender")
class CarKit(unittest.TestCase):
    def setUp(self):
        k.start()
        self.m = k.painted("m", "#888888")

    # pressings --------------------------------------------------------------------------------------------------------
    def test_a_panel_faces_out_fits_its_outline_and_has_its_hole(self):
        hole = [(-.2, -.2), (.2, -.2), (.2, .2), (-.2, .2)]
        o = b.panel("p", FLAT, SQUARE, self.m, (hole,), turn=0, roll=0, steps=0)
        self.assertAlmostEqual(area_facing(o, (0, -1, 0)), 1 - .16, 4)
        self.assertFalse(o.ray_cast((0, -1, 0), (0, 1, 0))[0], "the hole is open")
        self.assertTrue(o.ray_cast((.35, -1, 0), (0, 1, 0))[0])
        for a, want in ((0, .5), (2, .5)):
            self.assertAlmostEqual(max(v.co[a] for v in o.data.vertices), want, 5)

    def test_neighbours_keep_the_gap_between_their_outlines(self):
        left = b.panel("l", FLAT, [(-.5, 0), (-.002, 0), (-.002, 1), (-.5, 1)], self.m)
        right = b.panel("r", FLAT, [(.002, 0), (.5, 0), (.5, 1), (.002, 1)], self.m)
        self.assertAlmostEqual(min(v.co.x for v in right.data.vertices) - max(v.co.x for v in left.data.vertices), .004, 5)

    def test_a_panel_with_a_back_is_closed(self):
        f = mesh.faults(b.panel("p", FLAT, SQUARE, self.m, back=.03))
        self.assertEqual((f["open"], f["inside_out"], f["loose"], f["empty"]), (0, 0, 0, 0))

    def test_the_other_side_is_a_true_reflection_on_the_other_bone(self):
        o = b.bind(b.panel("door", lambda u, v: (.8, u, v), SQUARE, self.m), "door_l")
        self.assertGreater(area_facing(o, (1, 0, 0)), .9)
        r = b.other_side(o)
        self.assertGreater(area_facing(r, (-1, 0, 0)), .9)
        self.assertEqual([g.name for g in r.vertex_groups], ["door_r"])
        self.assertEqual([g.name for g in o.vertex_groups], ["door_l"])
        asked = [Vector(q.vector) for q in r.data.attributes[b.FACING].data]
        self.assertGreater(sum(p.normal.dot(asked[p.loop_start]) for p in r.data.polygons if p.area > 1e-3), 0, "its shading turned with it")

    def test_a_bumper_faces_out_whichever_way_it_was_drawn(self):
        section = [(0, 0), (0, .1), (.06, .1), (.06, 0)]
        curve = lambda u: (math.sin(u), -math.cos(u), math.sin(u), -math.cos(u))
        middle = lambda p: (Vector((p.x, p.y, 0)).normalized() * 1.03) + Vector((0, 0, .05))
        for us in ([i / 10 for i in range(-10, 11)], [-i / 10 for i in range(-10, 11)]):
            for s in (section, section[::-1]):
                with self.subTest(us=us[0], section=s[1]):
                    o = b.band("bumper", curve, us, s, self.m)
                    along = lambda p: Vector((-p.center.y, p.center.x, 0)).normalized()
                    ends = [p for p in o.data.polygons if abs(p.normal.dot(along(p))) > .7]
                    self.assertEqual(len(ends), 2)
                    for p in ends:                                 # the curve runs from left to right of the nose, so each end faces away from it
                        self.assertGreater(p.normal.dot(along(p)) * p.center.x, 0)
                    self.assertGreater(outward(o, middle), 1 - 1.05 * sum(p.area for p in ends) / sum(p.area for p in o.data.polygons))
                    self.assertEqual(mesh.faults(o)["open"], 0)

    def test_a_panel_with_a_back_has_no_flat_strips(self):
        """An edge folded exactly as deep as the closed rear used to leave a strip of faces with no width, which a build refuses."""
        for turn in (.012, .020, .008):
            f = mesh.faults(b.panel("bar", FLAT, SQUARE, self.m, back=.012, roll=0, turn=turn, steps=0))
            self.assertEqual((f["empty"], f["open"], f["inside_out"]), (0, 0, 0), turn)

    def test_a_panel_drops_points_no_face_took_up(self):
        """A window that runs over the edge of its door left the part outside as loose points."""
        f = mesh.faults(b.panel("door", FLAT, SQUARE, self.m, ([(-.2, .5), (.2, .5), (.2, 1.3), (-.2, 1.3)],), step=1, roll=0, turn=0, steps=0))
        self.assertEqual(f["loose"], 0)

    def test_a_bowl_keeps_its_mouth_open(self):
        rings = [[(r * math.cos(a), r * math.sin(a), z) for a in (math.tau * i / 8 for i in range(8))] for r, z in ((1, 0), (.6, -.5))]
        counts = [len(b.grid("cup", rings, self.m, around=True, caps=caps).data.polygons) for caps in (False, (False, True), True)]
        self.assertEqual(counts, [8, 9, 10])

    def asked(self, o):
        """Every (face, corner point, direction that corner asked to be shaded in)."""
        a = o.data.attributes[b.FACING].data
        return [(p, o.data.vertices[o.data.loops[i].vertex_index].co.copy(), Vector(a[i].vector)) for p in o.data.polygons for i in p.loop_indices]

    def test_a_panel_still_faces_out_at_the_very_edge_of_its_surface(self):
        """An arch folds back under itself past its feet; feeling for the slope out there turned whole faces of a roof black."""
        arch = lambda u, v: (math.sin(u), v, .4 * max(0.0, math.cos(u)) ** .5)
        end = math.pi / 2
        o = b.panel("roof", arch, [(-end, 0), (end, 0), (end, 2), (-end, 2)], self.m, roll=0, steps=0, turn=0, step=.6)
        self.assertGreater(min(n.z for _, _, n in self.asked(o)), -.02)
        for side in (1, -1):
            self.assertGreater(min(n.x * side for _, at, n in self.asked(o) if at.x * side > .99), .5)

    def test_an_edge_is_folded_inwards_even_where_the_skin_doubles_back(self):
        """A car's side runs up under its roof and back on itself; the corner's edge there was folded out, and stood up through the roof as two spikes."""
        doubled = lambda u, v: (min(u, 1 - u), v, 0)           # a sheet folded flat on itself at u = .5
        for end in (.45, .502):
            o = b.panel("side", doubled, [(-.5, -.5), (end, -.5), (end, .5), (-.5, .5)], self.m, roll=.01, turn=.02)
            z = [v.co.z for v in o.data.vertices]
            self.assertLess(max(z), 1e-6, end)
            self.assertAlmostEqual(min(z), -.02, 5)
        def pleat(u, v):                                       # and one with a pleat 2 mm deep across the middle of an edge
            return (u if u < 0 else -u if u < .002 else u - .004), v, 0
        o = b.panel("side", pleat, [(-.5, -.5), (.001, -.5), (.5, -.5), (.5, .5), (.001, .5), (-.5, .5)], self.m, roll=.0005, turn=.02)
        self.assertLess(max(v.co.z for v in o.data.vertices), 1e-6)
        self.assertGreater(min(n.z for p, at, n in self.asked(o) if at.z > -1e-9 and p.normal.z > .9), 0, "nor is it shaded as if it faced down")

    def test_a_hard_fold_keeps_each_side_flat_right_up_to_it(self):
        fold = lambda u, v: (u, .3 * abs(v), v)
        def directions(**more):
            o = b.panel("door", fold, SQUARE, self.m, rows=(0,), roll=0, steps=0, turn=0, **more)
            return {(p.center.z > 0, tuple(round(x, 2) for x in n)) for p, at, n in self.asked(o) if abs(at.z) < 1e-6}
        up, down = (tuple(round(x, 2) for x in Vector((0, -1, s * .3)).normalized()) for s in (1, -1))
        self.assertEqual(directions(hard=(0,)), {(True, up), (False, down)})
        self.assertNotEqual(directions(), directions(hard=(0,)), "a soft fold shares one direction")

    def test_a_second_colour_stops_exactly_on_its_line(self):
        dark, line = k.painted("dark", "#101030"), [(-1, -.13), (0, .11), (1, -.04)]
        edge = lambda u: -.13 + .24 * (u + 1) if u < 0 else .11 - .15 * u
        o = b.panel("door", FLAT, SQUARE, self.m, step=.2, roll=0, steps=0, turn=0, lines=[line], tint=(dark, lambda u, v: v > edge(u)))
        self.assertEqual([m.name for m in o.data.materials], ["m", "dark"])
        for p in o.data.polygons:
            for i in p.vertices:
                at = o.data.vertices[i].co
                over = at.z - edge(at.x)
                self.assertTrue(over > -1e-5 if p.material_index else over < 1e-5, (p.material_index, at[:], over))
        exact = .5 - sum(edge(-.5 + (i + .5) / 1000) for i in range(1000)) / 1000
        self.assertAlmostEqual(sum(p.area for p in o.data.polygons if p.material_index), exact, 4)

    def test_a_line_close_beside_an_edge_is_kept_when_it_is_asked_for(self):
        """The two-tone line of a door runs 4 mm under its handle, and used to break up there because it was too near the hole."""
        dark = k.painted("dark", "#101030")
        def painted(**more):
            o = b.panel("door", FLAT, SQUARE, self.m, step=.2, roll=0, steps=0, turn=0, lines=[[(-1, .4955), (1, .4955)]], tint=(dark, lambda u, v: v > .4955), **more)
            return sum(p.area for p in o.data.polygons if p.material_index)
        self.assertAlmostEqual(painted(room=.003), .0045, 5)
        self.assertNotAlmostEqual(painted(), .0045, 4, "a line this near an edge is left out unless it is asked for")

    # parts ------------------------------------------------------------------------------------------------------------
    def test_a_sealed_lamp_has_one_lit_glass_in_a_dark_bucket_and_nothing_inside(self):
        m = {n: k.painted(n, "#888888") for n in ("beam", "chrome", "void", "bowl", "glass", "lens_clear")}
        for detail in (0, 1, 2):
            with self.subTest(detail):
                o = k.join(c.round_lamp((0, 0, 0), .09, m, detail, "headLeft", sealed=True), "lamp")
                used = {o.data.materials[p.material_index].name for p in o.data.polygons}
                self.assertEqual(used, {"beam"} if detail == 2 else {"beam", "chrome", "void"})
                self.assertGreater(area_facing(o, (0, -1, 0)), 0)
        open_ = k.join(c.round_lamp((0, 0, 0), .09, m, 0, "headLeft"), "lamp")
        self.assertIn("bowl", {open_.data.materials[p.material_index].name for p in open_.data.polygons})

    def test_the_top_of_a_steering_wheel_leans_away_from_the_driver(self):
        """The driver sits behind it, which is +Y."""
        rim = next(o for o in c.steering_wheel((0, 0, 1), 25, .19, {"vinyl": self.m}, 0) if o.name.startswith("rim"))
        top, foot = (pick(rim.data.vertices, key=lambda v: v.co.z).co for pick in (max, min))
        self.assertLess(top.y, foot.y - .1)

    def test_lettering_can_be_drawn_heavier_or_finer(self):
        ink = lambda bold: sum(p.area for p in k.words("GBR", .1, (0, 0, 0), .002, self.m, bold=bold).data.polygons if p.normal.y < -.9)
        self.assertLess(ink(-.003), .9 * ink(0))
        self.assertGreater(ink(.003), 1.1 * ink(0))

    def test_a_spring_runs_from_its_foot_to_its_head_however_many_turns_it_has(self):
        for turns in (5, 5.5, 6.25):
            for detail in (0, 1, 2):
                with self.subTest(turns=turns, detail=detail):
                    o = c.coil((0, 0, .1), (0, 0, .5), .06, .007, turns, self.m, detail)
                    z = [v.co.z for v in o.data.vertices]
                    self.assertTrue(abs(min(z) - .1) < .01 and abs(max(z) - .5) < .01)
                    self.assertLess(max(math.hypot(v.co.x, v.co.y) for v in o.data.vertices), .0705)

    def test_lamps_go_to_their_own_square_and_everything_else_to_the_dark_one(self):
        plain, lamp = k.box("a", (1, 1, 1), (0, 0, 0), self.m), c.lit(k.box("b", (1, 1, 1), (3, 0, 0), self.m), "brakeLeft")
        o = c.lamp_strip(k.join([plain, lamp], "car"))
        at = {x > 1.5: {round(o.data.uv_layers["Lamps"].data[i].uv.x * (len(c.LAMPS) + 1) - .5, 3) for p in o.data.polygons if (p.center.x > 1.5) == (x > 1.5) for i in p.loop_indices} for x in (0, 3)}
        self.assertEqual(at, {False: {0}, True: {c.LAMPS.index("brakeLeft") + 1}})
        self.assertNotIn(c.LAMP, o.data.attributes)
        self.assertEqual(o.data.uv_layers.active_index, 0)

    def test_a_turned_part_on_a_lathe_can_be_cut_into_shorter_lengths(self):
        seams = lambda o: sum(e.use_seam for e in o.data.edges)
        long, short = (k.lathe("l", [(1, 0), (1, .1)], 24, self.m, splits=n) for n in (1, 4))
        self.assertEqual((seams(long), seams(short)), (1, 4))

    # the right way out -------------------------------------------------------------------------------------------------
    def room(self, wrong=None):
        """Four walls, floor and ceiling seen from inside; the one named `wrong` faces out."""
        walls = []
        for name, way in (("floor", (0, 0, 1)), ("roof", (0, 0, -1)), ("left", (-1, 0, 0)), ("right", (1, 0, 0)), ("front", (0, 1, 0)), ("back", (0, -1, 0))):
            w = Vector(way)
            turn = w.to_track_quat("Z", "Y").to_matrix().to_4x4()
            o = b.sheet_mesh(name, [turn @ Vector((x, y, 0)) - w for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)], [[w] * 4], self.m)
            if name == wrong:
                o.data.flip_normals()
            walls.append(o)
        return walls

    def test_a_wall_built_the_wrong_way_round_is_found_and_named(self):
        self.assertEqual(mesh.backs(self.room(), inside=[(0, 0, 0)]), {})
        got = mesh.backs(self.room("left"), inside=[(0, 0, 0)])
        self.assertEqual(list(got), ["left/m"])
        share, at = got["left/m"]
        self.assertAlmostEqual(share, 1 / 6, 2)
        self.assertGreater(at[0], .9)

    def test_it_looks_through_glass_and_in_from_outside(self):
        beyond = b.sheet_mesh("beyond", [(x, -1.5, z) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)], [[Vector((0, -1, 0))] * 4], self.m)
        walls = self.room() + [beyond]
        self.assertEqual(mesh.backs(walls, inside=[(0, 0, 0)]), {})
        next(o for o in walls if o.name.startswith("front")).data.materials[0] = k.glass("glass")
        self.assertEqual(list(mesh.backs(walls, inside=[(0, 0, 0)])), ["beyond/m"])
        box = k.box("body", (2, 4, 1), (0, 0, .8), self.m)
        self.assertEqual(mesh.backs([box], around=((0, 0, .8), 6)), {})
        box.data.flip_normals()
        self.assertGreater(mesh.backs([box], around=((0, 0, .8), 6))["body/m"][0], .5)

    def test_the_works_under_a_floor_are_listed_when_they_come_up_through_it(self):
        rail = lambda z: k.box("rail", (.3, 1, .2), (0, 0, z), k.painted("frame", "#222222"))
        for z, wanted in ((-1.2, []), (-.95, ["rail/frame"])):
            with self.subTest(z):
                self.assertEqual(list(mesh.backs(self.room() + [rail(z)], inside=[(0, 0, 0)], hidden=("frame",))), wanted)
        self.assertEqual(mesh.backs(self.room() + [rail(-.95)], inside=[(0, 0, 0)]), {})

    def test_the_review_pictures_leave_out_the_backs_of_faces_as_the_game_does(self):
        def looks_solid(flip):
            k.start()
            glow = bpy.data.materials.new("glow")
            glow.use_nodes = True
            nt = glow.node_tree
            e = nt.nodes.new("ShaderNodeEmission")
            nt.links.new(e.outputs[0], next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL").inputs[0])
            o = b.panel("wall", FLAT, SQUARE, glow, turn=0, roll=0, steps=0)
            if flip:
                o.data.flip_normals()
            preview.one_sided([glow])
            sc, cam = bpy.context.scene, bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
            sc.collection.objects.link(cam)
            cam.location, cam.rotation_euler, sc.camera = (0, -2, 0), (math.pi / 2, 0, 0), cam
            r = sc.render
            r.engine, r.resolution_x, r.resolution_y, sc.cycles.samples, r.film_transparent = "CYCLES", 16, 16, 4, True
            with tempfile.TemporaryDirectory() as d:
                r.filepath, r.image_settings.file_format, r.image_settings.color_mode = os.path.join(d, "x.png"), "PNG", "RGBA"
                bpy.ops.render.render(write_still=True)
                i = bpy.data.images.load(r.filepath)
                return i.pixels[(8 * 16 + 8) * 4 + 3]
        self.assertGreater(looks_solid(False), .9)
        self.assertLess(looks_solid(True), .1)

    # surfaces ----------------------------------------------------------------------------------------------------------
    def test_dust_lies_on_top_of_a_box_but_evenly_on_a_wheel(self):
        for rolling in (False, True):
            k.start()
            o = bake.bake_sets(k.box("b", (1, 1, 1), (0, 0, 1.5), k.painted("m", "#202020", .4, 0, dust=.8, fade=0, rolling=rolling, soil="#FFFFFF")), {"all": (("m",), 128)}, thrifty=True)
            top, bottom = (under(o, "b_all_color", lambda p, s=s: p.normal.z * s > .9).mean() for s in (1, -1))
            with self.subTest(rolling=rolling):
                self.assertTrue(abs(top - bottom) < .08 if rolling else top - bottom > .15, (top, bottom))

    def test_the_new_surfaces_are_what_they_are_called(self):
        made = {"chrome": (k.plated("chrome", dust=0), 1, .5), "cloth": (k.woven("cloth", "#77808B", "#9AA1AA"), 0, 1), "red": (k.lens("red", "#9A1211"), 0, .5)}
        o = bake.bake_sets(k.join([k.box(n, (1, 1, 1), (2 * i, 0, 1), m) for i, (n, (m, _, _)) in enumerate(made.items())], "things"), {"all": (tuple(made), 256)}, thrifty=True)
        for i, (n, (_, metal, rough)) in enumerate(made.items()):
            here = lambda p: abs(p.center.x - 2 * i) < .6
            orm, colour = under(o, "things_all_orm", here), under(o, "things_all_color", here)
            with self.subTest(n):
                self.assertAlmostEqual(orm[2], metal, 1)
                self.assertTrue(orm[1] < rough and (n != "cloth" or orm[1] > .8), orm)
                self.assertTrue(n != "red" or colour[0] > 2 * colour[1], colour)

    def test_a_lamp_can_have_square_prisms_as_well_as_upright_ones(self):
        def swing(grid):
            """How much the colour changes up and down the front of a lamp, between lines of prisms."""
            k.start()
            o = bake.bake_sets(k.box("b", (.05, .05, .05), (0, 0, .1), k.lens("red", "#A00A12", .02, 0, grid)), {"all": (("red",), 256)}, thrifty=True)
            face = max(o.data.polygons, key=lambda p: -p.normal.y)
            at = {tuple(round(x, 4) for x in o.data.vertices[v].co): o.data.uv_layers[0].data[i].uv.copy() for i, v in zip(face.loop_indices, face.vertices)}
            low, high = min(at, key=lambda q: (q[2], abs(q[0] - .025))), max(at, key=lambda q: (q[2], -abs(q[0] - .025)))
            side = min(at, key=lambda q: (q[2], abs(q[0] + .025)))
            a, up, over = pixels("b_all_color"), at[high] - at[low], at[side] - at[low]
            got = [a[int((q := at[low] + over * .5 + up * (.05 + .9 * i / 60)).y * 256), int(q.x * 256), 0] for i in range(61)]
            return max(got) - min(got)
        self.assertGreater(swing(True), 3 * swing(False) + .02)

    def wall(self, mat, xs, zs):
        """A wall facing you, cut into cells at those places, with its colours baked."""
        o = b.grid("b", [[(x, 0, z) for x in xs] for z in zs], mat)
        if area_facing(o, (0, -1, 0)) < 0:
            o.data.flip_normals()
        baked = o.name + "_all_color"                        # a second wall in one test is "b.001"
        o = bake.bake_sets(o, {"all": ((mat.name,), 256)}, thrifty=True)
        return lambda x, z: under(o, baked, lambda p: abs(p.center.x - x) < .001 and abs(p.center.z - z) < .001)

    def test_a_sealed_beams_glass_is_pressed_into_bands_about_its_own_middle(self):
        """Dim fine flutes over bright coarse blocks, a dark seam between them, and a shaded rim: on both of the car's lamps."""
        r, up = .08, .90
        cells = [-1, -.04, .11, .19, .40, .60]
        at = self.wall(k.beam("beam", (.6, up), r, dust=0), [s * .6 + w * r for s in (-1, 1) for w in (-1, -.3, .3)], [up + r * z for z in cells])
        for side in (-1, 1):
            blocks, seam, flutes = (at(side * .6, up + r * (cells[i] + cells[i + 1]) / 2).mean() for i in (1, 2, 4))
            with self.subTest(side):
                self.assertGreater(blocks, 1.15 * flutes)
                self.assertLess(seam, .9 * flutes)
                self.assertLess(at(side * .6 - .65 * r, up + r * .50).mean(), .97 * flutes)

    def test_a_sealed_beams_glass_is_a_patchwork_and_not_a_flat_grey(self):
        r, up = .08, .90
        xs = [.6 - .012 * 5 + .012 * i for i in range(11)]
        at = self.wall(k.beam("beam", (.6, up), r, dust=0), xs, [up - .018, up - .009, up, up + .009])
        got = [at((a + d) / 2, up + z).mean() for a, d in zip(xs, xs[1:]) for z in (-.0135, -.0045, .0045)]
        self.assertGreater(max(got) - min(got), .25)
        self.assertGreater(np.std(got), .06)

    def test_a_moulded_lamp_can_have_squares_set_corner_up_inside_each_other(self):
        """Dark and pale lines an equal way out from the middle along both axes, the same on both of the car's lamps."""
        mid, up, q = .30, .50, .002
        ways = {(0, 0): False, (.02, 0): True, (0, .02): True, (.01, .01): True, (.04, 0): False, (.02, .02): False, (0, -.04): False}
        xs = sorted({round(s * (mid + dx) + e, 5) for dx in (0, .01, .02, .04) for s in (-1, 1) for e in (-q, q)})
        at = self.wall(k.lens("clear", "#D0D0D0", .04, 0, True, 1.0, diamond=(mid, up)), xs, sorted({round(up + dz + e, 5) for dz in (-.04, 0, .01, .02) for e in (-q, q)}))
        for side in (-1, 1):
            shade = {w: at(side * (mid + w[0]), up + w[1]).mean() for w in ways}
            with self.subTest(side):
                self.assertGreater(min(v for w, v in shade.items() if ways[w]), 1.2 * max(v for w, v in shade.items() if not ways[w]), shade)

    def test_a_moulded_lamp_can_change_colour_up_its_face(self):
        tones = ((.80, "#200000"), (.85, "#D08000"), (.90, "#402000"))
        at = self.wall(k.lens("amber", "#00FF00", .0045, 0, True, .3, tones), [0, .1], [.795, .805, .845, .855, .895, .905])
        low, mid, high = (at(.05, z) for z in (.80, .85, .90))
        self.assertTrue(mid[0] > 2 * high[0] > 2 * low[0], (low, mid, high))
        self.assertLess(max(q[1] - q[0] for q in (low, mid, high)), 0, "the plain colour shows through")

    def test_a_square_prism_can_be_bright_nearly_to_its_edge(self):
        """`full` is how far in the colour is at its brightest: the same spot, a third of the way in, is brighter the smaller it is, and the middle is as bright either way."""
        xs, zs = [round(.1 + i * .005, 4) for i in range(9)], [round(.5 + i * .005, 4) for i in range(9)]
        got = {}
        for full in (1.0, .3):
            at = self.wall(k.lens("red%d" % (full * 10), "#C02020", .04, 0, True, 1.0, full=full), xs, zs)
            cells = np.array([[at((a + d) / 2, (e + f) / 2)[0] for a, d in zip(xs, xs[1:])] for e, f in zip(zs, zs[1:])])
            got[full] = (cells.mean(), cells.max())
        self.assertGreater(got[.3][0], 1.08 * got[1.0][0], got)
        self.assertLess(abs(got[.3][1] - got[1.0][1]), .08 * got[.3][1], got)

    def test_a_wiper_lies_along_the_glass_under_a_bright_arm(self):
        m, up = {n: flat_colour(n, "#888888") for n in ("black", "alu", "rubber")}, Vector((0, -1, 0))
        ends = Vector((-.2, 0, .1)), Vector((.3, 0, .1))
        parts = c.wiper((-.2, 0, 0), (-.15, 0, .02), (.05, 0, .1), [ends[0], (.05, 0, .11), ends[1]], up, m, 0)
        by = lambda name: next(o for o in parts if o.name.startswith(name))
        off = lambda o: [v.co.dot(up) for v in o.data.vertices]
        self.assertAlmostEqual(min(off(by("wiper_rubber"))), 0, 3)
        self.assertGreater(np.mean(off(by("wiper_arm"))), max(off(by("wiper_blade"))))
        self.assertGreater(area_facing(by("wiper_arm"), up), -1e-9)
        self.assertEqual({by(n).data.materials[0].name for n in ("wiper_arm", "wiper_bridge")}, {"alu"})
        self.assertEqual(by("wiper_channel").data.materials[0].name, "black")
        for name in ("wiper_arm", "wiper_hole"):              # flat on top: every face looks out of the glass
            self.assertTrue(all(p.normal.dot(up) > .9 for o in parts if o.name.startswith(name) for p in o.data.polygons), name)
        self.assertTrue(all(p.normal.dot(up) < .5 for p in by("wiper_channel").data.polygons), "a channel has no lid of its own")
        for name in ("wiper_rubber", "wiper_bridge"):         # and blade and bridge follow the glass, not a straight line from end to end
            self.assertAlmostEqual(np.mean([v.co.z for v in by(name).data.vertices if abs(v.co.x - .05) < .02]), .11, 3, name)
        bridge = by("wiper_bridge").data
        ends_ = [v.co.x for v in bridge.vertices if v.co.dot(up) > .0154]
        for hole in (o for o in parts if o.name.startswith("wiper_hole")):
            self.assertTrue(all(min(ends_) <= v.co.x <= max(ends_) for v in hole.data.vertices), "a hole hangs off the end of the bridge")
        for name in ("wiper_rubber", "wiper_blade"):
            along = [v.co.x for v in by(name).data.vertices]
            self.assertAlmostEqual(min(along), ends[0].x, 3)
            self.assertAlmostEqual(max(along), ends[1].x, 3)

    def test_paint_under_lacquer_has_no_shine_of_its_own(self):
        shine = lambda m: m.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value
        self.assertEqual(shine(k.painted("p", "#1D203D", .4, 0, coat=.03)), 0)
        self.assertGreater(shine(k.painted("q", "#1D203D", .4, 0)), .3)

    # texture layouts ---------------------------------------------------------------------------------------------------
    def test_a_face_can_ask_for_more_texture(self):
        def share(amount):
            k.start()
            m = k.painted("m", "#888888")
            o = k.join([k.box("a", (1, 1, 1), (0, 0, 0), m), uv.fine(k.box("b", (1, 1, 1), (3, 0, 0), m), amount)], "two")
            uv.unwrap(o, 256)
            self.assertNotIn(uv.FINE, o.data.attributes)
            at = o.data.uv_layers[0].data
            flat = {}
            for p in o.data.polygons:
                q = [at[i].uv for i in p.loop_indices]
                flat[p.center.x > 1.5] = flat.get(p.center.x > 1.5, 0) + abs(sum(q[i - 1].x * q[i].y - q[i].x * q[i - 1].y for i in range(len(q)))) / 2
            return math.sqrt(flat[True] / flat[False])
        for want in (1, 2, .5):
            with self.subTest(want):
                self.assertAlmostEqual(share(want), want, 1)

    def test_lacquer_is_kept_when_everything_on_the_texture_wears_it(self):
        boxes = lambda *coats: k.join([k.box("b", (1, 1, 1), (2 * i, 0, 1), k.painted("p%d" % i, "#B6B8BB", .4, 0, dust=0, coat=c)) for i, c in enumerate(coats)], "things")
        for coats in ((.06, None), (.06, .1)):                 # it used to drop the coat from both without a word, and the whole wagon came out matt
            k.start()
            with self.subTest(coats), self.assertRaisesRegex(ValueError, "p0 0.06, p1"):
                bake.bake_sets(boxes(*coats), {"all": (("p0", "p1"), 64)}, thrifty=True)
        for coats, want in (((.06, .06), .06), ((None, None), None)):
            with self.subTest(coats):
                k.start()
                p = bake.bake_sets(boxes(*coats), {"all": (("p0", "p1"), 64)}, thrifty=True).data.materials[0].node_tree.nodes["Principled BSDF"]
                self.assertEqual(p.inputs["Coat Weight"].default_value, 1 if want else 0)
                if want:
                    self.assertAlmostEqual(p.inputs["Coat Roughness"].default_value, want, 5)

    def test_how_rough_the_lacquer_is_reaches_the_game_even_at_blenders_own_default(self):
        for rough in (.03, .06):
            with self.subTest(rough), tempfile.TemporaryDirectory() as d:
                k.start()
                path = os.path.join(d, "a.glb")
                export.export([k.box("a", (1, 1, 1), (0, 0, 1), k.lacquer(flat_colour("p", "#B6B8BB"), rough))], path)
                with open(path, "rb") as f:
                    blob = f.read()
                coat = json.loads(blob[20:20 + struct.unpack("<I", blob[12:16])[0]])["materials"][0]["extensions"]["KHR_materials_clearcoat"]
                self.assertEqual(coat["clearcoatFactor"], 1)
                self.assertAlmostEqual(coat.get("clearcoatRoughnessFactor", 0), rough, 3)

    def test_two_colours_on_one_panel_are_laid_out_apart(self):
        flat = lambda n: bpy.data.materials.new(n)
        o = b.sheet_mesh("door", [(x, 0, z) for z in (0, 1, 2) for x in (0, 1)], [(0, 1, 3, 2), (2, 3, 5, 4)], [[Vector((0, -1, 0))] * 4] * 2, flat("silver"))
        for two in (False, True):
            with self.subTest(two):
                if two:
                    o.data.materials.append(flat("navy"))
                    o.data.polygons[1].material_index = 1
                uv.unwrap(o, 256)
                self.assertEqual(len(uv._pieces(o)), 2 if two else 1)

    def test_one_long_strip_does_not_shrink_everything_beside_it(self):
        seal = k.box("seal", (12, .02, .02), (0, 0, 0), self.m)
        for e in seal.data.edges:                              # as a seal round a door is made: one ribbon, in many short lengths
            e.use_seam = False
        bm = bmesh.new()
        bm.from_mesh(seal.data)
        bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > 1], cuts=60)
        bm.to_mesh(seal.data)
        bm.free()
        o = k.join([seal, k.box("door", (1, .1, 1), (0, 1, 0), self.m)], "car")
        uv.unwrap(o, 1024)
        self.assertGreater(uv.layout(o, 1024)["used"], .45)

    def test_no_part_is_laid_out_on_top_of_itself(self):
        """Two places that share one patch of texture both get the shade of whichever was baked last: black shards on a plain moulding."""
        ball = lambda: k.lathe("ball", [(max(0, .2 * math.sin(math.pi * i / 12)), -.2 * math.cos(math.pi * i / 12)) for i in range(13)], 24, self.m, "Z", (0, 0, .3), smooth=80)
        bowl = lambda: b.grid("bowl", [[(r * math.cos(a), r * math.sin(a), z) for a in (2 * math.pi * i / 24 for i in range(24))] for r, z in ((.02, 0), (.2, .02), (.25, .2), (.2, .38), (.05, .40))], self.m, around=True, smooth=180)
        ends = lambda inset, rounds: b.shape([(x * (.1 - inset), y * (.05 - inset), r) for (x, y), r in zip(((-1, -1), (1, -1), (1, 1), (-1, 1)), rounds)])
        frame = lambda: b.panel("frame", lambda u, v: (u, -.8 * max(0, v - .03), v), ends(0, (.002, .022, .016, .002)), self.m, (ends(.017, (.002, .012, .006, .002)),), step=.12, roll=.004, turn=.034, steps=1)     # deep, with a bent face, as the housing round a door handle is
        for name, make in (("ball", ball), ("bowl", bowl), ("frame", frame)):
            with self.subTest(name):
                k.start()
                self.m = flat_colour("m", "#808080")
                o = make()
                for e in o.data.edges if name != "frame" else ():
                    e.use_seam = False
                uv.unwrap(o, 256)
                self.assertLess(uv.layout(o, 256)["folded"], .01)

    def test_a_part_blender_gives_up_on_stops_the_build(self):
        """It says nothing and leaves the whole part on one point, or every face on the same corner of the picture: a smooth strip then shows creases that are not there."""
        o = k.join([k.box("strip", (1, .1, .1), (0, 0, 0), self.m), k.box("door", (1, .1, 1), (0, 1, 0), self.m)], "car")
        uv.unwrap(o, 256)
        at = o.data.uv_layers.active.data
        self.assertEqual(uv._tangled(o), [])
        piece = uv._pieces(o)[0]
        for f in piece:
            for i in o.data.polygons[f].loop_indices:
                at[i].uv = (.5, .5)
        self.assertEqual([sorted(p) for p in uv._tangled(o)], [sorted(piece)])
        with mock.patch.object(uv, "_untangle"), mock.patch.object(uv, "_tangled", return_value=[piece]), self.assertRaises(RuntimeError):
            uv.unwrap(o, 256)                                  # whatever spoiled it after the last look

    def test_only_the_parts_that_need_it_are_laid_out_again(self):
        o = k.join([k.box("a", (1, .1, .1), (0, 0, 0), self.m), k.box("b", (1, .1, 1), (0, 1, 0), self.m)], "car")
        uv.unwrap(o, 256)
        pieces, at = uv._pieces(o), o.data.uv_layers.active.data
        corners = lambda piece: [i for f in piece for i in o.data.polygons[f].loop_indices]
        for piece in pieces:                                   # marks a new layout would wipe out
            for n, i in enumerate(corners(piece)):
                at[i].uv = (.5, .5) if piece is pieces[0] else at[i].uv * .3
        before = [at[i].uv.copy() for piece in pieces[1:] for i in corners(piece)]
        uv._untangle(o)
        at = o.data.uv_layers.active.data
        self.assertEqual(uv._tangled(o), [])
        self.assertLess(max((at[i].uv - w).length for i, w in zip((i for piece in pieces[1:] for i in corners(piece)), before)), 1e-6)

    def test_a_crease_runs_right_up_to_the_edge_it_meets(self):
        """A crease drawn from well outside the panel, in steps too long to land near its edge by luck."""
        edge = [Vector(q) for q in SQUARE]
        for run in ([(-.83, 0), (.79, 0)], [(-.83, .1), (.79, .33)]):
            pieces = b._runs([run], [edge], .30, .006)
            self.assertEqual(len(pieces), 1)
            for end, side in ((pieces[0][0], -1), (pieces[0][-1], 1)):
                self.assertLess(.5 - side * end.x, .006 + .30 / 100, (run, end))
                self.assertGreater(.5 - side * end.x, .0059, "it may not touch the edge")
        hole = [Vector(q) for q in ((-.1, -.1), (.1, -.1), (.1, .1), (-.1, .1))]
        left, right = b._runs([[(-.83, 0), (.79, 0)]], [edge, hole], .30, .006)
        self.assertTrue(-.11 < left[-1].x < -.1059 and .1059 < right[0].x < .11, (left, right))

    def test_a_dish_can_carry_on_a_panel_with_no_edge_between_them(self):
        """The rim of an open hole is not rolled, and what is let into it is shaded there as the panel is."""
        skin = lambda u, v: (u, .5 * u * u + .3 * v * v, v)
        hole = [(-.15, -.1), (.2, -.1), (.2, .15), (-.15, .15)]
        far = lambda o: max(min((v.co - Vector(skin(*q))).length for v in o.data.vertices) for q in hole)
        shut, open_ = (b.panel("p", skin, SQUARE, self.m, (hole,), step=.15, roll=.004, turn=.02, steps=2, open_=o) for o in ((), (0,)))
        self.assertGreater(far(shut), .001)                   # rolled: nothing is left on the outline itself
        self.assertLess(far(open_), 1e-6)
        for q in hole:                                        # and folded straight back: nothing between the edge itself and the back of the fold
            self.assertGreater(min(d for d in ((v.co - Vector(skin(*q))).length for v in open_.data.vertices) if d > 1e-5), .01)
        rows = [[skin(*q) for q in hole], [(q[0] * .6, .12, q[1] * .6) for q in hole]]
        plain, carried = (b.grid("dish", rows, self.m, around=True, smooth=50) for _ in range(2))
        self.assertIs(b.carry_on(carried, skin, hole), carried)
        self.assertIs(b.carry_on(plain, skin, ()), plain)
        way = lambda o, q: [(Vector(d.vector)).normalized() for l, d in zip(o.data.loops, o.data.attributes[b.FACING].data) if (o.data.vertices[l.vertex_index].co - Vector(skin(*q))).length < 1e-5]
        for q in hole:
            want = Vector((q[0], -1, .6 * q[1])).normalized()
            self.assertTrue(way(open_, q) and way(carried, q))
            with self.subTest(q):
                self.assertGreater(min(n.dot(want) for n in way(carried, q)), .9999)
                self.assertGreater(max(n.dot(want) for n in way(open_, q)), .999)

    def test_bold_letters_have_strokes_fatter_by_what_was_asked(self):
        def wide(bold):
            x = [v.co.x for v in c.letters("I", .1, self.m, bold=bold).data.vertices]
            return max(x) - min(x)
        self.assertAlmostEqual(wide(.04) - wide(0), 2 * .04 * .1, 4)

    def ring_of_blocks(self, spoil=0.0):
        """Four blocks round a hub, each the first one turned; `spoil` moves one corner of the third."""
        turn = lambda i: Matrix.Rotation(math.tau * i / 4, 4, "Z")
        o = k.join([b.move(k.box("lug", (.2, .3, .1), (1, 0, 0), self.m), turn(i)) for i in range(4)] + [k.box("hub", (.4, .4, .4), (0, 0, 0), self.m)], "wheel")
        o.data.vertices[8 * 2].co.x += spoil
        def home(at, normal):
            if Vector(at).length > .6:
                i = round(math.atan2(at.y, at.x) / (math.tau / 4)) % 4
                return i, turn(-i)
        return uv.twins(o, home), turn

    def test_repeats_of_a_part_share_the_first_ones_patch_of_texture(self):
        o, turn = self.ring_of_blocks()
        uv.unwrap(o, 256)
        uv.share(o)
        at, first = o.data.uv_layers.active.data, {}
        spot = lambda p, i, back: (tuple(round(x, 3) + 0.0 for x in back @ o.data.vertices[o.data.loops[i].vertex_index].co), tuple(round(x, 1) + 0.0 for x in back.to_3x3() @ p.normal))
        lugs = [p for p in o.data.polygons if p.center.length > .6]
        self.assertEqual(len(lugs), 24)
        for p in sorted(lugs, key=lambda p: abs(math.atan2(p.center.y, p.center.x)) > .5):
            n = round(math.atan2(p.center.y, p.center.x) / (math.tau / 4)) % 4
            for i in p.loop_indices:
                want = first.setdefault(spot(p, i, turn(-n)), at[i].uv.copy())
                self.assertLess((want - at[i].uv).length, 1e-6)
        self.assertEqual(len(first), 24, "one lug's corners, and no more")
        self.assertNotIn(uv.TWIN, o.data.attributes)
        self.assertEqual(sum(p.hide for p in o.data.polygons), 0)

    def test_a_repeat_that_is_not_the_same_shape_is_refused(self):
        o, _ = self.ring_of_blocks(spoil=.02)
        uv.unwrap(o, 256)
        with self.assertRaises(RuntimeError):
            uv.share(o)

    def test_a_block_can_be_unfolded_in_one_piece(self):
        def pieces(o):
            uv.unwrap(o, 256)
            at, spots = o.data.uv_layers[0].data, {}
            parent = list(range(len(o.data.polygons)))
            find = lambda i: i if parent[i] == i else find(parent[i])
            for p in o.data.polygons:
                for i, v in zip(p.loop_indices, p.vertices):
                    spots.setdefault((v, round(at[i].uv.x, 4), round(at[i].uv.y, 4)), []).append(p.index)
            for s in spots.values():
                for x in s[1:]:
                    parent[find(x)] = find(s[0])
            return len({find(i) for i in range(len(parent))})
        cut = pieces(k.box("a", (1, 1, 1), (0, 0, 0), self.m))
        held = pieces(uv.hold(k.box("b", (1, 1, 1), (0, 0, 0), self.m), lambda e, pts: all(p.z > 0 for p in pts)))
        self.assertEqual((cut, held), (6, 2))

    # several texture sets ----------------------------------------------------------------------------------------------
    def test_each_set_gets_its_own_texture_and_glass_keeps_its_own_surface(self):
        parts = [k.box("a", (1, 1, 1), (0, 0, 0), flat_colour("red", "#C03020")), k.box("b", (1, 1, 1), (2, 0, 0), flat_colour("blue", "#2030C0")),
                 k.box("c", (1, 1, 1), (4, 0, 0), flat_colour("green", "#30A040")), k.box("d", (1, 1, 1), (6, 0, 0), k.glass("glass"))]
        o = bake.bake_sets(k.join(parts, "car_lod0"), {"warm": (("red",), 64), "cool": (("blue", "green"), 128), "spare": (("nothing",), 64)}, thrifty=True)
        self.assertEqual([m.name for m in o.data.materials], ["car_lod0_warm", "car_lod0_cool", "car_lod0_glass"])
        self.assertEqual([bpy.data.images["car_lod0_%s_color" % s].size[0] for s in ("warm", "cool")], [64, 128])
        for x, s, want in ((0, "warm", (.753, .188, .125)), (2, "cool", (.125, .188, .753)), (4, "cool", (.188, .627, .251))):
            got = under(o, "car_lod0_%s_color" % s, lambda p: abs(p.center.x - x) < .6)
            self.assertTrue(np.abs(got - want).max() < .03, (x, got))
            self.assertEqual({o.data.materials[p.material_index].name for p in o.data.polygons if abs(p.center.x - x) < .6}, {"car_lod0_" + s})

    def test_shade_is_baked_with_the_lid_off_or_on_and_never_on_a_mirror(self):
        """An engine under a bonnet must not be black when the bonnet opens; the bonnet's surroundings must be shaded as they stand; a mirror in its housing must not go dark."""
        def shade(shut, bare):
            k.start()
            thing = k.box("engine", (.5, .5, .5), (0, 0, .25), flat_colour("engine", "#808080"))
            pit = b.sheet_mesh("walls", *self.pit(), flat_colour("walls", "#808080"))
            lid = b.bind(k.box("lid", (2, 2, .1), (0, 0, .95), flat_colour("paint", "#808080")), "bonnet")
            o = k.join([thing, pit, lid], "car_lod0")
            o = bake.bake_sets(o, {"under": (("engine", "walls"), 128), "paint": (("paint",), 64)}, ("bonnet",), shut, bare, thrifty=True)
            return under(o, "car_lod0_under_orm", lambda p: p.normal.z > .9 and .3 < p.center.z < .6 and abs(p.center.x) < .3)[0]
        off, on, free = shade((), ()), shade(("under",), ()), shade(("under",), ("engine",))
        self.assertGreater(off, on + .3, "with the lid off the engine sees the sky")
        self.assertLess(on, .35)
        self.assertGreater(free, .95)

    def test_a_shiny_step_does_not_darken_the_paint_beside_it(self):
        """The sill over a bare metal step is as light as the door, because the metal throws the sky back up. Its edge is another material on the same lump: it must be lifted away with the rest, not left behind as a tall black wall."""
        def shade(bright):
            k.start()
            grey, metal = flat_colour("paint", "#808080"), flat_colour("step", "#C0C0C0")
            sill = k.box("sill", (.1, 2, .4), (0, 0, .2), grey)
            step = k.box("step", (.6, 2, .02), (.352, 0, .01), metal)
            step.data.materials.append(flat_colour("edge", "#C0C0C0"))
            bm = bmesh.new()
            bm.from_mesh(step.data)
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(.4, 0, 0), plane_no=(1, 0, 0))
            for face in bm.faces:
                face.material_index = int(face.calc_center_median().x > .4)
            bm.to_mesh(step.data)
            bm.free()
            hollow = k.box("hollow", (.1, 2, .03), (0, 0, -.02), grey)    # what shows in the slot under the step
            tray = k.box("tray", (.6, 2, .02), (.352, 0, -.05), metal)
            o = k.join([sill, hollow, step, tray], "car_lod0")
            o = bake.bake_sets(o, {"paint": (("paint",), 512), "trim": (("step", "edge"), 64)}, bright=bright, thrifty=True)
            shaded = lambda where: under(o, "car_lod0_paint_orm", lambda p: p.normal.x > .9 and p.center.x < .1 and where(p.center.z))[0]
            return shaded(lambda z: z > .1), shaded(lambda z: z < 0), under(o, "car_lod0_trim_orm", lambda p: p.normal.z > .9 and p.center.z > 0)[0]
        there, away = shade(()), shade(("step",))
        self.assertLess(there[0], .8)
        self.assertGreater(away[0], .93, "the sill, with the step out of the way")
        self.assertLess(away[1], .25, "in the hollow under the step, where the metal has no light to throw")
        self.assertAlmostEqual(away[2], there[2], 1, msg="the step itself is still shaded by the sill")

    def test_the_walls_of_a_shut_line_go_dark_and_the_rest_of_the_jamb_does_not(self):
        """In a photograph every gap between panels is a black line. A jamb behind it still has to look right with the door open."""
        def shade(seams):
            k.start()
            grey = flat_colour("paint", "#808080")
            parts = [k.box("post", (.5, .10, .5), (-.2525, 0, .6), grey), b.bind(k.box("door", (.5, .02, .5), (.2525, -.04, .6), grey), "door")]
            o = k.join(parts, "car_lod0")
            bm = bmesh.new()
            bm.from_mesh(o.data)
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, -.03, 0), plane_no=(0, 1, 0))      # the post's side in two: what the door stands beside, and the jamb behind it
            bm.to_mesh(o.data)
            bm.free()
            o = bake.bake_sets(o, {"paint": (("paint",), 256)}, ("door",), seams=seams, thrifty=True)
            of = lambda where: under(o, "car_lod0_paint_orm", where)[0]
            side = lambda p: p.normal.x > .9 and abs(p.center.x + .0025) < .001
            return of(lambda p: side(p) and p.center.y < -.03), of(lambda p: side(p) and p.center.y > -.03), of(lambda p: p.normal.y < -.9)
        plain, dark = shade(()), shade(("paint",))
        self.assertLess(dark[0], .5 * plain[0])
        self.assertGreater(dark[0], .1, "a gap is dark, not a hole in the picture")
        self.assertGreater(dark[1], .8 * plain[1], "the jamb behind the gap")
        self.assertAlmostEqual(dark[2], plain[2], 1)

    @staticmethod
    def pit():
        """A box with no top, seen from inside."""
        v = [Vector((x, y, z)) for z in (0, .9) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        f = [(0, 1, 2, 3)] + [((i + 1) % 4, i, 4 + i, 4 + (i + 1) % 4) for i in range(4)]
        return v, f, [[(v[q[1]] - v[q[0]]).cross(v[q[2]] - v[q[1]]).normalized()] * 4 for q in f]

    # bones and export --------------------------------------------------------------------------------------------------
    def test_a_mesh_only_goes_on_bones_that_exist_and_loose_parts_ride_on_the_body(self):
        bones = {"body": ((0, 0, 0), None), "door_l": ((.8, 0, .5), "body")}
        o = k.join([k.box("shell", (1, 1, 1), (0, 0, 0), self.m), b.bind(k.box("door", (.1, 1, 1), (.8, 0, 0), self.m), "door_l")], "car")
        b.fit(o, b.skeleton("rig", bones))
        on = lambda v: [o.vertex_groups[g.group].name for g in v.groups]
        self.assertEqual({(v.co.x > .7, *on(v)) for v in o.data.vertices}, {(False, "body"), (True, "door_l")})
        stray = b.bind(k.box("x", (1, 1, 1), (0, 0, 0), self.m), "dor_l")
        self.assertRaisesRegex(ValueError, "no bones called dor_l", b.fit, stray, b.skeleton("rig2", bones))

    def test_a_point_the_exporter_gave_no_direction_across_the_surface_gets_one(self):
        o = bake.bake_sets(k.join([k.box("shell", (1.6, 2, 1), (0, 0, 1), flat_colour("trim", "#303030"), .05, 2)], "sliver_lod0"), {"trim": (("trim",), 64)}, thrifty=True)
        o.data.name = "sliver_lod0"

        def read(path, name):
            doc, blob = export._open(path)
            a = doc["accessors"][doc["meshes"][0]["primitives"][0]["attributes"][name]]
            v, kind = doc["bufferViews"][a["bufferView"]], np.dtype(export.KINDS[a["componentType"]])
            step = v.get("byteStride", kind.itemsize * export.WIDE[a["type"]]) // kind.itemsize
            at = v.get("byteOffset", 0) + a.get("byteOffset", 0)
            x = np.frombuffer(blob, kind, a["count"] * step, at).reshape(-1, step)[:, :export.WIDE[a["type"]]]
            return (x / 32767 if a.get("normalized") else x), at, blob
        with tempfile.TemporaryDirectory() as d:
            path = os.path.join(d, "sliver.lod0.glb")
            with mock.patch.object(export, "tighten", lambda p: None):
                export.export([o], path)
            before, at, blob = read(path, "TANGENT")
            with open(path, "rb") as f:
                data = f.read()
            start = data.index(bytes(blob[at:at + 64]))
            with open(path, "wb") as f:                      # what the exporter writes for a sliver with no room of its own in the texture
                f.write(data[:start] + bytes(5 * 16) + data[start + 5 * 16:])
            self.assertEqual(np.linalg.norm(read(path, "TANGENT")[0][:5]), 0)
            export.tighten(path)
            after, n = read(path, "TANGENT")[0], read(path, "NORMAL")[0]
        self.assertGreater(np.linalg.norm(after[:, :3], axis=1).min(), .99)
        self.assertLess(np.abs((after[:5, :3] * n[:5]).sum(1)).max(), .001, "it lies in the surface")
        self.assertEqual(set(np.abs(np.round(after[:, 3], 3))), {1.0})
        self.assertLess(np.abs(after[5:] - before[5:]).max(), .001, "the rest are as they were")

    def test_a_car_on_bones_comes_back_from_its_file_smaller_and_whole(self):
        bones = {"body": ((0, 0, 0), None), "door_l": ((.8, .5, .5), "body")}
        door = b.bind(k.box("door", (.1, 1, 1), (.85, 0, 1), flat_colour("paint", "#C03020"), .02, 2), "door_l")
        o = bake.bake_sets(k.join([k.box("shell", (1.6, 2, 1), (0, 0, 1), flat_colour("trim", "#303030"), .05, 2), door], "car_lod0"), {"paint": (("paint",), 64), "trim": (("trim",), 64)}, thrifty=True)
        o.data.name = "car_lod0"
        rig = b.skeleton("car_lod0_rig", bones)
        b.fit(o, rig)
        with tempfile.TemporaryDirectory() as d:
            path = os.path.join(d, "car.lod0.glb")
            keep, export.tighten = export.tighten, lambda p: None
            try:
                export.export([o, rig], path)
            finally:
                export.tighten = keep
            loose = os.path.getsize(path)
            export.export([o, rig], path)
            self.assertLess(os.path.getsize(path), loose)
            export.read_back(path, [o])
            with open(path, "rb") as f:
                blob = f.read()
            doc = json.loads(blob[20:20 + struct.unpack("<I", blob[12:16])[0]])
            self.assertIn("KHR_mesh_quantization", doc["extensionsRequired"])
            kinds = {n: doc["accessors"][i]["componentType"] for n, i in doc["meshes"][0]["primitives"][0]["attributes"].items()}
            self.assertEqual((kinds["POSITION"], kinds["NORMAL"], kinds["TEXCOORD_0"], kinds["WEIGHTS_0"]), (5126, 5122, 5123, 5121))
            self.assertTrue(all(a.get("byteOffset", 0) % 4 == 0 for a in doc["bufferViews"]))
            self.assertEqual({doc["nodes"][j]["name"] for j in doc["skins"][0]["joints"]}, set(bones))
            start = 28 + struct.unpack("<I", blob[12:16])[0]
            for p in doc["meshes"][0]["primitives"]:
                at = doc["accessors"][p["attributes"]["WEIGHTS_0"]]
                w = np.frombuffer(blob, np.uint8, at["count"] * 4, start + doc["bufferViews"][at["bufferView"]]["byteOffset"]).reshape(-1, 4)
                self.assertEqual(set(w.astype(int).sum(1)), {255}, "every point is wholly shared out among the bones")
            mesh_node = next(i for i, n in enumerate(doc["nodes"]) if "skin" in n)
            self.assertIn(mesh_node, doc["scenes"][0]["nodes"], "a mesh on bones stands on its own")

            still = o.copy()                                       # the same car, sent without its bones
            still.data = o.data
            still.modifiers.clear()
            still.parent = None
            bpy.context.scene.collection.objects.link(still)
            export.export([still], path)
            self.assertRaisesRegex(RuntimeError, "moving parts", export.read_back, path, [o])

    def test_only_surfaces_with_a_lamp_carry_the_lamp_layout(self):
        parts = [k.box("shell", (1, 1, 1), (0, 0, 1), flat_colour("paint", "#C03020")), c.lit(k.box("light", (1, 1, 1), (3, 0, 1), flat_colour("lamp", "#C0C0C0")), "reverse"), k.box("holder", (1, 1, 1), (5, 0, 1), flat_colour("lamp2", "#303030"))]
        o = bake.bake_sets(k.join(parts, "car_lod0"), {"paint": (("paint",), 64), "lamp": (("lamp", "lamp2"), 64)}, thrifty=True)
        o.data.name = "car_lod0"
        c.lamp_strip(o)
        with tempfile.TemporaryDirectory() as d:
            path = os.path.join(d, "car.lod0.glb")
            export.export([o], path)
            export.read_back(path, [o])
            with open(path, "rb") as f:
                blob = f.read()
        start = 28 + struct.unpack("<I", blob[12:16])[0]
        doc, got = json.loads(blob[20:start - 8]), {}
        for p in doc["meshes"][0]["primitives"]:
            i = p["attributes"].get("TEXCOORD_1")
            name = doc["materials"][p["material"]]["name"].split("_")[-1]
            if i is None:
                got[name] = None
            else:
                a = doc["accessors"][i]
                u = np.frombuffer(blob, np.uint16, a["count"] * 2, start + doc["bufferViews"][a["bufferView"]]["byteOffset"]).reshape(-1, 2)[:, 0] / 65535
                got[name] = set((u * (len(c.LAMPS) + 1)).astype(int).tolist())
        self.assertEqual(got, {"paint": None, "lamp": {0, c.LAMPS.index("reverse") + 1}})

    def bump_picture(self, name, slope):
        """A 256 pixel bump texture named `name` that leans sideways by slope(x, y), and its true bytes, top row first."""
        y, x = np.mgrid[0:256, 0:256]
        sx = slope(x, y)
        n = np.dstack([sx, np.zeros_like(sx), np.sqrt(1 - sx ** 2)]) * .5 + .5
        i = bpy.data.images.new(name, 256, 256)
        i.pixels = np.dstack([n, np.ones((256, 256))])[::-1].astype(np.float32).ravel()
        self.addCleanup(bpy.data.images.remove, i)
        return np.round(n * 255).astype(int)

    def test_smooth_bumps_come_through_without_blocks(self):
        """The rounded edge of a panel: a gentle lean over a dozen pixels, flat either side. Photograph compression turned these into rows of small square dents."""
        true = self.bump_picture("door_normal", lambda x, y: .35 * np.exp(-((x - 128 - 40 * np.sin(y / 60)) / 6) ** 2))
        saved = export.bumps("door_normal")
        self.assertLessEqual(len(saved), k.standard()["textures"]["bump_kb"] * 1024 / 64)
        self.assertLessEqual(np.abs(np.asarray(Image.open(io.BytesIO(saved)).convert("RGB")).astype(int) - true).max(), 1)

    def test_busy_bumps_give_up_exactness_to_stay_small(self):
        rng = np.random.default_rng(5)
        true = self.bump_picture("cloth_normal", lambda x, y: rng.uniform(-.5, .5, x.shape))
        saved = export.bumps("cloth_normal")
        exact = io.BytesIO()
        Image.fromarray(true.astype(np.uint8)).save(exact, "WEBP", lossless=True)
        self.assertLess(len(saved), len(exact.getvalue()) / 2)

    def test_only_bump_textures_are_saved_this_way(self):
        self.bump_picture("door_color", lambda x, y: x * 0.0)
        self.assertIsNone(export.bumps("door_color"))
        self.assertIsNone(export.bumps("not_there_normal"))

    def test_a_cushion_has_round_corners_not_cut_ones(self):
        o = c.cushion("rest", [((0, y, 0), 1, 1, 0) for y in (0, 1)], self.m, 16, 3.4)
        ring = [(v.co.x, v.co.z) for v in o.data.vertices if v.co.y < .5]
        ring.sort(key=lambda p: math.atan2(p[1], p[0]))
        for (ax, az), (bx, bz) in zip(ring, ring[1:] + ring[:1]):  # the middle of every flat side, against the true curve
            x, z = (ax + bx) / 2, (az + bz) / 2
            self.assertGreater((abs(x) ** 3.4 + abs(z) ** 3.4) ** (1 / 3.4), .97)

    def test_a_pressed_rib_is_softer_than_a_square_one_and_costs_less(self):
        std = asset.standard()
        for high in (.004, -.004):                           # standing up on a step, hanging under a floor
            with self.subTest(high):
                o = k.rib("rib", (.5, .02, high), (1, 2, 3), self.m)
                z = [v.co.z for v in o.data.vertices]
                self.assertAlmostEqual(min(z), 3 + min(high, 0), 5)
                self.assertAlmostEqual(max(z), 3 + max(high, 0), 5)
                self.assertEqual(mesh.faults(o)["inside_out"], 0)
                self.assertTrue(all(p.normal.z * high > 0 for p in o.data.polygons))    # every face can be seen from the side it stands out on
                self.assertLess(mesh.triangles(o), mesh.triangles(k.box("box", (.5, .02, .004), (0, 0, 0), self.m)))
                self.assertEqual(asset.sharpness(o, std), 0)
        self.assertEqual(asset.sharpness(k.box("box", (.5, .04, .04), (0, 0, 0), self.m), std), 1)

    # whole assets ------------------------------------------------------------------------------------------------------
    def test_a_vehicle_with_too_many_sharp_edges_is_refused_before_it_is_baked(self):
        recipe = 'import factory as k\nm, g = k.painted("paint", "#888888"), k.painted("glass", "#888888")\nSETS = [{"paint": (("paint",%s), 64)}] * 2\nBONES = {"body": ((0, 0, 0), None)}\n' \
                 'RECORD = {"id": "%s", "class": "prop", "size_m": [1, 1, 1], "origin": "base", "references": [], "licence": "own work"}\n' \
                 'def build(d):\n    return k.join([k.box("a", (1, 1, 1), (0, 0, .5), m%s), k.box("b", (.2, .2, .2), (0, 0, 1.2), g%s)], "%s")\ndef collision():\n    return [k.box("box", (1, 1, 1), (0, 0, .5), m)]\n'
        with tempfile.TemporaryDirectory() as d:
            for name, also, edge, refused in (("crate", "", "", True), ("chest", "", ", .05, 3", False), ("trunk", '"glass",', "", False)):     # square with bare glass; rounded; square, with every edge baked
                path = os.path.join(d, "assets/source/props", name, name + ".py")
                os.makedirs(os.path.dirname(path))
                with open(path, "w") as f:
                    f.write(recipe % (also, name, edge, edge, name))
                with self.subTest(name), mock.patch.object(asset, "bake_sets", side_effect=RuntimeError("baked")):
                    with self.assertRaises(ValueError if refused else RuntimeError) as e:
                        asset.produce(path, None, True, os.path.join(d, "out"))
                    self.assertIn("knife-sharp" if refused else "baked", str(e.exception))

    def test_a_recipe_you_can_see_through_is_refused(self):
        recipe = 'import bmesh\nimport factory as k\nm = k.painted("paint", "#888888")\nSETS = [{"paint": (("paint",), 64)}] * %d\nBONES = {"body": ((0, 0, 0), None)}\nEYES = ((0, 0, .5),)\nHIDDEN = %r\n' \
                 'RECORD = {"id": "%s", "class": "prop", "size_m": [1, 1, 1], "origin": "base", "references": [], "licence": "own work"}\n' \
                 'def walls(size, turned):\n    o = k.box("w", (size, size, size), (0, 0, .5), m)\n    q = bmesh.new()\n    q.from_mesh(o.data)\n    bmesh.ops.split_edges(q, edges=q.edges)\n' \
                 '    if turned:\n        bmesh.ops.reverse_faces(q, faces=q.faces)\n    q.to_mesh(o.data)\n    return o\n' \
                 'def build(d):\n    return k.join([walls(*w) for w in %s], "%s")\ndef collision():\n    return [k.box("box", (1, 1, 1), (0, 0, .5), m)]\n'
        levels = len(asset.budget("prop", asset.standard()))
        lined, bare, inside_out = [(1, False), (.98, True)], [(1, False)], [(1, True)]
        with tempfile.TemporaryDirectory() as d:
            for name, walls, hidden, why in (
                    ("shed", bare, (), "from (0, 0, 0.5)"),                  # nothing faces the person sitting in it
                    ("crate", inside_out, (), "from outside"),                # right from the seat, gone from the street
                    ("hut", lined, (), None),
                    ("den", lined, ("paint",), "from (0, 0, 0.5)"),           # lined with something nobody should see
                    ("barn", "(%r if d < %d else %r)" % (lined, levels - 1, inside_out), (), "barn_lod%d can be seen through, or shows its works, from outside" % (levels - 1))):    # only the far version is wrong
                path = os.path.join(d, "assets/source/props", name, name + ".py")
                os.makedirs(os.path.dirname(path))
                with open(path, "w") as f:
                    f.write(recipe % (levels, hidden, name, walls, name))
                said = ""
                try:
                    asset.produce(path, None, True, os.path.join(d, "out"))
                except Exception as e:
                    said = str(e)
                with self.subTest(name):
                    self.assertTrue(why in said if why else not re.search("seen through|has faults|Error", said), said)

    def test_a_lid_on_a_ring_with_a_hollow_leaves_the_hollow_open(self):
        """The floor of a car has the wheels cut out of it. Filled in, a dark sheet ran straight through every tyre."""
        from carkit.car import cap
        floor = [(-1, -2), (1, -2), (1, -1.5), (.5, -1.5), (.5, -.5), (1, -.5), (1, 2), (-1, 2), (-1, -.5), (-.5, -.5), (-.5, -1.5), (-1, -1.5)]
        for ring in (floor, floor[::-1]):
            o = cap("floor", [Vector((x, y, .4)) for x, y in ring], flat_colour("under", "#101010"), Vector((0, 0, -1)))
            self.assertAlmostEqual(sum(p.area for p in o.data.polygons), 7.0, places=5)
            self.assertAlmostEqual(area_facing(o, (0, 0, -1)), 7.0, places=5)
            for x in (-.75, .75):
                self.assertFalse(o.ray_cast(Vector((x, -1, 0)), Vector((0, 0, 1)))[0], "the floor runs through the wheel at x = %g" % x)


@unittest.skipUnless(k, "needs Blender")
class WholeVehicleKit(unittest.TestCase):
    """tools/art/carkit: what the sixteen lighter vehicles and their wheels are made with."""

    TYRE = {"radius": .386, "half": .1335, "seat": .2032}

    def setUp(self):
        k.start()
        from carkit import wheels
        self.w = wheels

    def rubber(self, **more):
        t = {**self.TYRE, **self.w.terrain(.1335), **more}
        return self.w.tyre(t, self.w.materials(t), 0)

    def test_a_tyre_is_six_equal_pieces_that_share_one_patch_of_texture(self):
        for o in self.rubber():
            n = self.w.ROUND
            twin = [d.value for d in o.data.attributes[uv.TWIN].data]
            self.assertEqual({i: twin.count(i) for i in range(1, n + 1)}, {i: len(twin) // n for i in range(1, n + 1)}, o.name)
            home = [Vector(d.vector) for d in o.data.attributes[uv.HOME].data]
            first = [Vector(v.co) for v in o.data.vertices]
            for f in list(o.data.polygons)[:: max(1, len(twin) // 60)]:
                back = Matrix.Rotation(2 * math.pi / n * (twin[f.index] - 1), 4, "X")
                for c_ in f.loop_indices:
                    self.assertLess((back @ first[o.data.loops[c_].vertex_index] - home[c_]).length, 1e-4)

    def test_cutting_a_tyre_into_pieces_leaves_no_slits_and_does_not_change_its_size(self):
        whole = self.rubber()[0]
        bm = bmesh.new()
        bm.from_mesh(whole.data)
        open_ = [e for e in bm.edges if len(e.link_faces) == 1]
        self.assertTrue(all(abs(math.hypot(v.co.y, v.co.z) - self.TYRE["seat"]) < .02 for e in open_ for v in e.verts), "open anywhere but at the rim")
        self.assertAlmostEqual(max(v.co.x for v in bm.verts), .1335, places=3)
        bm.free()

    def test_blocks_that_would_not_meet_up_round_the_tyre_are_refused(self):
        with self.assertRaises(ValueError):
            self.rubber(**self.w.terrain(.1335, 50))

    def test_a_part_turned_over_takes_its_shading_with_it(self):
        from carkit.car import turn_over
        bpy.ops.mesh.primitive_plane_add()
        o = bpy.context.object
        kept = o.data.attributes.new(b.FACING, "FLOAT_VECTOR", "CORNER")
        for d in kept.data:
            d.vector = (.1, 0, .99)
        turn_over(o)
        for f in o.data.polygons:
            for c_ in f.loop_indices:
                self.assertGreater(Vector(o.data.attributes[b.FACING].data[c_].vector).dot(f.normal), .9)

    def test_no_daylight_shows_along_the_foot_of_the_passenger_door(self):
        """Side trim that stopped level with the carpet left a bright hairline where the two met."""
        import importlib.util
        import math
        from mathutils.bvhtree import BVHTree
        spec = importlib.util.spec_from_file_location("coupe", os.path.join(ROOT, "assets/source/vehicles/kingfisher_coupe/kingfisher_coupe.py"))
        recipe = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(recipe)
        o = asset.split(recipe.build(0))
        o.data.calc_loop_triangles()
        tris = list(o.data.loop_triangles)
        tree, eye, out = BVHTree.FromPolygons([v.co for v in o.data.vertices], [t.vertices for t in tris], all_triangles=True), Vector(recipe.EYES[0]), 0
        for along in range(-25, 0):
            for step in range(300):                          # from the passenger's floor up to half way up the door, in fine steps
                down = math.radians(52 + step * .05)
                way, at, closed = Vector((math.sin(down), along * .036, -math.cos(down))).normalized(), eye, False
                for _ in range(30):
                    hit, face, n, _far = tree.ray_cast(at, way)
                    if n is None:
                        break
                    if face.dot(way) < 0:                    # only the side that faces the driver is drawn
                        closed = True
                        break
                    at = hit + way * 1e-4
                out += not closed
        self.assertEqual(out, 0)

    def test_nothing_from_the_cabin_comes_out_through_the_side(self):
        """The trim round an upright windscreen, made wide to fill a deep header, once ran off the edge of the roof and came out through the door sill as a black square."""
        import importlib.util
        from mathutils.bvhtree import BVHTree
        spec = importlib.util.spec_from_file_location("troopy", os.path.join(ROOT, "assets/source/vehicles/troopy_carrier/troopy_carrier.py"))
        recipe = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(recipe)
        o = asset.split(recipe.build(0))
        o.data.calc_loop_triangles()
        tris = list(o.data.loop_triangles)
        made_of = [o.data.materials[t.material_index].name.split(".")[0] for t in tris]
        tree = BVHTree.FromPolygons([v.co for v in o.data.vertices], [t.vertices for t in tris], all_triangles=True)
        out = [(y, z) for y in range(-110, 125) for z in range(20, 60) for hit, n in [tree.ray_cast(Vector((-3, y * .02, z * .02)), Vector((1, 0, 0)))[0:3:2]]
               if n is not None and hit.x < -.7 and made_of[n] in ("lining", "vinyl", "carpet")]      # further in is the wheel housing, through the arch
        self.assertEqual(out, [])

    def test_no_daylight_shows_round_the_dash_from_the_drivers_seat(self):
        """The corners by the pillars once looked out through the engine bay: too small a hole for the gate to count, and plain to see in the game."""
        import importlib.util
        from mathutils.bvhtree import BVHTree
        spec = importlib.util.spec_from_file_location("monarch", os.path.join(ROOT, "assets/source/vehicles/monarch_wagon/monarch_wagon.py"))
        recipe = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(recipe)
        o = asset.split(recipe.build(0))
        o.data.calc_loop_triangles()
        tris = list(o.data.loop_triangles)
        made_of = [o.data.materials[t.material_index].name.split(".")[0] for t in tris]
        tree = BVHTree.FromPolygons([v.co for v in o.data.vertices], [t.vertices for t in tris], all_triangles=True)
        out = 0
        for i in range(-120, 121):                            # half a degree apart, a quarter turn each side
            for j in range(-70, 1):
                a, up = math.radians(i * .5), math.radians(j * .5)
                way, at = Vector((-math.sin(a) * math.cos(up), -math.cos(a) * math.cos(up), math.sin(up))), Vector(recipe.EYES[0])
                for _ in range(20):
                    hit, normal, n, _far = tree.ray_cast(at, way)
                    if n is None or "glass" in made_of[n] or normal.dot(way) < 0:
                        break
                    if made_of[n] == "paint":                 # the back of a panel, which the game does not draw: you would see straight past it
                        out += 1
                        break
                    at = hit + way * 1e-4
        self.assertLess(out, 20)


if __name__ == "__main__":
    unittest.main()
