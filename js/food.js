import { html, useMemo, useState } from '../vendor/preact-htm.js';
import { FOODS, GROUPS } from './foods.js';
import { MEALS, MEAL_NAMES, PLAN_MEALS } from './plan.js';
import { addDays, dayName, dateText, targetsFor, sum, byMeal, portionOf, searchFoods, fmt } from './logic.js';
import { useStore, dayOf, editDay, change, get, newId, today } from './store.js';
import { useUI, Sheet, Meter } from './ui.js';
import { Icon, Ring } from './graphics.js';

export const allFoods = s => [...s.foods, ...FOODS];
const findFood = (s, id) => allFoods(s).find(f => f.id === id);
const entry = (food, g, meal) => ({ id: newId(), food: food.id, name: food.name, meal, g, ...portionOf(food, g) });
const addEntries = (date, list) => editDay(date, d => { d.food = [...(d.food ?? []), ...list]; });
const removeEntries = (date, ids) => editDay(date, d => { d.food = d.food.filter(x => !ids.includes(x.id)); });

// Foods used most in the last three weeks come first, each with the amount used last time.
function recentFoods(s, date) {
  const seen = new Map();
  for (let i = 0; i < 21; i++) for (const x of dayOf(addDays(date, -i), s).food ?? []) {
    if (!x.food) continue;
    const r = seen.get(x.food) ?? { n: 0, g: x.g };
    r.n++; seen.set(x.food, r);
  }
  return [...seen].map(([id, r]) => ({ f: findFood(s, id), ...r })).filter(x => x.f)
    .sort((a, b) => b.n - a.n || b.f.kcal * b.g - a.f.kcal * a.g).slice(0, 25);
}

export function Food() {
  const ui = useUI(), s = useStore();
  const [date, setDate] = useState(ui.date);
  const day = dayOf(date), list = day.food ?? [], target = targetsFor(s.settings, date);
  const eaten = sum(list), meals = byMeal(list), left = target.kcal - eaten.kcal;
  const perMeal = Object.fromEntries(MEALS.map(m => [m, sum(meals[m]).kcal]));
  const before = byMeal(dayOf(addDays(date, -1)).food ?? []);
  const isToday = date === ui.date;
  const add = (items, name) => { const ids = items.map(x => x.id); addEntries(date, items); ui.toast(`${name} added`, () => removeEntries(date, ids)); };
  const lineOf = t => `${fmt(t.kcal)} kcal, ${fmt(Math.round(t.p))} g protein`;

  return html`
    <div class="page-head day-nav"><button class="icon-btn solid" aria-label="Day before" onClick=${() => setDate(addDays(date, -1))}><${Icon} name="left"/></button>
      <div><h1>${isToday ? 'Today' : dayName(date)}</h1><p>${dateText(date)}</p></div>
      <button class="icon-btn solid" aria-label="Day after" disabled=${isToday} onClick=${() => setDate(addDays(date, 1))}><${Icon} name="right"/></button></div>
    <section class="panel food-card">
      <${Ring} share=${eaten.kcal / target.kcal}><b class="num">${fmt(Math.abs(left))}</b><small>kcal ${left < 0 ? 'over' : 'left'}</small><//>
      <div class="meters"><${Meter} name="Protein" value=${eaten.p} target=${target.p} main/><${Meter} name="Carbs" value=${eaten.c} target=${target.c}/><${Meter} name="Fat" value=${eaten.f} target=${target.f}/></div>
      <p class="note">${fmt(eaten.kcal)} of ${fmt(target.kcal)} kcal eaten${target.easy ? '. It is the easy week, so you get 500 more.' : '.'}</p>
    </section>
    ${MEALS.map(m => html`<section class="meal" key=${m}>
      <div class="section-head"><h2>${MEAL_NAMES[m]}</h2>${perMeal[m] > 0 && html`<span class="num">${fmt(perMeal[m])} kcal</span>`}
        <button class="icon-btn solid" aria-label=${`Add to ${MEAL_NAMES[m].toLowerCase()}`} onClick=${() => ui.open('addFood', { date, meal: m })}><${Icon} name="plus"/></button></div>
      ${meals[m].length > 0 ? html`<ul class="group items">${meals[m].map(x => html`<li key=${x.id}><button class="row slim" onClick=${() => ui.open('amount', { date, meal: m, item: x })}>
          <span class="grow">${x.name}${x.g ? html` <small class="in">${fmt(x.g)} g</small>` : ''}</span><span class="num">${fmt(x.kcal)}</span></button></li>`)}</ul>`
      : html`<ul class="group ideas">
          ${before[m].length > 0 && html`<li><button class="row" onClick=${() => add(before[m].map(x => ({ ...x, id: newId() })), 'Same as the day before')}><span class="grow"><b>Same as ${isToday ? 'yesterday' : 'the day before'}</b><small>${before[m].map(x => x.name.split(',')[0]).join(', ')}</small></span><span class="num soft">${fmt(sum(before[m]).kcal)}</span></button></li>`}
          ${PLAN_MEALS[m].map(p => { const items = p.items.map(([id, g]) => entry(findFood(s, id), g, m)); return html`<li key=${p.name}><button class="row" onClick=${() => add(items, p.name)}><span class="grow"><b>${p.name}</b><small>${lineOf(sum(items))}</small></span><${Icon} name="plus"/></button></li>`; })}
        </ul>`}
    </section>`)}`;
}

