// The coach: turns a profile and a list of equipment into a training week and a food target.
import { EX } from './exercises.js';
import { owns, canDo } from './gear.js';
import { loadsFor, stepUp } from './loads.js';
import { startOf, leanish } from './strength.js';
import { t, tr } from './i18n.js';

export const GOALS = { lose: 'Lose fat, keep strength', build: 'Build muscle', strong: 'Get stronger', fit: 'Stay fit and healthy' };
export const LEVELS = ['New to lifting', 'Six months to two years', 'More than two years'];
export const ACTIVITY = ['Mostly sitting', 'On my feet part of the day', 'On my feet most of the day', 'Physical work'];

/* ---------- reps and sets ---------- */

// Rep ranges from heavy (zone 1) to light (zone 5).
const REPS = {
  lose: [[4, 6], [5, 8], [6, 10], [8, 12], [10, 15]],
  build: [[6, 8], [6, 10], [8, 12], [10, 15], [12, 20]],
  strong: [[3, 5], [4, 6], [6, 8], [8, 12], [10, 15]],
  fit: [[8, 10], [8, 12], [10, 15], [12, 15], [12, 20]],
};
// Sets for a big lift, any other lift, and a small one.
const SETS = { lose: [3, 3, 2], build: [4, 3, 3], strong: [4, 3, 2], fit: [3, 3, 2] };

const WEIGHTS = ['barbell', 'dumbbells', 'cable', 'smith', 'chestm'], PULLS = ['hpull', 'vpull'], PRESSES = ['hpush', 'vpush'];
const armed = gear => WEIGHTS.some(x => gear.have.includes(x));
// The work a week is built on. Pulling counts as much as the big lifts, so your back keeps up with your chest,
// and without weights the push-up is a big lift too.
const isBig = (L, gear) => L.main || PULLS.includes(L.p) || (PRESSES.includes(L.p) && (!!L.of || !armed(gear)));

// One exercise in the plan. role 'l' is the lighter day of a lift that is trained twice a week.
export function itemFor(id, s, role) {
  const { profile } = s, L = EX[id], level = profile.level ?? 1, sets = level ? SETS[profile.goal] : [3, 2, 2];
  const item = { id, sets: isBig(L, s.gear) ? sets[0] : L.iso ? sets[2] : sets[1] };
  if (role) item.role = role;
  if (L.reps) { [item.lo, item.hi] = L.reps[level]; return item; }
  const zone = Math.min(5, L.z + (role === 'l' ? 2 : 0) + (!level && L.main ? 1 : 0));
  [item.lo, item.hi] = REPS[profile.goal][zone - 1];
  // When your weights jump by more than a fifth, a set has to be allowed to drop further after a step up.
  if (L.of) { const { kg } = startOf(item, s), next = stepUp(kg, loadsFor(id, s.gear)); if (next && next / kg > 1.2) item.lo = Math.max(4, item.lo - 2); }
  return item;
}

/* ---------- which exercises ---------- */

