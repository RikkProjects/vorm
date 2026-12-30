// Changing the training days of a plan you already have, and what the end of a workout says about its time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fitDays, makePlan, weekChanges, coverOf, weekSets, weekGoal, minutesFor, restFor, exercisesIn, GOALS } from '../js/coach.js';
import { WISHES } from '../js/wishes.js';
import { paceOf, repsOf } from '../js/pace.js';
import { pile } from '../js/loads.js';
import { PLATES, COLOURS, COLOUR_NAMES, colourOf, noGear } from '../js/gear.js';
import { EX } from '../js/exercises.js';
import { owns, canDo } from '../js/gear.js';
import { GEARS, person, START } from './help.mjs';

const DAYS = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] }, ALL = [0, 1, 2, 3, 4, 5, 6], BIG = ['chest', 'upper-back', 'quadriceps', 'hamstring', 'gluteal'], WISH = [[], ...Object.keys(WISHES).map(w => [w]), ['glutes', 'core'], ['bench', 'squat']];
const she = { sex: 'f', height: 167, weight: 64, goalWeight: 60, known: {} }, he = { sex: 'm', height: 180, weight: 82, goalWeight: 78 }, lifting = week => ALL.filter(i => week[i].type === 'lift'), items = week => week.flatMap(d => d.items ?? []), ids = week => items(week).map(i => i.id).sort().join();
const score = (week, p) => { const g = weekGoal(p), x = weekSets(week); return Object.keys(g).reduce((n, m) => n + Math.min(1, x[m] / g[m]) * (BIG.includes(m) ? 1 : 0.5), 0); };

test('thousands of changed weeks: a day less, a day more, other days, shorter and longer', () => {
  const kept = {}, fresh = {}; let k = 0, n = 0;
  for (const [name, gear] of Object.entries(GEARS)) for (const body of [he, she]) for (const level of [0, 1, 2]) for (const goal of Object.keys(GOALS)) for (const d of [2, 3, 4, 5, 6]) {
    k++; const minutes = [30, 45, 60, 90][k % 4], days = DAYS[d], s = person({ ...body, level, goal, wishes: WISH[k % WISH.length], minutes, days, ...(k % 11 ? {} : { age: 68 }) }, gear), have = owns(gear), before = structuredClone(s.plan), free = ALL.filter(i => !days.includes(i));
    const jobs = { move: { days: days.map(x => (x + 1) % 7) }, ...(d > 2 ? { less: { days: days.filter((_, i) => i !== k % d) } } : {}), ...(d < 6 ? { more: { days: [...days, free[k % free.length]] } } : {}), ...(minutes > 30 ? { shorter: { minutes: { 45: 30, 60: 45, 90: 60 }[minutes] } } : {}), ...(minutes < 90 ? { longer: { minutes: { 30: 45, 45: 60, 60: 90 }[minutes] } } : {}) };
    for (const [job, change] of Object.entries(jobs)) {
      n++;
      const { plan, profile: p, from } = fitDays(s, change), { week } = plan, rest = restFor(p), who = `${job}: ${name} ${body.sex} level ${level} ${goal} [${s.profile.wishes}] ${d} days ${minutes} min ${JSON.stringify(change)}`;
      assert.deepEqual(lifting(week), [...p.days].sort((a, b) => a - b), who); assert.ok(week.some(x => x.type === 'rest') || !s.plan.week.some(x => x.type === 'rest'), `${who}: no day off`);
      for (const i of lifting(week)) {
        const list = week[i].items, own = list.map(x => x.id), had = from[i] == null ? null : before.week[from[i]];
        assert.equal(new Set(own).size, own.length, `${who}: ${own}`); assert.ok(own.length >= Math.min(['barbell', 'noRack'].includes(name) || minutes <= 45 ? 2 : 3, had?.items.length ?? 3), `${who}: ${own}`); assert.ok(own.length <= Math.max(exercisesIn(p) + 2, had?.items.length ?? 0), `${who}: ${own}`);
        for (const x of list) assert.ok(canDo(EX[x.id], have) && x.sets >= 1 && x.sets <= 6 && x.hi > x.lo, `${who}: ${JSON.stringify(x)}`);
        assert.ok(minutesFor(list, rest) <= Math.max(p.minutes + 5, job !== 'shorter' && had ? minutesFor(had.items, rest) : 0), `${who}: ${minutesFor(list, rest)} min`);
      }
      // The lighter day of a lift never stays alone when there was a heavy one.
      for (const x of items(week).filter(x => x.role)) assert.ok(items(week).some(y => y.id === x.id && !y.role) || !items(before.week).some(y => y.id === x.id && !y.role), `${who}: only the light day of ${x.id} is left`);
      if (job === 'move') { assert.equal(ids(week), ids(before.week), who); assert.equal(items(week).reduce((a, x) => a + x.sets, 0), items(before.week).reduce((a, x) => a + x.sets, 0), who); }
      if (job === 'more') for (const i of days) assert.deepEqual(week[i].items, before.week[i].items, `${who}: the workouts you had stay`);
      if (job === 'less') { const was = new Set(items(before.week).map(x => x.id)); assert.ok(items(week).every(x => was.has(x.id)), `${who}: nothing you didn't have`); }
      kept[job] = (kept[job] ?? 0) + score(week, p); fresh[job] = (fresh[job] ?? 0) + score(makePlan({ ...s, profile: p }).week, p);
    }
    assert.deepEqual(s.plan, before, 'looking at a change changes nothing');
  }
  assert.ok(n > 5000, `${n}`);
  // Keeping your workouts covers your muscles about as well as a plan made from scratch for the same days.
  for (const job in kept) assert.ok(kept[job] > fresh[job] * 0.97, `${job}: ${(kept[job] / fresh[job]).toFixed(3)}`);
});

