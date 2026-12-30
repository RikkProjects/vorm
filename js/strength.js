// How strong you are: one-rep maxes, records, and a careful guess for anything you have not done yet.
import { EX } from './exercises.js';
import { loadsFor } from './loads.js';

// One-rep max: the average of the Epley and Brzycki formulas. Past 15 reps it is only a guess, so it isn't used.
export const oneRepMax = (kg, r) => (r < 1 || r > 15 || !kg ? 0 : r === 1 ? kg : (kg * (1 + r / 30) + kg * 36 / (37 - r)) / 2);

// Exercises that also lift your own body have no one-rep max here, because the app would only count the added weight.
export const hasMax = id => !!EX[id].of;
export const bestMax = (session, id) => (hasMax(id) ? Math.max(0, ...(session.lifts?.[id]?.sets ?? []).map(s => oneRepMax(s.kg, s.r))) : 0);
const byDate = (a, b) => (a.date === b.date ? (a.start ?? 0) - (b.start ?? 0) : a.date < b.date ? -1 : 1);
export const maxHistory = (sessions, id) => sessions.filter(s => s.lifts?.[id]?.sets?.length).sort(byDate).map(s => ({ date: s.date, v: bestMax(s, id) })).filter(x => x.v > 0);
// The best set of each workout, for exercises without a one-rep max.
export const repHistory = (sessions, id) => sessions.filter(s => s.lifts?.[id]?.sets?.length).sort(byDate).map(s => ({ date: s.date, v: Math.max(...s.lifts[id].sets.map(x => x.r)) }));

/* ---------- guessing ---------- */

// Rough one-rep maxes as a share of body weight, for someone new, someone with a year or so, and someone with years behind them.
const TYPICAL = {
  m: { bench: [0.55, 0.85, 1.15], squat: [0.7, 1.1, 1.5], dead: [0.9, 1.35, 1.8], press: [0.35, 0.55, 0.72] },
  f: { bench: [0.35, 0.52, 0.72], squat: [0.55, 0.82, 1.1], dead: [0.7, 1.02, 1.35], press: [0.24, 0.35, 0.47] },
};
const BIG = ['bench', 'squat', 'dead', 'press'];
const TWIN = { press: ['bench', 0.65], bench: ['press', 1 / 0.65], dead: ['squat', 1.2], squat: ['dead', 0.8] };

// Extra body fat doesn't lift, so body weight counts up to a BMI of 27. After 40 the table drops 1% a year.
export const leanish = p => Math.min(p.weight ?? 75, 27 * ((p.height ?? 175) / 100) ** 2);
const typical = (lift, p) => leanish(p) * TYPICAL[p.sex === 'f' ? 'f' : 'm'][lift][p.level ?? 1] * Math.max(0.65, 1 - Math.max(0, (p.age ?? 30) - 40) / 100);

// Your max on one of the big four, and how sure that is: 1 when you did it, less when it is worked out from something else.
function bigMax(lift, s) {
  const done = maxHistory(s.sessions, lift).slice(-3).map(x => x.v), told = l => { const k = s.profile.known?.[l]; return k ? oneRepMax(k.kg, k.r) : 0; };
  if (done.length) return { kg: Math.max(...done), sure: 1 };
  if (told(lift)) return { kg: told(lift), sure: 1 };
  const [twin, x] = TWIN[lift];
  if (told(twin)) return { kg: told(twin) * x, sure: 0.92 };
  // Move the table halfway towards how you compare on the lifts you told us.
  const ratios = BIG.filter(told).map(l => told(l) / typical(l, s.profile));
  const shift = ratios.length ? 1 + (ratios.reduce((a, b) => a + b, 0) / ratios.length - 1) / 2 : 1;
  return { kg: typical(lift, s.profile) * shift, sure: 0.8 };
}
export function maxFor(id, s) {
  const done = maxHistory(s.sessions, id).slice(-3).map(x => x.v);
  if (done.length) return { kg: Math.max(...done), sure: 1 };
  const [lift, share] = EX[id].of, big = bigMax(lift, s);
  return { kg: big.kg * share, sure: id === lift ? big.sure : big.sure * 0.92 };
}

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
// The first weight for an exercise: the heaviest one that should still give enough reps with two left in the tank.
// heavy: even the lightest load you own is probably too much.
export function startOf(item, s) {
  const L = EX[item.id], loads = loadsFor(item.id, s.gear);
  if (!L.of || !loads.length) return { kg: loads[0] ?? 0, r: L.own ? Math.round((item.lo + item.hi) / 2) : Math.round((item.lo + (item.hi - item.lo) * 0.3) / (L.kind === 'time' ? 5 : 1)) * (L.kind === 'time' ? 5 : 1), guess: false, heavy: !loads.length };
  // The weight itself is a careful guess. Whether your lightest one is too much goes by the honest guess.
  const max = maxFor(item.id, s), of = (most, kg) => Math.floor(30 * (most / kg - 1) + 1e-9) - 2, reps = kg => of(max.kg * max.sure, kg);
  const kg = loads.findLast(x => reps(x) >= item.lo) ?? loads[0], real = of(max.kg, kg);
  return { kg, r: clamp(reps(kg), item.lo, item.hi), guess: max.sure < 1, heavy: real < item.lo - 2, reps: real };
}

/* ---------- records ---------- */

// The most reps done at each weight, heaviest first.
export function bestReps(sessions, id) {
  const by = new Map();
  for (const s of [...sessions].sort(byDate)) for (const x of s.lifts?.[id]?.sets ?? []) if (x.r > (by.get(x.kg)?.r ?? 0)) by.set(x.kg, { kg: x.kg, r: x.r, date: s.date });
  return [...by.values()].sort((a, b) => b.kg - a.kg);
}
// A record: you have never done this weight or more for as many reps.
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
