"""Procedural materials, baked to textures later. Wear always has a cause: sun, water, use or repair."""
import math

import bpy

COAT = "coat"                                                 # where a lacquered material keeps how rough its lacquer is


def colour(hexa):
    """A screen colour such as '#A4502C' as Blender's linear light values."""
    v = [int(hexa[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in v) + (1.0,)


class Surface:
    """A procedural material that is later baked to textures. Values are node sockets or plain numbers."""

    def __init__(self, name):
        self.mat = bpy.data.materials.new(name)
        self.nt = self.mat.node_tree
        self.out = self.nt.nodes["Principled BSDF"]
        geo = self.nt.nodes.new("ShaderNodeNewGeometry")
        self.where, self.facing = geo.outputs["Position"], geo.outputs["Normal"]
        self.base, self.rough, self.metal, self.height = (0.5, 0.5, 0.5, 1), 0.5, 0.0, None

    def node(self, kind, **settings):
        n = self.nt.nodes.new("ShaderNode" + kind)
        for k, v in settings.items():
            setattr(n, k, v)
        return n

    def put(self, value, socket):
        if hasattr(value, "links"):
            self.nt.links.new(value, socket)
        else:
            socket.default_value = value

    def math(self, op, a, b=0.0, clamp=True):
        n = self.node("Math", operation=op, use_clamp=clamp)
        self.put(a, n.inputs[0])
        self.put(b, n.inputs[1])
        return n.outputs[0]

    def mix(self, amount, a, b, how="MIX"):
        """Blend colours (tuples of 4 or sockets) by amount."""
        n = self.node("Mix", data_type="RGBA", blend_type=how)
        self.put(amount, n.inputs[0])
        self.put(a, n.inputs[6])
        self.put(b, n.inputs[7])
        return n.outputs[2]

    def blend(self, amount, a, b):
        """Blend plain numbers by amount."""
        n = self.node("Mix", data_type="FLOAT")
        self.put(amount, n.inputs[0])
        self.put(a, n.inputs[2])
        self.put(b, n.inputs[3])
        return n.outputs[0]

    def step(self, value, lo, hi):
        """0 below lo, 1 above hi, smooth between."""
        n = self.node("MapRange", interpolation_type="SMOOTHSTEP")
        self.put(value, n.inputs[0])
        n.inputs[1].default_value, n.inputs[2].default_value = lo, hi
        return n.outputs[0]

    def noise(self, size, detail=5, stretch=(1, 1, 1), rough=0.55, seed=0.0):
        """Noise whose features are about `size` metres across, stretched along x, y, z."""
        m = self.node("Mapping")
        self.put(self.where, m.inputs["Vector"])
        m.inputs["Scale"].default_value = [1 / (size * s) for s in stretch]
        m.inputs["Location"].default_value = (seed, seed * 1.7, seed * 2.3)
        n = self.node("TexNoise")
        self.put(m.outputs[0], n.inputs["Vector"])
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value, n.inputs["Roughness"].default_value = 1.0, detail, rough
        return n.outputs[0]

    def hollow(self, reach):
        """1 deep in corners and gaps, 0 in the open."""
        n = self.node("AmbientOcclusion", samples=3)
        n.inputs["Distance"].default_value = reach
        return self.math("SUBTRACT", 1.0, n.outputs["AO"])

    def edges(self, radius):
        """1 along outside edges, where paint wears first."""
        b = self.node("Bevel", samples=4)
        b.inputs["Radius"].default_value = radius
        d = self.node("VectorMath", operation="DOT_PRODUCT")
        self.put(b.outputs[0], d.inputs[0])
        self.put(self.facing, d.inputs[1])
        return self.step(self.math("SUBTRACT", 1.0, d.outputs["Value"]), 0.01, 0.08)

    def upness(self):
        """1 where the surface faces the sky, where dust settles."""
        s = self.node("SeparateXYZ")
        self.put(self.facing, s.inputs[0])
        return self.step(s.outputs[2], 0.25, 0.95)

    def level(self):
        """Height above the ground in metres."""
        s = self.node("SeparateXYZ")
        self.put(self.where, s.inputs[0])
        return s.outputs[2]

    def weather(self, dust="#A4623F", amount=0.5, splash=0.5, rolling=False, patchy=0.55):
        """Dust where dust goes: on top, in corners, in run-off streaks, and thrown up from the road to `splash` metres.

        rolling=True is for wheels and shafts, which have no top or bottom: dust only packs into hollows and lies as an even film.
        `patchy` is how blotchy it lies: broken up on rough old things, nearly even on the smooth panels of a car, where blotches read as clouds.
        """
        breakup = self.step(self.noise(0.035, 9, rough=0.68, seed=3), 0.30, 0.72)
        streaks = self.step(self.noise(0.012, 5, (1, 1, 22), seed=9), 0.46, 0.80)
        film = self.math("MULTIPLY", self.step(self.noise(0.45, 4, seed=5), 0.25, 0.85), 0.16)
        low = self.math("SUBTRACT", 1.0, self.step(self.level(), 0.02, splash))
        d = self.math("MULTIPLY", self.hollow(0.03), 0.9)
        if not rolling:
            d = self.math("ADD", self.math("MULTIPLY", self.upness(), 0.85), d)
            d = self.math("ADD", d, self.math("MULTIPLY", low, 0.75))
        d = self.math("MULTIPLY", d, self.blend(breakup, 1.0 - patchy, 1.0))
        d = self.math("ADD", d, film)
        if not rolling:
            d = self.math("ADD", d, self.math("MULTIPLY", streaks, 0.16))
        d = self.math("MULTIPLY", d, amount * 1.4)
        tone = self.mix(self.noise(0.02, 6, seed=7), colour(dust), tuple(min(1, x * 1.5) for x in colour(dust)[:3]) + (1,))
        self.base = self.mix(d, self.base, tone)
        self.rough = self.blend(d, self.rough, 0.93)
        self.metal = self.math("MULTIPLY", self.metal, self.math("SUBTRACT", 1.0, self.step(d, 0.35, 0.6)))
        return self

    def rust(self, amount=0.4, low=0.0, runs=0.5, seed=20):
        """Rust where water gets in: worn edges, seams and hollows, the side nearest the ground up to `low` metres, and streaks running down from it."""
        edge = self.math("MULTIPLY", self.edges(0.006), 0.9)
        seam = self.math("MULTIPLY", self.hollow(0.02), 1.1)
        under = self.math("MULTIPLY", self.math("SUBTRACT", 1.0, self.step(self.level(), low - 0.12, low + 0.10)), 0.55) if low else 0.0
        cause = self.math("ADD", self.math("ADD", edge, seam), under)
        patch = self.noise(0.055, 9, rough=0.66, seed=seed)
        streak = self.math("MULTIPLY", self.step(self.noise(0.016, 6, (1, 1, 14), seed=seed + 1), 0.55, 0.72), runs * 0.30)
        r = self.math("ADD", self.math("MULTIPLY", cause, 0.42), self.math("ADD", patch, streak, clamp=False), clamp=False)
        r = self.step(r, 1.02 - 0.62 * amount, 1.14 - 0.62 * amount)
        tone = self.node("ValToRGB")
        for i, c in enumerate(("#3F2117", "#6B3820", "#8E4F2B", "#A8683C")):
            e = tone.color_ramp.elements[i] if i < 2 else tone.color_ramp.elements.new(0.5)
            e.position, e.color = i / 3, colour(c)
        self.put(self.noise(0.014, 8, rough=0.7, seed=seed + 2), tone.inputs[0])
        halo = self.math("MULTIPLY", self.step(self.math("ADD", self.math("MULTIPLY", cause, 0.42), patch), 0.94 - 0.62 * amount, 1.10 - 0.62 * amount), 0.35)
        self.base = self.mix(self.math("MAXIMUM", r, halo), self.base, tone.outputs[0])
        self.rough = self.blend(r, self.rough, 0.93)
        self.metal = self.math("MULTIPLY", self.metal, self.math("SUBTRACT", 1.0, self.step(r, 0.3, 0.5)))
        flake = self.math("ADD", self.math("MULTIPLY", r, 0.5), self.math("MULTIPLY", self.noise(0.005, 6, rough=0.7, seed=seed + 3), self.blend(r, 0.05, 0.5)))
        self.height = flake if self.height is None else self.math("ADD", self.math("MULTIPLY", self.height, 0.4), flake)
        return self

    def done(self, round_radius=0.0, bump=0.0006):
        """Wire it up. round_radius softens the shading of every edge; bump is the depth of the fine relief in metres."""
        self.put(self.base, self.out.inputs["Base Color"])
        self.put(self.rough, self.out.inputs["Roughness"])
        self.put(self.metal, self.out.inputs["Metallic"])
        last = None
        if round_radius:
            b = self.node("Bevel", samples=4)
            b.inputs["Radius"].default_value = round_radius
            last = b.outputs[0]
        if self.height is not None:
            u = self.node("Bump")
            u.inputs["Strength"].default_value, u.inputs["Distance"].default_value = 1.0, bump
            self.put(self.height, u.inputs["Height"])
            if last:
                self.put(last, u.inputs["Normal"])
            last = u.outputs[0]
        if last:
            self.put(last, self.out.inputs["Normal"])
        return self.mat


class Tile(Surface):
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
            el[i].position, el[i].color = i / (len(colours) - 1), colour(c)
        self.put(value, r.inputs[0])
        return r.outputs[0]


def galvanised(name="galvanised", dust=0.45, splash=0.5):
    """Hot-dip galvanised steel that has been outside for years: dull zinc, faint spangle, white bloom, dust."""
    s = Surface(name)
    v = s.node("TexVoronoi", feature="F1")
    s.put(s.where, v.inputs["Vector"])
    v.inputs["Scale"].default_value = 90
    spangle = s.node("SeparateColor")
    s.put(v.outputs["Color"], spangle.inputs[0])
    patch = s.step(s.noise(0.09, 6), 0.35, 0.7)
    s.base = s.mix(patch, s.mix(spangle.outputs[0], colour("#9DA1A2"), colour("#B4B7B6")), colour("#8B8F8F"))
    s.rough = s.blend(patch, s.blend(spangle.outputs[0], 0.38, 0.52), 0.66)
    s.metal = 1.0
    s.height = s.noise(0.004, 3)
    return s.weather(amount=dust, splash=splash).done(0.0012, 0.00012)


def painted(name, hexa, rough=0.45, chips=0.5, under="#6E7072", under_metal=1.0, dust=0.45, fade=0.12, splash=0.5, film=False, rolling=False, soil="#A4623F", patchy=0.55, flake=0.0, coat=None):
    """Paint on metal: sun-faded, worn through at the edges, dusty. film=True for stuck-on sheeting and lettering, which fades but has no edge to chip.

    `flake` is how metallic the colour is. `coat` puts clear lacquer over it, as on a car, and is how rough the lacquer is; `rough` is then the colour underneath.
    """
    s = Surface(name)
    base = colour(hexa)
    pale = tuple(x + (0.62 - x) * fade * 1.4 for x in base[:3]) + (1,)
    big = s.step(s.noise(0.30, 5, seed=1), 0.25, 0.8)
    s.base = s.mix(big, base, pale)
    s.rough = s.blend(s.noise(0.05, 5, seed=2), rough - 0.07, rough + 0.12)
    if coat is not None:                                     # under lacquer nothing scuffs the colour, but years of sun dull whatever faces it
        s.rough = s.math("ADD", s.rough, s.math("MULTIPLY", s.upness(), 0.08))
    worn = 0.0 if film else s.math("MULTIPLY", s.edges(0.003), s.step(s.noise(0.007, 5, seed=4), 0.62 - 0.22 * chips, 0.72 - 0.2 * chips))
    s.base = s.mix(worn, s.base, colour(under))
    s.metal = s.blend(s.step(worn, 0.4, 0.6), flake, under_metal)
    s.height = s.math("SUBTRACT", s.math("MULTIPLY", s.noise(0.006, 4), 0.35), worn)
    m = s.weather(soil, dust, splash, rolling, patchy).done(0 if film else 0.0010, 0.00018)
    if coat is not None:
        lacquer(m, coat)
    return m


def lacquer(m, rough):
    """Put a clear gloss coat over a material. It is kept through a bake when everything on the same texture set has the same coat.

    The colour under the coat has no shine of its own: it touches lacquer, not air. With both, dark paint looks milky under an open sky.
    """
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Specular IOR Level"].default_value = 0.0
    rough += 1e-4 * (abs(rough - 0.03) < 5e-5)                # Blender's glTF writer leaves out a roughness that is its own usual .03, and a game then reads 0, a perfect mirror
    p.inputs["Coat Weight"].default_value, p.inputs["Coat Roughness"].default_value = 1.0, rough
    m[COAT] = rough
    return m


def moulded(name, hexa, rough=0.55, dust=0.5, splash=0.6, soil="#A4623F", patchy=0.2):
    """Moulded plastic that has sat in the sun. `soil` is the colour of the dust: on black, red dirt needs a paler one or it reads as rust."""
    s = Surface(name)
    chalk = s.math("MULTIPLY", s.blend(s.upness(), 0.35, 1.0), s.blend(s.noise(0.25, 3, seed=1), 0.6, 1.0))      # paler on top, where the sun gets it, and even: strong noise on dark plastic looks like clouds
    base = colour(hexa)
    s.base = s.mix(chalk, base, tuple(x + (0.75 - x) * 0.03 for x in base[:3]) + (1,))
    s.rough = s.blend(chalk, rough, rough + 0.18)
    scuffs = s.step(s.noise(0.010, 4, (1, 1, 9), seed=6), 0.60, 0.72)
    s.base = s.mix(s.math("MULTIPLY", scuffs, 0.35), s.base, tuple(x * 0.55 for x in base[:3]) + (1,))
    s.height = s.math("SUBTRACT", s.math("MULTIPLY", s.noise(0.003, 3), 0.5), scuffs)
    return s.weather(soil, dust, splash, patchy=patchy).done(0.0015, 0.00015)


def concrete(name, dust=0.42, splash=0.05):
    """Rough hand-poured concrete, half buried in dust."""
    s = Surface(name)
    s.base = s.mix(s.step(s.noise(0.06, 7, seed=1), 0.3, 0.75), colour("#8F897E"), colour("#ADA697"))
    pits = s.step(s.noise(0.008, 4, seed=2), 0.60, 0.68)
    s.base = s.mix(s.math("MULTIPLY", pits, 0.5), s.base, colour("#6A645A"))
    s.rough = s.blend(s.noise(0.03, 5, seed=3), 0.82, 0.96)
    s.height = s.math("SUBTRACT", s.math("MULTIPLY", s.noise(0.012, 7, seed=4), 0.8), pits)
    return s.weather(amount=dust, splash=splash).done(0.004, 0.0014)


def worn_paint(name, hexa, rust=0.4, low=0.0, dust=0.45, fade=0.3, splash=0.5, rough=0.5, film=False):
    """Old enamel on steel sheet: chalked by the sun on top, rusting from its edges, seams and wet side. film=True for brushed-on lettering over it."""
    s = Surface(name)
    base = colour(hexa)
    pale = tuple(x + (0.70 - x) * fade for x in base[:3]) + (1,)
    sun = s.math("MULTIPLY", s.blend(s.upness(), 0.35, 1.0), s.step(s.noise(0.22, 6, seed=1), 0.2, 0.8))
    s.base = s.mix(sun, base, pale)
    s.base = s.mix(s.math("MULTIPLY", s.step(s.noise(0.007, 6, (1, 1, 5), seed=2), 0.60, 0.74), 0.35), s.base, tuple(x * 0.55 for x in base[:3]) + (1,))
    s.rough = s.blend(sun, rough, min(0.95, rough + 0.3))
    s.height = s.math("MULTIPLY", s.noise(0.006, 4, seed=3), 0.3)
    if rust:
        s.rust(rust, low, 0.6)
    return s.weather(amount=dust, splash=splash).done(0 if film else 0.0010, 0.00035)


def rusted(name, dust=0.35, splash=0.4):
    """Bare steel that has been rusting for years, all over."""
    s = Surface(name)
    s.base, s.rough, s.metal = colour("#6B3820"), 0.9, 0.0
    return s.rust(1.0).weather(amount=dust, splash=splash).done(0.0010, 0.0005)


def fence_wire(name):
    """Old soft tie wire: dull zinc going brown."""
    s = Surface(name)
    s.base, s.rough, s.metal = s.mix(s.noise(0.02, 5, seed=1), colour("#8B8F8F"), colour("#A2A5A4")), 0.6, 1.0
    s.height = s.noise(0.003, 3)
    return s.rust(0.55, runs=0.0).weather(amount=0.2, splash=0).done(0, 0.0001)


def timber(name, grain="Z", new="#6F655B", old="#8F8A83", dust=0.18, splash=0.4, checks=0.5):
    """Outdoor hardwood gone grey: long grain, drying cracks along it, darker where it stays damp. `grain` is the axis it grew along."""
    s, i = Surface(name), "XYZ".index(grain)
    run = lambda k: tuple(k if j == i else 1 for j in range(3))
    fibre, band = s.noise(0.0035, 6, run(45), 0.6, 1), s.noise(0.022, 4, run(30), 0.5, 2)
    s.base = s.mix(s.step(s.noise(0.16, 5, run(5), seed=3), 0.25, 0.75), colour(new), colour(old))
    s.base = s.mix(s.math("MULTIPLY", s.step(fibre, 0.45, 0.75), 0.55), s.base, colour("#4C443D"))
    s.base = s.mix(s.math("MULTIPLY", s.step(band, 0.52, 0.72), 0.40), s.base, colour("#ACA79F"))
    crack = s.step(s.noise(0.011, 3, run(34), 0.45, 4), 0.70 - 0.10 * checks, 0.73 - 0.08 * checks)
    s.base = s.mix(s.math("MULTIPLY", crack, 0.85), s.base, colour("#30261F"))
    s.rough = s.blend(fibre, 0.80, 0.96)
    s.height = s.math("SUBTRACT", s.math("ADD", s.math("MULTIPLY", fibre, 0.35), s.math("MULTIPLY", band, 0.3)), crack)
    return s.weather(amount=dust, splash=splash).done(0.0025, 0.0022)


def rubber(name, dust=0.6, splash=0.6, rolling=False, soil="#A4623F", dark="#2B2B2C", pale="#3E3D3C"):
    """Tyre or seal rubber: near-black, greyed by the sun, dust in every groove. `dark` and `pale` are the two tones it varies between."""
    s = Surface(name)
    s.base = s.mix(s.step(s.noise(0.10, 6, seed=1), 0.3, 0.75), colour(dark), colour(pale))
    s.rough, s.height = s.blend(s.noise(0.02, 5, seed=2), 0.78, 0.94), s.math("MULTIPLY", s.noise(0.0025, 4, seed=3), 0.5)
    return s.weather(soil, dust, splash, rolling).done(0.0012, 0.0002)


def plated(name, hexa="#B4B7B9", rough=0.24, dust=0.35, splash=0.5, rolling=False, soil="#A4623F"):
    """Bright plating: chrome, zinc-plated bolts, polished alloy. Dulled by the road, never a mirror."""
    s = Surface(name)
    dull = s.step(s.noise(0.02, 6, seed=1), 0.35, 0.75)
    s.base = s.mix(dull, colour(hexa), tuple(x * 0.78 for x in colour(hexa)[:3]) + (1,))
    s.rough, s.metal = s.blend(dull, rough, rough + 0.22), 1.0
    s.height = s.noise(0.004, 3, seed=2)
    return s.weather(soil, dust, splash, rolling).done(0.0006, 0.00006)


def woven(name, dark, light, pile=False, dust=0.12, worn=0.35):
    """Seat cloth, belts and headlining: a fine two-tone weave, greyer where it is sat on, by `worn` at most. pile=True for carpet."""
    s = Surface(name)
    fleck = s.step(s.noise(0.0022 if pile else 0.0016, 3, seed=1), 0.38, 0.62)
    use = s.step(s.noise(0.16, 5, seed=2), 0.35, 0.8)
    s.base = s.mix(s.math("MULTIPLY", use, worn), s.mix(fleck, colour(dark), colour(light)), tuple(x * 0.6 + 0.09 for x in colour(light)[:3]) + (1,))
    s.rough = s.blend(fleck, 0.84, 0.97)
    s.height = s.math("ADD", s.math("MULTIPLY", fleck, 0.7), s.math("MULTIPLY", s.noise(0.02, 4, seed=3), 0.5))
    return s.weather("#B08A6C", dust, 0.0).done(0.003, 0.0011 if pile else 0.0004)


def lens(name, hexa, flutes=0.0065, dust=0.10, grid=False, deep=1.0, levels=(), diamond=None, full=1.0, under="#E4E4E4"):
    """Moulded lamp plastic: deep colour, glossy, with the fine upright prisms that spread the light, or with grid=True a fine mesh of square ones. `deep` is how strongly they show: 0 is a smooth lens.
    `full` is how far in from a square prism's edge its colour is at its brightest, as a share of the way to the middle: small leaves bright blocks with thin dark lines between them.

    `diamond` is a point, (out from the car's centre line, up), that square prisms are set round corner upwards, one inside the other.
    `levels` are (height, colour) pairs from the bottom up, for a moulding whose colour changes up its face as the lamp behind it comes nearer and goes away again.
    `under` is what the colour of a levelled lens is multiplied by down between its prisms: amber goes redder there, not only darker.
    """
    s = Surface(name)
    xyz = s.node("SeparateXYZ")
    s.put(s.where, xyz.inputs[0])
    out = s.math("ABSOLUTE", xyz.outputs[0], clamp=False)   # measured round the corner, so a lamp that wraps from an end to a side keeps one spacing on both sides of the car
    along = s.math("SUBTRACT", out, s.math("ABSOLUTE", xyz.outputs[1], clamp=False), clamp=False)
    if diamond:
        along = s.math("ADD", *(s.math("ABSOLUTE", s.math("SUBTRACT", q, c, clamp=False), clamp=False) for q, c in ((out, diamond[0]), (xyz.outputs[2], diamond[1]))), clamp=False)
    ridge = s.math("PINGPONG", along, flutes / 2, clamp=False)
    ridge = s.math("DIVIDE", ridge, flutes / 2, clamp=False)
    base = colour(hexa)
    if levels:
        n = s.node("ValToRGB")
        lo, hi = levels[0][0], levels[-1][0]
        s.put(s.math("DIVIDE", s.math("SUBTRACT", xyz.outputs[2], lo, clamp=False), hi - lo), n.inputs[0])
        while len(n.color_ramp.elements) < len(levels):
            n.color_ramp.elements.new(0.5)
        for e, (z, _) in zip(list(n.color_ramp.elements), levels):
            e.position = (z - lo) / (hi - lo)
        for e, (_, tone) in zip(n.color_ramp.elements, levels):
            e.color = colour(tone)
        dark, pale = s.mix(1.0, n.outputs[0], colour(under), "MULTIPLY"), s.mix(0.25, n.outputs[0], (1, 1, 1, 1))
    else:
        dark, pale = tuple(x * (1 - 0.45 * deep) for x in base[:3]) + (1,), tuple(min(1, x * 1.6 + 0.02) for x in base[:3]) + (1,)
    base = n.outputs[0] if levels else base
    if diamond:
        s.base = s.mix(s.step(ridge, 0.15, 0.85), dark, base)
    elif grid:                                                # deep colour between the prisms, not a pale crest on them, or it goes milky from a distance
        level = s.math("DIVIDE", s.math("PINGPONG", xyz.outputs[2], flutes / 2, clamp=False), flutes / 2, clamp=False)
        ridge = s.math("MULTIPLY", ridge, level) if full == 1 else s.math("DIVIDE", s.math("MINIMUM", ridge, level), full)
        s.base = s.mix(ridge, dark, base)
    else:
        s.base = s.mix(s.math("MULTIPLY", ridge, 0.35 * deep), base, pale)
    s.rough = s.blend(s.step(s.noise(0.02, 5, seed=2), 0.3, 0.7), 0.06, 0.17)
    s.height = ridge
    return s.weather("#B08A6C", dust, 0.7).done(0, 0.0012 * deep)


def beam(name, at, r, hexa="#EDF1F3", dust=0.03):
    """The front of a sealed-beam headlamp: clear pressed glass over silver, so it is a patchwork of near black and near white and never a flat grey. Fine upright flutes fill the upper third,
    small blocks with hairlines between them the middle, brightest at the centre, and below them it is nearly smooth, with flutes only at its sides. A dark bulb bar shows across the top of the blocks.
    `at` is its middle, (out from the car's centre line, up); `r` its radius."""
    s = Surface(name)
    xyz = s.node("SeparateXYZ")
    s.put(s.where, xyz.inputs[0])
    free = lambda op, a, c=0.0: s.math(op, a, c, clamp=False)
    ramp = lambda q, pitch: free("DIVIDE", free("PINGPONG", q, pitch / 2), pitch / 2)

    def cell(q, w, pitch, high, seed):
        """A number between 0 and 1 of its own for every block `pitch` wide and `high` tall."""
        xy, n = s.node("CombineXYZ"), s.node("TexWhiteNoise")
        for i, v in enumerate((free("FLOOR", free("DIVIDE", q, pitch)), free("FLOOR", free("DIVIDE", w, high)), seed)):
            s.put(v, xy.inputs[i])
        s.put(xy.outputs[0], n.inputs[0])
        return n.outputs[0]

    out, rise = free("SUBTRACT", free("ABSOLUTE", xyz.outputs[0]), at[0]), free("SUBTRACT", xyz.outputs[2], at[1])
    across, up = free("DIVIDE", out, r), free("DIVIDE", rise, r)
    side = free("ABSOLUTE", across)
    from_ = lambda x, z: free("SQRT", free("ADD", free("POWER", free("SUBTRACT", across, x), 2.0), free("POWER", free("SUBTRACT", up, z), 2.0)))
    rim, glow = s.step(from_(0, 0), 0.88, 1.0), s.math("SUBTRACT", 1.0, s.step(from_(0.12, -0.08), 0.10, 0.62))
    top, foot = s.step(up, 0.13, 0.17), s.step(up, -0.28, -0.32)
    fine, wide = ramp(out, 0.0046), ramp(out, 0.0120)
    at_side = s.step(side, 0.35, 0.65)
    # each part's brightness, out of 1
    flutes = s.math("MULTIPLY", s.blend(s.step(fine, 0.25, 0.75), 0.95, 0.22), s.blend(cell(out, rise, 0.0092, 0.030, 1), 0.45, 1.0))
    block = s.math("MULTIPLY", s.blend(cell(out, rise, 0.0120, 0.0090, 2), 0.55, 1.0), s.blend(cell(out, rise, 0.0480, 0.0180, 3), 0.75, 1.0))      # no two alike, in patches
    lines = s.math("MAXIMUM", s.step(wide, 0.16, 0.04), s.step(ramp(rise, 0.0090), 0.20, 0.05))
    block = s.math("MULTIPLY", s.math("MAXIMUM", block, glow), s.blend(lines, 1.0, 0.62))
    smooth = s.math("MULTIPLY", s.blend(at_side, 1.0, s.blend(s.step(wide, 0.3, 0.7), 0.95, 0.20)), s.blend(s.step(ramp(rise, 0.0150), 0.10, 0.03), 0.96, 0.60))
    face = s.blend(top, s.blend(foot, block, smooth), flutes)
    line = lambda z, w: s.step(free("ABSOLUTE", free("SUBTRACT", up, z)), w, w * 0.4)
    seam = s.math("MAXIMUM", line(0.15, 0.030), s.math("MULTIPLY", line(-0.30, 0.030), 0.6))
    bar = s.math("MULTIPLY", s.step(free("ABSOLUTE", free("ADD", across, 0.10)), 0.17, 0.14), line(0.12, 0.070))
    face = s.math("MULTIPLY", face, s.blend(s.math("MAXIMUM", s.math("MULTIPLY", seam, 0.80), bar), 1.0, 0.12))
    face = s.math("MULTIPLY", face, s.blend(rim, 1.0, 0.25))
    s.base = s.mix(face, tuple(x * 0.03 for x in colour(hexa)[:3]) + (1,), colour(hexa))
    s.rough, s.metal = 0.08, 0.0
    s.height = s.math("SUBTRACT", s.blend(top, s.blend(foot, wide, s.math("MULTIPLY", wide, at_side)), fine), s.math("MULTIPLY", seam, 0.6))
    return s.weather("#B08A6C", dust, 0.5).done(0, 0.0012)


def glass(name, tint="#E9F2EE", rough=0.04):
    """Clear glass. Not baked: it goes to the game as its own see-through material, so give it its own part.

    A pane shines on both its faces, and the one face drawn here has to do the work of two: an index of 1.8 gives the 8 per cent a real pane throws back, where 1.52 would give 4.
    """
    m = bpy.data.materials.new(name)
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value, p.inputs["Roughness"].default_value = colour(tint), rough
    p.inputs["Alpha"].default_value, p.inputs["IOR"].default_value = 0.18, 1.8
    m.surface_render_method = "BLENDED"
    return m
