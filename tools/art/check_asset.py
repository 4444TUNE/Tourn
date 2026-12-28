#!/usr/bin/env python3
"""The Tour'n Aus asset gate, first half: measure a model against standard.json before anyone looks at it.

    python3 tools/art/check_asset.py path/to/name.asset.json        one finished asset: its record, detail levels and collision
    python3 tools/art/check_asset.py --glb file.glb --class tree    one loose model with no record

It can only reject. A clean run means "ready to be looked at", never "approved" (design/art/approval.md).
Every finding is FAIL (blocks) or LOOK (a person must judge it). Exit code 1 when anything fails.
Needs numpy and Pillow; no Blender.
"""
import argparse
import io
import json
import os
import struct
import sys

import numpy as np
from PIL import Image, ImageDraw

import naming

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
COMPONENT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDTH = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


def load_standard(path=os.path.join(HERE, "standard.json")):
    """The numbers everything is judged by."""
    with open(path) as f:
        return json.load(f)


class Part:
    """One draw call, in world space: positions, normals, UVs, triangles and its material index."""

    def __init__(self, pos, nor, uv, tri, material):
        self.pos, self.nor, self.uv, self.tri, self.material = pos, nor, uv, tri, material


class Model:
    """A GLB read into plain arrays. Refuses compressed geometry: check the master file, not the shipped one."""

    def __init__(self, data):
        if len(data) < 20 or data[:4] != b"glTF" or struct.unpack_from("<I", data, 4)[0] != 2:
            raise ValueError("not a glTF 2.0 binary file")
        n = struct.unpack_from("<I", data, 12)[0]
        self.doc, self.bytes = json.loads(data[20:20 + n]), len(data)
        self.bin = data[28 + n:] if len(data) > 28 + n else b""
        squeezed = {"EXT_meshopt_compression", "KHR_draco_mesh_compression", "KHR_meshopt_compression"} & set(self.doc.get("extensionsUsed", []))
        if squeezed:
            raise ValueError("geometry is compressed (%s); check the uncompressed master" % ", ".join(sorted(squeezed)))
        self.materials, self._img, self.parts = self.doc.get("materials", []), {}, []
        scene = self.doc.get("scenes", [{}])[self.doc.get("scene", 0)] if self.doc.get("scenes") else {"nodes": range(len(self.doc.get("nodes", [])))}
        for i in scene.get("nodes", []):
            self._walk(i, np.eye(4))

    def _accessor(self, i):
        a = self.doc["accessors"][i]
        view, dtype, width = self.doc["bufferViews"][a["bufferView"]], COMPONENT[a["componentType"]], WIDTH[a["type"]]
        start, size = view.get("byteOffset", 0) + a.get("byteOffset", 0), np.dtype(dtype).itemsize * width
        stride, count = view.get("byteStride") or size, a["count"]
        raw = np.frombuffer(self.bin, np.uint8, count=stride * (count - 1) + size, offset=start)
        rows = np.lib.stride_tricks.as_strided(raw, (count, size), (stride, 1)).copy()
        out = rows.view(dtype).reshape(count, width)
        return out / float(np.iinfo(dtype).max) if a.get("normalized") else out

    def _walk(self, i, parent):
        node = self.doc["nodes"][i]
        if "matrix" in node:
            local = np.array(node["matrix"], float).reshape(4, 4).T
        else:
            x, y, z, w = node.get("rotation", [0, 0, 0, 1])
            local = np.eye(4)
            local[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                                      [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                                      [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * np.array(node.get("scale", [1, 1, 1]))
            local[:3, 3] = node.get("translation", [0, 0, 0])
        world = parent @ local
        if "mesh" in node:
            skinned = "skin" in node                       # a skinned mesh ignores its node's transform
            m = np.eye(4) if skinned else world
            for p in self.doc["meshes"][node["mesh"]]["primitives"]:
                if p.get("mode", 4) != 4:
                    continue
                a = p["attributes"]
                pos = self._accessor(a["POSITION"]).astype(float) @ m[:3, :3].T + m[:3, 3]
                nor = self._accessor(a["NORMAL"]).astype(float) @ np.linalg.inv(m[:3, :3]) if "NORMAL" in a else None
                uv = self._accessor(a["TEXCOORD_0"]).astype(float) if "TEXCOORD_0" in a else None
                tri = self._accessor(p["indices"]).astype(np.int64).reshape(-1, 3) if "indices" in p else np.arange(len(pos)).reshape(-1, 3)
                self.parts.append(Part(pos, nor, uv, tri, p.get("material")))
        for c in node.get("children", []):
            self._walk(c, world)

    def image(self, material, slot):
        """A material's texture as an array 0..1, or None. Slots: color, normal, orm."""
        if material is None:
            return None
        m = self.materials[material]
        ref = {"color": m.get("pbrMetallicRoughness", {}).get("baseColorTexture"), "normal": m.get("normalTexture"),
               "orm": m.get("pbrMetallicRoughness", {}).get("metallicRoughnessTexture")}[slot]
        if ref is None:
            return None
        t = self.doc["textures"][ref["index"]]
        src = t.get("extensions", {}).get("EXT_texture_webp", {}).get("source", t.get("source"))
        if src not in self._img:
            v = self.doc["bufferViews"][self.doc["images"][src]["bufferView"]]
            start = v.get("byteOffset", 0)
            im = Image.open(io.BytesIO(self.bin[start:start + v["byteLength"]])).convert("RGBA")
            self._img[src] = np.asarray(im, float) / 255
        return self._img[src]

    @property
    def tris(self):
        return sum(len(p.tri) for p in self.parts)

    def bounds(self):
        v = np.vstack([p.pos[np.unique(p.tri)] for p in self.parts])
        return v.min(0), v.max(0)


def triangle_normals(p):
    a, b, c = (p.pos[p.tri[:, k]] for k in range(3))
    n = np.cross(b - a, c - a)
    area = np.linalg.norm(n, axis=1) / 2
    return n / np.maximum(area * 2, 1e-20)[:, None], area


def uv_area(p):
    a, b, c = (p.uv[p.tri[:, k]] for k in range(3))
    u, v = b - a, c - a
    return np.abs(u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]) / 2


def uv_mask(p, px=2048):
    """Which part of the 0..1 texture square the triangles cover."""
    im = Image.new("1", (px, px))
    d = ImageDraw.Draw(im)
    for t in (p.uv[p.tri] * px):
        d.polygon([tuple(q) for q in t], fill=1)
    return np.asarray(im)


def hard_edges(parts, rules):
    """Share of the visible creases (over 15 degrees) that are sharp and unrounded, by length."""
    size = np.ptp(np.vstack([p.pos for p in parts]), axis=0).max()
    sharp = crease = 0.0
    for p in parts:
        n, area = triangle_normals(p)
        _, weld = np.unique(np.round(p.pos / (size * 1e-5)).astype(np.int64), axis=0, return_inverse=True)
        t = weld.reshape(-1)[p.tri]
        e = np.sort(np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), axis=1)
        face, src = np.tile(np.arange(len(t)), 3), np.vstack([p.tri[:, [0, 1]], p.tri[:, [1, 2]], p.tri[:, [2, 0]]])
        order = np.lexsort((e[:, 1], e[:, 0]))
        e, face, src = e[order], face[order], src[order]
        pair = np.flatnonzero((e[:-1] == e[1:]).all(1))
        f, g = face[pair], face[pair + 1]
        angle = np.degrees(np.arccos(np.clip((n[f] * n[g]).sum(1), -1, 1)))
        length = np.linalg.norm(p.pos[src[pair, 0]] - p.pos[src[pair, 1]], axis=1)
        crease += length[angle > 15].sum()
        sharp += length[(angle > rules["hard_edge_angle_deg"]) & (angle < 175) & (length > rules["hard_edge_min_m"])].sum()
    return sharp / crease if crease else 0.0


class Report:
    """What was found, in the order it was found."""

    def __init__(self, name):
        self.name, self.items, self.facts = name, [], {}

    def add(self, level, code, text):
        self.items.append((level, code, text))

    def fail(self, code, text):
        self.add("FAIL", code, text)

    def look(self, code, text):
        self.add("LOOK", code, text)

    @property
    def failed(self):
        return [i for i in self.items if i[0] == "FAIL"]

    def text(self):
        head = "%s: %s" % (self.name, "REJECTED, %d to fix" % len(self.failed) if self.failed else "clean, ready to be looked at")
        return "\n".join([head] + ["  %-4s %-8s %s" % i for i in self.items])


def check_model(m, cls, std, r, uv_mode="unique"):
    """Rules one detailed model answers on its own: geometry, UVs, textures, materials."""
    c, rules = std["classes"][cls], std["rules"]
    r.facts.update(tris=m.tris, draws=len(m.parts), kb=m.bytes // 1024)
    if not m.parts:
        return r.fail("FILE-02", "no triangles in the file")
    if m.tris > c["lod_tris"][0]:
        r.fail("GEO-01", "near version has %d triangles; %s allows %d" % (m.tris, cls, c["lod_tris"][0]))
    if len(m.parts) > c["draws"]:
        r.fail("MAT-01", "%d draw calls; %s allows %d" % (len(m.parts), cls, c["draws"]))
    if m.bytes > c["file_kb"] * 1024:
        r.fail("PERF-01", "%d KB; %s allows %d KB" % (m.bytes // 1024, cls, c["file_kb"]))
    lo, hi = m.bounds()
    r.facts["size"] = [round(float(x), 3) for x in hi - lo]
    if not c["size_range_m"][0] <= (hi - lo).max() <= c["size_range_m"][1]:
        r.fail("SIZE-02", "longest side is %.2f m; a real %s is %g to %g m" % ((hi - lo).max(), cls.replace("_", " "), *c["size_range_m"]))

    bad = loose = 0
    flipped = bent = total = 0.0                             # in square metres, so slivers nobody can see count for little
    for p in m.parts:
        n, area = triangle_normals(p)
        bad += int((area < 1e-10).sum())
        total += area.sum()
        loose += len(p.pos) - len(np.unique(p.tri))
        if p.nor is None:
            r.fail("GEO-05", "a part has no shading normals")
        else:
            agree = (n * p.nor[p.tri].mean(1)).sum(1)
            flipped += area[agree < -0.5].sum()
            bent += area[(agree >= -0.5) & (agree < 0.2)].sum()
    if bad:
        r.fail("GEO-03", "%d triangles have no area" % bad)
    if loose:
        r.fail("GEO-04", "%d loose points belong to no triangle" % loose)
    if flipped > rules["flipped_share_max"] * total:
        r.fail("GEO-05", "%.1f%% of the surface is inside out" % (100 * flipped / total))
    if bent > rules["bent_share_max"] * total:
        r.look("GEO-06", "shading is bent on %.1f%% of the surface; look for smudges and dark creases" % (100 * bent / total))

    normal_mapped = all(m.image(p.material, "normal") is not None for p in m.parts)
    share = hard_edges(m.parts, rules)
    r.facts["hard_edges"] = round(share, 2)
    if share > rules["hard_edge_share_max"]:
        (r.look if normal_mapped else r.fail)("EDGE-01", "%d%% of creases are knife-sharp%s" % (share * 100, "; check the baked edges hide it" if normal_mapped else " with nothing rounding them"))

    if c["glass"]:
        clear = [x for x in m.materials if x.get("alphaMode") == "BLEND" or "KHR_materials_transmission" in x.get("extensions", {})]
        if not clear:
            r.fail("MAT-02", "no see-through glass material")
    dens, weight, seen = [], [], set()
    for p in m.parts:
        mat = m.materials[p.material] if p.material is not None else {}
        label = mat.get("name", "unnamed")
        if mat.get("alphaMode") == "BLEND" or "KHR_materials_transmission" in mat.get("extensions", {}):
            continue                                       # clear glass needs no texture set
        if p.uv is None:
            r.fail("UV-01", "'%s' has no texture mapping" % label)
            continue
        color, normal, orm = (m.image(p.material, s) for s in ("color", "normal", "orm"))
        if color is not None:
            _, area = triangle_normals(p)
            ua = uv_area(p)
            ok = (area > 1e-10) & (ua > 0)
            dens.append(np.sqrt(ua[ok] * color.shape[0] * color.shape[1] / area[ok]))
            weight.append(area[ok])
        if uv_mode in ("unique", "repeats"):
            if p.uv.min() < -0.001 or p.uv.max() > 1.001:
                r.fail("UV-02", "'%s' mapping leaves the texture square" % label)
                continue
            mask = uv_mask(p)
            area = uv_area(p)
            if uv_mode == "repeats":                       # a part that comes round again may lie exactly on its first self; anything else on top of anything is still a fault
                area = area[np.unique(np.sort(np.round(p.uv[p.tri], 6).view([("u", float), ("v", float)])[..., 0], axis=1), axis=0, return_index=True)[1]]
            if area.sum() > rules["uv_overlap_max"] * mask.mean():
                r.fail("UV-03", "'%s' mapping overlaps itself" % label)
        else:
            mask = np.ones((64, 64), bool)
        if p.material in seen:
            continue
        seen.add(p.material)
        missing = [n for n, t in (("colour", color), ("normal", normal), ("roughness and metal", orm)) if t is None]
        if missing:
            r.fail("TEX-01", "'%s' has no %s texture" % (label, ", ".join(missing)))
        for name, t in (("colour", color), ("normal", normal), ("roughness", orm)):
            if t is None:
                continue
            h, w = t.shape[:2]
            if max(h, w) > c["tex_px"] or (w & (w - 1)) or (h & (h - 1)):
                r.fail("TEX-02", "'%s' %s texture is %d x %d; use a power of two up to %d" % (label, name, w, h, c["tex_px"]))
            used = t[np.asarray(Image.fromarray(mask).resize((w, h), Image.NEAREST))]
            if t[..., :3].max() < 4 / 255:
                r.fail("TEX-03", "'%s' %s texture is blank" % (label, name))
                continue
            if name == "colour":
                if used.shape[1] == 4 and mat.get("alphaMode") == "MASK":
                    used = used[used[:, 3] > 0.5]
                lum = used[:, :3] @ np.array([0.2126, 0.7152, 0.0722]) * 255
                out = float(((lum < rules["albedo_srgb"][0]) | (lum > rules["albedo_srgb"][1])).mean())
                r.facts["albedo_out"] = round(out, 3)
                if out > rules["albedo_outside_share_max"]:
                    r.fail("TEX-04", "%d%% of '%s' is too black or too white to be a real surface" % (round(out * 100), label))
                if used[:, :3].std(0).max() < rules["albedo_std_min"]:
                    r.fail("TEX-05", "'%s' is one flat colour" % label)
            if name == "roughness":
                spread, metal = float(used[:, 1].std()), used[:, 2]
                r.facts["rough_std"] = round(spread, 3)
                if spread < rules["roughness_std_min"]:
                    r.fail("TEX-06", "'%s' has the same shine all over" % label)
                lo_m, hi_m = rules["metal_between"]
                half = float(((metal > lo_m) & (metal < hi_m)).mean())
                if half > rules["metal_between_share_max"]:
                    r.fail("TEX-07", "%d%% of '%s' is half metal; a surface is metal or it is not" % (round(half * 100), label))
    if dens:
        d, w = np.concatenate(dens), np.concatenate(weight)
        order = np.argsort(d)
        median = float(d[order][np.searchsorted(np.cumsum(w[order]), w.sum() / 2)])
        r.facts["px_per_m"] = round(median)
        if median < c["px_per_m"] * rules["texel_density_min_ratio"]:
            r.fail("UV-04", "textures are soft: %d pixels per metre; %s needs %d" % (median, cls, c["px_per_m"]))
        elif median > c["px_per_m"] * rules["texel_density_max_ratio"]:
            r.look("UV-04", "textures are finer than needed: %d pixels per metre against %d" % (median, c["px_per_m"]))


def check_collision(data, near, cls, std, r):
    """The collision file: simple closed convex shapes that match the model's size."""
    col, c, rules = Model(data), std["classes"][cls], std["rules"]
    if len(col.parts) > c["hulls"]:
        r.fail("COL-02", "%d collision shapes; %s allows %d" % (len(col.parts), cls, c["hulls"]))
    odd = [n.get("name", "?") for n in col.doc.get("nodes", []) if "mesh" in n and not n.get("name", "").startswith("col_")]
    if odd:
        r.fail("NAME-02", "collision shapes must be named col_<part>: " + ", ".join(odd))
    for i, p in enumerate(col.parts):
        n, area = triangle_normals(p)
        keep = area > 1e-10
        reach = ((p.pos[None] - p.pos[p.tri[keep, 0]][:, None]) * n[keep][:, None]).sum(2).max()
        if len(p.tri) > rules["collision_tris_per_hull"]:
            r.fail("COL-03", "collision shape %d has %d triangles; %d is the limit" % (i, len(p.tri), rules["collision_tris_per_hull"]))
        if reach > max(0.002, 0.005 * np.ptp(p.pos, axis=0).max()):
            r.fail("COL-04", "collision shape %d is hollow or dented; each must be convex" % i)
    drift = np.abs(np.subtract(col.bounds(), near.bounds())).max() / np.ptp(near.bounds(), axis=0).max()
    if drift > rules["collision_bounds_drift"]:
        r.fail("COL-05", "collision is %d%% off the model's size" % round(drift * 100))


def check_names(m, name, level, r):
    """Names inside the file say which asset and level they belong to, so a stray one can be traced in the game's debugger."""
    want, doc = "%s_lod%d" % (name, level), m.doc
    wrong = [n.get("name", "?") for n in doc.get("nodes", []) if "mesh" in n and n.get("name") != want and not n.get("name", "").startswith(want + "_")]
    wrong += [x.get("name", "?") for x in doc.get("materials", []) if x.get("name") != name and not x.get("name", "").startswith(name + "_")]
    sets = {want} | {x.get("name") for x in doc.get("materials", []) if x.get("name", "").startswith(want + "_")}      # one texture set for each material
    wrong += [x.get("name", "?") for x in doc.get("images", []) if x.get("name", "").rsplit("_", 1)[0] not in sets or x["name"].rsplit("_", 1)[1] not in ("color", "normal", "orm")]
    if wrong:
        r.fail("NAME-02", "detail level %d has names that do not belong: %s" % (level, ", ".join(sorted(set(wrong))[:4])))


def check_asset(manifest_path, std=None, root=ROOT):
    """A finished asset: name.asset.json beside name.lod0.glb, name.lod1.glb ... and name.col.glb."""
    std = std or load_standard()
    with open(manifest_path) as f:
        man = json.load(f)
    r = Report(man.get("id", os.path.basename(manifest_path)))
    missing = [k for k in std["manifest_required"] if man.get(k) in (None, "", [])]
    if missing:
        r.fail("SET-01", "record is missing: " + ", ".join(missing))
    cls = man.get("class")
    if cls not in std["classes"]:
        r.fail("SET-02", "unknown class '%s'" % cls)
        return r
    c, rules, base = std["classes"][cls], std["rules"], manifest_path[:-len(".asset.json")]
    if os.path.basename(base) != man.get("id"):
        r.fail("SET-03", "file name and id differ")
    for fault in naming.faults(man.get("id")):
        r.fail("NAME-01", fault)
    home = naming.category_of(os.path.abspath(manifest_path))
    if man.get("category") not in std["categories"]:
        r.fail("SET-07", "unknown category '%s'" % man.get("category"))
    elif home and home != man["category"]:
        r.fail("SET-07", "it says %s but sits in %s" % (man["category"], home))
    need = rules["references_min_hero"] if c["hero"] else rules["references_min"]
    if len(man.get("references") or []) < need:
        r.fail("SET-04", "%d reference(s); %s needs %d" % (len(man.get("references") or []), cls, need))
    known, library = os.path.join(root, "design/art/reference-library.json"), None
    if os.path.exists(known):
        with open(known) as f:
            library = {e["id"]: e for e in json.load(f)["entries"]}
        lost = [x for x in man.get("references") or [] if x not in library]
        if lost:
            r.fail("SET-04", "not in the reference library: " + ", ".join(lost))
    sizes = man.get("sizes_from")
    if isinstance(sizes, str) and len(sizes) >= 20:
        r.look("SET-06", "sizes are not from a drawing: " + sizes)
    elif not sizes or isinstance(sizes, str):
        r.fail("SET-06", "sizes_from must list the drawings its sizes came from, or say why there are none")
    elif library is not None and [x for x in sizes if not library.get(x, {}).get("measured")]:
        r.fail("SET-06", "no sizes on: " + ", ".join(x for x in sizes if not library.get(x, {}).get("measured")))
    if man.get("script") and not os.path.exists(os.path.join(root, man["script"])):
        r.fail("SET-05", "its Blender script is not in the project: %s" % man["script"])
    models = []
    for i in range(len(c["lod_tris"])):
        f = "%s.lod%d.glb" % (base, i)
        if not os.path.exists(f):
            r.fail("LOD-01", "detail level %d is missing" % i)
            models.append(None)
            continue
        with open(f, "rb") as h:
            try:
                models.append(Model(h.read()))
                check_names(models[-1], man.get("id"), i, r)
            except ValueError as e:
                r.fail("FILE-01", "detail level %d: %s" % (i, e))
                models.append(None)
    near = models[0]
    if near is None or not near.parts:
        return r
    check_model(near, cls, std, r, man.get("uv", "unique"))
    r.facts["lod_tris"] = [m.tris if m else None for m in models]
    size = np.ptp(near.bounds(), axis=0)
    for i, m in list(enumerate(models))[1:]:
        if m is None or not m.parts:
            continue
        if m.tris > c["lod_tris"][i]:
            r.fail("LOD-02", "detail level %d has %d triangles; %s allows %d" % (i, m.tris, cls, c["lod_tris"][i]))
        if models[i - 1] and m.tris > rules["lod_step_max_ratio"] * models[i - 1].tris:
            r.fail("LOD-03", "detail level %d is not at least half the one before (%d after %d)" % (i, m.tris, models[i - 1].tris))
        drift = np.abs(np.subtract(m.bounds(), near.bounds())).max() / size.max()
        if drift > rules["lod_bounds_drift"][i]:
            r.fail("LOD-04", "detail level %d changes the outline by %.0f%%; it will pop" % (i, drift * 100))
    if man.get("size_m"):
        off = np.abs(size - man["size_m"]) / np.maximum(man["size_m"], 1e-6)
        if off.max() > rules["size_tolerance"] and np.abs(size - man["size_m"]).max() > 0.005:
            r.fail("SIZE-01", "measures %s m; the dimension sheet says %s" % (" x ".join("%.3f" % x for x in size), " x ".join("%g" % x for x in man["size_m"])))
    lo, hi = near.bounds()
    mid, tol = (lo + hi) / 2, max(rules["origin_tolerance_m"], rules["size_tolerance"] * size.max() / 2)
    if man.get("origin") == "ground" and abs(lo[1]) > rules["origin_tolerance_m"]:
        r.fail("ORG-01", "sits %.3f m off the ground" % lo[1])
    if man.get("origin") == "ground" and max(abs(mid[0]), abs(mid[2])) > tol or man.get("origin") == "centre" and np.abs(mid).max() > tol:
        r.fail("ORG-02", "origin is not in the middle")
    if man.get("origin") not in ("ground", "centre"):
        r.look("ORG-03", "origin is '%s'; check it turns or attaches in the right place" % man.get("origin"))
    f = base + ".col.glb"
    if not os.path.exists(f):
        r.fail("COL-01", "no collision shape")
    else:
        with open(f, "rb") as h:
            check_collision(h.read(), near, cls, std, r)
    return r


def check_loose(path, cls, std=None):
    """A model with no record: the model rules, plus what it lacks to be an asset at all."""
    std = std or load_standard()
    r = Report(os.path.basename(path))
    with open(path, "rb") as f:
        try:
            m = Model(f.read())
        except ValueError as e:
            r.fail("FILE-01", str(e))
            return r
    check_model(m, cls, std, r)
    r.fail("SET-01", "no record: no size sheet, references or script")
    r.fail("LOD-01", "no far versions")
    r.fail("COL-01", "no collision shape")
    return r


def main(argv=None):
    a = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    a.add_argument("manifest", nargs="*", help="name.asset.json files")
    a.add_argument("--glb", nargs="*", default=[], help="loose models with no record")
    a.add_argument("--class", dest="cls", help="class for --glb, from standard.json")
    a.add_argument("--json", action="store_true", help="print the findings as JSON")
    o = a.parse_args(argv)
    if o.glb and not o.cls or not (o.glb or o.manifest):
        a.error("give name.asset.json files, or --glb files with --class")
    reports = [check_asset(p) for p in o.manifest] + [check_loose(p, o.cls) for p in o.glb]
    if o.json:
        print(json.dumps([{"name": r.name, "failed": len(r.failed), "facts": r.facts, "items": r.items} for r in reports], indent=1))
    else:
        print("\n".join(r.text() for r in reports))
    return 1 if any(r.failed for r in reports) else 0


if __name__ == "__main__":
    sys.exit(main())