test('four days become three: the big lifts come along, and the page says what changed', () => {
  const s = person({ days: DAYS[4] }, GEARS.home), week = s.plan.week, next = fitDays(s, { days: [0, 1, 3] }), c = weekChanges(week, next.plan.week, next.from), at = i => next.plan.week[i].items.map(x => x.id);
  assert.deepEqual([week[0].items, week[1].items], [next.plan.week[0].items, next.plan.week[1].items], 'the other days stay'); assert.equal(next.plan.week[4].type, 'rest');
  assert.ok(week[4].items.some(i => i.id === 'dead') && at(3).includes('dead'), 'the deadlift moves to Thursday'); assert.ok(coverOf(next.plan.week, next.profile).few.every(m => ['abs', 'calves'].includes(m)));
  const thursday = c.days.find(d => d.at === 3); assert.deepEqual(thursday.items.filter(i => i.new).map(i => [i.id, i.came]), [['dead', 4], ['stepup', 4]]); assert.ok(thursday.gone.length > 0 && c.left.length > 0); assert.equal(next.plan.week[3].name, 'full');
  assert.deepEqual(next.profile.days, [0, 1, 3]); assert.equal(next.plan.v, s.plan.v);
  // An exercise you put in yourself stays where you put it.
  s.plan.week[0].items.push({ id: 'curl', sets: 3, lo: 8, hi: 12 }); assert.ok(fitDays(s, { days: [0, 1, 3] }).plan.week[0].items.some(i => i.id === 'curl'));
});

test('a workout that moves takes its place, and cardio makes room', () => {
  const s = person({ days: DAYS[3] }, GEARS.home), walks = w => ALL.filter(i => w[i].type === 'walk'), next = fitDays(s, { days: [0, 1, 4] });
  assert.equal(next.from[1], 2); assert.deepEqual(next.plan.week[1].items, s.plan.week[2].items); assert.equal(walks(next.plan.week).length, walks(s.plan.week).length);
});

/* ---------- the time ---------- */