/* ---------- picking a food ---------- */

export function AddFoodSheet({ date, meal, onClose }) {
  const ui = useUI(), s = useStore();
  const [q, setQ] = useState('');
  const recent = useMemo(() => recentFoods(s, date), [date]);
  const found = q.trim() ? searchFoods(allFoods(s), q).slice(0, 60) : null;
  const pick = (f, g) => ui.open('amount', { date, meal, food: f, g });
  const Row = ({ f, g }) => { const p = portionOf(f, g ?? f.g); return html`<li><button class="row" onClick=${() => pick(f, g)}><span class="grow">${f.name}<small>${g && g !== f.g ? `${fmt(g)} g, like last time` : `${f.label}, ${fmt(f.g)} g`}</small></span><span class="num">${fmt(p.kcal)}<small class="in"> kcal</small></span></button></li>`; };
  const groups = [...(s.foods.length ? ['own'] : []), ...Object.keys(GROUPS).filter(g => g !== 'own')];
  return html`<${Sheet} title=${`Add to ${MEAL_NAMES[meal].toLowerCase()}`} tall onClose=${onClose}>
    <label class="find"><${Icon} name="search"/><input id="food-search" type="search" placeholder="Search in English or Estonian" autocomplete="off" autocorrect="off" enterkeyhint="search" value=${q} onInput=${e => setQ(e.target.value)}/></label>
    <div class="pair"><button class="btn quiet small" onClick=${() => ui.open('newFood', { date, meal, name: q })}>New food</button><button class="btn quiet small" onClick=${() => ui.open('quickAdd', { date, meal })}>Just calories</button></div>
    ${found ? (found.length ? html`<ul class="group items">${found.map(f => html`<${Row} key=${f.id} f=${f} g=${recent.find(r => r.f.id === f.id)?.g}/>`)}</ul>`
      : html`<p class="empty">Nothing called "${q}". Add it with <b>New food</b>, using the numbers on the pack.</p>`)
    : html`${recent.length > 0 && html`<h3>You eat these a lot</h3><ul class="group items">${recent.slice(0, 12).map(r => html`<${Row} key=${r.f.id} f=${r.f} g=${r.g}/>`)}</ul>`}
      ${groups.map(g => html`<details key=${g} open=${g === 'own' || (!recent.length && g === 'protein')}><summary>${GROUPS[g]}<${Icon} name="down"/></summary>
        <ul class="group items">${allFoods(s).filter(f => f.group === g).map(f => html`<${Row} key=${f.id} f=${f}/>`)}</ul></details>`)}`}
  <//>`;
}

/* ---------- how much ---------- */

