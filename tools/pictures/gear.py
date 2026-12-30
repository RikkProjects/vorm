# Every piece of equipment as a 3D model. x is the long side of long machines, y is their width, the camera looks from -y.
# python gear.py [names] renders them, -d makes quick drafts. Then: python finish.py
import sys, time, os
from kit import *
import kit
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'work', 'gear', '')
paint = lambda: mat('paint', '#8b939f', .36, .15, .5, .25)         # frames: steel grey, stands out on black and on white
ink = lambda: mat('ink', '#4a515c', .42, .1, .5, .2)               # covers and housings
acc = lambda: mat('acc', '#f1b90c', .4, 0, .5, .15)                # small coloured parts, the yellow of the 15 kg plate

# ---------- parts used more than once ----------

def bar45(c, side, shaft=1.31, L=.415, ax=(1, 0, 0)): barbell(c, ax, side, shaft, L)
def feet(points, w=.07): [box((x, y, .012), (w, w, .024), rubber(), .01) for x, y in points]
def grip(a, b, r=.021, m=None): cyl(a, b, r, m or foam(), .006)
def roller(c, w, r=.058, axis=(0, 1, 0), core=True):               # a padded roller on a steel pin
    c, ax = V(c), V(axis)
    if core: cyl(c - ax * (w / 2 + .03), c + ax * (w / 2 + .03), .013, chrome(), .003)
    cyl(c - ax * w / 2, c + ax * w / 2, r, pads(), .018)
def stack(c, n=11, w=.30, d=.12, h=.034, top=1.45, pin=4, along='y'):    # weight plates on two rods, standing at c
    x, y, z = c; sx, sy = (d, w) if along == 'y' else (w, d)
    for i in range(n): box((x, y, z + (i + .5) * h), (sx, sy, h - .005), ink(), .005)
    box((x, y, z + (n + .55) * h), (sx * .8, sy * .72, h), paint(), .006)
    for s in (-1, 1): dx, dy = (0, s * w * .34) if along == 'y' else (s * w * .34, 0); cyl((x + dx, y + dy, z), (x + dx, y + dy, z + top), .010, chrome(), .001)
    f = (-1, 0) if along == 'y' else (0, -1); q = (x + f[0] * (sx / 2 + .012), y + f[1] * (sy / 2 + .012), z + (n - pin + .5) * h); cyl((x, y, q[2]), (q[0], q[1], q[2]), .009, acc(), .002)
    ball((q[0] + f[0] * .008, q[1] + f[1] * .008, q[2]), .017, acc())
def ball(c, r, m, seg=24):
    pr = [(-r * math.cos(math.pi * i / seg), r * math.sin(math.pi * i / seg)) for i in range(seg + 1)]; return lathe(pr, c, (1, 0, 0), m, 48)
def tower(x, y0=-.21, y1=.21, h=1.55, d=.085, t=.065):              # an upright frame around a weight stack
    for y in (y0, y1): beam((x, y, .03), (x, y, h), t, paint(), d)
    beam((x, y0 - t / 2, h), (x, y1 + t / 2, h), d, paint(), t); beam((x, y0 - t / 2, .035), (x, y1 + t / 2, .035), d, paint(), t)
def tilted(c, size, deg, m=None, r=None): return pad(c, size, m, (0, deg, 0), r)
def on(p, d, s): return V(p) + V(d) * s
def deg(a): return V((math.cos(rad(a)), 0, math.sin(rad(a))))

# ---------- bars and benches ----------

def g_barbell(): barbell((0, 0, .225), side=((20, 'blue'), (15, 'yellow'))); return dict(turn_by=52, tilt=13, lens=46)
def g_ezbar():
    H, z, n = .44, .13, 1.0; half = [(-H - .004, 0), (-.325, 0), (-.232, -.072), (-.128, .010), (-.055, -.042)]; pts = half + [(-a, b) for a, b in reversed(half)]
    tube([(a, 0, z + b) for a, b in pts], .0165, chrome(), .038)
    for s in (1, -1):
        b = V((s * H, 0, z)); sleeve(b, (s, 0, 0), .24)
        small(b + V((s * .064, 0, 0)), (s, 0, 0), .13, .036, 'yellow'); small(b + V((s * .100, 0, 0)), (s, 0, 0), .13, .034, 'yellow'); small(b + V((s * .130, 0, 0)), (s, 0, 0), .10, .028, 'green')
    return dict(turn_by=46, tilt=17, lens=50)

def rack(load=True, arms=True):
    X, Y, T = .56, .78, .092
    for x in (-X, X):
        beam((x, 0, .04), (x, 0, 2.12), T, paint()); beam((x, Y, .04), (x, Y, 2.12), T, paint()); beam((x, -.30, .04), (x, Y + .12, .04), T, paint()); beam((x, 0, 2.08), (x, Y, 2.08), T, paint(), .06)
        beam((x, 0, .52), (x, Y, .52), .05, paint(), .06)
        for i in range(17): cyl((x, -T / 2 - .0012, .55 + i * .085), (x, -T / 2 + .004, .55 + i * .085), .0125, dark(), .0005, 24)
        box((x, -T / 2 - .035, 1.30), (.05, .075, .035), ink(), .006); box((x, -T / 2 - .068, 1.335), (.05, .016, .085), acc(), .005); box((x, -T / 2 - .004, 1.345), (.07, .012, .15), ink(), .004)
        if arms: beam((x, -.02, .78), (x, -.62, .78), .055, ink(), .07); box((x, -.62, .815), (.056, .02, .12), acc(), .006)
        feet([(x, -.30), (x, Y + .10)], .09)
    beam((-X, Y, .06), (X, Y, .06), T, paint()); beam((-X, Y, 2.08), (X, Y, 2.08), T, paint(), .06); beam((-X, Y, 1.2), (X, Y, 1.2), .05, paint(), .06)
    cyl((-X, 0, 2.06), (X, 0, 2.06), .018, chrome(), .001)
    if load: barbell((0, -T / 2 - .036, 1.345), side=((20, 'blue'), (15, 'yellow')))
