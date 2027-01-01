"""A whole road car from its lines. Every car with a bonnet, doors and a cabin is cut up the same way, so a recipe gives the lines and this cuts the panels.

Lines are lists of places (see car.py), all on the car's left. A `half` line runs from the middle of the car out and round to the middle again.
    bonnet, roof, screen            half, seen from above
    guard, frame, sill              the front wing; the pillars, roof rail and quarter in one; the sill
    doors                           [(outline, [panes], (handle y, z, slope)), ...]
    quarter                         panes cut in the frame itself; side_holes [(line, what is behind it, how deep[, which way])], intakes and lamps cut there
    back                            half: the back window. `back_chart` says how it is seen: "top" on a sedan, "wrap" on a wagon
    cowl                            half: the plastic between the bonnet and the screen
    boot                            half: a boot lid or tailgate, on the wrap; `boot_holes` half outlines in it
    bumper_front, bumper_rear       half
    front_holes, rear_holes         [(line, "middle" or "pair", what is behind it, how deep)]
    head                            (outline, bulbs), tail [(outline, material, lamp[, options]), ...]; lay one over a panel with lift
    coarse                          how much wider apart than usual the panels' points are, for a big car
    dark_front, dark_rear           below this height a bumper is bare black plastic
    seams                           runs of places that want the dark behind them
"""
import math
from types import SimpleNamespace

from factory import bodywork as b

from . import cabin as cab
from . import fittings as fit


def lines(**k):
    return SimpleNamespace(**{**dict(quarter=[], side_holes=[], back=None, back_chart="top", header=None, boot=None, boot_holes=[], front_holes=[], rear_holes=[], tail=[], head=None, seams=[], sill=None, roof=None, frame=None, guard=None, bonnet=None, cowl=None, fine=.06, coarse=1.0, border=.012,
                                     bumper_mat="paint", dark_front=None, dark_rear=None, bumper_rear_mat="paint", sill_mat="paint", roof_mat="paint"), **k})


def cut(nose, edge, cowl, lamp_low, lamp_out, lamp_top, front_join, arch_f, front_low, guard_back, cuts, door_back, door_top, panes, handles, a_pillar, roof_edge, back_edge, arch_r, rear_low, rear_top, rear_join, sill, feet, roof, **more):
    """Every panel of a car with a bonnet and one to three side doors, from the lines they share, so that no two can disagree about one.

    nose        half the bonnet's front edge (seen from above), from the middle out to its corner; edge on from there back along the wing to the corner by the windscreen; cowl on from there to the middle
    lamp_low    the headlamp's edge from where it leaves the bonnet's line, in and under it, to its lowest outside corner; lamp_out on up to the bonnet's corner (left out);
                lamp_top how many of the nose's last places are the lamp's top edge. Empty lamps are allowed
    front_join  from the lamp's outside corner down to the front wheel arch: where bumper meets wing. rear_join the same behind, from the bumper's top corner forward to the arch
    arch_f      the front arch, from behind the wheel over it; arch_r the rear. Both run from behind the wheel over it to in front of it, and only the part that is not bumper
    front_low   what the bumper has from the arch round its bottom to the middle; rear_low the same behind; rear_top the bumper's top from the middle out
    guard_back  the front door's front edge, top to bottom; cuts the lines between doors, bottom to top; door_back the last door's back edge, bottom to top; door_top the doors' top, back to front
    panes       the windows in each door; handles (y, z[, options]) for each or None
    a_pillar    from the windscreen's corner up to the roof; roof_edge front to back; back_edge on from there down to the rear_join's start
    sill        (top, bottom) height; feet (y behind the front arch, y in front of the rear arch). Where an arch starts below the sill's top, the sill follows it down and the panel above stops there
    header      half of what closes the back between the roof and a tailgate, if they do not meet
    roof        half the roof panel
    """
    split = lambda y: next(("s", y, a[2] + (d[2] - a[2]) * (y - a[1]) / (d[1] - a[1])) for a, d in zip(door_top, door_top[1:]) if d[1] <= y <= a[1])
    tops = [split(q[-1][1]) for q in cuts]
    fronts, backs = [guard_back] + [q[::-1] for q in cuts], list(cuts) + [door_back]
    doors = []
    for i, (f, r) in enumerate(zip(fronts, backs)):
        hi = tops[i] if i < len(cuts) else None
        lo = tops[i - 1] if i else None
        y1, y0 = (hi or door_top[0])[1], (lo or door_top[-1])[1]
        over = ([hi] if hi else []) + [q for q in door_top[1:-1] if y0 + 1e-4 < q[1] < y1 - 1e-4] + ([lo] if lo else [])
        doors.append(([*f, *r, *over], panes[i], handles[i]))
    top, low = sill

    def foot(run):
        """An arch that begins under the sill's top: what of it is the sill's, lowest first, and the rest of it."""
        k = next((i for i, q in enumerate(run) if q[2] >= top), 0)
        if not k or run[0][0] != "s":
            return [], run
        a, d = run[k - 1], run[k]
        t = (top - a[2]) / (d[2] - a[2])
        at = ("s", a[1] + (d[1] - a[1]) * t, top)
        return [q for q in run[:k] if q[2] > low + .01] + [at], ([at] if d[2] - top > .004 else []) + list(run[k:])
    foot_f, arch_f = foot(arch_f)
    foot_r, back_ = foot(arch_r[::-1]) if arch_r else ([], [])
    arch_r = back_[::-1]
    down = lambda run, y, by: [("s", run[0][1], low), *run] if run else [("s", y + by, low), ("s", y, top)]
    sill_line = [*down(foot_f, feet[0], -.03), *down(foot_r, feet[1], .03 if back_ else 0)[::-1]]
    nose, lamp_top = rounded(nose, lamp_top)
    corner, lamped = nose[-1], bool(lamp_low)
    bar = nose[:len(nose) - lamp_top + 1] if lamped else nose
    wing = [*lamp_out[::-1], *lamp_low[-1:]]
    L = dict(bonnet=[*nose, *edge[1:], *cowl[1:]] if nose else None,
             guard=[*guard_back[::-1], *cowl[:1], *edge[::-1][1:], *wing, *front_join, *arch_f[::-1], *([] if foot_f else [("s", feet[0], top)])],
             doors=doors,
             frame=[door_top[-1], cowl[0], *a_pillar, *roof_edge, *back_edge, *rear_join, *arch_r, *([] if foot_r else [("s", feet[1], top)]), *door_back, *door_top[1:-1]],
             sill=sill_line,
             roof=roof, bumper_front=[*bar, *lamp_low, *front_join, *front_low], bumper_rear=[*rear_top, *rear_join, *rear_low] if rear_top else None,
             seams=[[("s", feet[0], top), ("s", feet[1], top)], roof_edge] + [q for q in ([*lamp_low[-1:], *front_join], [*rear_top[-1:], *rear_join]) if len(q) > 1])
    if lamped and more.get("bulbs") is not None:
        L["head"] = ([*lamp_low, *lamp_out, corner, *nose[len(nose) - lamp_top:-1][::-1]], more.pop("bulbs"))
    more.pop("bulbs", None)
    out = lines(**{**L, **more})
    out.nose = nose
    return out