// For every place in a workout, the exercises that fit it, best first. After each | come the ones for when nothing before it is there.
const LISTS = {
  squat: 'squat legpress smsquat fsquat goblet dbsquat sumo | bandsquat bwsquat',
  squat2: 'fsquat legpress smsquat squat goblet dbsquat sumo | bandsquat bwsquat',
  hinge: 'dead dbrdl goodm hyper bandrdl | slide bridge superman',
  hinge2: 'rdl dbrdl goodm hyper bandrdl | slide bridge superman',
  lunge: 'split lunge stepup bblunge',
  quads: 'legext lunge stepup split',
  hams: 'legcurl hyper dbrdl slide bandrdl | bridge superman',
  hpush: 'bench dbbench smbench chestm onebench dips | push bandpress',
  ipush: 'ibench dbibench dbbench chestm onebench | pushfeet push bandpress',
  easypush: 'push dips closepush bandpress',
  vpush: 'press dbpress onepress | pike pushfeet push',
  hpull: 'row cablerow dbrow bodyrow bandrow | packrow bandfly | | superman',
  hpull2: 'dbrow cablerow bodyrow row bandrow | packrow bandfly | | superman',
  vpull: 'chin pulldown pull pullover bandpull bodyrow | packrow bandfly | | superman',
  vpull2: 'pulldown pull chin pullover bandpull bodyrow | packrow bandfly | | superman',
  fly: 'crossover fly | bandpress',
  side: 'latraise lateral uprow banduprow',
  rear: 'rear onerear bandfly',
  traps: 'shrug',
  biceps: 'curl bbcurl dbcurl cablecurl bandcurl | packcurl',
  biceps2: 'hammer cablecurl conc dbcurl bandcurl bbcurl curl | packcurl',
  triceps: 'over pushdown skull cgbench bandtri | benchdip closepush',
  triceps2: 'pushdown skull over bandtri | benchdip closepush',
  calves: 'calfm bbcalf calf',
  core: 'plank crunch',
  core2: 'hipraise cablecrunch aircrunch sideplank crunch',
};
for (const k in LISTS) LISTS[k] = LISTS[k].split('|').map(x => x.split(' ').filter(Boolean));

// Workouts per number of days. Places run from most to least important, and a short workout stops early.
const FULL = [
  ['full:A', 'squat', 'hpush', 'hpull', 'biceps', 'core', 'calves', 'rear'],
  ['full:B', 'vpush', 'hinge2', 'vpull', 'easypush', 'side', 'core2', 'biceps2'],
  ['full:C', 'hinge', 'hpush:l', 'lunge', 'hpull2', 'triceps', 'core2', 'calves'],
];
const UPPER = [['upper:1', 'hpush', 'hpull', 'vpush', 'vpull', 'biceps', 'triceps', 'fly'], ['upper:2', 'hpush:l', 'vpull2', 'side', 'hpull2', 'triceps2', 'biceps2', 'rear']];
const LOWER = [['lower:1', 'squat', 'hinge2', 'lunge', 'core', 'calves', 'quads', 'hams'], ['lower:2', 'hinge', 'squat2:l', 'hams', 'core2', 'calves', 'quads', 'lunge']];
const WEEKS_OF = {
  2: [['full:A', 'squat', 'hpush', 'hpull', 'core', 'biceps', 'side', 'calves'], ['full:B', 'hinge', 'vpush', 'vpull', 'lunge', 'hpush:l', 'hpull2', 'core2']],
  3: FULL,
  4: [UPPER[0], LOWER[0], UPPER[1], LOWER[1]],
  5: [['upper', ...UPPER[0].slice(1)], ['lower', ...LOWER[0].slice(1)], ['push', 'ipush', 'vpush', 'side', 'triceps', 'fly', 'easypush', 'core2'], ['pull', 'vpull2', 'hpull2', 'rear', 'biceps2', 'traps', 'biceps', 'core'], ['legs', 'hinge', 'squat2:l', 'hams', 'core2', 'calves', 'quads', 'lunge']],
  6: [['push:1', 'hpush', 'vpush', 'side', 'triceps', 'fly', 'easypush', 'core2'], ['pull:1', 'hpull', 'vpull', 'rear', 'biceps', 'traps', 'biceps2', 'core'], ['legs:1', 'squat', 'hinge2', 'hams', 'core', 'calves', 'quads', 'lunge'],
    ['push:2', 'ipush', 'side', 'hpush:l', 'triceps2', 'easypush', 'fly', 'core2'], ['pull:2', 'vpull2', 'hpull2', 'rear', 'biceps2', 'core2', 'traps', 'biceps'], ['legs:2', 'hinge', 'squat2:l', 'lunge', 'core2', 'calves', 'hams', 'quads']],
};
export const LENGTHS = { 30: 3, 45: 4, 60: 5, 75: 6, 90: 7 };          // minutes: exercises

