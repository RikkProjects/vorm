// The rules of training and eating, with no screen code. s is always the whole saved state.
import { EX } from './exercises.js';
import { loadsFor, usesBar, barWeight, ladder, fit, stepUp, stepDown } from './loads.js';
import { oneRepMax, bestMax, maxHistory, startOf } from './strength.js';
import { intervalsFor, cardioName } from './coach.js';
import { t, tr, fmt, kg as kgText, unit, signed, dayName, dateShort, parse, and } from './i18n.js';

export { oneRepMax, bestMax, maxHistory };

/* ---------- dates: always local, stored as YYYY-MM-DD ---------- */

const two = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
export const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
export const dayIndex = s => (parse(s).getDay() + 6) % 7;             // Monday = 0
export const monday = s => addDays(s, -dayIndex(s));

/* ---------- where we are in the plan ---------- */

// Blocks of twelve weeks: week 8 is easy, week 12 tests a lift you told us about.
export const WEEKS = 12, EASY_WEEK = 8, TEST_WEEK = 12;
export function weekOf(startDate, date) {
  const days = diffDays(startDate, date);
  if (days < 0) return null;
  const n = Math.floor(days / 7) + 1, inBlock = (n - 1) % WEEKS + 1;
  return { n, inBlock, block: Math.floor((n - 1) / WEEKS) + 1, easy: inBlock === EASY_WEEK };
}

/* ---------- cardio ---------- */

// Easy cardio gets longer over the first weeks. Running is harder on your legs, so it starts shorter.
export const easyMinutes = (n, kind) => (kind === 'run' ? [20, 25, 30] : [30, 40, 45])[!n || n <= 2 ? 0 : n <= 4 ? 1 : 2];
// The cardio of a day: what kind, how long, and the rounds when it is a day for intervals. The easy week has easy cardio only.
export function cardioOf(s, week, hard) {
  const rounds = hard && !week?.easy ? intervalsFor(s.profile, week?.n) : null;
  return { kind: s.plan.cardio, rounds, mins: rounds?.mins ?? easyMinutes(week?.n, s.plan.cardio) };
}
// The parts of an interval workout, one after the other.
export const partsOf = r => [{ kind: 'warm', secs: r.warm * 60 }, ...Array.from({ length: r.rounds }, (_, i) => [{ kind: 'hard', secs: r.hard * 60, n: i + 1 }, { kind: 'easy', secs: r.easy * 60, n: i + 1 }]).flat().slice(0, -1), { kind: 'cool', secs: r.cool * 60 }];

// In the easy week you eat what you burn, so the food target goes up by what you were cutting.
export function targetsFor(s, date) {
  const t0 = s.settings.targets, extra = weekOf(s.settings.startDate, date)?.easy ? Math.max(0, (t0.burn ?? 0) - t0.kcal) : 0;
  return extra ? { ...t0, kcal: t0.kcal + extra, c: t0.c + Math.round(extra / 20) * 5, easy: extra } : t0;
}

// How many sets today. The 20-minute version has two, and the easy week drops one from everything.
export const setsToday = (item, week, short) => Math.min(short ? 2 : item.sets, week?.easy ? Math.max(1, item.sets - 1) : 9);

// The exercises of one day. short: the first two only.
export function dayItems(s, day, week, short = false) {
  const D = s.plan.week[day];
  if (D?.type !== 'lift') return [];
  return (short ? D.items.slice(0, 2) : D.items).map(i => {
    const test = week?.inBlock === TEST_WEEK && s.plan.test?.id === i.id && !i.role;
    return test ? { ...i, sets: 1, test: true, kg: testKg(s, week) } : { ...i, sets: setsToday(i, week, short) };
  });
}
// The first time it is the weight from your profile, twelve weeks later 90% of your best lately.
function testKg(s, week) {
  const { id, kg } = s.plan.test, best = Math.max(0, ...maxHistory(s.sessions, id).slice(-6).map(x => x.v));
  return week.block < 2 ? kg : Math.max(kg, best * 0.9);
}

