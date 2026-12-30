// The coach: thousands of made-up people, and every plan has to be one a trainer could sign.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makePlan, foodFor, minutesFor, swaps, lowestGoal, restFor, weekGoal, weekSets, exercisesIn, splitsOf, nextMix, intervalsFor, canJump, GOALS as ALL } from '../js/coach.js';
import { WISHES, WISH_GROUPS, MOST_WISHES, wishesOf } from '../js/wishes.js';
import { SPLITS } from '../js/slots.js';
import { cardioOf, partsOf, weekOf } from '../js/logic.js';
import { STUDIES, reasonsFor, missing } from '../js/why.js';
import { EX } from '../js/exercises.js';
import { owns, canDo } from '../js/gear.js';
import { GEARS, person } from './help.mjs';

const DAYS = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] }, GOALS = Object.keys(ALL), EVERY = Object.keys(WISHES);
// Nothing, every wish on its own, and every pair of them.
const ALONE = [[], ...EVERY.map(w => [w])], PAIRS = EVERY.flatMap((a, i) => EVERY.slice(i + 1).map(b => [a, b]));
const PUSH = ['hpush', 'vpush', 'fly'], PULL = ['hpull', 'vpull', 'rear'], BIG = ['chest', 'upper-back', 'quadriceps', 'hamstring', 'gluteal'], MOST = [14, 20, 24], MOST_A_DAY = [7, 10, 11];
const she = { sex: 'f', height: 167, weight: 64, goalWeight: 60, known: {} }, he = { sex: 'm', height: 180, weight: 82, goalWeight: 78, known: {} };
const lifting = plan => plan.week.filter(d => d.items), idsOf = plan => lifting(plan).flatMap(d => d.items.map(i => i.id));
const load = items => { const o = {}; for (const i of items) if (EX[i.id].p !== 'jump') for (const [m, share] of EX[i.id].p === 'core' ? [['abs', 1]] : Object.entries(EX[i.id].works)) o[m] = (o[m] ?? 0) + share * i.sets; return o; };
const daysOn = (plan, m) => lifting(plan).filter(d => (load(d.items)[m] ?? 0) >= 1).length;
// Every kind of person, goal, week and gym. The wishes take turns, because all of them with everything would run for an hour.
const each = fn => { let n = 0, k = 0; for (const [name, gear] of Object.entries(GEARS)) for (const body of [he, she]) for (const level of [0, 1, 2]) for (const goal of GOALS) for (const d of [2, 3, 4, 5, 6]) for (const minutes of [30, 45, 60, 90]) for (const wishes of [ALONE[k % ALONE.length], PAIRS[k++ % PAIRS.length]]) {
  const s = person({ ...body, level, goal, wishes, minutes, days: DAYS[d] }, gear); fn(s, gear, name, `${name} ${body.sex} level ${level} ${goal} [${wishes}] ${d} days ${minutes} min`); n++;
} return n; };

test('fourteen thousand plans: equipment, time, sets, balance and twice a week', () => {
  const n = each((s, gear, name, who) => {
    const { profile: p, plan } = s, have = owns(gear), days = lifting(plan), rest = restFor(p); let push = 0, pull = 0;
    assert.equal(days.length, p.days.length, who); assert.ok(plan.week.some(x => !x.items), who);
    for (const { items } of days) {
      const ids = items.map(i => i.id);
      assert.ok(ids.length >= (['barbell', 'noRack'].includes(name) ? 2 : 3) && ids.length <= exercisesIn(p) + (p.wishes.length ? 1 : 0), `${who}: ${ids}`);
      assert.equal(new Set(ids).size, ids.length, `${who}: ${ids}`);
      assert.ok(minutesFor(items, rest) <= p.minutes + 5, `${who}: ${minutesFor(items, rest)} min`);
      for (const i of items) {
        assert.ok(canDo(EX[i.id], have), `${who}: no equipment for ${i.id}`);
        assert.ok(i.sets >= 2 && i.sets <= 5 && i.lo >= (EX[i.id].of ? 3 : 2) && i.hi > i.lo, `${who}: ${JSON.stringify(i)}`);
        if (PUSH.includes(EX[i.id].p)) push += i.sets; if (PULL.includes(EX[i.id].p)) pull += i.sets;
      }
      for (const [m, x] of Object.entries(load(items))) if (BIG.includes(m)) assert.ok(x <= MOST_A_DAY[p.level] + 3, `${who}: ${m} ${x} sets in one day`);
    }
    // As much pulling as pressing, or close to it. In half an hour, or with nothing to pull on, a bit less.
    assert.ok(pull >= push * (p.minutes > 30 && ['home', 'gym', 'machines', 'dumbbells'].includes(name) ? (p.goal === 'strong' || p.wishes.length ? 0.55 : p.days.length > 5 ? 0.6 : 0.7) : 0.25), `${who}: push ${push}, pull ${pull}`);
    const sets = weekSets(plan.week);
    for (const m of BIG) {
      assert.ok(sets[m] <= MOST[p.level] + (m === 'gluteal' ? (p.wishes.length ? 8 : 5) : 4), `${who}: ${m} ${sets[m]} sets a week`);
      if (p.days.length > 2 ? p.minutes >= (p.wishes.length > 1 ? 60 : 45) : p.minutes >= 60 && !p.wishes.length) assert.ok(daysOn(plan, m) >= 2 || (p.wishes.length && sets[m] >= weekGoal(p)[m]), `${who}: ${m} works on ${daysOn(plan, m)} day`);
    }
  });
  assert.equal(n, 14400);
});

