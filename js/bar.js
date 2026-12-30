// The loaded bar. Its parts are pictures rendered from 3D models (tools/pictures); this puts them together on a
// canvas for any set of plates, with the same camera they were taken with.
import { html, useEffect, useLayoutEffect, useRef } from '../vendor/preact-htm.js';
import { COLOURS, colourOf, plateSize } from './gear.js';
import { tr, fmt } from './i18n.js';
import { useStore } from './store.js';
import { CAM, BARS, TAKEN, PARTS } from './bar-parts.js';

/* ---------- the pictures ---------- */

// Everything on screen that shows a bar or a plate. All of it is painted again when a picture arrives.
const shown = new Set(), sheets = {};
const repaint = () => shown.forEach(paint => paint());
function sheet(name) {
  if (!sheets[name]) {
    const img = new Image(), s = sheets[name] = { img, ready: false };
    img.onload = () => { s.ready = true; repaint(); };
    img.src = new URL(`../img/${name}.webp`, import.meta.url).href;
  }
  return sheets[name].ready ? sheets[name].img : null;
}
document.fonts?.load('700 20px Archivo').then(repaint, () => {});

// A plate in its colour: light times colour, then the shine on top, cut out along the edge of the plate.
const SETS = { b: 'bumper', i: 'iron', s: 'small' }, tinted = new Map();
const lift = hex => `rgb(${[1, 3, 5].map(i => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * 1.085))).join()})`;
function tint(part, colour) {
  const key = part + colour;
  if (tinted.has(key)) return tinted.get(key);
  const set = SETS[part[0]], light = sheet(`${set}-light`), shine = sheet(`${set}-shine`);
  if (!light || !shine) return null;
  const [sx, sy, w, h] = PARTS[part], c = document.createElement('canvas'), g = (c.width = w, c.height = h, c.getContext('2d'));
  const put = (img, how) => { g.globalCompositeOperation = how; g.drawImage(img, sx, sy, w, h, 0, 0, w, h); };
  put(light, 'copy');
  g.globalCompositeOperation = 'multiply'; g.fillStyle = lift(COLOURS[colour].mid); g.fillRect(0, 0, w, h);
  put(shine, 'screen'); put(light, 'destination-in');
  tinted.set(key, c);
  return c;
}

// Which model a plate uses. Bumper plates and iron plates share the small ones.
const modelOf = (kg, gear) => `${kg < 5 ? 's' : gear?.bumper === false ? 'i' : 'b'}${String(kg).replace('.', '_')}`;

/* ---------- the camera ---------- */

const { w: W, h: H, up: UP, c: C, r: R } = CAM, Z = 0.225;        // the bar lies half a plate above the floor
const see = (x, y, z) => { const a = x - C[0], b = y - C[1], d = z - C[2], deep = R[6] * a + R[7] * b + R[8] * d; return [CAM.x + CAM.f * (R[0] * a + R[1] * b + R[2] * d) / deep, CAM.y - CAM.f * (R[3] * a + R[4] * b + R[5] * d) / deep]; };
const ring = (x, r, n = 24) => Array.from({ length: n }, (_, i) => see(x, r * Math.cos(2 * Math.PI * i / n), Z + r * Math.sin(2 * Math.PI * i / n)));

// The move that brings the points p closest to the points q.
function fit(p, q) {
  const n = p.length, mid = (l, k) => l.reduce((s, v) => s + v[k], 0) / n, px = mid(p, 0), py = mid(p, 1), qx = mid(q, 0), qy = mid(q, 1);
  let xx = 0, xy = 0, yy = 0, xu = 0, yu = 0, xv = 0, yv = 0;
  p.forEach((v, i) => { const x = v[0] - px, y = v[1] - py, a = q[i][0] - qx, b = q[i][1] - qy; xx += x * x; xy += x * y; yy += y * y; xu += x * a; yu += y * a; xv += x * b; yv += y * b; });
  const D = xx * yy - xy * xy, a = (xu * yy - yu * xy) / D, c = (yu * xx - xu * xy) / D, b = (xv * yy - yv * xy) / D, d = (yv * xx - xv * xy) / D;
  return [a, b, c, d, qx - a * px - c * py, qy - b * px - d * py];
}
// The outline around a set of points.
function hull(points) {
  const s = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = l => l.reduce((out, p) => { while (out.length > 1 && turn(out.at(-2), out.at(-1), p) <= 0) out.pop(); out.push(p); return out; }, []).slice(0, -1);
  return [...half(s), ...half(s.reverse())];
}

