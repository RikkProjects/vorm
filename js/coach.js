// The coach: turns a profile and a list of equipment into a training week and a food target.
import { EX } from './exercises.js';
import { owns, canDo } from './gear.js';
import { PLACES, fillOf, splitsFor } from './slots.js';
import { loadsFor, stepUp } from './loads.js';
import { startOf, leanish } from './strength.js';
import { wishesOf, moreOf, focusOf, twiceOf, isSkill, MUST } from './wishes.js';
import { t, tr } from './i18n.js';

export const GOALS = { lose: 'Lose fat, keep muscle', recomp: 'Lose fat and build muscle', build: 'Build muscle', strong: 'Get stronger', stamina: 'Improve stamina', fit: 'Stay healthy' };
export const LEVELS = ['New to strength training', 'Six months to two years', 'More than two years'];
export const ACTIVITY = ['Mostly sitting', 'On my feet part of the day', 'On my feet most of the day', 'Physical work'];

/* ---------- sets a week ---------- */

// Hard sets a week for a muscle that should grow: new to lifting, up to two years, longer than that.
// A set counts half for the muscles that only help. The sources are in why.js.
const SETS_A_WEEK = { lose: [8, 11, 13], recomp: [9, 12, 15], build: [10, 14, 17], strong: [8, 10, 12], stamina: [6, 8, 10], fit: [6, 8, 10] };
// How that is spread over the body. Pulling gets a little more than pressing, and small muscles get a lot of theirs from the big lifts.
const SHARE = {
  m: { chest: 1.1, 'upper-back': 1.3, deltoids: 1, quadriceps: 1, hamstring: 0.85, gluteal: 0.95, biceps: 0.8, triceps: 0.8, abs: 0.55, calves: 0.5 },
  f: { chest: 0.85, 'upper-back': 1.25, deltoids: 0.95, quadriceps: 1, hamstring: 1.1, gluteal: 1.6, biceps: 0.65, triceps: 0.7, abs: 0.6, calves: 0.45 },
};
// More than this in a week, or in one workout, only costs recovery.
const MOST_A_WEEK = [14, 20, 24], MOST_A_DAY = [7, 10, 11];