test('a home gym with an hour three times a week reaches what the studies ask for', () => {
  for (const gear of [GEARS.home, GEARS.gym]) for (const body of [he, she]) for (const level of [0, 1, 2]) for (const goal of GOALS) {
    const s = person({ ...body, level, goal, minutes: 60 }, gear), goalSets = weekGoal(s.profile), sets = weekSets(s.plan.week);
    for (const m of BIG) assert.ok(sets[m] >= goalSets[m] * 0.5, `${body.sex} level ${level} ${goal}: ${m} ${sets[m]} of ${goalSets[m]}`);
    assert.ok(BIG.reduce((n, m) => n + Math.min(1, sets[m] / goalSets[m]), 0) / BIG.length >= (level < 2 ? 0.75 : 0.65), `${body.sex} level ${level} ${goal}`);
  }
});

test('the goal shapes the plan', () => {
  for (const body of [he, she]) for (const level of [1, 2]) {
    const at = (goal, more = {}) => person({ ...body, level, goal, minutes: 75, days: DAYS[4], ...more }, GEARS.gym), sum = s => lifting(s.plan).reduce((n, d) => n + d.items.reduce((m, i) => m + i.sets, 0), 0), mains = s => lifting(s.plan).flatMap(d => d.items.filter(i => EX[i.id].main && !i.role));
    assert.ok(sum(at('build')) > sum(at('fit')), 'muscle takes more sets than staying fit');
    for (const i of mains(at('strong'))) assert.ok(i.lo <= 6 && i.sets >= 3, `strength: ${i.id} ${i.sets} × ${i.lo}-${i.hi}`);
    assert.ok(restFor(at('strong').profile).restMain > restFor(at('fit').profile).restMain);
    // Every lift you want to get stronger in comes back in the same week.
    for (const d of [3, 4, 5, 6]) { const { week } = at('strong', { days: DAYS[d] }).plan, times = p => week.filter(x => x.items?.some(i => EX[i.id].p === p && EX[i.id].main)).length; for (const p of ['squat', 'hpush', 'hinge']) assert.ok(times(p) >= 2, `${body.sex} ${d} days: ${p} ${times(p)}×`); }
  }
});

