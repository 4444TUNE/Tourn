# PROTOTYPE - NOT FOR PRODUCTION
# Headless Blender (4.x) asset step for ForgeGUI models: import a GLB, join its meshes, decimate to a
# triangle budget, shrink its textures, and export a small GLB with WebP images.
# Usage: blender -b -P tools/blender-lod.py -- <in.glb> <out.glb> <max_tris> [tex_size]
import sys, bpy

argv = sys.argv[sys.argv.index('--') + 1:]
src, dst, max_tris = argv[0], argv[1], int(argv[2])
tex = int(argv[3]) if len(argv) > 3 else 512

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
bpy.ops.object.select_all(action='DESELECT')
for o in meshes: o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1: bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

def tris(o):
    o.data.calc_loop_triangles(); return len(o.data.loop_triangles)

before = tris(ob)
if before > max_tris:
    m = ob.modifiers.new('lod', 'DECIMATE'); m.ratio = max_tris / before; m.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=m.name)
after = tris(ob)

for img in bpy.data.images:
    if img.size[0] > tex or img.size[1] > tex: img.scale(tex, tex)

bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', use_selection=False, export_image_format='WEBP',
                          export_apply=True, export_animations=False, export_cameras=False, export_lights=False)
print('LOD', src.split('/')[-1], before, '->', after, 'tris')