def g_rack(): rack(); return dict(turn_by=30, tilt=9)
def g_smith():
    X = .60
    for x in (-X, X):
        beam((x, -.55, .04), (x, .62, .04), .08, paint()); beam((x, .52, .04), (x, .22, 2.06), .08, paint()); beam((x, -.30, 2.08), (x, .30, 2.08), .08, paint()); beam((x, .40, .85), (x, -.05, .30), .05, paint())
        cyl((x, -.18, .08), (x, -.18, 2.05), .021, chrome(), .001); feet([(x, -.52), (x, .58)], .10)
        for i in range(9): cyl((x - .001, -.055, .42 + i * .17), (x + .032, -.055, .42 + i * .17), .010, ink(), .001, 24)
        beam((x, -.055, .06), (x, -.055, 2.05), .045, paint(), .03); box((x, -.18, 1.26), (.085, .085, .17), ink(), .012)
    for y, z in ((.27, 2.08), (.52, .06), (-.27, 2.08)): beam((-X, y, z), (X, y, z), .07, paint())
    c = V((0, -.245, 1.26)); cyl(c - V((.66, 0, 0)), c + V((.66, 0, 0)), .016, knurl(), .001)
    for s in (1, -1):
        sleeve(c + V((s * .66, 0, 0)), (s, 0, 0), .30); x = .026
        for kg, col in ((20, 'red'), (15, 'yellow')): x += THICK[kg]; plate(c + V((s * (.66 + x), 0, 0)), (s, 0, 0), kg, col); x += .0015
    return dict(turn_by=28, tilt=9)
def bench(top=.43, c=(0, 0)):                                     # flat, along x
    x0, y0 = c; rounded((x0, y0, top), .29, 1.14, .078, .05, pads(), (0, 0, 90)); beam((x0 - .47, y0, top - .066), (x0 + .47, y0, top - .066), .06, paint(), .055)
    for s in (-1, 1):
        beam((x0 + s * .42, y0, top - .07), (x0 + s * .47, y0, .04), .06, paint()); beam((x0 + s * .47, y0 - .25, .035), (x0 + s * .47, y0 + .25, .035), .06, paint(), .05)
        for y in (-.245, .245): box((x0 + s * .47, y0 + y, .028), (.075, .05, .056), rubber(), .012)
def g_bench(): bench(); return dict(turn_by=-38, tilt=17)
def incline(a=58):
    beam((-.62, 0, .11), (.60, 0, .11), .07, paint(), .08)
    for x, w in ((-.62, .24), (.60, .30)):
        beam((x, -w, .045), (x, w, .045), .065, paint(), .06)
        for y in (-w, w): box((x, y, .034), (.085, .06, .068), rubber(), .012)
    beam((-.16, 0, .12), (-.10, 0, .43), .07, paint(), .08); beam((-.62, 0, .11), (-.47, 0, .40), .055, paint(), .055)
    rounded((-.31, 0, .485), .29, .36, .08, .06, pads(), (8, 0, 90)); beam((-.50, 0, .405), (-.06, 0, .445), .055, paint(), .045)
    d = deg(a); n = V((-d.z, 0, d.x)); h = V((-.07, 0, .47)); m = h + d * .44 + n * .035
    rounded(m, .29, .84, .08, .06, pads(), (-a, 0, 90)); b0, b1 = h + d * .06 - n * .035, h + d * .74 - n * .035; beam(b0, b1, .06, paint(), .045)
    q = h + d * .52 - n * .05; beam(q, (.40, 0, .15), .045, ink(), .05); arc = [(.18 + i * .055, 0, .165) for i in range(6)]
    for p in arc: box(p, (.018, .075, .05), ink(), .004)
def g_incline(): incline(); return dict(turn_by=-34, tilt=13)

# ---------- dumbbells and bands ----------

def hexbell(at, axis, L=.36, w=.064, head=.122, m=None):
    c, ax = V(at), V(axis).normalized(); cyl(c - ax * L * .5, c + ax * L * .5, .0165, chrome(), .001)
    lathe([(-.055, .0166), (-.035, .0186), (0, .0196), (.035, .0186), (.055, .0166)], c, ax, chrome(), 64)
    for s in (1, -1):
        a = c + ax * s * (L / 2 - head); vs = []
        for x, r in ((0, w * .84), (.013, w), (head - .013, w), (head, w * .78)):
            for k in range(6): g = rad(60 * k); q = r / math.cos(rad(30)); vs.append((x, q * math.cos(g), q * math.sin(g)))
        fs = [tuple(range(6))[::-1], tuple(range(18, 24))] + [(i * 6 + k, i * 6 + (k + 1) % 6, i * 6 + 6 + (k + 1) % 6, i * 6 + 6 + k) for i in range(3) for k in range(6)]
        o = mesh('hex', vs, fs); o.matrix_world = Matrix.Translation(a) @ turn(ax * s); soften(add(o, m or mat('hexrub', '#454a53', .5, 0, .45), 20), .007, 5, 15)
        lathe([(head - .002, .031), (head + .0012, .031), (head + .0022, .029), (head + .0022, 0)], a, ax * s, steel(), 64)
