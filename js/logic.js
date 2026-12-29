// All the rules, with no screen code. Every function here is pure, so it can be tested on its own.
import {
  LIFTS, DAYS, WEEKS, EASY_WEEK, TEST_WEEK, TEST_KG, DUMBBELL, TARGETS, EASY_EXTRA, PORTION, MIN_KCAL, MEALS, walkMinutes,
} from './plan.js';

/* ---------- dates: always local, stored as YYYY-MM-DD ---------- */

const two = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
export const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
export const dayIndex = s => (parse(s).getDay() + 6) % 7;             // Monday = 0
export const monday = s => addDays(s, -dayIndex(s));

const DAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const dayName = s => DAY[dayIndex(s)];
export const dateText = s => { const d = parse(s); return `${d.getDate()} ${MONTH[d.getMonth()]}`; };
export const dateShort = s => { const d = parse(s); return `${d.getDate()} ${MONTH[d.getMonth()].slice(0, 3)}`; };

/* ---------- where we are in the plan ---------- */

export function weekOf(startDate, date) {
  const days = diffDays(startDate, date);
  if (days < 0) return null;
  const n = Math.floor(days / 7) + 1;
  const inBlock = (n - 1) % WEEKS + 1;
  return { n, inBlock, block: Math.floor((n - 1) / WEEKS) + 1, easy: inBlock === EASY_WEEK };
}

export function targetsFor(settings, date) {
  const t = { ...TARGETS, ...settings.targets };
  const w = weekOf(settings.startDate, date);
  return w?.easy ? { ...t, kcal: t.kcal + EASY_EXTRA.kcal, c: t.c + EASY_EXTRA.c, easy: true } : t;
}

// The exercises of one session. short = the 20-minute version: first two lifts, two sets each.
export function sessionPlan(day, week, short = false) {
  const D = DAYS[day];
  if (D?.type !== 'lift') return [];
  const ids = short ? D.lifts.slice(0, 2) : D.lifts;
  return ids.map(id => {
    const L = LIFTS[id];
    if (id === 'benchH' && week?.inBlock === TEST_WEEK) {
      return { id, sets: 1, lo: 1, hi: 15, test: true, kg: TEST_KG + 5 * (week.block - 1) };
    }
    let sets = short ? 2 : L.sets;
    if (week?.easy) sets = Math.min(sets, L.sets === 3 ? 2 : 1);
    return { id, sets, lo: L.lo, hi: L.hi };
  });
}

/* ---------- the next-weight rule ---------- */

const usable = (sessions, id) => sessions
  .filter(s => !s.easy && s.lifts?.[id]?.sets?.length && !s.lifts[id].test)
  .sort((a, b) => (a.date === b.date ? a.start - b.start : a.date < b.date ? -1 : 1));

// The weight that counts is the one on the last set. Sets done at another weight are ignored.
function judge(lift, L) {
  const kg = lift.sets.at(-1).kg;
  const reps = lift.sets.filter(s => s.kg === kg).map(s => s.r);
  return { kg, reps, top: reps.length >= Math.min(2, L.sets) && reps.every(r => r >= L.hi), missed: reps.some(r => r < L.lo) };
}