// A workout with a set every so many seconds.
const did = (steps, mins, rests = [150, 75]) => { let at = 0; const lifts = {}; for (const [id, secs, r, aim = r] of steps) { at += secs; (lifts[id] ??= { sets: [] }).sets.push({ kg: 60, r, at, aim }); } return { id: 'x', date: START, start: 0, mins, rests, lifts }; };

test('on time, too long, and too quick', () => {
  const on = [['bench', 520, 8], ['bench', 190, 8], ['bench', 188, 8], ['row', 270, 10], ['row', 118, 10], ['row', 120, 10]], good = paceOf(did(on, 24));
  assert.equal(good.verdict, 'on'); assert.equal(good.kept, good.rests); assert.equal(good.rests, 4); assert.deepEqual(good.slow, []);
  const slow = paceOf(did(on.map((x, i) => (i === 1 ? ['bench', 190 + 180, 8] : i === 3 ? ['row', 270 + 120, 10] : x)), 34));
  assert.equal(slow.verdict, 'long'); assert.equal(slow.kept, 3); assert.equal(slow.slow[0].id, 'bench'); assert.deepEqual(slow.slow[0].sets.map(x => [x.set, x.first]), [[2, false]]); assert.ok(Math.abs(slow.slow[0].over - 180) < 20); assert.equal(slow.slow[1].sets[0].first, true);
  assert.ok(Math.abs(slow.lifts.find(l => l.id === 'bench').took - (520 + 370 + 188) / 60) < 0.01);
  const quick = paceOf(did(on.map(([id, secs, r]) => [id, secs * 0.6, r]), 14)); assert.equal(quick.verdict, 'quick'); assert.ok(quick.cut >= 2);
  // The average rests, next to the ones that were set. Setting up for a new exercise doesn't count as a rest.
  assert.equal(good.heavy.due, 150); assert.equal(good.other.due, 75); assert.ok(Math.abs(good.heavy.got - 153) < 8 && Math.abs(good.other.got - 76) < 8, JSON.stringify([good.heavy, good.other])); assert.ok(slow.heavy.got > good.heavy.got + 80); assert.equal(slow.other.got, good.other.got);
  // Nothing to say: older workouts, and sets that were all ticked off at the end.
  assert.equal(paceOf({ ...did(on, 24), rests: undefined }), null); assert.equal(paceOf(did(on.map(([id, , r]) => [id, 3, r]), 40)), null); assert.equal(paceOf(did(on.slice(0, 2), 12)), null);
});

test('reps next to the plan', () => {
  const r = repsOf(did([['bench', 500, 9, 8], ['bench', 190, 8, 8], ['bench', 190, 5, 7]], 20)); assert.deepEqual([r.better, r.same, r.short], [1, 1, 1]); assert.deepEqual(r.lifts, [{ id: 'bench', off: [{ set: 1, r: 9, aim: 8 }, { set: 3, r: 5, aim: 7 }] }]);
  assert.equal(repsOf({ lifts: { bench: { sets: [{ kg: 60, r: 8 }] } } }), null);
});

/* ---------- plates ---------- */

test('the pile: how many plates an exercise needs, both sides together', () => {
  assert.deepEqual(pile([[], [15], [15, 5], [15, 5, 5]]), [[15, 2], [5, 4]]); assert.deepEqual(pile([[20, 15, 15], [20]]), [[20, 2], [15, 4]]); assert.deepEqual(pile([[], []]), []);
});

test('plates keep their usual colours until you choose others', () => {
  const g = noGear(); assert.deepEqual(PLATES.map(k => colourOf(k, g)), ['red', 'blue', 'yellow', 'green', 'grey', 'black', 'grey', 'green', 'white']); assert.deepEqual(PLATES.map(k => colourOf(k, { ...g, bumper: false })), PLATES.map(() => 'black'));
  assert.equal(colourOf(15, { ...g, colours: { 15: 'purple' } }), 'purple'); assert.deepEqual(Object.keys(COLOUR_NAMES).sort(), Object.keys(COLOURS).sort());
});
