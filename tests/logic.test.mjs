import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
import { LIFTS, DAYS, PLAN_MEALS } from '../js/plan.js';
import { FOODS } from '../js/foods.js';

const S = '2027-01-04';
let n = 0;
const ses = (date, id, kg, reps, extra = {}) => ({ id: ++n, date, start: n, lifts: { [id]: { sets: reps.map(r => ({ kg, r })), ...extra.lift } }, ...extra.ses });

test('dates and weeks', () => {
  assert.equal(L.dayName(S), 'Monday');
  assert.equal(L.weekOf(S, '2027-01-03'), null);
  assert.deepEqual(L.weekOf(S, S), { n: 1, inBlock: 1, block: 1, easy: false });
  assert.equal(L.weekOf(S, '2027-01-10').n, 1);
  assert.equal(L.weekOf(S, '2027-01-11').n, 2);
  assert.equal(L.weekOf(S, '2027-02-22').easy, true);          // week 8
  assert.equal(L.weekOf(S, '2027-02-28').easy, true);
  assert.equal(L.weekOf(S, '2027-03-01').n, 9);
  assert.equal(L.weekOf(S, '2027-03-29').inBlock, 1);          // new block after week 12, across the clock change on 28 March
  assert.equal(L.weekOf(S, '2027-03-29').block, 2);
  assert.equal(L.addDays('2027-03-27', 2), '2027-03-29');
  assert.equal(L.diffDays('2027-03-27', '2027-03-29'), 2);
  assert.equal(L.monday('2027-01-10'), S);
});

test('targets follow the plan, easy week adds 500 kcal', () => {
  const st = { startDate: S, targets: {} };
  assert.equal(L.targetsFor(st, S).kcal, 2350);
  assert.equal(L.targetsFor(st, '2027-02-24').kcal, 2850);
  assert.equal(L.targetsFor(st, '2027-02-24').c, 365);
  assert.equal(L.targetsFor(st, '2027-03-01').kcal, 2350);
});

test('session plans', () => {
  const w = d => L.weekOf(S, d);
  assert.deepEqual(L.sessionPlan(0, w(S)).map(x => x.sets), [3, 3, 3, 2, 2]);
  assert.equal(L.sessionPlan(1, w(S)).length, 0);
  assert.deepEqual(L.sessionPlan(0, w('2027-02-22')).map(x => x.sets), [2, 2, 2, 1, 1]);
  assert.deepEqual(L.sessionPlan(4, w(S), true).map(x => [x.id, x.sets]), [['dead', 2], ['benchL', 2]]);
  const t = L.sessionPlan(0, w('2027-03-22'))[1];
  assert.equal(t.test, true); assert.equal(t.kg, 80); assert.equal(t.sets, 1);
  assert.equal(L.sessionPlan(4, w('2027-03-26'))[1].test, undefined);
});

test('next weight: the example in the plan', () => {
  // heavy bench 5,5,4 then 6,5,5 then 6,6,6 at 70 kg, then 72.5
  const a = ses('2027-01-04', 'benchH', 70, [5, 5, 4]), b = ses('2027-01-11', 'benchH', 70, [6, 5, 5]), c = ses('2027-01-18', 'benchH', 70, [6, 6, 6]);
  assert.equal(L.nextLoad('benchH', []).kg, 70);
  assert.equal(L.nextLoad('benchH', [a]).kg, 70);
  assert.equal(L.nextLoad('benchH', [a, b]).kg, 70);
  assert.equal(L.nextLoad('benchH', [a, b, c]).kg, 72.5);
  assert.equal(L.nextLoad('benchH', [c, a, b]).kg, 72.5, 'order of the list does not matter');
});

