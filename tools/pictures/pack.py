# Packs the renders into a few small pictures plus js/bar-parts.js. Run it last.
import json, sys, os, numpy as np; from PIL import Image; from scipy import ndimage
from barcam import CAM, W, H, UP
HERE = os.path.dirname(os.path.abspath(__file__)); B = os.path.join(HERE, 'work', 'bar', ''); app = os.path.join(HERE, '..', '..'); info = json.load(open(B + 'info.json')); TOP = 1.2; os.makedirs(app + '/img', exist_ok=True)
enc = lambda v: np.where(v <= .0031308, v * 12.92, 1.055 * np.clip(v, 0, None) ** (1 / 2.4) - .055)
def spread(rgb, a):                                         # give see-through pixels the colour next to them, so edges stay clean
    i = ndimage.distance_transform_edt(a <= .02, return_distances=False, return_indices=True); return rgb[i[0], i[1]]
def cut(a):
    ys, xs = np.where(a > .004); return max(0, ys.min() - 1), ys.max() + 2, max(0, xs.min() - 1), xs.max() + 2
def load(n): a = np.load(f'{B}{n}.npz')['a']; al = np.clip(a[..., 3], 0, 1); return a[..., :3] / np.where(al > 1e-3, al, 1)[..., None], al
def soft(L): return np.where(L < .92, L, .92 + (TOP - .92) * np.tanh((L - .92) / (TOP - .92) * .55))      # keeps bright yellow from turning lemon
sheets, parts = {}, {}
def put(s, name, layers, at): sheets.setdefault(s, []).append((name, layers, at))
for n in info:
    if n.endswith('-l'):
        k = n[:-2]; rgb, al = load(n); sh, _ = load(k + '-s'); y0, y1, x0, x1 = cut(al); L = enc(soft(rgb.mean(-1) / .8) / TOP); S = sh.mean(-1); m = .10; S = (enc(m + S) - enc(np.array(m))) / (1 - enc(np.array(m)))
        put({'b': 'bumper', 'i': 'iron', 's': 'small'}[k[0]], k, (spread(L[..., None], al)[y0:y1, x0:x1, 0], spread(S[..., None], al)[y0:y1, x0:x1, 0], al[y0:y1, x0:x1]), (info[n]['x'] + x0, info[n]['y'] + y0))
    elif 'w' in info[n] and not n.endswith('-s'):
        rgb, al = load(n); y0, y1, x0, x1 = cut(al); put('steel', n, (spread(enc(np.clip(rgb, 0, 1)), al)[y0:y1, x0:x1], None, al[y0:y1, x0:x1]), (info[n]['x'] + x0, info[n]['y'] + y0))
u8 = lambda v: (np.clip(v, 0, 1) * 255).round().astype(np.uint8); total = 0
for s, items in sheets.items():
    items.sort(key=lambda i: -i[1][2].shape[0]); area = sum((i[1][2].shape[0] + 2) * (i[1][2].shape[1] + 2) for i in items); width = max(int(area ** .5 * 1.06), max(i[1][2].shape[1] + 2 for i in items)); x = y = row = 0; where = {}
    for n, l, at in items:
        h, w = l[2].shape
        if x + w + 2 > width: x, y, row = 0, y + row, 0
        where[n] = (x + 1, y + 1); parts[n] = [x + 1, y + 1, w, h, *map(int, at)]; x += w + 2; row = max(row, h + 2)
    hh = y + row; A = np.zeros((hh, width)); C = np.zeros((hh, width, 3)); S = np.zeros((hh, width))
    for n, l, at in items:
        x, y = where[n]; h, w = l[2].shape; A[y:y + h, x:x + w] = l[2]; C[y:y + h, x:x + w] = l[0] if l[0].ndim == 3 else l[0][..., None]
        if l[1] is not None: S[y:y + h, x:x + w] = l[1]
    out = [(f'{s}-light' if s != 'steel' else s, Image.fromarray(np.dstack([u8(C), u8(A)]), 'RGBA'), dict(quality=86, alpha_quality=92))] + ([(f'{s}-shine', Image.fromarray(u8(S)).convert('RGB'), dict(quality=82))] if s != 'steel' else [])
    for n, im, q in out: p = f'{app}/img/{n}.webp'; im.save(p, 'WEBP', method=6, **q); total += os.path.getsize(p); print(n, im.size, os.path.getsize(p) // 1024, 'KB')
print('all', total // 1024, 'KB')
from barcam import *
r6 = lambda v: round(float(v), 6)
js = f'''// Where every part of the bar pictures sits, and the camera they were taken with. Made by tools/pictures/pack.py, not by hand.
export const CAM = {{ w: {W}, h: {H}, up: {UP}, c: {json.dumps([r6(v) for v in CAM['C']])}, r: {json.dumps([r6(v) for v in CAM['R'].flatten()])}, f: {r6(CAM['F'])}, x: {r6(CAM['px'])}, y: {r6(CAM['py'])} }};
// Metres along the bar: where the plates start, how much room there is, and where each picture of a plate was taken.
export const BARS = {{ bar: {{ near: {r6(NEAR0)}, far: {r6(-NEAR0)}, room: {SLEEVE} }}, ez: {{ near: {r6(NEAR0)}, far: {r6(NEAR0 - 2 * FLANGE - EZ_SHAFT)}, room: {EZ_SLEEVE} }} }};
export const TAKEN = {json.dumps({k: r6(v) for k, v in STATIONS.items()})};
// name: x and y in the sheet, width, height, x and y in the picture
export const PARTS = {{
''' + ''.join(f"  '{n}': {json.dumps(p)},\n" for n, p in sorted(parts.items())) + '};\n'
open(app + '/js/bar-parts.js', 'w').write(js)