def g_dumbbells():
    w = .064; hexbell((-.02, -.115, w), (1, .16, 0)); hexbell((.05, .115, w), (1, -.12, 0)); return dict(turn_by=26, tilt=22)

def ribbon(path, w, t, m, z=0.):                                  # a flat band standing on its edge along a closed path
    n = len(path); vs, fs = [], []; P = [V((*p, 0)) for p in path]
    for i in range(n):
        d = (P[(i + 1) % n] - P[i - 1]).normalized(); nrm = V((-d.y, d.x, 0))
        for off, h in ((t / 2, 0), (t / 2, w), (-t / 2, w), (-t / 2, 0)): vs.append(P[i] + nrm * off + V((0, 0, z + h)))
    for i in range(n): j = (i + 1) % n; fs += [(i * 4 + k, j * 4 + k, j * 4 + (k + 1) % 4, i * 4 + (k + 1) % 4) for k in range(4)]
    o = add(mesh('ribbon', vs, fs), m, 50); return soften(o, t * .3, 3, 50)
def loop(cx, cy, a, b, turn_=0., bow=0., n=40):                    # straight sides, round ends, a slight bend along its length
    out = []; L = a - b
    for i in range(n): x = -L + 2 * L * i / n; out.append((x, -b))
    for i in range(n): g = -math.pi / 2 + math.pi * i / n; out.append((L + b * math.cos(g), b * math.sin(g)))
    for i in range(n): x = L - 2 * L * i / n; out.append((x, b))
    for i in range(n): g = math.pi / 2 + math.pi * i / n; out.append((-L + b * math.cos(g), b * math.sin(g)))
    c, s_ = math.cos(rad(turn_)), math.sin(rad(turn_)); out = [(x, y + bow * (1 - (x / a) ** 2)) for x, y in out]
    return [(cx + x * c - y * s_, cy + x * s_ + y * c) for x, y in out]
def g_bands():
    rub = lambda k, c: mat(k, c, .42, 0, .5, .12); t = .0075
    ribbon(loop(.0, .150, .235, .046, 2, .012), .118, t, rub('b1', '#1f55bd')); ribbon(loop(-.012, .040, .215, .042, -2, .012), .080, t, rub('b2', '#1d9150'))
    ribbon(loop(.012, -.060, .195, .038, 3, .012), .052, t, rub('b3', '#f1b90c')); ribbon(loop(-.012, -.150, .175, .034, -3, .012), .030, t, rub('b4', '#cf2b20'))
    return dict(turn_by=14, tilt=36)

# ---------- body weight ----------

def g_pullup():                                                   # a wall bar with wide, close and neutral grips
    y0, y1, z = .52, 0, .42
    for x in (-.40, .40):
        box((x, y0 + .006, .23), (.075, .012, .50), paint(), .004); beam((x, y0, z), (x, y1, z), .05, paint()); beam((x, y0, .06), (x, y1 + .14, z - .02), .04, paint())
        for h in (.03, .43): cyl((x, y0, h), (x, y0 - .008, h), .012, chrome(), .001, 24)
    cy = lambda s: [(0, y1, z), (s * .47, y1, z), (s * .66, y1 - .05, z - .12)]
    tube([(-.66, y1 - .06, z - .12), (-.47, y1, z), (.47, y1, z), (.66, y1 - .06, z - .12)], .0175, paint(), .06)
    for s in (-1, 1):
        a, b = V((s * .47, y1, z)), V((s * .66, y1 - .06, z - .12)); d = (b - a).normalized(); grip(a + d * .055, b + d * .012, .0235)
        tube([(s * .17, y1, z), (s * .17, y1 - .20, z)], .0165, paint(), .0); grip((s * .17, y1 - .055, z), (s * .17, y1 - .215, z), .0225); grip((s * .22, y1, z), (s * .365, y1, z), .0235)
    return dict(turn_by=28, tilt=-6, ground=False)
def g_dipbars():
    H, X, L = .92, .29, .40
    for s in (-1, 1):
        tube([(s * X, -L, .03), (s * X, -L, H), (s * X, L, H), (s * X, L, .03)], .021, paint(), .11); grip((s * X, -.24, H), (s * X, .24, H), .0275)
        for y in (-L, L): cyl((s * (X - .13), y, .024), (s * (X + .13), y, .024), .022, paint(), .004); [cyl((s * X + k * .13, y, .024), (s * X + k * .165, y, .024), .026, rubber(), .006) for k in (-1, 1)]
        box((s * X, -L, .36), (.055, .055, .07), acc(), .01); box((s * X, L, .36), (.055, .055, .07), acc(), .01)
    for y in (-L, L): cyl((-X, y, .36), (X, y, .36), .017, paint(), .001)
    return dict(turn_by=34, tilt=16)
def g_pushboard():
    W_, D, T = .66, .27, .026; rounded((0, 0, T / 2), W_, D, T, .035, mat('board', '#3a3f47', .5, 0, .5, .1), f=.006)
    cols = ('#2458c4', '#d1301f', '#f1b90c', '#1d9150')
    for s in (-1, 1):
        for i, c in enumerate(cols):
            x, y = s * (.075 + i * .072), 0; box((x, y, T + .0005), (.052, D * .80, .004), mat(f'z{i}', c, .45, 0, .5, .1), .0018)
            for q in (-.078, .078): cyl((x, q, T + .0015), (x, q, T + .0042), .0135, mat('hole', '#14161a', .7), .0008, 32)
        for k, (hx) in enumerate((s * .222,)):
            z = T + .004; ang = s * 14; c, n = math.cos(rad(ang)), math.sin(rad(ang)); p = lambda u, h: (hx - u * n, u * c, z + h)
            box((hx, 0, z + .009), (.06, .20, .018), ink(), .007, (0, 0, ang)); tube([p(-.075, .01), p(-.062, .105), p(.062, .105), p(.075, .01)], .0125, ink(), .03); grip(p(-.052, .105), p(.052, .105), .0205, mat('redgrip', '#d1301f', .55, 0, .4))
    return dict(turn_by=24, tilt=30)

