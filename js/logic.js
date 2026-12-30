// All the rules, with no screen code. Every function here is pure, so it can be tested on its own.
import { LIFTS, DAYS, WEEKS, EASY_WEEK, TEST_WEEK, TEST_KG, TARGETS, EASY_EXTRA, PORTION, MIN_KCAL, MEALS, walkMinutes } from './plan.js';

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

// How many sets today. The short version has two, and the easy week drops one from everything.
export const setsFor = (id, week, short) => Math.min(short ? 2 : LIFTS[id].sets, week?.easy ? LIFTS[id].sets - 1 : 9);

// The exercises of one session. short = the 20-minute version: the first two lifts.
export function sessionPlan(day, week, short = false) {
  const D = DAYS[day];
  if (D?.type !== 'lift') return [];
  const ids = short ? D.lifts.slice(0, 2) : D.lifts;
  return ids.map(id => {
    if (id === 'benchH' && week?.inBlock === TEST_WEEK) return { id, sets: 1, test: true, kg: TEST_KG + 10 * (week.block - 1) };
    return { id, sets: setsFor(id, week, short) };
  });
}

/* ---------- what your plates can make ---------- */

export const pairsOf = stock => Object.entries(stock).map(([kg, n]) => [Number(kg), Math.floor(n / 2)]).filter(([, n]) => n > 0).sort((a, b) => b[0] - a[0]);
export const stockKg = stock => Object.entries(stock).reduce((sum, [kg, n]) => sum + kg * n, 0);

// Every set of plates that fits on one side, heaviest on the inside, grouped by its weight.
const cache = new Map();
function sides(stock) {
  const key = JSON.stringify(pairsOf(stock));
  if (cache.has(key)) return cache.get(key);
  let all = [[]];
  for (const [kg, n] of pairsOf(stock)) all = all.flatMap(list => Array.from({ length: n + 1 }, (_, i) => [...list, ...Array(i).fill(kg)]));
  const by = new Map();
  for (const list of all) { const w = list.reduce((a, b) => a + b, 0); by.set(w, [...(by.get(w) ?? []), list]); }
  cache.set(key, by);
  return by;
}

export const barWeight = (id, settings) => (LIFTS[id].kind === 'curlbar' ? settings.curlBar : settings.bar);
export const usesBar = id => LIFTS[id].kind === 'bar' || LIFTS[id].kind === 'curlbar';

// All the weights this exercise can be done with, lightest first.
export function loadsFor(id, settings) {
  const L = LIFTS[id];
  if (usesBar(id)) return [...sides(settings.stock).keys()].sort((a, b) => a - b).map(w => round(barWeight(id, settings) + 2 * w));
  const dial = [...settings.dial].sort((a, b) => a - b);
  return L.kind === 'time' ? [0] : L.kind === 'body' || L.ownWeight ? [0, ...dial] : dial;
}
const round = x => Math.round(x * 100) / 100;
export const fit = (kg, loads) => loads.reduce((best, x) => (Math.abs(x - kg) < Math.abs(best - kg) - 1e-9 ? x : best), loads[0]);
export const stepUp = (kg, loads) => loads.find(x => x > kg + 1e-9) ?? null;
export const stepDown = (kg, loads) => loads.findLast(x => x < kg - 1e-9) ?? null;

const totals = (list, bar) => { let t = bar; return list.map(p => (t = round(t + 2 * p))); };

