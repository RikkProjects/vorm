// Languages, saved data and the offline copy.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import et from '../js/lang/et.js';
import { EN } from '../js/lang/en.js';
import ru from '../js/lang/ru.js';
import { setLanguage, t, tr, fmt, unit, dayName, dateText, low } from '../js/i18n.js';
import { tidy, blank, readBackup } from '../js/store.js';
import { broken } from '../js/coach.js';
import { EX } from '../js/exercises.js';
import { stockKg } from '../js/loads.js';
import { readHealth } from '../js/health.js';
import { ready, readyDay, weekOf, summaryText } from '../js/logic.js';
import { root, appTexts, person, START } from './help.mjs';

test('every text is there in Estonian and Russian, with the same values in it', async () => {
  const all = await appTexts(), holes = s => [...new Set([...s.matchAll(/\{(\d)/g)].map(m => m[1]))].sort().join();
  assert.ok(all.size > 1000, `${all.size}`);
  assert.deepEqual(Object.keys(EN).filter(k => !all.has(k)), [], 'not used any more in en');
  for (const [key, text] of Object.entries(EN)) assert.equal(holes(text), holes(key), key);
  for (const [name, words, forms] of [['et', et, 2], ['ru', ru, 3]]) {
    assert.deepEqual([...all].filter(k => !words[k]), [], `missing in ${name}`);
    assert.deepEqual(Object.keys(words).filter(k => !all.has(k)), [], `not used any more in ${name}`);
    for (const [key, text] of Object.entries(words)) {
      assert.equal(holes(text), holes(key), `${name}: ${key} -> ${text}`);
      for (const m of text.matchAll(/\{\d[|~]([^}]*)\}/g)) assert.equal(m[1].split('|').length, forms, `${name}: ${text}`);
      assert.ok(!text.includes('##'), text);
    }
  }
});

test('numbers and words agree', async () => {
  await setLanguage('ru');
  assert.deepEqual([1, 2, 5, 11, 21, 22, 25, 1.5].map(n => t`${n} reps`), ['1\u00a0повтор', '2\u00a0повтора', '5\u00a0повторов', '11\u00a0повторов', '21\u00a0повтор', '22\u00a0повтора', '25\u00a0повторов', '1,5\u00a0повтора']);
  assert.equal(fmt(12345.5), '12\u00a0345,5'); assert.equal(unit(80, 'kg'), '80\u00a0кг'); assert.equal(dayName(START), 'Понедельник'); assert.equal(dateText(START), '4\u00a0января'); assert.equal(low('EZ-гриф'), 'EZ-гриф');
  await setLanguage('et');
  assert.deepEqual([1, 2, 10].map(n => t`${n} reps`), ['1\u00a0kordus', '2\u00a0kordust', '10\u00a0kordust']); assert.equal(dayName(START), 'Esmaspäev'); assert.equal(tr('Deadlift'), 'Jõutõmme');
  await setLanguage('en');
  assert.equal(t`${1} reps`, '1 rep'.replace(' ', '\u00a0')); assert.equal(fmt(12345.5), '12,345.5'); assert.equal(tr('Name##food'), 'Name');
});

test('every exercise has a drawing and muscles that are on both figures', async () => {
  const { ART } = await import('../js/art.js'), B = await import('../js/body.js'), used = new Set();
  for (const [id, L] of Object.entries(EX)) {
    const a = ART[L.art ?? id]; used.add(L.art ?? id);
    assert.ok(a?.f.length >= 1 && a.f.every(f => f[0] && f[1]), `${id}: no drawing`);
    for (const m of Object.keys(L.works)) { assert.ok(B.FRONT[m] || B.BACK[m], `${id}: ${m}`); assert.ok(B.FRONT_F[m] || B.BACK_F[m], `${id}: ${m}`); }
  }
  assert.deepEqual(Object.keys(ART).filter(k => !used.has(k)), []);
});

test('the offline copy has every file, and nothing that is gone', () => {
  const sw = fs.readFileSync(new URL('sw.js', root), 'utf8'), files = [...sw.match(/FILES = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]).filter(f => f !== './');
  for (const f of files) assert.ok(fs.existsSync(new URL(f, root)), `${f} is gone`);
  for (const [dir, end] of [['js/', '.js'], ['js/lang/', '.js'], ['fonts/', '.woff2'], ['icons/', '.png'], ['vendor/', '.js'], ['img/', '.webp'], ['img/gear/', '.webp']]) for (const f of fs.readdirSync(new URL(dir, root))) if (f.endsWith(end)) assert.ok(files.includes(dir + f), `${dir}${f} is not in sw.js`);
});

test('every language has its own video of how to add Vorm to the Home Screen', () => {
  for (const l of ['en', 'et', 'ru']) {
    const film = fs.readFileSync(new URL(`video/install-${l}.mp4`, root)), at = x => film.indexOf(x);
    assert.ok(film.length > 200e3 && film.length < 2.5e6, `${l}: ${film.length}`); assert.ok(at('moov') > 0 && at('moov') < at('mdat'), `${l}: has to be able to start before it is all there`);
    assert.ok(fs.statSync(new URL(`video/install-${l}.jpg`, root)).size < 150e3, l);
  }
});

