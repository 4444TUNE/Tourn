"""The asset gate must reject each fault it claims to catch, and pass a good asset. Run: python3 -m unittest discover -s tests/unit/art"""
import functools
import io
import json
import os
import struct
import sys
import tempfile
import unittest

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
sys.path.insert(0, os.path.join(ROOT, "tools/art"))
import check_asset as gate  # noqa: E402

FACES = [((0, 1, 2), 1), ((0, 1, 2), -1), ((1, 2, 0), 1), ((1, 2, 0), -1), ((2, 0, 1), 1), ((2, 0, 1), -1)]


@functools.lru_cache(maxsize=None)
def textures(px=1024, flat=False, dark=False, shiny=False, half_metal=False, blank_normal=False):
    """A plausible painted-metal texture set as PNG files, made worse on request. Patterned, never random."""
    y, x = np.mgrid[0:px, 0:px] / px
    wave = (np.sin(x * 40) * np.cos(y * 31) + 1) / 2
    color = np.stack([0.45 + 0.2 * wave, 0.35 + 0.15 * wave, 0.25 + 0.1 * wave], -1)
    if flat:
        color[:] = (0.5, 0.4, 0.3)
    if dark:
        color *= 0.1
    normal = np.zeros((px, px, 3)) if blank_normal else np.full((px, px, 3), (0.5, 0.5, 1.0))
    orm = np.stack([np.ones_like(wave), np.full_like(wave, 0.5) if shiny else 0.4 + 0.4 * wave, np.full_like(wave, 0.5 if half_metal else 0.0)], -1)
    out = []
    for im in (color, normal, orm):
        b = io.BytesIO()
        Image.fromarray((np.clip(im, 0, 1) * 255).round().astype(np.uint8)).save(b, "PNG", compress_level=1)
        out.append(b.getvalue())
    return out


def cube_mesh(size, cells, gap=0.02, overlap=False, no_uv=False, flip=0, loose=0, thin=0):
    """A box with each face cut into cells x cells squares and its own patch of the texture."""
    pos, nor, uv, tri = [], [], [], []
    for f, ((n, u, v), sign) in enumerate(FACES):
        base = len(pos)
        cx, cy = (0, 0) if overlap else (f % 3, f // 3)
        for i in range(cells + 1):
            for j in range(cells + 1):
                p = [0, 0, 0]
                p[n], p[u], p[v] = sign / 2, (i / cells - 0.5) * sign, j / cells - 0.5
                q = [0, 0, 0]
                q[n] = sign
                pos.append([p[0] * size[0], (p[1] + 0.5) * size[1], p[2] * size[2]])
                nor.append(q)
                uv.append([(cx + gap + (1 - 2 * gap) * i / cells) / 3, (cy + gap + (1 - 2 * gap) * j / cells) / 3 * 1.5])
        for i in range(cells):
            for j in range(cells):
                a, b, c, d = (base + (i + di) * (cells + 1) + j + dj for di, dj in ((0, 0), (1, 0), (1, 1), (0, 1)))
                tri += [[a, b, c], [a, c, d]]
    for t in range(flip):
        tri[t] = tri[t][::-1]
    pos += [[9, 9, 9]] * loose
    nor += [[0, 1, 0]] * loose
    uv += [[0, 0]] * loose
    tri += [[0, 0, 1]] * thin
    return np.array(pos, np.float32), np.array(nor, np.float32), None if no_uv else np.array(uv, np.float32), np.array(tri, np.uint32)


def glb(meshes, images=None, extra_material=None, material=None, name="crate_lod0"):
    """Pack meshes (one draw call each) and a shared texture set into a GLB."""
    blob, views, accessors, prims = b"", [], [], []

    def view(data):
        nonlocal blob
        blob += b"\0" * (-len(blob) % 4)
        views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": len(data)})
        blob += data
        return len(views) - 1

    def accessor(a, kind):
        accessors.append({"bufferView": view(a.tobytes()), "componentType": 5125 if a.dtype == np.uint32 else 5126, "count": len(a) if kind != "SCALAR" else a.size, "type": kind})
        return len(accessors) - 1

    for pos, nor, uv, tri in meshes:
        at = {"POSITION": accessor(pos, "VEC3"), "NORMAL": accessor(nor, "VEC3")}
        if uv is not None:
            at["TEXCOORD_0"] = accessor(uv, "VEC2")
        prims.append({"attributes": at, "indices": accessor(tri.reshape(-1, 1), "SCALAR"), "material": 0})
    doc = {"asset": {"version": "2.0"}, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0, "name": name}], "meshes": [{"primitives": prims, "name": name}],
           "materials": [dict({"name": name.rsplit("_lod", 1)[0], "pbrMetallicRoughness": {}}, **(material or {}))] + ([extra_material] if extra_material else [])}
    if images:
        doc["images"], doc["textures"] = [], []
        for im, kind in zip(images, ("color", "normal", "orm")):
            doc["images"].append({"bufferView": view(im), "mimeType": "image/png", "name": "%s_%s" % (name, kind)})
            doc["textures"].append({"source": len(doc["textures"])})
        doc["materials"][0].update(normalTexture={"index": 1}, pbrMetallicRoughness={"baseColorTexture": {"index": 0}, "metallicRoughnessTexture": {"index": 2}})
    doc.update(bufferViews=views, accessors=accessors, buffers=[{"byteLength": len(blob)}])
    j = json.dumps(doc).encode()
    j += b" " * (-len(j) % 4)
    blob += b"\0" * (-len(blob) % 4)
    return struct.pack("<III", 0x46546C67, 2, 28 + len(j) + len(blob)) + struct.pack("<II", len(j), 0x4E4F534A) + j + struct.pack("<II", len(blob), 0x004E4942) + blob


