// Sample data for the preview (open the app with ?demo). It never touches saved data, and the person in it is invented.
import { DAYS, LIFTS, PLAN_MEALS, MEALS, STOCK, DIALS, walkMinutes } from './plan.js';
import { FOODS } from './foods.js';
import { addDays, diffDays, ymd, weekOf, sessionItems, portionOf, goalReps } from './logic.js';

const START = '2027-01-04';
let TODAY = '2027-01-25';                                    // Monday of week 4, or the day in ?demo=2027-01-26
const wobble = i => Math.sin(i * 2.4) * 0.35 + Math.sin(i * 5.1) * 0.2;

function make() {
  const food = (meal, pick, share = 1) => PLAN_MEALS[meal][pick].items.map(([id, g], i) => {
    const f = FOODS.find(x => x.id === id), grams = Math.round(g * share);
    return { id: `d${meal}${pick}${i}${share}`, food: id, name: f.name, meal, g: grams, ...portionOf(f, grams) };
  });
  const settings = { startDate: START, startWeight: 90, goalWeight: 82, height: 180, bar: 20, curlBar: 10, stock: STOCK, dial: DIALS.ten, starts: {}, notes: { benchH: 'Safety bars in hole 7, thumbs on the rings.' } };
  const days = {}, sessions = [];
  for (let i = 0; i <= diffDays(START, TODAY); i++) {
    const date = addDays(START, i), di = i % 7, week = weekOf(START, date), last = date === TODAY, d = days[date] = {};
    if (di !== 5) d.weight = Math.round((90 - Math.min(1.1, i * 0.09) - i * 0.066 + wobble(i)) * 10) / 10;
    if (di === 6 || i === 0) d.waist = Math.round((96.5 - i * 0.11) * 2) / 2;
    d.steps = last ? 3400 : 6200 + Math.round((Math.sin(i * 1.7) + 1) * 1400 / 100) * 100;
    d.food = MEALS.filter((m, k) => !last || k < 2).flatMap((m, k) => food(m, (i + k) % 2, last || (i + k) % 5 ? 1 : 1.1));
    if (last) continue;
    if (DAYS[di].type === 'walk') sessions.push({ id: `w${i}`, type: 'walk', date, start: i, mins: walkMinutes(week.n) });
    if (DAYS[di].type === 'lift') {
      // Follows the plan, sometimes a rep better, sometimes a rep short.
      const lifts = Object.fromEntries(sessionItems({ day: di, week, sessions, settings, date }).map((it, k) => {
        const strong = ['squat', 'dead', 'rdl'].includes(it.id) && week.n < 3, L = LIFTS[it.id];
        const sets = it.sets.map((x, n) => ({ kg: x.kg, r: L.kind === 'time' ? x.r : Math.max(L.lo, Math.min((goalReps(it.id, x.kg, settings) ?? 20) + 1, x.r + (strong ? 1 : [1, 0, 1, 0, -1][(k + n + week.n) % 5]))) }));
        return [it.id, { sets, left: L.kind === 'time' ? null : strong ? 4 : [2, 1, 1][(k + week.n) % 3] }];
      }));
      sessions.push({ id: `s${i}`, type: 'lift', day: di, date, week: week.n, easy: week.easy, short: false, start: i, mins: [47, 0, 51, 0, 54][di], lifts });
    }
  }
  return { v: 2, settings, days, sessions };
}

export function demo(day) {
  if (/^\d{4}-\d\d-\d\d$/.test(day ?? '')) TODAY = day;
  return { shift: diffDays(ymd(new Date()), TODAY), make };
}