test('women and men: the same backbone, and different where it matters', () => {
  for (const goal of ['lose', 'build', 'fit']) for (const d of [3, 4]) for (const minutes of [60, 75]) for (const gear of [GEARS.gym, GEARS.home]) {
    const f = person({ ...she, goal, minutes, days: DAYS[d] }, gear), m = person({ ...he, goal, minutes, days: DAYS[d] }, gear), who = `${goal} ${d} days ${minutes} min`, hips = s => lifting(s.plan).flatMap(x => x.items).filter(i => ['thrust', 'glute', 'hams'].includes(EX[i.id].p)).reduce((n, i) => n + i.sets, 0), hers = weekGoal(f.profile), his = weekGoal(m.profile);
    for (const s of [f, m]) { const kinds = new Set(idsOf(s.plan).map(id => EX[id].p)); for (const p of ['squat', 'hinge', 'hpush', 'vpush', 'hpull', 'vpull']) assert.ok(kinds.has(p), `${who} ${s.profile.sex}: no ${p}`); }
    assert.ok(idsOf(f.plan).some(id => EX[id].p === 'thrust'), `${who}: her plan has no hip thrust`);
    assert.ok(hips(f) > hips(m), `${who}: ${hips(f)} and ${hips(m)} sets for the hips`);
    assert.ok(hers.gluteal > his.gluteal && hers.hamstring > his.hamstring && his.chest > hers.chest && his.biceps > hers.biceps && his.triceps > hers.triceps, 'what the app says about it is true');
    assert.ok(restFor(f.profile).restMain < restFor(m.profile).restMain && exercisesIn(f.profile) > exercisesIn(m.profile), who);
  }
  // And her choice comes first: without the glute focus there is more pressing.
  const up = person({ ...she, goal: 'build', wishes: ['upper'], days: DAYS[4] }, GEARS.gym), low = person({ ...she, goal: 'build', wishes: ['glutes'], days: DAYS[4] }, GEARS.gym);
  assert.ok(weekSets(up.plan.week).chest > weekSets(low.plan.week).chest && weekSets(up.plan.week).gluteal < weekSets(low.plan.week).gluteal);
});

test('what you want most gets the most', () => {
  for (const body of [he, she]) for (const goal of ['build', 'lose']) for (const d of [3, 4, 5]) {
    const at = w => weekSets(person({ ...body, goal, wishes: w ? [w] : [], minutes: 75, days: DAYS[d] }, GEARS.gym).plan.week), even = at();
    assert.ok(at('glutes').gluteal >= even.gluteal, `${body.sex} ${goal} ${d}: glutes`);
    assert.ok(at('arms').biceps + at('arms').triceps > even.biceps + even.triceps, `${body.sex} ${goal} ${d}: arms`);
    assert.ok(at('upper').chest + at('upper')['upper-back'] + at('upper').deltoids > even.chest + even['upper-back'] + even.deltoids, `${body.sex} ${goal} ${d}: upper`);
  }
});

test('every wish gets what the app says about it', () => {
  const at = (body, w, more, gear) => person({ ...body, wishes: w ? [w] : [], ...more }, gear), days = s => lifting(s.plan).map(d => d.items.map(i => i.id)), kind = (s, ...p) => days(s).filter(l => l.some(id => p.includes(EX[id].p))).length, any = (s, ...ids) => days(s).filter(l => l.some(id => ids.includes(id)));
  for (const [name, gear] of Object.entries(GEARS)) for (const body of [he, she]) for (const level of [0, 1, 2]) for (const d of [2, 3, 4, 5, 6]) for (const minutes of [45, 90]) {
    const goal = GOALS[(level + d + minutes / 45) % GOALS.length], more = { level, goal, days: DAYS[d], minutes }, who = `${name} ${body.sex} level ${level} ${goal} ${d} days ${minutes} min`, s = w => at(body, w, more, gear), first = (list, ...ids) => list.some(l => ids.includes(l[0]));
    assert.equal(days(s('core')).filter(l => !l.some(id => EX[id].p === 'core')).length, 0, `${who}: a workout without a core exercise`);
    const HANG = ['pull', 'chin', 'bandchin', 'negchin'], pulls = days(s('pullup')).filter(l => HANG.includes(l[0])); if (gear.have.includes('pullup')) assert.ok(pulls.length > 1, `${who}: pull-ups first ${pulls.length}×`);
    assert.ok(any(s('pushup'), 'push', 'pushfeet', 'closepush', 'highpush').length > 1, `${who}: push-ups`);
    if (['home', 'gym', 'barbell'].includes(name)) for (const [w, p] of [['bench', 'hpush'], ['squat', 'squat'], ['dead', 'hinge']]) {
      const list = lifting(s(w).plan).filter(x => x.items.some(i => EX[i.id].p === p));
      assert.ok(list.length > 1 && EX[list.find(x => EX[x.items[0].id].p === p)?.items[0].id]?.p === p, `${who}: ${w} ${JSON.stringify(list.map(x => x.items.map(i => i.id)))}`);
    }
    const hops = any(s('jump'), 'jumpsquat', 'hops'); assert.ok(hops.length > 1 && first(hops, 'jumpsquat', 'hops') && hops.every(l => ['jumpsquat', 'hops'].includes(l[0])), `${who}: jumps ${JSON.stringify(hops)}`);
    const run = s('run'); assert.equal(run.plan.cardio, 'run'); assert.ok(any(run, 'hops').length && kind(run, 'calves') && run.plan.week.some(x => x.type === 'walk') === d < 6 || goal === 'stamina', `${who}: running`);
    assert.ok((kind(s('desk'), 'core') || any(s('desk'), 'hyper').length) && weekGoal(s('desk').profile)['upper-back'] > weekGoal(s().profile)['upper-back'], `${who}: desk`);
  }
  // What the equipment or the body can't do yet, the app says instead of keeping quiet about it.
  const says = (p, gear) => missing(person(p, gear)).length;
  assert.equal(says({ ...he, wishes: ['pullup'] }, GEARS.none), 1); assert.equal(says({ ...he, wishes: ['pullup'] }, GEARS.home), 0); assert.equal(says({ ...he, wishes: ['bench'] }, GEARS.none), 1); assert.equal(says({ ...he, wishes: ['bench'] }, GEARS.dumbbells), 0);
  for (const p of [{ ...he, weight: 118 }, { ...she, age: 70 }]) { const s = person({ ...p, wishes: ['jump'] }, GEARS.gym); assert.ok(!canJump(s.profile) && missing(s).length === 1 && !idsOf(s.plan).some(id => EX[id].p === 'jump')); }
  assert.deepEqual(wishesOf({ wishes: ['core', 'nothing', 'core', 'run', 'desk'] }), ['core', 'run']); assert.equal(MOST_WISHES, 2);
  assert.deepEqual(WISH_GROUPS.flatMap(g => g[1]).sort(), [...EVERY].sort(), 'every wish has its place on the page');
});

