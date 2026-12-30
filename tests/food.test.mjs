// The food list, reading what you typed, barcodes and packaged foods.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FOODS, GROUPS, IDEAS, listed, scaled } from '../js/foods.js';
import { read, find, gramsOf, unitsOf, usual, stepAmount } from '../js/eat.js';
import { portionOf, sum } from '../js/logic.js';
import { validCode, readLine } from '../js/barcode.js';
import { clean } from '../js/packs.js';

const eaten = text => { const r = read(text); return { list: r.items.map(x => `${x.food.id} ${gramsOf(x)}${x.meal ? ` ${x.meal}` : ''}`), kcal: sum(r.items.map(x => portionOf(x.food, gramsOf(x)))).kcal, missed: r.missed }; };

test('the food list is complete and adds up', () => {
  assert.ok(FOODS.length > 650);
  assert.equal(new Set(FOODS.map(f => f.id)).size, FOODS.length);
  for (const f of FOODS) {
    const who = `${f.id}: ${f.kcal} kcal, ${f.p} p, ${f.f} f, ${f.c} c`;
    for (const l of ['en', 'et', 'ru']) assert.ok(f.names[l]?.trim(), `${f.id} has no ${l} name`);
    if (f.id !== 'mms') assert.match(f.names.ru, /[а-яё]/i, f.id); assert.doesNotMatch(f.names.et, /[а-яё]/i, f.id);
    assert.ok(GROUPS[f.group], f.id);
    assert.ok(f.kcal >= 0 && f.kcal <= 905 && f.p + f.f + f.c <= 101, who);
    assert.ok(f.units.length && f.units.every(u => u.g > 0 && u.g <= 1300 && u.n > 0), `${f.id} ${JSON.stringify(f.units)}`);
    // Calories come from protein, carbs and fat. Fibre, alcohol and sweeteners explain what is left.
    const parts = 4 * f.p + 4 * f.c + 9 * f.f;
    if (f.id !== 'gum') assert.ok(parts <= f.kcal * 1.2 + 12, `${who}, but the parts make ${Math.round(parts)}`);
    if (f.group !== 'drink') assert.ok(parts >= f.kcal * 0.62 - 15, `${who}, but the parts make ${Math.round(parts)}`);
  }
  for (const n of ['en', 'et', 'ru']) { const names = FOODS.map(f => f.names[n].toLowerCase()), twice = names.filter((x, i) => names.indexOf(x) !== i); assert.deepEqual(twice, [], n); }
  for (const id of ['cookies', 'cream35', 'jam', 'orange-juice', 'wine', 'bacon', 'burger', 'cake', 'popcorn']) assert.ok(listed(id), `${id} from the first version`);
});

// Numbers from packs and food tables that everybody can check.
test('well-known foods have the right values', () => {
  const near = (id, kcal, by = 0.08) => { const f = listed(id); assert.ok(f, id); assert.ok(Math.abs(f.kcal - kcal) <= Math.max(6, kcal * by), `${id} is ${f.kcal}, expected about ${kcal}`); };
  for (const [id, kcal] of [['egg', 155], ['chicken', 120], ['chicken-cooked', 165], ['rice', 360], ['rice-cooked', 130], ['potato', 80], ['banana', 89], ['apple', 52], ['oats', 372], ['milk25', 51], ['kohupiim', 78], ['butter', 740], ['oil', 890], ['salmon', 200], ['buckwheat', 345], ['whey', 390], ['cola', 42], ['pizza', 266], ['almonds', 590], ['peanut-butter', 600], ['cheese-gouda', 355]]) if (listed(id)) near(id, kcal, 0.12);
});

test('every meal idea uses foods from the list', () => {
  for (const list of Object.values(IDEAS)) for (const idea of list) { for (const [id] of idea.items) assert.ok(listed(id), `${idea.name}: ${id}`); const kcal = sum(scaled(idea.items, 2350).map(([id, g]) => portionOf(listed(id), g))).kcal; assert.ok(kcal > 250 && kcal < 900, `${idea.name} ${kcal}`); }
});

