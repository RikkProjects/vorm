// Sample data for the preview (open the app with ?demo). It never touches saved data.
import { DAYS, PLAN_MEALS, MEALS, walkMinutes } from './plan.js';
import { FOODS } from './foods.js';
import { addDays, diffDays, ymd, weekOf, sessionPlan, nextLoad, portionOf } from './logic.js';

const START = '2027-01-04';
let TODAY = '2027-01-25';                                    // Monday of week 4, or the day in ?demo=2027-01-26
const wobble = i => Math.sin(i * 2.4) * 0.35 + Math.sin(i * 5.1) * 0.2;

function make() {
  const food = (meal, pick, share = 1) => PLAN_MEALS[meal][pick].items.map(([id, g], i) => {
    const f = FOODS.find(x => x.id === id), grams = Math.round(g * share);
    return { id: `d${meal}${pick}${i}${share}`, food: id, name: f.name, meal, g: grams, ...portionOf(f, grams) };
  });
  const days = {}, sessions = [];
  for (let i = 0; i <= diffDays(START, TODAY); i++) {
    const date = addDays(START, i), di = i % 7, week = weekOf(START, date), last = date === TODAY;
    const d = days[date] = {};
    if (di !== 5) d.weight = Math.round((90 - Math.min(1.1, i * 0.09) - i * 0.066 + wobble(i)) * 10) / 10;
    if (di === 6 || i === 0) d.waist = Math.round((96.5 - i * 0.11) * 2) / 2;
    d.steps = last ? 3400 : 6200 + Math.round((Math.sin(i * 1.7) + 1) * 1400 / 100) * 100;
    d.food = MEALS.filter((m, k) => !last || k < 2).flatMap((m, k) => food(m, (i + k) % 2, last || (i + k) % 5 ? 1 : 1.1));
    if (last) continue;
    if (DAYS[di].type === 'walk') sessions.push({ id: `w${i}`, type: 'walk', date, start: i, mins: walkMinutes(week.n) });
    if (DAYS[di].type === 'lift') {
      const n = week.n, lifts = {};
      for (const p of sessionPlan(di, week)) {
        const kg = nextLoad(p.id, sessions, {}).kg, span = p.hi - p.lo;
        const light = n === 1 && ['squat', 'dead', 'rdl'].includes(p.id);
        const back = light || n === 3 ? [0, 0, 0] : n === 1 ? [Math.ceil(span / 2), Math.ceil(span / 2), Math.min(span, Math.ceil(span / 2) + 1)] : [0, 1, 1];
        lifts[p.id] = { sets: Array.from({ length: p.sets }, (_, k) => ({ kg, r: p.hi - back[k] * (p.id === 'plank' ? 5 : 1) })), left: light ? 4 : 2 };
      }
      sessions.push({ id: `s${i}`, type: 'lift', day: di, date, week: n, easy: false, short: false, start: i, mins: [47, 0, 51, 0, 54][di], lifts });
    }
  }
  return { settings: { startDate: START, startWeight: 90, goalWeight: 82, height: 180 }, days, sessions };
}

export function demo(day) {
  if (/^\d{4}-\d\d-\d\d$/.test(day ?? '')) TODAY = day;
  return { shift: diffDays(ymd(new Date()), TODAY), make };
}