test('cardio: days off stay, stamina gets intervals, and they grow slowly', () => {
  for (const goal of GOALS) for (const level of [0, 1, 2]) for (const d of [2, 3, 4, 5, 6]) for (const wishes of [[], ['run']]) {
    const { week } = person({ ...he, goal, level, wishes, days: DAYS[d] }, GEARS.home).plan, cardio = week.filter(x => x.type === 'walk'), hard = cardio.filter(x => x.hard), who = `${goal} level ${level} ${d} days`;
    if (d < 6) assert.ok(week.some(x => x.type === 'rest'), `${who}: no day off`);
    assert.equal(hard.length > 0, goal === 'stamina' && d < 6, who); assert.ok(hard.length <= (level ? 2 : 1) && cardio.length <= 3, who);
    if (goal === 'stamina') assert.ok(cardio.length > 0, who);
    week.forEach((x, i) => { if (x.hard) assert.ok(!week[(i + 1) % 7].hard, `${who}: intervals two days in a row`); });
  }
  const s = person({ goal: 'stamina', weight: 85 }), at = n => intervalsFor(s.profile, n), hardMins = r => r.rounds * r.hard;
  for (let n = 1; n < 24; n++) { assert.ok(hardMins(at(n + 1)) >= hardMins(at(n)) && hardMins(at(n + 1)) - hardMins(at(n)) <= 4); assert.equal(partsOf(at(n)).reduce((a, p) => a + p.secs, 0) / 60, at(n).mins); assert.ok(at(n).mins <= 40); }
  assert.deepEqual([at(1).rounds, at(1).hard, at(20).rounds, at(20).hard], [5, 2, 4, 4]);
  assert.equal(intervalsFor({ ...s.profile, level: 0 }, 1).hard, 1); assert.equal(intervalsFor({ ...s.profile, age: 66 }, 1).hard, 1); assert.equal(intervalsFor({ ...s.profile, weight: 125 }, 1).hard, 1);
  // The easy week has easy cardio only.
  const start = s.settings.startDate, week8 = weekOf(start, '2027-02-24'); assert.ok(week8.easy); assert.equal(cardioOf(s, week8, true).rounds, null); assert.ok(cardioOf(s, weekOf(start, '2027-02-17'), true).rounds);
  assert.ok(cardioOf(person({ wishes: ['run'], weight: 85 }), weekOf(start, start), false).mins < cardioOf(s, weekOf(start, start), false).mins, 'runs start shorter than walks');
});