export function AmountSheet({ date, meal, food, g, item, onClose }) {
  const ui = useUI(), s = useStore();
  const f = food ?? (item.food ? findFood(s, item.food) : null);
  const [grams, setGrams] = useState(g ?? item?.g ?? f?.g ?? 100);
  const [to, setTo] = useState(meal);
  const p = f ? portionOf(f, grams) : item;
  const word = f?.label.replace(/^1 /, '');
  const save = () => {
    if (item) editDay(date, d => { const x = d.food.find(y => y.id === item.id); if (x) Object.assign(x, { meal: to }, f ? { g: grams, ...p } : {}); });
    else { const e = entry(f, grams, to); addEntries(date, [e]); ui.toast(`${f.name.split(',')[0]} added to ${MEAL_NAMES[to].toLowerCase()}`, () => removeEntries(date, [e.id])); }
    onClose();
  };
  const remove = () => { const old = structuredClone(item); removeEntries(date, [item.id]); onClose(); ui.toast(`${old.name.split(',')[0]} removed`, () => addEntries(date, [old])); };
  const drop = () => { const old = structuredClone(f); change(x => { x.foods = x.foods.filter(y => y.id !== f.id); }); onClose(); ui.toast(`${old.name} deleted from your foods`, () => change(x => { x.foods.unshift(old); })); };
  const chips = f ? [...new Set([f.g, ...(f.g < 100 ? [f.g * 2, f.g * 3] : [f.g / 2]), 100].map(Math.round))].sort((a, b) => a - b) : [];
  return html`<${Sheet} title=${(f ?? item).name} onClose=${onClose}>
    ${f && html`<div class="dialer"><button class="icon-btn solid big" aria-label="10 g less" onClick=${() => setGrams(x => Math.max(5, x - 10))}><${Icon} name="minus"/></button>
        <button class="dial-val" aria-label=${`${grams} grams, tap to type`} onClick=${() => ui.stack('number', { title: 'Amount', value: grams, unit: 'g', whole: true, min: 1, max: 5000, save: 'Set amount', onSave: setGrams })}><b>${fmt(grams)}</b> g</button>
        <button class="icon-btn solid big" aria-label="10 g more" onClick=${() => setGrams(x => x + 10)}><${Icon} name="plus"/></button></div>
      <div class="choice wrap" role="group" aria-label="Common amounts">${chips.map(c => html`<button key=${c} aria-pressed=${grams === c} onClick=${() => setGrams(c)}>${c === f.g ? f.label : c % f.g === 0 && f.g < 100 && c !== 100 ? `${c / f.g} × ${word}` : c * 2 === f.g ? `half: ${c} g` : `${c} g`}</button>`)}</div>`}
    <div class="tiles four"><div><small>Calories</small><b>${fmt(p.kcal)}</b></div><div><small>Protein</small><b>${fmt(p.p, 0)} g</b></div><div><small>Carbs</small><b>${fmt(p.c, 0)} g</b></div><div><small>Fat</small><b>${fmt(p.f, 0)} g</b></div></div>
    ${f?.typed && html`<p class="note">Typical label values, so check your pack.</p>`}
    <div class="choice" role="group" aria-label="Meal">${MEALS.map(m => html`<button key=${m} aria-pressed=${to === m} onClick=${() => setTo(m)}>${MEAL_NAMES[m]}</button>`)}</div>
    <div class="pair">${item && html`<button class="btn quiet" onClick=${remove}>Remove</button>`}<button class="btn" onClick=${save}>${item ? 'Save' : `Add to ${MEAL_NAMES[to].toLowerCase()}`}</button></div>
    ${f?.group === 'own' && !item && html`<div class="between"><button class="text-btn" onClick=${() => ui.open('newFood', { date, meal: to, food: f })}>Edit this food</button><button class="text-btn danger" onClick=${drop}>Delete it</button></div>`}
  <//>`;
}

/* ---------- your own foods ---------- */

const num = v => Number(String(v).replace(',', '.').trim());
const Field = ({ id, label, unit, value, onInput, text }) => html`<label class="field" for=${id}><span>${label}</span><span class="with-unit"><input id=${id} type="text" inputmode=${text ? 'text' : 'decimal'} autocomplete="off" value=${value} onInput=${e => onInput(e.target.value)}/>${unit && html`<em>${unit}</em>`}</span></label>`;

