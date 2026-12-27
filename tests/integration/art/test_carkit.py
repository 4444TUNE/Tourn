"""The tools that make vehicles do what they say, in the real Blender: pressed panels, parts the right way out, several texture sets, bones, lamps. Run with the rest of this folder."""
import io
import json
import math
import os
import struct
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
    from PIL import Image
    from mathutils import Vector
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

    # parts ------------------------------------------------------------------------------------------------------------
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
        at = {x > 1.5: {round(o.data.uv_layers["Lamps"].data[i].uv.x * 11 - .5, 3) for p in o.data.polygons if (p.center.x > 1.5) == (x > 1.5) for i in p.loop_indices} for x in (0, 3)}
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
                got[name] = set((u * 11).astype(int).tolist())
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

    # whole assets ------------------------------------------------------------------------------------------------------
    def test_a_recipe_you_can_see_through_from_the_seat_is_refused(self):
        recipe = 'import factory as k\nfrom factory import bodywork as b\nm = k.painted("paint", "#888888")\nSETS = [{"paint": (("paint",), 64)}] * 2\nBONES = {"body": ((0, 0, 0), None)}\nEYES = ((0, 0, .5),)\n' \
                 'RECORD = {"id": "%s", "class": "prop", "size_m": [1, 1, 1], "origin": "base", "references": [], "licence": "own work"}\n' \
                 'def build(d):\n    o = k.box("%s", (1, 1, 1), (0, 0, .5), m)\n    %s\n    return o\ndef collision():\n    return [k.box("box", (1, 1, 1), (0, 0, .5), m)]\n'
        with tempfile.TemporaryDirectory() as d:
            for name, turn, why in (("shed", "pass", "can be seen through from"), ("hut", "o.data.flip_normals()", None)):
                path = os.path.join(d, "assets/source/props", name, name + ".py")
                os.makedirs(os.path.dirname(path))
                with open(path, "w") as f:
                    f.write(recipe % (name, name, turn))
                said = ""
                try:
                    asset.produce(path, None, True, os.path.join(d, "out"))
                except Exception as e:
                    said = str(e)
                with self.subTest(name):
                    self.assertTrue(why in said if why else "seen through" not in said, said)


if __name__ == "__main__":
    unittest.main()