/* ---------- the next-weight rule ----------
   Every set climbs on its own: it adds reps until the maths says the next weight still gives you enough of them,
   then that one set moves up. With small plates that is the top of the rep range. With big ones it takes more. */

const CAP = 20;                                             // never ask for more reps than this
const SPARE = 1;                                            // reps left in the tank, when you don't say
const isBody = L => L.kind === 'body' || L.kind === 'time' || L.kind === 'band';

const epley = (kg, r) => kg * (1 + r / 30);
export const repsAt = (kg, r, left, to) => Math.floor(30 * (epley(kg, r + left) / to - 1) + 1e-9) - SPARE;

// Reps a set needs at this weight before it moves up to the next one.
export function goalReps(item, kg, gear, left = SPARE) {
  const L = EX[item.id];
  if (isBody(L)) return item.hi;
  const next = stepUp(kg, loadsFor(item.id, gear));
  if (next == null) return null;
  if (!kg || L.own) return item.hi;
  return Math.min(CAP, Math.max(item.hi, Math.ceil(next * (30 + SPARE + item.lo) / kg - 30 - left - 1e-9)));
}

const role = x => x.role ?? 'h';
const usable = (sessions, item) => sessions
  .filter(s => !s.easy && s.lifts?.[item.id]?.sets?.length && !s.lifts[item.id].test && role(s.lifts[item.id]) === role(item))
  .sort((a, b) => (a.date === b.date ? a.start - b.start : a.date < b.date ? -1 : 1));

