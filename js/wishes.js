// What people want on top of their main goal, and what each wish does to the training week. Two at most, or nothing is a priority any more.
export const WISHES = {
  glutes: 'Glutes and legs', upper: 'Chest, back and shoulders', arms: 'Shoulders and arms', core: 'Core',
  pullup: 'Pull-ups', pushup: 'Push-ups', bench: 'Bench press', squat: 'Squat', dead: 'Deadlift',
  desk: 'Long days at a desk', run: 'Running', jump: 'Jumping higher',
};
export const WISH_GROUPS = [['Train more', ['glutes', 'upper', 'arms', 'core']], ['Get better at', ['pullup', 'pushup', 'bench', 'squat', 'dead']], ['For life and sport', ['desk', 'run', 'jump']]];
export const MOST_WISHES = 2;
export const wishesOf = p => [...new Set(Array.isArray(p.wishes) ? p.wishes : [])].filter(w => WISHES[w]).slice(0, MOST_WISHES);

// Sets a week for these muscles, times this much.
const SETS = {
  glutes: { gluteal: 1.3, hamstring: 1.2, quadriceps: 1.1, deltoids: 0.9, chest: 0.75, biceps: 0.75, triceps: 0.75 },
  upper: { chest: 1.35, 'upper-back': 1.35, deltoids: 1.3, quadriceps: 0.8, hamstring: 0.85, gluteal: 0.75, calves: 0.7 },
  arms: { biceps: 1.7, triceps: 1.7, deltoids: 1.35, chest: 0.9, quadriceps: 0.8, hamstring: 0.85, gluteal: 0.75, calves: 0.7 },
  core: { abs: 2 },
  pullup: { 'upper-back': 1.1, biceps: 1.1 }, pushup: { chest: 1.1, triceps: 1.15 },
  bench: { chest: 1.15, triceps: 1.15 }, squat: { quadriceps: 1.2, gluteal: 1.05 }, dead: { hamstring: 1.2, gluteal: 1.1, 'upper-back': 1.05 },
  desk: { 'upper-back': 1.15, deltoids: 1.15, abs: 1.4, gluteal: 1.05, chest: 0.9 },
  run: { calves: 2, abs: 1.3, hamstring: 1.1, gluteal: 1.05, chest: 0.85, deltoids: 0.85, biceps: 0.7, triceps: 0.7 },
  jump: { quadriceps: 1.1, gluteal: 1.1, calves: 1.4, biceps: 0.8, triceps: 0.8 },
};
// Two wishes together: more wins over less.
export function moreOf(p) {
  const all = wishesOf(p).map(w => SETS[w]), out = {};
  for (const m of new Set(all.flatMap(Object.keys))) { const x = all.map(o => o[m] ?? 1), most = Math.max(...x); out[m] = most > 1 ? most : Math.min(...x); }
  return out;
}

// The part of the body the week leans to: it decides how the days are split and which lifts come first.
export function focusOf(p) {
  const parts = wishesOf(p).filter(w => ['glutes', 'upper', 'arms'].includes(w));
  return parts.length === 1 ? parts[0] : parts.length === 2 && !parts.includes('glutes') ? 'upper' : 'even';
}

// Small exercises of these kinds may turn up twice in one workout.
const TWICE = { glutes: ['glute', 'lunge'], upper: ['side', 'rear', 'fly'], arms: ['biceps', 'triceps', 'side'], core: ['core'], pullup: ['vpull'], run: ['calves'] };
export const twiceOf = p => wishesOf(p).flatMap(w => TWICE[w] ?? []);

// Exercises that have to be in the week: a place from slots.js, on how many days, and whether they come before everything else.
// Jumps are for fresh legs, so they open the workout.
export const MUST = {
  core: [['core', 7]], desk: [['rear', 2], ['back', 1]],
  run: [['smalljump', 1, true], ['calves', 2], ['lunge', 1]], jump: [['jumps', 2, true]],
};

