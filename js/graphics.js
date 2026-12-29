// The drawings: loaded bar, the day's meals as plates, treadmill, charts and icons.
import { html } from '../vendor/preact-htm.js';
import { MEALS, MEAL_NAMES } from './plan.js';
import { fmt, dateShort, diffDays } from './logic.js';

// size: [colour, text colour, height share, thickness]
export const PLATE = {
  25: ['var(--red)', '#fff', 1, 34], 20: ['var(--blue)', '#fff', 1, 29], 15: ['var(--yellow)', '#000', 0.89, 25],
  10: ['var(--green)', '#fff', 0.76, 21], 5: ['var(--bone)', '#000', 0.57, 17], 2.5: ['var(--iron)', '#fff', 0.45, 14], 1.25: ['var(--steel)', '#000', 0.36, 11],
};
export const MEAL_PLATE = {
  breakfast: ['var(--yellow)', '#000', 0.76], lunch: ['var(--blue)', '#fff', 0.9], snack: ['var(--green)', '#fff', 0.62], dinner: ['var(--red)', '#fff', 1],
};

const START = 104;      // where the sleeve begins
const LENGTH = 240;     // usable sleeve

function Bar({ items, height, label, children }) {
  const tallest = Math.max(0, ...items.map(i => i.h));
  const axis = height - Math.max(tallest, 20) / 2;      // the biggest plate stands on the floor, so the bar rises as you load it
  let x = START;
  return html`<svg class="bar" viewBox=${`0 0 380 ${height}`} role="img" aria-label=${label}>
    <g class="axis" style=${{ transform: `translateY(${axis}px)` }}>
      <rect x="-10" y="-6" width="104" height="12" fill="var(--steel)"/>
      <rect x="-10" y="-6" width="104" height="3.5" fill="#fff" opacity=".45"/>
      <path d=${Array.from({ length: 13 }, (_, i) => `M${-6 + i * 5} 5l5-10`).join('')} stroke="#000" stroke-opacity=".28" stroke-width="1"/>
      <rect x="102" y="-10" width="250" height="20" rx="3" fill="var(--steel)"/>
      <rect x="102" y="-10" width="250" height="6" rx="3" fill="#fff" opacity=".45"/>
      <rect x="346" y="-10" width="6" height="20" rx="3" fill="#000" opacity=".25"/>
      <rect x="92" y="-17" width="11" height="34" rx="3" fill="var(--steel-dark)"/>
      ${items.map(p => {
        const at = x; x += p.w + 1.5;
        return html`<g key=${p.key} class="plate" style=${{ transform: `translateX(${at}px)` }}>
          <g class="slide">
            <rect y=${-p.h / 2} width=${p.w} height=${p.h} rx=${Math.min(5, p.w / 3)} fill=${p.fill}/>
            <rect x=${p.w * 0.7} y=${-p.h / 2} width=${p.w * 0.3} height=${p.h} rx=${Math.min(5, p.w / 6)} fill="#000" opacity=".16"/>
            <rect x="1.5" y=${-p.h / 2 + 3} width="2" height=${p.h - 6} rx="1" fill="#fff" opacity=".4"/>
            ${p.text && html`<text transform="rotate(-90)" y=${p.w / 2} text-anchor="middle" dominant-baseline="central" fill=${p.ink} font-size=${p.size}>${p.text}</text>`}
          </g>
        </g>`;
      })}
      ${children?.(axis)}
    </g>
  </svg>`;
}

// What to load on each side of the bar.
export function LoadedBar({ list, height = 168, label }) {
  const seen = {};
  const items = list.map(kg => {
    const [fill, ink, h, w] = PLATE[kg];
    seen[kg] = (seen[kg] ?? 0) + 1;
    return { key: `${kg}-${seen[kg]}`, fill, ink, h: h * height, w, text: kg >= 2.5 ? String(kg) : null, size: kg >= 5 ? 15 : 10 };
  });
  return html`<${Bar} items=${items} height=${height} label=${label}/>`;
}

// The day's food: every meal is a plate, and the sleeve is full when the calories are used up.
export function MealBar({ meals, target, height = 132 }) {
  const eaten = MEALS.reduce((n, m) => n + meals[m], 0);
  const scale = LENGTH / Math.max(target, eaten, 1);
  const items = MEALS.filter(m => meals[m] > 0).map(m => {
    const [fill, ink, h] = MEAL_PLATE[m], w = Math.max(7, meals[m] * scale - 1.5);
    return { key: m, fill, ink, h: h * height, w, text: w > 17 ? MEAL_NAMES[m] : null, size: m === 'snack' || h * height < 80 ? 12 : 14 };
  });
  const label = `${fmt(eaten)} of ${fmt(target)} kcal eaten. ${MEALS.filter(m => meals[m]).map(m => `${MEAL_NAMES[m]} ${fmt(meals[m])}`).join(', ')}`;
  const over = eaten > target;
  return html`<${Bar} items=${items} height=${height} label=${label}>${() => over && html`
    <g><line x1=${START + target * scale} x2=${START + target * scale} y1=${-height / 2} y2=${height / 2} stroke="var(--ink-on-wood)" stroke-width="2" stroke-dasharray="4 4"/></g>`}<//>`;
}

