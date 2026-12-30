// Feedback on food: only what you really ate counts. And the sounds of the rest timer.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as L from '../js/logic.js'; import { dayWords as words, ideasFor, standing, foodWeek as week } from '../js/diet.js'; import { setLanguage } from '../js/i18n.js'; import { samples, wav, lengthOf, PLANS, TONES } from '../js/sound.js';
import { person } from './help.mjs';

// Numbers keep their unit with a space that doesn't break. Here an ordinary one is easier to read.
const plain = x => (typeof x === 'string' ? x.replace(/\u00a0/g, ' ') : x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, plain(v)])) : x);
const dayWords = (...a) => plain(words(...a)), foodWeek = (...a) => plain(week(...a));
const S = '2027-01-04', D = '2027-01-20', T = { kcal: 2300, p: 180, f: 75, c: 225, floor: 1900, burn: 2800 };
const eat = (meal, kcal, p) => ({ id: meal + kcal, food: null, name: 'Quick entry', meal, g: null, kcal, p, f: 10, c: 20 });
const who = (food = [], skip, more = {}) => { const s = person(more.profile); s.settings.targets = { ...T, ...more.targets }; s.settings.startDate = S; s.days[D] = { food, ...(skip ? { skip } : {}) }; return s; };
const say = (food, skip, today = D, more) => dayWords(who(food, skip, more), D, today)?.title ?? null, NEXT = L.addDays(D, 1);
const B = eat('breakfast', 580, 45), N = eat('lunch', 640, 50), K = eat('snack', 390, 38), E = eat('dinner', 670, 46);

test('open, skipped and complete', () => {
  assert.deepEqual(L.openMeals({}), L.MEALS); assert.deepEqual(L.openMeals({ food: [B], skip: ['lunch'] }), ['snack', 'dinner']);
  assert.equal(L.isSkipped({ skip: ['lunch'] }, 'lunch'), true); assert.equal(L.isSkipped({ skip: ['lunch'], food: [N] }, 'lunch'), false); assert.equal(L.isSkipped(undefined, 'lunch'), false);
  assert.equal(L.isComplete({ food: [B, N, E] }), true); assert.equal(L.isComplete({ food: [B, E] }), false); assert.equal(L.isComplete({ food: [B, E], skip: ['lunch'] }), true); assert.equal(L.isComplete({ food: [B, N, K] }), false); assert.equal(L.isComplete({}), false); assert.equal(L.isComplete(undefined), false);
  assert.equal(L.isComplete({ weight: 90, steps: 4000 }), false);
});

test('how a day is going', () => {
  assert.equal(say([]), null); assert.equal(say([], null, NEXT), 'Nothing logged');
  assert.equal(say([B]), 'On track'); assert.equal(say([B, N]), 'On track');
  assert.equal(say([B], ['lunch']), 'There is still a lot left');                                  // more is left, protein as much as the rest
  assert.equal(say([eat('breakfast', 700, 12), eat('lunch', 800, 15)]), 'Protein is behind');
  assert.equal(say([eat('breakfast', 1100, 70), eat('lunch', 700, 60)]), 'Not much left for today');
  assert.equal(say([eat('breakfast', 1300, 70), eat('lunch', 1200, 60)]), '200 kcal over your target');
  assert.equal(say([B, E], null, NEXT), "This day isn't complete"); assert.match(dayWords(who([B, E]), D, NEXT).text, /Still open: lunch\./); assert.match(dayWords(who([B]), D, NEXT).text, /lunch and dinner/);
});

test('how a day went', () => {
  assert.equal(say([B, N, K, E]), 'On target'); assert.equal(say([B, N, K, E], null, NEXT), 'On target');
  assert.equal(say([B, E, K], ['lunch'], NEXT), '660 kcal and 51 g of protein short');
  assert.equal(say([B, N, E]), '410 kcal and 39 g of protein short'); assert.match(dayWords(who([B, N, E]), D, D).text, /room for a snack/); assert.doesNotMatch(dayWords(who([B, N, E]), D, NEXT).text, /room for a snack/);
  assert.equal(say([B, N, eat('dinner', 670, 90)], ['snack'], NEXT), '410 kcal under your target');
  assert.equal(say([B, N, eat('dinner', 1100, 30)], null, NEXT), '55 g of protein short');
  assert.equal(say([B, N, K, eat('dinner', 1300, 60)], null, NEXT), '610 kcal over your target');
  assert.equal(say([B], ['lunch', 'dinner']), 'That is very little food'); assert.equal(say([], ['breakfast', 'lunch', 'dinner'], NEXT), 'That is very little food');
  const build = { profile: { goal: 'build', goalWeight: null } }; assert.match(dayWords(who([B, N, E], null, build), D, NEXT).text, /To build muscle, you need both/); assert.doesNotMatch(dayWords(who([B, N, E], null, build), D, NEXT).text, /along with the fat/);
});

