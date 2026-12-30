# Plates seen straight on, for the plate picker.
import sys
from plates import *
from bars import metal, sky
N = 240
def front(sc, R):
    c = sc.camera; c.matrix_world = Matrix.Translation(V((4, 0, Z0))) @ V((-1, 0, 0)).to_track_quat('-Z', 'Y').to_matrix().to_4x4(); c.data.type = 'ORTHO'; c.data.ortho_scale = 2 * R * 1.012; c.data.shift_x = c.data.shift_y = 0
    sc.render.resolution_x = sc.render.resolution_y = N; sc.render.use_border = False; sc.render.use_crop_to_border = False
    for o in [o for o in bpy.data.objects if o.type == 'LIGHT']: bpy.data.objects.remove(o)
    m = V((0, 0, Z0)); area(m + V((2.6, -2.2, 2.6)), m, 2.0, 150); area(m + V((3.2, 2.4, -.4)), m, 2.4, 40); area(m + V((1.0, .3, 3.4)), m, 2.0, 60)
if __name__ == '__main__':
    path = OUT + 'info.json'; info = json.load(open(path))
    for name, g in (('b-face', 'b20'), ('i-face', 'i20'), ('s-face', 's2_5')):
        o, n, x = one_plate(g, 'n1'); o.location.x = 0; n.location.x -= x; R = GEO[g][0] / 200; m = white(); o.data.materials.append(m); n.data.materials.append(m); sc = studio(0, 192); front(sc, R); save(sc, name + '-l', (0, 0), info)
        s = shine(*((.36, .5, .1) if g[0] != 'i' else (.33, .5, .2))); o.data.materials[0] = s; n.data.materials[0] = s; save(sc, name + '-s', (0, 0), info); print(name, flush=True)
    reset(); kit.ALL.clear(); lathe([(-.004, .0252), (.0022, .0252), (.0032, .0272), (.0032, .0455), (.0022, .048), (-.004, .048)], (0, 0, Z0), (1, 0, 0), metal('hub', '#c3c8cf', .26), 128); sc = studio(0, 192); sky(sc); front(sc, .225); save(sc, 'hub-face', (0, 0), info); json.dump(info, open(path, 'w')); print('hub-face')
