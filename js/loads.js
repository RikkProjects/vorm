// The weights your equipment can make, and which plates go on the bar for each of them.
import { EX } from './exercises.js';
import { t, fmt } from './i18n.js';

const U = 4, MOST = 260;                                    // counted in quarter kilos; no more than 260 kg a side
const round = x => Math.round(x * 100) / 100;

export const pairsOf = plates => Object.entries(plates).map(([kg, n]) => [Number(kg), Math.floor(n / 2)]).filter(([, n]) => n > 0).sort((a, b) => b[0] - a[0]);
export const stockKg = plates => round(Object.entries(plates).reduce((sum, [kg, n]) => sum + kg * n, 0));

// Every total that fits on one side, with the fewest plates it takes.
const memo = new Map();
function reach(plates) {
  const pairs = pairsOf(plates), key = JSON.stringify(pairs);
  if (memo.has(key)) return memo.get(key);
  let best = new Map([[0, 0]]);
  for (const [kg, n] of pairs) {
    const next = new Map(best);
    for (const [w, c] of best) for (let i = 1; i <= n && w + i * kg * U <= MOST * U; i++) { const x = w + i * kg * U; if ((next.get(x) ?? 99) > c + i) next.set(x, c + i); }
    best = next;
  }
  memo.set(key, best);
  return best;
}
// The sensible ways to build one side, heaviest on the inside: at most two plates more than the fewest.
function builds(plates, side) {
  const pairs = pairsOf(plates), most = reach(plates).get(side * U) + 2, out = [];
  (function add(i, left, list) {
    if (!left) { out.push(list); return; }
    if (i === pairs.length || out.length > 300) return;
    const [kg, n] = pairs[i];
    for (let k = Math.min(n, Math.floor(left / (kg * U)), most - list.length); k >= 0; k--) add(i + 1, left - k * kg * U, [...list, ...Array(k).fill(kg)]);
  })(0, side * U, []);
  return out;
}

const BAR = { bar: 'bar', ez: 'ezBar', smith: 'smithBar' };
export const usesBar = id => EX[id].kind in BAR;
export const barWeight = (id, gear) => gear[BAR[EX[id].kind]];

// All the weights this exercise can be done with, lightest first.
export function loadsFor(id, gear) {
  const L = EX[id];
  if (usesBar(id)) return [...reach(gear.plates).keys()].sort((a, b) => a - b).map(w => round(barWeight(id, gear) + 2 * w / U));
  if (L.kind === 'time' || L.kind === 'band') return [0];
  if (L.kind === 'stack') { const { from, to, step } = L.range ?? gear.stack, out = []; for (let x = from; x <= to + 1e-9; x += step) out.push(round(x)); return out; }
  const dial = gear.have.includes('dumbbells') ? [...gear.db.list].sort((a, b) => a - b) : [];
  return L.kind === 'body' || L.own ? [0, ...dial] : dial;
}
export const fit = (kg, loads) => loads.reduce((best, x) => (Math.abs(x - kg) < Math.abs(best - kg) - 1e-9 ? x : best), loads[0] ?? 0);
export const stepUp = (kg, loads) => loads.find(x => x > kg + 1e-9) ?? null;
export const stepDown = (kg, loads) => loads.findLast(x => x < kg - 1e-9) ?? null;

const totals = (list, bar) => { let sum = bar; return list.map(p => (sum = round(sum + 2 * p))); };

// How well a set of plates works: lighter sets are reached by only taking plates off, and warm-ups by only adding them.
function score(list, bar, lighter) {
  const steps = totals(list, bar), top = steps.at(-1) ?? bar;
  let s = lighter.filter(kg => kg === bar || steps.includes(kg)).length * 10 - list.length * 0.25;
  if (top >= bar * 2.5) {
    const [a, b] = middle(steps.slice(0, -1), top);
    if (a) s += 1 - Math.min(1, Math.abs(a / top - 0.62) / 0.25);
    if (b) s += 0.5;
  }
  return s;
}
// One step near 60% of the working weight, and one near 85% if there is room.
function middle(steps, top) {
  const near = (list, f) => list.reduce((m, x) => (m == null || Math.abs(x / top - f) < Math.abs(m / top - f) ? x : m), null);
  const a = near(steps.filter(x => x / top >= 0.4 && x / top <= 0.93), 0.62);
  return [a, near(steps.filter(x => x > a && x / top >= 0.78 && x / top <= 0.93), 0.87)];
}

// Plates for one side of the bar. missing: what your plates can't make up.
export function platesFor(kg, bar, plates, lighter = []) {
  const side = round((kg - bar) / 2);
  if (side < 0) return { list: [], under: true, missing: 0 };
  const w = Math.max(...[...reach(plates).keys()].filter(x => x <= side * U + 1e-9)) / U;
  const list = builds(plates, w).reduce((best, x) => (score(x, bar, lighter) > score(best, bar, lighter) + 1e-9 ? x : best));
  return { list, under: false, missing: round((side - w) * 2) };
}

// Everything the bar goes through in one exercise: warm-ups up to the first set, then the working weights.
export function ladder(kgs, bar, plates, warm = false) {
  const work = [...new Set(kgs)].sort((a, b) => b - a), top = work[0];
  const { list } = platesFor(top, bar, plates, work.slice(1)), steps = totals(list, bar);
  const at = kg => (kg <= bar ? [] : steps.includes(kg) ? list.slice(0, steps.indexOf(kg) + 1) : platesFor(kg, bar, plates).list);
  const heat = !warm || top <= bar ? [] : [bar, ...middle(steps.slice(0, -1), top)].filter(Boolean)
    .map((kg, i) => ({ kg, r: i === 0 ? 8 : kg / top <= 0.62 ? 5 : kg / top <= 0.78 ? 4 : kg / top <= 0.88 ? 2 : 1 }));
  return { at, heat };
}

// The plates an exercise takes off the pile, both sides together: [[15, 4], [5, 2]], heaviest first. sides: what is on one side, for every set.
export function pile(sides) {
  const most = {};
  for (const side of sides) for (const p of new Set(side)) most[p] = Math.max(most[p] ?? 0, 2 * side.filter(x => x === p).length);
  return Object.entries(most).map(([kg, n]) => [Number(kg), n]).sort((a, b) => b[0] - a[0]);
}

export const sideText = list => (list.length ? t`${list.map(p => fmt(p)).join(' + ')} on each side` : t`Empty bar`);

const count = list => [...new Set(list)].map(p => { const n = list.filter(x => x === p).length; return n > 1 ? `${n} × ${fmt(p)}` : fmt(p); }).join(' + ');
export function changeText(from, to) {
  let k = 0; while (k < from.length && from[k] === to[k]) k++;
  const off = from.slice(k), on = to.slice(k);
  if (!off.length && !on.length) return '';
  if (!on.length) return t`Take ${count(off)} off each side`;
  if (!off.length) return t`Add ${count(on)} to each side`;
  return t`Each side: ${count(off)} off, ${count(on)} on`;
}