test('ideas fit what is left', () => {
  const size = (s, m) => ideasFor(s, D, m).list.reduce((n, x) => n + x.all.kcal, 0) / 2;
  const fresh = who(), lunch = who([B, N]), none = who([B], ['lunch']), big = who([eat('breakfast', 1100, 60), N]);
  assert.ok(Math.abs(size(lunch, 'dinner') / size(fresh, 'dinner') - 1) < 0.08); assert.ok(size(none, 'dinner') > size(fresh, 'dinner') * 1.4 && size(none, 'dinner') < size(fresh, 'dinner') * 1.6); assert.ok(size(big, 'dinner') < size(fresh, 'dinner') * 0.8);
  assert.equal(ideasFor(none, D, 'dinner').sized, 'bigger'); assert.equal(ideasFor(big, D, 'dinner').sized, 'smaller'); assert.equal(ideasFor(fresh, D, 'dinner').sized, null);
  // One idea for every open meal brings you close to the target, whatever happened before.
  for (const s of [fresh, lunch, none]) { const st = standing(s, D), end = st.eaten.kcal + st.open.reduce((n, m) => n + size(s, m), 0); assert.ok(Math.abs(end - st.goal.kcal) < st.goal.kcal * 0.12, `${end}`); }
  const behind = ideasFor(who([eat('breakfast', 700, 12), eat('lunch', 800, 15)]), D, 'snack').list; assert.ok(behind[0].all.p / behind[0].all.kcal >= behind[1].all.p / behind[1].all.kcal);
});

test('only complete days count in the averages', () => {
  const s = person(); s.settings.targets = { ...T }; const day = (i, food, skip) => { s.days[L.addDays(D, i)] = { food, ...(skip ? { skip } : {}) }; };
  day(-1, [B, N, E, K]); day(-2, [B, E], ['lunch']); day(-3, [B]); day(-9, [B, N, E]); day(0, [B, N]);
  const a = L.eatenOn(s, L.addDays(D, -6), D); assert.equal(a.n, 2); assert.equal(a.kcal, (2280 + 1250) / 2); assert.equal(a.goal.kcal, 2300);
  const w = foodWeek(s, D); assert.deepEqual(w.days.map(d => d.full), [false, false, false, false, true, true, false]); assert.equal(w.words.title, '530 kcal a day under your target'); assert.match(w.words.text, /less than your body needs/);
  const text = plain(L.summaryText(s, D)); assert.match(text, /over 2 logged days/);
  assert.equal(foodWeek(person(), D).words.title, 'Not enough complete days yet');
});

test('the weekly check-in looks at what you really ate', () => {
  const run = (rate, kcal, { days = 14, goal = 'lose', target = 2300 } = {}) => {
    const s = person({ goal }); s.settings.targets = { ...T, kcal: target }; const end = L.addDays(S, 34);
    for (let d = 0; d < 35; d++) s.days[L.addDays(S, d)] = { weight: 95 - rate * d / 7 };
    for (let d = 0; d < days; d++) Object.assign(s.days[L.addDays(end, -d)], { food: [eat('breakfast', kcal / 2, 80), eat('dinner', kcal / 2, 90)], skip: ['lunch'] });
    const c = plain(L.checkin(s, end)); return [c.code, c.to ?? null, c];
  };
  const two = (...a) => run(...a).slice(0, 2);
  assert.deepEqual(two(0.5, 2300), ['same', null]); assert.deepEqual(two(1.2, 2300), ['more', 2540]); assert.deepEqual(two(0.1, 2300), ['less', 2060]);
  assert.deepEqual(two(1.2, 1950), ['eat', null]); assert.match(run(1.2, 1950)[2].text, /350 kcal a day less than your target/);
  assert.deepEqual(two(0.1, 2700), ['stick', null]); assert.match(run(0.1, 2700)[2].text, /400 kcal a day more/);
  assert.deepEqual(two(1.2, 2600), ['more', 2850]); assert.deepEqual(two(0.1, 2140, { target: 2400 }), ['less', 1900]);           // from what you really ate
  assert.deepEqual(two(0.5, 2050), ['keep', 2050]); assert.deepEqual(two(0.5, 1500), ['same', null]);                              // never below what your body needs
  assert.deepEqual(two(0.1, 2000), ['steps', null]);
  // Too few complete days: only your weight counts, and it says so.
  const few = run(1.2, 1950, { days: 6 }); assert.equal(few[0], 'more'); assert.equal(few[2].known, false); assert.equal(few[2].days, 6);
  assert.deepEqual(two(-0.25, 2300, { goal: 'build' }), ['same', null]); assert.deepEqual(two(0, 2000, { goal: 'build' }), ['eat', null]);
});