/* ---------- painting ---------- */

const GAP = 0.0012;
// Scale and shift, so that a full bar stays inside the picture. The curl bar is shorter and is shown a little larger.
const VIEW = { bar: [0.944, 2.7, 0.4], ez: [1.08, -26, -4] };

// items: [{ g, kg, colour, r, t, at, seen }]. at: metres from the collar to the outer face.
function draw(g, k, kind, items) {
  const bar = BARS[kind], curl = kind === 'ez', steel = sheet('steel'), [zoom, left, top] = VIEW[kind], home = () => g.setTransform(k * zoom, 0, 0, k * zoom, k * left, k * top);
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, g.canvas.width, g.canvas.height);
  const near = p => bar.near + p.at, far = p => bar.far - p.at + p.t;
  const picture = (img, name, [sx, sy] = PARTS[name]) => { const [, , w, h, x, y] = PARTS[name]; g.drawImage(img, sx, sy, w, h, x / UP, y / UP, w / UP, h / UP); };
  const part = name => { if (steel) { home(); picture(steel, name); } };
  const move = (x, r, t, name) => g.transform(...fit([...ring(TAKEN[name], r), ...ring(TAKEN[name] - t, r)], [...ring(x, r), ...ring(x - t, r)]));

  // Soft shadows on the floor, under each end.
  const floor = (x0, x1, r) => {
    const [ox, oy] = see((x0 + x1) / 2, 0, 0), [ax, ay] = see((x0 + x1) / 2 + 0.1, 0, 0), [bx, by] = see((x0 + x1) / 2, 0.1, 0), touch = r > 0.2;
    for (const [grow, wide, dark] of touch ? [[0.10, 0.24, 0.20], [0.025, 0.075, 0.42]] : [[0.10, 0.20, 0.12]]) {
      home(); g.transform((ax - ox) * 10, (ay - oy) * 10, (bx - ox) * 10, (by - oy) * 10, ox, oy); g.scale((x1 - x0) / 2 + grow, wide);
      const s = g.createRadialGradient(0, 0, 0, 0, 0, 1); s.addColorStop(0, `rgb(0 0 0 / ${dark})`); s.addColorStop(0.45, `rgb(0 0 0 / ${dark * 0.62})`); s.addColorStop(1, 'rgb(0 0 0 / 0)');
      g.fillStyle = s; g.fillRect(-1, -1, 2, 2);
    }
  };
  if (items.length) { const r = Math.max(...items.map(p => p.r)), end = Math.max(...items.map(p => p.at)); g.globalAlpha = Math.min(...items.map(p => p.seen), 1); floor(bar.near, bar.near + end, r); floor(bar.far - end, bar.far, r); g.globalAlpha = 1; }

  const plate = (p, x, end, over) => {
    const station = end === 'near' ? ['n0', 'n1', 'n2'].reduce((a, b) => (Math.abs(TAKEN[b] - x) < Math.abs(TAKEN[a] - x) ? b : a)) : curl ? 'e' : 'f', name = `${p.g}-${station}`, img = tint(name, p.colour);
    if (!img) return;
    g.globalAlpha = p.seen; home(); move(x, p.r, p.t, station); picture(img, name, [0, 0]);
    if (p.g[0] === 'b' && steel) picture(steel, `hub-${station}`);
    // A smaller plate in front throws a soft shadow on this one.
    if (over && over.r < p.r * 0.97) { g.globalCompositeOperation = 'source-atop'; face(x); const s = g.createRadialGradient(4, 10, over.r * 940, 4, 10, over.r * 1000 + 34); s.addColorStop(0, 'rgb(0 0 0 / .42)'); s.addColorStop(1, 'rgb(0 0 0 / 0)'); g.fillStyle = s; g.beginPath(); g.arc(0, 0, p.r * 1000, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; }
    g.globalAlpha = 1;
  };
  // Millimetres on the face of a plate, seen from its middle.
  const face = x => { const [ox, oy] = see(x, 0, Z), [ax, ay] = see(x, 0.1, Z), [bx, by] = see(x, 0, Z - 0.1); home(); g.transform((ax - ox) / 100, (ay - oy) / 100, (bx - ox) / 100, (by - oy) / 100, ox, oy); };
  const print = (p, x) => { if (p.g[0] !== 's') { g.globalAlpha = p.seen; face(x); mark(g, p, 1000); g.globalAlpha = 1; } };

  // The end of the bar goes through the plates, so in front of a plate only the part from its face on is drawn.
  const end = (name, from, to) => {
    if (!steel) return;
    home(); g.save(); g.beginPath(); hull([...ring(from, 0.0254, 40), ...ring(to, 0.03, 40)]).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.clip(); picture(steel, name); g.restore();
  };
  const gap = i => (items[i + 1] ? items[i + 1].at - items[i + 1].t - items[i].at : 1), ends = curl ? ['efar', 'enear'] : ['far', 'near'];
  part(ends[0]);
  for (let i = items.length - 1; i >= 0; i--) { plate(items[i], far(items[i]), 'far'); if ((i ? gap(i - 1) : items[0].at - items[0].t) > 0.005) end(ends[0], far(items[i]) + 0.002, bar.far + 0.03); }
  if (items.length) print(items[0], far(items[0]));
  part(curl ? 'eshaft' : 'shaft');
  if (!items.length || items[0].at - items[0].t > 0.005) part(ends[1]);
  items.forEach((p, i) => { plate(p, near(p), 'near', items[i + 1]); if (i === items.length - 1) print(p, near(p)); if (gap(i) > 0.005) end(ends[1], near(p) + 0.002, bar.near + bar.room + 0.03); });
}