# ---------- machines ----------

def pulley(c, r=.05, axis=(0, 1, 0)):
    lathe([(-.012, .008), (-.012, r), (-.004, r * .86), (.004, r * .86), (.012, r), (.012, .008)], c, axis, ink(), 64); a = V(axis); cyl(V(c) - a * .018, V(c) + a * .018, .009, chrome(), .002, 24)
def wire(points, r=.0045): tube(points, r, mat('wire', '#1c1f24', .5), 0)
def g_cable():                                                    # two weight stacks, a pulley and a handle on each side
    H, X = 1.98, .66; beam((-X - .20, .10, H), (X + .20, .10, H), .10, paint(), .11); cyl((-X + .12, -.02, H - .02), (X - .12, -.02, H - .02), .018, chrome(), .001)
    for s in (-1, 1):
        for x in (-.20, .20): beam((s * X + x, .10, .03), (s * X + x, .10, H), .065, paint(), .10)
        beam((s * X - .23, .10, .05), (s * X + .23, .10, .05), .10, paint(), .08); beam((s * X, -.52, .04), (s * X, .34, .04), .085, paint(), .07); [box((s * X, y, .03), (.11, .07, .06), rubber(), .012) for y in (-.50, .33)]
        stack((s * X, .10, .09), 15, .30, .13, .042, H - .12, 6, 'x')
        cyl((s * X, -.24, .06), (s * X, -.24, H), .024, chrome(), .001); beam((s * X, .10, H), (s * X, -.28, H), .08, paint(), .09); z = 1.36
        box((s * X, -.24, z), (.085, .085, .20), ink(), .012); beam((s * X, -.27, z), (s * X, -.40, z), .035, ink(), .05); pulley((s * X, -.415, z - .035), .062, (1, 0, 0)); ball((s * X + .06, -.24, z + .03), .022, acc())
        y = -.475; wire([(s * X, y, z - .04), (s * X, y, z - .20)], .006); t = V((s * X, y, z - .20)); tube([t, t + V((-.075, 0, -.13)), t + V((.075, 0, -.13)), t], .008, chrome(), .012); grip(t + V((-.062, 0, -.13)), t + V((.062, 0, -.13)), .019, mat('redgrip', '#d1301f', .55, 0, .4))
    return dict(turn_by=26, tilt=9)
def g_legpress():
    A, d = V((.02, 0, .36)), deg(45); n = V((-d.z, 0, d.x))
    for y in (-.24, .24):
        cyl(A + V((0, y, 0)) - d * .02, A + V((0, y, 0)) + d * 1.30, .026, chrome(), .002); beam((-.86, y, .045), (.98, y, .045), .07, paint()); beam((.94, y, .05), (.94, y, 1.28), .07, paint())
        beam((-.05, y, .05), A + V((0, y, 0)) - d * .02, .06, paint())
    e = A + d * 1.30; beam(e + V((0, -.30, 0)), e + V((0, .30, 0)), .075, paint()); beam((.94, -.24, .05), (.94, .24, .05), .07, paint()); beam((-.86, -.32, .045), (-.86, .32, .045), .07, paint())
    s = A + d * .80; f = s - n * 0 - d * .06                        # sled and foot plate
    box(f + n * .14, (.035, .66, .50), ink(), .012, (0, -45, 0)); box(s + n * .02, (.20, .52, .07), paint(), .012, (0, -45, 0)); box(f + n * .14 - d * .020, (.006, .60, .44), mat('tread', '#23262b', .8), .003, (0, -45, 0))
    for y in (-1, 1):
        p = s + V((0, y * .26, 0)) + n * .02; cyl(p, p + V((0, y * .30, 0)), .025, chrome(), .004); q = .06
        for kg, col in ((20, 'blue'), (20, 'blue'), (15, 'yellow')): q += THICK[kg]; plate(p + V((0, y * q, 0)), (0, y, 0), kg, col); q += .0015
    h = V((-.20, 0, .27)); b = deg(143); nb = V((b.z, 0, -b.x)) * 1
    rounded(h + b * .42 + nb * .02, .44, .82, .10, .08, pads(), (-143, 0, 90)); rounded(h + b * .93 + nb * .045, .30, .20, .10, .06, pads(), (-143, 0, 90)); rounded(V((-.03, 0, .27)), .44, .36, .10, .07, pads(), (-12, 0, 90))
    beam(h + b * .75 - nb * .05, (-.80, 0, .05), .06, paint()); beam(h + b * .02 - nb * .055, h + b * .95 - nb * .055, .08, paint(), .05)
    for y in (-.27, .27): tube([(-.16, y, .20), (-.10, y, .46), (.02, y, .46)], .014, paint(), .03); grip((-.075, y, .46), (.03, y, .46), .019)
    return dict(turn_by=28, tilt=12)
