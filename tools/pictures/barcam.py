# The camera of the bar picture, shared by the renders and the app. World: the bar runs along x, z is up, metres.
import math, json
import numpy as np
W, H, UP = 361, 150, 3                      # picture in app pixels, and how many image pixels one of them gets
Z0 = .225                                   # height of the bar: half a plate
SHAFT, FLANGE, SLEEVE = 1.31, .026, .415    # between the collars, collar, room for plates
EZ_SHAFT, EZ_SLEEVE = .80, .17
NEAR0 = SHAFT / 2 + FLANGE                  # where the first plate starts on the near end
# Where each picture of a plate is taken: the x of its right-hand face. In the app a plate is drawn from the nearest one.
STATIONS = {'n0': NEAR0 + .065, 'n1': NEAR0 + .165, 'n2': NEAR0 + .275, 'f': -NEAR0 - .10, 'e': NEAR0 - FLANGE * 2 - EZ_SHAFT - .05}
PHI, CY, DZ = 36, 1.55, .31
def make(margin=13, top=5):
    cx = .85 + CY * math.tan(math.radians(PHI)); C = np.array([cx, -CY, Z0 + DZ]); T = np.array([.3, 0, .2])
    f = T - C; f /= np.linalg.norm(f); r = np.cross(f, [0, 0, 1]); r /= np.linalg.norm(r); u = np.cross(r, f); R = np.array([r, u, f])
    q = lambda p: (lambda v: np.array([v[0] / v[2], -v[1] / v[2]]))(R @ (np.asarray(p, float) - C))
    circ = lambda x, rad: [q((x, rad * math.cos(a), Z0 + rad * math.sin(a))) for a in np.linspace(0, 2 * math.pi, 181)]
    end = NEAR0 + SLEEVE; pts = np.array(circ(-NEAR0, .225) + circ(-NEAR0 - .3, .225) + circ(NEAR0, .225) + circ(NEAR0 + .30, .225) + circ(end, .025) + circ(-end, .025))
    lo, hi = pts.min(0), pts.max(0); F = (W - 2 * margin) / (hi[0] - lo[0])
    return dict(C=C, R=R, F=F, px=margin - lo[0] * F, py=top - lo[1] * F, size=(hi - lo) * F)
CAM = make()
def P(p): v = CAM['R'] @ (np.asarray(p, float) - CAM['C']); return np.array([CAM['px'] + CAM['F'] * v[0] / v[2], CAM['py'] - CAM['F'] * v[1] / v[2]])
def ring(x, r, n=181): return np.array([P((x, r * math.cos(a), Z0 + r * math.sin(a))) for a in np.linspace(0, 2 * math.pi, n)])
if __name__ == '__main__':
    print('content size', CAM['size'].round(1), 'F', round(CAM['F'], 1), 'pp', round(CAM['px'], 1), round(CAM['py'], 1))
    n = ring(NEAR0 + .075, .225); fa = ring(-NEAR0, .225); print('near', np.ptp(n, 0).round(1), 'far', np.ptp(fa, 0).round(1), 'near bottom', n[:, 1].max().round(1), 'far top', fa[:, 1].min().round(1), 'near top', n[:, 1].min().round(1))