const old = {                                               // what version 1 saved
  v: 1, savedAt: 5, settings: { startDate: START, height: 185, startWeight: 95, goalWeight: 85, bar: 20, curlBar: 8, targets: { kcal: 2300, p: 180, f: 75, c: 225, steps: 7000 }, notes: { benchH: 'Safety bars in hole 7' } },
  foods: [{ id: 'x1', name: 'Own bread', kcal: 250, p: 9, f: 3, c: 45, g: 40 }],
  days: { [START]: { weight: 94.6, steps: 8000, food: [{ id: 'a', food: 'oats', name: 'Oats', meal: 'breakfast', g: 70, kcal: 260, p: 9, f: 5, c: 42 }] } },
  sessions: [{ id: 1, date: START, start: 1, day: 0, mins: 55, lifts: { squat: { sets: [{ kg: 60, r: 8 }], left: 2 }, benchH: { sets: [{ kg: 75, r: 4 }, { kg: 75, r: 4 }], left: 1 } } }, { id: 2, type: 'walk', date: '2027-01-05', start: 2, mins: 30 }],
};
test('data from the first version comes along', () => {
  const s = tidy(structuredClone(old));
  assert.equal(s.v, 3); assert.equal(stockKg(s.gear.plates), 170); assert.equal(s.gear.plates[2.5], 0); assert.equal(s.gear.ezBar, 8);
  assert.equal(s.profile.weight, 94.6); assert.equal(s.profile.height, 185); assert.equal(s.profile.goalWeight, 85); assert.equal(s.settings.targets.kcal, 2300);
  assert.deepEqual(s.sessions[0].lifts.bench.sets, old.sessions[0].lifts.benchH.sets); assert.equal(s.sessions.length, 2);
  assert.equal(s.settings.notes.bench, 'Safety bars in hole 7'); assert.equal(s.foods.length, 1); assert.deepEqual(s.days, old.days);
  assert.ok(s.plan.week.filter(d => d.type === 'lift').length === 3); assert.deepEqual(broken(s), []);
  assert.deepEqual(tidy(structuredClone(s)), s);            // opening it again changes nothing
  // Weights logged with plates he doesn't have (75 kg) still lead to one that can be loaded.
  const next = readyDay(s, 0, weekOf(START, '2027-01-11'), '2027-01-11').find(i => i.id === 'bench'); assert.ok(next.plan.every(x => x.kg % 10 === 0), JSON.stringify(next.plan));
});

test('backups open again, anything else does not', async () => {
  const s = person(), file = x => ({ text: async () => (typeof x === 'string' ? x : JSON.stringify(x)) });
  assert.deepEqual(await readBackup(file(s)), JSON.parse(JSON.stringify(s)));
  assert.equal((await readBackup(file(old))).sessions.length, 2);
  for (const bad of ['hello', '{}', '[]', { settings: {}, days: {} }]) await assert.rejects(readBackup(file(bad)));
  for (const junk of [null, 5, [], 'x', {}, { v: 3, days: 4, sessions: 'x', settings: null, plan: 7, ready: true }]) { const t3 = tidy(junk); assert.equal(t3.v, 3); assert.ok(Array.isArray(t3.sessions)); if (t3.ready) assert.equal(t3.plan.week.length, 7); }
});

test('numbers from Apple Health', () => {
  assert.deepEqual(readHealth('vorm steps 8423 weight 94.6 kg'), { steps: 8423, weight: 94.6 });
  assert.deepEqual(readHealth('vorm steps 8,423.7 count weight 94.625 kg'), { steps: 8424, weight: 94.6 });
  assert.deepEqual(readHealth('vorm steps 8\u00a0423 weight 94,6 kg'), { steps: 8423, weight: 94.6 });
  assert.deepEqual(readHealth('vorm steps 12.345 weight 209 lb'), { steps: 12345, weight: 94.8 });
  assert.deepEqual(readHealth('vorm steps  weight 94.6'), { weight: 94.6 });
  for (const no of ['', null, 'hello', 'steps', 'weight 9999999']) assert.equal(readHealth(no), null);
});

test('the week as text, and every screen text for every exercise', async () => {
  for (const l of ['en', 'et', 'ru']) {
    await setLanguage(l);
    const s = tidy(structuredClone(old)), text = summaryText(s, START);
    assert.ok(text.split('\n').length >= 4 && !/undefined|NaN|\{\d|##/.test(text), text);
    const p = person(); for (const d of p.plan.week) for (const i of d.items ?? []) assert.ok(!/undefined|NaN|\{\d|##/.test(ready(i, p, {}).text));
  }
  await setLanguage('en'); assert.equal(blank().v, 3);
});
