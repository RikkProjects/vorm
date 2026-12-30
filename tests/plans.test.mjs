// The coach: thousands of made-up people, and every plan has to be one a trainer could sign.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makePlan, foodFor, minutesFor, swaps, LENGTHS, lowestGoal } from '../js/coach.js';
import { EX, KEY_MUSCLES } from '../js/exercises.js';
import { owns, canDo } from '../js/gear.js';
import { GEARS, person } from './help.mjs';

const DAYS = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] }, REST = { restMain: 150, restOther: 75 };
const PUSH = ['hpush', 'vpush', 'fly'], PULL = ['hpull', 'vpull', 'rear'], LEGS = ['squat', 'hinge', 'lunge', 'quads', 'hams'];

test('plans for every kind of gym, goal, level, week and length', () => {
  let count = 0;
  for (const [name, gear] of Object.entries(GEARS)) {
    const have = owns(gear);
    for (const sex of ['m', 'f']) for (const level of [0, 1, 2]) for (const goal of ['lose', 'build', 'strong', 'fit']) for (const d of [2, 3, 4, 5, 6]) for (const minutes of [30, 45, 60, 75, 90]) {
      const s = person({ sex, level, goal, minutes, days: DAYS[d], known: {}, ...(sex === 'f' ? { height: 167, weight: 64, goalWeight: 60 } : { height: 180, weight: 82, goalWeight: 78 }) }, gear), who = `${name} ${sex} level ${level} ${goal} ${d} days ${minutes} min`; count++;
      const lifts = s.plan.week.filter(x => x.type === 'lift'), week = {}; let push = 0, pull = 0;
      assert.equal(lifts.length, d, who);
      assert.ok(s.plan.week.some(x => x.type !== 'lift'), who);
      for (const day of lifts) {
        const ids = day.items.map(i => i.id), kinds = ids.map(id => EX[id].p);
        assert.ok(ids.length >= 3 && ids.length <= LENGTHS[minutes], `${who}: ${ids}`);
        assert.equal(new Set(ids).size, ids.length, `${who}: ${ids}`);
        assert.ok(minutesFor(day.items, REST) <= minutes + 5, `${who}: ${minutesFor(day.items, REST)} min`);
        for (const i of day.items) {
          assert.ok(canDo(EX[i.id], have), `${who}: no equipment for ${i.id}`);
          assert.ok(i.sets >= 1 && i.sets <= 5 && i.lo >= (EX[i.id].of ? 3 : 2) && i.hi > i.lo, `${who}: ${JSON.stringify(i)}`);
          if (PUSH.includes(EX[i.id].p)) push += i.sets; if (PULL.includes(EX[i.id].p)) pull += i.sets;
          for (const [m, share] of Object.entries(EX[i.id].works)) week[m] = (week[m] ?? 0) + share * i.sets;
        }
        if (day.name.startsWith('full') && minutes >= 45) assert.ok(kinds.some(k => LEGS.includes(k)), `${who}: no legs in ${ids}`);
      }
      assert.ok(pull / push >= 0.55, `${who}: push ${push}, pull ${pull}`);
      for (const m of KEY_MUSCLES) assert.ok((week[m] ?? 0) <= (level ? 30 : 20) + (m === 'gluteal' ? 3 : 0), `${who}: ${m} ${week[m]} sets`);
      if (minutes >= 60) for (const m of ['chest', 'upper-back', 'quadriceps', 'gluteal']) assert.ok((week[m] ?? 0) >= 2, `${who}: ${m} ${week[m] ?? 0} sets`);
    }
  }
  assert.equal(count, 6000);
});

test('the same muscles are not hit hard two days in a row on the big lifts', () => {
  for (const gear of [GEARS.home, GEARS.gym]) for (const d of [4, 5, 6]) { const { week } = person({ days: DAYS[d], minutes: 90 }, gear).plan; for (let i = 0; i < 6; i++) for (const x of week[i].items ?? []) if (EX[x.id].main) assert.ok(!week[i + 1].items?.some(y => y.id === x.id), `${x.id} on day ${i} and ${i + 1}`); }
});

test('older, much heavier and brand-new people start without a bar on their back', () => {
  for (const p of [{ age: 67 }, { weight: 130, height: 178 }, { level: 0, goal: 'fit' }]) { const ids = person(p, GEARS.gym).plan.week.flatMap(d => d.items ?? []).map(i => i.id); for (const id of ['squat', 'dead', 'goodm']) assert.ok(!ids.includes(id), `${JSON.stringify(p)}: ${id}`); }
});

test('food targets', () => {
  const at = p => { const s = person(p); return foodFor(s.profile, s.plan); };
  const f = at({});
  assert.deepEqual([f.kcal, f.p, f.f, f.c], [2250, 180, 70, 225]);
  for (const sex of ['m', 'f']) for (const weight of [48, 60, 75, 95, 130, 170]) for (const height of [155, 170, 185, 200]) for (const age of [18, 35, 60, 80]) for (const goal of ['lose', 'build', 'strong', 'fit']) for (const activity of [0, 3]) {
    const x = at({ sex, weight, height, age, goal, activity, goalWeight: Math.max(lowestGoal(height), Math.round(weight * 0.9)) }), who = `${sex} ${weight} kg ${height} cm ${age} ${goal}: ${JSON.stringify(x)}`, rest = 10 * weight + 6.25 * height - 5 * age + (sex === 'f' ? -161 : 5);
    assert.ok(x.kcal >= Math.max(rest, sex === 'f' ? 1200 : 1500) - 1, who);                                // never under what the body burns at rest
    assert.ok(x.kcal >= x.burn * 0.76 || x.kcal === x.floor, who);                                          // and never a crash diet
    assert.ok(Math.abs(4 * x.p + 4 * x.c + 9 * x.f - x.kcal) < 60 || x.c === 50, who);
    assert.ok(x.p / Math.min(weight, 27 * (height / 100) ** 2) > 1.3 && x.p / weight < 2.35, who); assert.ok(9 * x.f / x.kcal > 0.18 && 9 * x.f / x.kcal < 0.5, who);
    if (goal !== 'lose') assert.ok(x.kcal >= x.burn - 50, who);
    if (weight < lowestGoal(height)) assert.ok(x.kcal >= x.burn - 50, `${who}: too light to lose`);
  }
});

test('a swap only offers what you can do', () => {
  const s = person(), have = owns(s.gear);
  for (const id of Object.keys(EX)) { const { same, near } = swaps(id, s); for (const x of [...same, ...near]) { assert.notEqual(x, id); assert.ok(canDo(EX[x], have)); } }
  assert.ok(swaps('bench', s).same.includes('push'));
});
