"""The Tour'n Aus material library: Australian surfaces modelled at real size and baked to textures that repeat without a seam.

    python tools/art/materials.py -- OUT [name ...]        bake (all of them when no names are given)
    python tools/art/materials.py -- OUT --board FILE.png  photograph what is in OUT side by side

Every surface is real geometry first (each brick, stone and screw is there), so its relief, gaps and wear agree.
Run with the pinned Blender Python. Sizes come from design/art/australian-identity.md.
"""
import json
import math
import os
import sys
import tempfile

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "kit"))
import blender_kit as k  # noqa: E402
import bpy  # noqa: E402
import bmesh  # noqa: E402


class Tile(k.Surface):
    """A surface whose noise wraps round, so the right edge meets the left. Built on x, y from 0 to size; z is outward."""

    def __init__(self, name, size):
        super().__init__(name)
        self.size = size
        xyz = self.node("SeparateXYZ")
        self.put(self.where, xyz.inputs[0])
        self.turn = [self.math("MULTIPLY", xyz.outputs[i], 2 * math.pi / size[i], clamp=False) for i in (0, 1)]
        self.up = xyz.outputs[2]

    def noise(self, size, detail=5, stretch=(1, 1, 1), rough=0.55, seed=0.0):
        """Noise with features about `size` metres across, laid on a loop in both directions."""
        c = []
        for i in (0, 1):
            r = self.size[i] / (2 * math.pi * size * stretch[i])
            for f, off in (("COSINE", 0.0), ("SINE", 0.7)):
                c.append(self.math("ADD", self.math("MULTIPLY", self.math(f, self.turn[i], clamp=False), r, clamp=False), seed * 3.1 + off, clamp=False))
        v, n = self.node("CombineXYZ"), self.node("TexNoise", noise_dimensions="4D")
        for i in range(3):
            self.put(c[i], v.inputs[i])
        self.put(v.outputs[0], n.inputs["Vector"])
        self.put(c[3], n.inputs["W"])
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value, n.inputs["Roughness"].default_value = 1.0, detail, rough
        return n.outputs[0]

    def each(self, name="tone"):
        """A value that differs from piece to piece: brick to brick, stone to stone."""
        return self.node("Attribute", attribute_name=name).outputs["Fac"]

    def ramp(self, value, *colours):
        """Spread colours evenly over 0 to 1."""
        r = self.node("ValToRGB")
        el = r.color_ramp.elements
        while len(el) < len(colours):
            el.new(0.5)
        for i, c in enumerate(colours):
            el[i].position, el[i].color = i / (len(colours) - 1), k.colour(c)
        self.put(value, r.inputs[0])
        return r.outputs[0]


def field(shape, slope, rng):
    """A height map that repeats: random waves, long ones taller. Mean 0, spread 1."""
    fy, fx = np.meshgrid(np.fft.fftfreq(shape[0]) * shape[0], np.fft.fftfreq(shape[1]) * shape[1], indexing="ij")
    f = np.hypot(fx, fy)
    f[0, 0] = 1
    a = np.fft.ifft2(np.fft.fft2(rng.standard_normal(shape)) * f ** (-slope)).real
    a -= a.mean()
    return a / a.std()


def mesh(name, verts, faces, mat, tone=None, smooth=True):
    """A mesh straight from arrays. All faces have the same number of corners."""
    me, n = bpy.data.meshes.new(name), faces.shape[1]
    me.vertices.add(len(verts))
    me.vertices.foreach_set("co", verts.astype(np.float32).ravel())
    me.loops.add(faces.size)
    me.loops.foreach_set("vertex_index", faces.astype(np.int32).ravel())
    me.polygons.add(len(faces))
    me.polygons.foreach_set("loop_start", np.arange(0, faces.size, n, dtype=np.int32))
    if tone is not None:
        me.attributes.new("tone", "FLOAT", "POINT").data.foreach_set("value", tone.astype(np.float32))
    me.update(calc_edges=True)
    me.validate()
    if smooth:
        me.shade_smooth()
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def sheet(name, size, z, mat, tone=None):
    """A height map as a surface, running a little past the tile on every side."""
    ny, nx = z.shape
    b = 6
    iy, ix = np.arange(-b, ny + b + 1), np.arange(-b, nx + b + 1)
    zz = z[np.ix_(iy % ny, ix % nx)]
    x, y = np.meshgrid(ix * size[0] / nx, iy * size[1] / ny)
    w, h = len(ix), len(iy)
    a = (np.arange(h - 1)[:, None] * w + np.arange(w - 1)).ravel()
    return mesh(name, np.stack([x, y, zz], -1).reshape(-1, 3), np.stack([a, a + 1, a + w + 1, a + w], -1), mat,
                None if tone is None else tone[np.ix_(iy % ny, ix % nx)].ravel())