test('next weight: jumps, misses and easy weeks', () => {
  assert.equal(L.nextLoad('squat', [ses(S, 'squat', 60, [8, 8, 8])]).kg, 65);
  assert.equal(L.nextLoad('squat', [ses(S, 'squat', 60, [8, 8, 8], { lift: { left: 4 } })]).kg, 70);
  assert.equal(L.nextLoad('squat', [ses(S, 'squat', 60, [8, 8, 8], { lift: { left: 0 } })]).kg, 60, 'no reps left means hold');
  assert.equal(L.nextLoad('squat', [ses(S, 'squat', 60, [6, 6, 6], { lift: { left: 4 } })]).kg, 65, 'too light even below the top');
  const m1 = ses('2027-01-04', 'squat', 80, [5, 4, 4]), m2 = ses('2027-01-11', 'squat', 80, [5, 4, 3]);
  assert.equal(L.nextLoad('squat', [m1]).code, 'again');
  assert.deepEqual([L.nextLoad('squat', [m1, m2]).kg, L.nextLoad('squat', [m1, m2]).code], [70, 'down']);
  const easy = ses('2027-02-22', 'squat', 80, [8, 8], { ses: { easy: true } });
  assert.equal(L.nextLoad('squat', [ses('2027-02-15', 'squat', 80, [6, 6, 6]), easy]).kg, 80, 'easy week is ignored');
  assert.equal(L.nextLoad('squat', [ses(S, 'squat', 60, [8, 8])]).kg, 65, 'two sets are enough in the short version');
  assert.equal(L.nextLoad('squat', [ses(S, 'squat', 60, [8])]).kg, 60, 'one set is not');
  const mixed = { id: 1, date: S, start: 1, lifts: { squat: { sets: [{ kg: 60, r: 8 }, { kg: 65, r: 8 }, { kg: 65, r: 8 }] } } };
  assert.equal(L.nextLoad('squat', [mixed]).kg, 70, 'judged at the last weight used');
});

test('next weight: dumbbell and body weight', () => {
  assert.equal(L.nextLoad('split', [ses(S, 'split', 0, [12, 12, 12])]).kg, 4.5);
  assert.equal(L.nextLoad('split', [ses(S, 'split', 4.5, [12, 12, 12])]).kg, 7);
  assert.equal(L.nextLoad('dbrow', [ses(S, 'dbrow', 23, [15, 15, 15])]).kg, 24);
  assert.equal(L.nextLoad('dbrow', [ses(S, 'dbrow', 24, [15, 15, 15])]).code, 'max');
  assert.equal(L.nextLoad('chin', [ses(S, 'chin', 0, [5, 4, 4])]).code, 'reps');
  assert.equal(L.nextLoad('chin', [ses(S, 'chin', 0, [10, 10, 10])]).code, 'harder');
  assert.equal(L.nextLoad('plank', [ses(S, 'plank', 0, [60, 60])]).code, 'harder');
});

test('the week 12 test never changes training weights', () => {
  const t = ses('2027-03-22', 'benchH', 80, [5], { lift: { test: true } });
  assert.equal(L.nextLoad('benchH', [ses('2027-03-15', 'benchH', 77.5, [5, 5, 5]), t]).kg, 77.5);
});

test('one tap logs a sensible number', () => {
  assert.equal(L.expectedReps('benchH', 70, 0, []), 5);
  assert.equal(L.expectedReps('squat', 60, 0, []), 6);
  assert.equal(L.expectedReps('plank', 0, 0, []), 30);
  const a = ses(S, 'squat', 60, [8, 7, 6]);
  assert.deepEqual([0, 1, 2].map(i => L.expectedReps('squat', 60, i, [a])), [8, 7, 6]);
  assert.equal(L.expectedReps('squat', 65, 0, [a]), 6);
});

test('plates and warm-ups', () => {
  const all = [25, 20, 15, 10, 5, 2.5, 1.25];
  assert.deepEqual(L.platesFor(60, 20, all).list, [20]);
  assert.deepEqual(L.platesFor(72.5, 20, all).list, [25, 1.25]);
  assert.deepEqual(L.platesFor(72.5, 20, [20, 10, 5, 2.5, 1.25]).list, [20, 5, 1.25]);
  assert.deepEqual(L.platesFor(100, 20, all).list, [25, 15]);
  assert.equal(L.platesFor(61, 20, all).missing, 1);
  assert.equal(L.platesFor(15, 20, all).under, true);
  assert.deepEqual(L.platesFor(20, 20, all).list, []);
  assert.deepEqual(L.warmups(70, 20), [{ kg: 20, r: 8 }, { kg: 35, r: 5 }, { kg: 52.5, r: 3 }]);
  assert.deepEqual(L.warmups(35, 20), [{ kg: 20, r: 8 }, { kg: 27.5, r: 3 }]);
  assert.deepEqual(L.warmups(20, 20), []);
});

test('one-rep max matches the plan', () => {
  assert.equal(Math.round(L.oneRepMax(80, 3)), 86);
  assert.equal(Math.round(L.oneRepMax(80, 5)), 92);
});

