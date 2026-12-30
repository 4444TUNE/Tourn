"""GLB export, and the proof that it worked: every file is read back in and compared with what went out."""
import io
import json
import struct

import bpy
import numpy as np
from PIL import Image

from .core import standard
from .mesh import triangles


def export(objects, path, textures=True):
    """Write a GLB: metres, Y up, WebP textures (this is the master; the game's build step compresses it)."""
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.hide_render = False
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    # Blender stamps a colour profile into anything marked sRGB; glTF already says colour is sRGB, and some engines refuse the stamp.
    # Only the label changes here, not the pixels.
    marked = [i for i in bpy.data.images if textures and i.colorspace_settings.name == "sRGB"]
    for i in marked:
        i.colorspace_settings.name = "Non-Color"
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=True, export_yup=True,
                              export_image_format="WEBP" if textures else "NONE", export_image_quality=standard()["textures"]["webp_quality"],
                              export_materials="EXPORT" if textures else "NONE", export_tangents=textures, export_animations=False)
    for i in marked:
        i.colorspace_settings.name = "sRGB"
    if textures:
        tighten(path)


def read_back(path, sent, textures=True):
    """Import a file just written and compare it with the objects that went in. Raises on any difference; leaves nothing behind."""
    box = lambda objs: [f((o.matrix_world @ v.co)[i] for o in objs for v in o.data.vertices) for f in (min, max) for i in range(3)]
    want, count = box(sent), sum(triangles(o) for o in sent)
    old = {k: set(getattr(bpy.data, k)) for k in ("objects", "meshes", "materials", "images", "collections", "armatures")}
    bpy.ops.import_scene.gltf(filepath=path, disable_bone_shape=True)
    bpy.context.view_layer.update()
    got = [o for o in bpy.data.objects if o not in old["objects"] and o.type == "MESH"]
    wrong = []
    if len(got) != len(sent):
        wrong.append("%d objects went out, %d came back" % (len(sent), len(got)))
    if got and max(abs(a - b) for a, b in zip(box(got), want)) > 0.0005:
        wrong.append("size or place changed")
    if sum(triangles(o) for o in got) != count:
        wrong.append("%d triangles went out, %d came back" % (count, sum(triangles(o) for o in got)))
    if textures and any(not o.data.uv_layers or not o.data.materials or not o.data.materials[0].node_tree.nodes["Principled BSDF"].inputs["Base Color"].links for o in got):
        wrong.append("lost its texture layout or textures")
    if textures and any("TANGENT" not in p["attributes"] for m in _open(path)[0]["meshes"] for p in m["primitives"]):
        wrong.append("has no surface directions, so its fine detail would be lit differently in the game; split every face into triangles first")
    bones = {b.name for o in sent for m in o.modifiers if m.type == "ARMATURE" for b in m.object.data.bones}
    if bones - {b.name for o in got for m in o.modifiers if m.type == "ARMATURE" and m.object for b in m.object.data.bones}:
        wrong.append("lost its moving parts")
    for kind, before in old.items():
        for x in [x for x in getattr(bpy.data, kind) if x not in before]:
            getattr(bpy.data, kind).remove(x)
    if wrong:
        raise RuntimeError("export test failed for %s: %s" % (path, "; ".join(wrong)))


KINDS = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDE = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


def _square(tangents, normals):
    """A sliver with no room of its own in the texture has no direction across it, and the exporter writes nought. Give it any direction square to the surface."""
    lost = np.linalg.norm(tangents[:, :3], axis=1) < .5
    if not lost.any():
        return tangents
    n, out = normals[lost], tangents.copy()
    aside = np.cross(n, np.eye(3, dtype=np.float32)[np.abs(n).argmin(1)])
    out[lost, :3] = aside / np.linalg.norm(aside, axis=1, keepdims=True)
    out[lost, 3] = np.where(out[lost, 3] < 0, -1, 1)
    return out