// How well a set of plates works: lighter sets are reached by only taking plates off, and warm-ups by only adding them.
function score(list, bar, lighter) {
  const steps = totals(list, bar), top = steps.at(-1) ?? bar;
  let s = lighter.filter(kg => kg === bar || steps.includes(kg)).length * 10 - list.length * 0.25;
  if (top >= 70) {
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
export function platesFor(kg, bar, stock, lighter = []) {
  const side = round((kg - bar) / 2);
  if (side < 0) return { list: [], under: true, missing: 0 };
  const by = sides(stock), w = [...by.keys()].filter(x => x <= side + 1e-9).sort((a, b) => b - a)[0];
  const list = by.get(w).reduce((best, x) => (score(x, bar, lighter) > score(best, bar, lighter) + 1e-9 ? x : best));
  return { list, under: false, missing: round((side - w) * 2) };
}

// Everything the bar goes through in one exercise: warm-ups up to the first set, then the working weights.
export function ladder(kgs, bar, stock, warm = false) {
  const work = [...new Set(kgs)].sort((a, b) => b - a), top = work[0];
  const { list } = platesFor(top, bar, stock, work.slice(1)), steps = totals(list, bar);
  const at = kg => (kg <= bar ? [] : steps.includes(kg) ? list.slice(0, steps.indexOf(kg) + 1) : platesFor(kg, bar, stock).list);
  const heat = !warm || top <= bar ? [] : [bar, ...middle(steps.slice(0, -1), top)].filter(Boolean)
    .map((kg, i) => ({ kg, r: i === 0 ? 8 : kg / top <= 0.62 ? 5 : kg / top <= 0.78 ? 4 : kg / top <= 0.88 ? 2 : 1 }));
  return { at, heat };
}

export const sideText = list => (list.length ? `${list.map(p => fmt(p)).join(' + ')} on each side` : 'Empty bar');

const count = list => [...new Set(list)].map(p => { const n = list.filter(x => x === p).length; return n > 1 ? `${n} × ${fmt(p)}` : fmt(p); }).join(' and ');
export function changeText(from, to) {
  let k = 0; while (k < from.length && from[k] === to[k]) k++;
  const off = from.slice(k), on = to.slice(k);
  if (!off.length && !on.length) return '';
  if (!on.length) return `Take ${count(off)} off each side`;
  if (!off.length) return `Add ${count(on)} to each side`;
  return `Each side: ${count(off)} off, ${count(on)} on`;
}

/* ---------- the next-weight rule ----------
   Your plates make the bar jump 10 kg at a time, and that costs several reps. So every set climbs on its own:
   it adds reps until the maths says the next weight still gives you enough of them, then that one set moves up. */

const CAP = 20;                                             // never ask for more reps than this
const SPARE = 1;                                            // reps left in the tank, when you don't say

const epley = (kg, r) => kg * (1 + r / 30);
export const repsAt = (kg, r, left, to) => Math.floor(30 * (epley(kg, r + left) / to - 1) + 1e-9) - SPARE;

// Reps a set needs at this weight before it moves up to the next one.
export function goalReps(id, kg, settings, left = SPARE) {
  const L = LIFTS[id], next = stepUp(kg, loadsFor(id, settings));
  if (L.kind === 'body' || L.kind === 'time') return L.hi;
  if (next == null) return null;
  if (!kg || L.ownWeight) return L.hi;
  return Math.min(CAP, Math.max(L.hi, Math.ceil(next * (30 + SPARE + L.lo) / kg - 30 - left - 1e-9)));
}

const usable = (sessions, id) => sessions
  .filter(s => !s.easy && s.lifts?.[id]?.sets?.length && !s.lifts[id].test)
  .sort((a, b) => (a.date === b.date ? a.start - b.start : a.date < b.date ? -1 : 1));
export const lastTime = (id, sessions, beforeId) => usable(sessions.filter(s => s.id !== beforeId), id).at(-1) ?? null;

// Sets before the heaviest one were you feeling your way up, so they don't count.
const working = sets => { const top = Math.max(...sets.map(s => s.kg)); return sets.slice(sets.findIndex(s => s.kg === top)); };
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// The plan for the next session of one exercise: n sets, each with a weight, reps to aim for, and the reps that move it up.
export function nextSets(id, sessions, settings, n = LIFTS[id].sets, { date, easy } = {}) {
  const L = LIFTS[id], loads = loadsFor(id, settings), past = usable(sessions, id), timed = L.kind === 'time';
  const row = (kg, r, code, from) => ({ kg, r, goal: goalReps(id, kg, settings), code, from });
  // was: the set this one continues from. Sets can swap places, so each keeps its own past.
  const give = (code, text, sets) => ({ code, text, sets: sets.map(({ kg, r, goal, s }) => ({ kg, r, goal, was: s ? { kg: s.kg, r: s.r } : null })) });

  if (!past.length) {
    const kg = fit(settings.starts?.[id] ?? L.start, loads);
    return give('start', L.guess ? 'First time, so this is a careful guess. If a set feels too easy, go one step heavier for the next.' : 'Your starting weight.', Array.from({ length: n }, () => row(kg, L.aim)));
  }

  const lift = past.at(-1).lifts[id], said = lift.left == null ? SPARE : Math.min(4, lift.left);
  const done = working(lift.sets), before = past.length > 1 ? working(past.at(-2).lifts[id].sets) : [];
  const was = i => done[i] ?? done.at(-1);
  // You answer for the last set. Earlier sets had at least that much left, so "none left" only holds back the last one.
  const leftIn = i => (i < done.length - 1 ? Math.max(said, SPARE) : said);

  if (easy) return give('easy', 'Easy week: same weights, fewer sets, and stop well before it gets hard.', Array.from({ length: n }, (_, i) => ({ ...row(fit(was(i).kg, loads), Math.max(L.lo, was(i).r - (timed ? 10 : 2))), s: was(i) })));

  if (L.kind === 'body' || timed) {
    const rows = Array.from({ length: n }, (_, i) => ({ ...row(fit(was(i).kg, loads), Math.min(L.hi, was(i).r + (timed ? 5 : 1))), s: was(i) }));
    if (done.length >= Math.min(2, n) && done.every(s => s.r >= L.hi)) return give('harder', L.harder ? `Every set reached ${L.hi}. To make it harder, ${L.harder}.` : `Every set reached ${L.hi} seconds. Hold it there.`, rows);
    return give('reps', `Beat last time: ${done.map(s => s.r).join(', ')}${timed ? ' seconds' : ''}.`, rows);
  }

  const longGap = date && diffDays(past.at(-1).date, date) > 21;
  let rows = Array.from({ length: n }, (_, i) => {
    const s = was(i), left = leftIn(i), p = before[i] ?? before.at(-1), here = fit(s.kg, loads), next = stepUp(here, loads), lower = stepDown(here, loads);
    const goal = goalReps(id, here, settings) ?? CAP;
    if (longGap && lower != null) return { ...row(lower, clamp(s.kg ? repsAt(s.kg, s.r, left, lower) - 2 : L.lo, L.lo, goal), 'back', s.kg), s };
    if (here !== s.kg) return { ...row(here, clamp(s.kg ? repsAt(s.kg, s.r, left, here) : L.aim, L.lo, goal), 'hold', s.kg), s };
    if (next != null && s.r >= goalReps(id, here, settings, left)) {
      const further = stepUp(next, loads), to = further != null && s.kg && !L.ownWeight && repsAt(s.kg, s.r, left, further) >= L.lo ? further : next;
      return { ...row(to, s.kg && !L.ownWeight ? clamp(repsAt(s.kg, s.r, left, to), L.lo, CAP) : L.lo + 1, 'up', s.kg), s };
    }
    if (s.r < L.lo) {
      if (p && p.kg >= here && p.r < L.lo && lower != null) return { ...row(lower, clamp(s.kg ? repsAt(s.kg, s.r, left, lower) : L.lo, L.lo, goalReps(id, lower, settings) ?? CAP), 'down', s.kg), s };
      return { ...row(here, L.lo, 'again', s.kg), s };
    }
    // Leave about one rep in the tank: 4 or more left means aim three higher, none left means repeat it.
    return { ...row(here, clamp(s.r + (left ? Math.max(1, left - 1) : 0), L.lo, goal), next == null ? 'max' : 'hold', s.kg), s };
  }).sort((a, b) => b.kg - a.kg);                            // heaviest first, so plates only come off

  // The first set waits if it would get more than one step ahead of the last.
  const limit = stepUp(rows.at(-1).kg, loads) ?? Infinity;
  rows = rows.map(r => (r.kg <= limit ? r : { ...row(limit, r.s.kg === limit ? r.s.r : clamp(repsAt(r.s.kg, r.s.r, SPARE, limit), L.lo, CAP), 'hold', r.s.kg), s: r.s }));

  const which = code => { const i = rows.map((r, k) => (r.code === code ? k + 1 : 0)).filter(Boolean); return i.length === n ? (n > 1 ? `All ${n} sets` : 'The set') : i.length === 1 ? `Set ${i[0]}` : `Sets ${i.slice(0, -1).join(', ')} and ${i.at(-1)}`; };
  const many = code => rows.filter(r => r.code === code).length, one = code => rows.find(r => r.code === code);
  const verb = (code, a, b) => (many(code) === 1 ? a : b), last = rows.at(-1);
  if (many('back')) return give('back', `It has been more than three weeks, so start one step lighter: ${fmt(rows[0].kg)} kg.`, rows);
  if (many('up')) return give('up', `${which('up')} ${verb('up', 'moves', 'move')} up to ${fmt(one('up').kg)} kg.${many('up') < n ? ' The rest stay where they are.' : ''}`, rows);
  if (many('down')) return give('down', `${which('down')} ${verb('down', 'drops', 'drop')} to ${fmt(one('down').kg)} kg, after two sessions under ${L.lo} reps.`, rows);
  if (many('again')) return give('again', `Same weights again. Last time a set fell under ${L.lo} reps.`, rows);
  if (many('max') === n) return give('max', `${usesBar(id) ? 'That is every plate you own' : 'The dumbbell is at its heaviest'}, so keep adding reps.`, rows);
  return give('hold', L.ownWeight && !last.kg ? `Same again. A set moves up to ${fmt(stepUp(0, loads))} kg once it reaches ${last.goal} reps.` : `Same weights. ${last.goal} reps at ${fmt(last.kg)} kg moves a set up to ${fmt(stepUp(last.kg, loads))}.`, rows);
}

// One exercise, ready to show or start: its sets, the reason for them, and the warm-up.
export function planItem(p, { week, sessions, settings, date }) {
  const L = LIFTS[p.id];
  const next = p.test ? { code: 'test', text: 'Test day. Warm up well, set the safety bars, then one all-out set with clean reps.', sets: [{ kg: fit(p.kg, loadsFor(p.id, settings)), r: 5, goal: null, was: null }] }
    : nextSets(p.id, sessions, settings, p.sets, { date, easy: week?.easy });
  const heat = usesBar(p.id) && L.main ? ladder(next.sets.map(s => s.kg), barWeight(p.id, settings), settings.stock, true).heat : [];
  return { id: p.id, test: !!p.test, code: next.code, text: next.text, sets: next.sets, heat };
}
export const sessionItems = ({ day, week, short = false, ...rest }) => sessionPlan(day, week, short).map(p => planItem(p, { week, ...rest }));

/* ---------- strength, records and muscles ---------- */

// One-rep max: the average of the Epley and Brzycki formulas. Past 15 reps it is only a guess, so it isn't used.
export const oneRepMax = (kg, r) => (r < 1 || r > 15 || !kg ? 0 : r === 1 ? kg : (kg * (1 + r / 30) + kg * 36 / (37 - r)) / 2);

// Exercises that also lift your own body have no one-rep max here, because the app would only count the added weight.
export const bestMax = (session, id) => (LIFTS[id].kind === 'body' || LIFTS[id].ownWeight ? 0 : Math.max(0, ...(session.lifts?.[id]?.sets ?? []).map(s => oneRepMax(s.kg, s.r))));

export const maxHistory = (sessions, id) => sessions
  .filter(s => s.lifts?.[id]?.sets?.length).sort((a, b) => (a.date < b.date ? -1 : 1))
  .map(s => ({ date: s.date, v: bestMax(s, id) })).filter(x => x.v > 0);

// The most reps done at each weight, heaviest first.
export function bestReps(sessions, id) {
  const by = new Map();
  for (const s of [...sessions].sort((a, b) => (a.date < b.date ? -1 : 1))) for (const x of s.lifts?.[id]?.sets ?? []) if (x.r > (by.get(x.kg)?.r ?? 0)) by.set(x.kg, { kg: x.kg, r: x.r, date: s.date });
  return [...by.values()].sort((a, b) => b.kg - a.kg);
}
// A record: nobody, meaning you, has done this weight or more for as many reps before.
export function isRecord(before, id, set) {
  const all = before.flatMap(s => s.lifts?.[id]?.sets ?? []);
  return all.length > 0 && set.r > 0 && !all.some(x => x.kg >= set.kg && x.r >= set.r);
}
export function recordsIn(session, before) {
  return Object.entries(session.lifts ?? {}).map(([id, l]) => {
    const best = l.sets.filter((x, i) => isRecord(before, id, x) && !l.sets.slice(0, i).some(y => y.kg >= x.kg && y.r >= x.r));
    return best.length ? { id, ...best.sort((a, b) => oneRepMax(b.kg, b.r) - oneRepMax(a.kg, a.r) || b.r - a.r)[0] } : null;
  }).filter(Boolean);
}

export function muscleSets(sessions) {
  const out = {};
  for (const s of sessions) for (const [id, l] of Object.entries(s.lifts ?? {})) for (const [m, share] of Object.entries(LIFTS[id]?.works ?? {})) out[m] = (out[m] ?? 0) + share * l.sets.length;
  return out;
}
export function plannedMuscles(week) {
  const out = {};
  for (let d = 0; d < 7; d++) for (const p of sessionPlan(d, week)) for (const [m, share] of Object.entries(LIFTS[p.id].works)) out[m] = (out[m] ?? 0) + share * p.sets;
  return out;
}

export const countSets = s => Object.values(s.lifts ?? {}).reduce((n, l) => n + l.sets.length, 0);
export const volume = s => Object.entries(s.lifts ?? {}).reduce((n, [id, l]) =>
  n + l.sets.reduce((m, x) => m + (LIFTS[id].kind === 'time' ? 0 : x.kg * x.r * (LIFTS[id].each ? 2 : 1)), 0), 0);

// "80 kg × 4, 70 kg × 8, 7"
export function setsText(id, sets) {
  const L = LIFTS[id], groups = [];
  for (const s of sets) { const g = groups.at(-1); if (g?.kg === s.kg) g.r.push(s.r); else groups.push({ kg: s.kg, r: [s.r] }); }
  if (L.kind === 'time') return `${sets.map(s => s.r).join(', ')} s`;
  return groups.map((g, i) => `${g.kg ? `${fmt(g.kg)} kg` : i ? 'body weight' : 'Body weight'} × ${g.r.join(', ')}`).join(', ');
}
// "3 × 60 kg" or "1 × 80, 2 × 70 kg"
export function planText(id, sets) {
  const L = LIFTS[id], by = [];
  for (const s of sets) { const g = by.at(-1); if (g?.kg === s.kg) g.n++; else by.push({ kg: s.kg, n: 1 }); }
  if (L.kind === 'time') return `${sets.length} × ${sets[0].r} s`;
  if (by.every(g => !g.kg)) return `${sets.length} × ${sets[0].r} reps`;
  const loaded = by.filter(g => g.kg).length;
  return by.map((g, i) => `${g.n} × ${g.kg ? `${fmt(g.kg)}${i === loaded - 1 ? ' kg' : ''}` : 'body weight'}`).join(', ');
}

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
    const parts = Object.entries(s.lifts).map(([id, l]) => `${LIFTS[id].short} ${setsText(id, l.sets).toLowerCase()}${l.left != null ? ` (${l.left === 4 ? '4+' : l.left} left)` : ''}`);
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