def rounded(run, last=0, apart=.03):
    """A curved edge seen from above with more places along it, on one smooth line through the ones picked: straight runs between a few, over the steep roll of a nose, go up and down like a scallop.
    last is how many of its last places belong to something else, such as a lamp; they are counted again."""
    if not run:
        return run, last
    f, start = b.through([q[1:3] for q in run]), len(run) - last
    out, kept = [], 0
    for i, (p, q) in enumerate(zip(run, run[1:])):
        n = max(1, math.ceil(abs(q[1] - p[1]) / apart))
        out += [p] + [(p[0], x, f(x)) for x in (p[1] + (q[1] - p[1]) * j / n for j in range(1, n))]
        kept = len(out) if i + 1 == start else kept
    out.append(run[-1])
    return out, (len(out) - kept if last > 1 else last)


def bends(h, z, turned=(20, 45, 70)):
    """Where the back corner of the body turns at height z, as places on the wrap: a narrow panel that goes round it needs points just there, or it cuts the corner off."""
    lo, hi, n = h.back_at - .10, h.u1, 240
    p = [h.wrap(lo + (hi - lo) * i / n, z) for i in range(n + 1)]
    head = [math.degrees(math.atan2(-(b_[0] - a[0]), b_[1] - a[1])) for a, b_ in zip(p, p[1:])]
    return tuple(next((lo + (hi - lo) * (i + .5) / n for i, a in enumerate(head) if a >= t), hi) for t in turned)


def corner(h, low, high, n=9):
    """The same all the way up, from one height to another: three lines for the panel to bend along."""
    at = [(low + (high - low) * i / n, bends(h, low + (high - low) * i / n)) for i in range(n + 1)]
    return [[(u[j], z) for z, u in at] for j in range(3)]


