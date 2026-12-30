// Understands what you ate in your own words, in English, Estonian or Russian: "4 pancakes with strawberry jam".
// No internet and no screen code. read() turns a sentence into foods with amounts, find() searches the list.
import { FOODS, listed } from './foods.js';
import { t, unit } from './i18n.js';

/* ---------- portions ---------- */

// The number is part of every text, because the word after it changes with it.
export const COUNT = {
  g: n => unit(n, 'g'), ml: n => unit(n, 'ml'),
  pc: n => t`${n} pieces`, sl: n => t`${n} slices`, wh: n => t`${n} whole`, po: n => t`${n} portions`, plate: n => t`${n} plates`, bowl: n => t`${n} bowls`,
  gl: n => t`${n} glasses`, cup: n => t`${n} cups`, can: n => t`${n} cans`, btl: n => t`${n} bottles`, shot: n => t`${n} shots`,
  tb: n => t`${n} tablespoons`, ts: n => t`${n} teaspoons`, scoop: n => t`${n} scoops`, hand: n => t`${n} handfuls`, sq: n => t`${n} squares`, pack: n => t`${n} packs`,
};
// When a food has no such portion: one that means nearly the same, or a usual weight.
const CLOSE = { pc: ['sl', 'sq', 'scoop', 'wh'], sl: ['pc', 'sq'], wh: ['pc', 'btl', 'can', 'pack'], gl: ['cup', 'can', 'bowl'], cup: ['gl', 'bowl'], bowl: ['plate', 'po'], plate: ['bowl', 'po'], can: ['btl', 'gl', 'wh'], btl: ['can', 'gl'], scoop: ['pc', 'tb'], sq: ['pc', 'sl'], pack: ['wh'], shot: ['gl'], hand: [], tb: [], ts: [] };
const ROUGH = { tb: 15, ts: 5, gl: 250, cup: 240, bowl: 300, plate: 300, can: 330, btl: 500, hand: 30, scoop: 30, sl: 30, sq: 6, pack: 100, shot: 40 };

const wet = food => food.group === 'drink' || (food.d ?? 1) !== 1;
export const unitsOf = food => [...(food.units ?? [{ u: 'po', g: food.g, n: 1 }]), wet(food) ? { u: 'ml', g: food.d, n: 250 } : { u: 'g', g: 1, n: food.g }];
export const usual = food => { const [x] = unitsOf(food); return { food, u: x.u, n: x.n, one: x.g }; };
export const gramsOf = x => Math.max(x.n > 0 ? 1 : 0, Math.round(x.n * x.one));
// "4 pieces, 240 g", and millilitres for anything you drink.
export function amountText(x) {
  const g = gramsOf(x), size = wet(x.food) ? COUNT.ml(Math.round(g / x.food.d)) : COUNT.g(g);
  return x.u === 'g' || x.u === 'ml' ? size : `${COUNT[x.u](Math.round(x.n * 100) / 100)}, ${size}`;
}
// One step up or down: halves below one, then whole numbers, and round amounts of grams.
const STEP = { g: 10, ml: 50 };
export function stepAmount(x, way) {
  const s = STEP[x.u] ?? (x.n < 1 || (x.n === 1 && way < 0) ? 0.5 : 1), n = way > 0 ? Math.floor(x.n / s + 1e-9) * s + s : Math.ceil(x.n / s - 1e-9) * s - s;
  return { ...x, n: Math.max(0, n) };
}

/* ---------- words ---------- */