test('food: every plan meal exists and both sample days add up', () => {
  const byId = Object.fromEntries(FOODS.map(f => [f.id, f]));
  const total = i => L.sum(Object.values(PLAN_MEALS).flatMap(m => m[i].items.map(([id, g]) => { assert.ok(byId[id], id); return L.portionOf(byId[id], g); })));
  const [a, b] = [total(0), total(1)];
  console.log('   sample day 1', a, '\n   sample day 2', b);
  for (const d of [a, b]) { assert.ok(Math.abs(d.kcal - 2350) < 75, d.kcal); assert.ok(d.p >= 178 && d.p <= 192, d.p); assert.ok(d.f > 62 && d.f < 80, d.f); }
});

test('food search in English and Estonian, with or without accents', () => {
  const s = q => L.searchFoods(FOODS, q).map(f => f.id);
  assert.equal(s('kana')[0], 'chicken');
  assert.ok(s('lohe').includes('salmon')); assert.ok(s('lõhe').includes('salmon'));
  assert.ok(s('või').includes('butter')); assert.ok(s('šokolaad').includes('dark-choc'));
  assert.equal(s('egg')[0], 'egg'); assert.equal(s('zzz').length, 0);
  assert.ok(s('chicken cooked').includes('chicken-cooked'));
  assert.doesNotThrow(() => s('( [ *'));
});

const mk = (perWeek, waist) => {
  const days = {};
  perWeek.forEach((kg, i) => [0, 2, 4, 6].forEach(d => { days[L.addDays(S, i * 7 + d)] = { weight: kg }; }));
  (waist ?? []).forEach(([i, cm]) => { days[L.addDays(S, i * 7 + 6)].waist = cm; });
  return { settings: { startDate: S, targets: { kcal: 2350 } }, days, sessions: [] };
};
test('check-in verdicts follow the plan table', () => {
  const at = '2027-01-31';                                         // Sunday of week 4
  assert.equal(L.checkin(mk([90, 89]), '2027-01-17').code, 'early');
  assert.equal(L.checkin(mk([90, 88.5, 88, 87.5]), at).code, 'same');
  assert.equal(L.checkin(mk([90, 88.5, 88, 86.5]), at).code, 'more');
  assert.equal(L.checkin(mk([90, 88.5, 88.4, 88.3]), at).code, 'less');
  assert.equal(L.checkin(mk([90, 88.5, 88.4, 88.3], [[1, 100], [3, 98.5]]), at).code, 'same');
  const low = mk([90, 88.5, 88.4, 88.3]); low.settings.targets.kcal = 2110;
  assert.equal(L.checkin(low, at).code, 'steps');
  const few = mk([90, 88.5, 88]); few.days['2027-01-25'] = { weight: 87 };
  assert.equal(L.checkin(few, at).title, '2 more weigh-ins this week');
  const weak = mk([90, 88.5, 88, 87.5]);
  weak.sessions = [ses('2027-01-11', 'benchH', 70, [6, 6, 6]), ses('2027-01-18', 'benchH', 70, [5, 5, 4]), ses('2027-01-25', 'benchH', 67.5, [4, 4, 4])];
  assert.equal(L.checkin(weak, at).code, 'more');
});

test('numbers and summary text', () => {
  assert.equal(L.fmt(2350), '2,350'); assert.equal(L.fmt(62.5), '62.5'); assert.equal(L.fmt(87, 1), '87.0'); assert.equal(L.fmt(-1.25), '−1.25'); assert.equal(L.fmt(1234567), '1,234,567');
  assert.equal(L.clock(150), '2:30'); assert.equal(L.clock(5), '0:05');
  const st = mk([90, 88.5, 88, 87.5], [[1, 100], [3, 98.5]]);
  st.sessions = [ses('2027-01-25', 'benchH', 72.5, [6, 5, 5], { lift: { left: 2 } }), { id: 99, type: 'walk', date: '2027-01-26', mins: 40 }];
  st.days['2027-01-25'].food = [{ meal: 'lunch', kcal: 2300, p: 180, f: 70, c: 240 }];
  const t = L.summaryText(st, '2027-01-31');
  console.log(t.replace(/^/gm, '   '));
  assert.match(t, /Heavy bench 72.5 kg × 6, 5, 5 \(2 left\)/); assert.match(t, /two weeks ago 88.5/); assert.match(t, /walk, 40 minutes/);
});

test('plan data is complete', () => {
  for (const d of DAYS) for (const id of d.lifts ?? []) assert.ok(LIFTS[id], id);
  assert.equal(DAYS.length, 7);
});