// Sets before the heaviest one were you feeling your way up, so they don't count.
const working = sets => { const top = Math.max(...sets.map(s => s.kg)); return sets.slice(sets.findIndex(s => s.kg === top)); };
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// The plan for the next session of one exercise: item.sets sets, each with a weight, reps to aim for, and the reps that move it up.
export function nextSets(item, s, { date, easy } = {}) {
  const { id, lo, hi, sets: n } = item, L = EX[id], loads = loadsFor(id, s.gear), past = usable(s.sessions, item), timed = L.kind === 'time';
  const row = (kg, r, code, from) => ({ kg, r, goal: goalReps(item, kg, s.gear), code, from });
  // was: the set this one continues from. Sets can swap places, so each keeps its own past.
  const give = (code, text, sets) => ({ code, text, sets: sets.map(({ kg, r, goal, s: old }) => ({ kg, r, goal, was: old ? { kg: old.kg, r: old.r } : null })) });

  const last = past.at(-1)?.lifts[id], moved = last?.range && Math.abs(last.range[1] - hi) > 2 && !isBody(L);
  if (!last || moved) {
    const from = startOf(item, s);
    return give('start', moved ? t`Your plan has a new number of reps, so the weight is worked out again from your best sets.` : timed ? t`First time: stop when you can't hold the position well any more.` : !from.kg ? t`First time: stop each set when you could still do one or two more reps.` : from.guess ? t`First time, so this weight is a careful guess. If a set feels too easy, go a little heavier on the next one.` : t`Your starting weight, based on what you told Vorm you can lift.`, Array.from({ length: n }, () => row(from.kg, from.r)));
  }

  const said = last.left == null ? SPARE : Math.min(4, last.left);
  const done = working(last.sets), before = past.length > 1 ? working(past.at(-2).lifts[id].sets) : [];
  const was = i => done[i] ?? done.at(-1);
  // You answer for the last set. Earlier sets had at least that much left, so "none left" only holds back the last one.
  const leftIn = i => (i < done.length - 1 ? Math.max(said, SPARE) : said);

  if (easy) return give('easy', t`Easy week: same weights, fewer sets. Stop each set well before it gets hard.`, Array.from({ length: n }, (_, i) => ({ ...row(fit(was(i).kg, loads), Math.max(lo, was(i).r - (timed ? 10 : 2))), s: was(i) })));

  if (isBody(L)) {
    const rows = Array.from({ length: n }, (_, i) => ({ ...row(fit(was(i).kg, loads), Math.min(hi, was(i).r + (timed ? 5 : 1))), s: was(i) }));
    const list = done.map(x => x.r).join(', ');
    if (done.length >= Math.min(2, n) && done.every(x => x.r >= hi)) return give('harder', timed ? t`You held every set for ${hi} seconds. To make it harder: ${tr(L.harder)}.` : t`You did ${hi} reps in every set. To make it harder: ${tr(L.harder)}.`, rows);
    return give('reps', timed ? t`Try to beat last time: ${list} seconds.` : t`Try to beat last time: ${list}.`, rows);
  }

  const longGap = date && diffDays(past.at(-1).date, date) > 21;
  let rows = Array.from({ length: n }, (_, i) => {
    const w = was(i), left = leftIn(i), p = before[i] ?? before.at(-1), here = fit(w.kg, loads), next = stepUp(here, loads), lower = stepDown(here, loads);
    const goal = goalReps(item, here, s.gear) ?? CAP;
    if (longGap && lower != null) return { ...row(lower, clamp(w.kg ? repsAt(w.kg, w.r, left, lower) - 2 : lo, lo, goal), 'back', w.kg), s: w };
    if (here !== w.kg) return { ...row(here, clamp(w.kg && here ? repsAt(w.kg, w.r, left, here) : lo, lo, goal), 'hold', w.kg), s: w };
    if (next != null && w.r >= goalReps(item, here, s.gear, left)) {
      const further = stepUp(next, loads), to = further != null && w.kg && !L.own && repsAt(w.kg, w.r, left, further) >= lo ? further : next;
      return { ...row(to, w.kg && !L.own ? clamp(repsAt(w.kg, w.r, left, to), lo, CAP) : lo + 1, 'up', w.kg), s: w };
    }
    if (w.r < lo) {
      if (p && p.kg >= here && p.r < lo && lower != null) return { ...row(lower, clamp(w.kg && lower ? repsAt(w.kg, w.r, left, lower) : lo, lo, goalReps(item, lower, s.gear) ?? CAP), 'down', w.kg), s: w };
      return { ...row(here, lo, 'again', w.kg), s: w };
    }
    // Leave about one rep in the tank: 4 or more left means aim three higher, none left means repeat it.
    return { ...row(here, clamp(w.r + (left ? Math.max(1, left - 1) : 0), lo, goal), next == null ? 'max' : 'hold', w.kg), s: w };
  }).sort((a, b) => b.kg - a.kg);                            // heaviest first, so plates only come off

  // The first set waits if it would get more than one step ahead of the last.
  const limit = stepUp(rows.at(-1).kg, loads) ?? Infinity;
  rows = rows.map(r => (r.kg <= limit ? r : { ...row(limit, r.s.kg === limit ? r.s.r : clamp(repsAt(r.s.kg, r.s.r, SPARE, limit), lo, CAP), 'hold', r.s.kg), s: r.s }));

  const at = code => rows.map((r, k) => (r.code === code ? k + 1 : 0)).filter(Boolean), one = code => kgText(rows.find(r => r.code === code).kg), end = rows.at(-1);
  if (at('back').length) return give('back', t`The last time was more than three weeks ago, so start a little lighter: ${kgText(rows[0].kg)}.`, rows);
  if (at('up').length) {
    const up = at('up');
    return give('up', up.length === n ? t`Every set goes up to ${one('up')}.` : up.length === 1 ? t`Set ${up[0]} goes up to ${one('up')}. The others stay the same.` : t`Sets ${and(up)} go up to ${one('up')}. The others stay the same.`, rows);
  }
  if (at('down').length) return give('down', t`Twice in a row you got fewer than ${lo} reps, so the weight goes down to ${one('down')}.`, rows);
  if (at('again').length) return give('again', t`Same weights again, because one set had fewer than ${lo} reps last time.`, rows);
  if (at('max').length === n) return give('max', usesBar(id) ? t`All your plates are on the bar, so add reps instead.` : t`This is the heaviest weight you have, so add reps instead.`, rows);
  const up = stepUp(end.kg, loads);
  return give('hold', L.own && !end.kg ? t`Same as last time. Once you do ${end.goal} reps in a set, it goes up to ${kgText(up)}.` : up == null ? t`Same weights. Add a rep where you can.` : t`Same weights. Once you do ${end.goal} reps with ${kgText(end.kg)}, the set goes up to ${kgText(up)}.`, rows);
}

