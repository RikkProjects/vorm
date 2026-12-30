# A small studio: materials, shapes and light for the equipment pictures. Units are metres, z is up, the front of everything faces -y.
import bpy, math
from mathutils import Vector as V, Matrix, Quaternion

rad = math.radians
MATS = {}

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear()

def mat(name, color, rough=.5, metal=0., spec=.5, coat=0., sheen=0., grain=0., scale=60.):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; p = n.get('Principled BSDF')
    p.inputs['Base Color'].default_value = srgb(color); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    p.inputs['Specular IOR Level'].default_value = spec; p.inputs['Coat Weight'].default_value = coat; p.inputs['Coat Roughness'].default_value = .15
    p.inputs['Sheen Weight'].default_value = sheen
    if grain:
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 6
        b = n.new('ShaderNodeBump'); b.inputs['Strength'].default_value = grain; b.inputs['Distance'].default_value = .002
        g = n.new('ShaderNodeTexCoord'); L = m.node_tree.links
        L.new(g.outputs['Object'], t.inputs['Vector']); L.new(t.outputs['Fac'], b.inputs['Height']); L.new(b.outputs['Normal'], p.inputs['Normal'])
    MATS[name] = m
    return m

# The palette. Frames are a mid steel grey so they stand out on black and on white.
chrome = lambda: mat('chrome', '#d9dde2', .16, 1.)
steel = lambda: mat('steel', '#b9bec6', .3, 1.)
knurl = lambda: mat('knurl', '#9aa0a8', .42, 1.)
frame = lambda: mat('frame', '#8d949e', .36, .35, .5, .25)
dark = lambda: mat('dark', '#3a3f47', .42, .2, .5, .2)
rubber = lambda: mat('rubber', '#2b2e33', .5, 0, .45)
pads = lambda: mat('pads', '#444a54', .42, 0, .5, .06, .3, .10, 90)
foam = lambda: mat('foam', '#2e3238', .7, 0, .35, 0, .3)
screen = lambda: mat('screen', '#10151d', .12, 0, .6, .6)
COLOURS = {'yellow': '#f1bd13', 'blue': '#1b479f', 'green': '#1d9150', 'grey': '#8b929c', 'red': '#cf2b20', 'black': '#30343a'}
colour = lambda k: mat(f'c-{k}', COLOURS[k], .44, 0, .5, .08)

ALL = []
def add(o, m=None, smooth=35):
    bpy.context.scene.collection.objects.link(o)
    if m: o.data.materials.append(m)
    if o.type == 'MESH':
        for p in o.data.polygons: p.use_smooth = True
        o.data.set_sharp_from_angle(angle=rad(smooth))
    ALL.append(o)
    return o
def mesh(name, verts, faces):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.update(); return bpy.data.objects.new(name, me)
def soften(o, w, seg=4, angle=30):
    b = o.modifiers.new('b', 'BEVEL'); b.width = w; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = rad(angle); b.harden_normals = True
    return o
def turn(axis):                                             # rotation that takes +x to the axis
    return V((1, 0, 0)).rotation_difference(V(axis).normalized()).to_matrix().to_4x4()

# A profile of (distance along the axis, radius) spun around the axis. The base of every round thing.
def lathe(profile, at, axis, m, seg=96, smooth=32):
    vs, fs, k = [], [], len(profile)
    for i in range(seg):
        a = 2 * math.pi * i / seg
        for x, r in profile: vs.append((x, r * math.cos(a), r * math.sin(a)))
    for i in range(seg):
        for j in range(k - 1): fs.append((i * k + j, i * k + j + 1, ((i + 1) % seg) * k + j + 1, ((i + 1) % seg) * k + j))
    o = mesh('lathe', vs, fs); o.matrix_world = Matrix.Translation(V(at)) @ turn(axis)
    return add(o, m, smooth)
