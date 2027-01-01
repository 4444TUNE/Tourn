"""Every finished asset in the project passes the machine check and is in the register. Run: python3 -m unittest discover -s tests/integration/art"""
import glob
import json
import os
import re
import struct
import sys
import unittest

import numpy as np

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

    def test_the_paint_on_every_finished_vehicle_is_under_lacquer(self):
        """In the files the game loads, near, middle and far. A whole bake once came out matt because one colour among the paints had been made without it."""
        cars = [p for p in glob.glob(os.path.join(ROOT, "assets/exports/vehicles/**/*.lod*.glb"), recursive=True) if "_wheel" not in p]
        self.assertTrue(cars)
        for path in cars:
            with self.subTest(os.path.basename(path)), open(path, "rb") as f:
                head = f.read(20)
                paints = [m for m in json.loads(f.read(struct.unpack("<I", head[12:16])[0]))["materials"] if m["name"].endswith("_paint")]
                self.assertTrue(paints)
                for m in paints:
                    coat = m.get("extensions", {}).get("KHR_materials_clearcoat", {})
                    self.assertEqual(coat.get("clearcoatFactor"), 1)
                    self.assertTrue(0.01 < coat.get("clearcoatRoughnessFactor", 0) < 0.1)

    def test_every_finished_vehicle_has_all_its_lamps(self):
        """Seven cars once went to the bake with one red lens at the back, wired as a tail lamp and nothing else: no indicators behind, and no reversing lamp."""
        with open(os.path.join(ROOT, "tools/art/factory/carparts.py")) as f:
            names = re.findall(r'"(\w+)"', re.search(r"^LAMPS = \(([^)]*)\)", f.read(), re.M).group(1))
        with open(os.path.join(ROOT, "apps/game/src/data/vehicles/vehicles.json")) as f:
            cars = {k: v for k, v in json.load(f)["items"].items() if v.get("model")}
        self.assertTrue(cars)
        for car, v in cars.items():
            bike = v["category"] in ("motorcycle", "dirt-bike")
            path = os.path.join(ROOT, "assets/exports/vehicles", v["model"]["body"], v["model"]["body"] + ".lod0.glb")
            if not os.path.exists(path):
                continue
            with self.subTest(car), open(path, "rb") as f:
                model, lit = gate.Model(f.read()), {}
                for mesh in model.doc["meshes"]:
                    for p in mesh["primitives"]:
                        at, strip = (model._accessor(p["attributes"][k]) if k in p["attributes"] else None for k in ("POSITION", "TEXCOORD_1"))
                        if strip is None:
                            continue
                        square = np.floor(strip[:, 0] * (len(names) + 1)).astype(int)
                        for i, name in enumerate(names, 1):
                            if (square == i).any():
                                lit.setdefault(name, []).append(at[square == i])
                lit = {k: np.concatenate(q) for k, q in lit.items()}     # x is the car's left, z its front
                ends = lambda name: {("front" if z > 0 else "back") for z in lit[name][:, 2]} if name in lit else set()
                want = {"magpiemx": {}, "magpietrail": {"headLeft": "front", "tailLeft": "back"}}.get(car, {"headLeft": "front", "tailLeft": "back", "turnLeft": "front back", "turnRight": "front back"})
                if not bike:
                    want = {**want, "headRight": "front", "tailRight": "back", "reverse": "back"}
                self.assertEqual({k: ends(k) for k in want}, {k: set(q.split()) for k, q in want.items()})
                for side, sign in (("Left", 1), ("Right", -1)):
                    for name in ("head", "tail", "turn"):
                        if not bike and name + side in lit:
                            self.assertGreater(float((lit[name + side][:, 0] * sign).min()), 0, "%s%s is on the wrong side" % (name, side))

    def test_every_lamp_can_be_seen_from_where_the_others_drive(self):
        """The prime mover's tail lamps were all there, and shut in between its mudguards and its mudflaps."""
        with open(os.path.join(ROOT, "tools/art/factory/carparts.py")) as f:
            names = re.findall(r'"(\w+)"', re.search(r"^LAMPS = \(([^)]*)\)", f.read(), re.M).group(1))
        with open(os.path.join(ROOT, "apps/game/src/data/vehicles/vehicles.json")) as f:
            bodies = {k: v["model"]["body"] for k, v in json.load(f)["items"].items() if v.get("model")}
        for car, body in bodies.items():
            with self.subTest(car), open(os.path.join(ROOT, "assets/exports/vehicles", body, body + ".lod0.glb"), "rb") as f:
                model, tris, lamp = gate.Model(f.read()), [], []
                for mesh in model.doc["meshes"]:
                    for p in mesh["primitives"]:
                        clear = model.doc["materials"][p["material"]].get("alphaMode") == "BLEND"
                        at = model._accessor(p["attributes"]["POSITION"])
                        square = np.floor(model._accessor(p["attributes"]["TEXCOORD_1"])[:, 0] * (len(names) + 1)).astype(int) if "TEXCOORD_1" in p["attributes"] else np.zeros(len(at), int)
                        t = model._accessor(p["indices"]).reshape(-1, 3).astype(int)
                        keep = (square[t[:, 0]] > 0) | (not clear)      # a clear cover hides nothing
                        tris.append(at[t[keep]]), lamp.append(square[t[keep, 0]])
                tris, lamp = np.concatenate(tris).astype(float), np.concatenate(lamp)
                a, u, v = tris[:, 0], tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0]
                face = np.cross(u, v)
                for i, name in enumerate(names, 1):
                    if name in ("dash", "plate"):          # the dials' light is the driver's own, and the number plate's shines down on the plate
                        continue
                    for end, sign in (("front", 1), ("back", -1)):
                        mine = np.where((lamp == i) & (tris[:, :, 2].mean(1) * sign > 0))[0]
                        if not len(mine):
                            continue
                        best, out = 0.0, 1 if a[mine, 0].mean() > 0 else -1
                        for side in (0, 5 * out):                # from straight ahead or behind, and from the next lane
                            eye = np.array([side, 1.6, 14 * sign])
                            to = eye - tris[mine].mean(1)
                            size = (face[mine] * to).sum(1) / np.linalg.norm(to, axis=1)
                            pick = np.argsort(-size)[:24]
                            pick = pick[size[pick] > 0]
                            free = [not self.blocked(tris[mine[k]].mean(0), to[k], a, u, v, lamp != i) for k in pick]
                            best = max(best, float((size[pick] * free).sum() / max(size[pick].sum(), 1e-9)))
                        self.assertGreater(best, 0.5, "%s at the %s is hidden behind something" % (name, end))

    @staticmethod
    def blocked(at, way, a, u, v, others):
        """Does anything among the other triangles stand between a place and an eye?"""
        h = np.cross(way, v)
        d = (u * h).sum(1)
        ok = np.abs(d) > 1e-12
        k = 1 / np.where(ok, d, 1)
        s = at - a
        x = (s * h).sum(1) * k
        q = np.cross(s, u)
        y = (q @ way) * k
        far = (v * q).sum(1) * k
        return bool((ok & others & (x >= 0) & (y >= 0) & (x + y <= 1) & (far > 1e-5) & (far < 1)).any())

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
