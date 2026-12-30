// Sample data for the preview (open the app with ?demo). It never touches saved data, and the person in it is invented.
import { EX } from './exercises.js';
import { noGear, DIALS } from './gear.js';
import { makePlan, foodFor, restFor } from './coach.js';
import { setSecs } from './pace.js';
import { FOODS, IDEAS, scaled } from './foods.js';
import { MEALS, addDays, diffDays, ymd, weekOf, cardioOf, readyDay, portionOf } from './logic.js';

const START = '2027-01-04';
let TODAY = '2027-01-25';                                    // Monday of week 4, or the day in ?demo=2027-01-26
const wobble = i => Math.sin(i * 2.4) * 0.35 + Math.sin(i * 5.1) * 0.2;

function make() {
  const g = noGear();
  const s = {
    v: 3, ready: true,
    profile: { name: 'Alex', sex: 'm', age: 34, height: 182, weight: 90, goalWeight: 82, goal: 'lose', wishes: [], level: 1, days: [0, 2, 4], minutes: 60, activity: 0, known: { bench: { kg: 80, r: 3 } } },
    gear: { ...g, have: ['barbell', 'ezbar', 'rack', 'bench', 'pullup', 'pushboard', 'dumbbells', 'treadmill'], plates: { ...g.plates, 20: 2, 15: 6, 10: 2, 5: 4 }, db: { n: 1, list: [...DIALS.ten] } },
    settings: { startDate: START, startWeight: 90, notes: { bench: 'Safety bars in hole 7, thumbs on the rings.' } }, days: {}, sessions: [],
  };
  s.plan = makePlan(s); s.settings.targets = foodFor(s.profile, s.plan);
  const food = (meal, pick, share) => scaled(IDEAS[meal][pick].items, s.settings.targets.kcal * share).map(([id, grams], i) => { const f = FOODS.find(x => x.id === id); return { id: `d${meal}${pick}${i}${share}`, food: id, name: f.name, meal, g: grams, ...portionOf(f, grams) }; });
  for (let i = 0; i <= diffDays(START, TODAY); i++) {
    const date = addDays(START, i), di = i % 7, week = weekOf(START, date), last = date === TODAY, d = s.days[date] = {}, D = s.plan.week[di];
    if (di !== 5) d.weight = Math.round((90 - Math.min(1.1, i * 0.09) - i * 0.066 + wobble(i)) * 10) / 10;
    if (di === 6 || i === 0) d.waist = Math.round((96.5 - i * 0.11) * 2) / 2;
    d.steps = last ? 3400 : 6200 + Math.round((Math.sin(i * 1.7) + 1) * 1400 / 100) * 100;
    // On some days lunch or the snack is skipped, and one evening is still open.
    const none = !last && i % 6 === 1 ? 'lunch' : !last && i % 5 === 3 ? 'snack' : null, open = i % 11 === 6 ? 'dinner' : null;
    d.food = MEALS.filter((m, k) => (last ? k < 2 : m !== none && m !== open)).flatMap((m, k) => food(m, (i + k) % 2, none === 'lunch' && m !== 'breakfast' ? 1.45 : last || (i + k) % 5 ? 1 : 1.1));
    if (none) d.skip = [none];
    if (last) continue;
    if (D.type === 'walk') s.sessions.push({ id: `w${i}`, type: 'walk', kind: s.plan.cardio, date, start: i, mins: cardioOf(s, week).mins });
    if (D.type === 'lift') {
      // Follows the plan, sometimes a rep better, sometimes a rep short.
      const { restMain, restOther } = restFor(s.profile); let at = 0;
      const lifts = Object.fromEntries(readyDay(s, di, week, date).map((it, k) => {
        const strong = ['squat', 'dead', 'rdl'].includes(it.id) && week.n < 3, timed = EX[it.id].kind === 'time';
        const sets = it.plan.map((x, n) => {
          const r = timed ? x.r : Math.max(it.lo, Math.min((x.goal ?? 20) + 1, x.r + (strong ? 1 : [1, 0, 1, 0, -1][(k + n + week.n) % 5]))), main = EX[it.id].main;
          // Most sets start on time. In every workout something gets in the way once or twice.
          const hold = (k * 3 + n + di + week.n * 2) % 11 === 4 ? 70 + ((k + n + di) % 3) * 35 : 0;
          at += (n ? (main ? restMain : restOther) : (main ? 170 : 80) + (k ? restOther : 240)) + setSecs(it.id, r) + Math.round(wobble(i + k * 4 + n) * 18) + hold;
          return { kg: x.kg, r, at, aim: x.r };
        });
        return [it.id, { sets, left: timed ? null : strong ? 4 : [2, 1, 1][(k + week.n) % 3], range: [it.lo, it.hi], ...(it.role ? { role: it.role } : {}) }];
      }));
      s.sessions.push({ id: `s${i}`, type: 'lift', day: di, name: D.name, date, week: week.n, easy: week.easy, short: false, start: i, mins: Math.round((at + 60) / 60), rests: [restMain, restOther], lifts });
    }
  }
  return s;
}

export function demo(day) {
  if (/^\d{4}-\d\d-\d\d$/.test(day ?? '')) TODAY = day;
  return { shift: diffDays(ymd(new Date()), TODAY), make };
}