def seat(x, z, back=.72, lean=8, w=.40, seat_l=.42, tilt_=5):
    rounded((x + seat_l * .5, 0, z), w, seat_l, .095, .07, pads(), (-tilt_, 0, 90)); a = 90 + lean; d = deg(a); n = V((d.z, 0, -d.x)); h = V((x - .02, 0, z + .10)); rounded(h + d * back * .5, w * .92, back, .095, .08, pads(), (-a, 0, 90)); return h, d, n
def g_legext():
    x = -.12; z = .56; h, d, n = seat(x, z, .70, 12)
    beam(h - n * .06 + d * .02, h - n * .06 + d * .55, .06, paint(), .05); beam((-.62, 0, .05), (.46, 0, .05), .08, paint()); beam((.02, 0, .05), (.04, 0, .50), .08, paint()); beam((-.16, 0, .49), (.30, 0, .52), .07, paint(), .06); beam(h - n * .06 + d * .30, (-.60, 0, .80), .05, paint())
    beam((.46, -.27, .045), (.46, .27, .045), .07, paint()); [box((.46, y, .03), (.09, .06, .06), rubber(), .012) for y in (-.27, .27)]
    tower(-.62, -.22, .22, 1.42); stack((-.62, 0, .07), 11, .31, .11, .036, 1.32, 5)
    k = V((.34, .20, .52)); a = deg(-38); e = k + a * .44                 # lever with the roller at the shins
    cyl((k.x, -.24, k.z), (k.x, .27, k.z), .02, chrome(), .003); lathe([(-.02, 0), (-.02, .085), (.02, .085), (.02, 0)], (k.x, .25, k.z), (0, 1, 0), ink(), 96); beam(k, e, .045, paint(), .055); roller((e.x + .02, -.02, e.z), .40, .062)
    for y in (-.25, .25): tube([(-.10, y * .85, .53), (-.02, y, .53), (.0, y, .70), (.12, y, .70)], .014, paint(), .03); grip((.02, y, .70), (.13, y, .70), .019)
    return dict(turn_by=32, tilt=12)
def g_legcurl():
    z = .60; rounded((-.43, 0, z - .012), .42, .74, .095, .07, pads(), (-6, 0, 90)); rounded((.13, 0, z), .42, .42, .095, .07, pads(), (9, 0, 90))
    beam((-.72, 0, z - .06), (.32, 0, z - .075), .07, paint(), .06); beam((-.55, 0, .05), (-.52, 0, z - .08), .07, paint()); beam((.24, 0, .05), (.22, 0, z - .09), .07, paint()); beam((-1.08, 0, .05), (.62, 0, .05), .08, paint())
    for x in (.62, -.40): beam((x, -.27, .045), (x, .27, .045), .07, paint()); [box((x, y, .03), (.09, .06, .06), rubber(), .012) for y in (-.27, .27)]
    k = V((.38, .22, z - .05)); a = deg(28); e = k + a * .40; cyl((k.x, -.25, k.z), (k.x, .28, k.z), .02, chrome(), .003); lathe([(-.02, 0), (-.02, .095), (.02, .095), (.02, 0)], (k.x, .26, k.z), (0, 1, 0), ink(), 96); beam(k, e, .045, paint(), .055); roller((e.x, -.02, e.z + .03), .42, .062)
    for y in (-.17, .17): tube([(-.60, y, z - .06), (-.66, y * 1.5, z - .16), (-.66, y * 1.5, z - .26)], .014, paint(), .03); grip((-.66, y * 1.5, z - .15), (-.66, y * 1.5, z - .28), .019)
    tower(-1.08, -.22, .22, 1.30); stack((-1.08, 0, .07), 10, .31, .11, .036, 1.20, 4); return dict(turn_by=26, tilt=16)
def g_chestm():
    x = .02; z = .52; h, d, n = seat(x, z, .86, 7, .38, .38); beam(h - n * .065 - d * .05, h - n * .065 + d * .85, .07, paint(), .05); beam((-.60, 0, .05), (.52, 0, .05), .08, paint()); beam((.14, 0, .05), (.17, 0, .46), .08, paint())
    beam((.52, -.28, .045), (.52, .28, .045), .07, paint()); [box((.52, y, .03), (.09, .06, .06), rubber(), .012) for y in (-.28, .28)]
    tower(-.60, -.24, .24, 1.72); stack((-.60, 0, .07), 12, .34, .11, .038, 1.62, 6); beam((-.60, 0, 1.72), (-.10, 0, 1.72), .08, paint()); beam((-.10, 0, 1.72), (-.10, 0, .50), .08, paint())
    cyl((-.10, -.36, 1.66), (-.10, .36, 1.66), .022, chrome(), .003)
    for s in (-1, 1):
        beam((-.10, s * .33, 1.68), (.10, s * .37, 1.14), .05, paint(), .055); tube([(.10, s * .37, 1.16), (.115, s * .37, 1.05), (.36, s * .37, 1.03)], .018, paint(), .05)
        tube([(.36, s * .37, .96), (.36, s * .37, 1.10)], .016, paint(), 0); grip((.36, s * .385, 1.03), (.36, s * .20, 1.03), .022); grip((.36, s * .37, .955), (.36, s * .37, 1.115), .021)
    return dict(turn_by=34, tilt=10)