export const setsFor = p => SETS_A_WEEK[p.goal ?? 'fit'][p.level ?? 1];
// The sets a week every muscle is heading for.
export function weekGoal(p) {
  const level = p.level ?? 1, base = setsFor(p), share = SHARE[p.sex === 'f' ? 'f' : 'm'], more = moreOf(p);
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
REPS.recomp = REPS.stamina = REPS.build;
// Sets to start with: a big lift, any other lift, and a small one. And the most each of them can grow to.
const SETS = { lose: [3, 3, 2], recomp: [3, 3, 3], build: [3, 3, 3], strong: [4, 3, 2], stamina: [3, 3, 2], fit: [3, 3, 2] }, NEW = [3, 2, 2];
const LIMIT = { lose: [4, 3, 3], recomp: [4, 4, 3], build: [4, 4, 4], strong: [5, 4, 3], stamina: [3, 3, 3], fit: [3, 3, 3] }, NEW_LIMIT = [3, 3, 3];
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
const gentle = p => ((p.age >= 60 || size(p) >= 35) && (p.level ?? 1) < 2) || (p.level === 0 && ['fit', 'stamina'].includes(p.goal));
const SELF = ['chin', 'pull', 'dips'], BARS = ['squat', 'fsquat', 'boxsquat', 'widesquat', 'pausesquat', 'dead', 'sumodead', 'rdl', 'goodm', 'bblunge', 'bbsplit'];
const PUSH = ['hpush', 'vpush', 'fly'], PULL = ['hpull', 'vpull', 'rear'];
const PUSHUPS = ['push', 'highpush', 'closepush', 'pushfeet', 'pike'];
const STEEP = ['pike', 'pushfeet', 'negchin', 'hangknee', 'rollout'];        // these take some strength first
const LATER = ['fsquat', 'pausesquat', 'widesquat', 'boxsquat', 'sumodead', 'goodm', 'bblunge', 'bbsplit', 'slrdl', 'pausebench', 'pushpress', 'underrow', 'skull', 'dbskull'];   // variations of something simpler
// Every landing is several times your weight on your knees and ankles, so jumps wait when there is a lot of you, and from 65 on.
export const canJump = p => size(p) < 32 && !(p.age >= 65);
// What an exercise has to make up for when it doesn't suit you. Something you can't do yet comes after everything else.
function against(id, p) {
  const level = p.level ?? 1, heavy = size(p) >= 32;
  if ((SELF.includes(id) && !carriesSelf(p)) || (id === 'negchin' && heavy) || (EX[id].p === 'jump' && !canJump(p))) return 9;
  if (id === 'jumpsquat' && (level === 0 || p.age >= 50)) return 1.2;                             // small jumps first
  if ((id === 'bandchin' || id === 'negchin') && carriesSelf(p)) return 1.3;
  if (id === 'negchin' && wishesOf(p).includes('pullup')) return 0;                               // lowering yourself slowly is how you learn it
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
// Jumps are for speed. They are too easy on the muscles to count.
const parts = L => (L.p === 'core' ? [['abs', 1]] : L.p === 'jump' ? [] : Object.entries(L.works).filter(([m]) => m !== 'abs' && RANK[m]));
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

// A day has room for one small exercise of a kind, and two for what you want more of.
const roomFor = (p, day, wk) => day.items.filter(i => EX[i.id].p === p).length < (!day.few && (['hpull', 'vpull', 'hpush', 'hinge'].includes(p) || wk.twice.includes(p)) ? 2 : 1);

// The best exercise for a place on this day. small: what fills a day up has to suit you, and the day needs room for it.
// What a wish asks for only has to suit you.
function choose(place, day, wk, small, muscle) {
  const [slot, role] = place.split(':'), yesterday = wk.days.find(d => d.at === day.at - 1);
  let best = null, cost = Infinity;
  // The day after a heavy pull from the floor, the back of your legs gets something lighter.
  for (const x of pool(day.tired && slot.startsWith('hinge') ? 'hams' : place, wk)) {
    const { id } = x.item;
    if ((wk.only && !wk.only.has(id)) || day.items.some(i => i.id === id) || (small && (!x.suits || (small === 'wish' ? parts(EX[id]).some(([m, share]) => (day.load[m] ?? 0) + 2 * share > wk.mostToday + 1) : !roomFor(EX[id].p, day, wk) || !worth(wk, day, id, 2)))) || (muscle && EX[id].works[muscle] !== 1)) continue;
    if (PUSHUPS.includes(id) && day.items.some(i => PUSHUPS.includes(i.id))) continue;                       // one kind of push-up a day
    // Something new comes before something you already did this week, except on the lighter day of a lift and for what you practise.
    // And never what you did the day before, when there is anything else.
    const c = x.cost + (role ? 0 : (wk.times[id] ?? 0) * (SKILLS.includes(slot) ? 0.02 : 1)) + (yesterday?.items.some(i => i.id === id) ? 2 : 0);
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

// What both ways of planning a week share: the week so far with the numbers of this person, and the step that adds whatever brings the most.
// only (in wk): the exercises it may choose from, when it should stay with the ones you have.
function workbench(s) {
  const { profile, gear } = s, level = profile.level ?? 1, wishes = wishesOf(profile), rest = restFor(profile), room = profile.minutes + 2.4, most = exercisesIn(profile), old = profile.age >= 65;
  const wk = { s, have: owns(gear), mix: profile.mix ?? 0, pools: {}, skills: wishes.some(isSkill), twice: twiceOf(profile), goal: weekGoal(profile), more: moreOf(profile), push: 0, pull: 0, most: MOST_A_WEEK[level], mostToday: MOST_A_DAY[level], sets: {}, times: {}, days: [], only: null };
  const time = items => exact(items, rest), limit = i => Math.min(FLOOR.includes(i.id) ? (profile.goal === 'strong' ? 4 : 3) + (wishes.includes('dead') ? 1 : 0) : 9, i.role === 'l' ? 4 : 9, (level ? LIMIT[profile.goal] : NEW_LIMIT)[kindOf(EX[i.id], gear)]);
  // Adds one set or one exercise, always where one more minute brings the most.
  // only: a new exercise, not another set of one that is there. muscle: it has to train this one.
  const more = (days, only, muscle) => {
    let best = null, value = 0;
    for (const day of days) {
      const now = time(day.items), full = day.items.length - (old ? 1 : 0) - Math.min(1, day.asked) >= most;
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
  // Nobody changes clothes for two exercises.
  const atLeastThree = day => {
    const { goal: aim, most: top } = wk;
    while (day.items.filter(i => i.id !== 'balance').length < 3) {
      Object.assign(wk, { goal: Object.fromEntries(Object.keys(aim).map(m => [m, 60])), most: 60 });
      const had = day.items.length;
      day.few = true; more([day], true); day.few = false;
      Object.assign(wk, { goal: aim, most: top });
      if (day.items.length > had) continue;
      const i = day.items.findLast((x, n) => x.sets > (n ? 2 : 3)) ?? day.items.findLast(x => x.sets > 2);
      if (!i) break;
      i.sets--; count(wk, day, i.id, -1);
    }
  };
  return { wk, level, wishes, room, most, old, time, limit, more, atLeastThree };
}
const newDay = (at, name, more = {}) => ({ at, name, items: [], load: {}, fixed: 0, kept: new Set(), opens: new Set(), asked: 0, ...more });
// Week 12 tests a lift you know your numbers on, so you can see what twelve weeks did. What you want to get better at comes first.
function testFor(profile, week) {
  const known = [...wishesOf(profile), 'bench', 'squat', 'dead', 'press'].find(id => profile.known?.[id] && week.some(d => d.items?.some(i => i.id === id)));
  return known ? { id: known, kg: profile.known[known].kg } : null;
}

export const COACH = 6;                                    // goes up when plans get better, so older plans get an offer
export function makePlan(s) {
  const { profile, gear } = s, dates = [...profile.days].sort((a, b) => a - b).slice(0, 6), split = splitOf(profile, gear), { wk, level, wishes, room, most, old, time, more, atLeastThree } = workbench(s);

  // First the big lifts of every day.
  split.days.forEach(([name, ...places], k) => {
    const before = wk.days[k - 1], day = newDay(dates[k], name, { tired: before?.at === dates[k] - 1 && before.items.some(i => EX[i.id].p === 'hinge' && EX[i.id].main) });
    wk.days.push(day);
    for (const [n, p] of withPull(places, most, wk.skills).entries()) { if (day.items.length >= most) break; const item = choose(p, day, wk); if (item) { add(wk, day, item, true); if (SKILLS.includes(p)) day.kept.add(item.id); if (wk.skills && !n) day.lead = item.id; } }
    // Balance is a skill, and from 65 on it is worth training every time.
    if (old) add(wk, day, { ...itemFor('balance', s), sets: 2 });
    fit(day, wk, room, time);
  });
  // Then what your wishes ask for, in turns, so each of them gets something when time is short.
  for (let k = 0; k < dates.length; k++) for (let n = 0; n < 3; n++) for (const w of wishes) { const [place, times, opens] = MUST[w]?.[n] ?? []; if (k < times) insist(wk, place, k, opens, room, time, most + (old ? 2 : 1)); }
  // With many days the big lifts alone can be more than a muscle needs. The later ones of a day give up a set first.
  for (;;) {
    const spare = wk.days.flatMap(d => d.items.map((i, n) => [d, i, n])).filter(([d, i, n]) => i.sets > (n ? 2 : 3) && !d.kept.has(i.id) && direct(EX[i.id]).length && direct(EX[i.id]).every(m => (wk.sets[m] ?? 0) - 1 >= wk.goal[m]))
      .sort((a, b) => b[2] - a[2] || b[1].sets - a[1].sets)[0];
    if (!spare) break;
    spare[1].sets--; count(wk, spare[0], spare[1].id, -1);
  }
  // Then everything else. Every big muscle should work on two days of the week, so that comes first.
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
  wk.days.forEach(atLeastThree);

  const week = Array.from({ length: 7 }, () => ({ type: 'rest' }));
  for (const d of wk.days) week[d.at] = { type: 'lift', name: d.name, items: inOrder(d, gear) };
  for (const [d, hard] of cardioDays(dates, profile)) week[d] = hard ? { type: 'walk', hard } : { type: 'walk' };
  return { v: COACH, week, test: testFor(profile, week), cardio: wishes.includes('run') && size(profile) < 35 ? 'run' : gear.have.includes('treadmill') ? 'walk' : gear.have.includes('bike') ? 'bike' : gear.have.includes('rower') ? 'row' : 'walk' };
}

/* ---------- the same plan on other days ---------- */

const MOVES = ['squat', 'hinge', 'hpush', 'vpush', 'hpull', 'vpull'];                  // what a week should never lose
const LEG = ['squat', 'lunge', 'quads', 'hams', 'hinge', 'thrust', 'glute'], has = (d, p) => d.items.some(i => EX[i.id].p === p);
// A day for the upper body or for legs. Once it has both, it is a day for the whole body.
const kindOfDay = d => { const kind = { upper: 'top', push: 'top', pull: 'top', lower: 'legs', legs: 'legs' }[d.name.split(':')[0]], legs = d.items.some(i => LEG.includes(EX[i.id].p)), top = d.items.some(i => [...PUSH, ...PULL].includes(EX[i.id].p)); return (kind === 'top' && legs) || (kind === 'legs' && top) ? null : kind; };

// Keeps your workouts, but on other days or with more or less time. What was on a day that goes finds a place on the others, as far as
// your muscles still need it and there is time. A new day gets whatever brings the most on top of the rest.
// Returns the plan, and from: which day of the old plan every workout was on.
export function fitDays(s, { days = s.profile.days, minutes = s.profile.minutes } = {}) {
  const { plan, gear } = s, profile = { ...s.profile, minutes, days: [...days].sort((a, b) => a - b) }, { wk, room, most, old, time, more, atLeastThree } = workbench({ ...s, profile });
  const all = [0, 1, 2, 3, 4, 5, 6], was = all.filter(i => plan.week[i].type === 'lift'), to = profile.days, gone = was.filter(i => !to.includes(i)), fresh = to.filter(i => !was.includes(i)), from = Object.fromEntries(to.filter(i => was.includes(i)).map(i => [i, i]));
  // A day that goes and one that comes: the workout moves to the nearest.
  while (gone.length && fresh.length) {
    const [a, b] = gone.flatMap(x => fresh.map(y => [x, y])).reduce((m, x) => (gap(...x) < gap(...m) ? x : m));
    from[b] = a; gone.splice(gone.indexOf(a), 1); fresh.splice(fresh.indexOf(b), 1);
  }
  for (const at of to) { const before = plan.week[from[at]], day = newDay(at, before?.name ?? 'full'); wk.days.push(day); for (const i of before?.items ?? []) add(wk, day, { ...i }); day.long = time(day.items); }

  // Never more than before, unless there is more time now.
  const goal = wk.goal, had = weekSets(plan.week), lost = gone.flatMap(i => plan.week[i].items.filter(x => x.id !== 'balance' && canDo(EX[x.id], wk.have)).map(x => ({ ...x }))), mine = new Set(was.flatMap(i => plan.week[i].items.map(x => x.id)));
  wk.asked = wishesOf(profile).flatMap(w => MUST[w] ?? []).map(([place]) => PLACES[place === 'smalljump' ? 'jumps' : place].flat());
  if (minutes <= s.profile.minutes) wk.goal = Object.fromEntries(Object.keys(goal).map(m => [m, Math.max(1, Math.min(goal[m], had[m]))]));
  if (minutes < s.profile.minutes) for (const d of wk.days) { while (d.items.length > most + (old ? 1 : 0) || time(d.items) > room) { const c = cheapest(wk, d, time, d.items.length > most + (old ? 1 : 0)); if (!c) break; c.cut(); } d.long = 0; }

  const to2 = { time, room, most: most + (old ? 1 : 0), s: { ...s, profile } }, twice = (days, m) => days.filter(d => (d.load?.[m] ?? (d.items ?? []).reduce((n, i) => n + (EX[i.id].works[m] ?? 0) * i.sets, 0)) >= 1).length > 1;
  for (const m of ['quadriceps', 'upper-back', 'hamstring', 'chest', 'gluteal']) if (twice(plan.week, m)) while (!twice(wk.days, m) && bring(wk, lost, to2, m));
  while (bring(wk, lost, to2));
  // The lighter day of a lift takes over when the heavy one is gone.
  for (const x of was.flatMap(i => plan.week[i].items).filter(x => !x.role && EX[x.id].of)) {
    const left = wk.days.flatMap(d => d.items.filter(i => i.id === x.id).map(i => [d, i]));
    if (!left.length || left.some(([, i]) => !i.role)) continue;
    const [d, i] = left[0]; delete i.role; i.lo = x.lo; i.hi = x.hi;
    while (i.sets < x.sets && time(d.items) + 2 < Math.max(room, d.long)) { i.sets++; count(wk, d, i.id, 1); }
  }
  // Time left over goes to the exercises you have, and with longer workouts to new ones too.
  const those = wk.days.filter(d => from[d.at] != null);
  wk.only = mine; while (more(those));
  if (minutes > s.profile.minutes) { wk.only = null; while (more(those)); }

  // A day on top of the others: a little more of everything. It is built like the days in the usual ways to split a week, whichever adds the most.
  for (const d of wk.days.filter(d => from[d.at] == null)) {
    wk.goal = Object.fromEntries(Object.keys(goal).map(m => [m, Math.min(wk.most, Math.max(goal[m], wk.sets[m] ?? 0) * 1.25)])); wk.only = null;
    const steady = old ? [{ ...itemFor('balance', s), sets: 2 }] : []; let best = null, top = -1;
    for (const [name, ...places] of splitsOf(profile, gear).flatMap(x => x.days)) {
      const kept = { sets: { ...wk.sets }, times: { ...wk.times }, push: wk.push, pull: wk.pull }; let sum = 0;
      d.name = name;
      for (const p of places.slice(0, most)) { const item = choose(p, d, wk); if (!item) continue; const v = worth(wk, d, item.id, item.sets); if (v && time([...steady, ...d.items, item]) <= room) { sum += v; add(wk, d, item, true); } }
      if (sum > top) { top = sum; best = { name, items: d.items }; }
      Object.assign(wk, kept); Object.assign(d, { items: [], load: {}, fixed: 0 });
    }
    d.name = best.name; best.items.forEach(i => add(wk, d, i, true));
    steady.forEach(i => add(wk, d, i));
    while (more([d]));
    if (d.items.length < 3 + steady.length) d.name = 'full';                              // too little for this kind of day with your equipment
    atLeastThree(d);
  }

  const week = plan.week.map(d => structuredClone(d)), label = {};
  for (const [b, a] of Object.entries(from)) if (+b !== a) week[a] = week[b].type === 'walk' ? week[b] : { type: 'rest' };       // a workout and a cardio day swap places
  gone.forEach(i => { week[i] = { type: 'rest' }; });
  const homeless = fresh.filter(i => plan.week[i].type === 'walk').map(i => plan.week[i]);
  for (const d of wk.days) {
    if (!kindOfDay(d) && d.name !== 'own') d.name = 'full';
    (label[d.name.split(':')[0]] ??= []).push(d);
  }
  for (const [kind, list] of Object.entries(label)) if (kind !== 'own') list.forEach((d, n) => { d.name = list.length < 2 ? kind : `${kind}:${kind === 'full' ? 'ABCDEF'[n] : n + 1}`; });
  for (const d of wk.days) week[d.at] = { type: 'lift', name: d.name, items: from[d.at] == null ? inOrder(d, gear) : slotIn(d.items, plan.week[from[d.at]].items, gear) };
  // Cardio that lost its day moves to a free one, as long as another day stays free.
  for (const w of homeless) { const free = all.filter(i => week[i].type === 'rest'), busy = all.filter(i => week[i].type === 'walk'); if (free.length > 1 || (free.length && !busy.length && profile.goal === 'stamina')) week[free.reduce((a, b) => (Math.min(4, ...busy.map(x => gap(x, b))) > Math.min(4, ...busy.map(x => gap(x, a))) ? b : a))] = w; }
  // One day of the week stays free.
  if (!week.some(d => d.type === 'rest')) { const walks = all.filter(i => week[i].type === 'walk'), i = walks.findLast(x => !week[x].hard) ?? walks.at(-1); if (i != null) week[i] = { type: 'rest' }; }
  const test = plan.test && week.some(d => d.items?.some(i => i.id === plan.test.id)) ? plan.test : testFor(profile, week);
  return { plan: { ...plan, week, test }, profile, from };
}

// What some sets are worth to the week, seen from without them. The last exercise of a movement counts a lot.
function lossOf(wk, d, i, n) {
  const { p } = EX[i.id], last = n === i.sets && MOVES.includes(p) && wk.days.flatMap(o => o.items).filter(x => EX[x.id].p === p).length < 2;
  count(wk, d, i.id, -n); const v = worth(wk, d, i.id, n); count(wk, d, i.id, n);
  return v + (last ? 6 : 0);
}
// The cut that hurts a day the least for the minutes it saves: a set, or a whole exercise. The big lifts stay as long as they can,
// and so does the last exercise of a kind that your focus asks for.
function cheapest(wk, d, time, whole) {
  let best = null; const now = time(d.items), { gear } = wk.s;
  for (const i of d.items) {
    if (i.id === 'balance') continue;
    for (const n of new Set([...(whole || i.sets < 3 ? [] : [1]), i.sets])) {
      const items = n === i.sets ? d.items.filter(x => x !== i) : d.items.map(x => (x === i ? { ...x, sets: x.sets - n } : x)), L = EX[i.id], loss = lossOf(wk, d, i, n) + (n === i.sets ? (L.main ? (i.role ? 2 : 6) : isBig(L, gear) ? 1.5 : 0.8) : L.main && !i.role && i.sets < 4 ? 1.5 : 0.15) + (n === i.sets && wk.asked.some(l => l.includes(i.id) && !wk.days.some(o => o !== d && o.items.some(x => l.includes(x.id)))) ? 5 : 0), v = loss / (now - time(items));
      if (!best || v < best.v) best = { v, loss, cut() { const at = d.items.indexOf(i); count(wk, d, i.id, -n); if (n === i.sets) { d.items.splice(at, 1); wk.times[i.id]--; return () => { d.items.splice(at, 0, i); wk.times[i.id]++; count(wk, d, i.id, n); }; } i.sets -= n; return () => { i.sets += n; count(wk, d, i.id, n); }; } };
    }
  }
  return best;
}
// Brings back one exercise from a day that is gone, where it does the most. On a full day something that matters less makes room.
// The big lifts count for more, because they are the ones you follow. muscle: it has to train this one, on a day that doesn't yet.
function bring(wk, lost, { time, room, most, s }, muscle) {
  let best = null, top = 0.5;                                                            // less than this isn't worth touching a workout for
  for (const x of lost) for (const d of wk.days) {
    const L = EX[x.id], gone = MOVES.includes(L.p) && !wk.days.some(o => has(o, L.p));
    if ((muscle && (L.works[muscle] !== 1 || (d.load[muscle] ?? 0) >= 1)) || d.items.some(i => i.id === x.id) || (PUSHUPS.includes(x.id) && d.items.some(i => PUSHUPS.includes(i.id))) || (!gone && !roomFor(L.p, d, wk))) continue;
    const asked = wk.asked.some(l => l.includes(x.id) && !wk.days.some(o => o.items.some(i => l.includes(i.id))));          // your focus needs it, and the week has none left
    const kind = kindOfDay(d), fits = !kind || (kind === 'legs') === LEG.includes(L.p) || ['core', 'calves'].includes(L.p) ? 1 : L.main ? 0.95 : 0.8;
    const close = wk.days.some(o => o !== d && gap(o.at, d.at) < 2 && direct(L).some(m => RANK[m] >= 1 && (o.load[m] ?? 0) >= 3)) ? 0.75 : 1, twin = L.main && d.items.some(i => EX[i.id].main && EX[i.id].p === L.p) ? 0.4 : 1;
    for (const sets of new Set([Math.max(2, x.sets), 2])) {
      const item = { ...x, sets }, gain = (Math.max(worth(wk, d, x.id, sets) * (muscle ? 2 : 1), gone || asked ? 5 : 0) + (L.main && !x.role && !wk.times[x.id] ? 3 : 0)) * fits * close * twin, back = [];
      if (gain <= top) continue;
      let loss = 0;
      while (loss * 1.2 < gain && (d.items.length + 1 > most || time([...d.items, item]) > Math.max(room, d.long))) { const c = cheapest(wk, d, time, d.items.length + 1 > most); if (!c) { loss = Infinity; break; } loss += c.loss; back.push(c.cut()); }
      const cuts = back.length; back.reverse().forEach(undo => undo());
      if (gain - loss * 1.2 > top) { top = gain - loss * 1.2; best = { x, d, item, cuts }; }
    }
  }
  if (!best) return false;
  const { x, d, item, cuts } = best;
  for (let n = 0; n < cuts; n++) cheapest(wk, d, time, d.items.length + 1 > most).cut();
  if (item.role && !wk.times[item.id]) { delete item.role; const plain = itemFor(item.id, s); item.lo = plain.lo; item.hi = plain.hi; }
  add(wk, d, item); lost.splice(lost.indexOf(x), 1);
  return true;
}
// New exercises take their place between the ones you had: big lifts early, small ones late.
function slotIn(items, before, gear) {
  const rank = i => { const L = EX[i.id]; return i.id === 'balance' ? 5 : ['core', 'calves'].includes(L.p) ? 4 : L.iso ? 3 : L.main ? 0 : isBig(L, gear) ? 1 : 2; }, had = new Set(before.map(i => i.id)), out = before.map(b => items.find(i => i.id === b.id)).filter(Boolean);
  for (const i of items.filter(i => !had.has(i.id)).sort((a, b) => rank(a) - rank(b))) { const at = out.findLastIndex(o => rank(o) <= rank(i)); out.splice(at + 1, 0, i); }
  return out;
}

// What is different in the new week. For every workout: each exercise with where it came from, or how many sets it had.
// left: what is not in the week any more. once: what comes less often than before.
export function weekChanges(was, now, from) {
  const days = (week, id) => week.flatMap((d, i) => (d.items?.some(x => x.id === id) ? [i] : [])), ids = week => [...new Set(week.flatMap(d => d.items ?? []).map(i => i.id))];
  return {
    days: now.flatMap((d, at) => (d.items ? [{ at, from: from[at] ?? null, items: d.items.map(i => {
      const old = was[from[at]]?.items.find(x => x.id === i.id), came = old ? null : days(was, i.id).find(x => !Object.values(from).includes(x));
      return { ...i, ...(old ? { had: old.sets, ...(old.lo !== i.lo || old.hi !== i.hi ? { reps: [old.lo, old.hi] } : {}) } : { new: true, came: came ?? null }) };
    }), gone: (was[from[at]]?.items ?? []).filter(x => !d.items.some(i => i.id === x.id)).map(x => x.id) }] : [])),
    left: ids(was).filter(id => !days(now, id).length), once: ids(now).filter(id => days(now, id).length < days(was, id).length),
  };
}
// How a week does against the goal: the muscles that get too little, and the ones that get a bit less than they could.
export function coverOf(week, profile) {
  const got = weekSets(week), goal = weekGoal(profile), share = m => got[m] / goal[m], all = Object.keys(goal);
  return { few: all.filter(m => share(m) < 0.6), less: all.filter(m => share(m) >= 0.6 && share(m) < 0.85), sets: Object.values(week).reduce((n, d) => n + (d.items ?? []).reduce((k, i) => k + i.sets, 0), 0) };
}

// When an extra lift pushes the last pull out of a short workout, it takes the place of a press instead.
function withPull(places, most, skills) {
  const now = places.slice(0, most), pull = places.find(p => /pull/.test(p)), press = now.findLastIndex((p, i) => i && /push/.test(p));
  return !skills || !pull || now.some(p => /pull/.test(p)) || press < 0 ? places : now.with(press, pull);
}
// Where a wish may put something. Jumps, calves and lunges belong to a leg day, the backs of your shoulders to a day with pulling.
const SKILLS = ['pulls', 'pushes'], PLACE_ON = { rear: ['full', 'upper', 'pull'], back: ['full', 'lower', 'legs', 'pull'], core: ['full', 'upper', 'lower', 'push', 'pull', 'legs'] }, LEG_DAYS = ['full', 'lower', 'legs'];

// How well the week does without a lift: its muscles have another day and enough sets left, and you still pull as much as you press.
function spareness(i, day, wk) {
  const main = direct(EX[i.id]).filter(m => RANK[m] >= 1), p = EX[i.id].p;
  return (main.every(m => wk.days.some(d => d !== day && (d.load[m] ?? 0) >= 1)) ? 10 : 0) + Math.min(1, ...main.map(m => (wk.sets[m] - i.sets) / wk.goal[m])) - (main.some(m => wk.more[m] > 1) ? 0.3 : 0) + (PUSH.includes(p) && wk.push >= wk.pull ? 0.5 : PULL.includes(p) && wk.pull <= wk.push ? -0.5 : 0);
}
// Puts an exercise a wish asks for into one more workout, as far from the others as it goes. had: how many should have it already.
// The lift that is missed least makes room. Where there is no room at all, it stays out.
function insist(wk, place, had, opens, room, time, most) {
  const ids = PLACES[place === 'smalljump' ? 'jumps' : place].flat(), has = d => d.items.some(i => ids.includes(i.id)), those = wk.days.filter(has), near = d => Math.min(4, ...those.map(x => gap(x.at, d.at)));
  if (those.length > had) return;
  for (const day of wk.days.filter(d => !has(d) && d.asked < (room < 50 ? 1 : 2) && (PLACE_ON[place] ?? LEG_DAYS).includes(d.name.split(':')[0])).sort((a, b) => near(b) - near(a) || time(a.items) - time(b.items))) {
    const item = choose(place, day, wk, 'wish');
    if (!item) continue;
    item.sets = opens && (wk.s.profile.level ?? 1) ? 3 : 2;                              // more only when there is time left in the end
    const old = { sets: { ...wk.sets }, times: { ...wk.times }, push: wk.push, pull: wk.pull }, was = { items: day.items.map(i => ({ ...i })), load: { ...day.load }, fixed: day.fixed, asked: day.asked };
    add(wk, day, item); day.kept.add(item.id); day.asked++; if (opens) day.opens.add(item.id);
    const over = () => time(day.items) > room || day.items.length > most;
    while (over()) {
      if (day.items.length <= most && giveUp(day, wk)) continue;
      if (item.sets > 2) { item.sets--; count(wk, day, item.id, -1); continue; }
      const free = day.items.filter(i => i.id !== 'balance' && !day.kept.has(i.id));
      if (free.length < 3) break;
      drop(day, wk, free.reduce((a, b) => (spareness(b, day, wk) >= spareness(a, day, wk) ? b : a)));
    }
    if (!over()) return;
    Object.assign(wk, old); Object.assign(day, was); day.kept.delete(item.id); day.opens.delete(item.id);
  }
}

// Big lifts first, then what trains several muscles at once, then the small ones, then your core and calves.
const inOrder = (day, gear) => day.items.map((i, k) => [day.opens.has(i.id) ? k - 100 : k < day.fixed ? k + (isBig(EX[i.id], gear) || day.kept.has(i.id) || day.lead === i.id ? 0 : 50) : i.id === 'balance' ? 400 + k : ['core', 'calves'].includes(EX[i.id].p) ? 300 + k : EX[i.id].iso ? 200 + k : 100 + k, i]).sort((a, b) => a[0] - b[0]).map(x => x[1]);

// A short workout has to end on time: the lift with the most sets gives one up, presses before pulls. When that is not enough, the last lift goes.
function giveUp(day, wk) {
  const lifts = day.items.filter(i => i.id !== 'balance' && !day.kept.has(i.id)), rank = i => i.sets * 100 + (PUSH.includes(EX[i.id].p) ? 10 : 0) + lifts.indexOf(i), over = least => lifts.filter((i, n) => i.sets > (n ? 2 : least)).sort((a, b) => rank(b) - rank(a))[0], i = over(3) ?? over(2);
  if (i) { i.sets--; count(wk, day, i.id, -1); }
  return !!i;
}
function drop(day, wk, i) { const at = day.items.indexOf(i); count(wk, day, i.id, -i.sets); wk.times[i.id]--; day.items.splice(at, 1); if (at < day.fixed) day.fixed--; }
function fit(day, wk, room, time) {
  while (time(day.items) > room) {
    const lifts = day.items.filter(i => i.id !== 'balance'), free = lifts.filter(i => !day.kept.has(i.id)), press = free.findLast(i => PUSH.includes(EX[i.id].p));
    // With an extra lift in the day, the press goes before the last thing you pull.
    const last = wk.skills && press && PULL.includes(EX[free.at(-1).id].p) && wk.pull <= wk.push ? press : free.at(-1);
    if (giveUp(day, wk)) continue;
    if (lifts.length < 3 || !last) return;
    drop(day, wk, last);
  }
}

/* ---------- ways to split the week ---------- */

// Without weights a split has too little to choose from, so every day trains the whole body.
export function splitsOf(profile, gear) {
  const p = { ...profile, focus: focusOf(profile), wishes: wishesOf(profile), days: [...profile.days].sort((a, b) => a - b).slice(0, 6) }, all = splitsFor(p);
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

/* ---------- cardio ---------- */

const gap = (a, b) => Math.min(Math.abs(a - b), 7 - Math.abs(a - b));
// n of these days, as far apart as they go. nice: what decides between equals.
function spread(days, n, nice = () => 0) {
  let best = [], top = -1;
  const walk = (from, got) => {
    if (got.length < n) { for (let i = from; i < days.length; i++) walk(i + 1, [...got, days[i]]); return; }
    const v = Math.min(9, ...got.flatMap((a, i) => got.slice(i + 1).map(b => gap(a, b)))) * 10 + got.reduce((x, d) => x + nice(d), 0);
    if (v > top) { top = v; best = got; }
  };
  walk(0, []);
  return best;
}
// Cardio goes on your free days, and one of them stays free. For better stamina it is the main thing, so some of it is intervals:
// one day when you are new, otherwise two.
function cardioDays(lifting, p) {
  const free = [0, 1, 2, 3, 4, 5, 6].filter(d => !lifting.includes(d)), stamina = p.goal === 'stamina', want = stamina ? (p.level ? 3 : 2) : ['lose', 'recomp', 'fit'].includes(p.goal) || wishesOf(p).includes('run') ? 2 : 1;
  const days = spread(free, Math.min(want, Math.max(stamina ? 1 : 0, free.length - 1))), hard = stamina && free.length > 1 ? spread(days, Math.min(days.length, p.level && days.length > 2 ? 2 : 1), d => (lifting.includes((d + 1) % 7) ? 0 : 1)) : [];
  return days.map(d => [d, hard.includes(d)]);
}

// Intervals, as rounds of hard and easy minutes. They start short and grow to four times four minutes.
const ROUNDS = [[6, 1, 2], [5, 2, 2], [4, 3, 3], [4, 4, 3]], WARM = 8, COOL = 5;
export function intervalsFor(p, week) {
  const start = !(p.level ?? 1) || p.age >= 60 || size(p) >= 32 ? 0 : 1, [rounds, hard, easy] = ROUNDS[Math.min(3, start + Math.floor((Math.max(1, week ?? 1) - 1) / 3))];
  return { rounds, hard, easy, warm: WARM, cool: COOL, mins: WARM + rounds * (hard + easy) - easy + COOL };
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
export const cardioName = (kind, hard) => (hard ? { bike: t`Bike intervals`, row: t`Rowing intervals` }[kind] ?? t`Intervals on foot` : { bike: t`Easy ride`, row: t`Easy row`, run: t`Easy run` }[kind] ?? t`Brisk walk`);

// Minutes for a list of exercises: warm-ups, loading, lifting and rest.
export const exact = (items, rest) => 5 + items.reduce((n, i) => {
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
  const slow = goal === 'recomp', losing = (slow || (goal === 'lose' && !(profile.goalWeight >= weight))) && canLose(profile);
  // Half a percent of body weight a week, and never more than 22% under what you burn. To build muscle on the way it is about half of that.
  const cut = !losing ? 0 : slow ? Math.min(weight * 0.0025 * 7700 / 7, burn * 0.1) : Math.min(weight * 0.005 * 7700 / 7, burn * 0.22);
  const kcal = Math.max(floor, to(burn - cut + (goal === 'build' ? burn * 0.08 : 0), 50));
  // Protein goes by the weight you are heading for, within a BMI of 24 to 26, because body fat needs none.
  const at = x => x * (height / 100) ** 2, base = losing ? Math.min(weight, at(26), Math.max(slow ? 0 : profile.goalWeight ?? 0, at(24))) : leanish(profile);
  const p = to(base * { lose: sex === 'f' ? 1.9 : 2.1, recomp: sex === 'f' ? 1.9 : 2.1, build: 1.8, strong: 1.8, stamina: 1.6, fit: 1.6 }[goal], 5), f = to(Math.max(0.7 * base, kcal * 0.285 / 9), 5);
  return { kcal, p, f, c: Math.max(50, to((kcal - 4 * p - 9 * f) / 4, 5)), steps: [7000, 8000, 10000, 10000][profile.activity ?? 0], burn: to(burn, 50), floor };
}