export function nextLoad(id, sessions, starts = {}) {
  const L = LIFTS[id];
  const past = usable(sessions, id);
  const start = starts[id] ?? L.start;
  if (!past.length) return { kg: start, code: 'start', text: L.guess ? 'A cautious first guess. Change it if it feels wrong.' : 'Your starting weight.' };

  const lift = past.at(-1).lifts[id];
  const now = judge(lift, L);
  const left = lift.left ?? null;
  const unit = L.kind === 'time' ? 'seconds' : 'reps';

  if (L.kind === 'body' || L.kind === 'time') {
    if (now.top) return { kg: now.kg, code: 'harder', text: L.harder ? `Every set hit ${L.hi}. Make it harder: ${L.harder[0].toLowerCase()}${L.harder.slice(1)}` : `Every set hit ${L.hi} ${unit}. Hold it there.` };
    return { kg: now.kg, code: 'reps', text: `Beat last time: ${now.reps.join(', ')} ${unit}.` };
  }

  const cap = L.kind === 'db' ? DUMBBELL.max : Infinity;
  const add = n => {
    let kg = now.kg + n;
    if (L.kind === 'db' && now.kg === 0) kg = DUMBBELL.min;
    return Math.min(cap, Math.round(kg * 100) / 100);
  };
  if (now.top && now.kg >= cap) return { kg: now.kg, code: 'max', text: 'The dumbbell is maxed out, so add reps.' };
  if (now.top && left !== 0) {
    const kg = add(left >= 4 ? L.inc * 2 : L.inc);
    return { kg, code: 'up', from: now.kg, text: `Up ${fmt(kg - now.kg)} kg. Every set hit ${L.hi} last time.` };
  }
  if (left >= 4 && !now.missed && now.kg < cap) {
    const kg = add(L.inc);
    return { kg, code: 'up', from: now.kg, text: `Up ${fmt(kg - now.kg)} kg. You had 4 or more reps left.` };
  }
  if (now.missed) {
    const before = past.at(-2) && judge(past.at(-2).lifts[id], L);
    if (before?.missed && before.kg >= now.kg) {
      const kg = Math.max(0, Math.floor(now.kg * 0.9 / 2.5) * 2.5);
      return { kg, code: 'down', from: now.kg, text: `10% lighter. Two sessions in a row fell under ${L.lo}.` };
    }
    return { kg: now.kg, code: 'again', text: `Same weight again. Last time fell under ${L.lo}.` };
  }
  return { kg: now.kg, code: 'hold', text: `Same weight. Get every set to ${L.hi}.` };
}

// How many reps one tap logs: last time's count at the same weight, otherwise the middle of the range.
export function expectedReps(id, kg, setIndex, sessions, item) {
  const L = LIFTS[id];
  if (item?.test) return 5;
  const last = usable(sessions, id).at(-1)?.lifts[id];
  if (last) {
    const same = last.sets.filter(s => s.kg === kg);
    if (same.length) return (same[setIndex] ?? same.at(-1)).r;
  }
  if (L.kind === 'time') return L.lo;
  return L.lo + Math.floor((L.hi - L.lo) / 2);
}

export const lastTime = (id, sessions, beforeId) => usable(sessions.filter(s => s.id !== beforeId), id).at(-1) ?? null;

/* ---------- bar maths ---------- */

export function platesFor(kg, bar, sizes) {
  let rest = Math.round((kg - bar) * 50);                    // one side, in hundredths
  if (rest < 0) return { list: [], under: true, missing: 0 };
  const list = [];
  for (const size of [...sizes].sort((a, b) => b - a)) {
    const s = Math.round(size * 100);
    while (rest >= s) { list.push(size); rest -= s; }
  }
  return { list, under: false, missing: rest * 2 / 100 };
}

export const barWeight = (id, settings) => (LIFTS[id].kind === 'curlbar' ? settings.curlBar : settings.bar);

export function sideText(plates) {
  if (plates.under) return 'lighter than the empty bar';
  if (!plates.list.length) return 'empty bar';
  return `${plates.list.map(p => fmt(p)).join(' + ')} kg on each side`;
}

export function warmups(kg, bar) {
  const to = (x, step) => Math.round(x / step) * step;
  const out = [{ kg: bar, r: 8 }];
  for (const [share, r] of [[0.5, 5], [0.75, 3]]) {
    const w = to(kg * share, 2.5);
    if (w > out.at(-1).kg && w < kg) out.push({ kg: w, r });
  }
  return kg > bar ? out : [];
}

// One-rep max: the average of the Epley and Brzycki formulas.
export const oneRepMax = (kg, r) => (r < 1 || r > 12 || !kg ? 0 : r === 1 ? kg : (kg * (1 + r / 30) + kg * 36 / (37 - r)) / 2);

export const bestMax = (session, id) => Math.max(0, ...(session.lifts?.[id]?.sets ?? []).map(s => oneRepMax(s.kg, s.r)));

export const maxHistory = (sessions, id) => sessions
  .filter(s => s.lifts?.[id]?.sets?.length).sort((a, b) => (a.date < b.date ? -1 : 1))
  .map(s => ({ date: s.date, v: bestMax(s, id) })).filter(x => x.v > 0);

export const countSets = s => Object.values(s.lifts ?? {}).reduce((n, l) => n + l.sets.length, 0);
export const volume = s => Object.entries(s.lifts ?? {}).reduce((n, [id, l]) =>
  n + l.sets.reduce((m, x) => m + (LIFTS[id].kind === 'time' ? 0 : x.kg * x.r * (LIFTS[id].each ? 2 : 1)), 0), 0);