def g_abductor():                                                 # a seat with two pads that swing outwards
    x = -.16; z = .54; h, d, n = seat(x, z, .74, 14, .42, .44); beam(h - n * .065 - d * .02, h - n * .065 + d * .60, .07, paint(), .05); beam(h - n * .065 + d * .34, (-.66, 0, .84), .05, paint())
    beam((-.66, 0, .05), (.40, 0, .05), .08, paint()); beam((.02, 0, .05), (.02, 0, .47), .09, paint()); beam((.40, -.28, .045), (.40, .28, .045), .07, paint()); [box((.40, y, .03), (.09, .06, .06), rubber(), .012) for y in (-.28, .28)]
    tower(-.66, -.23, .23, 1.46); stack((-.66, 0, .07), 11, .32, .12, .037, 1.36, 5); box((.10, 0, .40), (.16, .20, .10), ink(), .02)
    for s in (-1, 1):
        tube([(.12, s * .06, .40), (.26, s * .34, .38), (.44, s * .40, .40), (.46, s * .40, .60)], .021, paint(), .07); rounded((.42, s * .345, .66), .10, .30, .20, .045, pads(), (0, 0, 90)); tube([(.30, s * .345, .37), (.52, s * .36, .22), (.60, s * .30, .20)], .017, paint(), .05); grip((.60, s * .385, .20), (.60, s * .20, .20), .026, rubber())
        tube([(-.08, s * .19, .50), (-.04, s * .265, .52), (-.02, s * .265, .70), (.10, s * .265, .70)], .014, paint(), .03); grip((.0, s * .265, .70), (.11, s * .265, .70), .019)
    return dict(turn_by=38, tilt=15)
def g_calfm():
    tower(-.36, -.25, .25, 1.78, .09, .075); stack((-.36, 0, .07), 13, .34, .12, .040, 1.68, 6); beam((-.36, -.24, .045), (.44, -.24, .045), .07, paint()); beam((-.36, .24, .045), (.44, .24, .045), .07, paint()); beam((.44, -.27, .045), (.44, .27, .045), .07, paint())
    rounded((.17, 0, .13), .30, .50, .12, .03, ink(), (0, 0, 0), .014); box((.17, 0, .192), (.26, .46, .006), mat('tread', '#23262b', .8), .002)
    cyl((-.26, -.27, 1.52), (-.26, .27, 1.52), .022, chrome(), .003)
    for s in (-1, 1):
        beam((-.36, s * .15, 1.56), (.36, s * .15, 1.50), .05, paint(), .06); rounded((.17, s * .16, 1.445), .17, .42, .13, .06, pads(), (5, 0, 90)); tube([(.36, s * .15, 1.50), (.44, s * .15, 1.48), (.46, s * .15, 1.33)], .014, paint(), .035); grip((.452, s * .15, 1.42), (.462, s * .15, 1.31), .019)
    beam((-.36, -.24, 1.0), (-.36, .24, 1.0), .05, paint(), .05); feet([(-.36, -.24), (-.36, .24), (.44, -.24), (.44, .24)], .10); return dict(turn_by=36, tilt=9)
def g_hyper():
    a = 42; d = deg(a); n = V((-d.z, 0, d.x)); p = V((-.42, 0, .20)); beam(p - d * .08, p + d * .98, .07, paint(), .075); beam((-.62, 0, .05), (.66, 0, .05), .08, paint()); beam((.44, 0, .05), p + d * .80, .07, paint())
    for x, w in ((-.62, .27), (.66, .27)): beam((x, -w, .045), (x, w, .045), .07, paint()); [box((x, y, .03), (.09, .06, .06), rubber(), .012) for y in (-w, w)]
    beam((-.50, 0, .05), p, .06, paint()); box(p - d * .02 + n * .10, (.025, .46, .26), ink(), .01, (0, -a, 0)); box(p - d * .006 + n * .10, (.006, .42, .22), mat('tread', '#23262b', .8), .002, (0, -a, 0))
    c = p + d * .26 + n * .155; beam(p + d * .26, c, .05, paint()); roller(c, .44, .058)
    for s in (-1, 1): rounded(p + d * .88 + n * .10 + V((0, s * .125, 0)), .21, .34, .10, .06, pads(), (-a, 0, 90))
    box(p + d * .88 + n * .045, (.22, .36, .02), paint(), .006, (0, -a, 0))
    for s in (-1, 1): q = p + d * .98; tube([q + V((0, s * .05, 0)), q + V((.02, s * .30, .02)), q + V((.12, s * .30, .10))], .015, paint(), .04); grip(q + V((.03, s * .30, .03)), q + V((.13, s * .30, .108)), .02)
    return dict(turn_by=-34, tilt=13)

# ---------- cardio ----------

def display(c, size, rot, bars=True):                             # a dark screen with a few lit lines
    M = Matrix.Translation(V(c)) @ Matrix.Rotation(rad(rot[2]), 4, 'Z') @ Matrix.Rotation(rad(rot[1]), 4, 'Y'); box(c, size, ink(), .014, rot); w, h = size[1], size[2]; t = size[0] / 2; g = bpy.data.materials.get('lit')
    if not g: g = bpy.data.materials.new('lit'); g.use_nodes = True; p = g.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = srgb('#57e39a'); p.inputs['Emission Color'].default_value = srgb('#57e39a'); p.inputs['Emission Strength'].default_value = .9
    f = lambda y, z, sy, sz, m, k: box(M @ V((-t - k, y, z)), (.004, sy, sz), m, .0015, rot)
    f(0, h * .06, w * .84, h * .66, screen(), .001)
    if bars: [f((i - 3) * w * .085, h * -.10 + b * h * .5, w * .05, h * b, g, .003) for i, b in enumerate((.10, .16, .24, .33, .27, .36, .30))]
