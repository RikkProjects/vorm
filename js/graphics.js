// The drawings: muscle map, exercise figures, charts and icons. The loaded bar and its plates are in bar.js.
import { html, useRef, useState } from '../vendor/preact-htm.js';
import { EX } from './exercises.js';
import { COLOURS, colourOf, plateSize } from './gear.js';
import { diffDays, addDays } from './logic.js';
import { t, tr, fmt, dateShort, unit as withUnit } from './i18n.js';
import { useStore } from './store.js';
import { ICONS } from './icons.js';
import { FRONT, BACK, FRONT_F, BACK_F } from './body.js';

// Equipment, rendered from 3D models (tools/pictures).
export const GearArt = ({ name }) => html`<img class="gear" src=${`img/gear/${name}.webp`} alt="" width="120" height="100" loading="lazy" decoding="async"/>`;
export const Icon = ({ name }) => html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: ICONS[name] }}/>`;

/* ---------- plates ---------- */

// Tiny version for lists: the plates of one side as coloured slivers.
export function MiniPlates({ list }) {
  const { gear } = useStore();
  return html`<span class="mini" aria-hidden="true">${list.slice(0, 8).map((kg, i) => { const [d, w] = plateSize(kg, gear); return html`<i key=${i} style=${{ width: `${Math.max(3, w * 1.03)}px`, height: `${Math.round(20 * d / 45)}px`, background: COLOURS[colourOf(kg, gear)].mid }}/>`; })}</span>`;
}

/* ---------- muscle map ---------- */

// works: { chest: 1, triceps: 0.5 }, from 0 to 1.
const Side = ({ parts, works, box }) => html`<svg viewBox=${box} aria-hidden="true">
  ${Object.entries(parts).map(([m, d]) => html`<path key=${m} class=${m === 'hair' ? 'hair' : ''} d=${d}/>`)}
  ${Object.entries(works).filter(([m, v]) => parts[m] && v > 0).map(([m, v]) => html`<path key=${`on${m}`} class="on" style=${{ opacity: 0.28 + 0.72 * Math.min(1, v) }} d=${parts[m]}/>`)}
