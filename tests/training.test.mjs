// Weights, plates, progression and the weekly check-in.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
import { loadsFor, platesFor, ladder, stockKg, usesBar, barWeight } from '../js/loads.js';
import { oneRepMax, recordsIn, startOf } from '../js/strength.js';
import { EX } from '../js/exercises.js';
import { GEARS, START as S, person } from './help.mjs';

let n = 0;
const did = (date, id, kg, reps, more = {}) => ({ id: ++n, date, start: n, lifts: { [id]: { sets: reps.map((r, i) => ({ kg: [kg].flat()[i] ?? [kg].flat().at(-1), r })), ...more } } });
const item = (id, lo, hi, sets = 3) => ({ id, lo, hi, sets });

test('dates, weeks and the easy week', () => {
  assert.equal(L.weekOf(S, '2027-01-03'), null);
  assert.deepEqual(L.weekOf(S, S), { n: 1, inBlock: 1, block: 1, easy: false });
  assert.equal(L.weekOf(S, '2027-01-11').n, 2);
  assert.equal(L.weekOf(S, '2027-02-22').easy, true);
  assert.equal(L.weekOf(S, '2027-03-29').block, 2);          // across the clock change on 28 March
  assert.equal(L.diffDays('2027-03-27', '2027-03-29'), 2);
  assert.equal(L.monday('2027-01-10'), S);
  const s = person(); s.settings.targets = { kcal: 2300, c: 225, burn: 2800 };
  assert.equal(L.targetsFor(s, S).kcal, 2300);
  assert.equal(L.targetsFor(s, '2027-02-24').kcal, 2800);
});

test('170 kg of bumper plates load the bar in steps of 10 kg, up to 190', () => {
  const g = GEARS.home;
  assert.equal(stockKg(g.plates), 170);
  assert.deepEqual(loadsFor('bench', g), Array.from({ length: 18 }, (_, i) => 20 + i * 10));
  assert.deepEqual(platesFor(80, 20, g.plates).list.reduce((a, b) => a + b), 30);
  assert.deepEqual(platesFor(190, 20, g.plates).list, [20, 15, 15, 15, 10, 5, 5]);
});

test('every weight on offer can be loaded with plates you own', () => {
  for (const [name, g] of Object.entries(GEARS)) for (const id of ['bench', 'curl', 'smbench']) {
    if (!usesBar(id) || !stockKg(g.plates)) continue;
    const bar = barWeight(id, g);
    for (const kg of loadsFor(id, g).filter(x => x <= 260)) {
      const { list, missing } = platesFor(kg, bar, g.plates);
      assert.equal(missing, 0, `${name} ${kg}`);
      assert.ok(Math.abs(bar + 2 * list.reduce((a, b) => a + b, 0) - kg) < 1e-6, `${name} ${kg}: ${list}`);
      assert.deepEqual(list, [...list].sort((a, b) => b - a), 'heaviest inside');
      for (const p of new Set(list)) assert.ok(list.filter(x => x === p).length * 2 <= g.plates[p], `${name} ${kg} needs more ${p}s`);
    }
  }
});

test('lighter sets only take plates off, warm-ups only add them', () => {
  const p = GEARS.home.plates, x = ladder([80, 70, 70], 20, p, true);
  assert.deepEqual(x.at(70), x.at(80).slice(0, x.at(70).length));
  for (const kgs of [[60], [80, 70], [100, 90], [120], [150, 140]]) {
    const { at, heat } = ladder(kgs, 20, p, true);
    let before = [];
    for (const h of heat) { const now = at(h.kg); assert.deepEqual(now.slice(0, before.length), before, `${kgs}: ${h.kg}`); before = now; }
    assert.deepEqual(at(kgs[0]).slice(0, before.length), before);
  }
});

test('one-rep max', () => {
  assert.equal(oneRepMax(100, 1), 100);
  assert.ok(Math.abs(oneRepMax(80, 3) - 86.4) < 0.5);
  assert.equal(oneRepMax(60, 20), 0);
});

test('starting weights leave reps in the tank', () => {
  const s = person();
  for (const i of s.plan.week.flatMap(d => d.items ?? []).filter(i => EX[i.id].of)) {
    const at = startOf(i, s);
    assert.ok(loadsFor(i.id, s.gear).includes(at.kg), i.id);
    assert.ok(at.r >= i.lo && at.r <= i.hi, `${i.id} ${at.r}`);
  }
  assert.equal(startOf(item('bench', 4, 6), s).kg, 70);      // 80 kg for 3 means 70 for 4 to 6 with room to spare
});

