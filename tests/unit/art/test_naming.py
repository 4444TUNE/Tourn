"""Names, folders and the batch builder's bookkeeping. No Blender. Run: python3 -m unittest discover -s tests/unit/art"""
import json
import os
import sys
import tempfile
import unittest
from unittest import mock

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
sys.path.insert(0, os.path.join(ROOT, "tools/art"))
import make  # noqa: E402
import naming  # noqa: E402

RECIPE = 'VARIANTS = {"%s_red": {}, "%s_blue": {}}\nRECORD = {"id": "%s"}\nraise SystemExit("a recipe must not be run to be listed")\n'


class CarKit(unittest.TestCase):
    """A vehicle goes stale when a part of the car kit it is made with changes, and only then."""

    def parts(self, text, files):
        with tempfile.TemporaryDirectory() as d, mock.patch.object(naming, "HERE", d):
            os.mkdir(os.path.join(d, "carkit"))
            for name, body in files.items():
                with open(os.path.join(d, "carkit", name + ".py"), "w") as f:
                    f.write(body)
            with open(os.path.join(d, "recipe.py"), "w") as f:
                f.write(text)
            return [os.path.basename(p)[:-3] for p in naming.kit_parts(os.path.join(d, "recipe.py"))]

    FILES = {"__init__": "from . import cabin, wheels\n", "cabin": "from .hull import Hull\n", "hull": "import math\n", "wheels": "from . import finish as f\n", "finish": ""}

    def test_a_recipe_without_the_kit_has_none_of_it(self):
        self.assertEqual(self.parts("import bpy\n", self.FILES), [])

    def test_a_wheel_has_only_what_wheels_are_made_with(self):
        self.assertEqual(self.parts("from carkit.wheels import recipe\n", self.FILES), ["finish", "wheels"])

    def test_a_body_has_all_of_it(self):
        self.assertEqual(self.parts("import carkit as q\n", self.FILES), sorted(self.FILES))


class Names(unittest.TestCase):
    def test_good_names(self):
        for n in ("roo_sign", "drum_letterbox", "tank_22500", "a"):
            self.assertEqual(naming.faults(n), [], n)

    def test_bad_names(self):
        for n in ("RooSign", "roo-sign", "roo sign", "_roo", "roo__sign", "roo_", "4wd_ute", "", None, "x" * 41, "tank_v2", "tank_final", "toyota_ute", "nissan_patrol"):
            self.assertTrue(naming.faults(n), n)

    def test_files_live_in_their_category(self):
        at = naming.files("tank_red", "infrastructure", "tank", root="/p")
        self.assertEqual(at["recipe"], "/p/assets/source/infrastructure/tank/tank.py")
        self.assertEqual(at["blend"], "/p/assets/source/infrastructure/tank/tank_red.blend")
        self.assertEqual(at["lod"](1), "/p/assets/exports/infrastructure/tank_red/tank_red.lod1.glb")
        self.assertRaises(ValueError, naming.files, "tank", "stuff")

    def test_category_comes_from_the_folder(self):
        self.assertEqual(naming.category_of("/p/assets/source/marine/dinghy/dinghy.py"), "marine")
        self.assertEqual(naming.category_of("/tmp/dinghy.asset.json"), None)

    def test_every_category_has_its_three_folders(self):
        for home in ("source", "exports", "previews"):
            for c in naming.CATEGORIES:
                self.assertTrue(os.path.isdir(os.path.join(ROOT, "assets", home, c)), "%s/%s" % (home, c))