SIZE = (0.4, 0.6, 0.4)
GOOD = {"id": "crate", "category": "props", "class": "prop", "size_m": list(SIZE), "origin": "ground", "script": "tools/art/check_asset.py", "blender": "5.3.1",
        "references": ["a"], "sizes_from": ["a"], "licence": "own work", "uv": "unique"}


class Gate(unittest.TestCase):
    """One crate, written to a temporary folder, with one thing broken at a time."""

    def codes(self, near=None, mid=None, collision=None, images=None, record=None, drop=(), near_kw=None, only_fail=True, lod0=None, folder=""):
        near = near or [cube_mesh(SIZE, 8, **(near_kw or {}))]
        files = {"lod0.glb": lod0 or glb(near, textures() if images is None else images), "lod1.glb": mid or glb([cube_mesh(SIZE, 3)], textures(64), name="crate_lod1"),
                 "col.glb": collision or glb([cube_mesh(SIZE, 1)], name="col_crate")}
        with tempfile.TemporaryDirectory() as t:
            d = os.path.join(t, folder)
            os.makedirs(d, exist_ok=True)
            for name, data in files.items():
                if name not in drop:
                    with open(os.path.join(d, "crate." + name), "wb") as f:
                        f.write(data)
            path = os.path.join(d, "crate.asset.json")
            with open(path, "w") as f:
                json.dump({k: v for k, v in dict(GOOD, **(record or {})).items() if v is not None}, f)
            with open(os.path.join(ROOT, "tools/art/standard.json")) as f:
                std = json.load(f)
            r = gate.check_asset(path, std, root=d) if record and "script" in record else gate.check_asset(path, std, root=self.root)
        return [c for level, c, _ in r.items if level == "FAIL" or not only_fail]

    def setUp(self):
        t = tempfile.TemporaryDirectory()                 # a project folder with no reference library, so ids are not looked up
        self.addCleanup(t.cleanup)
        self.root = t.name
        os.makedirs(os.path.join(t.name, "tools/art"))
        open(os.path.join(t.name, "tools/art/check_asset.py"), "w").close()

    def test_good_asset_is_clean(self):
        self.assertEqual(self.codes(), [])

    def test_too_many_triangles(self):
        self.assertIn("GEO-01", self.codes([cube_mesh(SIZE, 17)]))

    def test_zero_area_triangles(self):
        self.assertIn("GEO-03", self.codes(near_kw={"thin": 2}))

    def test_loose_points(self):
        self.assertIn("GEO-04", self.codes(near_kw={"loose": 3}))

    def test_faces_turned_the_wrong_way(self):
        self.assertIn("GEO-05", self.codes(near_kw={"flip": 12}))

    def test_bent_shading_is_flagged_but_not_called_inside_out(self):
        p, n, u, t = cube_mesh(SIZE, 8)
        n = n.copy()
        n[:40] = [0.1, 0.995, 0]                                     # half of one side shaded as if it faced the sky
        self.assertIn("GEO-06", self.codes([(p, n, u, t)], only_fail=False))
        self.assertNotIn("GEO-05", self.codes([(p, n, u, t)]))

    def test_knife_edges_fail_without_a_normal_texture_and_are_flagged_with_one(self):
        self.assertIn("EDGE-01", self.codes(images=[]))
        self.assertIn("EDGE-01", self.codes(only_fail=False))
        self.assertNotIn("EDGE-01", self.codes())

    def test_a_bad_asset_name(self):
        self.assertIn("NAME-01", self.codes(record={"id": "crate_v2"}))

    def test_wrong_names_inside_the_file(self):
        for near in ("Cube.001", "crate_lod1", "body"):
            with self.subTest(near):
                self.assertIn("NAME-02", self.codes(lod0=glb([cube_mesh(SIZE, 8)], textures(), name=near)))

    def test_wrong_texture_names(self):
        self.assertIn("NAME-02", self.codes(lod0=glb([cube_mesh(SIZE, 8)], textures()).replace(b"crate_lod0_normal", b"Image_0123_normal")))

    def test_a_texture_may_be_named_after_its_own_set_but_not_one_that_is_not_there(self):
        def near(kind, wears):
            whole, at = glb([cube_mesh(SIZE, 8)], textures(), material={"name": wears}), 20
            long = struct.unpack("<I", whole[12:16])[0]
            doc = json.loads(whole[at:at + long])
            for i in doc["images"]:
                i["name"] = i["name"].replace("crate_lod0_", "crate_lod0_%s_" % kind)
            text = json.dumps(doc).encode()
            text += b" " * (-len(text) % 4)
            return whole[:8] + struct.pack("<II", len(whole) - long + len(text), len(text)) + whole[16:20] + text + whole[at + long:]
        self.assertNotIn("NAME-02", self.codes(lod0=near("paint", "crate_lod0_paint")))
        self.assertIn("NAME-02", self.codes(lod0=near("trim", "crate_lod0_paint")))

    def test_collision_shapes_must_say_what_they_are(self):
        self.assertIn("NAME-02", self.codes(collision=glb([cube_mesh(SIZE, 1)], name="Cube")))

    def test_unknown_category(self):
        self.assertIn("SET-07", self.codes(record={"category": "stuff"}))

    def test_a_category_that_is_not_the_folder_it_sits_in(self):
        self.assertIn("SET-07", self.codes(folder="assets/exports/roads/crate"))
        self.assertEqual(self.codes(folder="assets/exports/props/crate"), [])

    def test_too_many_draw_calls(self):
        self.assertIn("MAT-01", self.codes([cube_mesh(SIZE, 4), cube_mesh(SIZE, 4)]))

    def test_no_texture_mapping(self):
        self.assertIn("UV-01", self.codes(near_kw={"no_uv": True}))

    def test_mapping_outside_the_texture(self):
        m = cube_mesh(SIZE, 8)
        self.assertIn("UV-02", self.codes([(m[0], m[1], m[2] * 2, m[3])]))

    def test_overlapping_mapping(self):
        self.assertIn("UV-03", self.codes(near_kw={"overlap": True}))

    def test_a_part_that_comes_round_again_may_share_its_mapping_but_only_exactly(self):
        p, n, u, t = cube_mesh(SIZE, 8, overlap=True)               # all six sides on one patch
        near = u.copy()
        near[len(u) // 6:] += 0.004                                 # five of them a hair away from it
        for name, mapping, how, fails in (("said so", u, "repeats", False), ("not said", u, "unique", True), ("nearly the same", near, "repeats", True)):
            with self.subTest(name):
                self.assertEqual("UV-03" in self.codes([(p, n, mapping, t)], record={"uv": how}), fails)

    def test_soft_textures(self):
        self.assertIn("UV-04", self.codes(images=textures(64)))

    def test_missing_texture_set(self):
        self.assertIn("TEX-01", self.codes(images=[]))

    def test_texture_not_a_power_of_two(self):
        self.assertIn("TEX-02", self.codes(images=textures(300)))

    def test_texture_too_large(self):
        self.assertIn("TEX-02", self.codes(images=textures(2048)))

    def test_blank_bake(self):
        self.assertIn("TEX-03", self.codes(images=textures(blank_normal=True)))

    def test_impossible_black(self):
        self.assertIn("TEX-04", self.codes(images=textures(dark=True)))

    def test_flat_colour(self):
        self.assertIn("TEX-05", self.codes(images=textures(flat=True)))

    def test_same_shine_everywhere(self):
        self.assertIn("TEX-06", self.codes(images=textures(shiny=True)))

    def test_half_metal(self):
        self.assertIn("TEX-07", self.codes(images=textures(half_metal=True)))

    def test_missing_far_version(self):
        self.assertIn("LOD-01", self.codes(drop=["lod1.glb"]))

    def test_far_version_over_budget_and_not_reduced(self):
        c = self.codes(mid=glb([cube_mesh(SIZE, 9)], textures(64)))
        self.assertIn("LOD-02", c)
        self.assertIn("LOD-03", c)

    def test_far_version_changes_the_outline(self):
        self.assertIn("LOD-04", self.codes(mid=glb([cube_mesh((0.4, 0.5, 0.4), 3)], textures(64))))

    def test_wrong_size(self):
        self.assertIn("SIZE-01", self.codes(record={"size_m": [0.4, 0.7, 0.4]}))

    def test_absurd_size_for_its_class(self):
        self.assertIn("SIZE-02", self.codes(record={"class": "tree"}))

    def test_floating_and_off_centre(self):
        p, n, u, t = cube_mesh(SIZE, 8)
        c = self.codes([(p + np.float32([0.2, 0.05, 0]), n, u, t)])
        self.assertIn("ORG-01", c)
        self.assertIn("ORG-02", c)

    def test_collision_missing(self):
        self.assertIn("COL-01", self.codes(drop=["col.glb"]))

    def test_collision_too_many_shapes(self):
        self.assertIn("COL-02", self.codes(collision=glb([cube_mesh(SIZE, 1)] * 5)))

    def test_collision_too_detailed(self):
        self.assertIn("COL-03", self.codes(collision=glb([cube_mesh(SIZE, 4)])))

    def test_collision_not_convex(self):
        p, n, u, t = cube_mesh(SIZE, 2)
        p = p.copy()
        p[(np.abs(p - [0, 0.6, 0]) < 1e-5).all(1)] = [0, 0.3, 0]      # push the middle of the lid in
        self.assertIn("COL-04", self.codes(collision=glb([(p, n, u, t)])))

    def test_collision_wrong_size(self):
        self.assertIn("COL-05", self.codes(collision=glb([cube_mesh((0.4, 0.4, 0.4), 1)])))

    def test_record_gaps(self):
        self.assertIn("SET-01", self.codes(record={"licence": None}))
        self.assertIn("SET-02", self.codes(record={"class": "thing"}))
        self.assertIn("SET-03", self.codes(record={"id": "box"}))
        self.assertIn("SET-04", self.codes(record={"references": []}))
        self.assertIn("SET-05", self.codes(record={"script": "nowhere.py"}))

    def test_references_must_be_in_the_library(self):
        os.makedirs(os.path.join(self.root, "design/art"))
        with open(os.path.join(self.root, "design/art/reference-library.json"), "w") as f:
            json.dump({"entries": [{"id": "b"}]}, f)
        self.assertIn("SET-04", self.codes())

    def test_sizes_must_come_from_something_measured(self):
        os.makedirs(os.path.join(self.root, "design/art"))
        with open(os.path.join(self.root, "design/art/reference-library.json"), "w") as f:
            json.dump({"entries": [{"id": "a", "measured": True}, {"id": "b"}]}, f)
        both = {"references": ["a", "b"]}
        self.assertEqual(self.codes(record=dict(both, sizes_from=["a"])), [])
        self.assertIn("SET-06", self.codes(record=dict(both, sizes_from=None)))
        self.assertIn("SET-06", self.codes(record=dict(both, sizes_from=["b"])))           # a picture, with no sizes on it
        self.assertIn("SET-06", self.codes(record=dict(both, sizes_from=["elsewhere"])))
        self.assertIn("SET-06", self.codes(record=dict(both, sizes_from="ours")))          # too short to be a reason

    def test_our_own_design_may_give_a_reason_but_a_person_sees_it(self):
        ours = {"sizes_from": "Our own design: a crate two people can lift, sized against a pallet."}
        self.assertEqual(self.codes(record=ours), [])
        self.assertIn("SET-06", self.codes(record=ours, only_fail=False))

    def test_vehicle_without_glass(self):
        self.assertIn("MAT-02", self.codes(record={"class": "building"}))

    def test_origin_that_is_neither_ground_nor_centre_is_flagged_for_a_person(self):
        self.assertIn("ORG-03", self.codes(record={"origin": "attach"}, only_fail=False))
        self.assertEqual(self.codes(record={"origin": "attach"}), [])

    def test_file_too_heavy(self):
        p, n, u, t = cube_mesh(SIZE, 8)
        pad = np.zeros((40000, 3), np.float32)                      # 1.4 MB of unused points
        self.assertIn("PERF-01", self.codes([(np.vstack([p, pad]), np.vstack([n, pad]), np.vstack([u, pad[:, :2]]), t)]))

    def test_unreadable_and_empty_files(self):
        self.assertIn("FILE-01", self.codes(mid=b"not a model, only text"))
        r = gate.Report("empty")
        empty = gate.Model(glb([]))
        gate.check_model(empty, "prop", gate.load_standard(), r)
        self.assertEqual([c for _, c, _ in r.items], ["FILE-02"])

    def test_compressed_geometry_is_refused(self):
        data = glb([cube_mesh(SIZE, 1)])
        n = struct.unpack_from("<I", data, 12)[0]
        doc = json.loads(data[20:20 + n])
        doc["extensionsUsed"] = ["EXT_meshopt_compression"]
        j = json.dumps(doc).encode()
        with self.assertRaises(ValueError):
            gate.Model(data[:12] + struct.pack("<II", len(j), 0x4E4F534A) + j + data[20 + n:])


if __name__ == "__main__":
    unittest.main()