// One exercise, ready to show or start: its sets, the reason for them, and the warm-up.
export function ready(item, s, { date, week } = {}) {
  const L = EX[item.id];
  const next = item.test ? { code: 'test', text: t`Test day. Warm up well and set the safety bars. Then do one set with as many clean reps as you can.`, sets: [{ kg: fit(item.kg, loadsFor(item.id, s.gear)), r: 5, goal: null, was: null }] }
    : nextSets(item, s, { date, easy: week?.easy });
  const heat = usesBar(item.id) && L.main ? ladder(next.sets.map(x => x.kg), barWeight(item.id, s.gear), s.gear.plates, true).heat : [];
  return { ...item, code: next.code, text: next.text, plan: next.sets, heat };
}
export const readyDay = (s, day, week, date, short) => dayItems(s, day, week, short).map(i => ready(i, s, { date, week }));

/* ---------- muscles, volume and text ---------- */

export function muscleSets(sessions) {
  const out = {};
  for (const s of sessions) for (const [id, l] of Object.entries(s.lifts ?? {})) for (const [m, share] of Object.entries(EX[id]?.works ?? {})) out[m] = (out[m] ?? 0) + share * l.sets.length;
  return out;
}
export function plannedMuscles(s, week) {
  const out = {};
  for (let d = 0; d < 7; d++) for (const i of dayItems(s, d, week)) for (const [m, share] of Object.entries(EX[i.id].works)) out[m] = (out[m] ?? 0) + share * i.sets;
  return out;
}

export const countSets = s => Object.values(s.lifts ?? {}).reduce((n, l) => n + l.sets.length, 0);
export const volume = s => Object.entries(s.lifts ?? {}).reduce((n, [id, l]) => n + l.sets.reduce((m, x) => m + (EX[id].kind === 'time' ? 0 : x.kg * x.r * (EX[id].each || EX[id].need.some(w => w.includes('db2')) ? 2 : 1)), 0), 0);

// "80 kg × 4, 70 kg × 8, 7"
export function setsText(id, sets) {
  const groups = [];
  if (EX[id].kind === 'time') return t`${sets.map(s => s.r).join(', ')} s`;
  for (const s of sets) { const g = groups.at(-1); if (g?.kg === s.kg) g.r.push(s.r); else groups.push({ kg: s.kg, r: [s.r] }); }
  return groups.map(g => `${g.kg ? `${kgText(g.kg)} × ` : groups.length > 1 ? `${t`body weight`} × ` : '× '}${g.r.join(', ')}`).join(', ');
}
// "3 × 60 kg" or "1 × 80, 2 × 70 kg"
export function planText(id, sets) {
  const by = [];
  for (const s of sets) { const g = by.at(-1); if (g?.kg === s.kg) g.n++; else by.push({ kg: s.kg, n: 1 }); }
  if (EX[id].kind === 'time') return t`${sets.length} × ${sets[0].r} s`;
  if (by.every(g => !g.kg)) return t`${sets.length} × ${sets[0].r} reps`;
  const loaded = by.filter(g => g.kg).length;
  return by.map((g, i) => `${g.n} × ${g.kg ? (i === loaded - 1 ? kgText(g.kg) : fmt(g.kg)) : t`body weight`}`).join(', ');
}
export const eachText = id => ({ leg: t`per leg`, arm: t`per arm`, side: t`per side` })[EX[id].each] ?? '';
export const handText = id => (EX[id].need.some(way => way.includes('db2')) ? t`in each hand` : '');

/* ---------- food ---------- */

