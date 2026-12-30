// Feedback on food. It only looks at what you really ate: a meal counts once it has food in it or you skipped it, and ideas never count.
import { IDEAS, listed, scaled } from './foods.js';
import { MEALS, addDays, sum, portionOf, targetsFor, openMeals, isComplete, eatenOn } from './logic.js';
import { t, and, low } from './i18n.js';

export const MEAL = { breakfast: () => t`Breakfast`, lunch: () => t`Lunch`, snack: () => t`Snacks`, dinner: () => t`Dinner` };
const names = list => and(list.map(m => low(MEAL[m]())));
const within = (x, a, b) => Math.max(a, Math.min(b, x));

/* ---------- ideas that fit what is left ---------- */

const total = items => sum(items.map(([id, g]) => portionOf(listed(id), g)));
// How much of a day each meal usually is, taken from the ideas themselves.
const SHARE = (() => {
  const mean = (m, k) => IDEAS[m].reduce((n, x) => n + total(x.items)[k], 0) / IDEAS[m].length, day = k => MEALS.reduce((n, m) => n + mean(m, k), 0), all = { kcal: day('kcal'), p: day('p') };
  return Object.fromEntries(MEALS.map(m => [m, { kcal: mean(m, 'kcal') / all.kcal, p: mean(m, 'p') / all.p }]));
})();
const shareOf = (list, k) => list.reduce((n, m) => n + SHARE[m][k], 0);

// Where the day stands. room: how much is left next to what the open meals usually take. 1 means right on track.
export function standing(s, date) {
  const day = s.days[date] ?? {}, goal = targetsFor(s, date), eaten = sum(day.food ?? []), open = openMeals(day), left = goal.kcal - eaten.kcal, need = Math.round(goal.p - eaten.p), begun = open.length < MEALS.length;
  return { day, goal, eaten, open, begun, left, need, room: begun && open.length ? left / (goal.kcal * shareOf(open, 'kcal')) : 1, hunger: begun && open.length ? need / (goal.p * shareOf(open, 'p')) : 1 };
}

// Ideas for a meal that is still open. If you skipped lunch, the ones for dinner are bigger, within reason. If protein is behind, the idea with the most of it comes first.
export function ideasFor(s, date, meal) {
  const { goal, room, hunger } = standing(s, date), size = within(room, 0.6, 1.5);
  const list = IDEAS[meal].map(({ name, items }) => { const fit = scaled(items, goal.kcal * size); return { name, items: fit, all: total(fit) }; });
  if (hunger > 1.2) list.sort((a, b) => b.all.p / b.all.kcal - a.all.p / a.all.kcal);
  return { list, sized: size > 1.1 ? 'bigger' : size < 0.9 ? 'smaller' : null };
}

/* ---------- a day ---------- */