/* ---------- food ---------- */

const r1 = x => Math.round(x * 10) / 10;
export const portionOf = (food, g) => ({
  kcal: Math.round(food.kcal * g / 100), p: r1(food.p * g / 100), f: r1(food.f * g / 100), c: r1(food.c * g / 100),
});
export const sum = list => list.reduce((t, x) => ({ kcal: t.kcal + x.kcal, p: r1(t.p + x.p), f: r1(t.f + x.f), c: r1(t.c + x.c) }), { kcal: 0, p: 0, f: 0, c: 0 });
export const byMeal = list => Object.fromEntries(MEALS.map(m => [m, list.filter(x => x.meal === m)]));

export function mealForHour(h) { return h < 11 ? 'breakfast' : h < 15 ? 'lunch' : h < 17 ? 'snack' : h < 21 ? 'dinner' : 'snack'; }

const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function searchFoods(foods, query) {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return foods;
  return foods.map(f => {
    const name = plain(f.name), all = `${name} ${plain(f.et ?? '')}`;
    if (!words.every(w => all.includes(w))) return null;
    const w = words[0];
    return { f, score: name.startsWith(w) ? 0 : new RegExp(`(^|\\s)${w.replace(/[^\p{L}\p{N}]/gu, '')}`, 'u').test(all) ? 1 : 2 };
  }).filter(Boolean).sort((a, b) => a.score - b.score).map(x => x.f);
}

/* ---------- weight and the Sunday check-in ---------- */

export const weights = days => Object.entries(days).filter(([, d]) => d.weight > 0).map(([date, d]) => ({ date, v: d.weight })).sort((a, b) => (a.date < b.date ? -1 : 1));