test('reads what you ate, in three languages', () => {
  for (const [text, list, kcal] of [
    ['I ate 4 pancakes today with strawberry jam topping', ['pancake 240', 'jam-strawberry 80'], 688],
    ['sõin täna 4 pannkooki maasikamoosiga', ['pancake 240', 'jam-strawberry 80'], 688],
    ['я съел 4 блина с клубничным вареньем и сметаной', ['pancake 240', 'jam-strawberry 80', 'sour-cream 80'], 853],
    ['two eggs, 2 slices of rye bread with butter and a coffee with milk', ['egg 104', 'rye-bread 80', 'butter 14', 'coffee-milk 235'], 458],
    ['2 muna, viil rukkileiba võiga ja kohv piimaga', ['egg 104', 'rye-bread 40', 'butter 8', 'coffee-milk 235'], 327],
    ['2 яйца, кусок ржаного хлеба с маслом и кофе с молоком', ['egg 104', 'rye-bread 40', 'butter 8', 'coffee-milk 235'], 327],
    ['200g chicken breast with rice and salad', ['chicken-cooked 200', 'rice-cooked 180', 'salad 200'], 648],
    ['for breakfast 3 eggs and toast, for lunch chicken with rice', ['egg 156 breakfast', 'toast 26 breakfast', 'chicken-cooked 130 lunch', 'rice-cooked 180 lunch'], 766],
    ['big mac, medium fries and a coke zero', ['big-mac 215', 'mcfries 114', 'cola-zero 330'], 929],
    ['pool pitsat', ['pizza 240'], 638], ['полбанана и стакан молока', ['banana 60', 'milk25 258'], 187], ['coffee without milk', ['coffee 240'], 2], ['kohv suhkruta', ['coffee 240'], 2],
    ['taldrik seljankat hapukoore ja leivaga', ['solyanka 350', 'sour-cream 40', 'rye-bread 40'], 408], ['õhtul sõin 2 kotletti kartulipudruga', ['kotlet 150 dinner', 'mashed 250 dinner'], 705],
    ['panckaes with strawbery jam', ['pancake 180', 'jam-strawberry 60'], 516], ['3 tbsp peanut butter', ['peanut-butter 48'], 287], ['пельмени со сметаной', ['pelmeni 250', 'sour-cream 40'], 592],
  ]) { const x = eaten(text); assert.deepEqual(x.list, list, text); assert.ok(Math.abs(x.kcal - kcal) <= kcal * 0.03 + 1, `${text}: ${x.kcal}`); assert.deepEqual(x.missed, [], text); }
  assert.deepEqual(eaten('blorbs and 2 eggs'), { list: ['egg 104'], kcal: eaten('2 eggs').kcal, missed: ['blorbs'] });
});

test('nearly every food finds itself by its own name', () => {
  let wrong = 0, all = 0;
  for (const f of FOODS) for (const l of ['en', 'et', 'ru']) { all++; const [first] = find(f.names[l]); if (first?.id !== f.id) wrong++; }
  assert.ok(wrong / all < 0.01, `${wrong} of ${all}`);
});

test('amounts', () => {
  for (const f of FOODS) { const x = usual(f); assert.ok(gramsOf(x) > 0, f.id); const up = stepAmount(x, 1), down = stepAmount(up, -1); assert.ok(up.n > x.n && down.n < up.n, f.id); assert.ok(['g', 'ml'].includes(unitsOf(f).at(-1).u), f.id); }
});

const bars = code => {                                      // draws an EAN-13 as one line of brightness values
  const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'], R = L.map(x => [...x].map(b => 1 - b).join('')), G = R.map(x => [...x].reverse().join('')), P = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
  const d = [...code].map(Number), text = `101${d.slice(1, 7).map((x, i) => (P[d[0]][i] === 'L' ? L : G)[x]).join('')}01010${d.slice(7).map(x => R[x]).join('')}101`;
  return [...'0'.repeat(12), ...text, ...'0'.repeat(12)].flatMap(b => Array(4).fill(b === '1' ? 40 : 220));
};
test('barcodes', () => {
  for (const ok of ['4006381333931', '96385074', '036000291452']) assert.ok(validCode(ok), ok);
  assert.ok(!validCode('4006381333932')); assert.ok(!validCode('hello')); assert.ok(!validCode('123'));
  for (const code of ['4006381333931', '5901234123457', '7622210449283']) assert.equal(readLine(bars(code)), code);
  assert.equal(readLine(Array.from({ length: 400 }, (_, i) => 120 + 60 * Math.sin(i / 7))), null);
});

test('packaged foods with impossible numbers are left out', () => {
  const p = (n, more = {}) => ({ code: '1', product_name: 'Test', nutriments: { 'energy-kcal_100g': n[0], proteins_100g: n[1], fat_100g: n[2], carbohydrates_100g: n[3] }, ...more });
  assert.equal(clean(p([250, 10, 10, 30])).kcal, 250);
  for (const n of [[2500, 10, 10, 30], [250, 60, 60, 30], [100, 10, 10, 30], [250, null, 10, 30]]) assert.equal(clean(p(n)), null, n.join());
  assert.equal(clean({ ...p([250, 10, 10, 30]), product_name: '' }), null);
});