test('the next-weight rule', () => {
  const s = person(), next = (sessions, i = item('bench', 4, 6), o) => { s.sessions = sessions; return L.nextSets(i, s, o); }, kg = x => x.sets.map(y => y.kg);
  assert.equal(next([]).code, 'start');
  let x = next([did(S, 'bench', 70, [5, 5, 4], { left: 1 })]);
  assert.equal(x.code, 'hold'); assert.deepEqual(kg(x), [70, 70, 70]); assert.ok(x.sets[0].r > 5);
  x = next([did(S, 'bench', 70, [10, 9, 6], { left: 1 })]);                    // two sets have earned 80, the last one has not
  assert.equal(x.code, 'up'); assert.deepEqual(kg(x), [80, 80, 70]);
  for (const y of x.sets) assert.ok(y.r >= 4);
  x = next([did(S, 'bench', 70, [10, 10, 10], { left: 2 })]); assert.deepEqual(kg(x), [80, 80, 80]);
  x = next([did(S, 'bench', 80, [3, 3, 2], { left: 0 })]); assert.equal(x.code, 'again');
  x = next([did(S, 'bench', 80, [3, 3, 2], { left: 0 }), did('2027-01-08', 'bench', 80, [3, 2, 2], { left: 0 })]); assert.equal(x.code, 'down'); assert.ok(kg(x)[0] === 70);
  x = next([did(S, 'bench', 80, [5, 5, 5])], undefined, { date: '2027-02-10' }); assert.equal(x.code, 'back'); assert.equal(kg(x)[0], 70);
  x = next([did(S, 'bench', 80, [5, 5, 5])], undefined, { easy: true }); assert.equal(x.code, 'easy'); assert.equal(kg(x)[0], 80);
  x = next([did(S, 'bench', 190, [20, 20, 20])]); assert.equal(x.code, 'max');
  x = next([did(S, 'push', 0, [20, 20, 20])], item('push', 8, 20)); assert.equal(x.code, 'harder');
  x = next([did(S, 'plank', 0, [40, 35])], item('plank', 30, 60, 2)); assert.deepEqual(x.sets.map(y => y.r), [45, 40]);
});

// Someone whose real strength grows slowly, with good and bad days, trained by the rule for a year.
test('a year of training with 10 kg jumps, 2.5 kg jumps and one dumbbell', () => {
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (const [gear, id, i, max, grow] of [['home', 'bench', item('bench', 4, 6), 86, 0.25], ['home', 'press', item('press', 4, 8), 52, 0.15], ['gym', 'squat', item('squat', 5, 8), 100, 0.5], ['home', 'dbrow', item('dbrow', 8, 12), 36, 0.1], ['home', 'latraise', item('latraise', 6, 15, 2), 11, 0.03]]) {
    const s = person({}, GEARS[gear]), loads = loadsFor(id, s.gear); s.sessions = [];
    let real = max, date = S, stuck = 0, last = '';
    for (let k = 0; k < 90; k++) {
      const plan = L.nextSets(i, s, { date }), top = plan.sets[0].kg, today = real * (0.97 + rnd() * 0.05);
      assert.equal(plan.sets.length, i.sets);
      for (const x of plan.sets) { assert.ok(loads.includes(x.kg), `${id} ${x.kg}`); assert.ok(x.r >= 1 && x.r <= 20, `${id} asks for ${x.r}`); }
      const order = plan.sets.map(x => loads.indexOf(x.kg)); assert.ok(order.every((x, j) => !j || x <= order[j - 1]), `${id} heaviest first`); assert.ok(order[0] - order.at(-1) <= 1, `${id} one step apart`);
      const sets = plan.sets.map((x, j) => ({ kg: x.kg, r: Math.max(1, Math.min(x.r, Math.floor(30 * (today * (1 - j * 0.02) / x.kg - 1)))) })), end = plan.sets.at(-1), can = Math.floor(30 * (today * (1 - (i.sets - 1) * 0.02) / end.kg - 1));
      s.sessions.push({ id: k, date, start: k, lifts: { [id]: { sets, left: Math.max(0, Math.min(4, can - sets.at(-1).r)) } } });
      const now = JSON.stringify(sets); stuck = now === last ? stuck + 1 : 0; last = now; assert.ok(stuck < 14, `${id} stuck at ${now}`);
      if (k > 6 && loads[0] < real * 0.6) assert.ok(top / real > 0.5 && top / real < 0.99, `${id} ${top} of ${real}`);
      real += grow; date = L.addDays(date, k % 2 ? 3 : 4);
    }
    const first = s.sessions[0].lifts[id].sets[0].kg, end = s.sessions.at(-1).lifts[id].sets[0].kg;
    assert.ok(end >= first, `${id} from ${first} to ${end}`);
  }
});

test('records', () => {
  const a = did(S, 'bench', 70, [8, 7, 6]), b = did('2027-01-08', 'bench', [80, 70, 70], [5, 9, 7]);
  assert.deepEqual(recordsIn(a, []), []);
  assert.deepEqual(recordsIn(b, [a]).map(x => [x.id, x.kg, x.r]), [['bench', 80, 5]]);
});

test('the weekly check-in', () => {
  const run = (rate, more = {}) => {
    const s = person(more.profile); s.settings.targets = { kcal: more.kcal ?? 2300, p: 180, f: 75, c: 225, floor: 2000, burn: 2800 };
    for (let d = 0; d < 35; d++) s.days[L.addDays(S, d)] = { weight: 95 - rate * d / 7, ...(d % 7 === 0 && more.waist ? { waist: 100 - more.waist * d / 7 } : {}) };
    return L.checkin(s, L.addDays(S, 34)).code;
  };
  assert.equal(run(0.5), 'same'); assert.equal(run(1.2), 'more'); assert.equal(run(0.1), 'less');
  assert.equal(run(0.1, { waist: 0.5 }), 'same');            // slow scale, shrinking waist
  assert.equal(run(0.1, { kcal: 2100 }), 'steps');           // already near the floor
  assert.equal(run(-0.25, { profile: { goal: 'build' } }), 'same'); assert.equal(run(0, { profile: { goal: 'build' } }), 'more'); assert.equal(run(-0.8, { profile: { goal: 'build' } }), 'less');
  assert.equal(L.checkin(person(), S).code, 'early');
});