/* ---------- lifts you want to get better at ---------- */

const base = x => x.split(':')[0], WHERE = { bench: ['full', 'upper', 'push'], pushup: ['full', 'upper', 'push'], pullup: ['full', 'upper', 'pull'], squat: ['full', 'lower', 'legs'], dead: ['full', 'lower', 'legs'] };

export const isSkill = wish => !!WHERE[wish];

// You get better at what you do first and do often. So the lift opens one workout and comes back in another one, with days between.
// week: [[name, ...places]] in order. dates: the weekday of each workout.
export function favour(week, dates, wish, minutes = 60) {
  if (!WHERE[wish]) return week;
  const out = week.map(d => [...d]), can = out.map((_, i) => i).filter(i => WHERE[wish].includes(base(out[i][0])));
  const has = (i, ...places) => out[i].slice(1).some(x => places.includes(x)), gap = (a, b) => { const g = Math.abs(dates[a] - dates[b]); return Math.min(g, 7 - g); };
  // Puts a place first (or right after another one) and takes out what it stands in for.
  const put = (i, place, gone = [], after) => { const [name, ...rest] = out[i], left = rest.filter(x => x !== place && !gone.includes(x)), at = after ? left.indexOf(after) + 1 : 0; out[i] = [name, ...left.slice(0, at), place, ...left.slice(at)]; };
  const far = (list, from) => [...list].sort((a, b) => gap(b, from) - gap(a, from) || a - b)[0], others = i => can.filter(x => x !== i);
  if (!can.length) return week;

  if (wish === 'bench') {
    const heavy = can.find(i => has(i, 'hpush')) ?? can[0]; put(heavy, 'hpush');
    const light = others(heavy).find(i => has(i, 'hpush:l')) ?? far(others(heavy), heavy);
    if (light != null) put(light, 'hpush:l');
  } else if (wish === 'squat') {
    const heavy = can.find(i => has(i, 'squat')) ?? can[0]; put(heavy, 'squat');
    const free = others(heavy), easy = free.filter(i => !has(i, 'hinge')), light = far(easy.length ? easy : free, heavy);
    if (light != null) put(light, 'squat:l', ['squat2:l', 'squat2'], has(light, 'hinge') ? 'hinge' : null);
  } else if (wish === 'dead') {
    const heavy = can.find(i => has(i, 'hinge')) ?? can.at(-1); put(heavy, 'hinge', ['hinge2']);
    const again = others(heavy).find(i => has(i, 'hinge2')) ?? far(others(heavy), heavy);
    if (again != null) put(again, 'hinge2');
  } else if (wish === 'pullup') {
    const days = can.filter(i => has(i, 'vpull', 'vpull2')); days.forEach(i => put(i, 'pulls', ['vpull', 'vpull2']));
    if (days.length < 2) {
      const free = can.filter(i => !days.includes(i)), easy = free.filter(i => !has(i, 'hinge')), next = far(easy.length ? easy : free, days[0] ?? can[0]);
      // One row makes way, as long as there is another one in the week.
      if (next != null) put(next, 'pulls', out.filter((d, i) => i !== next && has(i, 'hpull', 'hpull2')).length ? ['hpull', 'hpull2'] : []);
    }
  } else {
    const free = can.filter(i => !has(i, 'hpush')), busy = can.filter(i => has(i, 'hpush'));
    // With two workouts a week they stand in for the overhead press, so there is still time to pull.
    free.slice(0, 2).forEach(i => put(i, 'pushes', ['hpush:l', 'ipush', ...(week.length < 3 ? ['vpush'] : [])]));
    if (free.length < 2 && busy.length && minutes > 30) put(busy[0], 'pushes', out.some((_, i) => i !== busy[0] && has(i, 'vpush', 'vpush:l')) ? ['vpush'] : [], 'hpush');
  }
  return out;
}