/* ---------- what suits you ---------- */

// Pulling or dipping your whole body takes a while to earn, and longer when there is more of you.
function carriesSelf({ sex, level = 1, weight, height }) {
  const heavy = weight && height ? bmi(weight, height) : 24;
  return sex === 'f' ? level > 1 && heavy < 27 : level > 0 && heavy < 30;
}
// A bar on your back or pulled off the floor is not where everyone should start.
const gentle = ({ age, level = 1, goal, weight, height }) => age >= 60 || (weight && height && bmi(weight, height) >= 35) || (level === 0 && goal === 'fit');
const SELF = ['chin', 'pull', 'dips'], BARS = ['squat', 'fsquat', 'dead', 'rdl', 'goodm', 'bblunge'];
const STEEP = ['pike', 'pushfeet'];                          // push-ups that are harder than push-ups
// What an exercise has to make up for when it doesn't suit you. Something you can't do yet comes after almost everything else.
const against = (id, p) => (SELF.includes(id) && !carriesSelf(p) ? 3 : (BARS.includes(id) && gentle(p)) || (STEEP.includes(id) && (p.level ?? 1) === 0) ? 1.2 : 0);

// Hard sets a week for one muscle, by level. More than this only costs recovery.
const MOST = [12, 18, 22];
const COUNTED = ['chest', 'upper-back', 'deltoids', 'quadriceps', 'hamstring', 'gluteal', 'biceps', 'triceps'];
const REST = { restMain: 150, restOther: 75 };

/* ---------- the week ---------- */

function choose(place, items, wk) {
  const { s, have, times, sets } = wk, { profile } = s, [slot, role] = place.split(':'), here = new Set(items.map(i => i.id));
  // The day after a heavy pull from the floor, the back of your legs gets something lighter.
  const lists = LISTS[slot.startsWith('hinge') && wk.tired ? 'hams' : slot];
  let best = null, cost = Infinity;
  lists.forEach((list, tier) => list.forEach((id, i) => {
    if (here.has(id) || !canDo(EX[id], have)) return;
    const item = itemFor(id, s, role && EX[id].of && (times[id] || EX[id].main) ? role : undefined), at = startOf(item, s);
    if (at.heavy && !(EX[id].main && at.reps >= 3)) return;      // even your lightest weight is too much
    const full = Object.keys(EX[id].works).filter(m => EX[id].works[m] === 1 && COUNTED.includes(m));
    // Near the most sets a muscle can use in a week, an exercise gets what is left. When only one of its muscles is full, three sets will do.
    const left = full.map(m => MOST[profile.level ?? 1] - (sets[m] ?? 0)), room = full.length ? Math.max(...left) : 9;
    if (room < 2) return;
    // The first exercise is the one you came for, so it never gets fewer sets than a big lift.
    item.sets = Math.min(items.length ? item.sets : Math.max(item.sets, profile.level === 0 ? 3 : SETS[profile.goal][0]), Math.floor(room));
    if (left.some(x => x < item.sets)) item.sets = Math.min(item.sets, 3);
    // Something new comes before something you already did this week, except on the lighter day of a lift.
    const c = tier * 1.5 + against(id, profile) + (at.heavy ? 1.2 : 0) + (role ? 0 : times[id] ?? 0) + i * 0.01;
    if (c < cost) { cost = c; best = item; }
  }));
  if (best) { times[best.id] = (times[best.id] ?? 0) + 1; count(wk, best.id, best.sets); }
  return best;
}
const count = (wk, id, n) => { for (const [m, share] of Object.entries(EX[id].works)) wk.sets[m] = (wk.sets[m] ?? 0) + share * n; };