export const MEALS = ['breakfast', 'lunch', 'snack', 'dinner'];
const r1 = x => Math.round(x * 10) / 10;
export const portionOf = (food, g) => ({ kcal: Math.round(food.kcal * g / 100), p: r1(food.p * g / 100), f: r1(food.f * g / 100), c: r1(food.c * g / 100) });
export const sum = list => list.reduce((a, x) => ({ kcal: a.kcal + x.kcal, p: r1(a.p + x.p), f: r1(a.f + x.f), c: r1(a.c + x.c) }), { kcal: 0, p: 0, f: 0, c: 0 });
export const byMeal = list => Object.fromEntries(MEALS.map(m => [m, list.filter(x => x.meal === m)]));
// day.skip: meals you left empty on purpose. A meal is open while it has no food and isn't skipped, so nobody knows yet if you ate it.
export const isSkipped = (day, m) => !!day?.skip?.includes(m) && !day.food?.some(x => x.meal === m);
export const openMeals = day => MEALS.filter(m => !day?.skip?.includes(m) && !day?.food?.some(x => x.meal === m));
// A day is complete once breakfast, lunch and dinner are filled in or skipped. Only then does it say how much you really ate. Snacks are extra.
export const isComplete = day => !!(day?.food?.length || day?.skip?.length) && !openMeals(day).some(m => m !== 'snack');
export const mealForHour = h => (h < 11 ? 'breakfast' : h < 15 ? 'lunch' : h < 17 ? 'snack' : h < 21 ? 'dinner' : 'snack');

// What you ate on the complete days between two dates, on average, next to what you were aiming for.
export function eatenOn(s, from, to) {
  const days = Array.from({ length: diffDays(from, to) + 1 }, (_, i) => addDays(from, i)).filter(d => isComplete(s.days[d])), all = days.map(d => sum(s.days[d].food ?? [])), goals = days.map(d => targetsFor(s, d)), avg = (l, k) => (l.length ? l.reduce((n, x) => n + x[k], 0) / l.length : 0);
  return { n: days.length, kcal: avg(all, 'kcal'), p: avg(all, 'p'), f: avg(all, 'f'), c: avg(all, 'c'), goal: { kcal: avg(goals, 'kcal'), p: avg(goals, 'p') } };
}

/* ---------- weight and the weekly check-in ---------- */

export const weights = days => Object.entries(days).filter(([, d]) => d.weight > 0).map(([date, d]) => ({ date, v: d.weight })).sort((a, b) => (a.date < b.date ? -1 : 1));
const mean = v => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
export const average7 = (days, date) => { const from = addDays(date, -6); return mean(weights(days).filter(x => x.date >= from && x.date <= date).map(x => x.v)); };
export function weekAverage(days, mon) {
  const v = weights(days).filter(x => x.date >= mon && x.date <= addDays(mon, 6)).map(x => x.v);
  return { n: v.length, avg: mean(v) };
}
export function waistChange(days, date) {
  const all = Object.entries(days).filter(([d, x]) => x.waist > 0 && d <= date).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  if (!all.length) return null;
  const last = all.at(-1), before = all.filter(([d]) => diffDays(d, last[0]) >= 10).at(-1);
  return { now: last[1].waist, change: before ? r1(last[1].waist - before[1].waist) : null };
}

// The big lifts of your plan, the ones with a strength chart.
export function bigLifts(s) {
  const ids = [...new Set(s.plan.week.flatMap(d => d.items ?? []).map(i => i.id))], rank = id => (['bench', 'squat', 'dead', 'press'].includes(id) ? 0 : EX[id].main ? 1 : 2);
  return ids.filter(id => EX[id].of && !EX[id].iso).sort((a, b) => rank(a) - rank(b)).slice(0, 4);
}

// Two drops in a row on the same lift, each over 1.5%, so normal day-to-day noise doesn't count.
export function liftsFalling(s) {
  const falling = bigLifts(s).filter(id => {
    const h = maxHistory(s.sessions.filter(x => !x.easy && !x.short), id).slice(-3).map(x => x.v);
    return h.length === 3 && h[2] < h[1] * 0.985 && h[1] < h[0] * 0.985;
  });
  return falling.length > 1 || falling.includes(s.plan.test?.id);
}