def tighten(path):
    """Store directions, texture places and bone shares as 16 and 8 bit numbers, which every graphics card reads as they are. Points stay exact.

    A vertex goes from 76 bytes to 44, and nobody can see it: 16 bits place a direction within 0.002 degrees and a texture point within a thirtieth of a pixel.
    """
    doc, blob = _open(path)
    _drop_unlit(doc, blob)
    role = {i: k for m in doc["meshes"] for p in m["primitives"] for k, i in p["attributes"].items()}
    index = {p["indices"] for m in doc["meshes"] for p in m["primitives"] if "indices" in p}
    views, out = [], bytearray()
    partner = {p["attributes"]["JOINTS_0"]: p["attributes"]["WEIGHTS_0"] for m in doc["meshes"] for p in m["primitives"] if "JOINTS_0" in p["attributes"]}
    upright = {p["attributes"]["TANGENT"]: p["attributes"]["NORMAL"] for m in doc["meshes"] for p in m["primitives"] if "TANGENT" in p["attributes"]}
    read = lambda i: np.frombuffer(blob, np.float32, doc["accessors"][i]["count"] * 3, doc["bufferViews"][doc["accessors"][i]["bufferView"]].get("byteOffset", 0) + doc["accessors"][i].get("byteOffset", 0)).reshape(-1, 3)
    raw = lambda i: np.frombuffer(blob, KINDS[doc["accessors"][i]["componentType"]], doc["accessors"][i]["count"] * 4, doc["bufferViews"][doc["accessors"][i]["bufferView"]].get("byteOffset", 0)).reshape(-1, 4)
    shares = {j: np.floor(raw(w) * 255) > 0 for j, w in partner.items()}
    for i, n in enumerate(doc["nodes"]):                     # a mesh on bones ignores its parent, so it stands on its own
        if "skin" in n:
            for parent in doc["nodes"]:
                if i in parent.get("children", []):
                    parent["children"].remove(i)
                    doc["scenes"][0]["nodes"].append(i)
                    if not parent["children"]:
                        del parent["children"]

    def put(data, **more):
        out.extend(b"\0" * (-len(out) % 4))
        views.append(dict({"buffer": 0, "byteOffset": len(out), "byteLength": len(data)}, **more))
        out.extend(data)
        return len(views) - 1

    for i, a in enumerate(doc["accessors"]):
        v, dtype, wide = doc["bufferViews"][a["bufferView"]], KINDS[a["componentType"]], WIDE[a["type"]]
        size = np.dtype(dtype).itemsize * wide
        if v.get("byteStride", size) != size:
            raise RuntimeError("the exporter now mixes its data; tighten() must learn to read it")
        x = np.frombuffer(blob, dtype, a["count"] * wide, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, wide)
        k, more = role.get(i, ""), {}
        if k == "TANGENT" and dtype == np.float32:
            x = _square(x, read(upright[i]))
        if k in ("NORMAL", "TANGENT") and dtype == np.float32:
            x, a["componentType"], a["normalized"] = np.round(np.clip(x, -1, 1) * 32767).astype(np.int16), 5122, True
            x = np.hstack([x, np.zeros((len(x), 1), np.int16)]) if wide == 3 else x      # each vertex starts on a multiple of four bytes
        elif k.startswith("TEXCOORD") and dtype == np.float32 and x.min() >= 0 and x.max() <= 1:
            x, a["componentType"], a["normalized"] = np.round(x * 65535).astype(np.uint16), 5123, True
        elif k.startswith("WEIGHTS") and dtype == np.float32:
            w = np.floor(x * 255)
            w[np.arange(len(w)), x.argmax(1)] += 255 - w.sum(1)                           # still adds up to a whole
            x, a["componentType"], a["normalized"] = w.astype(np.uint8), 5121, True
        elif i in shares:
            x = np.where(shares[i], x, 0).astype(x.dtype)     # a bone with no share is named as bone 0, as the format asks
        elif i in index and x.max() < 65535:
            x, a["componentType"] = x.astype(np.uint16), 5123
        if k:
            more = {"target": 34962, "byteStride": x.dtype.itemsize * x.shape[1]}
        elif i in index:
            more = {"target": 34963}
        a["bufferView"] = put(x.tobytes(), **more)
        a.pop("byteOffset", None)
        if "min" in a and a["componentType"] != 5126:
            del a["min"], a["max"]
    for im in doc.get("images", []):
        v = doc["bufferViews"][im["bufferView"]]
        im["bufferView"] = put(bumps(im["name"]) or blob[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]])
    doc["bufferViews"] = views
    for k in ("extensionsUsed", "extensionsRequired"):
        doc[k] = sorted(set(doc.get(k, [])) | {"KHR_mesh_quantization"})
    out.extend(b"\0" * (-len(out) % 4))
    doc["buffers"] = [{"byteLength": len(out)}]
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    with open(path, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(out)) + struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(out), b"BIN\0") + bytes(out))