def shell(c, L):
    """The panels, glass, grilles and lamps."""
    near = c.near
    dark = lambda z: dict(rows=(z,), tint=(c.m["black"], lambda u, v: v < z)) if z else {}
    step = lambda a, far=.22: a * L.coarse if near else far
    bent, folds = c.folds(False), c.folds()
    if L.bonnet:
        c.sheet("bonnet", c.across(L.bonnet), chart="top", both=False, step=step(.08), lines=c.h.pressed_top if near else ())
        c.seam(L.bonnet)
    if L.guard:
        c.sheet("guard", L.guard, step=step(L.fine), lines=folds)
    for i, (line, panes, handle) in enumerate(L.doors):
        c.sheet("door", line, holes=panes, step=step(.085), lines=bent)
        c.seam(line + line[:1])
        for p in panes:
            c.window(p, L.border)
        if handle:
            fit.pull_handle(c, *handle[:2], **(handle[2] if len(handle) > 2 else {}))
    if L.frame:
        c.sheet("frame", L.frame, holes=L.quarter + [q[0] for q in L.side_holes], step=step(L.fine), lines=[*folds, *(corner(c.h, *L.bend) if getattr(L, "bend", 0) and not c.far else ())])
        for line, floor, deep, *way in L.side_holes:
            c.well(line, deep, "black", way[0] if way else (-1, 0, 0), .92, floor=floor)
        for p in L.quarter:
            c.window(p, L.border)
    if L.sill:
        c.sheet("sill", L.sill, L.sill_mat, step=step(.12, .3))
    if L.roof:
        c.sheet("roof", c.across(L.roof), L.roof_mat, chart="top", both=False, step=step(.11, .25))
        c.seam(L.roof)
    if L.screen:
        c.window(c.across(L.screen), .030, "top", False, under=.018)
    if L.cowl:
        c.flat("cowl", c.across(L.cowl), "black", -.007, chart="top", both=False)
    if L.back:
        if L.back_chart == "top":
            c.window(c.across(L.back), .030, "top", False, under=.018)
        else:
            c.window(c.whole(L.back, "back"), .030, "wrap", False, under=.018)
    if L.header:
        c.sheet("header", c.whole(L.header, "back"), both=False, step=step(.09, .3))
    if L.boot:
        c.sheet("boot", c.whole(L.boot, "back"), holes=[c.whole(q, "back") for q in L.boot_holes], both=False, step=step(.08))
        c.seam(L.boot)
    for name, line, holes, end, mat in (("bumper_front", getattr(L, "bumper_front", None), L.front_holes, "front", L.bumper_mat), ("bumper_rear", getattr(L, "bumper_rear", None), L.rear_holes, "back", L.bumper_rear_mat)):
        if not line:
            continue
        cut = []
        for q in holes:
            cut += [c.whole(q[0], end)] if q[1] == "middle" else [c.on(q[0]), c.other(q[0], end)]
        c.sheet(name, c.whole(line, end), mat, holes=cut, both=False, step=step(.06), **dark(L.dark_front if end == "front" else L.dark_rear))
        for q in holes:
            way = (0, 1, 0) if end == "front" else (0, -1, 0)
            deep = q[3] if len(q) > 3 else .03
            if q[1] == "middle":
                c.well(c.whole(q[0], end), deep, "gloss" if q[2] == "mesh" else "black", way, .98, both=False, floor=q[2])
            else:
                c.well(q[0], deep, "black", (-.25, .97 * way[1], 0), .95, floor=q[2])
    if L.head:
        c.head(*L.head)
    for q in L.tail:
        c.lens("tail_lamp", *q[:3], **(q[3] if len(q) > 3 else {}))
    c.seam(*L.seams)


def inside(c, L, lining, belt, floor, cabin, seats, bench=None, dash=None, deep=.040, lever=None, shelf=None, half=.74, wall_top=.98, back_top=1.05, seat_lean=17, lip=.055):
    """The cabin. lining is its outline on the side; cabin = (front, back) of the floor; seats [(x, y)], bench (y, width); z of a seat is its height."""
    if c.far:                                                 # far off the glass is black, and nobody sees in
        return None
    panes = [p for _, ps, _ in L.doors for p in ps] + list(L.quarter)
    cab.lining(c, lining, panes, belt, deep, roof=L.roof, screens=[(L.screen, "top")] * bool(L.screen) + [(L.back, L.back_chart)] * bool(L.back), lip=lip)
    cab.tub(c, cabin[0], cabin[1], half, floor, .13, wall_top, back_top)
    if shelf:
        w, y0, z0, y1, z1 = shelf
        from .car import facing
        c.add(facing(b.grid("parcel_shelf", [[(-w, y0, z0), (w, y0, z0)], [(-w * .95, y1, z1), (w * .95, y1, z1)]], c.m["carpet"]), (0, 0, 1)))
    d = cab.Dash(c, **dash) if dash else None
    for x, y, z in seats:
        cab.seat(c, x, y, z, .250, floor=floor, lean=seat_lean)
    if bench:
        y, z, wide = bench
        cab.seat(c, 0, y, z, wide, .92, lean=24, floor=floor)
    if lever:
        cab.gear_lever(c, lever)
    return d


def running(c, L, hub, axles, tracks, wells, floor_z, inner=.58, live=(False, False), low=.25):
    """Wheel arches, the underside and what carries the wheels. wells = [(y, r, squash)]."""
    for y, r, squash in wells:
        fit.wheel_well(c, y, hub, r, inner, squash, low)
    fit.belly(c, floor_z, [(y, r) for y, r, _ in wells], inner)
    for bone, y, t, beam in zip(("axle_front", "axle_rear"), axles, tracks, live):
        if beam:
            fit.live_axle(c, bone, y, hub, t, **beam)
        else:
            fit.half_shafts(c, bone, y, hub, t)