def pieces(name, size, protos, which, move, tone, mat, reach, smooth=True):
    """Many copies of a few shapes. Any copy that crosses an edge is repeated on the far side. move is (n, 3, 4)."""
    all_v, all_f, all_t, base = [], [], [], 0
    for p, (v, f) in enumerate(protos):
        i = np.flatnonzero(which == p)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                m = move[i].copy()
                m[:, 0, 3] += dx * size[0]
                m[:, 1, 3] += dy * size[1]
                near = (m[:, 0, 3] > -reach) & (m[:, 0, 3] < size[0] + reach) & (m[:, 1, 3] > -reach) & (m[:, 1, 3] < size[1] + reach)
                if not near.any():
                    continue
                m, t = m[near], tone[i][near]
                q = np.einsum("nij,vj->nvi", m[:, :, :3], v) + m[:, None, :, 3]
                all_v.append(q.reshape(-1, 3))
                all_f.append((f[None] + np.arange(len(m))[:, None, None] * len(v) + base).reshape(-1, f.shape[1]))
                all_t.append(np.repeat(t, len(v)))
                base += len(m) * len(v)
    return mesh(name, np.vstack(all_v), np.vstack(all_f), mat, np.concatenate(all_t), smooth)


def stones(rng, n=14, flat=0.7):
    """A few broken-stone shapes: a ball cut by random planes."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)
    d = np.array([v.co for v in bm.verts])
    f = np.array([[v.index for v in t.verts] for t in bm.faces])
    bm.free()
    out = []
    for _ in range(n):
        nrm = rng.standard_normal((11, 3))
        nrm /= np.linalg.norm(nrm, axis=1)[:, None]
        r = (rng.uniform(0.62, 0.95, 11) / np.maximum(d @ nrm.T, 0.05)).min(1)
        out.append((d * np.minimum(r, 1.0)[:, None] * [1, rng.uniform(.75, 1), flat], f))
    return out


def turned(rng, n, at, scale, tilt=0.5):
    """Random turns, sizes and places as (n, 3, 4)."""
    a, b, c = rng.uniform(0, 2 * np.pi, n), rng.normal(0, tilt, n), rng.normal(0, tilt, n)
    z = np.zeros(n)
    o = z + 1
    rz = np.stack([np.cos(a), -np.sin(a), z, np.sin(a), np.cos(a), z, z, z, o], -1).reshape(-1, 3, 3)
    rx = np.stack([o, z, z, z, np.cos(b), -np.sin(b), z, np.sin(b), np.cos(b)], -1).reshape(-1, 3, 3)
    ry = np.stack([np.cos(c), z, np.sin(c), z, o, z, -np.sin(c), z, np.cos(c)], -1).reshape(-1, 3, 3)
    return np.concatenate([(rz @ rx @ ry) * np.asarray(scale).reshape(-1, 1, 1), at[:, :, None]], -1)


# ---------------------------------------------------------------- the surfaces: each returns (tile size in metres, objects)

def masonry(name, block, joint, across, courses, shades, mortar, relief, pits, edge, rake, rng):
    """Bricks or blocks in stretcher bond, laid flat with the outer face up."""
    L, T = block[0] + joint, block[1] + joint
    size = (across * L, courses * T)
    s = Tile(name, size)
    t = s.each()
    s.base = s.ramp(t, *shades)
    s.base = s.mix(s.math("MULTIPLY", s.step(s.noise(0.05, 7, seed=1), 0.40, 0.72), 0.45), s.base, s.ramp(s.noise(0.02, 5, seed=2), shades[-1], shades[0]))
    speck = s.step(s.noise(0.004, 3, seed=3), 0.62, 0.70)
    s.base = s.mix(s.math("MULTIPLY", speck, 0.35), s.base, k.colour(shades[0]))
    s.rough = s.blend(s.noise(0.03, 5, seed=4), 0.78, 0.95)
    hole = s.step(s.noise(pits[0], 4, seed=5), pits[1], pits[1] + 0.06)
    s.height = s.math("SUBTRACT", s.math("ADD", s.math("MULTIPLY", s.noise(0.012, 6, seed=6), 0.6), s.math("MULTIPLY", s.noise(0.0025, 3, seed=7), 0.3)), hole)
    s.base = s.mix(s.math("MULTIPLY", hole, 0.45), s.base, k.colour("#5E4B3A"))
    s.base = s.mix(s.math("MULTIPLY", s.step(s.noise(0.35, 5, (0.35, 1.6, 1), seed=8), 0.5, 0.85), 0.16), s.base, k.colour("#8A5F47"))
    face = s.done(0.0012, relief)
    m = Tile(name + "_joint", size)
    m.base, m.rough = m.mix(m.noise(0.03, 6, seed=9), k.colour(mortar[0]), k.colour(mortar[1])), m.blend(m.noise(0.02, 4), 0.88, 0.98)
    m.height = m.noise(0.003, 4, seed=10)
    joint_mat = m.done(0, 0.0008)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, verts=bm.verts, vec=(block[0], block[1], 0.05))
    k.round_edges(bm, edge, 4)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    proto = (np.array([v.co for v in bm.verts]) - [0, 0, 0.025], np.array([[v.index for v in f.verts] for f in bm.faces]))
    bm.free()
    n = across * courses
    row, col = np.divmod(np.arange(n), across)
    at = np.stack([(col + 0.5 * (row % 2) + 0.5) * L, (row + 0.5) * T, rng.normal(0, edge * 0.18, n)], -1)
    move = turned(rng, n, at, np.ones(n), 0.0015)
    move[:, :3, :3] = np.eye(3) + np.array([[0, -1, 0], [1, 0, 0], [0, 0, 0]]) * rng.normal(0, 0.0022, n)[:, None, None]
    a = pieces("blocks", size, [proto], np.zeros(n, int), move, rng.permutation(np.linspace(0, 1, n)), face, block[0])
    a.data.set_sharp_from_angle(angle=math.radians(40))
    j = sheet("joint", size, -rake + field((400, 400), 1.5, rng) * 0.0004, joint_mat)
    return size, [a, j]


def brick_cream(rng):
    return masonry("brick_cream", (.230, .076), .010, 8, 24, ("#B79D7B", "#C3AA85", "#D3BE9B", "#CDB591"), ("#BDB5A6", "#A89F90"), .0009, (.012, .66), .0022, .0035, rng)


def brick_red(rng):
    return masonry("brick_red", (.230, .076), .010, 8, 24, ("#683528", "#7C4030", "#8E4F39", "#844839"), ("#B4AA9A", "#988E80"), .0011, (.010, .64), .0026, .0045, rng)


def limestone_block(rng):
    return masonry("limestone_block", (.990, .340), .010, 2, 6, ("#B9A67F", "#CBB991", "#D8C9A3", "#D0BE95"), ("#C4B798", "#AFA284"), .0032, (.030, .60), .009, .006, rng)


WAVE = 0.0762


def iron(name, rng, rusty):
    """Corrugated sheet: ten waves to a sheet, a lapped edge, and rows of screws on every second crest."""
    size, (ny, nx) = (20 * WAVE, 1.800), (400, 1200)
    y, x = np.meshgrid(np.arange(ny) / ny * size[1], np.arange(nx) / nx * size[0], indexing="ij")
    z = 0.008 * np.cos(2 * np.pi * (x + WAVE / 2) / WAVE) + 0.0007 * (x % (10 * WAVE) < WAVE * 0.5) + field((ny, nx), 2.6, rng) * 0.00012
    s = Tile(name, size)
    v = s.node("TexVoronoi")
    s.put(s.where, v.inputs["Vector"])
    v.inputs["Scale"].default_value = 70
    c = s.node("SeparateColor")
    s.put(v.outputs["Color"], c.inputs[0])
    if rusty:
        s.base = s.mix(c.outputs[0], k.colour("#9A9E9E"), k.colour("#B2B5B3"))
        s.metal, s.rough = 1.0, s.blend(s.noise(0.05, 5, seed=1), 0.42, 0.66)
        # Fine runs down the slope, spread evenly. A big patch here would line up in rows across a roof: patches are the game's second layer.
        r = s.step(s.math("ADD", s.math("MULTIPLY", s.noise(0.055, 10, (0.6, 3.6, 1), 0.66, 2), 0.6), s.math("MULTIPLY", s.noise(0.016, 7, (0.7, 2.2, 1), 0.7, 3), 0.4)), 0.465, 0.60)
        s.base = s.mix(r, s.base, s.ramp(s.noise(0.025, 8, (0.7, 1.7, 1), 0.7, seed=4), "#46271C", "#694030", "#855638", "#5A3528"))
        s.rough, s.metal = s.blend(r, s.rough, 0.94), s.math("SUBTRACT", 1.0, s.step(r, 0.3, 0.5))
        s.height = s.math("ADD", s.math("MULTIPLY", r, 0.6), s.math("MULTIPLY", s.noise(0.004, 5, seed=5), s.blend(r, 0.1, 0.5)))
    else:
        s.base = s.mix(s.step(s.noise(0.30, 5, (0.6, 1.8, 1), seed=1), 0.25, 0.8), k.colour("#A9AEA6"), k.colour("#BDC1B8"))
        s.rough = s.blend(s.noise(0.06, 5, seed=2), 0.42, 0.62)
        s.height = s.math("MULTIPLY", s.noise(0.006, 3, seed=5), 0.3)
    low = s.math("SUBTRACT", 1.0, s.step(s.up, -0.0085, -0.001))      # dust and dirt sit in the pans
    d = s.math("ADD", s.math("MULTIPLY", low, 0.32), s.math("MULTIPLY", s.step(s.noise(0.05, 7, (0.4, 3.0, 1), seed=6), 0.45, 0.80), 0.30))
    s.base, s.rough = s.mix(d, s.base, k.colour("#A9714F")), s.blend(d, s.rough, 0.92)
    s.metal = s.math("MULTIPLY", s.metal, s.math("SUBTRACT", 1.0, s.step(d, 0.42, 0.55)))
    skin = s.done(0, 0.0005)
    parts = [sheet("iron", size, z, skin)]
    zinc, seal = k.galvanised("screw", 0.25, 0.0), k.moulded("seal", "#3A3A3A", 0.7, 0.3, 0.0)
    for i, row in ((i, row) for i in range(0, 20, 2) for row in (0.25, 0.75)):
        at = ((i + 0.5) * WAVE, size[1] * row, 0.0078)
        parts += [k.lathe("seal", [(.0088, 0), (.0088, .0012), (.0082, .0020), (0, .0021)], 24, seal, at=at),
                  k.lathe("head", [(.0056, .0015), (.0056, .0058), (.0048, .0066), (0, .0068)], 6, zinc, at=at)]
    return size, parts


def roof_steel(rng):
    return iron("roof_steel", rng, False)


def roof_rust(rng):
    return iron("roof_rust", rng, True)


def roof_tile(rng):
    """Interlocking clay tiles, 300 mm across and 330 mm showing, each one a slightly different firing."""
    w, h, nx, ny = 0.300, 0.330, 4, 4
    size, (py, px) = (w * nx, h * ny), (800, 800)
    y, x = np.meshgrid(np.arange(py) / py * size[1], np.arange(px) / px * size[0], indexing="ij")
    u, v, col, row = (x / w) % 1, (y / h) % 1, (x // w).astype(int), (y // h).astype(int)
    soft = lambda a: a * a * (3 - 2 * a)
    bowl = lambda c, half: np.cos(np.clip((u - c) / half, -1, 1) * np.pi) * 0.5 + 0.5       # a smooth trough
    z = 0.010 - 0.019 * bowl(.29, .235) ** 0.8 - 0.019 * bowl(.755, .235) ** 0.8 + 0.010 * bowl(.03, .075) - 0.004 * (np.abs(u - .115) < .008)
    lip = rng.normal(0, 0.0012, (ny, nx))[row, col]
    z = z + 0.024 * (1 - v) + lip - 0.012 * soft(np.clip((v - .975) / .025, 0, 1)) + 0.002 * soft(np.clip((0.03 - v) / .03, 0, 1)) * -1
    tone = rng.permutation(np.linspace(0, 1, nx * ny)).reshape(ny, nx)[row, col]
    s = Tile("roof_tile", size)
    s.base = s.ramp(s.each(), "#874833", "#985138", "#A25B3E", "#8F4C38")
    s.base = s.mix(s.math("MULTIPLY", s.step(s.noise(0.06, 7, seed=1), 0.4, 0.75), 0.4), s.base, k.colour("#6E4133"))
    moss = s.math("MULTIPLY", s.step(s.noise(0.05, 8, rough=0.7, seed=2), 0.56, 0.70), 0.75)
    s.base = s.mix(moss, s.base, s.ramp(s.noise(0.012, 5, seed=3), "#4E4A40", "#8B8672", "#6A6656"))
    s.base = s.mix(s.math("MULTIPLY", s.hollow(0.03), 0.55), s.base, k.colour("#4A3428"))
    s.rough = s.blend(moss, s.blend(s.noise(0.04, 5, seed=4), 0.68, 0.86), 0.96)
    s.height = s.math("ADD", s.math("MULTIPLY", s.noise(0.005, 5, seed=5), 0.5), s.math("MULTIPLY", moss, 0.5))
    return size, [sheet("tiles", size, z, s.done(0.002, 0.0009), tone)]


def chip_seal(rng):
    """Worn sprayed seal: 10 mm stone pressed into bitumen, red dust in the gaps."""
    size, n1 = (1.0, 1.0), 114                             # a whole number of stones, or the join shows
    step = size[0] / n1
    g = (np.stack(np.meshgrid(np.arange(n1), np.arange(n1)), -1).reshape(-1, 2) + rng.uniform(-.42, .42, (n1 * n1, 2)) + 0.5) * step
    g = g[rng.random(len(g)) > 0.06]
    n = len(g)
    r = rng.uniform(.0044, .0068, n)
    move = turned(rng, n, np.column_stack([g, rng.normal(-0.0010, 0.0008, n)]), r, 0.35)
    s = Tile("chip", size)
    s.base = s.ramp(s.each(), "#6E6B66", "#84817B", "#968F87", "#A59B8F", "#777679", "#B3A595")
    s.base = s.mix(s.math("MULTIPLY", s.step(s.noise(0.003, 3, seed=1), 0.45, 0.7), 0.35), s.base, k.colour("#65625E"))
    film = s.math("MULTIPLY", s.step(s.noise(0.16, 6, seed=2), 0.35, 0.8), 0.22)
    s.base, s.rough = s.mix(film, s.base, k.colour("#8E5A41")), s.blend(s.noise(0.01, 4, seed=3), 0.62, 0.84)
    s.height = s.noise(0.0016, 3, seed=4)
    b = Tile("bitumen", size)
    dust = b.step(b.noise(0.10, 8, rough=0.65, seed=5), 0.42, 0.66)
    b.base = b.mix(b.math("MULTIPLY", dust, 0.7), b.mix(b.noise(0.02, 5, seed=6), k.colour("#2E2D2D"), k.colour("#3E3B39")), k.colour("#7E4C35"))
    b.rough, b.height = b.blend(dust, 0.62, 0.95), b.noise(0.004, 4, seed=7)
    return size, [pieces("chips", size, stones(rng, 16, .8), rng.integers(0, 16, n), move, rng.random(n), s.done(0, 0.0003), 0.02),
                  sheet("binder", size, -0.0016 + field((300, 300), 1.6, rng) * 0.0006, b.done(0, 0.0005))]


def red_gravel(rng):
    """A graded pindan road: packed fines with loose ironstone gravel sitting in it."""
    size = (1.5, 1.5)
    bed = field((500, 500), 1.9, rng) * 0.0022 + field((500, 500), 1.1, rng) * 0.0007
    n = 9000
    r = np.clip(0.0022 * (1 - rng.random(n)) ** (-1 / 2.1), .0022, .017)
    at = rng.random((n, 2)) * size
    keep = rng.random(n) < 0.35 + 0.9 * (field((64, 64), 1.6, rng)[(at[:, 1] / size[1] * 64).astype(int), (at[:, 0] / size[0] * 64).astype(int)] > -0.1)
    at, r = at[keep], r[keep]
    z = bed[(at[:, 1] / size[1] * 500).astype(int), (at[:, 0] / size[0] * 500).astype(int)] + r * rng.uniform(-.55, .25, len(r))
    s = Tile("stone", size)
    s.base = s.ramp(s.each(), "#6E3A28", "#8E5036", "#A5643F", "#B98460", "#5C3428", "#C8A07C")
    s.base = s.mix(s.math("MULTIPLY", s.step(s.noise(0.006, 5, seed=1), 0.35, 0.75), 0.55), s.base, k.colour("#B0704C"))
    s.rough, s.height = s.blend(s.noise(0.01, 4, seed=2), 0.80, 0.95), s.noise(0.0022, 4, seed=3)
    f = Tile("fines", size)
    f.base = f.mix(f.step(f.noise(0.10, 9, rough=0.62, seed=4), 0.2, 0.8), k.colour("#AC6343"), k.colour("#BB7B5E"))
    f.base = f.mix(f.math("MULTIPLY", f.step(f.noise(0.006, 5, seed=5), 0.45, 0.72), 0.35), f.base, k.colour("#8A4429"))
    f.rough, f.height = f.blend(f.noise(0.05, 5, seed=6), 0.90, 0.99), f.math("ADD", f.math("MULTIPLY", f.noise(0.0022, 4, seed=7), 0.5), f.math("MULTIPLY", f.noise(0.012, 6, seed=8), 0.5))
    return size, [pieces("gravel", size, stones(rng, 16, .72), rng.integers(0, 16, len(r)), turned(rng, len(r), np.column_stack([at, z]), r, 0.4), rng.random(len(r)), s.done(0, 0.0006), 0.05),
                  sheet("fines", size, bed, f.done(0, 0.0016))]


SURFACES = {f.__name__: f for f in (brick_cream, brick_red, limestone_block, roof_steel, roof_rust, roof_tile, chip_seal, red_gravel)}


def bake(name, out, px=1024):
    """Build one surface and bake it, seen from straight above, onto a flat square."""
    k.start()
    size, parts = SURFACES[name](np.random.default_rng(sum(map(ord, name))))
    high = k.join(parts, name)
    top = max(v.co.z for v in high.data.vertices) + 0.004
    flat = mesh("flat", np.array([[0, 0, top], [size[0], 0, top], [size[0], size[1], top], [0, size[1], top]]), np.array([[0, 1, 2, 3]]), None, smooth=False)
    flat.data.uv_layers.new(name="UVMap").data.foreach_set("uv", [0, 0, 1, 0, 1, 1, 0, 1])
    flat.data.materials.clear()
    k.unwrap = lambda o, px: None                          # the square already has the layout we want
    k.bake(flat, high, px, reach=0.0)
    from PIL import Image
    folder = os.path.join(out, name)
    os.makedirs(folder, exist_ok=True)
    for ch in ("color", "normal", "orm"):
        im = bpy.data.images["flat_" + ch]
        a = np.array(im.pixels[:]).reshape(px, px, 4)[::-1, :, :3]
        Image.fromarray((np.clip(a, 0, 1) * 255).round().astype(np.uint8)).save(os.path.join(folder, ch + ".webp"), quality=94, method=6)
    with open(os.path.join(folder, "material.json"), "w") as f:
        json.dump({"id": name, "tile_m": [round(v, 4) for v in size], "px": px, "px_per_m": [round(px / v) for v in size], "script": "tools/art/materials.py",
                   "blender": bpy.app.version_string, "licence": "own work"}, f, indent=1)
        f.write("\n")
    k.say("saved", folder)


def board(out, path):
    """Photograph every baked surface in the same light: close enough to touch, and far enough to see it repeat."""
    from PIL import Image, ImageDraw, ImageFont
    import review_sheet as rs
    from mathutils import Vector
    names = [n for n in SURFACES if os.path.exists(os.path.join(out, n, "material.json"))]
    tmp, W = tempfile.mkdtemp(), 440
    page = Image.new("RGB", (len(names[:4]) * (W + 12) + 12, 12 + (len(names) + 3) // 4 * (2 * 330 + 60)), (22, 24, 26))
    d, font = ImageDraw.Draw(page), ImageFont.truetype(k.FONT, 21)
    for i, n in enumerate(names):
        with open(os.path.join(out, n, "material.json")) as f:
            size = json.load(f)["tile_m"]
        sc, sun, cam, lamp = rs.setup()
        rs.daylight(sc, sun, lamp, "07:00")
        sc.cycles.samples, S = 20, 40.0
        up = not n.startswith(("chip", "red_gravel", "roof"))
        o = mesh("wall", np.array([[0, 0, 0], [S, 0, 0], [S, S, 0], [0, S, 0]]), np.array([[0, 1, 2, 3]]), None, smooth=False)
        o.data.uv_layers.new(name="UVMap").data.foreach_set("uv", [0, 0, S / size[0], 0, S / size[0], S / size[1], 0, S / size[1]])
        m = bpy.data.materials.new(n)
        m.use_nodes = True
        rs.dress(m, os.path.join(out, n))
        o.data.materials.clear()
        o.data.materials.append(m)
        if up:
            o.rotation_euler, o.location = (math.radians(90), 0, 0), (-S / 2, 0, 0)
            views = (((-.5, -1.25, 1.55), (.12, 0, 1.25)), ((-4.5, -9, 1.7), (0, 0, 2.6)))
        elif n.startswith("roof"):
            o.rotation_euler, o.location = (math.radians(24), 0, 0), (-S / 2, 0, 0)
            views = (((-.35, .55, 1.75), (.1, 1.6, .72)), ((-3.5, -5.5, 4.2), (0, 3.2, 1.5)))
        else:
            o.location = (-S / 2, -S / 2, 0)
            views = (((0, -1.0, .75), (.1, .25, 0)), ((0, -6, 1.7), (0, 3, 0)))
        ims = []
        for at, to in views:
            cam.data.lens = 34
            rs.look(cam, Vector(at), to)
            sc.render.resolution_x, sc.render.resolution_y, sc.render.filepath = W, 330, os.path.join(tmp, "a.png")
            bpy.ops.render.render(write_still=True)
            ims.append(Image.open(sc.render.filepath).convert("RGB"))
        x, y = 12 + (i % 4) * (W + 12), 12 + i // 4 * (2 * 330 + 60)
        d.text((x, y + 4), "%s   repeats every %.2f x %.2f m" % (n.replace("_", " "), *size), font=font, fill=(242, 180, 17))
        page.paste(ims[0], (x, y + 34))
        page.paste(ims[1], (x, y + 34 + 336))
    page.save(path)
    print("BOARD", path)


if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:]
    if "--board" in a:
        board(a[0], os.path.abspath(a[a.index("--board") + 1]))
    else:
        for surface in a[1:] or SURFACES:
            bake(surface, a[0])