// A long workout gets more sets once the exercises are chosen, big lifts first.
function fill(items, minutes, wk) {
  const { goal, level = 1 } = wk.s.profile, more = goal === 'build' || goal === 'strong';
  // Not in the first months, and while you eat less only when you asked for a long workout.
  if (!level || (!more && minutes < 75)) return;
  const big = i => isBig(EX[i.id], wk.s.gear), most = i => (EX[i.id].main ? (more ? 5 : 4) : EX[i.id].iso ? 3 : more || big(i) ? 4 : 3);
  for (let round = 0; round < 2; round++) for (const i of [...items].sort((a, b) => big(b) - big(a))) {
    if (minutesFor([...items, { id: i.id, sets: 1 }], REST) > minutes) return;
    const main = Object.keys(EX[i.id].works).filter(m => EX[i.id].works[m] === 1 && COUNTED.includes(m));
    if (i.sets < most(i) && main.every(m => (wk.sets[m] ?? 0) + 1 <= MOST[level])) { i.sets++; count(wk, i.id, 1); }
  }
}

// A short workout has to end on time: small exercises give up a set first, then presses, then the rest. Nothing goes under two.
function trim(items, minutes, wk) {
  const last = ok => [...items].reverse().find(ok);
  while (minutesFor(items, REST) > minutes + 5) {
    const i = last(x => !isBig(EX[x.id], wk.s.gear) && x.sets > 2) ?? last(x => x.sets > 3) ?? last(x => PRESSES.includes(EX[x.id].p) && x.sets > 2) ?? last(x => x.sets > 2);
    if (!i) return;
    i.sets--; count(wk, i.id, -1);
  }
}

export function makePlan(s) {
  const { profile, gear } = s, days = [...profile.days].sort((a, b) => a - b).slice(0, 6), have = owns(gear), wk = { s, have, times: {}, sets: {}, tired: false };
  const week = Array.from({ length: 7 }, () => ({ type: 'rest' })), size = LENGTHS[profile.minutes] ?? 5;
  // Without weights a split has too little to choose from, so every day trains the whole body.
  const split = armed(gear) || days.length < 4 ? WEEKS_OF[Math.max(2, days.length)] : days.map((_, k) => FULL[k % 3]);
  split.slice(0, days.length).forEach(([name, ...places], k) => {
    const items = [], before = week[days[k] - 1]?.items ?? [];
    wk.tired = before.some(i => EX[i.id].p === 'hinge' && EX[i.id].main);
    for (const p of places) { if (items.length === size) break; const item = choose(p, items, wk); if (item) items.push(item); }
    week[days[k]] = { type: 'lift', name, items };
  });
  for (const d of days.slice(0, split.length)) { trim(week[d].items, profile.minutes, wk); fill(week[d].items, profile.minutes, wk); }
  for (const d of cardioDays(days, profile.goal)) week[d] = { type: 'walk' };
  // Week 12 tests a lift you know your numbers on, so you can see what twelve weeks did.
  const known = ['bench', 'squat', 'dead', 'press'].find(id => profile.known?.[id] && week.some(d => d.items?.some(i => i.id === id)));
  const test = known ? { id: known, kg: profile.known[known].kg } : null;
  return { week, test, cardio: gear.have.includes('treadmill') ? 'walk' : gear.have.includes('bike') ? 'bike' : gear.have.includes('rower') ? 'row' : 'walk' };
}

// Easy cardio on free days, as far apart as they go.
function cardioDays(days, goal) {
  const free = [0, 1, 2, 3, 4, 5, 6].filter(d => !days.includes(d)), n = Math.min(goal === 'lose' || goal === 'fit' ? 2 : 1, Math.max(0, free.length - 1));
  if (n < 2) return free.slice(0, n);
  let best = [free[0], free[1]], gap = 0;
  for (const a of free) for (const b of free) if (a < b) { const g = Math.min(b - a, 7 - b + a); if (g > gap) { gap = g; best = [a, b]; } }
  return best;
}