const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’`´]/g, '').normalize('NFC')
  .replace(/m\s*&\s*ms?(?!\p{L})/gu, 'mms').replace(/3\s*(in|в)\s*1/g, 'triin')
  .replace(/столов\p{L}*\s+лож\p{L}*|ст\.?\s?л(?!\p{L})\.?/gu, 'tbsp').replace(/чаин\p{L}*\s+лож\p{L}*|ч\.?\s?л(?!\p{L})\.?/gu, 'tsp').replace(/мерн\p{L}*\s+лож\p{L}*/gu, 'scoop')
  .replace(/(\p{L}{3,})[\s-]free(?!\p{L})/gu, '$1free').replace(/(table|supi)[\s-]?(spoon|lusika)\p{L}*/gu, 'tbsp').replace(/(tea|tee)[\s-]?(spoon|lusika)\p{L}*/gu, 'tsp').replace(/mooduluska?i?\p{L}*|moodulusika\p{L}*/gu, 'scoop');
const TOKEN = /\d+(?:[.,]\d+)?\s?%|\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?|[½¼¾⅓⅔]|\p{L}+|[,;+&\n()×*]|\.(?=\s|$)/gu;

const set = s => new Set(s.trim().split(/\s+/));
const map = o => new Map(Object.entries(o).flatMap(([v, s]) => s.trim().split(/\s+/).map(w => [w, v])));

const NUMBER = map({
  1: 'one uks uhe uht uhte один одна одно одну одного', 2: 'two couple kaks kahe kaht kahte paar paari два две двух пара пару парочка парочку', 3: 'three few kolm kolme три трех несколько', 4: 'four neli nelja четыре четырех', 5: 'five viis viie viit пять пяти',
  6: 'six kuus kuue kuut шесть шести', 7: 'seven seitse seitsme семь семи', 8: 'eight kaheksa восемь восьми', 9: 'nine uheksa девять девяти', 10: 'ten kumme kumne десять десяти', 12: 'twelve dozen tosin tosina kaksteist двенадцать дюжина дюжину', 15: 'fifteen viisteist пятнадцать', 20: 'twenty kakskummend двадцать',
  0.5: 'half poolik poolikut pool poole poolt пол половина половину половинка половинку половинки', 0.25: 'quarter veerand veerandi четверть четвертинка', 1.5: 'poolteist pooleteist poolteise полтора полторы', 0.333: 'third kolmandik kolmandiku треть',
});
const MEASURE = map({
  g: 'g gr gram grams gramm grammi grammid г гр грамм грамма граммов', kg: 'kg kilo kilos kilogrammi kilogramm кг кило килограмм килограмма', ml: 'ml milliliitrit milliliiter мл миллилитров', cl: 'cl', dl: 'dl detsi detsiliitrit дл', l: 'l liter liters litre litres liiter liitrit liitri л литр литра литров',
  pc: 'pc pcs piece pieces tk tukk tukki tukid tukike tukikest шт штук штука штуки штучки', sl: 'slice slices viil viilu viilud viile viilukas viilukat loik loiku loigu loiguke кусок куска куски кусков кусочек кусочка кусочки кусочков ломтик ломтика ломтики ломтиков ломоть',
  tb: 'tbsp tbs spl spoon spoons spoonful lusikas lusikat lusikatait lusikatais ложка ложки ложку ложек', ts: 'tsp tl',
  gl: 'glass glasses pint pints klaas klaasi klaasitait klaasitais стакан стакана стаканов бокал бокала бокалов', cup: 'cup cups mug mugs tass tassi tassitait tassitais kruus kruusi чашка чашки чашку чашек кружка кружки кружку', bowl: 'bowl bowls bowlful kauss kausi kaussi kausitait kausitais kausike миска миски миску пиала',
  plate: 'plate plates plateful taldrik taldriku taldrikut taldrikutait taldrikutais тарелка тарелки тарелку тарелочка', po: 'portion portions serving servings portsjon portsjoni portsjonit ports порция порции порцию порций', can: 'can cans tin tins purk purgi purki purgitait банка банки банку банок баночка баночку',
  btl: 'bottle bottles pudel pudeli pudelit pudelitait бутылка бутылки бутылку бутылок бутылочка', hand: 'handful handfuls peotais peotait peo pihutais pihutait горсть горсти горстка горсточка', scoop: 'scoop scoops pall palli шарик шарика шариков скуп', sq: 'square squares ruut ruutu ruudud долька дольки долек квадратик квадратика',
  pack: 'pack packs packet packets bag bags pakk pakki paki pakike пачка пачки пачку упаковка упаковки упаковку пакет пакета пакетик', shot: 'shot shots pits pitsi рюмка рюмки рюмку рюмок стопка стопки стопку', wh: 'whole entire bar bars terve tervet tahvel tahvli tahvlit целая целый целую целого плитка плитки плитку',
});
const MASS = { g: 1, kg: 1000 }, VOLUME = { ml: 1, cl: 10, dl: 100, l: 1000 };
const SIZE = map({ 0.7: 'small little tiny vaike vaikese vaikest vaikesed vaikesi маленький маленькая маленькое маленькую маленькие маленьких небольшой небольшая', 1: 'medium regular normal keskmine keskmise keskmist средний средняя средние среднюю обычный', 1.35: 'big large huge suur suure suurt suured suuri большой большая большое большую большие больших крупный крупное' });
const LINK = map({ with: 'with w koos topped peale peal с со', and: 'and ja ning n и plus pluss плюс ka' });
const NOT = set('without no ilma без');
const MEAL = map({
  breakfast: 'breakfast hommikusook hommikusoogi hommikusooki hommikusoogiks hommikusoogil hommikuks hommikul hommik morning завтрак завтраке завтрака утром', lunch: 'lunch lunchtime louna lounaks lounat lounal lounasook lounasoogiks обед обеде обеда днем',
  dinner: 'dinner supper evening tonight ohtusook ohtusoogi ohtusooki ohtusoogiks ohtuks ohtul ohtu ужин ужине ужина вечером', snack: 'snack snacks vahepala vahepalaks oode oodet ooteks перекус перекуса полдник',
});
// Words that say nothing about the food.
const FILL = set(`a an the i ive im ate eat eaten eating had have having drank drink drunk today yesterday last night some my just also about around roughly approx approximately for to at as in on x х top topping toppings amount bit lot lots it its was were me we our this that there maybe probably think oh so like stuff after before from is been got made homemade day side please add log each only then really very really kcal calories
  ma mina meie soin join soon joon sain tana eile natuke natukene veidi umbes siis veel lisaks olen olid minu soonud joonud endale otsa kodus kodune tegin panin ning olla vist iga päev paev korraks
  я мы съел съела съели ел ела ели выпил выпила пил пила сегодня вчера примерно около потом еще было был была мой моя мне на в за сверху немного чуть чуточку где то домашний домашние домашняя кушал кушала поел поела`);
// Adjectives and cooking words: they help to pick a food but never name one.
const WEAK = `cooked raw boiled fried grilled baked roasted roast smoked fresh dried plain low fat free light hot cold warm sweet sour salty white black red green brown yellow frozen tinned canned mixed sliced chopped mashed unsweetened natural creamy crispy ready restaurant fast food style type usual thick thin mini strong soft hard less flavoured skinless lean breaded dry drained shelled firm salted filled filling prepared popped air sweetened sugarfree fatfree alcoholfree instant ground double high open skin powder pickled dark bitter grated clear bottled
  keedetud praetud kupsetatud toores toored suitsutatud grillitud hautatud varske kuivatatud kuiv kuum kulm soe magus hapu soolane valge must punane roheline maitsestamata kerge rasvatu rasvane paks ohuke krobe hakitud riivitud viilutatud marineeritud paneeritud kiirtoit tavaline hea maitsev kuivad toored varsked konserv pulber taidisega pudelist magustamata suhkruvaba alkoholivaba rostitud selge
  вареныи вареная вареное вареные жареныи жареная жареное жареные запеченныи запеченная запеченное сырои сырая сырое тушеныи тушеная копченыи копченая копченое свежии свежая сухои горячии холодныи белыи черныи красныи зеленыи сладкии сладкая кислыи соленыи обезжиренныи легкии домашнии готовая готовое готовыи тертыи толстыи тонкии тонкие вкусныи сухая сухие маринованная маринованныи маринованные консервированная консервированныи натуральныи двоинои порошок панировке гриле начинкои безалкогольное безалкогольныи`.split(/\s+/).filter(Boolean);
const weakSet = new Set(WEAK);
// Small words that change nothing, in what you type and in the names.
const NOISE = set('or или из для по на в во of the in on de la');

// How alike two words are, from 0 to 1. Estonian and Russian change the end of a word, so a shared beginning counts.
function alike(a, b) {
  if (a === b) return 1;
  const short = Math.min(a.length, b.length);
  if (short < 3) return 0;
  let n = 0;
  while (n < short && a[n] === b[n]) n++;
  const x = a.length - n, y = b.length - n;
  return n < 3 || x > 5 || y > 3 || n < short - 2 || n / short < 0.65 ? 0 : 1 - 0.05 * x - 0.1 * y - (n < 4 ? 0.08 : 0);
}
// Letters to change, add, drop or swap to get from one word to the other. Stops counting above max.
function typos(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let two = [], one = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(one[j] + 1, row[j - 1] + 1, one[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], two[j - 2] + 1);
    }
    if (Math.min(...row) > max) return max + 1;
    two = one; one = row;
  }
  return one[b.length];
}

/* ---------- the word list ---------- */

const weigh = w => w.length * (weakSet.has(w) ? 0.5 : 1);
const ga = w => w.length >= 5 && /[a-z]ga$/.test(w);        // Estonian "with": piimaga, moosiga

// The names a food goes by: all of them, and what stands before a comma or between brackets: "Cheburek (fried meat pie)".
function namesOf(food) {
  const full = [...(food.names ? Object.values(food.names) : [food.name, food.et]), ...(food.words ?? [])].filter(Boolean);
  return new Set(full.flatMap(x => [x, x.split(/[,(]/)[0], ...[...x.matchAll(/\(([^)]*)\)/g)].map(m => m[1])]));
}
// Every name as a list of words, and for every word the names it is in.
function makeIndex(foods) {
  const byWord = new Map();
  for (const food of foods) for (const text of namesOf(food)) {
    const words = [];
    let links = 0;
    for (const [m] of plain(text).matchAll(TOKEN)) {
      const w = m.replace(',', '.').replace(/\s/, '');
      if (LINK.has(w) || w === '&') links++;
      else if (/^\p{L}|%$/u.test(w) && !NOISE.has(w)) { words.push(w); if (ga(w)) links++; }
    }
    if (!words.length) continue;
    const name = { food, words, links, size: words.reduce((n, w) => n + weigh(w), 0) };
    for (const w of new Set(words)) { if (!byWord.has(w)) byWord.set(w, []); byWord.get(w).push(name); }
  }
  return { byWord, near: new Map(), hits: new Map() };
}
let index = null, stamp = null;
function indexFor(own) {
  const now = own.map(f => f.id + f.name).join('|');
  if (stamp !== now) { index = makeIndex([...own, ...FOODS]); stamp = now; }
  return index;
}

// The known words closest to one typed word. open: it may still be half typed.
function near(ix, w, open) {
  const key = open ? `${w}…` : w;
  if (ix.near.has(key)) return ix.near.get(key);
  const out = new Map();
  let best = 0;
  const put = (v, s) => { if (s > (out.get(v) ?? 0)) out.set(v, s); best = Math.max(best, s); };
  for (const v of ix.byWord.keys()) {
    const s = alike(w, v);
    if (s >= 0.55) put(v, s);
    if (open && w.length > 1 && v.startsWith(w)) put(v, 0.97 - Math.min(0.3, (v.length - w.length) * 0.02));
  }
  // The end of a compound says what it is: "õunapannkook" is a pancake. After that, look for typos.
  if (best < 0.75 && w.length > 6) for (const v of ix.byWord.keys()) { const at = v.length > 3 && !weakSet.has(v) ? w.lastIndexOf(v) : -1; if (at > 2 && w.length - at - v.length < 4) put(v, 0.6 + v.length * 0.01); }
  if (best < 0.7 && w.length > 3) { const max = w.length > 7 ? 2 : 1; for (const v of ix.byWord.keys()) { if (v.length < 4) continue; const d = typos(w, v, max); if (d <= max) put(v, 0.95 - d * (w.length > 7 ? 0.12 : 0.18)); } }
  ix.near.set(key, out);
  return out;
}

// The foods that fit a few words in a row, best first. Every typed word has to be in the name.
function fitting(ix, words, links = 0, open = false) {
  const key = `${words.join(' ')}|${links}|${open}`;
  if (ix.hits.has(key)) return ix.hits.get(key);
  const best = new Map();
  if (words.some(w => !weakSet.has(w))) {
    const close = words.map((w, i) => near(ix, w, open && i === words.length - 1)), seen = new Set();
    for (const v of close[0].keys()) for (const name of ix.byWord.get(v)) {
      if (seen.has(name) || (links && !name.links)) continue;
      seen.add(name);
      const free = [...name.words];
      let sum = 0, hit = 0, last = -1, ordered = true, strong = false;
      for (const map of close) {
        let at = -1, s = 0;
        free.forEach((v2, i) => { const x = v2 == null ? 0 : map.get(v2) ?? 0; if (x > s) { s = x; at = i; } });
        if (at < 0) { hit = -1; break; }
        if (!weakSet.has(free[at])) strong = true;
        sum += s; hit += weigh(free[at]);
        if (at < last) ordered = false;
        last = at; free[at] = null;
      }
      if (hit < 0 || !strong) continue;
      const exact = sum === words.length && hit === name.size && name.links === links;
      const score = (sum / words.length) * (0.55 + 0.45 * hit / name.size) * (name.links > links ? 0.94 : 1) + (exact ? 0.05 : 0) - (ordered ? 0 : 0.03) + (name.food.top ? 0.04 : 0) + (name.food.group === 'own' ? 0.05 : 0);
      if (score > (best.get(name.food)?.score ?? 0)) best.set(name.food, { food: name.food, name, score });
    }
  }
  const list = [...best.values()].sort((a, b) => b.score - a.score);
  ix.hits.set(key, list);
  return list;
}

/* ---------- a sentence ---------- */

const FRACTION = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 0.333, '⅔': 0.667 };
const clear = (ix, w) => Math.max(0, ...near(ix, w).values()) > 0.8;

// Every word with what it can be: a number, a portion, a size, a link, a meal, a filler or simply a word.
function tokens(ix, text) {
  const out = [];
  for (const [w] of plain(text).matchAll(TOKEN)) {
    if (/^[,;\n().]$/.test(w)) out.push({ kind: 'stop' });
    else if (w === '+' || w === '&') out.push({ kind: 'link', link: 'and' });
    else if (w === '×' || w === '*') out.push({ kind: 'fill', w });
    else if (/%$/.test(w)) out.push({ kind: 'percent', w: w.replace(',', '.').replace(/\s/, '') });
    else if (FRACTION[w]) out.push({ kind: 'number', v: FRACTION[w] });
    else if (/^\d/.test(w)) { const [a, b] = w.replace(',', '.').split('/').map(Number); out.push({ kind: 'number', v: b ? a / b : a }); }
    else if (LINK.has(w)) out.push({ kind: 'link', link: LINK.get(w) });
    else if (NOT.has(w)) out.push({ kind: 'not', w });
    else if (w === 'a' || w === 'an') out.push({ kind: 'number', v: 1, article: true });
    else if (NUMBER.has(w)) out.push({ kind: 'number', v: Number(NUMBER.get(w)) });
    else if (MEASURE.has(w)) out.push({ kind: 'measure', w, u: MEASURE.get(w) });
    else if (SIZE.has(w)) out.push({ kind: 'size', w, x: Number(SIZE.get(w)) });
    else if (MEAL.has(w)) out.push({ kind: 'meal', w, meal: MEAL.get(w) });
    else if (w === 'of') out.push({ kind: 'fill', w, wall: true });
    else if (FILL.has(w)) out.push({ kind: 'fill', w });
    // Endings and beginnings that carry a word: Russian "полбанана" is half a banana, Estonian "suhkruta" is without sugar.
    else if (/^пол.{4}/.test(w) && !ix.byWord.has(w) && (MEASURE.has(w.slice(3)) || clear(ix, w.slice(3)))) { const rest = w.slice(3); out.push({ kind: 'number', v: 0.5 }, MEASURE.has(rest) ? { kind: 'measure', w: rest, u: MEASURE.get(rest) } : { kind: 'word', w: rest }); }
    else if (/^[a-z]{3,}ta$/.test(w) && !ix.byWord.get(w)?.some(n => n.words[0] === w) && (clear(ix, w.slice(0, -2)) || clear(ix, `${w.slice(0, -2)}ga`))) out.push({ kind: 'not', w, done: true });
    else out.push({ kind: 'word', w, ga: ga(w) });
  }
  // A comma before nothing but a description is no new food: "chicken breast, raw".
  const adds = i => { for (let k = i + 1; k < out.length && out[k].kind !== 'stop'; k++) if (out[k].kind !== 'fill' && out[k].kind !== 'percent' && !weakSet.has(out[k].w)) return true; return false; };
  // "2 and a half": that "and" belongs to the number.
  return out.filter((x, i) => {
    if (x.kind === 'stop' && !adds(i)) return false; const [a, b] = out.slice(i + 1);
    return !(x.kind === 'link' && out[i - 1]?.kind === 'number' && ((a?.kind === 'number' && a.v < 1) || (a?.article && b?.v < 1)));
  });
}

const LOST = { word: 0.4, weak: 0.1 };                      // the price of a word that finds no food

// Splits the words into foods so that as many words as possible find a good place.
function split(ix, list) {
  const n = list.length, best = Array(n + 1).fill(0), pick = Array(n).fill(null);
  for (let i = n - 1; i >= 0; i--) {
    best[i] = best[i + 1] - (list[i].kind !== 'word' ? 0 : weakSet.has(list[i].w) ? LOST.weak : LOST.word);
    if (!['word', 'measure', 'size'].includes(list[i].kind)) continue;
    const words = [], fixed = [];
    let links = 0, real = false;
    const take = (hits, to, value) => { if (value + best[to] > best[i] + 1e-9) { best[i] = value + best[to]; pick[i] = { to, hits, words: [...words] }; } };
    for (let j = i; j < n && words.length < 6; j++) {
      const x = list[j];
      if (x.kind === 'stop' || x.kind === 'number' || x.kind === 'meal' || x.wall) break;
      if (x.kind === 'link') { links++; continue; }
      if (NOISE.has(x.w)) continue;
      // A portion, size or small word only counts when the name has exactly that word: "protein bar", "corn on the cob".
      words.push(x.w); if (x.kind === 'word') real ||= true; else fixed.push(x.w);
      if (x.ga && j > i) links++;
      if (!real) continue;
      const hits = fitting(ix, words, links).filter(h => fixed.every(w => h.name.words.some(v => v === w || near(ix, w).get(v) > 0.8)));
      if (hits[0]?.score >= 0.6) take(hits, j + 1, words.length * hits[0].score - 0.25);
      // Estonian joins words that people type apart: "maasika moos".
      if (words.length === 2 && !links && !fixed.length) { const joined = fitting(ix, [words.join('')]); if (joined[0]?.score >= 0.75) take(joined, j + 1, 2 * joined[0].score - 0.27); }
    }
  }
  const out = [];
  for (let i = 0; i < n;) {
    const p = pick[i];
    if (!p) { out.push(list[i++]); continue; }
    const last = out.at(-1);
    if (last?.kind === 'food' && last.hits[0].food === p.hits[0].food) last.words.push(...p.words);
    else out.push({ kind: 'food', hits: p.hits, words: p.words, ga: !!list[i].ga });
    i = p.to;
  }
  return out;
}

// "2", "half a", "a dozen", "2 × 330 ml", "large".
function amountOf(list) {
  const a = {};
  let article = false;
  list.forEach((x, i) => {
    if (x.kind === 'size') a.size = x.x;
    else if (x.kind === 'measure') a.u ??= x.u;
    else if (x.kind === 'number') {
      const measured = list[i + 1]?.kind === 'measure' && (MASS[list[i + 1].u] || VOLUME[list[i + 1].u]);
      if (a.n == null || article) { if (a.n == null || !x.article) a.n = x.v; article = !!x.article; }
      else if (!x.article) a.n = x.v < 1 && a.n >= 1 && !measured ? a.n + x.v : a.n * x.v;
    }
  });
  return a;
}
// One stretch of words between two links or commas. The amount stands before the food, or after it when the food comes first.
function shares(chunk) {
  const at = chunk.flatMap((x, i) => (x.kind === 'food' ? [i] : [])), first = chunk.findIndex(x => x.kind === 'number' || x.kind === 'measure');
  if (at[0] < first) return at.map((i, k) => ({ ...amountOf(chunk.slice(i + 1, at[k + 1])), ...(chunk[i - 1]?.kind === 'size' ? { size: chunk[i - 1].x } : {}) }));
  const out = at.map((i, k) => amountOf(chunk.slice(k ? at[k - 1] + 1 : 0, i))), late = amountOf(chunk.slice(at.at(-1) + 1)), end = out.at(-1);
  // "2 chocolate bars" names the portion after the food, "2 chicken breasts 300 g" the weight.
  if (end && late.u && !end.u) { end.u = late.u; if (late.n != null) end.n = late.n; }
  return out;
}

// Drinks named by their glass.
const ALONE = { pint: 'beer', pints: 'beer', shot: 'spirits', shots: 'spirits', pits: 'spirits', pitsi: 'spirits', рюмка: 'spirits', рюмки: 'spirits', рюмку: 'spirits', стопка: 'spirits', стопки: 'spirits' };

const PIECES = ['pc', 'sl', 'wh'];
// Bread, pancakes, pizza and the like: foods you count and put something on.
const breadlike = x => ['carb', 'dish', 'treat', 'own'].includes(x.food.group) && PIECES.includes(x.food.units?.[0].u) && PIECES.includes(x.u);

function measured(food, { n, u, size = 1 }, base) {
  const units = food.units ?? [{ u: 'po', g: food.g, n: 1 }], has = k => units.find(x => x.u === k), row = (x, count) => ({ food, u: x.u, n: count, one: x.g * size });
  if (MASS[u]) return { food, u: 'g', n: (n ?? 1) * MASS[u], one: 1 };
  if (VOLUME[u]) return { food, u: 'ml', n: (n ?? 1) * VOLUME[u], one: food.d ?? 1 };
  if (u) return row(has(u) ?? CLOSE[u]?.map(has).find(Boolean) ?? (ROUGH[u] ? { u, g: ROUGH[u] * (food.d ?? 1) } : units[0]), n ?? 1);
  if (n != null) {
    const pc = has('pc'), whole = has('wh');
    // A big number with nothing after it means grams: "chicken 200".
    if (n >= 15 && !(pc && pc.g * n <= 600)) return wet(food) ? { food, u: 'ml', n, one: food.d } : { food, u: 'g', n, one: 1 };
    return row(whole && !pc ? whole : pc ?? has('sl') ?? units[0], n);
  }
  if (!base) return row(units[0], units[0].n);
  // What goes on bread and pancakes follows how many there are and how big they are.
  const slice = has('sl'), count = base.n * (base.u === 'wh' ? 4 : 1), share = Math.max(0.3, Math.min(1, base.one / (base.food.group === 'carb' ? 35 : 55)));
  if (slice && food.tp >= slice.g * 0.9 && share > 0.5) return row(slice, count * Math.max(1, Math.round(food.tp / slice.g)));
  const g = food.tp * share * count;
  for (const x of ['tb', 'ts', 'sl', 'pc'].map(has).filter(Boolean)) { const k = Math.round(g / x.g * 2) / 2; if (k >= 1 && k <= 8 && Math.abs(k * x.g - g) < g * 0.12) return row(x, k); }
  return { food, u: 'g', n: Math.max(1, Math.round(g)), one: 1 };
}

// The foods in a sentence. items: [{ food, u, n, one, meal, words, sure, others }], missed: words nobody knows,
// sentence: true when it reads like something eaten, false when it is only the name of a food.
export function read(text, own = []) {
  const ix = indexFor(own), parts = split(ix, tokens(ix, text)), items = [], missed = [];
  let chunk = [], link = 'stop', meal = null, mealFirst = false, skip = false, told = false;

  const close = next => {
    const last = items.at(-1), measure = chunk.find(x => x.kind === 'measure');
    let foods = chunk.filter(x => x.kind === 'food');
    // "chicken breast, 200 g": an amount on its own belongs to the food before it. "a pint" and "2 shots" are drinks by themselves.
    if (!foods.length && last && link === 'stop' && last.amount.n == null && !last.amount.u) Object.assign(last.amount, amountOf(chunk));
    else if (!foods.length && measure && ALONE[measure.w]) { foods = [{ kind: 'food', hits: [{ food: listed(ALONE[measure.w]), score: 1 }], words: [measure.w] }]; chunk.push(foods[0]); }
    const amounts = foods.length ? shares(chunk) : [];
    foods.forEach((f, i) => { if (skip && !i) return; if (last?.hits[0].food === f.hits[0].food && amounts[i].n == null && !amounts[i].u) return; items.push({ hits: f.hits, words: f.words.join(' '), ga: f.ga, amount: amounts[i], link: i ? 'next' : link, meal }); });
    if (foods.length) skip = false;
    chunk = [];
    // A comma or "and" right after another link changes nothing: "with butter, and ham".
    if (next) link = next;
  };
  parts.forEach((x, i) => {
    if (x.kind === 'stop') close('stop');
    else if (x.kind === 'link') close(x.link);
    else if (x.kind === 'not') { if (!x.done) { close(); skip = true; } }
    else if (x.kind === 'meal') { close(); told = true; if (!items.length || mealFirst) { meal = x.meal; mealFirst = true; } else items.forEach(y => { y.meal ??= x.meal; }); }
    else if (x.kind === 'word') { if (!weakSet.has(x.w)) { if (parts[i - 1]?.lost) missed.push(`${missed.pop()} ${x.w}`); else missed.push(x.w); x.lost = true; } }
    else { if (x.kind !== 'food' && x.kind !== 'percent') told = true; if (x.kind !== 'fill') chunk.push(x); }
  });
  close();

  // Estonian puts "with" only on the last one of a list: "leib või, juustu ja singiga".
  const bare = x => x.amount.n == null && !x.amount.u, top = x => x.hits[0].food.tp > 0 && bare(x);
  items.forEach((x, i) => { x.with = x.link === 'with' || (x.ga && i > 0); });
  for (let i = items.length - 1; i > 1; i--) if (items[i].with && items[i].ga && ['and', 'stop'].includes(items[i].link) && top(items[i - 1])) Object.assign(items[i - 1], { with: true, ga: true });

  // "syrniki with sour cream, 4 pieces": the pieces are not of cream.
  items.forEach((x, i) => { const y = items[i - 1]; if (x.with && y && bare(y) && x.amount.u === 'pc' && !x.hits[0].food.units?.some(z => z.u === 'pc')) { y.amount = x.amount; x.amount = {}; } });

  let base = null, on = false;                              // on: still listing what goes on top of base
  const list = items.map(x => {
    const goes = base && (x.with || (on && top(x) && x.link !== 'next')), spread = goes && bare(x) && breadlike(base);
    // On bread, "jelly" is jam and not a dessert: of two foods that fit nearly as well, take the one that goes on top.
    const hit = (spread && x.hits.find(h => h.food.tp && h.score > x.hits[0].score - 0.1)) || x.hits[0];
    const row = { ...measured(hit.food, x.amount, spread && hit.food.tp ? base : null), meal: x.meal, words: x.words, sure: hit.score, others: x.hits.filter(h => h !== hit).slice(0, 6).map(h => h.food) };
    on = !!goes; if (!goes) base = row;
    return row;
  });
  return { items: list, missed, sentence: list.length > 1 || (list.length > 0 && told) };
}

/* ---------- search ---------- */

// Foods for what is typed so far, best first. The last word may still be half typed.
export function find(text, own = []) {
  const ix = indexFor(own), words = [];
  for (const [w] of plain(text).matchAll(TOKEN)) if (/^\p{L}|%$/u.test(w) && !LINK.has(w) && !NOISE.has(w)) words.push(w.replace(',', '.').replace(/\s/, ''));
  if (!words.length) return [];
  const open = /[\p{L}]$/u.test(text), fit = list => fitting(ix, list, 0, open && list.at(-1) === words.at(-1));
  let hits = fit(words);
  // A brand or another word the list doesn't know: leave out one word at a time.
  if (!hits.length && words.length > 1) hits = words.flatMap((_, i) => fit(words.filter((_, k) => k !== i))).sort((a, b) => b.score - a.score);
  if (hits.length) return [...new Set(hits.map(h => h.food))];
  // Only an adjective so far, like "roasted": show everything with it.
  const start = words.at(-1);
  return words.length > 1 || start.length < 3 ? [] : [...new Set([...ix.byWord].filter(([w]) => w.startsWith(start)).flatMap(([, names]) => names.map(n => n.food)))];
}