def g_treadmill():
    L, W2 = .88, .40; box((0, 0, .115), (2 * L, .80, .10), ink(), .02); box((-.02, 0, .170), (2 * L - .16, .56, .012), mat('belt', '#24272c', .75, 0, .4, 0, 0, .1, 240), .005)
    for s in (-1, 1): box((-.02, s * .34, .175), (2 * L - .10, .105, .03), paint(), .010)
    cyl((-L + .03, -.29, .135), (-L + .03, .29, .135), .034, mat('belt', '#24272c', .75), .004); box((L - .19, 0, .205), (.40, .80, .13), ink(), .045); box((L - .19, 0, .272), (.30, .50, .006), paint(), .003)
    for s in (-1, 1):
        beam((L - .14, s * .40, .10), (L - .30, s * .40, 1.20), .07, paint(), .09, .02); tube([(L - .29, s * .40, 1.14), (L - .33, s * .40, 1.02), (.02, s * .40, .98), (-.08, s * .40, .93)], .022, paint(), .07); grip((.40, s * .40, 1.012), (-.02, s * .40, .972), .028)
        for x in (-L + .1, L - .1): box((x, s * .34, .035), (.12, .07, .07), rubber(), .015)
    box((L - .31, 0, 1.215), (.12, .87, .10), ink(), .035, (0, 14, 0)); display((L - .30, 0, 1.40), (.06, .62, .34), (0, 14, 0)); box((L - .40, 0, 1.165), (.035, .16, .035), mat('stop', '#d1301f', .4, 0, .5, .2), .012)
    return dict(turn_by=-52, tilt=15)
def g_bike():
    fw = V((.47, 0, .30)); lathe([(-.022, .020), (-.022, .05), (-.012, .07), (-.012, .165), (-.022, .185), (-.022, .232), (-.018, .238), (.018, .238), (.022, .232), (.022, .185), (.012, .165), (.012, .07), (.022, .05), (.022, .020)], fw, (0, 1, 0), steel(), 128)
    for s in (-1, 1): lathe([(0, 0), (.012, 0), (.012, .035), (0, .045)], fw + V((0, s * .022, 0)), (0, s, 0), ink(), 64); beam(fw + V((0, s * .055, 0)), (.30, s * .055, .66), .032, paint(), .055)
    b = V((-.06, 0, .33)); beam((-.52, 0, .07), (.62, 0, .07), .08, paint(), .06); beam((-.34, 0, .08), (-.30, 0, .62), .07, paint(), .09); beam((-.31, 0, .52), (.30, 0, .66), .075, paint(), .10); beam((.27, 0, .60), (.33, 0, .92), .07, paint(), .08); beam((-.33, 0, .16), b, .06, paint(), .07); beam(b, (.12, 0, .60), .06, paint(), .07)
    for x in (-.52, .62): cyl((x, -.27, .045), (x, .27, .045), .034, paint(), .006); [cyl((x, s * .27, .045), (x, s * .33, .045), .043, rubber(), .012) for s in (-1, 1)]
    o = lathe([(-.018, 0), (-.018, .115), (-.012, .125), (.012, .125), (.018, .115), (.018, 0)], b + V((0, -.075, 0)), (0, 1, 0), ink(), 128); beam(b + V((.02, -.075, .0)), fw + V((-.02, -.075, 0)), .036, ink(), .15, .017); lathe([(-.018, 0), (-.018, .085), (.018, .085), (.018, 0)], fw + V((0, -.075, 0)), (0, 1, 0), ink(), 96)
    cyl(b + V((0, -.13, 0)), b + V((0, .11, 0)), .018, chrome(), .003)
    for s, g in ((-1, -35), (1, 145)): e = b + deg(g) * .17 + V((0, s * .12, 0)); beam(b + V((0, s * .12, 0)), e, .022, chrome(), .032, .008); cyl(e, e + V((0, s * .035, 0)), .010, chrome(), .001, 24); box(e + V((0, s * .085, 0)), (.10, .095, .026), rubber(), .009)
    cyl((-.305, 0, .60), (-.325, 0, .92), .024, chrome(), .002); box((-.33, 0, .935), (.20, .035, .03), ink(), .008); saddle((-.33, 0, .985)); cyl((.325, 0, .90), (.345, 0, 1.06), .024, chrome(), .002)
    tube([(.56, -.10, 1.17), (.40, -.20, 1.10), (.30, -.20, 1.08), (.33, 0, 1.075), (.30, .20, 1.08), (.40, .20, 1.10), (.56, .10, 1.17)], .0165, ink(), .045); [grip((.40, s * .20, 1.10), (.56, s * .105, 1.168), .022) for s in (-1, 1)]; display((.44, 0, 1.19), (.03, .20, .13), (0, 28, 0), False)
    return dict(turn_by=24, tilt=10)
def saddle(c):
    x, y, z = c; vs = []; prof = [(-.135, .070), (-.12, .088), (-.07, .092), (-.02, .070), (.04, .038), (.10, .024), (.145, .017), (.155, .008)]; up = [(p[0], p[1]) for p in prof] + [(p[0], -p[1]) for p in reversed(prof)]; n = len(up)
    o = mesh('saddle', [(x + a, y + b, z - .022) for a, b in up] + [(x + a, y + b, z + .026 - .03 * abs(a) ** 1.2) for a, b in up], [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]); soften(add(o, pads(), 50), .016, 6, 40)