test('lots of plans: splits and mixes', () => {
  const seen = new Set(), { profile } = person({}, GEARS.home), base = person({}, GEARS.home);
  for (let mix = 0; mix < 20; mix++) seen.add(idsOf(makePlan({ ...base, profile: { ...profile, mix } })).join());
  assert.ok(seen.size > 12, `${seen.size} mixes at home`);
  for (const [name, gear] of Object.entries(GEARS)) for (const body of [he, she]) for (const d of [2, 3, 4, 5, 6]) {
    const s = person({ ...body, days: DAYS[d], minutes: 60 }, gear), all = splitsOf(s.profile, gear), next = nextMix(s), first = new Set(idsOf(s.plan));
    assert.ok(all.length >= 1 && all.every(x => SPLITS[x.key] && x.days.length === d), name);
    for (const { key } of all) assert.equal(lifting(makePlan({ ...s, profile: { ...s.profile, split: key } })).length, d);
    if (['home', 'gym', 'machines', 'dumbbells'].includes(name)) assert.ok(next, `${name} ${body.sex} ${d} days: nothing else to offer`);
    if (!next) continue;
    // Other exercises, but the first big lift of every day stays.
    const other = makePlan({ ...s, profile: { ...s.profile, mix: next } });
    assert.ok(idsOf(other).filter(id => !first.has(id)).length > 1, name);
    lifting(s.plan).forEach((x, k) => { if (EX[x.items[0].id].main && !x.items[0].role) assert.equal(lifting(other)[k].items[0].id, x.items[0].id, `${name} ${body.sex} ${d} days`); });
  }
  assert.deepEqual(makePlan(base), makePlan(base));                                    // the same answers always give the same plan
});

test('the same muscles are not hit hard two days in a row on the big lifts', () => {
  for (const gear of [GEARS.home, GEARS.gym]) for (const body of [he, she]) for (const wishes of [...ALONE, ...PAIRS.filter((_, i) => i % 5 === 0)]) for (const d of [4, 5, 6]) { const { week } = person({ ...body, wishes, days: DAYS[d], minutes: 90 }, gear).plan; for (let i = 0; i < 6; i++) for (const x of week[i].items ?? []) if (EX[x.id].main) assert.ok(!week[i + 1].items?.some(y => y.id === x.id), `[${wishes}] ${x.id} on day ${i} and ${i + 1}`); }
});

test('older, much heavier and brand-new people start without a bar on their back', () => {
  for (const p of [{ age: 67 }, { weight: 130, height: 178 }, { level: 0, goal: 'fit' }]) { const ids = person(p, GEARS.gym).plan.week.flatMap(d => d.items ?? []).map(i => i.id); for (const id of ['squat', 'dead', 'goodm']) assert.ok(!ids.includes(id), `${JSON.stringify(p)}: ${id}`); }
  assert.ok(idsOf(person({ age: 67, level: 2 }, GEARS.gym).plan).includes('squat'), 'years of lifting count for more than age');
});

test('women after the menopause keep heavy lifts, and from 65 on everyone trains balance', () => {
  for (const goal of GOALS) for (const d of [2, 3, 4]) {
    const s = person({ ...she, age: 57, goal, days: DAYS[d], minutes: 60 }, GEARS.home), mains = lifting(s.plan).flatMap(x => x.items.filter(i => EX[i.id].main && !i.role));
    for (const p of ['squat', 'hinge']) assert.ok(mains.some(i => EX[i.id].p === p && i.hi <= 8), `${goal} ${d} days: no heavy ${p}`);
    assert.ok(idsOf(s.plan).some(id => EX[id].p === 'vpush'), `${goal} ${d} days: no overhead press`);
  }
  for (const body of [he, she]) for (const d of [2, 3, 5]) for (const x of lifting(person({ ...body, age: 70, days: DAYS[d] }, GEARS.gym).plan)) assert.equal(x.items.at(-1).id, 'balance');
});

