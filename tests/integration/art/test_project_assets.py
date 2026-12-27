"""Every finished asset in the project passes the machine check and is in the register. Run: python3 -m unittest discover -s tests/integration/art"""
import glob
import json
import os
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
sys.path.insert(0, os.path.join(ROOT, "tools/art"))
import check_asset as gate  # noqa: E402


class ProjectAssets(unittest.TestCase):
    def setUp(self):
        self.records = glob.glob(os.path.join(ROOT, "assets/exports/**/*.asset.json"), recursive=True)
        with open(os.path.join(ROOT, "design/art/asset-register.md")) as f:
            self.register = f.read()

    def test_every_asset_passes_the_machine_check(self):
        self.assertTrue(self.records)
        for path in self.records:
            with self.subTest(os.path.basename(path)):
                self.assertEqual([i for i in gate.check_asset(path).items if i[0] == "FAIL"], [])

    def test_no_model_without_a_record(self):
        known = {p[:-len(".asset.json")] for p in self.records}
        models = glob.glob(os.path.join(ROOT, "assets/exports/**/*.glb"), recursive=True)
        self.assertEqual([m for m in models if m.rsplit(".", 2)[0] not in known], [])

    def test_every_asset_and_surface_is_in_the_register(self):
        names = [os.path.basename(p)[:-len(".asset.json")] for p in self.records] + os.listdir(os.path.join(ROOT, "assets/materials"))
        self.assertEqual([n for n in names if "`%s`" % n not in self.register], [])

    def test_every_surface_has_its_three_maps_and_true_size(self):
        for path in glob.glob(os.path.join(ROOT, "assets/materials/*")):
            with self.subTest(os.path.basename(path)):
                with open(os.path.join(path, "material.json")) as f:
                    m = json.load(f)
                self.assertTrue({"color.webp", "normal.webp", "orm.webp"} <= set(os.listdir(path)))
                self.assertTrue(all(0.5 <= side <= 4 for side in m["tile_m"]))


if __name__ == "__main__":
    unittest.main()