// The number on a plate. unit: how many canvas units make one metre.
function mark(g, { kg, colour, r, g: model }, unit) {
  const s = r * unit, small = model[0] === 's', at = small ? 0.635 : 0.585;
  g.fillStyle = COLOURS[colour].ink; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.font = `760 ${s * (small ? (kg === 1.25 ? 0.25 : 0.29) : 0.225)}px Archivo, "Golos Text", sans-serif`; g.fillText(fmt(kg), 0, -s * (at - (small ? 0.10 : 0.08)));
  g.font = `700 ${s * (small ? 0.18 : 0.135)}px Archivo, "Golos Text", sans-serif`; g.fillText(tr('kg').toUpperCase(), 0, s * (at + (small ? 0.065 : 0.048)));
}

/* ---------- on screen ---------- */

const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Paints one canvas, keeps it sharp when its size changes and slides plates on and off.
function stage(canvas) {
  const g = canvas.getContext('2d'), from = new Map();
  let kind = 'bar', items = [], leaving = [], began = 0, frame = 0;
  const ease = x => 1 - (1 - x) ** 3, LONG = 340;
  const paint = () => {
    const x = began ? Math.min(1, (performance.now() - began) / LONG) : 1, e = ease(x), out = BARS[kind].room + 0.16;
    const now = [...items.map(p => { const a = from.get(p.key); return { ...p, at: a == null ? p.at + (out - p.at) * (1 - e) : a + (p.at - a) * e, seen: a == null ? Math.min(1, x * 3) : 1 }; }), ...(x < 1 ? leaving.map(p => ({ ...p, at: p.at + (out - p.at) * e, seen: 1 - e })) : [])];
    draw(g, canvas.width / W, kind, now.sort((a, b) => a.at - a.t / 2 - b.at + b.t / 2));
    if (x < 1) frame = requestAnimationFrame(paint); else { began = 0; leaving = []; }
  };
  const size = () => {
    const wide = canvas.clientWidth; if (!wide) return;
    const px = Math.round(wide * Math.min(3, Math.max(2, devicePixelRatio || 1)));
    if (canvas.width !== px) { canvas.width = px; canvas.height = Math.round(px * H / W); }
    cancelAnimationFrame(frame); paint();
  };
  const watch = new ResizeObserver(size);
  watch.observe(canvas); shown.add(paint);
  return {
    show(next, list) {
      const first = !items.length && !began && !from.size, old = items, same = kind === next;
      from.clear(); old.forEach(p => from.set(p.key, p.at)); from.set('', 0);
      leaving = old.filter(p => !list.some(q => q.key === p.key)); items = list; kind = next;
      began = !first && same && !calm.matches && JSON.stringify(old) !== JSON.stringify(list) ? performance.now() : 0;
      cancelAnimationFrame(frame); size();
    },
    close() { watch.disconnect(); shown.delete(paint); cancelAnimationFrame(frame); },
  };
}