test('nobody gets an exercise that is too hard for them', () => {
  for (const [name, gear] of Object.entries(GEARS)) for (const goal of ['build', 'fit']) for (const wishes of ALONE) for (const d of [2, 3, 5]) {
    const start = idsOf(person({ ...she, level: 0, goal, wishes, days: DAYS[d] }, gear).plan), heavy = idsOf(person({ ...he, weight: 125, goal, wishes, days: DAYS[d] }, gear).plan);
    for (const id of ['pull', 'dips', 'pike', 'pushfeet', 'closepush', 'jumpsquat']) assert.ok(!start.includes(id), `${name}: ${id} for a woman new to lifting`);
    for (const id of ['pull', 'chin', 'dips', 'negchin', 'jumpsquat', 'hops']) assert.ok(!heavy.includes(id) || name === 'bars', `${name}: ${id} at 125 kg`);
  }
});

test('every plan can explain itself, with sources', () => {
  for (const body of [he, she]) for (const goal of GOALS) for (const age of [25, 52, 71]) for (const wishes of [...ALONE, ...PAIRS.filter((_, i) => i % 6 === 0)]) {
    const s = person({ ...body, goal, age, wishes }, GEARS.gym), list = reasonsFor(s), notYet = missing(s).map(m => m.title);
    assert.ok(list.length >= 7 && list.every(r => r.title && r.text && !/undefined|NaN|\{\d\}/.test(r.title + r.text) && (r.from.length || notYet.includes(r.title)) && r.from.every(k => STUDIES[k])), `${goal} ${wishes}`);
    assert.equal(new Set(list.map(r => r.title)).size, list.length, `${goal} ${wishes}: the same reason twice`);
    assert.equal(list.some(r => r.from.includes('bones')), body.sex === 'f' && age >= 50); assert.equal(list.some(r => r.from.includes('cycle')), body.sex === 'f' && age < 50); assert.equal(list.some(r => r.from.includes('old')), age >= 65);
  }
  for (const [, url] of Object.values(STUDIES)) assert.match(url, /^https:\/\/(doi\.org|pubmed\.ncbi\.nlm\.nih\.gov|pmc\.ncbi\.nlm\.nih\.gov|peerj\.com)\//);
});

test('food targets', () => {
  const at = p => { const s = person(p); return foodFor(s.profile, s.plan); };
  const f = at({});
  assert.deepEqual([f.kcal, f.p, f.f, f.c], [2250, 180, 70, 225]);
  for (const sex of ['m', 'f']) for (const weight of [48, 60, 75, 95, 130, 170]) for (const height of [155, 170, 185, 200]) for (const age of [18, 35, 60, 80]) for (const goal of GOALS) for (const activity of [0, 3]) {
    const x = at({ sex, weight, height, age, goal, activity, goalWeight: Math.max(lowestGoal(height), Math.round(weight * 0.9)) }), who = `${sex} ${weight} kg ${height} cm ${age} ${goal}: ${JSON.stringify(x)}`, rest = 10 * weight + 6.25 * height - 5 * age + (sex === 'f' ? -161 : 5);
    assert.ok(x.kcal >= Math.max(rest, sex === 'f' ? 1200 : 1500) - 1, who);                                // never under what the body burns at rest
    assert.ok(x.kcal >= x.burn * 0.76 || x.kcal === x.floor, who);                                          // and never a crash diet
    assert.ok(Math.abs(4 * x.p + 4 * x.c + 9 * x.f - x.kcal) < 60 || x.c === 50, who);
    assert.ok(x.p / Math.min(weight, 27 * (height / 100) ** 2) > 1.3 && x.p / weight < 2.35, who); assert.ok(9 * x.f / x.kcal > 0.18 && 9 * x.f / x.kcal < 0.5, who);
    if (goal === 'recomp') assert.ok(x.kcal >= x.burn * 0.9 - 60, `${who}: only a little less`);
    else if (goal !== 'lose') assert.ok(x.kcal >= x.burn - 50, who);
    if (weight < lowestGoal(height)) assert.ok(x.kcal >= x.burn - 50, `${who}: too light to lose`);
  }
});

test('a swap only offers what you can do', () => {
  const s = person(), have = owns(s.gear);
  for (const id of Object.keys(EX)) { const { same, near } = swaps(id, s); for (const x of [...same, ...near]) { assert.notEqual(x, id); assert.ok(canDo(EX[x], have)); } }
  assert.ok(swaps('bench', s).same.includes('push'));
});