class Batch(unittest.TestCase):
    """A made-up project with two recipes and six assets."""

    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.root = t.name
        for cat, name in (("roads", "post"), ("props", "drum")):
            at = naming.files(name, cat, root=self.root)
            os.makedirs(os.path.dirname(at["recipe"]))
            with open(at["recipe"], "w") as f:
                f.write(RECIPE % (name, name, name))
        for target in ("naming.ROOT", "make.ROOT"):
            p = mock.patch(target, self.root)
            p.start()
            self.addCleanup(p.stop)
        for f in (naming.files, naming.recipes):                 # both default to the real project
            p = mock.patch.object(f, "__defaults__", tuple(self.root if x == ROOT else x for x in f.__defaults__))
            p.start()
            self.addCleanup(p.stop)

    def record(self, name, cat, recipe, **changes):
        at = naming.files(name, cat, recipe)
        os.makedirs(at["folder"], exist_ok=True)
        r = {"id": name, "category": cat, "class": "roadside", "size_m": [0.5, 1.2, 0.5], "origin": "ground", "blender": naming.STANDARD["blender"], "built_from": naming.fingerprint(at["recipe"])}
        with open(at["record"], "w") as f:
            json.dump(dict(r, **changes), f)

    def test_one_recipe_can_make_many_assets_and_is_never_run_to_find_out(self):
        self.assertEqual(sorted(make.assets()), ["drum", "drum_blue", "drum_red", "post", "post_blue", "post_red"])

    def test_two_recipes_may_not_make_the_same_asset(self):
        with open(naming.files("post", "roads")["recipe"], "w") as f:
            f.write(RECIPE % ("drum", "x", "post"))
        self.assertRaises(SystemExit, make.assets)

    def test_only_what_is_out_of_date_is_built(self):
        path = naming.files("drum", "props")["recipe"]
        self.assertEqual(make.state("drum", path, "props"), "missing")
        self.record("drum", "props", "drum")
        self.assertEqual(make.state("drum", path, "props"), "ready")
        with open(path, "a") as f:
            f.write("# changed\n")
        self.assertEqual(make.state("drum", path, "props"), "stale")
        self.record("drum", "props", "drum", blender="4.0.2")
        self.assertEqual(make.state("drum", path, "props"), "stale")

    def test_a_recipe_in_several_files_is_out_of_date_when_any_of_them_changes(self):
        path = naming.files("drum", "props")["recipe"]
        beside = os.path.join(os.path.dirname(path), "lid.py")
        with open(beside, "w") as f:
            f.write("ROUND = 1\n")
        self.record("drum", "props", "drum")
        self.assertEqual(make.state("drum", path, "props"), "ready")
        with open(beside, "a") as f:
            f.write("ROUND = 2\n")
        self.assertEqual(make.state("drum", path, "props"), "stale")

    def test_the_catalogue_says_what_moves_and_what_colour_it_was_painted(self):
        joints, paint = {"door_l": {"axis": [0, 1, 0], "open": 66}}, {"colour": "#e8e2d2", "dust": "#b08a6c"}
        self.record("drum", "props", "drum")
        self.record("post", "roads", "post", joints=joints, paint=paint)
        with mock.patch("builtins.print"):
            make.index()
        with open(os.path.join(self.root, "assets/exports/index.json")) as f:
            rows = {r["id"]: r for r in json.load(f)["assets"]}
        self.assertEqual((rows["post"]["joints"], rows["post"]["paint"]), (joints, paint))
        self.assertFalse({"joints", "paint"} & set(rows["drum"]))

    def test_one_failure_does_not_stop_the_rest(self):
        def fake(code, recipe, name, **_):
            return name != "drum_red", "it broke"
        with mock.patch.object(make, "in_blender", fake), mock.patch("builtins.print") as said:
            self.assertEqual(make.main(["build", "--all", "-j", "3"]), 1)
        said = "\n".join(" ".join(map(str, c.args)) for c in said.call_args_list)
        self.assertEqual((said.count(" ok "), said.count("FAILED")), (5, 1))
        self.assertIn("NOT DONE: drum_red", said)

    def test_a_dry_run_bakes_nothing_and_keeps_out_of_the_project(self):
        with mock.patch.object(make, "in_blender", return_value=(True, "")) as run, mock.patch("builtins.print"):
            self.assertEqual(make.main(["dry", "drum"]), 0)
        (code, recipe, name, out), = (c.args for c in run.call_args_list)
        self.assertEqual((os.path.basename(recipe), name), ("drum.py", "drum"))
        self.assertIn("only=-1", code)                       # no detail level has this number, so none is baked
        self.assertFalse(os.path.abspath(out).startswith((self.root + os.sep, ROOT + os.sep)))

    def test_picking_by_category(self):
        with mock.patch.object(make, "in_blender", return_value=(True, "")) as run, mock.patch("builtins.print"):
            self.assertEqual(make.main(["build", "--category", "roads"]), 0)
        self.assertEqual(sorted(c.args[2] for c in run.call_args_list), ["post", "post_blue", "post_red"])

    def test_an_unknown_name_is_refused(self):
        with self.assertRaises(SystemExit) as e:
            make.main(["build", "windmill"])
        self.assertIn("windmill", str(e.exception))

    def test_the_catalogue_lists_what_exists_and_grows_the_distances_with_size(self):
        self.record("drum", "props", "drum")
        self.record("post", "roads", "post", size_m=[1, 12, 1])
        with mock.patch("builtins.print"):
            make.index()
        with open(os.path.join(self.root, "assets/exports/index.json")) as f:
            rows = {r["id"]: r for r in json.load(f)["assets"]}
        self.assertEqual(sorted(rows), ["drum", "post"])
        self.assertEqual((rows["drum"]["folder"], rows["drum"]["lods"][2], rows["drum"]["switch_m"], rows["drum"]["hide_m"]), ("props/drum", "drum.lod2.glb", [10, 50], 300))
        self.assertEqual(rows["post"]["switch_m"], [30, 150])

    def test_a_new_recipe_starts_from_the_template_and_never_overwrites(self):
        with mock.patch("builtins.print"):
            self.assertEqual(make.main(["new", "marine", "tin_dinghy"]), 0)
        with open(naming.files("tin_dinghy", "marine")["recipe"]) as f:
            compile(f.read(), "tin_dinghy", "exec")
        self.assertIn("tin_dinghy", make.assets())
        self.assertRaises(SystemExit, make.main, ["new", "marine", "tin_dinghy"])
        self.assertRaises(SystemExit, make.main, ["new", "marine", "toyota_boat"])


if __name__ == "__main__":
    unittest.main()