// list: the plates on one side, [15, 10], heaviest on the inside. kind: bar, ez or smith.
// gear: only where the plates on screen are not the saved ones yet.
export function LoadedBar({ list, kind = 'bar', label, gear: given, onTake }) {
  const saved = useStore().gear, gear = given ?? saved, box = useRef(null), own = useRef(null), seen = {}, bar = BARS[kind] ? kind : 'bar';
  const sizes = list.map(kg => plateSize(kg, gear)), long = sizes.reduce((n, [, t]) => n + t / 100 + GAP, 0), squeeze = Math.min(1, (BARS[bar].room - 0.025) / Math.max(long, 0.001));
  let at = 0;
  const items = list.map((kg, i) => {
    seen[kg] = (seen[kg] ?? 0) + 1;
    const [d, t] = sizes[i]; at += (t / 100 + GAP) * squeeze;
    return { key: `${kg}-${seen[kg]}`, g: modelOf(kg, gear), kg, colour: colourOf(kg, gear), r: d / 200, t: t / 100, at };
  });
  useLayoutEffect(() => { own.current = stage(box.current); return () => own.current.close(); }, []);
  useLayoutEffect(() => { own.current.show(bar, items); }, [bar, JSON.stringify(items), fmt(0.5)]);
  // A tap on the plates takes the last one off.
  const tap = e => { const b = box.current.getBoundingClientRect(); if (list.length && (e.clientX - b.left) / b.width > 0.5) onTake(); };
  return html`<canvas class=${`bar${onTake && list.length ? ' takes' : ''}`} ref=${box} role=${label ? 'img' : null} aria-label=${label || null} aria-hidden=${label ? null : 'true'} onClick=${onTake && tap}/>`;
}

// A plate seen from the front, for the plate picker.
export function PlateFace({ kg, colour, gear: given }) {
  const saved = useStore().gear, gear = given ?? saved, box = useRef(null), tone = colour ?? colourOf(kg, gear), model = modelOf(kg, gear), small = model[0] === 's', word = fmt(0.5) + tr('kg');
  useEffect(() => {
    const canvas = box.current, g = canvas.getContext('2d');
    const paint = () => {
      const px = Math.round((canvas.clientWidth || 72) * Math.min(3, Math.max(2, devicePixelRatio || 1))), name = `${model[0]}-face`, img = tint(name, tone), steel = sheet('steel');
      canvas.width = canvas.height = px;
      if (!img) return;
      const s = px * (small ? 0.74 : 1), place = (im, part, sx, sy) => { const [, , w, h, x, y] = PARTS[part]; g.drawImage(im, sx, sy, w, h, (px - s) / 2 + x * s / 240, (px - s) / 2 + y * s / 240, w * s / 240, h * s / 240); };
      place(img, name, 0, 0);
      if (model[0] === 'b' && steel) place(steel, 'hub-face', ...PARTS['hub-face']);
      g.setTransform(1, 0, 0, 1, px / 2, px / 2); mark(g, { kg, colour: tone, r: s / 2, g: model }, 1);
    };
    const watch = new ResizeObserver(paint);
    watch.observe(canvas); shown.add(paint);
    return () => { watch.disconnect(); shown.delete(paint); };
  }, [kg, tone, model, word]);
  return html`<canvas class="face" ref=${box} aria-hidden="true"/>`;
}
