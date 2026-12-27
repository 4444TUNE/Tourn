"""The Tour'n Aus material library: Australian surfaces modelled at real size and baked to textures that repeat without a seam.

    .venv-art/bin/python tools/art/surfaces.py assets/materials [name ...]        bake (all of them when no names are given)
    .venv-art/bin/python tools/art/surfaces.py assets/materials --board FILE.png  draw them side by side on one picture

Every surface is real geometry first (each brick, stone and screw is there), so its relief, gaps and wear agree.
Run with the pinned Blender Python. Sizes come from design/art/australian-identity.md.
"""
import argparse
import json
import math
import os
import sys
import tempfile

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import factory as k  # noqa: E402
import bmesh  # noqa: E402
import bpy  # noqa: E402
from factory.mesh import field, mesh, pieces, sheet, stones, turned  # noqa: E402

Tile = k.Tile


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


def asphalt(rng):
    """Dense hot-mix: 7 to 10 mm stone rolled flush into black binder, worn smooth on top and greyed by the sun."""
    size, n1 = (1.5, 1.5), 178
    step = size[0] / n1
    g = (np.stack(np.meshgrid(np.arange(n1), np.arange(n1)), -1).reshape(-1, 2) + rng.uniform(-.46, .46, (n1 * n1, 2)) + 0.5) * step
    g = g[rng.random(len(g)) > 0.22]
    n = len(g)
    r = np.clip(rng.lognormal(math.log(.0034), .34, n), .0017, .0062)
    s = Tile("chip", size)
    s.base = s.ramp(s.each(), "#6A6762", "#7C7771", "#8B857D", "#736F6A", "#979088", "#817B74")
    s.base = s.mix(s.math("MULTIPLY", s.step(s.noise(0.02, 5, seed=1), 0.40, 0.75), 0.35), s.base, k.colour("#5E5B57"))
    s.rough, s.height = s.blend(s.noise(0.01, 4, seed=3), 0.66, 0.84), s.noise(0.0014, 3, seed=4)
    b = Tile("binder", size)
    dust = b.step(b.noise(0.09, 8, rough=0.65, seed=5), 0.48, 0.74)
    b.base = b.mix(b.math("MULTIPLY", dust, 0.35), b.mix(b.noise(0.03, 6, seed=6), k.colour("#454341"), k.colour("#565350")), k.colour("#80604D"))
    b.rough, b.height = b.blend(dust, 0.70, 0.94), b.noise(0.0035, 4, seed=7)
    at = np.column_stack([g, -r * 0.34 + rng.normal(0, .00035, n)])
    return size, [pieces("chips", size, stones(rng, 16, .6), rng.integers(0, 16, n), turned(rng, n, at, r, 0.12), rng.random(n), s.done(0, 0.00025), 0.02),
                  sheet("binder", size, -0.0004 + field((400, 400), 1.5, rng) * 0.0004, b.done(0, 0.0006))]


def sand(rng):
    """Dry coastal sand: soft wind ripples about 90 mm apart, broken by old foot and tyre marks, a few shell chips."""
    size, (ny, nx) = (2.0, 2.0), (700, 700)
    y, x = np.meshgrid(np.arange(ny) / ny, np.arange(nx) / nx, indexing="ij")
    bend, strong = field((ny, nx), 2.7, rng), field((ny, nx), 2.2, rng)
    phase = (22 * y + 3 * x + 0.62 * bend) % 1                                    # whole waves across the tile, so it repeats
    ripple = np.where(phase < .68, phase / .68, (1 - phase) / .32)               # a long windward slope and a short lee
    ripple = ripple * ripple * (3 - 2 * ripple)
    z = 0.0052 * ripple * np.clip(0.55 + 0.42 * strong, 0.05, 1.25) + 0.006 * field((ny, nx), 2.6, rng) + 0.0004 * field((ny, nx), 0.8, rng)
    s = Tile("sand", size)
    s.base = s.ramp(s.noise(0.0016, 2, seed=1), "#BFA37B", "#D6BC93", "#E3CDA8", "#CDB187", "#EAD8B8")
    s.base = s.mix(s.math("MULTIPLY", s.step(s.noise(0.22, 7, seed=2), 0.38, 0.72), 0.30), s.base, k.colour("#C79F73"))
    s.rough, s.height = s.blend(s.noise(0.05, 5, seed=3), 0.90, 0.99), s.noise(0.0014, 3, seed=4)
    n = 260
    at, r = rng.random((n, 2)) * size, rng.uniform(.0014, .0045, n)
    h = z[(at[:, 1] / size[1] * ny).astype(int), (at[:, 0] / size[0] * nx).astype(int)]
    c = Tile("shell", size)
    c.base, c.rough, c.height = c.ramp(c.each(), "#EFE6D6", "#D8C6AE", "#B08F75", "#F4EEE2"), 0.7, c.noise(0.002, 3, seed=5)
    return size, [sheet("sand", size, z, s.done(0, 0.0007)),
                  pieces("shell", size, stones(rng, 10, .35), rng.integers(0, 10, n), turned(rng, n, np.column_stack([at, h]), r, 0.5), rng.random(n), c.done(0, 0.0002), 0.02)]


