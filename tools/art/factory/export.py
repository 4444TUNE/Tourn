"""GLB export, and the proof that it worked: every file is read back in and compared with what went out."""
import json
import struct

import bpy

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
                              export_image_format="WEBP" if textures else "NONE", export_image_quality=92,
                              export_materials="EXPORT" if textures else "NONE", export_tangents=textures, export_animations=False)
    for i in marked:
        i.colorspace_settings.name = "sRGB"


def read_back(path, sent, textures=True):
    """Import a file just written and compare it with the objects that went in. Raises on any difference; leaves nothing behind."""
    box = lambda objs: [f((o.matrix_world @ v.co)[i] for o in objs for v in o.data.vertices) for f in (min, max) for i in range(3)]
    want, count = box(sent), sum(triangles(o) for o in sent)
    old = {k: set(getattr(bpy.data, k)) for k in ("objects", "meshes", "materials", "images", "collections")}
    bpy.ops.import_scene.gltf(filepath=path)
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
    for kind, before in old.items():
        for x in [x for x in getattr(bpy.data, kind) if x not in before]:
            getattr(bpy.data, kind).remove(x)
    if wrong:
        raise RuntimeError("export test failed for %s: %s" % (path, "; ".join(wrong)))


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