test('thousands of days in three languages: always a clear answer', async () => {
  let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }, tones = {};
  for (const lang of ['en', 'et', 'ru']) { await setLanguage(lang); for (let k = 0; k < 3000; k++) {
    const food = L.MEALS.flatMap(m => (rnd() < 0.6 ? [eat(m, Math.round(rnd() * 1200), Math.round(rnd() * 90))] : [])), skip = L.MEALS.filter(() => rnd() < 0.25), s = who(food, skip, { profile: { goal: ['lose', 'recomp', 'build', 'strong', 'fit'][k % 5] }, targets: { kcal: 1500 + Math.round(rnd() * 40) * 50, p: 90 + Math.round(rnd() * 25) * 5 } });
    const today = rnd() < 0.5 ? D : NEXT, w = dayWords(s, D, today), all = [w?.title, w?.text, w?.ideas, foodWeek(s, D).words.text, L.checkin(s, D).text].filter(Boolean).join(' ');
    assert.doesNotMatch(all, /undefined|NaN|null|\{\d|-\d/, all); if (!w) { assert.equal(food.length + skip.length, 0); assert.equal(today, D); continue; } tones[w.tone] = (tones[w.tone] ?? 0) + 1; if (w.tone === 'act' || w.tone === 'good') assert.ok(w.title && w.text);
    if (L.isComplete(s.days[D]) && w.tone === 'good') { const e = L.sum(food), { kcal, p } = s.settings.targets; assert.ok(Math.abs(e.kcal - kcal) <= Math.max(150, kcal * 0.1) && e.p >= p * 0.89); }
    for (const m of L.openMeals(s.days[D])) for (const x of ideasFor(s, D, m).list) assert.ok(x.all.kcal > 150 && x.all.kcal < 1500 && x.items.every(([, g]) => g > 0));
  } }
  await setLanguage('en'); assert.ok(tones.good > 100 && tones.act > 100 && tones.calm > 100, JSON.stringify(tones));
});

/* ---------- the sounds ---------- */

test('the sound file: five notes on the second, then a louder go, and never distorted', () => {
  const RATE = 24000, loud = (d, from, to) => { let n = 0; for (let i = Math.round(from * RATE); i < to * RATE; i++) n = Math.max(n, Math.abs(d[i])); return n; };
  for (const tone of Object.keys(TONES)) {
    const d = samples(tone, 'rest'); assert.ok(d.length / RATE > lengthOf(tone, 'rest') && d.every(x => Math.abs(x) < 1), tone);
    for (let n = 0; n < 5; n++) { assert.ok(loud(d, n, n + 0.1) > 0.3, `${tone} ${n}`); assert.ok(loud(d, n + 0.75, n + 0.99) < 0.02, `${tone} is quiet between the notes`); }
    assert.ok(loud(d, 5, 5.5) > 0.3 && loud(d, 5.4, 5.5) > 0.015, `${tone} go rings longer`);
    const file = new DataView(wav(d)), text = at => String.fromCharCode(...[0, 1, 2, 3].map(i => file.getUint8(at + i))); assert.equal(text(0) + text(8) + text(36), 'RIFFWAVEdata'); assert.equal(file.getUint32(24, true), RATE); assert.equal(file.byteLength, 44 + d.length * 2); assert.equal(file.getUint32(40, true), d.length * 2);
    assert.ok(lengthOf(tone, 'sample') < 4.2);
  }
  assert.equal(PLANS.rest.length, 6);
});
