# Turns the renders into the app's pictures: fades the floor shadow before the edge, a touch of contrast, then small WebP files.
import sys, os, numpy as np; from PIL import Image, ImageEnhance
HERE = os.path.dirname(os.path.abspath(__file__)); src, out = os.path.join(HERE, 'work', 'gear', ''), os.path.join(HERE, '..', '..', 'img', 'gear'); os.makedirs(out, exist_ok=True); names = sys.argv[1:] or [f[:-4] for f in sorted(os.listdir(src)) if f.endswith('.png')]; total = 0
for n in names:
    a = np.asarray(Image.open(f'{src}{n}.png').convert('RGBA')).astype(np.float32) / 255; h, w = a.shape[:2]; rgb, al = a[..., :3], a[..., 3]
    y, x = np.mgrid[0:h, 0:w]; e = np.minimum(np.minimum(x, w - 1 - x) / w, np.minimum(y, h - 1 - y) / h) / .13; edge = np.clip(e, 0, 1); edge = edge * edge * (3 - 2 * edge)
    solid = np.clip((rgb.max(-1) * al - .012) / .03, 0, 1); solid = np.maximum(solid, np.clip((al - .93) / .05, 0, 1)); al = al * (solid + (1 - solid) * edge)
    g = rgb.mean(-1, keepdims=True); rgb = g + (rgb - g) * 1.14; rgb = np.clip(rgb, 0, 1); rgb = rgb + (rgb * rgb * (3 - 2 * rgb) - rgb) * .28
    im = Image.fromarray((np.dstack([np.clip(rgb, 0, 1), al]) * 255).round().astype(np.uint8), 'RGBA'); p = im.convert('RGBa').resize((390, 325), Image.LANCZOS).convert('RGBA'); f = f'{out}/{n}.webp'; p.save(f, 'WEBP', quality=80, alpha_quality=100, method=6); total += os.path.getsize(f)
print(len(names), 'pictures', total // 1024, 'KB')