// tone: good, act (something to do) or calm. null while there is nothing to say. ideas: a sentence that only makes sense next to the ideas.
export function dayWords(s, date, today) {
  const { day, goal, eaten, open, left, need, room, hunger } = standing(s, date), past = date < today, main = open.filter(m => m !== 'snack'), cutting = ['lose', 'recomp'].includes(s.profile.goal);
  if (!day.food?.length && !day.skip?.length) return past ? { tone: 'calm', title: t`Nothing logged`, text: t`Add what you ate, then this day counts in your week.` } : null;
  if (main.length && past) return { tone: 'calm', title: t`This day isn't complete`, text: t`Still open: ${names(main)}. Add what you ate, or mark it as not eaten. Then this day counts in your week.` };

  if (main.length) {
    if (left <= 0) return { tone: 'act', title: t`${-left} kcal over your target`, text: t`One day doesn't decide anything. If you still get hungry, have something light with plenty of protein.` };
    const rest = need > 0 ? t`${eaten.kcal} of ${goal.kcal} kcal eaten, and ${need} g of protein to go.` : t`${eaten.kcal} of ${goal.kcal} kcal eaten, and you already have enough protein.`;
    const ideas = room > 1.1 ? t`The ideas below have bigger portions, so you can still reach your target.` : room < 0.9 ? t`The ideas below have smaller portions to match.` : null;
    if (need >= 25 && hunger > Math.max(1.25, room * 1.15)) return { tone: 'act', title: t`Protein is behind`, text: `${rest} ${t`Have plenty of meat, fish, eggs or quark.`}`, ideas };
    return { tone: room > 1.25 || room < 0.75 ? 'calm' : 'good', title: room > 1.25 ? t`There is still a lot left` : room < 0.75 ? t`Not much left for today` : t`On track`, text: rest, ideas };
  }

  const wide = Math.max(150, goal.kcal * 0.1), under = left > wide, over = left < -wide, short = need > goal.p * 0.1, snack = !past && under ? ` ${t`There is still room for a snack.`}` : '';
  if (eaten.kcal < Math.min(goal.kcal * 0.6, (goal.floor ?? 1500) * 0.85)) return { tone: 'act', title: t`That is very little food`, text: `${t`Your body needs more than ${eaten.kcal} kcal, also when you want to lose fat.`} ${past ? t`One day like this is fine, but if it happens often, you lose muscle.` : t`If you can, have something with protein now. Tomorrow just eat as planned, without making up for it.`}` };
  if (under && short) return { tone: 'act', title: t`${left} kcal and ${need} g of protein short`, text: `${cutting ? t`One day like this does no harm. If it happens often, you lose muscle along with the fat.` : t`To build muscle, you need both.`}${snack}` };
  if (under) return { tone: 'calm', title: t`${left} kcal under your target`, text: `${cutting ? t`You had enough protein, so one day like this does no harm. If it happens often, you lose muscle too.` : t`You had enough protein, but with too few calories your muscles grow more slowly.`}${snack}` };
  if (over) return { tone: 'act', title: t`${-left} kcal over your target`, text: `${t`One day doesn't decide anything, the whole week does. Just go on as planned.`}${short ? ` ${t`Protein was still ${need} g short.`}` : ''}` };
  if (short) return { tone: 'act', title: t`${need} g of protein short`, text: t`The calories are right. Swap some carbs or fat for meat, fish, eggs or quark.` };
  return { tone: 'good', title: t`On target`, text: t`Calories and protein are both where they should be.` };
}

/* ---------- the last seven days ---------- */

export function foodWeek(s, date) {
  const from = addDays(date, -6), avg = eatenOn(s, from, date), diff = Math.round((avg.kcal - avg.goal.kcal) / 10) * 10, need = Math.round(avg.goal.p - avg.p), short = need > avg.goal.p * 0.08;
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i)).map(d => { const day = s.days[d]; return { date: d, ...sum(day?.food ?? []), goal: targetsFor(s, d).kcal, full: isComplete(day), some: !!(day?.food?.length || day?.skip?.length) }; });
  const words = avg.n < 2 ? { tone: 'calm', title: t`Not enough complete days yet`, text: t`A day is complete once breakfast, lunch and dinner are filled in or marked as not eaten. With at least two such days you see your average here.` }
    : diff <= -150 ? { tone: 'act', title: t`${-diff} kcal a day under your target`, text: avg.kcal < (s.settings.targets.floor ?? 1500) ? t`That is less than your body needs. Eat more, or you lose muscle and feel tired.` : short ? t`Protein was ${need} g a day short too. One more snack with plenty of it would help with both, such as quark or a shake.` : t`One more snack a day would fix that.` }
    : diff >= 150 ? { tone: 'act', title: t`${diff} kcal a day over your target`, text: `${t`The days above the line are where it comes from.`}${short ? ` ${t`Protein was ${need} g a day short.`}` : ''}` }
    : short ? { tone: 'act', title: t`${need} g of protein a day short`, text: t`The calories are right. Swap some carbs or fat for meat, fish, eggs or quark.` }
    : { tone: 'good', title: t`On target`, text: t`On your complete days you ate as planned. Keep going like this.` };
  return { days, avg, words };
}
