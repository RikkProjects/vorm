// The coach: turns a profile and a list of equipment into a training week and a food target.
import { EX } from './exercises.js';
import { owns, canDo } from './gear.js';
import { PLACES, fillOf, splitsFor } from './slots.js';
import { loadsFor, stepUp } from './loads.js';
import { startOf, leanish } from './strength.js';
import { t, tr } from './i18n.js';

export const GOALS = { lose: 'Lose fat, keep strength', build: 'Build muscle', strong: 'Get stronger', fit: 'Stay fit and healthy' };
export const LEVELS = ['New to lifting', 'Six months to two years', 'More than two years'];
export const ACTIVITY = ['Mostly sitting', 'On my feet part of the day', 'On my feet most of the day', 'Physical work'];

/* ---------- what you want most ---------- */

export const FOCUS = { even: 'Everything evenly', glutes: 'Glutes and legs', upper: 'Chest, back and shoulders', arms: 'Shoulders and arms' };

// Hard sets a week for a muscle that should grow: new to lifting, up to two years, longer than that.
// A set counts half for the muscles that only help. The sources are in why.js.
const SETS_A_WEEK = { lose: [8, 11, 13], build: [10, 14, 17], strong: [8, 10, 12], fit: [6, 8, 10] };
// How that is spread over the body. Pulling gets a little more than pressing, and small muscles get a lot of theirs from the big lifts.
const SHARE = {
  m: { chest: 1.1, 'upper-back': 1.3, deltoids: 1, quadriceps: 1, hamstring: 0.85, gluteal: 0.95, biceps: 0.8, triceps: 0.8, abs: 0.55, calves: 0.5 },
  f: { chest: 0.85, 'upper-back': 1.25, deltoids: 0.95, quadriceps: 1, hamstring: 1.1, gluteal: 1.6, biceps: 0.65, triceps: 0.7, abs: 0.6, calves: 0.45 },
};
const MORE = {
  even: {},
  glutes: { gluteal: 1.3, hamstring: 1.2, quadriceps: 1.1, deltoids: 0.9, chest: 0.75, biceps: 0.75, triceps: 0.75 },
  upper: { chest: 1.35, 'upper-back': 1.35, deltoids: 1.3, quadriceps: 0.8, hamstring: 0.85, gluteal: 0.75, calves: 0.7 },
  arms: { biceps: 1.7, triceps: 1.7, deltoids: 1.35, chest: 0.9, quadriceps: 0.8, hamstring: 0.85, gluteal: 0.75, calves: 0.7 },
};
// More than this in a week, or in one workout, only costs recovery.
const MOST_A_WEEK = [14, 20, 24], MOST_A_DAY = [7, 10, 11];

export const setsFor = p => SETS_A_WEEK[p.goal ?? 'fit'][p.level ?? 1];
export const focusOf = p => (FOCUS[p.focus] ? p.focus : 'even');
// The sets a week every muscle is heading for.
export function weekGoal(p) {
  const level = p.level ?? 1, base = setsFor(p), share = SHARE[p.sex === 'f' ? 'f' : 'm'], more = MORE[focusOf(p)];
  return Object.fromEntries(Object.keys(share).map(m => [m, Math.min(MOST_A_WEEK[level], base * share[m] * (more[m] ?? 1))]));
}

/* ---------- reps, sets and rest ---------- */

// Rep ranges from heavy (zone 1) to light (zone 5).
const REPS = {
  lose: [[4, 6], [5, 8], [6, 10], [8, 12], [10, 15]],
  build: [[6, 8], [6, 10], [8, 12], [10, 15], [12, 20]],
  strong: [[3, 5], [4, 6], [6, 8], [8, 12], [10, 15]],
  fit: [[8, 10], [8, 12], [10, 15], [12, 15], [12, 20]],
};
// Sets to start with: a big lift, any other lift, and a small one. And the most each of them can grow to.
const SETS = { lose: [3, 3, 2], build: [3, 3, 3], strong: [4, 3, 2], fit: [3, 3, 2] }, NEW = [3, 2, 2];
const LIMIT = { lose: [4, 3, 3], build: [4, 4, 4], strong: [5, 4, 3], fit: [3, 3, 3] }, NEW_LIMIT = [3, 3, 3];
// Heavy pulls from the floor tire the whole body, so they never get many sets.
const FLOOR = ['dead', 'sumodead'];

