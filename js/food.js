// The food screen: what you ate per meal, and the sheets for adding food.
import { html, useEffect, useMemo, useRef, useState } from '../vendor/preact-htm.js';
import { FOODS, GROUPS, listed } from './foods.js';
import { COUNT, amountText, find, gramsOf, read, stepAmount, unitsOf, usual } from './eat.js';
import { searchPacks, packByCode } from './packs.js';
import { ScanSheet, validCode } from './barcode.js';
import { MEALS, addDays, targetsFor, sum, byMeal, portionOf, mealForHour, isSkipped, openMeals } from './logic.js';
import { MEAL, dayWords, ideasFor } from './diet.js';
import { t, tr, fmt, unit, language, dayName, dateText } from './i18n.js';
import { useStore, get, dayOf, editDay, change, newId, now } from './store.js';
import { useUI, Sheet, Meter, Choice } from './ui.js';
import { Icon, Ring } from './graphics.js';

export { ScanSheet };

// Whole sentences for each meal, because other languages change the word: "breakfast", "to breakfast".
const SHORT = { breakfast: () => t`Breakfast##short`, lunch: () => t`Lunch##short`, snack: () => t`Snacks##short`, dinner: () => t`Dinner##short` };
const ADD_TO = { breakfast: () => t`Add to breakfast`, lunch: () => t`Add to lunch`, snack: () => t`Add to snacks`, dinner: () => t`Add to dinner` };

const SKIP = { breakfast: () => t`I didn't eat breakfast`, lunch: () => t`I didn't eat lunch`, snack: () => t`I had no snacks`, dinner: () => t`I didn't eat dinner` };
const CLEAR = { breakfast: () => t`Clear breakfast`, lunch: () => t`Clear lunch`, snack: () => t`Clear snacks`, dinner: () => t`Clear dinner` };

const findFood = (s, id) => s.foods.find(f => f.id === id) ?? listed(id);
export const foodName = f => f.names?.[language()] ?? f.name;
// Logged food keeps the name it had, but shows today's name in today's language if the food is still in the list.
const nameOf = (s, x) => { const f = x.food && findFood(s, x.food); return f ? foodName(f) : tr(x.name); };
const brief = name => name.split(', ')[0];

// A line is a food with an amount: { food, u, n, one }, with one the grams in one of the unit u. An entry is what gets saved for the day.
const kcalOf = x => portionOf(x.food, gramsOf(x));
const entry = (x, meal) => ({ id: newId(), food: x.food.id, name: x.food.name, meal, g: gramsOf(x), u: x.u, n: x.n, ...kcalOf(x) });
const inGrams = (food, g) => ({ food, u: 'g', n: g, one: 1 });
function lineOf(food, x) {
  if (!x?.g) return usual(food);
  return x.u && x.n ? { food, u: x.u, n: x.n, one: x.g / x.n } : inGrams(food, x.g);
}
const eatenText = (s, x) => (x.g ? amountText(lineOf(findFood(s, x.food) ?? {}, x)) : '');
// A food found online joins your own foods when you first eat it, so it works without internet from then on.
const keep = f => { if (f.pack && !get().foods.some(x => x.id === f.id)) change(s => { s.foods.unshift(f); }); };
// Food in a meal means you didn't skip it after all.
const eat = (d, meal) => { if (d.skip) d.skip = d.skip.filter(m => m !== meal); };
const addEntries = (date, list) => editDay(date, d => { d.food = [...(d.food ?? []), ...list]; list.forEach(x => eat(d, x.meal)); });
const removeEntries = (date, ids) => editDay(date, d => { d.food = d.food.filter(x => !ids.includes(x.id)); });
// Leaves a meal empty on purpose: what was in it goes, and it counts as nothing eaten.
function emptyMeal(ui, date, m) {
  const gone = (dayOf(date).food ?? []).filter(x => x.meal === m);
  editDay(date, d => { d.food = (d.food ?? []).filter(x => x.meal !== m); d.skip = [...(d.skip ?? []).filter(x => x !== m), m]; });
  ui.toast(t`${MEAL[m]()}: 0 kcal`, () => (gone.length ? addEntries(date, gone) : editDay(date, d => eat(d, m))));
}
const addAll = (ui, date, items, name) => { const ids = items.map(x => x.id); addEntries(date, items); ui.toast(t`${name}: added`, () => removeEntries(date, ids)); };