def dirt(rng):
    """Bare pindan: fine red loam packed hard, crusted and lightly cracked, with crumbs, a few pebbles and dry straw."""
    size, (ny, nx) = (2.0, 2.0), (700, 700)
    lump = field((ny, nx), 1.8, rng)
    z = 0.0042 * lump + 0.0011 * field((ny, nx), 1.05, rng)
    f = Tile("loam", size)
    f.base = f.mix(f.step(f.noise(0.16, 9, rough=0.62, seed=1), 0.25, 0.78), k.colour("#9C5535"), k.colour("#B77350"))
    f.base = f.mix(f.math("MULTIPLY", f.step(f.noise(0.010, 6, seed=2), 0.46, 0.74), 0.45), f.base, k.colour("#7F4027"))
    f.base = f.mix(f.math("MULTIPLY", f.step(f.noise(0.045, 7, seed=3), 0.52, 0.78), 0.35), f.base, k.colour("#CB9470"))
    f.rough = f.blend(f.noise(0.05, 5, seed=4), 0.91, 0.99)
    f.height = f.math("ADD", f.math("MULTIPLY", f.noise(0.0028, 5, seed=5), 0.55), f.math("MULTIPLY", f.noise(0.016, 6, seed=6), 0.6))
    n = 5200
    r = np.clip(0.0016 * (1 - rng.random(n)) ** (-1 / 2.6), .0016, .012)
    at = rng.random((n, 2)) * size
    h = z[(at[:, 1] / size[1] * ny).astype(int), (at[:, 0] / size[0] * nx).astype(int)] + r * rng.uniform(-.4, .35, n)
    c = Tile("crumb", size)
    c.base = c.ramp(c.each(), "#8A4A2F", "#A9633F", "#B97A55", "#74402B", "#96573A")
    c.rough, c.height = 0.95, c.noise(0.002, 4, seed=7)
    m = 150
    straw_at, bend, turn = rng.random((m, 2)) * size, rng.uniform(.012, .045, m), rng.uniform(0, 2 * math.pi, m)
    sh = z[(straw_at[:, 1] / size[1] * ny).astype(int), (straw_at[:, 0] / size[0] * nx).astype(int)] + .0010
    move = np.zeros((m, 3, 4))
    move[:, 0, 0], move[:, 0, 1], move[:, 1, 0], move[:, 1, 1] = np.cos(turn) * bend, -np.sin(turn) * .0011, np.sin(turn) * bend, np.cos(turn) * .0011
    move[:, 2, 2], move[:, 0, 3], move[:, 1, 3], move[:, 2, 3] = .0008, straw_at[:, 0], straw_at[:, 1], sh
    w = Tile("straw", size)
    w.base, w.rough, w.height = w.ramp(w.each(), "#C9AE74", "#A98A56", "#DCC48F"), 0.85, w.noise(0.002, 2, seed=8)
    return size, [sheet("loam", size, z, f.done(0, 0.0019)),
                  pieces("crumbs", size, stones(rng, 14, .78), rng.integers(0, 14, n), turned(rng, n, np.column_stack([at, h]), r, 0.6), rng.random(n), c.done(0, 0.0004), 0.02),
                  pieces("straw", size, stones(rng, 4, 1.0), rng.integers(0, 4, m), move, rng.random(m), w.done(0, 0.0001), 0.06)]