// Women recover faster between sets, so they rest a little less and get more done in the same time. Heavy sets need longer for everyone.
export const restFor = p => (p.sex === 'f' ? (p.goal === 'strong' ? { restMain: 150, restOther: 75 } : { restMain: 120, restOther: 60 }) : p.goal === 'strong' ? { restMain: 180, restOther: 90 } : { restMain: 150, restOther: 75 });
export const LENGTHS = { 30: 3, 45: 4, 60: 5, 75: 6, 90: 7 };          // minutes: exercises
export const exercisesIn = p => (LENGTHS[p.minutes] ?? 5) + (p.sex === 'f' && p.minutes > 30 ? 1 : 0) + (p.days.length === 2 && p.minutes > 30 ? 1 : 0);

const WEIGHTS = ['barbell', 'dumbbells', 'cable', 'smith', 'chestm'], PULLS = ['hpull', 'vpull'], PRESSES = ['hpush', 'vpush'];
const armed = gear => WEIGHTS.some(x => gear.have.includes(x));
// The work a week is built on. Pulling counts as much as the big lifts, so your back keeps up with your chest,
// and without weights the push-up is a big lift too.
const isBig = (L, gear) => L.main || PULLS.includes(L.p) || (PRESSES.includes(L.p) && (!!L.of || !armed(gear)));
const kindOf = (L, gear) => (isBig(L, gear) ? 0 : L.iso ? 2 : 1);

// After the menopause bones need heavy loads, so once a woman knows the lifts, squats, deadlifts and overhead presses stay heavy.
const forBones = (p, L) => p.sex === 'f' && p.age >= 50 && (p.level ?? 1) > 0 && L.main && ['squat', 'hinge', 'vpush'].includes(L.p);

// One exercise in the plan. role 'l' is the lighter day of a lift that is trained twice a week.
export function itemFor(id, s, role) {
  const { profile } = s, L = EX[id], level = profile.level ?? 1;
  const item = { id, sets: (level ? SETS[profile.goal] : NEW)[kindOf(L, s.gear)] };
  if (role) item.role = role;
  if (L.reps) { [item.lo, item.hi] = L.reps[level]; return item; }
  const zone = Math.min(5, L.z + (role === 'l' ? (profile.goal === 'strong' ? 1 : 2) : 0) + (!level && L.main ? 1 : 0));
  [item.lo, item.hi] = forBones(profile, L) && item.role !== 'l' && zone < 4 ? [Math.min(5, REPS[profile.goal][zone - 1][0]), Math.min(8, REPS[profile.goal][zone - 1][1])] : REPS[profile.goal][zone - 1];
  // When your weights jump by more than a fifth, a set has to be allowed to drop further after a step up.
  if (L.of) { const { kg } = startOf(item, s), next = stepUp(kg, loadsFor(id, s.gear)); if (next && next / kg > 1.2) item.lo = Math.max(4, item.lo - 2); }
  return item;
}

/* ---------- what suits you ---------- */

const size = p => (p.weight && p.height ? bmi(p.weight, p.height) : 24);
// Pulling or dipping your whole body takes a while to earn, and longer when there is more of you.
const carriesSelf = p => (p.sex === 'f' ? (p.level ?? 1) > 1 && size(p) < 27 : (p.level ?? 1) > 0 && size(p) < 30);
// A bar on your back or pulled off the floor is not where everyone should start.
const gentle = p => ((p.age >= 60 || size(p) >= 35) && (p.level ?? 1) < 2) || (p.level === 0 && p.goal === 'fit');
const SELF = ['chin', 'pull', 'dips'], BARS = ['squat', 'fsquat', 'boxsquat', 'widesquat', 'pausesquat', 'dead', 'sumodead', 'rdl', 'goodm', 'bblunge', 'bbsplit'];
const PUSH = ['hpush', 'vpush', 'fly'], PULL = ['hpull', 'vpull', 'rear'];
const PUSHUPS = ['push', 'highpush', 'closepush', 'pushfeet', 'pike'];
const STEEP = ['pike', 'pushfeet', 'negchin', 'hangknee', 'rollout'];        // these take some strength first
const LATER = ['fsquat', 'pausesquat', 'widesquat', 'boxsquat', 'sumodead', 'goodm', 'bblunge', 'bbsplit', 'slrdl', 'pausebench', 'pushpress', 'underrow', 'skull', 'dbskull'];   // variations of something simpler
// What an exercise has to make up for when it doesn't suit you. Something you can't do yet comes after everything else.
function against(id, p) {
  const level = p.level ?? 1, heavy = size(p) >= 32;
  if ((SELF.includes(id) && !carriesSelf(p)) || (id === 'negchin' && heavy)) return 9;
  if ((id === 'bandchin' || id === 'negchin') && carriesSelf(p)) return 1.3;
  if ((BARS.includes(id) && gentle(p)) || (STEEP.includes(id) && (level === 0 || heavy))) return 1.2;
  if (LATER.includes(id) && level === 0) return 1;
  const raised = (p.sex === 'f' && level === 0) || heavy || p.age >= 65;                          // push-ups start with your hands on something high
  if (id === 'highpush' ? !raised : id === 'closepush' || id === 'benchdip' ? raised : false) return 1.3;
  if (id === 'push' && raised) return 1.1;
  if (id === 'bwsquat' && p.age >= 65 && level === 0) return 0.5;                                 // stand up from a chair first
  return 0;
}

