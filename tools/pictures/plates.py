# Renders every part of the bar picture on its own: plates in white (light only) and in black (shine only), hub ring, bars.
import sys, time, json, os
from kit import *
import kit, numpy as np
from barcam import CAM, W, H, UP, Z0, SHAFT, FLANGE, SLEEVE, EZ_SHAFT, EZ_SLEEVE, NEAR0, STATIONS
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'work', 'bar', ''); os.makedirs(OUT, exist_ok=True)
BUMPER = {25: (45, 9), 20: (45, 7.5), 15: (45, 6), 10: (45, 4.1), 5: (45, 2.4)}
IRON = {25: (45, 5.2), 20: (45, 4.2), 15: (40, 3.8), 10: (33, 3.4), 5: (26, 2.8)}
SMALL = {2.5: (21, 2.4), 1.25: (17, 1.9), 1: (16, 1.8), .5: (13.5, 1.6)}
GEO = {**{f'b{k}': (*v, 'bumper') for k, v in BUMPER.items()}, **{f'i{k}': (*v, 'iron') for k, v in IRON.items()}, **{f's{k}'.replace('.', '_'): (*v, 'small') for k, v in SMALL.items()}}

def side(kind, R, t):                                       # half profile, hub to rim: (depth, radius)
    if kind == 'bumper':
        d = min(.006, t * .2); s = R / .225
        return [(0, .0252), (0, .083 * s), (-d * .25, .090 * s), (-d * .75, .098 * s), (-d, .106 * s), (-d, .156 * s), (-d * .75, .164 * s), (-d * .25, .172 * s), (0, .180 * s)]
    if kind == 'iron':
        d = t * .30
        return [(0, .0252), (0, .056), (-.002, .0595), (-d * .85, .067), (-d, .072), (-d, R - .040), (-d * .85, R - .036), (-.002, R - .026), (0, R - .022)]
    d = t * .13
    return [(0, .0252), (0, .040), (-d, .046), (-d, R - .020), (0, R - .014)]
def profile(kind, R, t):
    f = min(.0085 if kind == 'bumper' else .005, t * .3); face = side(kind, R, t) + [(0, R - f)]
    edge = [(-f + f * math.cos(a), R - f + f * math.sin(a)) for a in (rad(15), rad(30), rad(45), rad(60), rad(75), rad(90))]
    half = face + edge; return half + [(-t - x, r) for x, r in reversed(half)]

def white():
    m = bpy.data.materials.new('white'); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (.8, .8, .8, 1); p.inputs['Roughness'].default_value = 1; p.inputs['Specular IOR Level'].default_value = 0; return m
def shine(rough=.4, spec=.5, coat=.12):
    m = bpy.data.materials.new('shine'); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (0, 0, 0, 1); p.inputs['Roughness'].default_value = rough; p.inputs['Specular IOR Level'].default_value = spec; p.inputs['Coat Weight'].default_value = coat; p.inputs['Coat Roughness'].default_value = .2; return m

def studio(x, samples=128):
    sc = bpy.context.scene; C, R = CAM['C'], CAM['R']
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    r, u, f = (V(v) for v in R); cam.matrix_world = Matrix.Translation(V(C)) @ Matrix((r, u, -f)).transposed().to_4x4()
    cam.data.sensor_fit = 'HORIZONTAL'; cam.data.sensor_width = 36; cam.data.lens = CAM['F'] / W * 36; cam.data.clip_start = .05
    cam.data.shift_x = (W / 2 - CAM['px']) / W; cam.data.shift_y = (CAM['py'] - H / 2) / W
    # The lights go where the part goes, so both ends of the bar get the same light.
    m = V((x, 0, Z0)); d = V((.62, -.78, 0)); rt = V((.78, .62, 0))
    area(m - rt * 2.4 + d * 2.6 + V((0, 0, 3.2)), m, 2.4, 140)
    area(m + V((3.2, -1.7, 1.5)), m, 2.2, 130)
    area(m + rt * 2.4 - d * 2.6 + V((0, 0, 1.8)), m, .8, 90, 2.6)
    area(m - rt * 3.4 - d * 1.2 + V((0, 0, 1.2)), m, 1.4, 60 if x > .4 else 12, 2.6)      # the far end shows its left side to this one
    area(m + V((0, 0, 4.2)), m, 3.0, 60)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (.66, .69, .74, 1); b.inputs[1].default_value = .3
    sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = .012; sc.cycles.use_denoising = True; sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    sc.cycles.max_bounces = 6; sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False
    sc.render.film_transparent = True; sc.render.resolution_x, sc.render.resolution_y = W * UP, H * UP; sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.color_depth = '16'
    return sc

def window(sc, objs):                                       # render only the box around these objects
    from bpy_extras.object_utils import world_to_camera_view as w2c
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); xs, ys = [], []
    for o in objs:
        me = o.evaluated_get(dg).to_mesh()
        for v in me.vertices: c = w2c(sc, sc.camera, o.matrix_world @ v.co); xs.append(c.x * W * UP); ys.append((1 - c.y) * H * UP)
    x0, x1, y0, y1 = max(0, math.floor(min(xs)) - 2), min(W * UP, math.ceil(max(xs)) + 2), max(0, math.floor(min(ys)) - 2), min(H * UP, math.ceil(max(ys)) + 2)
    s = sc.render; s.use_border = True; s.use_crop_to_border = True; s.border_min_x, s.border_max_x = x0 / (W * UP), x1 / (W * UP); s.border_min_y, s.border_max_y = 1 - y1 / (H * UP), 1 - y0 / (H * UP)
    return x0, y0
def save(sc, name, at, info):
    tmp = OUT + 'tmp.exr'; sc.render.filepath = tmp; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(tmp, check_existing=False); a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(im.size[1], im.size[0], 4)[::-1].copy(); bpy.data.images.remove(im)
    np.savez_compressed(f'{OUT}{name}.npz', a=a); info[name] = dict(x=at[0], y=at[1], w=a.shape[1], h=a.shape[0]); return a

def ghost(o): o.visible_camera = False
def one_plate(g, st):
    reset(); kit.ALL.clear(); d, t, kind = GEO[g]; R, t, x = d / 200, t / 100, STATIONS[st]
    o = lathe(profile(kind, R, t), (x, 0, Z0), (1, 0, 0), None, 192, 26); n = lathe(profile(kind, R, .04), (x - t - .0012, 0, Z0), (1, 0, 0), None, 96, 26); ghost(n)
    return o, n, x
def main():
    path = OUT + 'info.json'; info = json.load(open(path)) if os.path.exists(path) else {}
    want = sys.argv[1:]
    for g in GEO:
        for st in STATIONS:
            name = f'{g}-{st}'
            if (want and not any(w in name for w in want)) or (not want and name + '-l' in info): continue
            t0 = time.time(); o, n, x = one_plate(g, st); m = white(); o.data.materials.append(m); n.data.materials.append(m); sc = studio(x); at = window(sc, [o]); save(sc, name + '-l', at, info)
            s = shine(*((.36, .5, .1) if g[0] != 'i' else (.33, .5, .2))); o.data.materials[0] = s; n.data.materials[0] = s; save(sc, name + '-s', at, info); info[name] = dict(R=GEO[g][0] / 200, t=GEO[g][1] / 100, x=x)
            json.dump(info, open(path, 'w')); print(name, round(time.time() - t0, 1), flush=True)
if __name__ == '__main__': main()
