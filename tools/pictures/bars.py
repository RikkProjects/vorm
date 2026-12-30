# The metal parts of the bar picture in full colour: both ends, the shaft, the curl bar and the hub ring.
import sys
from plates import *
def metal(name, color, rough): return mat(name, color, rough, 1.)
def sky(sc):                                                # metal needs something to mirror: dark floor, bright upper half
    n = sc.world.node_tree; b = n.nodes['Background']; g = n.nodes.new('ShaderNodeTexCoord'); s = n.nodes.new('ShaderNodeSeparateXYZ'); r = n.nodes.new('ShaderNodeValToRGB'); m = n.nodes.new('ShaderNodeMapRange')
    m.inputs['From Min'].default_value = -1; m.inputs['From Max'].default_value = 1
    n.links.new(g.outputs['Generated'], s.inputs[0]); n.links.new(s.outputs['Z'], m.inputs[0]); n.links.new(m.outputs[0], r.inputs[0]); n.links.new(r.outputs[0], b.inputs[0]); b.inputs[1].default_value = 1
    e = r.color_ramp.elements; e[0].position = .0; e[0].color = (.05, .055, .065, 1); e[1].position = 1; e[1].color = (.95, .97, 1, 1)
    for p, c in ((.42, (.10, .11, .125, 1)), (.52, (.34, .36, .40, 1)), (.66, (.62, .65, .70, 1))): q = e.new(p); q.color = c
def flange(x, s): return lathe([(0, .0142), (0, .0335), (.0025, .0365), (FLANGE - .003, .0365), (FLANGE, .034), (FLANGE, .024)], (x, 0, Z0), (s, 0, 0), metal('collar', '#c9ced5', .24), 128)
def tip(x, s, L): return lathe([(-.004, .025), (L - .0035, .025), (L - .001, .0240), (L, .0225), (L, .0172), (L - .0022, .016), (L - .0022, 0)], (x, 0, Z0), (s, 0, 0), metal('sleeve', '#d3d8de', .2), 128)
def shaft(a, b):
    out = [cyl((a, 0, Z0), (b, 0, Z0), .0141, metal('grip', '#a4aab3', .44), .0005, 96)]
    for x in (-.455, -.405, .405, .455): out.append(cyl((x - .004, 0, Z0), (x + .004, 0, Z0), .01425, metal('ring', '#e6e9ed', .2), .0002, 96))
    return out
def ez(x1):
    x0 = x1 - EZ_SHAFT; m = (x0 + x1) / 2; half = [(-EZ_SHAFT / 2 - .004, 0), (-.292, 0), (-.212, -.056), (-.122, .004), (-.052, -.036)]; pts = half + [(-a, b) for a, b in reversed(half)]
    return [tube([(m + a, 0, Z0 + b) for a, b in pts], .0141, metal('grip', '#a4aab3', .40), .035)]
PARTS = {
    'far': (lambda: [tip(-NEAR0, -1, SLEEVE)], -NEAR0 - .2), 'near': (lambda: [tip(NEAR0, 1, SLEEVE)], NEAR0 + .2),
    'shaft': (lambda: shaft(-SHAFT / 2, SHAFT / 2) + [flange(-SHAFT / 2, -1), flange(SHAFT / 2, 1)], 0),
    'efar': (lambda: [tip(NEAR0 - 2 * FLANGE - EZ_SHAFT, -1, EZ_SLEEVE)], -.25), 'enear': (lambda: [tip(NEAR0, 1, EZ_SLEEVE)], NEAR0 + .08),
    'eshaft': (lambda: ez(NEAR0 - FLANGE) + [flange(NEAR0 - FLANGE - EZ_SHAFT, -1), flange(NEAR0 - FLANGE, 1)], .25),
    **{f'hub-{k}': ((lambda x=x: [lathe([(-.004, .0252), (.0022, .0252), (.0032, .0272), (.0032, .0455), (.0022, .048), (-.004, .048)], (x, 0, Z0), (1, 0, 0), metal('hub', '#c3c8cf', .26), 128)]), x) for k, x in STATIONS.items()},
}
if __name__ == '__main__':
    path = OUT + 'info.json'; info = json.load(open(path)) if os.path.exists(path) else {}
    for name, (make, x) in PARTS.items():
        if sys.argv[1:] and name not in sys.argv[1:]: continue
        reset(); kit.ALL.clear(); objs = make(); sc = studio(x, 192); sky(sc); at = window(sc, objs); a = save(sc, name, at, info); json.dump(info, open(path, 'w')); print(name, a.shape, flush=True)
