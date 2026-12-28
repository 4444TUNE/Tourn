"""The Tour'n Aus Blender factory: one set of tools, so every model comes out the same way.

A recipe imports it as `import factory as k` and is built by tools/art/make.py. What is in each part:

    bodywork   panels cut from one body skin, gaps, rolled edges, bones for moving parts
    carparts   lamps, mirrors, seats, steering wheels, springs, axles: what most vehicles share
    core       starting Blender, messages, the shared numbers     shapes     plates, posts, lathes, sweeps, lofts, bolts, lettering
    mesh       closing, rounding, joining, copying, dents         nodes      Geometry Nodes: wire, things along a line, scatter
    materials  paint, rust, galvanised, timber, rubber, glass     uv         unwrapping, real-size tiling, measuring a layout
    lod        detail levels                                      collision  simple closed shapes for physics
    bake       detail and materials into textures                 export     GLB out, read back and compared
    asset      a recipe from start to finish                      preview    review sheets and quick looks
"""
import bpy  # noqa: F401  first: the other Blender modules only exist once this has loaded
import bmesh  # noqa: F401
from mathutils import Matrix, Vector  # noqa: F401

from . import asset, bake, bodywork, carparts, collision, core, export, lod, materials, mesh, nodes, shapes, uv  # noqa: F401
from .core import FONT, ROOT, say, standard, start  # noqa: F401
from .materials import (Surface, Tile, beam, colour, concrete, fence_wire, galvanised, glass, lacquer, lens, moulded, painted, plated, rubber, rusted, timber, worn_paint, woven)  # noqa: F401
from .mesh import copies, dents, faults, join, mirrored, round_edges, roughen, solid, triangles  # noqa: F401
from .nodes import along, scatter, wire  # noqa: F401
from .shapes import bolt, box, drawn, lathe, loft, plate, rib, ring, rounded_outline, sweep, tube, words  # noqa: F401