def rock(rng):
    """Weathered red sandstone in broken plates, with dirt lying in the joints."""
    size, (ny, nx) = (2.4, 2.4), (800, 800)
    y, x = np.meshgrid(np.arange(ny) / ny * size[1], np.arange(nx) / nx * size[0], indexing="ij")
    n = 26
    seed = rng.random((n, 2)) * size
    wx, wy = x + 0.055 * field((ny, nx), 1.9, rng), y + 0.055 * field((ny, nx), 1.9, rng)
    d = np.stack([np.hypot((wx - sx + size[0] / 2) % size[0] - size[0] / 2, ((wy - sy + size[1] / 2) % size[1] - size[1] / 2) * 1.35) for sx, sy in seed])
    order = np.argsort(d, 0)
    near, second = np.take_along_axis(d, order[:1], 0)[0], np.take_along_axis(d, order[1:2], 0)[0]
    gap, own = second - near, order[0]
    lift, tip = rng.normal(0, .011, n), rng.normal(0, .035, (n, 2))
    lx, ly = (x - seed[own, 0] + size[0] / 2) % size[0] - size[0] / 2, (y - seed[own, 1] + size[1] / 2) % size[1] - size[1] / 2
    face = lift[own] + tip[own, 0] * lx + tip[own, 1] * ly + 0.0035 * field((ny, nx), 1.7, rng) + 0.0012 * field((ny, nx), 1.0, rng)
    edge = np.clip(gap / .045, 0, 1)
    z = face * edge - 0.030 * (1 - edge * edge * (3 - 2 * edge))
    s = Tile("rock", size)
    s.base = s.ramp(s.each(), "#7B4631", "#96593D", "#A9694A", "#8A4F36", "#B27C5C")
    s.base = s.mix(s.math("MULTIPLY", s.step(s.noise(0.20, 8, (1, .35, 1), seed=1), 0.42, 0.66), 0.45), s.base, k.colour("#6A3A2B"))
    s.base = s.mix(s.math("MULTIPLY", s.step(s.noise(0.05, 8, rough=0.7, seed=2), 0.60, 0.72), 0.55), s.base, k.colour("#C2A488"))
    low = s.math("SUBTRACT", 1.0, s.step(s.up, -0.026, -0.010))
    s.base = s.mix(s.math("MULTIPLY", low, 0.85), s.base, k.colour("#9E5C3C"))
    s.rough = s.blend(s.noise(0.03, 5, seed=3), 0.76, 0.93)
    s.height = s.math("ADD", s.math("MULTIPLY", s.noise(0.0045, 5, seed=4), 0.5), s.math("MULTIPLY", s.noise(0.03, 7, rough=0.65, seed=5), 0.7))
    return size, [sheet("rock", size, z, s.done(0, 0.0026), rng.permutation(np.linspace(0, 1, n))[own])]


def mud(rng):
    """Churned wet pindan: slick lumps, tyre-pressed ridges and shallow water shining in the hollows."""
    size, (ny, nx) = (1.8, 1.8), (700, 700)
    x = np.meshgrid(np.arange(ny) / ny, np.arange(nx) / nx, indexing="ij")[1]
    churn = field((ny, nx), 2.0, rng)
    z = 0.013 * churn + 0.0026 * field((ny, nx), 1.25, rng) + 0.0045 * np.sin(2 * np.pi * (7 * x + 0.35 * field((ny, nx), 2.4, rng))) * np.clip(field((ny, nx), 2.3, rng), 0, 1)
    level = np.quantile(z, .27)
    wet = z < level
    z = np.where(wet, level + (z - level) * 0.04, z)
    s = Tile("mud", size)
    pool = s.math("SUBTRACT", 1.0, s.step(s.up, float(level) - .0004, float(level) + .0016))
    s.base = s.mix(s.step(s.noise(0.10, 8, seed=1), 0.28, 0.75), k.colour("#5A3121"), k.colour("#7A4730"))
    s.base = s.mix(s.math("MULTIPLY", s.step(s.up, float(level) + .010, float(level) + .026), 0.55), s.base, k.colour("#955C40"))   # drier on the tops
    s.base = s.mix(s.math("MULTIPLY", pool, 0.6), s.base, k.colour("#4C2B1E"))
    s.rough = s.blend(pool, s.blend(s.noise(0.04, 6, seed=2), 0.38, 0.72), 0.10)
    s.height = s.math("MULTIPLY", s.math("SUBTRACT", 1.0, pool), s.math("ADD", s.math("MULTIPLY", s.noise(0.004, 4, seed=3), 0.35), s.math("MULTIPLY", s.noise(0.022, 6, seed=4), 0.8)))
    return size, [sheet("mud", size, z, s.done(0, 0.0022))]