def fillet(x0, x1, r, f, seg=4):                            # a round end piece: closed cylinder profile with soft edges
    out = [(x0, 0)]
    for i in range(seg + 1): a = math.pi / 2 * i / seg; out.append((x0 + f - f * math.cos(a), r - f + f * math.sin(a)))
    for i in range(seg + 1): a = math.pi / 2 * i / seg; out.append((x1 - f + f * math.sin(a), r - f + f * math.cos(a)))
    return out + [(x1, 0)]
def cyl(a, b, r, m, f=None, seg=64):
    a, b = V(a), V(b); L = (b - a).length
    return lathe(fillet(0, L, r, min(f if f is not None else r * .12, L * .45, r * .95)), a, b - a, m, seg)

def box(at, size, m, r=.006, rot=(0, 0, 0), seg=4):
    x, y, z = (s / 2 for s in size)
    o = mesh('box', [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)], [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    o.matrix_world = Matrix.Translation(V(at)) @ (Matrix.Rotation(rad(rot[2]), 4, 'Z') @ Matrix.Rotation(rad(rot[1]), 4, 'Y') @ Matrix.Rotation(rad(rot[0]), 4, 'X'))
    return soften(add(o, m), min(r, min(size) * .49), seg)
# A square tube from a to b. w: width across, h: the other way.
def beam(a, b, w, m, h=None, r=.006):
    a, b = V(a), V(b); d = b - a; o = box((0, 0, 0), (d.length, w, h or w), m, r)
    up = V((0, 0, 1)) if abs(d.normalized().z) < .98 else V((0, 1, 0)); x = d.normalized(); y = up.cross(x).normalized(); z = x.cross(y)
    o.matrix_world = Matrix.Translation((a + b) / 2) @ Matrix((x, y, z)).transposed().to_4x4()
    return o

# A bent round tube through the points, with rounded corners.
def bend(points, R, seg=10, closed=False):
    P = [V(p) for p in points]
    if R <= 0: return P
    out = [] if closed else [P[0]]
    for i in (range(len(P)) if closed else range(1, len(P) - 1)):
        a, b, c = P[i - 1], P[i], P[(i + 1) % len(P)]; u, v = (a - b).normalized(), (c - b).normalized(); ang = u.angle(v)
        if ang > math.pi - .01: out.append(b); continue
        t = min(R / math.tan(ang / 2), (a - b).length * .49, (c - b).length * .49); r = t * math.tan(ang / 2)
        cen = b + (u + v).normalized() * (r / math.sin(ang / 2)); s, e = b + u * t - cen, b + v * t - cen
        s, e = s.normalized(), e.normalized()
        for k in range(seg + 1): out.append(cen + s.slerp(e, k / seg) * r)
    return out if closed else out + [P[-1]]
def tube(points, r, m, R=.05, closed=False, res=10):
    c = bpy.data.curves.new('tube', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = res; c.use_fill_caps = True
    P = bend(points, R, closed=closed); s = c.splines.new('POLY'); s.points.add(len(P) - 1); s.use_cyclic_u = closed
    for q, p in zip(s.points, P): q.co = (*p, 1)
    s.use_smooth = True
    return add(bpy.data.objects.new('tube', c), m)

# A cushion: a box with big soft edges and a slightly puffed top.
def pad(at, size, m=None, rot=(0, 0, 0), r=None):
    o = box(at, size, m or pads(), r or min(size) * .42, rot, 6)
    return o
def rounded(at, w, l, h, corner, m, rot=(0, 0, 0), f=None):  # a flat cushion with rounded corners seen from above
    vs = []
    for cx, cy, a0 in ((w / 2 - corner, l / 2 - corner, 0), (-w / 2 + corner, l / 2 - corner, 90), (-w / 2 + corner, -l / 2 + corner, 180), (w / 2 - corner, -l / 2 + corner, 270)):
        for k in range(9): a = rad(a0 + 90 * k / 8); vs.append((cx + corner * math.cos(a), cy + corner * math.sin(a)))
    n = len(vs); o = mesh('round', [(x, y, -h / 2) for x, y in vs] + [(x, y, h / 2) for x, y in vs], [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)])
    o.matrix_world = Matrix.Translation(V(at)) @ (Matrix.Rotation(rad(rot[2]), 4, 'Z') @ Matrix.Rotation(rad(rot[1]), 4, 'Y') @ Matrix.Rotation(rad(rot[0]), 4, 'X'))
    return soften(add(o, m, 50), f or h * .42, 6, 50)

# ---------- weights ----------

THICK = {25: .09, 20: .075, 15: .06, 10: .043, 5: .028}
# A bumper plate: flat rim, a shallow dish, a raised hub with a steel ring. x is the outer face, the plate goes inwards from there.
def plate(at, axis, kg, col, R=.225):
    t = THICK[kg]; d = min(.010, t * .22); s = R / .225
    face = [(0, .0252), (0, .072 * s), (-d * .35, .080 * s), (-d, .092 * s), (-d, .168 * s), (-d * .35, .180 * s), (0, .188 * s), (0, R - .008)]
    edge = [(-.008 + .008 * math.cos(a), R - .008 + .008 * math.sin(a)) for a in (rad(22), rad(45), rad(68), rad(90))]
    half = face + edge; other = [(-t - x, r) for x, r in reversed(half)]
    lathe(half + other, at, axis, colour(col), 128, 28)
    ax = V(axis).normalized()
    for side, o in ((1, V(at)), (-1, V(at) - ax * t)): lathe([(-.004, .0252), (.0025, .0252), (.0035, .0275), (.0035, .046), (.0025, .049), (-.004, .049)], o, ax * side, chrome(), 96)
def small(at, axis, r, t, col):                             # iron or change plates
    lathe([(0, .0252), (0, r - .006), (-.0018, r - .0018), (-.006, r), (-t + .006, r), (-t + .0018, r - .0018), (-t, r - .006), (-t, .0252)], at, axis, colour(col), 96, 28)

def sleeve(at, axis, L=.415):                               # shoulder, sleeve and end cap, going outwards from at
    lathe([(0, .0142), (0, .034), (.003, .0375), (.022, .0375), (.026, .034), (.026, .025), (L - .004, .025), (L, .0215), (L, .017), (L - .003, .0155), (L - .003, 0)], at, axis, chrome(), 96)
def barbell(at=(0, 0, 0), axis=(1, 0, 0), side=((20, 'blue'), (15, 'yellow')), shaft=1.31, L=.415):
    ax, c = V(axis).normalized(), V(at)
    cyl(c - ax * (shaft / 2 + .01), c + ax * (shaft / 2 + .01), .0142, knurl(), .001)
    for s in (1, -1):
        base = c + ax * s * shaft / 2; sleeve(base, ax * s, L); x = .026
        for kg, col in side: x += THICK[kg]; plate(base + ax * s * x, ax * s, kg, col); x += .0015

# ---------- light, camera, picture ----------

def look(o, target): o.rotation_euler = (V(target) - o.location).to_track_quat('-Z', 'Y').to_euler()
def area(at, target, size, power, sy=None, tint=(1, 1, 1), shadow=True):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = power; l.size = size; l.color = tint; l.use_shadow = shadow
    if sy: l.shape = 'RECTANGLE'; l.size_y = sy
    o = bpy.data.objects.new('l', l); o.location = at; bpy.context.scene.collection.objects.link(o); look(o, target); return o

def bounds():
    dg = bpy.context.evaluated_depsgraph_get(); pts = []
    for o in ALL:
        e = o.evaluated_get(dg); me = e.to_mesh(); M = o.matrix_world
        pts += [M @ v.co for v in me.vertices]; e.to_mesh_clear()
    return pts

def shoot(path, turn_by=32, tilt=14, size=(420, 350), samples=40, fill=.95, zoom=1., lens=75, shift=(0, 0), ground=True):
    sc = bpy.context.scene; bpy.context.view_layer.update()
    pts = bounds(); lo, hi = [V((f(p[i] for p in pts) for i in range(3))) for f in (min, max)]; mid = (lo + hi) / 2; big = max((p - mid).length for p in pts)
    # everything is lit as if it were one metre in radius
    k = 1 / big
    root = bpy.data.objects.new('root', None); sc.collection.objects.link(root)
    for o in ALL: o.parent = root
    root.scale = (k, k, k); root.location = V((-mid.x * k, -mid.y * k, -lo.z * k)); bpy.context.view_layer.update()
    pts = [V((p.x * k - mid.x * k, p.y * k - mid.y * k, p.z * k - lo.z * k)) for p in pts]
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = lens; cam.data.sensor_width = 36
    a, e = rad(turn_by), rad(tilt); d = V((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    q = (-d).to_track_quat('-Z', 'Y'); inv = q.inverted(); W, H = size; asp = H / W; half = 18 / lens
    # frame the object: move the camera until it fills the picture both ways
    c, dist = V((0, 0, (hi.z - lo.z) * k / 2)), 8.
    for _ in range(12):
        pos = c + d * dist; loc = [inv @ (p - pos) for p in pts]; xs = [p.x / -p.z for p in loc]; ys = [p.y / -p.z for p in loc]
        cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2; need = max((max(xs) - min(xs)) / 2 / half, (max(ys) - min(ys)) / 2 / (half * asp)) / fill
        c = c + q @ V((cx * dist, cy * dist, 0)); dist *= need
    c = c + q @ V((-shift[0] * half * dist, -shift[1] * half * dist, 0)); cam.location = c + d * dist / zoom; cam.rotation_euler = q.to_euler()
    right = q @ V((1, 0, 0)); back = V((-d.x, -d.y, 0)).normalized(); top = V((0, 0, (hi.z - lo.z) * k)); m = V((0, 0, top.z * .45))
    f = -back                                                        # towards the camera is +back
    area(m - right * 2.4 + back * 2.6 + V((0, 0, 3.2)), m, 2.2, 205)                                  # key, from the upper left
    area(m + right * 3.0 + back * 2.2 + V((0, 0, 1.5)), m, 2.2, 58)                                   # fill
    area(m + right * 2.4 - back * 2.6 + V((0, 0, 1.8)), m, .8, 100, 2.6, shadow=False)                # rims, so dark shapes keep an edge
    area(m - right * 2.8 - back * 2.4 + V((0, 0, 1.4)), m, .8, 80, 2.6, shadow=False)
    area(m + V((0, 0, 4.2)), m, 3.0, 45)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; n = w.node_tree; bg = n.nodes['Background']; g, sp, rp, mr = (n.nodes.new(k) for k in ('ShaderNodeTexCoord', 'ShaderNodeSeparateXYZ', 'ShaderNodeValToRGB', 'ShaderNodeMapRange'))
    mr.inputs['From Min'].default_value = -1; mr.inputs['From Max'].default_value = 1; n.links.new(g.outputs['Generated'], sp.inputs[0]); n.links.new(sp.outputs['Z'], mr.inputs[0]); n.links.new(mr.outputs[0], rp.inputs[0]); n.links.new(rp.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .5
    el = rp.color_ramp.elements; el[0].position = 0; el[0].color = (.05, .055, .065, 1); el[1].position = 1; el[1].color = (.80, .83, .88, 1)   # metal needs something to mirror
    for pos, col in ((.42, (.10, .11, .125, 1)), (.52, (.30, .32, .36, 1)), (.66, (.52, .55, .60, 1))): q_ = el.new(pos); q_.color = col
    if ground:
        bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, -.001)); bpy.context.object.is_shadow_catcher = True
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples; sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = .02
    sc.cycles.max_bounces = 6; sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False
    try: sc.cycles.use_denoising = True; sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception as x: print('no denoiser', x)
    sc.render.film_transparent = True; sc.render.resolution_x, sc.render.resolution_y = W * 2, H * 2; sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'; sc.view_settings.exposure = -.42; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    sc.render.filepath = path; bpy.ops.render.render(write_still=True)