def bumps(name):
    """A bump texture saved as well as its allowance lets it be, or None for any other picture.

    Photograph compression throws away faint, smooth changes first. In a bump texture those are the rounded edges of a panel, and what is left of them is a row
    of small square dents. So each one is saved exactly if that fits in `bump_kb` (for 2048 pixels, less for smaller ones), or else at the best quality that does.
    """
    image = bpy.data.images.get(name)
    if image is None or not name.endswith("_normal"):
        return None
    wide, tall = image.size
    a = np.round(np.array(image.pixels[:]).reshape(tall, wide, 4)[::-1, :, :3] * 255).astype(np.uint8)
    a[(np.abs(a[..., :2].astype(int) - 128).max(2) <= 1) & (a[..., 2] >= 252)] = (128, 128, 255)       # flat is flat: one step off it is only rounding
    allowed, least = standard()["textures"]["bump_kb"] * 1024 * wide * tall / 2048 ** 2, standard()["textures"]["webp_quality"]
    for how in [{"lossless": True, "quality": 100}] + [{"quality": q} for q in range(98, least, -2)] + [{"quality": least}]:
        out = io.BytesIO()
        Image.fromarray(a).save(out, "WEBP", method=6, **how)
        if len(out.getvalue()) <= allowed:
            break
    return out.getvalue()


def _drop_unlit(doc, blob):
    """Take the lamp layout off every surface that has no lamp on it. All its points sit in the one dark square, so it says nothing."""
    gone = set()
    for m in doc["meshes"]:
        for p in m["primitives"]:
            i = p["attributes"].get("TEXCOORD_1")
            if i is None:
                continue
            a = doc["accessors"][i]
            v = doc["bufferViews"][a["bufferView"]]
            u = np.frombuffer(blob, KINDS[a["componentType"]], a["count"] * 2, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, 2)
            if np.ptp(u, axis=0).max() < 1e-6:
                del p["attributes"]["TEXCOORD_1"]
                gone.add(i)
    used = {i for m in doc["meshes"] for p in m["primitives"] for i in list(p["attributes"].values()) + [p.get("indices")]}
    stay = [i for i in range(len(doc["accessors"])) if i in used or i not in gone]
    to = {i: n for n, i in enumerate(stay)}
    doc["accessors"] = [doc["accessors"][i] for i in stay]
    for m in doc["meshes"]:
        for p in m["primitives"]:
            p["attributes"] = {k: to[i] for k, i in p["attributes"].items()}
            if "indices" in p:
                p["indices"] = to[p["indices"]]
    for s in doc.get("skins", []):
        if "inverseBindMatrices" in s:
            s["inverseBindMatrices"] = to[s["inverseBindMatrices"]]


def _open(path):
    """A GLB's description and its data."""
    with open(path, "rb") as f:
        data = f.read()
    n = struct.unpack_from("<I", data, 12)[0]
    return json.loads(data[20:20 + n]), data[28 + n:]


def lighten(path):
    """Swap the project's baked textures for the small WebP ones just written to a GLB, so the .blend stays a couple of megabytes."""
    doc, blob = _open(path)
    for i in doc.get("images", []):
        v, image = doc["bufferViews"][i["bufferView"]], bpy.data.images[i["name"]]
        at = v.get("byteOffset", 0)
        image.pack(data=blob[at:at + v["byteLength"]], data_len=v["byteLength"])