SURFACES = {f.__name__: f for f in (brick_cream, brick_red, limestone_block, roof_steel, roof_rust, roof_tile, chip_seal, red_gravel, asphalt, sand, dirt, rock, mud)}


def bake(name, out, px=1024):
    """Build one surface and bake it, seen from straight above, onto a flat square."""
    k.start()
    size, parts = SURFACES[name](np.random.default_rng(sum(map(ord, name))))
    high = k.join(parts, name)
    top = max(v.co.z for v in high.data.vertices) + 0.004
    flat = mesh("flat", np.array([[0, 0, top], [size[0], 0, top], [size[0], size[1], top], [0, size[1], top]]), np.array([[0, 1, 2, 3]]), None, smooth=False)
    flat.data.uv_layers.new(name="UVMap").data.foreach_set("uv", [0, 0, 1, 0, 1, 1, 0, 1])
    flat.data.materials.clear()
    k.bake.bake(flat, high, px, reach=0.0, layout=False)   # the square already has the layout we want
    from PIL import Image
    folder = os.path.join(out, name)
    os.makedirs(folder, exist_ok=True)
    for ch in ("color", "normal", "orm"):
        im = bpy.data.images["flat_" + ch]
        a = np.array(im.pixels[:]).reshape(px, px, 4)[::-1, :, :3]
        Image.fromarray((np.clip(a, 0, 1) * 255).round().astype(np.uint8)).save(os.path.join(folder, ch + ".webp"), quality=94, method=6)
    with open(os.path.join(folder, "material.json"), "w") as f:
        json.dump({"id": name, "tile_m": [round(v, 4) for v in size], "px": px, "px_per_m": [round(px / v) for v in size], "script": "tools/art/surfaces.py",
                   "average": average(folder), "blender": bpy.app.version_string, "licence": "own work"}, f, indent=1)
        f.write("\n")
    k.say("saved", folder)


def average(folder):
    """The colour of a whole surface seen from far off: the share of red, green and blue light it sends back. The game lights things from below with it."""
    from PIL import Image
    a = np.asarray(Image.open(os.path.join(folder, "color.webp")).convert("RGB"), float) / 255
    return [round(float(x), 4) for x in np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4).mean((0, 1))]


def board(out, path):
    """Photograph every baked surface in the same light: close enough to touch, and far enough to see it repeat."""
    from PIL import Image, ImageDraw, ImageFont
    from factory import preview as rs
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
        up = n.startswith(("brick", "limestone"))
        o = mesh("wall", np.array([[0, 0, 0], [S, 0, 0], [S, S, 0], [0, S, 0]]), np.array([[0, 1, 2, 3]]), None, smooth=False)
        o.data.uv_layers.new(name="UVMap").data.foreach_set("uv", [0, 0, S / size[0], 0, S / size[0], S / size[1], 0, S / size[1]])
        m = bpy.data.materials.new(n)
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
            rs.aim(cam, Vector(at), to)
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
    ask = argparse.ArgumentParser(description="Bake the shared repeating surfaces, or draw them all on one board.")
    ask.add_argument("folder", help="where the surfaces live: assets/materials")
    ask.add_argument("names", nargs="*", help="which to bake; all of them if none are named: " + ", ".join(SURFACES))
    ask.add_argument("--board", metavar="PICTURE", help="draw every baked surface on one picture instead of baking")
    o = ask.parse_args([a for a in sys.argv[1:] if a != "--"])
    unknown = [n for n in o.names if n not in SURFACES]
    if unknown:
        ask.error("no surface called " + ", ".join(unknown))
    if o.board:
        board(o.folder, os.path.abspath(o.board))
    else:
        for surface in o.names or SURFACES:
            bake(surface, o.folder)