/* ---------- the week ---------- */

// Big muscles come first when time is short.
const RANK = { chest: 1, 'upper-back': 1, quadriceps: 1.3, hamstring: 1.05, gluteal: 1, deltoids: 1, biceps: 0.85, triceps: 0.85, abs: 0.6, calves: 0.5 };
// The muscles a set counts for, as [muscle, share]. Core exercises are the only ones that count for your core.
const parts = L => (L.p === 'core' ? [['abs', 1]] : Object.entries(L.works).filter(([m]) => m !== 'abs' && RANK[m]));
const direct = L => parts(L).filter(([, share]) => share === 1).map(([m]) => m);
export function weekSets(week) {
  const out = Object.fromEntries(Object.keys(RANK).map(m => [m, 0]));
  for (const d of week) for (const i of d.items ?? []) for (const [m, share] of parts(EX[i.id])) out[m] += share * i.sets;
  return out;
}
// The same person always gets the same plan. A new mix deals the small exercises again.
const deal = (mix, place, id) => { let h = 2166136261 ^ mix; for (const c of `${place}/${id}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; return ((Math.imul(h, 1274126177) >>> 0) % 997) / 997; };
const FIRM = ['squat', 'squat2', 'hinge', 'hinge2', 'hpush', 'ipush', 'vpush', 'hpull', 'vpull', 'thrust'];    // the lifts you follow for the whole block

// Everything that could fill a place, with what speaks against it. Worked out once per plan.
function pool(place, wk) {
  if (wk.pools[place]) return wk.pools[place];
  const { s, have } = wk, { profile } = s, [slot, role] = place.split(':'), out = [];
  PLACES[slot].forEach((list, tier) => list.forEach((id, i) => {
    if (!canDo(EX[id], have) || out.some(x => x.item.id === id)) return;
    const item = itemFor(id, s, role && EX[id].of ? role : undefined), at = startOf(item, s);
    if (at.heavy && !(EX[id].main && at.reps >= 3)) return;                        // even your lightest weight is too much
    const cost = tier * 1.5 + against(id, profile) + (at.heavy ? 1.2 : 0) + i * 0.01 + (wk.mix && !(FIRM.includes(slot) && !role) ? 0.9 * deal(wk.mix, slot, id) : 0);
    out.push({ item, cost, suits: against(id, profile) < 1 && !at.heavy });
  }));
  return wk.pools[place] = out;
}

// A day has room for one small exercise of a kind, and two for what you want most.
const FOR = { even: [], glutes: ['glute', 'lunge'], upper: ['side', 'rear', 'fly'], arms: ['biceps', 'triceps', 'side'] };
const roomFor = (p, day, focus) => day.items.filter(i => EX[i.id].p === p).length < (!day.few && (['hpull', 'vpull', 'hpush', 'hinge'].includes(p) || FOR[focus].includes(p)) ? 2 : 1);

// The best exercise for a place on this day. small: what fills a day up has to suit you, and the day needs room for it.
function choose(place, day, wk, small, muscle) {
  const [slot, role] = place.split(':'), yesterday = wk.days.find(d => d.at === day.at - 1);
  let best = null, cost = Infinity;
  // The day after a heavy pull from the floor, the back of your legs gets something lighter.
  for (const x of pool(day.tired && slot.startsWith('hinge') ? 'hams' : place, wk)) {
    const { id } = x.item;
    if (day.items.some(i => i.id === id) || (small && (!x.suits || !roomFor(EX[id].p, day, wk.focus) || !worth(wk, day, id, 2))) || (muscle && EX[id].works[muscle] !== 1)) continue;
    if (PUSHUPS.includes(id) && day.items.some(i => PUSHUPS.includes(i.id))) continue;                       // one kind of push-up a day
    // Something new comes before something you already did this week, except on the lighter day of a lift.
    // And never what you did the day before, when there is anything else.
    const c = x.cost + (role ? 0 : wk.times[id] ?? 0) + (yesterday?.items.some(i => i.id === id) ? 2 : 0);
    if (c < cost) { cost = c; best = x; }
  }
  if (!best) return null;
  const item = { ...best.item };
  if (item.role && !wk.times[item.id] && !EX[item.id].main) { delete item.role; const plain = itemFor(item.id, wk.s); item.lo = plain.lo; item.hi = plain.hi; }
  return item;
}

function count(wk, day, id, n) {
  for (const [m, share] of parts(EX[id])) { wk.sets[m] = (wk.sets[m] ?? 0) + share * n; day.load[m] = (day.load[m] ?? 0) + share * n; }
  if (PUSH.includes(EX[id].p)) wk.push += n; if (PULL.includes(EX[id].p)) wk.pull += n;
}
function add(wk, day, item, fixed) { day.items.push(item); if (fixed) day.fixed++; wk.times[item.id] = (wk.times[item.id] ?? 0) + 1; count(wk, day, item.id, item.sets); }

// What some more sets are worth today. The first sets for a muscle do the most, every further one a little less,
// and a second day in the week counts extra.
function worth(wk, day, id, n) {
  const L = EX[id]; let sum = 0, open = false;
  for (const [m, share] of parts(L)) {
    const goal = wk.goal[m], now = wk.sets[m] ?? 0;
    if (share === 1) {
      if (now + n > wk.most || (day.load[m] ?? 0) + n > wk.mostToday) return 0;
      if (now >= goal && m !== 'gluteal') return 0;                                 // enough of this one. Your glutes work in every leg exercise, so they don't count here
      if (now < goal) open = true;
    } else if (now + share * n > wk.most + 1) return 0;
    const seen = wk.days.filter(d => (d.load[m] ?? 0) >= 1).length, second = RANK[m] >= 1 && (day.load[m] ?? 0) < 1 && seen < 2;
    // Presses and rows leave part of your arms and the sides of your shoulders untrained, so the first small exercise for them is worth more.
    const first = L.iso && share === 1 && ['biceps', 'triceps', 'deltoids'].includes(m) && !wk.days.some(d => d.items.some(i => EX[i.id].iso && EX[i.id].works[m] === 1));
    sum += RANK[m] * (wk.more[m] > 1 ? 1.2 : 1) * goal * (Math.exp(-1.7 * now / goal) - Math.exp(-1.7 * (now + share * n) / goal)) * (second ? 1.7 : 1) * (first ? (m === 'deltoids' ? 1.3 : 2.5) : 1);
  }
  // Your back keeps up with your chest: as many sets of pulling as of pressing.
  const even = PUSH.includes(L.p) ? (wk.push + n > wk.pull * 1.15 ? 0.6 : 1) : PULL.includes(L.p) && wk.pull < wk.push ? 1.3 : 1;
  return open ? sum * even : 0;                                                     // 0: nothing left that still needs it
}

export const COACH = 5;                                    // goes up when plans get better, so older plans get an offer
export function makePlan(s) {
  const { profile, gear } = s, dates = [...profile.days].sort((a, b) => a - b).slice(0, 6), have = owns(gear), level = profile.level ?? 1, focus = focusOf(profile), rest = restFor(profile), room = profile.minutes + 2.4;
  const split = splitOf(profile, gear), wk = { s, have, mix: profile.mix ?? 0, pools: {}, focus, goal: weekGoal(profile), more: MORE[focus], push: 0, pull: 0, most: MOST_A_WEEK[level], mostToday: MOST_A_DAY[level], sets: {}, times: {}, days: [] };
  const time = items => exact(items, rest), limit = i => Math.min(FLOOR.includes(i.id) ? (profile.goal === 'strong' ? 4 : 3) : 9, i.role === 'l' ? 4 : 9, (level ? LIMIT[profile.goal] : NEW_LIMIT)[kindOf(EX[i.id], gear)]), most = exercisesIn(profile), old = profile.age >= 65;

  // First the big lifts of every day.
  split.days.forEach(([name, ...places], k) => {
    const before = wk.days[k - 1], day = { at: dates[k], name, items: [], load: {}, fixed: 0, tired: before?.at === dates[k] - 1 && before.items.some(i => EX[i.id].p === 'hinge' && EX[i.id].main) };
    wk.days.push(day);
    for (const p of places) { if (day.items.length >= most) break; const item = choose(p, day, wk); if (item) add(wk, day, item, true); }
    // Balance is a skill, and from 65 on it is worth training every time.
    if (old) add(wk, day, { ...itemFor('balance', s), sets: 2 });
    fit(day, wk, room, time);
  });
  // With many days the big lifts alone can be more than a muscle needs. The later ones of a day give up a set first.
  for (;;) {
    const spare = wk.days.flatMap(d => d.items.map((i, n) => [d, i, n])).filter(([, i, n]) => i.sets > (n ? 2 : 3) && direct(EX[i.id]).length && direct(EX[i.id]).every(m => (wk.sets[m] ?? 0) - 1 >= wk.goal[m]))
      .sort((a, b) => b[2] - a[2] || b[1].sets - a[1].sets)[0];
    if (!spare) break;
    spare[1].sets--; count(wk, spare[0], spare[1].id, -1);
  }
  // Then everything else, always where one more minute brings the most.
  // only: a new exercise, not another set of one that is there. muscle: it has to train this one.
  const more = (days, only, muscle) => {
    let best = null, value = 0;
    for (const day of days) {
      const now = time(day.items), full = day.items.length - (old ? 1 : 0) >= most;
      for (const i of day.items) {
        if (only || i.sets >= limit(i) || i.id === 'balance') continue;
        i.sets++; const cost = time(day.items) - now; i.sets--;
        if (now + cost > room) continue;
        const v = worth(wk, day, i.id, 1) / cost;
        if (v > value) { value = v; best = () => { i.sets++; count(wk, day, i.id, 1); }; }
      }
      if (!full) for (const p of fillOf(day.name)) {
        const item = choose(p, day, wk, true, muscle);
        if (!item) continue;
        for (const sets of new Set([item.sets, 2])) {
          const x = { ...item, sets }, cost = time([...day.items, x]) - now;
          if (now + cost > room) continue;
          const v = worth(wk, day, x.id, sets) / cost;
          if (v > value) { value = v; best = () => add(wk, day, x); }
        }
      }
    }
    best?.();
    return !!best;
  };
  // Every big muscle should work on two days of the week, so that comes first.
  const today = (d, m) => (d.load[m] ?? 0) >= 1;
  for (const m of ['quadriceps', 'upper-back', 'hamstring', 'chest', 'gluteal']) for (let k = 0; k < 4 && wk.days.filter(d => today(d, m)).length < 2; k++) {
    const others = wk.days.filter(d => !today(d, m));
    if (more(others, true, m) || profile.minutes < 45) break;
    for (const d of others) giveUp(d, wk);                                             // no time for it yet, so the other lifts make room
  }
  if (profile.minutes > 30 && !wk.sets.abs) more(wk.days, true, 'abs');                 // and something for your core, once at least
  while (more(wk.days));
  // Time left over? Muscle and strength still gain a little from more sets. While you eat less, and for staying fit, they don't, so you are done early.
  if (level && ['build', 'strong'].includes(profile.goal)) { for (const m in wk.goal) wk.goal[m] = Math.min(wk.most, wk.goal[m] * 1.25); while (more(wk.days)); }
  // Nobody changes clothes for two exercises.
  const { goal: aim, most: top } = wk;
  for (const day of wk.days) while (day.items.filter(i => i.id !== 'balance').length < 3) {
    Object.assign(wk, { goal: Object.fromEntries(Object.keys(aim).map(m => [m, 60])), most: 60 });
    const had = day.items.length;
    day.few = true; more([day], true); day.few = false;
    Object.assign(wk, { goal: aim, most: top });
    if (day.items.length > had) continue;
    const i = day.items.findLast((x, n) => x.sets > (n ? 2 : 3)) ?? day.items.findLast(x => x.sets > 2);
    if (!i) break;
    i.sets--; count(wk, day, i.id, -1);
  }

  const week = Array.from({ length: 7 }, () => ({ type: 'rest' }));
  for (const d of wk.days) week[d.at] = { type: 'lift', name: d.name, items: inOrder(d, gear) };
  for (const d of cardioDays(dates, profile.goal)) week[d] = { type: 'walk' };
  // Week 12 tests a lift you know your numbers on, so you can see what twelve weeks did.
  const known = ['bench', 'squat', 'dead', 'press'].find(id => profile.known?.[id] && week.some(d => d.items?.some(i => i.id === id)));
  const test = known ? { id: known, kg: profile.known[known].kg } : null;
  return { v: COACH, week, test, cardio: gear.have.includes('treadmill') ? 'walk' : gear.have.includes('bike') ? 'bike' : gear.have.includes('rower') ? 'row' : 'walk' };
}

// Big lifts first, then what trains several muscles at once, then the small ones, then your core and calves.
const inOrder = (day, gear) => day.items.map((i, k) => [k < day.fixed ? k + (isBig(EX[i.id], gear) ? 0 : 50) : i.id === 'balance' ? 400 + k : ['core', 'calves'].includes(EX[i.id].p) ? 300 + k : EX[i.id].iso ? 200 + k : 100 + k, i]).sort((a, b) => a[0] - b[0]).map(x => x[1]);

// A short workout has to end on time: the lift with the most sets gives one up, presses before pulls. When that is not enough, the last lift goes.
function giveUp(day, wk) {
  const lifts = day.items.filter(i => i.id !== 'balance'), rank = i => i.sets * 100 + (PUSH.includes(EX[i.id].p) ? 10 : 0) + lifts.indexOf(i), over = least => lifts.filter((i, n) => i.sets > (n ? 2 : least)).sort((a, b) => rank(b) - rank(a))[0], i = over(3) ?? over(2);
  if (i) { i.sets--; count(wk, day, i.id, -1); }
  return !!i;
}
function fit(day, wk, room, time) {
  while (time(day.items) > room) {
    const lifts = day.items.filter(i => i.id !== 'balance');
    if (giveUp(day, wk)) continue;
    if (lifts.length > 2) { const i = lifts.at(-1); count(wk, day, i.id, -i.sets); wk.times[i.id]--; day.items.splice(day.items.indexOf(i), 1); day.fixed--; }
    else return;
  }
}

/* ---------- ways to split the week ---------- */

// Without weights a split has too little to choose from, so every day trains the whole body.
export function splitsOf(profile, gear) {
  const p = { ...profile, focus: focusOf(profile), days: [...profile.days].sort((a, b) => a - b).slice(0, 6) }, all = splitsFor(p);
  if (armed(gear) || p.days.length < 4) return all;
  const four = splitsFor({ ...p, days: [0, 1, 3, 4] }).find(x => x.key === 'full').days;
  return [{ key: 'full', days: p.days.map((_, i) => four[i % 4]) }];
}
export const splitOf = (profile, gear) => { const all = splitsOf(profile, gear); return all.find(x => x.key === profile.split) ?? all[0]; };

// The next mix that really brings something new: at least two exercises that weren't there. null when your equipment allows nothing else.
export function nextMix(s) {
  const had = new Set(makePlan(s).week.flatMap(d => d.items ?? []).map(i => i.id)), now = s.profile.mix ?? 0;
  for (let mix = now + 1; mix < now + 15; mix++) if (new Set(makePlan({ ...s, profile: { ...s.profile, mix } }).week.flatMap(d => d.items ?? []).map(i => i.id).filter(id => !had.has(id))).size > 1) return mix;
  return null;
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
const exact = (items, rest) => 5 + items.reduce((n, i) => {
  const L = EX[i.id], sides = L.each ? 1.6 : 1;
  return n + (L.main ? 3 : 1.5) + i.sets * (0.7 * sides + (L.main ? rest.restMain : rest.restOther) / 60);
}, 0);
export const minutesFor = (items, settings) => Math.round(exact(items, settings) / 5) * 5;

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