// Foods used most in the last three weeks come first, each with the amount used last time.
function recentFoods(s, date) {
  const seen = new Map();
  for (let i = 0; i < 21; i++) for (const x of dayOf(addDays(date, -i), s).food ?? []) {
    if (!x.food) continue;
    const r = seen.get(x.food) ?? { times: 0, last: x };
    r.times++; seen.set(x.food, r);
  }
  return [...seen].map(([id, r]) => ({ f: findFood(s, id), ...r })).filter(x => x.f)
    .sort((a, b) => b.times - a.times || b.last.kcal - a.last.kcal).slice(0, 25);
}

// Looks like a field, opens the sheet where you type.
export function AskFood({ date, meal }) {
  const ui = useUI();
  return html`<button class="find ask-food" onClick=${() => ui.open('addFood', { date, meal: meal ?? mealForHour(now().getHours()) })}><${Icon} name="search"/><span>${t`What did you eat?`}</span></button>`;
}

// How the day is going, or how it went. With ideas on the same page it says what happened to them too.
export function DayWords({ s, date, today, ideas }) {
  const w = dayWords(s, date, today), easy = targetsFor(s, date).easy, H = ideas ? 'h2' : 'h3';
  return html`${w && html`<div class=${`words ${w.tone}`}><${H}><${Icon} name=${w.tone === 'good' ? 'check' : 'info'}/>${w.title}<//><p>${w.text}${ideas && w.ideas ? ` ${w.ideas}` : ''}</p></div>`}
    ${easy && html`<p class="note">${t`It's your easy week, so the target is ${easy} kcal higher.`}</p>`}`;
}

// One meal. What you ate, or ideas as long as it is open, or nothing when you left it empty.
function Meal({ s, date, m, list, before, isToday, first }) {
  const ui = useUI(), day = dayOf(date, s), none = isSkipped(day, m), name = MEAL[m]();
  const ideas = () => html`<div class="ideas">${first && html`<p class="note">${t`Ideas. They only count once you add them.`}</p>`}<ul>
      ${before.length > 0 && html`<li><button class="row" onClick=${() => addAll(ui, date, before.map(x => ({ ...x, id: newId() })), t`Same as the day before`)}><span class="grow"><b>${isToday ? t`Same as yesterday` : t`Same as the day before`}</b><small>${unit(sum(before).kcal, 'kcal')}: ${before.map(x => brief(nameOf(s, x))).join(', ')}</small></span><${Icon} name="plus"/></button></li>`}
      ${ideasFor(s, date, m).list.map(p => html`<li key=${p.name}><button class="row" onClick=${() => addAll(ui, date, p.items.map(([id, g]) => entry(inGrams(listed(id), g), m)), tr(p.name))}><span class="grow"><b>${tr(p.name)}</b><small>${t`${p.all.kcal} kcal, ${Math.round(p.all.p)} g protein`}</small></span><${Icon} name="plus"/></button></li>`)}
      <li><button class="row slim quiet" onClick=${() => emptyMeal(ui, date, m)}><${Icon} name="none"/><span class="grow">${SKIP[m]()}</span></button></li></ul></div>`;
  return html`<section class="meal" aria-label=${name}>
    <div class="section-head"><h2>${name}</h2>${(list.length > 0 || none) && html`<span class="num">${unit(sum(list).kcal, 'kcal')}</span>`}
      <button class="icon-btn solid" aria-label=${ADD_TO[m]()} onClick=${() => ui.open('addFood', { date, meal: m })}><${Icon} name="plus"/></button></div>
    ${list.length > 0 ? html`<ul class="group items">${list.map(x => html`<li key=${x.id}><button class="row slim" onClick=${() => ui.open('amount', { date, meal: m, item: x })}>
        <span class="grow">${nameOf(s, x)}<small>${eatenText(s, x)}</small></span><span class="num">${fmt(x.kcal)}</span></button></li>`)}
        <li><button class="row slim quiet" onClick=${() => emptyMeal(ui, date, m)}><${Icon} name="trash"/><span class="grow">${CLEAR[m]()}</span></button></li></ul>`
      : none ? html`<div class="ideas bare"><p>${t`Nothing eaten`}</p><button class="text-btn" onClick=${() => editDay(date, d => eat(d, m))}>${t`Show ideas`}</button></div>` : ideas()}
  </section>`;
}

// at: the day to open, when you come from another page.
export function Food({ at }) {
  const ui = useUI(), s = useStore();
  const [date, setDate] = useState(at ?? ui.date);
  const day = dayOf(date), list = day.food ?? [], target = targetsFor(s, date), eaten = sum(list), meals = byMeal(list), left = target.kcal - eaten.kcal, open = openMeals(day);
  const before = byMeal(dayOf(addDays(date, -1)).food ?? []), isToday = date === ui.date;

  return html`
    <div class="page-head day-nav"><button class="icon-btn solid" aria-label=${t`Day before`} onClick=${() => setDate(addDays(date, -1))}><${Icon} name="left"/></button>
      <div><h1>${isToday ? t`Today` : dayName(date)}</h1><p>${dateText(date)}</p></div>
      <button class="icon-btn solid" aria-label=${t`Day after`} disabled=${isToday} onClick=${() => setDate(addDays(date, 1))}><${Icon} name="right"/></button></div>
    <${AskFood} date=${date} meal=${isToday ? null : open[0] ?? 'snack'}/>
    <section class="panel food-card">
      <${Ring} share=${eaten.kcal / target.kcal}><b class="num">${fmt(Math.abs(left))}</b><small>${left < 0 ? t`kcal over` : t`kcal left`}</small><//>
      <div class="meters"><${Meter} name=${t`Protein`} value=${eaten.p} target=${target.p} main/><${Meter} name=${t`Carbs`} value=${eaten.c} target=${target.c}/><${Meter} name=${t`Fat`} value=${eaten.f} target=${target.f}/></div>
      <${DayWords} s=${s} date=${date} today=${ui.date} ideas/>
    </section>
    ${MEALS.map(m => html`<${Meal} key=${`${date} ${m}`} s=${s} date=${date} m=${m} list=${meals[m]} before=${before[m]} isToday=${isToday} first=${open[0] === m}/>`)}`;
}

/* ---------- adding food ---------- */

// What is left of today's food after adding this much.
function LeftText({ s, date, more, minus = 0 }) {
  const target = targetsFor(s, date), eaten = sum(dayOf(date, s).food ?? []), kcal = target.kcal - eaten.kcal - more.kcal + minus, p = Math.round(target.p - eaten.p - more.p);
  return html`<p class="note left">${kcal < 0 ? t`That puts you ${-kcal} kcal over today's target.` : p > 0 ? t`Leaves ${kcal} kcal and ${p} g of protein for today.` : t`Leaves ${kcal} kcal for today.`}</p>`;
}

export function AddFoodSheet({ date, meal, onClose }) {
  const ui = useUI(), s = useStore(), box = useRef(null);
  const [q, setQ] = useState(''), [to, setTo] = useState(meal), [mine, setMine] = useState({}), [group, setGroup] = useState(null), [packs, setPacks] = useState(null);
  const recent = useMemo(() => recentFoods(s, date), [date]), last = f => recent.find(r => r.f.id === f.id)?.last;
  const heard = useMemo(() => read(q, s.foods), [q, s.foods.length]);
  // mine: the lines you changed by hand, until you type again.
  const lines = heard.items.map((x, i) => ({ ...x, ...mine[i] })), some = lines.filter(x => x.n > 0), total = sum(some.map(kcalOf));
  const type = text => { setQ(text); setMine({}); setPacks(null); };
  useEffect(() => { const b = box.current; if (b) { b.style.height = ''; b.style.height = `${b.scrollHeight}px`; } }, [q]);

  const add = () => { addAll(ui, date, some.map(x => entry(x, x.meal ?? to)), some.length === 1 ? brief(foodName(some[0].food)) : t`${some.length} foods`); onClose(); };
  const quick = x => { keep(x.food); addAll(ui, date, [entry(x, to)], brief(foodName(x.food))); };
  const open = (f, x = lineOf(f, last(f))) => ui.stack('amount', { date, meal: to, line: x, onAdded: onClose });
  const newFood = props => ui.stack('newFood', { date, meal: to, onAdded: onClose, ...props });

  // Packaged foods, looked up online by name or by the number under the bars.
  const online = async (text, code = validCode(text.trim()) ? text.trim() : null) => {
    const mineAlready = code && s.foods.find(f => f.id === `off-${code}`);
    if (mineAlready) { open(mineAlready); return; }
    setPacks('busy');
    try {
      if (!code) { setPacks(await searchPacks(text)); return; }
      const hit = await packByCode(code);
      setPacks(null);
      if (hit?.food) open(hit.food); else newFood({ name: hit?.name ?? '', code, why: hit ? t`This food is in the database, but its numbers are missing or wrong. Copy them from the pack.` : t`This barcode isn't in the database yet. Copy the numbers from the pack once, and Vorm will know it next time.` });
    } catch { setPacks('error'); }
  };
  const Packs = ({ text }) => (packs === 'busy' ? html`<p class="note mid">${t`Searching`}…</p>` : packs === 'error' ? html`<p class="note error" role="alert">${t`The online database isn't answering. Check your internet connection, or add the food yourself.`}</p>`
    : Array.isArray(packs) ? html`<h3>${t`Packaged foods`}</h3>${packs.length ? html`<ul class="group items">${packs.map(f => html`<${Row} key=${f.id} f=${f}/>`)}</ul><p class="note">${t`From Open Food Facts, filled in by volunteers. Compare the numbers with your pack.`}</p>` : html`<p class="empty">${t`Nothing found online either.`}</p>`}`
    : html`<button class="btn quiet online" onClick=${() => online(text)}><${Icon} name="globe"/>${validCode(text.trim()) ? t`Look up this barcode` : t`Search packaged foods online`}</button>`);
  const Row = ({ f }) => { const x = lineOf(f, last(f)); return html`<li class="with-plus"><button class="row" onClick=${() => open(f, x)}><span class="grow">${foodName(f)}<small>${amountText(x)}</small></span><span class="num">${fmt(kcalOf(x).kcal)}<small class="in"> ${tr('kcal')}</small></span></button><button class="icon-btn" aria-label=${t`Add ${brief(foodName(f))}`} onClick=${() => quick(x)}><${Icon} name="plus"/></button></li>`; };
  const Missed = () => heard.missed.length > 0 && html`<div class="between missed"><p class="note">${t`Not in the list: ${heard.missed.join(', ')}.`}</p><button class="text-btn" onClick=${() => newFood({ name: heard.missed[0] })}>${t`Add it`}</button></div><${Packs} text=${heard.missed[0]}/>`;
  const found = q.trim() && !heard.sentence ? find(q, s.foods).slice(0, 60) : null;

  return html`<${Sheet} title=${ADD_TO[to]()} tall steady onClose=${onClose} foot=${heard.sentence && some.length > 0 && html`<button class="btn" onClick=${add}>${some.some(x => x.meal && x.meal !== to) ? t`Add all` : ADD_TO[to]()}</button>`}>
    <label class="find" for="food-search"><${Icon} name="search"/><textarea id="food-search" ref=${box} rows="1" aria-label=${t`Search, or write what you ate`} placeholder=${t`Search, or write what you ate`} autocomplete="off" autocorrect="off" enterkeyhint="done" value=${q} onInput=${e => type(e.target.value)} onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } }}/>
      ${q ? html`<button class="icon-btn" aria-label=${t`Clear`} onClick=${() => { type(''); box.current?.focus(); }}><${Icon} name="close"/></button>` : html`<button class="icon-btn" aria-label=${t`Scan a barcode`} onClick=${() => ui.stack('scan', { onCode: code => online('', code) })}><${Icon} name="barcode"/></button>`}</label>
    <${Choice} label=${t`Meal`} value=${to} options=${MEALS.map(m => [m, SHORT[m]()])} onPick=${setTo}/>
    ${heard.sentence ? html`<section class="panel heard" aria-live="polite">
        <ul>${lines.map((x, i) => { const set = y => setMine(o => ({ ...o, [i]: { ...o[i], ...y } })); return html`<li key=${i} class=${x.n > 0 ? '' : 'off'}>
          <button class="grow" onClick=${() => ui.stack('amount', { date, meal: to, line: x, others: x.others, onLine: set })}><b>${foodName(x.food)}</b><small>${x.n > 0 ? `${amountText(x)}, ${unit(kcalOf(x).kcal, 'kcal')}` : t`Not counted`}${x.meal && x.meal !== to ? `, ${MEAL[x.meal]().toLowerCase()}` : ''}</small></button>
          <button class="icon-btn solid" aria-label=${t`Less`} disabled=${!x.n} onClick=${() => set({ n: stepAmount(x, -1).n })}><${Icon} name="minus"/></button><button class="icon-btn solid" aria-label=${t`More`} onClick=${() => set({ n: stepAmount(x, 1).n })}><${Icon} name="plus"/></button></li>`; })}</ul>
        <p class="total"><b class="num">${fmt(total.kcal)}</b> ${tr('kcal')}<span>${t`${Math.round(total.p)} g protein, ${Math.round(total.c)} g carbs, ${Math.round(total.f)} g fat`}</span></p>
        <${LeftText} s=${s} date=${date} more=${total}/>
      </section>
      <${Missed}/>
      <p class="note">${t`Tap a food to change it or its amount.`}</p>`
    : found ? html`${found.length > 0 ? html`<ul class="group items">${found.map(f => html`<${Row} key=${f.id} f=${f}/>`)}</ul>` : html`<p class="empty">${validCode(q.trim()) ? '' : t`Nothing called “${q}” in the list.`}</p>`}
        <${Packs} text=${q}/>
        <div class="pair"><button class="btn quiet small" onClick=${() => newFood({ name: validCode(q.trim()) ? '' : q })}>${t`New food`}</button><button class="btn quiet small" onClick=${() => ui.stack('quickAdd', { date, meal: to, onAdded: onClose })}>${t`Just calories`}</button></div>`
    : html`${packs && html`<${Packs} text=""/>`}<p class="note say">${t`Write it the way you would say it: “4 pancakes with strawberry jam”. Vorm works out the rest.`}</p>
      <div class="pair"><button class="btn quiet small" onClick=${() => newFood({})}>${t`New food`}</button><button class="btn quiet small" onClick=${() => ui.stack('quickAdd', { date, meal: to, onAdded: onClose })}>${t`Just calories`}</button></div>
      ${recent.length > 0 && html`<h3>${t`What you often eat`}</h3><ul class="group items">${recent.slice(0, 12).map(r => html`<${Row} key=${r.f.id} f=${r.f}/>`)}</ul>`}
      <h3>${t`All foods`}</h3>
      ${Object.entries(GROUPS).filter(([g]) => g !== 'own' || s.foods.length).map(([g, name]) => html`<section key=${g} class="fold"><button aria-expanded=${group === g} onClick=${() => setGroup(group === g ? null : g)}><span class="grow">${tr(name)}</span><span class="soft num">${g === 'own' ? s.foods.length : FOODS.filter(f => f.group === g).length}</span><${Icon} name="down"/></button>
        ${group === g && html`<ul class="group items">${(g === 'own' ? s.foods : FOODS.filter(f => f.group === g).sort((a, b) => foodName(a).localeCompare(foodName(b), language()))).map(f => html`<${Row} key=${f.id} f=${f}/>`)}</ul>`}</section>`)}`}
  <//>`;
}

/* ---------- how much ---------- */

// Three ways in: a food you picked (line), a line of your sentence (line and onLine), or something already logged (item).
export function AmountSheet({ date, meal, line, others, onLine, item, onAdded, onClose }) {
  const ui = useUI(), s = useStore(), known = item?.food ? findFood(s, item.food) : null;
  const [x, setX] = useState(line ?? (known ? lineOf(known, item) : null)), [to, setTo] = useState(meal);
  const f = x?.food, name = f ? foodName(f) : nameOf(s, item), p = f ? kcalOf(x) : item, small = x?.u === 'g' || x?.u === 'ml';
  const save = () => {
    if (onLine) onLine({ food: x.food, u: x.u, n: x.n, one: x.one });
    else if (item) editDay(date, d => { const y = d.food.find(z => z.id === item.id); if (y) Object.assign(y, { meal: to }, f ? { g: gramsOf(x), u: x.u, n: x.n, ...p } : {}); eat(d, to); });
    else { keep(f); addAll(ui, date, [entry(x, to)], brief(name)); onAdded?.(); }
    onClose();
  };
  const remove = () => { const old = structuredClone(item); removeEntries(date, [item.id]); onClose(); ui.toast(t`${brief(name)}: removed`, () => addEntries(date, [old])); };
  const drop = () => { const old = structuredClone(f); change(y => { y.foods = y.foods.filter(z => z.id !== f.id); }); onClose(); ui.toast(t`${old.name}: removed`, () => change(y => { y.foods.unshift(old); })); };
  // The same amount in another unit, to the nearest half.
  const pick = u => { const to2 = unitsOf(f).find(z => z.u === u), g = gramsOf(x); setX({ food: f, u, one: to2.g, n: u === 'g' ? g : u === 'ml' ? Math.round(g / to2.g) : Math.max(0.5, Math.round(g / to2.g * 2) / 2) }); };
  return html`<${Sheet} title=${name} onClose=${onClose}>
    ${f && html`<div class="dialer"><button class="icon-btn solid big" aria-label=${t`Less`} disabled=${stepAmount(x, -1).n <= 0} onClick=${() => setX(stepAmount(x, -1))}><${Icon} name="minus"/></button>
        <button class="dial-val" aria-label=${t`${COUNT[x.u](x.n)}, type a number`} onClick=${() => ui.stack('number', { title: t`Amount`, value: Math.round(x.n * 100) / 100, unit: small ? tr(x.u) : '', whole: small, min: small ? 1 : 0.1, max: small ? 5000 : 200, onSave: n => setX(o => ({ ...o, n })) })}><b>${fmt(x.n)}</b>${small ? ` ${tr(x.u)}` : html`<small>${amountText(x)}</small>`}</button>
        <button class="icon-btn solid big" aria-label=${t`More`} onClick=${() => setX(stepAmount(x, 1))}><${Icon} name="plus"/></button></div>
      <${Choice} wrap label=${t`Unit`} value=${x.u} options=${unitsOf(f).map(z => [z.u, z.u === 'g' ? t`grams` : z.u === 'ml' ? t`millilitres` : amountText({ food: f, u: z.u, n: 1, one: z.g })])} onPick=${pick}/>`}
    <div class="tiles four"><div><small>${t`Calories`}</small><b>${fmt(p.kcal)}</b></div><div><small>${t`Protein`}</small><b>${unit(p.p, 'g', 0)}</b></div><div><small>${t`Carbs##short`}</small><b>${unit(p.c, 'g', 0)}</b></div><div><small>${t`Fat`}</small><b>${unit(p.f, 'g', 0)}</b></div></div>
    ${f && !onLine && html`<${LeftText} s=${s} date=${date} more=${{ kcal: p.kcal - (item?.kcal ?? 0), p: p.p - (item?.p ?? 0) }}/>`}
    ${f?.typed && html`<p class="note">${f.pack ? t`From Open Food Facts, filled in by volunteers. Compare the numbers with your pack.` : t`These are typical values. Compare them with your pack.`}</p>`}
    ${others?.length > 0 && html`<h3>${t`Or did you mean`}</h3><ul class="group items">${others.map(o => html`<li key=${o.id}><button class="row slim" onClick=${() => { const [first] = unitsOf(o), same = unitsOf(o).find(z => z.u === x.u); setX(same ? { food: o, u: x.u, n: x.n, one: same.g } : { food: o, u: first.u, n: first.n, one: first.g }); }}><span class="grow">${foodName(o)}</span><span class="num soft">${t`${o.kcal} kcal in 100 g`}</span></button></li>`)}</ul>`}
    ${!onLine && html`<${Choice} label=${t`Meal`} value=${to} options=${MEALS.map(m => [m, SHORT[m]()])} onPick=${setTo}/>`}
    <div class="pair">${item && html`<button class="btn quiet" onClick=${remove}>${t`Remove`}</button>`}<button class="btn" onClick=${save}>${onLine ? t`Done##button` : item ? t`Save` : ADD_TO[to]()}</button></div>
    ${f?.group === 'own' && !item && !onLine && s.foods.includes(f) && html`<div class="between"><button class="text-btn" onClick=${() => { onClose(); ui.stack('newFood', { date, meal: to, food: f, onAdded }); }}>${t`Edit this food`}</button><button class="text-btn danger" onClick=${drop}>${t`Delete it`}</button></div>`}
  <//>`;
}

/* ---------- your own foods ---------- */

const num = v => Number(String(v).replace(',', '.').trim());
const Field = ({ id, label, unit: u, value, onInput, text }) => html`<label class="field" for=${id}><span>${label}</span><span class="with-unit"><input id=${id} type="text" inputmode=${text ? 'text' : 'decimal'} autocomplete="off" value=${value} onInput=${e => onInput(e.target.value)}/>${u && html`<em>${tr(u)}</em>`}</span></label>`;

export function NewFoodSheet({ date, meal, name = '', code, why, food: old, onAdded, onClose }) {
  const ui = useUI();
  const [v, setV] = useState(old ? { name: old.name, kcal: old.kcal, p: old.p, c: old.c, f: old.f, g: old.g } : { name, kcal: '', p: '', c: '', f: '', g: '' });
  const [error, setError] = useState('');
  const set = k => x => { setError(''); setV(o => ({ ...o, [k]: x })); };
  const save = () => {
    const n = { kcal: num(v.kcal), p: num(v.p || 0), c: num(v.c || 0), f: num(v.f || 0), g: num(v.g || 100) };
    if (!v.name.trim()) return setError(t`Give the food a name.`);
    if (v.kcal === '' || Object.values(n).some(x => Number.isNaN(x) || x < 0) || n.kcal > 900 || n.g <= 0) return setError(t`Check the numbers. 100 g of food has between 0 and 900 kcal.`);
    if (n.p + n.c + n.f > 101) return setError(t`Protein, carbs and fat add up to more than 100 g. Check the pack.`);
    const food = { id: old?.id ?? (code ? `off-${code}` : `own-${newId()}`), name: v.name.trim(), group: 'own', ...n };
    change(s => { if (old) s.foods = s.foods.map(x => (x.id === old.id ? food : x)); else s.foods.unshift(food); });
    onClose(); ui.stack('amount', { date, meal, line: usual(food), onAdded });
  };
  return html`<${Sheet} title=${old ? t`Edit this food` : t`New food`} tall onClose=${onClose} foot=${html`<button class="btn" onClick=${save}>${t`Save and choose the amount`}</button>`}>
    <p class="note">${why ?? t`Copy the “per 100 g” numbers from the pack.`}</p>
    <div><${Field} id="nf-name" label=${t`Name##food`} text value=${v.name} onInput=${set('name')}/>
    <${Field} id="nf-kcal" label=${t`Calories`} unit="kcal" value=${v.kcal} onInput=${set('kcal')}/>
    <${Field} id="nf-p" label=${t`Protein`} unit="g" value=${v.p} onInput=${set('p')}/>
    <${Field} id="nf-c" label=${t`Carbs`} unit="g" value=${v.c} onInput=${set('c')}/>
    <${Field} id="nf-f" label=${t`Fat`} unit="g" value=${v.f} onInput=${set('f')}/>
    <${Field} id="nf-g" label=${t`Your usual portion`} unit="g" value=${v.g} onInput=${set('g')}/></div>
    ${error && html`<p class="note error" role="alert">${error}</p>`}
  <//>`;
}

export function QuickAddSheet({ date, meal, onAdded, onClose }) {
  const ui = useUI();
  const [v, setV] = useState({ name: '', kcal: '', p: '' });
  const [error, setError] = useState('');
  const set = k => x => { setError(''); setV(o => ({ ...o, [k]: x })); };
  const save = () => {
    const kcal = num(v.kcal), p = num(v.p || 0);
    if (v.kcal === '' || Number.isNaN(kcal) || kcal <= 0 || kcal > 5000 || Number.isNaN(p) || p < 0) return setError(t`Enter the calories, from 1 to 5,000.`);
    const e = { id: newId(), food: null, name: v.name.trim() || 'Quick entry', meal, g: null, kcal: Math.round(kcal), p, f: 0, c: 0 };
    addAll(ui, date, [e], tr(e.name)); onClose(); onAdded?.();
  };
  return html`<${Sheet} title=${t`Just calories`} tall onClose=${onClose} foot=${html`<button class="btn" onClick=${save}>${ADD_TO[meal]()}</button>`}>
    <p class="note">${t`For when you eat out and a rough guess is enough.`}</p>
    <div><${Field} id="qa-name" label=${t`What was it?`} text value=${v.name} onInput=${set('name')}/>
    <${Field} id="qa-kcal" label=${t`Calories`} unit="kcal" value=${v.kcal} onInput=${set('kcal')}/>
    <${Field} id="qa-p" label=${t`Protein, if you know it`} unit="g" value=${v.p} onInput=${set('p')}/></div>
    ${error && html`<p class="note error" role="alert">${error}</p>`}
  <//>`;
}