export function NewFoodSheet({ date, meal, name = '', food: old, onClose }) {
  const ui = useUI();
  const [v, setV] = useState(old ? { name: old.name, kcal: old.kcal, p: old.p, c: old.c, f: old.f, g: old.g } : { name, kcal: '', p: '', c: '', f: '', g: '' });
  const [error, setError] = useState('');
  const set = k => x => { setError(''); setV(o => ({ ...o, [k]: x })); };
  const save = () => {
    const n = { kcal: num(v.kcal), p: num(v.p || 0), c: num(v.c || 0), f: num(v.f || 0), g: num(v.g || 100) };
    if (!v.name.trim()) return setError('Give the food a name.');
    if (v.kcal === '' || Object.values(n).some(x => Number.isNaN(x) || x < 0) || n.kcal > 900 || n.g <= 0) return setError('Check the numbers. Calories per 100 g go from 0 to 900.');
    if (n.p + n.c + n.f > 101) return setError('Protein, carbs and fat add up to more than 100 g. Check the pack.');
    const food = { id: old?.id ?? `own-${newId()}`, name: v.name.trim(), et: '', group: 'own', label: 'portion', ...n };
    change(s => { if (old) s.foods = s.foods.map(x => (x.id === old.id ? food : x)); else s.foods.unshift(food); });
    ui.open('amount', { date, meal, food });
  };
  return html`<${Sheet} title=${old ? 'Edit food' : 'New food'} tall onClose=${onClose} foot=${html`<button class="btn" onClick=${save}>Save and choose amount</button>`}>
    <p class="note">Copy the "per 100 g" numbers from the pack.</p>
    <${Field} id="nf-name" label="Name" text value=${v.name} onInput=${set('name')}/>
    <${Field} id="nf-kcal" label="Calories" unit="kcal" value=${v.kcal} onInput=${set('kcal')}/>
    <${Field} id="nf-p" label="Protein" unit="g" value=${v.p} onInput=${set('p')}/>
    <${Field} id="nf-c" label="Carbs" unit="g" value=${v.c} onInput=${set('c')}/>
    <${Field} id="nf-f" label="Fat" unit="g" value=${v.f} onInput=${set('f')}/>
    <${Field} id="nf-g" label="Your usual portion" unit="g" value=${v.g} onInput=${set('g')}/>
    ${error && html`<p class="note error" role="alert">${error}</p>`}
  <//>`;
}

export function QuickAddSheet({ date, meal, onClose }) {
  const ui = useUI();
  const [v, setV] = useState({ name: '', kcal: '', p: '' });
  const [error, setError] = useState('');
  const set = k => x => { setError(''); setV(o => ({ ...o, [k]: x })); };
  const save = () => {
    const kcal = num(v.kcal), p = num(v.p || 0);
    if (v.kcal === '' || Number.isNaN(kcal) || kcal <= 0 || kcal > 5000 || Number.isNaN(p) || p < 0) return setError('Enter the calories, from 1 to 5,000.');
    const e = { id: newId(), food: null, name: v.name.trim() || 'Quick entry', meal, g: null, kcal: Math.round(kcal), p, f: 0, c: 0 };
    addEntries(date, [e]); onClose(); ui.toast(`${e.name} added`, () => removeEntries(date, [e.id]));
  };
  return html`<${Sheet} title="Just calories" tall onClose=${onClose} foot=${html`<button class="btn" onClick=${save}>Add to ${MEAL_NAMES[meal].toLowerCase()}</button>`}>
    <p class="note">For eating out, when a good guess is enough.</p>
    <${Field} id="qa-name" label="What was it?" text value=${v.name} onInput=${set('name')}/>
    <${Field} id="qa-kcal" label="Calories" unit="kcal" value=${v.kcal} onInput=${set('kcal')}/>
    <${Field} id="qa-p" label="Protein, if you know" unit="g" value=${v.p} onInput=${set('p')}/>
    ${error && html`<p class="note error" role="alert">${error}</p>`}
  <//>`;
}