def g_rower():
    z = .36; beam((-1.22, 0, z - .015), (.62, 0, z + .035), .075, steel(), .075, .008); beam((-1.12, 0, z - .03), (-1.16, 0, .05), .05, paint()); cyl((-1.16, -.22, .035), (-1.16, .22, .035), .026, paint(), .006); [cyl((-1.16, s * .22, .035), (-1.16, s * .27, .035), .032, rubber(), .008) for s in (-1, 1)]
    f = V((.92, 0, .42)); lathe([(-.075, 0), (-.075, .20), (-.06, .262), (-.03, .28), (.03, .28), (.06, .262), (.075, .20), (.075, 0)], f, (0, 1, 0), ink(), 160)
    for s in (-1, 1):
        [lathe([(0, r - .006), (.004, r - .004), (.004, r + .004), (0, r + .006)], f + V((0, s * .074, 0)), (0, s, 0), paint(), 128) for r in (.05, .10, .15, .195)]
        beam((.62, s * .05, z + .04), (.86, s * .085, .20), .035, paint(), .05); beam((.86, s * .085, .24), (1.12, s * .20, .04), .04, paint(), .05); beam((.86, s * .085, .24), (.60, s * .22, .04), .04, paint(), .05); [box((x, s * w, .025), (.09, .06, .05), rubber(), .012) for x, w in ((1.12, .205), (.60, .225))]
    beam((.60, 0, z + .03), (.80, 0, z + .06), .07, paint(), .08); tube([(.76, 0, .66), (.70, 0, .98), (.60, 0, 1.03)], .018, paint(), .06); display((.585, 0, 1.06), (.04, .22, .20), (0, 12, 0), True)
    for s in (-1, 1): box((.40, s * .13, z + .10), (.022, .115, .30), ink(), .010, (0, 42, 0)); box((.385, s * .13, z + .118), (.01, .10, .036), acc(), .004, (0, 42, 0))
    cyl((.44, -.19, z + .02), (.44, .19, z + .02), .014, chrome(), .002)
    rounded((-.38, 0, z + .115), .32, .24, .055, .06, pads()); box((-.38, 0, z + .065), (.16, .12, .05), ink(), .01); wire([(.70, 0, .60), (.14, 0, .60)], .005); grip((.13, -.21, .60), (.13, .21, .60), .017); cyl((.13, -.045, .60), (.13, .045, .60), .021, ink(), .005); beam((.70, 0, z + .05), (.72, 0, .66), .06, paint(), .10)
    return dict(turn_by=24, tilt=14)

# ---------- starting points ----------

def g_gym():
    rack(); o0 = len(kit.ALL); bench(.43, (0, 0))
    for o in kit.ALL[o0:]: o.matrix_world = Matrix.Translation((0, -.38, 0)) @ Matrix.Rotation(rad(90), 4, 'Z') @ o.matrix_world
    o1 = len(kit.ALL); hexbell((0, -.10, .064), (1, .1, 0)); hexbell((.04, .12, .064), (1, -.1, 0))
    for o in kit.ALL[o1:]: o.matrix_world = Matrix.Translation((.98, -.72, 0)) @ Matrix.Rotation(rad(-20), 4, 'Z') @ Matrix.Scale(1.12, 4) @ o.matrix_world
    return dict(turn_by=26, tilt=12)
def g_none():                                                     # a mat with one end still rolled, and a bottle
    teal = mat('mat', '#1b479f', .72, 0, .35, 0, .3, .25, 300); W_, t, L = .62, .011, 1.10; box((-.10, 0, t / 2), (L, W_, t), teal, .004); x0 = L / 2 - .10; r0, turns = .066, 3.2; N = 150; pts = []
    for i in range(N + 1):
        k = i / N; a = -math.pi / 2 + k * turns * 2 * math.pi; r = r0 - k * (turns * .0125); pts.append((x0 + r * math.cos(a), r0 + r * math.sin(a)))
    vs, fs = [], []
    for i, (x, z) in enumerate(pts):
        x1, z1 = pts[min(i + 1, N)]; xp, zp = pts[max(i - 1, 0)]; d = V((x1 - xp, 0, z1 - zp)).normalized(); n = V((-d.z, 0, d.x))
        for s in (0, 1):
            for y in (-W_ / 2, W_ / 2): p = V((x, y, z + .0005)) + n * t * .92 * s; vs.append(p)
    for i in range(N): a, b = i * 4, i * 4 + 4; fs += [(a, b, b + 1, a + 1), (a + 2, a + 3, b + 3, b + 2), (a, a + 2, b + 2, b), (a + 1, b + 1, b + 3, a + 3)]
    fs += [(0, 1, 3, 2), (N * 4, N * 4 + 2, N * 4 + 3, N * 4 + 1)]; add(mesh('roll', vs, fs), teal, 40)
    c = V((-.42, .46, 0)); lathe([(0, 0), (0, .034), (.004, .038), (.15, .038), (.165, .033), (.175, .026), (.19, .026)], c, (0, 0, 1), chrome(), 96); lathe([(.19, .029), (.228, .029), (.235, .024), (.235, 0)], c, (0, 0, 1), ink(), 96); lathe([(.05, .0385), (.115, .0385)], c, (0, 0, 1), acc(), 96)
    return dict(turn_by=26, tilt=24)

ITEMS = {k[2:]: v for k, v in list(globals().items()) if k.startswith('g_')}
if __name__ == '__main__':
    draft = '-d' in sys.argv; names = [a for a in sys.argv[1:] if a != '-d'] or list(ITEMS)
    for n in names:
        t = time.time(); reset(); kit.ALL.clear()
        try: view = ITEMS[n](); shoot(f'{OUT}{n}.png', **view, **(dict(samples=20, size=(210, 175)) if draft else {})); print(n, round(time.time() - t, 1), 's', len(kit.ALL), 'parts', flush=True)
        except Exception as x: import traceback; print('FAILED', n, x, traceback.format_exc()[-600:], flush=True)