</svg>`;
// sex: only where the person is not the saved one yet, during the setup.
export function BodyMap({ works, label, crop, sex }) {
  const box = crop ? '110 90 504 1010' : '24 80 676 1290', { profile } = useStore(), [front, back] = (sex ?? profile.sex) === 'f' ? [FRONT_F, BACK_F] : [FRONT, BACK];
  return html`<div class="body-map" role="img" aria-label=${label}><${Side} parts=${front} works=${works} box=${box}/><${Side} parts=${back} works=${works} box=${box}/></div>`;
}

/* ---------- exercise figures ---------- */

// The drawings are the biggest file in the app, so they arrive just after the first screen.
let ART = {};
export const loadArt = () => import('./art.js').then(m => { ART = m.ART; });

const nameOf = id => EX[id].art ?? id;
// The frame that says most about an exercise in a small picture. Most show the end position.
const KEY_FRAME = { push: 0, dead: 0, sumodead: 0, pullthrough: 0, plank: 0, closepush: 0, pushfeet: 0 };
// Barbell drawings wear the colour of the biggest plate on your bar. disc: its weight, when the screen knows it.
function Frame({ f, disc }) {
  const { gear } = useStore();
  return html`<g><path class="skin" d=${f[0]}/>${f[2] && html`<path fill=${COLOURS[colourOf(disc ?? 20, gear)].mid} d=${f[2]}/>`}<path class="line" d=${f[1]}/></g>`;
}

export function Thumb({ id, disc }) {
  const a = ART[nameOf(id)], key = KEY_FRAME[nameOf(id)] ?? 1;
  return html`<span class="thumb" aria-hidden="true">${a && html`<svg viewBox=${a.vb}><${Frame} f=${a.f[EX[id].flip ? 1 - key : key] ?? a.f[0]} disc=${disc}/></svg>`}</span>`;
}
// Swaps between the start and end position. With reduced motion both stand side by side.
export function Figure({ id, disc }) {
  const a = ART[nameOf(id)];
  if (!a) return html`<div class="figure"/>`;
  const frames = EX[id].flip ? [...a.f].reverse() : a.f;
  return html`<div class=${`figure${frames.length > 1 ? ' moves' : ''}`} role="img" aria-label=${frames.length > 1 ? t`${tr(EX[id].name)}: start and end position` : tr(EX[id].name)}>
    ${frames.map((f, i) => html`<svg key=${i} viewBox=${a.vb} class=${`f${i}`}><${Frame} f=${f} disc=${disc}/></svg>`)}</div>`;
}

/* ---------- charts ---------- */

const path = pts => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
function ticksFor(lo, hi, most = 5) {
  const step = [1, 2, 5, 10, 20, 50].find(s => (hi - lo) / s <= most) ?? 100, out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(v);
  return out;
}

// One line over time. Drag a finger across it to read any day.
// line: [{date, v}]. dots: the raw readings. plan: a dashed guide with a name.
export function TrendChart({ line, dots = [], plan, from, to, unit = 'kg', name, planName, height = 190, round = 1 }) {
  const say = v => withUnit(v, unit, round);
  const box = useRef(null), [at, setAt] = useState(null);
  const W = 361, H = height, L = 34, R = 14, T = 12, B = 26, span = Math.max(1, diffDays(from, to));
  const all = [...line, ...dots, ...(plan ?? [])].map(p => p.v);
  if (!all.length) return null;
  const min = Math.min(...all), max = Math.max(...all), pad = Math.max(0.5, (max - min) * 0.1), lo = min - pad, hi = max + pad;
  const x = d => L + (W - L - R) * diffDays(from, d) / span, y = v => T + (H - T - B) * (hi - v) / (hi - lo);
  const last = line.at(-1), sel = at == null ? null : line[at], dot = sel && dots.find(d => d.date === sel.date), guide = sel && plan?.reduce((b, p) => (Math.abs(diffDays(p.date, sel.date)) < Math.abs(diffDays(b.date, sel.date)) ? p : b));
  const pick = e => {
    const r = box.current.getBoundingClientRect(), px = (e.clientX - r.left) * W / r.width;
    let best = 0; line.forEach((p, i) => { if (Math.abs(x(p.date) - px) < Math.abs(x(line[best].date) - px)) best = i; });
    setAt(best);
  };
  const key = e => { const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (d) { e.preventDefault(); setAt(i => Math.max(0, Math.min(line.length - 1, (i ?? line.length) + d))); } };
  return html`<div class="chart-box">
    <p class="read" aria-live="polite">${sel ? html`<b>${say(sel.v)}</b> ${dateShort(sel.date)}${dot && Math.abs(dot.v - sel.v) > 0.04 ? `, ${t`weighed ${fmt(dot.v, round)}`}` : ''}${guide ? `, ${t`plan ${fmt(guide.v, round)}`}` : ''}`
      : html`<span class="key line">${name}</span>${dots.length > 0 && html`<span class="key dot">${t`Weigh-in`}</span>`}${plan && html`<span class="key dash">${planName}</span>`}`}</p>
    <svg ref=${box} class="chart" viewBox=${`0 0 ${W} ${H}`} role="img" tabindex="0" aria-label=${last ? `${name}: ${say(last.v)}, ${dateShort(last.date)}. ${t`Use the arrow keys to read other days.`}` : name}
      onPointerDown=${pick} onPointerMove=${e => (e.pointerType === 'mouse' || e.pressure > 0) && pick(e)} onPointerLeave=${() => setAt(null)} onPointerUp=${e => e.pointerType !== 'mouse' && setTimeout(() => setAt(null), 1600)} onKeyDown=${key} onBlur=${() => setAt(null)}>
      ${ticksFor(lo, hi).map(v => html`<g key=${v}><line class="grid" x1=${L} x2=${W - R} y1=${y(v)} y2=${y(v)}/><text x=${L - 8} y=${y(v)} text-anchor="end" dominant-baseline="central">${fmt(v)}</text></g>`)}
      ${plan && html`<path class="guide" d=${path(plan.map(p => [x(p.date), y(p.v)]))}/>`}
      ${dots.map(p => html`<circle key=${p.date} class="raw" cx=${x(p.date)} cy=${y(p.v)} r="2.200"/>`)}
      ${line.length > 1 && html`<path class="data" d=${path(line.map(p => [x(p.date), y(p.v)]))}/>`}
      ${sel && html`<line class="hair" x1=${x(sel.date)} x2=${x(sel.date)} y1=${T} y2=${H - B}/>`}
      ${last && html`<circle class="end" cx=${x((sel ?? last).date)} cy=${y((sel ?? last).v)} r="5"/>`}
      <text x=${L} y=${H - 7}>${dateShort(from)}</text><text x=${W - R} y=${H - 7} text-anchor="end">${dateShort(to)}</text>
    </svg></div>`;
}

export function Spark({ values }) {
  const W = 84, H = 30;
  if (values.length < 2) return html`<svg class="spark" viewBox=${`0 0 ${W} ${H}`} aria-hidden="true"><line class="grid" x1="4" x2=${W - 4} y1=${H / 2} y2=${H / 2}/></svg>`;
  const lo = Math.min(...values), gap = Math.max(...values) - lo || 1, pts = values.map((v, i) => [5 + (W - 10) * i / (values.length - 1), 5 + (H - 10) * (1 - (v - lo) / gap)]);
  return html`<svg class="spark" viewBox=${`0 0 ${W} ${H}`} aria-hidden="true"><path class="data" d=${path(pts)}/><circle class="end" cx=${pts.at(-1)[0]} cy=${pts.at(-1)[1]} r="4"/></svg>`;
}

// How much of the day's calories is eaten.
export function Ring({ share, children }) {
  const r = 52, c = 2 * Math.PI * r, over = share > 1.1;                         // a little over is still on target
  return html`<div class="ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="track" cx="60" cy="60" r=${r}/><circle class=${`fill${over ? ' over' : ''}`} cx="60" cy="60" r=${r} transform="rotate(-90 60 60)" stroke-dasharray=${`${Math.max(0, Math.min(1, share)) * c} ${c}`} style=${share <= 0 ? { opacity: 0 } : null}/></svg><div>${children}</div></div>`;
}

// Twelve weeks of training days. Rows are Monday to Sunday.
export function Calendar({ start, date, mark }) {
  return html`<div class="cal" role="img" aria-label=${t`Training days over the twelve weeks`}>${Array.from({ length: 84 }, (_, i) => { const d = addDays(start, i), m = mark(d); return html`<i key=${i} class=${`${m ?? ''}${d === date ? ' now' : ''}${d > date ? ' later' : ''}`}/>`; })}</div>`;
}