export function average7(days, date) {
  const from = addDays(date, -6);
  const v = weights(days).filter(x => x.date >= from && x.date <= date).map(x => x.v);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

export function weekAverage(days, mon) {
  const to = addDays(mon, 6);
  const v = weights(days).filter(x => x.date >= mon && x.date <= to).map(x => x.v);
  return { n: v.length, avg: v.length ? v.reduce((a, b) => a + b, 0) / v.length : null };
}

export function waistChange(days, date) {
  const all = Object.entries(days).filter(([d, x]) => x.waist > 0 && d <= date).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  if (!all.length) return null;
  const last = all.at(-1);
  const before = all.filter(([d]) => diffDays(d, last[0]) >= 10).at(-1);
  return { now: last[1].waist, change: before ? r1(last[1].waist - before[1].waist) : null };
}

// Two drops in a row on the same lift, each over 1.5%, so normal day-to-day noise doesn't count.
export function liftsFalling(sessions) {
  const falling = ['benchH', 'squat', 'dead', 'press'].filter(id => {
    const h = maxHistory(sessions.filter(s => !s.easy && !s.short), id).slice(-3).map(x => x.v);
    return h.length === 3 && h[2] < h[1] * 0.985 && h[1] < h[0] * 0.985;
  });
  return falling.includes('benchH') || falling.length > 1;
}

export function checkin(state, date) {
  const w = weekOf(state.settings.startDate, date);
  const mon = monday(date);
  if (!w || w.n < 4) return { code: 'early', title: 'Too early to judge', text: 'Weeks 1 and 2 are mostly water. The first real check-in is on Sunday of week 4.' };
  const now = weekAverage(state.days, mon), before = weekAverage(state.days, addDays(mon, -14));
  if (before.n < 3) return { code: 'data', title: 'Not enough weigh-ins', text: 'This compares with two weeks ago, and that week has fewer than three weigh-ins. Keep weighing in on at least three mornings a week.' };
  if (now.n < 3) return { code: 'data', title: `${3 - now.n} more weigh-in${now.n === 2 ? '' : 's'} this week`, text: 'Weigh yourself on at least three mornings, then the check-in can compare this week with two weeks ago.' };

  const rate = (before.avg - now.avg) / 2;                    // kg lost per week
  const waist = waistChange(state.days, date);
  const base = { rate, now: now.avg, before: before.avg };
  const kcal = state.settings.targets?.kcal ?? TARGETS.kcal;
  const pace = rate >= 0 ? `You are losing ${fmt(rate, 1)} kg a week.` : `You gained ${fmt(-rate, 1)} kg a week.`;

  if (rate > 0.8) return { ...base, code: 'more', change: 1, title: 'Eat a little more', text: `${pace} That is faster than the plan wants, and it puts muscle at risk.` };
  if (liftsFalling(state.sessions)) return { ...base, code: 'more', change: 1, title: 'Eat a little more', text: `${pace} Your lifts have dropped twice in a row, so you need more fuel.` };
  if (rate >= 0.3) return { ...base, code: 'same', change: 0, title: 'Change nothing', text: `${pace} That is right on plan.` };
  if (waist?.change < 0) return { ...base, code: 'same', change: 0, title: 'Change nothing', text: `The scale is slow, but your waist is down ${fmt(-waist.change, 1)} cm. You are losing fat and holding muscle.` };
  if (kcal - PORTION.kcal < MIN_KCAL) return { ...base, code: 'steps', change: 0, title: 'Walk more', text: `${pace} Your calories are already low, so add 2,000 steps a day.` };
  return { ...base, code: 'less', change: -1, title: 'Eat a little less', text: `${pace} That is slower than the plan wants, and your waist is not shrinking.` };
}

/* ---------- plain-text summary to paste into Claude ---------- */

export function summaryText(state, date) {
  const mon = monday(date), dates = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  const w = weekOf(state.settings.startDate, date);
  const t = targetsFor(state.settings, date);
  const lines = [`Training week ${w ? w.n : 'before start'} (${dateShort(mon)} to ${dateShort(dates[6])})`];
  const a = weekAverage(state.days, mon), b = weekAverage(state.days, addDays(mon, -14));
  if (a.avg) lines.push(`Weight: average ${fmt(a.avg, 1)} kg from ${a.n} weigh-ins${b.avg ? `, two weeks ago ${fmt(b.avg, 1)} kg` : ''}`);
  const waist = waistChange(state.days, dates[6]);
  if (waist) lines.push(`Waist: ${fmt(waist.now, 1)} cm${waist.change != null ? ` (${waist.change > 0 ? '+' : ''}${fmt(waist.change, 1)} cm)` : ''}`);
  const eaten = dates.map(d => state.days[d]?.food ?? []).filter(f => f.length).map(sum);
  if (eaten.length) {
    const m = k => Math.round(eaten.reduce((n, x) => n + x[k], 0) / eaten.length);
    lines.push(`Food: average ${m('kcal')} kcal, ${m('p')} g protein, ${m('f')} g fat, ${m('c')} g carbs over ${eaten.length} logged day${eaten.length > 1 ? 's' : ''} (target ${t.kcal} kcal, ${t.p} g protein)`);
  }
  const steps = dates.map(d => state.days[d]?.steps).filter(n => n > 0);
  if (steps.length) lines.push(`Steps: average ${Math.round(steps.reduce((x, y) => x + y, 0) / steps.length)} over ${steps.length} days`);
  for (const s of state.sessions.filter(s => s.date >= mon && s.date <= dates[6]).sort((x, y) => (x.date < y.date ? -1 : 1))) {
    if (s.type === 'walk') { lines.push(`${dayName(s.date)}: walk, ${s.mins} minutes`); continue; }
    const parts = Object.entries(s.lifts).map(([id, l]) => {
      const L = LIFTS[id], kg = l.sets.at(-1).kg;
      const load = L.kind === 'time' ? '' : kg ? ` ${fmt(kg)} kg` : ' body weight';
      return `${L.short}${load} × ${l.sets.map(x => x.r).join(', ')}${L.kind === 'time' ? ' s' : ''}${l.left != null ? ` (${l.left === 4 ? '4+' : l.left} left)` : ''}`;
    });
    lines.push(`${dayName(s.date)}: ${parts.join('; ')}`);
  }
  return lines.join('\n');
}

/* ---------- numbers ---------- */

export function fmt(x, dp) {
  const v = dp == null ? Math.round(x * 100) / 100 : Math.round(x * 10 ** dp) / 10 ** dp;
  const [i, d] = String(Math.abs(v)).split('.');
  return (v < 0 ? '−' : '') + i.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (dp ? '.' + (d ?? '').padEnd(dp, '0') : d ? '.' + d : '');
}
export const clock = secs => `${Math.floor(Math.max(0, secs) / 60)}:${two(Math.max(0, secs) % 60)}`;

export { walkMinutes };