export function Treadmill({ height = 168 }) {
  return html`<svg class="bar" viewBox=${`0 0 380 ${height}`} role="img" aria-label="Treadmill">
    <g transform=${`translate(0 ${height - 168})`}>
      <path d="M52 168l4-14 268-17 16 4 2 27h-14l-4-14-246 14z" fill="var(--steel-dark)"/>
      <path d="M40 150l286-20q14-1 15 11l-1 6-292 17q-12 1-14-6-1-7 6-8z" fill="#000"/>
      <path d="M52 151l268-18" stroke="#fff" stroke-opacity=".28" stroke-width="3" stroke-linecap="round" stroke-dasharray="26 12"/>
      <path d="M322 134L288 26" stroke="var(--steel-dark)" stroke-width="13" stroke-linecap="round"/>
      <path d="M319 132L286 28" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/>
      <path d="M301 66l-62 9" stroke="#000" stroke-width="10" stroke-linecap="round"/>
      <rect x="244" y="10" width="62" height="20" rx="6" transform="rotate(-16 275 20)" fill="#000"/>
      <rect x="252" y="14" width="40" height="8" rx="2" transform="rotate(-16 275 20)" fill="var(--red)"/>
    </g>
  </svg>`;
}

/* ---------- charts ---------- */

// points: [{date, v}] in date order. line: a smoothed series. plan: a dashed guide, may be empty.
export function WeightChart({ points, line, plan, from, to, goal }) {
  const W = 360, H = 190, L = 34, R = 10, T = 14, B = 26;
  const span = Math.max(1, diffDays(from, to));
  const all = [...points, ...line, ...plan].map(p => p.v);
  if (!all.length) return null;
  const lo = Math.floor(Math.min(...all) - 0.6), hi = Math.ceil(Math.max(...all) + 0.4);
  const x = d => L + (W - L - R) * diffDays(from, d) / span, y = v => T + (H - T - B) * (hi - v) / (hi - lo);
  const path = s => s.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)} ${y(p.v).toFixed(1)}`).join('');
  const step = hi - lo > 12 ? 4 : hi - lo > 6 ? 2 : 1;
  const ticks = []; for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(v);
  const last = line.at(-1);
  return html`<svg class="chart" viewBox=${`0 0 ${W} ${H}`} role="img" aria-label=${last ? `Seven-day average ${fmt(last.v, 1)} kg on ${dateShort(last.date)}` : 'No weigh-ins yet'}>
    ${ticks.map(v => html`<g key=${v}><line x1=${L} x2=${W - R} y1=${y(v)} y2=${y(v)} stroke="currentColor" stroke-opacity=${v === goal ? 0.9 : 0.16}/>
      <text x=${L - 8} y=${y(v)} text-anchor="end" dominant-baseline="central">${v}</text></g>`)}
    <path d=${path(plan)} fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="1.5" stroke-dasharray="2 5" stroke-linecap="round"/>
    ${points.map(p => html`<circle key=${p.date} cx=${x(p.date)} cy=${y(p.v)} r="2.4" fill="currentColor" fill-opacity=".38"/>`)}
    ${line.length > 1 && html`<path d=${path(line)} fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>`}
    ${last && html`<circle cx=${x(last.date)} cy=${y(last.v)} r="6" fill="var(--red)" stroke="var(--wood)" stroke-width="2.5"/>`}
    <text x=${L} y=${H - 7}>${dateShort(from)}</text><text x=${W - R} y=${H - 7} text-anchor="end">${dateShort(to)}</text>
  </svg>`;
}

export function Spark({ values }) {
  const W = 120, H = 40;
  if (values.length < 2) return html`<svg class="spark" viewBox=${`0 0 ${W} ${H}`} aria-hidden="true"><line x1="4" x2=${W - 4} y1=${H / 2} y2=${H / 2} stroke="currentColor" stroke-opacity=".25" stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round"/></svg>`;
  const lo = Math.min(...values), hi = Math.max(...values), pad = (hi - lo) || 1;
  const p = values.map((v, i) => [6 + (W - 12) * i / (values.length - 1), 6 + (H - 12) * (hi - v) / pad]);
  return html`<svg class="spark" viewBox=${`0 0 ${W} ${H}`} aria-hidden="true">
    <path d=${p.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')} fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx=${p.at(-1)[0]} cy=${p.at(-1)[1]} r="4.5" fill="var(--red)"/>
  </svg>`;
}

/* ---------- icons ---------- */

const paths = {
  today: html`<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.6"/><path d="M12 6.2v0M17.8 12v0M12 17.8v0M6.2 12v0"/>`,
  train: html`<path d="M2.5 12h19M6 7v10M9 5v14M15 5v14M18 7v10"/>`,
  food: html`<path d="M4 11h16a8 8 0 0 1-5 7.4V20H9v-1.600A8 8 0 0 1 4 11zM8 7.500c0-1.500 1.500-1.500 1.500-3M12.500 7.500c0-1.500 1.500-1.500 1.500-3"/>`,
  progress: html`<path d="M3.500 6l5.500 5 3.500-2.500 8 8.500M20.500 12v5h-5"/>`,
  plus: html`<path d="M12 5v14M5 12h14"/>`, minus: html`<path d="M5 12h14"/>`, close: html`<path d="M6 6l12 12M18 6L6 18"/>`,
  left: html`<path d="M14.500 5.500L8 12l6.500 6.500"/>`, right: html`<path d="M9.500 5.500L16 12l-6.500 6.500"/>`, down: html`<path d="M5.500 9.500L12 16l6.500-6.500"/>`,
  gear: html`<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.300"/><circle cx="9" cy="17" r="2.300"/>`,
  back: html`<path d="M20 6H9.500L3.500 12l6 6H20zM11.500 9.500l5 5M16.500 9.500l-5 5"/>`, check: html`<path d="M4.500 12.500l5 5 10-11"/>`, search: html`<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500L21 21"/>`,
};
export const Icon = ({ name }) => html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`;
