// The drawings: loaded bar, plates, muscle map, exercise figures, charts and icons.
import { html, useRef, useState } from '../vendor/preact-htm.js';
import { LIFTS } from './plan.js';
import { fmt, dateShort, diffDays, addDays } from './logic.js';
import { ICONS } from './icons.js';
import { ART } from './art.js';
import { FRONT, BACK } from './body.js';

export const Icon = ({ name }) => html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: ICONS[name] }}/>`;

/* ---------- bumper plates ----------
   All 45 cm across. Real thickness is 7.5, 6, 4.1 and 2.1 cm for 20, 15, 10 and 5 kg, and w keeps those proportions. */

export const PLATE = {
  20: { w: 31, light: '#4478da', mid: '#1b479f', dark: '#0d2352', ink: '#fff' },
  15: { w: 25, light: '#ffe27a', mid: '#f1bd13', dark: '#8f6900', ink: '#141200' },
  10: { w: 17.5, light: '#56c481', mid: '#1c8a48', dark: '#0a4422', ink: '#fff' },
  5: { w: 10, light: '#bcc2ca', mid: '#858c96', dark: '#43484f', ink: '#fff' },
};

// Shared gradients. One hidden copy sits at the top of the page and every drawing points to it.
export const Defs = () => html`<svg class="defs" width="0" height="0" aria-hidden="true"><defs>
  ${Object.entries(PLATE).map(([kg, p]) => html`
    <linearGradient key=${`b${kg}`} id=${`band${kg}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color=${p.dark}/><stop offset=".07" stop-color=${p.mid}/><stop offset=".2" stop-color=${p.light}/><stop offset=".42" stop-color=${p.mid}/><stop offset=".86" stop-color=${p.dark}/><stop offset="1" stop-color=${p.dark}/></linearGradient>
    <linearGradient key=${`f${kg}`} id=${`face${kg}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color=${p.light}/><stop offset=".38" stop-color=${p.mid}/><stop offset="1" stop-color=${p.dark}/></linearGradient>`)}
  <linearGradient id="steel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8b9199"/><stop offset=".22" stop-color="#f3f5f7"/><stop offset=".5" stop-color="#a9afb7"/><stop offset="1" stop-color="#4c5158"/></linearGradient>
  <linearGradient id="flange" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5f656d"/><stop offset=".25" stop-color="#c9ced4"/><stop offset=".55" stop-color="#7d838b"/><stop offset="1" stop-color="#33373c"/></linearGradient>
  <linearGradient id="fadeleft" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient>
  <mask id="shaftfade" maskUnits="userSpaceOnUse" x="-10" y="-20" width="120" height="40"><rect x="-10" y="-20" width="120" height="40" fill="url(#fadeleft)"/></mask>
</defs></svg>`;

const SLEEVE = 96, GAP = 1.6;

// One end of the bar with the plates for that side. list: [15, 10], heaviest on the inside.
export function LoadedBar({ list, radius = 62, label, onTake }) {
  const R = radius, e = R * 0.2, top = 24, H = 2 * R + top + 12, cy = top + R, end = 346;
  const seen = {};
  let x = SLEEVE + 10;
  const items = list.map(kg => { seen[kg] = (seen[kg] ?? 0) + 1; const p = { kg, x, w: PLATE[kg].w, key: `${kg}-${seen[kg]}` }; x += p.w + GAP; return p; });
  const last = items.at(-1), X = last ? last.x + last.w : 0;
  return html`<svg class="bar" viewBox=${`0 0 361 ${H}`} role="img" aria-label=${label}>
    <g transform=${`translate(0 ${cy})`}>
      <ellipse class="ground" cx=${(SLEEVE + (last ? X : SLEEVE + 60)) / 2 + 4} cy=${R + 3} rx=${(last ? X - SLEEVE : 40) / 2 + 26} ry="5"/>
      <g mask="url(#shaftfade)"><rect x="-10" y="-5" width="102" height="10" fill="url(#steel)"/><path d=${Array.from({ length: 22 }, (_, i) => `M${-8 + i * 4} 4.500l4-9M${-8 + i * 4} -4.500l4 9`).join('')} stroke="#1a1c1f" stroke-opacity=".34" stroke-width=".7"/></g>
      <rect x=${SLEEVE} y="-8.500" width=${end - SLEEVE} height="17" fill="url(#steel)"/>
      <ellipse cx=${end} cy="0" rx="2.600" ry="8.500" fill="#cfd4da"/><ellipse cx=${end} cy="0" rx="1.200" ry="4" fill="#60666e"/>
      <path d="M90 -13a2.600 13 0 0 0 0 26h8a2.600 13 0 0 0 0-26z" fill="url(#flange)"/><ellipse cx="98" cy="0" rx="2.600" ry="13" fill="#9aa1a9"/>
      ${items.map((p, i) => html`<g key=${p.key} class="plate" style=${{ transform: `translateX(${p.x}px)` }}><g class="slide">
        <path d=${`M0 ${-R}A${e} ${R} 0 0 0 0 ${R}L${p.w} ${R}A${e} ${R} 0 0 0 ${p.w} ${-R}Z`} fill=${`url(#band${p.kg})`}/>
        <path d=${`M1.6 ${-R + 0.8}A${e} ${R - 0.8} 0 0 0 1.6 ${R - 0.8}`} fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="1.1"/>
        ${p.w > 14 && html`<path d=${`M${p.w * 0.5} ${-R}A${e} ${R} 0 0 0 ${p.w * 0.5} ${R}`} fill="none" stroke="#000" stroke-opacity=".13" stroke-width="1"/>`}
        <ellipse cx=${p.w} cy="0" rx=${e} ry=${R} fill=${i === items.length - 1 ? `url(#face${p.kg})` : PLATE[p.kg].dark}/>
      </g></g>`)}
      ${last && html`<g class="plate" style=${{ transform: `translateX(${X}px)` }}><g class="slide" key=${last.key}>
        <ellipse cx="0" cy="0" rx=${e - 0.7} ry=${R - 0.7} fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1.1"/>
        <ellipse cx="0" cy="0" rx=${e * 0.83} ry=${R * 0.83} fill="#000" fill-opacity=".1" stroke="#000" stroke-opacity=".32" stroke-width="1"/>
        <ellipse cx="0" cy="0" rx=${e * 0.46} ry=${R * 0.46} fill="#fff" fill-opacity=".07" stroke="#000" stroke-opacity=".3" stroke-width="1"/>
        <ellipse cx="0" cy="0" rx=${e * 0.24} ry=${R * 0.24} fill="#aab0b8"/><ellipse cx="0" cy="0" rx=${e * 0.17} ry=${R * 0.17} fill="#2b2e33"/>
      </g></g>
      <rect x=${X} y="-8.500" width=${Math.max(0, end - X)} height="17" fill="url(#steel)"/><ellipse cx=${end} cy="0" rx="2.600" ry="8.500" fill="#cfd4da"/><ellipse cx=${end} cy="0" rx="1.200" ry="4" fill="#60666e"/>`}
      ${items.map(p => html`<text key=${`t${p.key}`} class="tag" x=${p.x + p.w / 2} y=${-R - 9} text-anchor="middle">${p.kg}</text>`)}
      ${onTake && last && html`<rect class="hit" x=${SLEEVE - 6} y=${-R} width=${X - SLEEVE + e + 20} height=${2 * R} fill="transparent" onClick=${onTake}/>`}
    </g>
  </svg>`;
}

// A plate seen from the front, for the plate picker.
export const PlateFace = ({ kg }) => html`<svg class="face" viewBox="0 0 100 100" aria-hidden="true">
  <circle cx="50" cy="50" r="48" fill=${`url(#face${kg})`}/><circle cx="50" cy="50" r="47" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="1.500"/>
  <circle cx="50" cy="50" r="39" fill="#000" fill-opacity=".08" stroke="#000" stroke-opacity=".3" stroke-width="1.200"/>
  <circle cx="50" cy="50" r="20" fill="#fff" fill-opacity=".07" stroke="#000" stroke-opacity=".28" stroke-width="1.200"/>
  <circle cx="50" cy="50" r="9.500" fill="url(#steel)"/><circle cx="50" cy="50" r="6" fill="#23262a"/>
  <text x="50" y="21.500" text-anchor="middle" dominant-baseline="central" fill=${PLATE[kg].ink}>${kg}</text><text x="50" y="79" text-anchor="middle" dominant-baseline="central" fill=${PLATE[kg].ink} class="kg">KG</text>
</svg>`;

// Tiny version for lists: the plates of one side as coloured slivers.
export const MiniPlates = ({ list }) => html`<span class="mini" aria-hidden="true">${list.map((kg, i) => html`<i key=${i} style=${{ width: `${Math.max(3, PLATE[kg].w / 4)}px`, background: PLATE[kg].mid }}/>`)}</span>`;

/* ---------- muscle map ---------- */

// works: { chest: 1, triceps: 0.5 }, from 0 to 1.
const Side = ({ parts, works, box }) => html`<svg viewBox=${box} aria-hidden="true">
  ${Object.entries(parts).map(([m, d]) => html`<path key=${m} class=${m === 'hair' ? 'hair' : ''} d=${d}/>`)}
  ${Object.entries(works).filter(([m, v]) => parts[m] && v > 0).map(([m, v]) => html`<path key=${`on${m}`} class="on" style=${{ opacity: 0.28 + 0.72 * Math.min(1, v) }} d=${parts[m]}/>`)}
</svg>`;
export function BodyMap({ works, label, crop, side = 'both' }) {
  const box = crop ? '110 90 504 1010' : '24 80 676 1290';
  return html`<div class="body-map" role="img" aria-label=${label}>${side !== 'back' && html`<${Side} parts=${FRONT} works=${works} box=${box}/>`}${side !== 'front' && html`<${Side} parts=${BACK} works=${works} box=${box}/>`}</div>`;
}
// Which side shows this exercise's main muscles best.
export const bestSide = works => {
  const sum = parts => Object.entries(works).reduce((n, [m, v]) => n + (parts[m] && v === 1 ? 1 : 0), 0);
  return sum(BACK) > sum(FRONT) ? 'back' : 'front';
};

/* ---------- exercise figures ---------- */

const nameOf = id => LIFTS[id].art ?? id, artOf = id => ART[nameOf(id)];
const KEY_FRAME = { push: 0, dead: 0, plank: 0 };
// Barbell drawings wear the colour of the biggest plate on your bar. disc: its weight, when the screen knows it.
const DISC = { squat: 20, bench: 15, row: 15, curl: 10, press: 10, rdl: 20, dead: 15 };
const Frame = ({ f, art, disc }) => html`<g><path class="skin" d=${f[0]}/>${f[2] && html`<path fill=${PLATE[disc ?? DISC[art] ?? 15].mid} d=${f[2]}/>`}<path class="line" d=${f[1]}/></g>`;

export function Thumb({ id, disc }) {
  const a = artOf(id);
  if (!a) return html`<span class="thumb"><${BodyMap} works=${LIFTS[id].works} side=${bestSide(LIFTS[id].works)} crop/></span>`;
  return html`<span class="thumb" aria-hidden="true"><svg viewBox=${a.vb}><${Frame} f=${a.f[KEY_FRAME[nameOf(id)] ?? 1]} art=${nameOf(id)} disc=${disc}/></svg></span>`;
}
// Swaps between the start and end position. With reduced motion both stand side by side.
export function Figure({ id, disc }) {
  const a = artOf(id);
  if (!a) return null;
  return html`<div class=${`figure${a.f.length > 1 ? ' moves' : ''}`} role="img" aria-label=${`${LIFTS[id].name}: start and end position`}>
    ${a.f.map((f, i) => html`<svg key=${i} viewBox=${a.vb} class=${`f${i}`}><${Frame} f=${f} art=${nameOf(id)} disc=${disc}/></svg>`)}</div>`;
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
    <p class="read" aria-live="polite">${sel ? html`<b>${fmt(sel.v, round)} ${unit}</b> ${dateShort(sel.date)}${dot && Math.abs(dot.v - sel.v) > 0.04 ? `, weighed ${fmt(dot.v, round)}` : ''}${guide ? `, plan ${fmt(guide.v, round)}` : ''}`
      : html`<span class="key line">${name}</span>${dots.length > 0 && html`<span class="key dot">Weigh-in</span>`}${plan && html`<span class="key dash">${planName}</span>`}`}</p>
    <svg ref=${box} class="chart" viewBox=${`0 0 ${W} ${H}`} role="img" tabindex="0" aria-label=${last ? `${name}: ${fmt(last.v, round)} ${unit} on ${dateShort(last.date)}. Use the arrow keys to read other days.` : name}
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
  const r = 52, c = 2 * Math.PI * r, over = share > 1;
  return html`<div class="ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="track" cx="60" cy="60" r=${r}/><circle class=${`fill${over ? ' over' : ''}`} cx="60" cy="60" r=${r} transform="rotate(-90 60 60)" stroke-dasharray=${`${Math.max(0, Math.min(1, share)) * c} ${c}`} style=${share <= 0 ? { opacity: 0 } : null}/></svg><div>${children}</div></div>`;
}

// Twelve weeks of training days. Rows are Monday to Sunday.
export function Calendar({ start, date, mark }) {
  return html`<div class="cal" role="img" aria-label="Training days over the twelve weeks">${Array.from({ length: 84 }, (_, i) => { const d = addDays(start, i), m = mark(d); return html`<i key=${i} class=${`${m ?? ''}${d === date ? ' now' : ''}${d > date ? ' later' : ''}`}/>`; })}</div>`;
}