export const PORTION = { kcal: 240, c: 60 };          // one portion of carbs, the step the check-in changes food by
// How fast body weight should fall, in kilos a week. Below zero means gaining.
export const PACE = { lose: [0.3, 0.8], recomp: [-0.1, 0.5], build: [-0.4, -0.1], strong: [-0.25, 0.25], stamina: [-0.25, 0.25], fit: [-0.25, 0.25] };

// Looks at your weight, and at what you really ate when enough days are complete. to: the new calorie target it suggests, if any.
export const ENOUGH_DAYS = 7;                         // of the last 14
export function checkin(s, date) {
  const w = weekOf(s.settings.startDate, date), mon = monday(date), goal = s.profile.goal;
  if (!w || w.n < 4) return { code: 'early', title: t`Too early to judge`, text: goal === 'lose' ? t`In the first two weeks you mostly lose water. The first real check-in comes at the end of week 4.` : t`The first real check-in comes at the end of week 4.` };
  const now = weekAverage(s.days, mon), before = weekAverage(s.days, addDays(mon, -14));
  if (before.n < 3) return { code: 'data', title: t`Not enough weigh-ins`, text: t`To compare, Vorm needs three weigh-ins from two weeks ago, and there are fewer. Weigh yourself on at least three mornings a week from now on.` };
  if (now.n < 3) return { code: 'data', title: t`${3 - now.n} more weigh-ins this week`, text: t`Weigh yourself on at least three mornings, so this week can be compared with two weeks ago.` };

  const rate = (before.avg - now.avg) / 2, [slow, fast] = PACE[goal], waist = waistChange(s.days, date), { kcal, floor = 2000 } = s.settings.targets;
  // under, over: you ate at least 150 kcal a day less or more than your target, so your weight says little about the target itself.
  const ate = eatenOn(s, addDays(date, -13), date), known = ate.n >= ENOUGH_DAYS, off = known ? Math.round((ate.kcal - ate.goal.kcal) / 10) * 10 : 0, under = off <= -150, over = off >= 150, about = Math.round(ate.kcal / 10) * 10, round = n => Math.round(n / 50) * 50;
  const base = { rate, now: now.avg, before: before.avg, days: ate.n, known, to: null }, really = t`You really ate about ${about} kcal a day, so the new target starts from there.`;
  const pace = Math.abs(rate) < 0.05 ? t`Your weight is steady.` : rate > 0 ? t`You are losing ${kgText(rate, 1)} a week.` : t`You are gaining ${kgText(-rate, 1)} a week.`;
  const more = why => (under ? { ...base, code: 'eat', title: t`Eat up to your target`, text: `${pace} ${why} ${t`You ate about ${-off} kcal a day less than your target. Reach it first, then it doesn't have to change.`}` }
    : { ...base, code: 'more', to: over ? round(ate.kcal + PORTION.kcal) : kcal + PORTION.kcal, title: t`Eat a little more`, text: `${pace} ${why}${over ? ` ${really}` : ''}` });
  // The result is right although you ate something else than your target: then what you ate is the better target.
  const same = why => (known && (under || over) && round(ate.kcal) >= floor && round(ate.kcal) !== kcal ? { ...base, code: 'keep', to: round(ate.kcal), title: t`Keep eating like this`, text: `${pace} ${why} ${t`You ate about ${about} kcal a day. Make that your target, so your daily feedback fits too.`}` }
    : { ...base, code: 'same', title: t`Change nothing`, text: `${pace} ${why}` });

  if (rate > fast) return more(goal === 'lose' ? t`That is faster than planned, and you could lose muscle.` : goal === 'recomp' ? t`That is faster than planned. With a little more food your body can build muscle too.` : t`You need more food than this to reach your goal.`);
  if (goal !== 'build' && liftsFalling(s)) return more(t`Your strength has dropped twice in a row, so you need more food.`);
  if (rate >= slow) return same(t`That is exactly as planned.`);
  if (goal === 'lose' && waist?.change < 0) return same(t`That is slow, but your waist is ${fmt(-waist.change, 1)} cm smaller. You are losing fat and keeping your muscle.`);
  if (goal === 'recomp' && waist?.change < 0) return same(t`At the same time your waist is ${fmt(-waist.change, 1)} cm smaller. You are losing fat and building muscle.`);
  if (over) return { ...base, code: 'stick', title: t`Stay closer to your target`, text: `${pace} ${t`You ate about ${off} kcal a day more than your target. Keep to it for two weeks first, then you'll see if it has to change.`}` };
  const to = under ? round(ate.kcal - PORTION.kcal) : kcal - PORTION.kcal;
  if (to < floor) return { ...base, code: 'steps', title: t`Walk more`, text: `${pace} ${t`Your calories are already low, so add 2,000 steps a day.`}` };
  return { ...base, code: 'less', to, title: t`Eat a little less`, text: `${pace} ${goal === 'lose' ? t`That is slower than planned, and your waist isn't getting smaller.` : goal === 'recomp' ? t`Your waist isn't getting smaller, so some of it is fat.` : t`That is faster than planned, so some of it is fat.`}${under ? ` ${really}` : ''}` };
}

/* ---------- plain-text summary to paste into Claude ---------- */

export function summaryText(s, date) {
  const mon = monday(date), dates = Array.from({ length: 7 }, (_, i) => addDays(mon, i)), w = weekOf(s.settings.startDate, date), goal = targetsFor(s, date);
  const lines = [w ? t`Training week ${w.n} (${dateShort(mon)} to ${dateShort(dates[6])})` : t`Before the start (${dateShort(mon)} to ${dateShort(dates[6])})`];
  const a = weekAverage(s.days, mon), b = weekAverage(s.days, addDays(mon, -14));
  if (a.avg) lines.push(t`Weight: average ${kgText(a.avg, 1)} from ${a.n} weigh-ins` + (b.avg ? `, ${t`two weeks ago ${kgText(b.avg, 1)}`}` : ''));
  const waist = waistChange(s.days, dates[6]);
  if (waist) lines.push(t`Waist: ${fmt(waist.now, 1)} cm` + (waist.change != null ? ` (${signed(waist.change, 1)})` : ''));
  // Complete days say how much you really ate. Without any, the days with some food in them have to do.
  const full = dates.filter(d => isComplete(s.days[d])), eaten = (full.length ? full : dates.filter(d => s.days[d]?.food?.length)).map(d => sum(s.days[d].food ?? []));
  if (eaten.length) {
    const m = k => Math.round(mean(eaten.map(x => x[k])));
    lines.push(t`Food: average ${m('kcal')} kcal, ${m('p')} g protein, ${m('f')} g fat, ${m('c')} g carbs over ${eaten.length} logged days` + ` (${t`target ${goal.kcal} kcal, ${goal.p} g protein`})`);
  }
  const steps = dates.map(d => s.days[d]?.steps).filter(n => n > 0);
  if (steps.length) lines.push(t`Steps: average ${Math.round(mean(steps))} over ${steps.length} days`);
  for (const x of s.sessions.filter(x => x.date >= mon && x.date <= dates[6]).sort((x, y) => (x.date < y.date ? -1 : 1))) {
    if (x.type === 'walk') { lines.push(`${dayName(x.date)}: ${cardioName(x.kind, x.hard)}, ${unit(x.mins, 'min')}`); continue; }
    lines.push(`${dayName(x.date)}: ${Object.entries(x.lifts).map(([id, l]) => `${tr(EX[id].short)} ${setsText(id, l.sets)}${l.left != null ? ` (${t`${l.left === 4 ? '4+' : l.left} left`})` : ''}`).join('; ')}`);
  }
  return lines.join('\n');
}

export const clock = secs => `${Math.floor(Math.max(0, secs) / 60)}:${two(Math.max(0, secs) % 60)}`;