// Everything that could take an exercise's place: the same movement first, then anything for the same muscles.
export function swaps(id, s) {
  const have = owns(s.gear), L = EX[id], main = Object.keys(L.works).filter(m => L.works[m] === 1);
  const same = [], near = [];
  for (const [other, O] of Object.entries(EX)) {
    if (other === id || !canDo(O, have)) continue;
    if (O.p === L.p) same.push(other); else if (main.some(m => O.works[m] === 1)) near.push(other);
  }
  return { same, near };
}

// The exercises in the plan that need something you no longer have.
export const broken = s => { const have = owns(s.gear); return [...new Set(s.plan.week.flatMap(d => d.items ?? []).map(i => i.id))].filter(id => !canDo(EX[id], have)); };

/* ---------- names ---------- */

export const NAMES = { full: 'Full body', upper: 'Upper body', lower: 'Lower body', push: 'Push', pull: 'Pull', legs: 'Legs', own: 'Your own workout' };
export function workoutName(name) {
  const [k, n] = (name ?? 'own').split(':');
  return `${tr(NAMES[k] ?? 'Workout')}${n ? ` ${n}` : ''}`;
}
export const cardioName = kind => (kind === 'bike' ? t`Easy ride` : kind === 'row' ? t`Easy row` : t`Brisk walk`);

// Minutes for a list of exercises: warm-ups, loading, lifting and rest.
export const minutesFor = (items, settings) => Math.round((5 + items.reduce((n, i) => {
  const L = EX[i.id], sides = L.each ? 1.6 : 1;
  return n + (L.main ? 3 : 1.5) + i.sets * (0.7 * sides + (L.main ? settings.restMain : settings.restOther) / 60);
}, 0)) / 5) * 5;

/* ---------- food ---------- */

const to = (x, step) => Math.round(x / step) * step;
export const bmi = (kg, cm) => kg / (cm / 100) ** 2;
// The lowest body weight that still counts as healthy (BMI 18.5). Goals can't go under it.
export const lowestGoal = cm => Math.ceil(18.5 * (cm / 100) ** 2);
export const canLose = p => !p.weight || !p.height || (bmi(p.weight, p.height) >= 20 && p.weight > lowestGoal(p.height));

// Calories and macros. Resting burn is the Mifflin-St Jeor equation, plus daily life and training.
export function foodFor(profile, plan) {
  const { weight, height, age, sex, goal } = profile, count = type => plan.week.filter(d => d.type === type).length;
  const rest = 10 * weight + 6.25 * height - 5 * age + (sex === 'f' ? -161 : 5);
  const burn = rest * ([1.3, 1.4, 1.55, 1.7][profile.activity ?? 0] + 0.03 * count('lift') + 0.02 * count('walk'));
  const floor = Math.ceil(Math.max(rest, sex === 'f' ? 1200 : 1500) / 50) * 50;     // never below what your body burns at rest
  const losing = goal === 'lose' && canLose(profile) && !(profile.goalWeight >= weight);
  // Half a percent of body weight a week, and never more than 22% under what you burn.
  const cut = losing ? Math.min(weight * 0.005 * 7700 / 7, burn * 0.22) : 0;
  const kcal = Math.max(floor, to(burn - cut + (goal === 'build' ? burn * 0.08 : 0), 50));
  // Protein goes by the weight you are heading for, within a BMI of 24 to 26, because body fat needs none.
  const at = x => x * (height / 100) ** 2, base = losing ? Math.min(weight, at(26), Math.max(profile.goalWeight ?? 0, at(24))) : leanish(profile);
  const p = to(base * { lose: sex === 'f' ? 1.9 : 2.1, build: 1.8, strong: 1.8, fit: 1.6 }[goal], 5), f = to(Math.max(0.7 * base, kcal * 0.285 / 9), 5);
  return { kcal, p, f, c: Math.max(50, to((kcal - 4 * p - 9 * f) / 4, 5)), steps: [7000, 8000, 10000, 10000][profile.activity ?? 0], burn: to(burn, 50), floor };
}
