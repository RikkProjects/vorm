// The setup: a few questions that turn into a plan. The same pages open one at a time from the profile later.
import { html, useRef, useState } from '../vendor/preact-htm.js';
import { EX } from './exercises.js';
import { GEAR, GEAR_GROUPS, PRESETS, PLATES, COLOURS, DIALS, colourOf, range } from './gear.js';
import { GOALS, LEVELS, ACTIVITY, LENGTHS, COACH, makePlan, nextMix, restFor, exercisesIn, foodFor, workoutName, cardioName, minutesFor, canLose, lowestGoal } from './coach.js';
import { WISHES, WISH_GROUPS, MOST_WISHES, wishesOf } from './wishes.js';
import { stockKg, loadsFor, pairsOf } from './loads.js';
import { startOf, oneRepMax } from './strength.js';
import { addDays, monday, dayIndex, weekOf } from './logic.js';
import { LANGS, language, setLanguage, t, tr, fmt, kg as kgText, unit, dayName, dayLetter, dateText } from './i18n.js';
import { useStore, change, readBackup, replaceAll, firstMonday, bodyWeight, today, profiles, removeProfile } from './store.js';
import { useUI, Sheet, Choice, Cards, Switch, Stepper } from './ui.js';
import { Icon, GearArt, Thumb } from './graphics.js';
import { LoadedBar, PlateFace } from './bar.js';
import { PlanChoices } from './planinfo.js';
import { missing } from './why.js';

const WEEK = Array.from({ length: 7 }, (_, i) => addDays('2027-01-04', i));      // any Monday to Sunday, for day names
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Every page gets d, the answers so far, and set(fn) to change them.
const Row = ({ label, value, hint, onClick }) => html`<button class="row" onClick=${onClick}><span class="grow">${label}${hint && html`<small>${hint}</small>`}</span><span class=${`num${value ? '' : ' soft'}`}>${value || t`Add`}</span><${Icon} name="right"/></button>`;

/* ---------- the pages ---------- */

export function GoalPage({ d, set }) {
  const say = {
    lose: t`Eat less than you burn and lift heavy, so you lose fat and not muscle.`, recomp: t`Eat only a little less and do more sets. The scale moves slowly, but your body changes.`, build: t`More sets, and a little more food than you burn.`,
    strong: t`Heavy weights, few reps and long rests.`, stamina: t`Intervals and easy cardio, with enough strength training to stay strong.`, fit: t`Strength for your whole body and brisk walks, without overdoing it.`,
  };
  return html`<${Cards} label=${t`Goal`} value=${d.profile.goal} options=${Object.keys(GOALS).map(g => [g, tr(GOALS[g]), say[g]])} onPick=${g => set(x => { x.profile.goal = g; })}/>
    ${d.profile.weight && html`<${GoalWeight} d=${d} set=${set} alone/>`}`;
}

// Losing fat needs a weight to head for. It is asked once your weight and height are known.
function GoalWeight({ d, set, alone }) {
  const ui = useUI(), p = d.profile, low = p.height ? lowestGoal(p.height) : 40;
  if (p.goal !== 'lose') return null;
  if (!canLose(p)) return html`<p class="note error" role="alert">${t`You are already light for your height, so Vorm can't plan any weight loss. Choose another goal.`}</p>`;
  const row = html`<${Row} label=${t`Goal weight`} value=${p.goalWeight && kgText(p.goalWeight)} onClick=${() => ui.stack('number', { title: t`Your goal weight`, value: p.goalWeight, unit: tr('kg'), min: low, max: 300, note: p.height ? t`A healthy weight for your height starts at ${low} kg.` : '', onSave: n => set(x => { x.profile.goalWeight = n; }) })}/>`;
  return alone ? html`<div class="group">${row}</div>` : row;
}
const goalReady = ({ profile: p }) => p.goal !== 'lose' || !p.weight || (p.goalWeight && canLose(p));

// What the plan should do on top of that. Nobody has to choose anything here.
export function WishPage({ d, set }) {
  const on = wishesOf(d.profile), flip = w => set(x => { const l = wishesOf(x.profile); x.profile.wishes = l.includes(w) ? l.filter(y => y !== w) : [...l, w]; });
  const say = {
    glutes: t`Hip thrusts, lunges and leg curls on top of squats and deadlifts.`, upper: t`More presses and rows. Your legs still get enough.`, arms: t`More curls, triceps exercises and shoulder raises.`, core: t`Core exercises through the whole week.`,
    pullup: t`Pull-ups come first in the workout, and more than once a week. If you can't do one yet, you start with an easier version.`, pushup: t`More push-ups, before your arms get tired. You start with a version that suits you.`,
    bench: t`The bench press comes first, once a week heavy and once lighter.`, squat: t`Squats come first, once a week heavy and once lighter.`, dead: t`Heavy deadlifts, and a lighter version on another day.`,
    desk: t`More work for your upper back, the backs of your shoulders and your core.`, run: t`Stronger legs and calves, small jumps, and easy runs on your free days.`, jump: t`Jumps at the start of the workout, while your legs are fresh.`,
  };
  return html`<p class="note">${on.length < MOST_WISHES ? t`Pick one or two, or nothing at all. Your plan trains your whole body either way.` : t`You picked two. To choose something else, tap one of them again.`}</p>
    ${WISH_GROUPS.map(([name, list]) => html`<div class="stacked" key=${name}><p>${tr(name)}</p><${Choice} wrap label=${tr(name)} value=${on} full=${on.length >= MOST_WISHES} options=${list.map(w => [w, tr(WISHES[w])])} onPick=${flip}/>${list.filter(w => on.includes(w)).map(w => html`<p class="note" key=${w}>${say[w]}</p>`)}</div>`)}`;
}

export function YouPage({ d, set }) {
  const ui = useUI(), p = d.profile, ask = (k, title, unitName, min, max, note, whole) => ui.stack('number', { title, value: p[k], unit: tr(unitName), min, max, note, whole, onSave: n => set(x => { x.profile[k] = n; }) });
  return html`
    <div class="group"><label class="row slim" for="name"><span class="grow">${t`Name`}</span><input id="name" class="plain" type="text" maxlength="24" autocomplete="off" placeholder=${t`Optional`} value=${p.name} onInput=${e => set(x => { x.profile.name = e.target.value; })}/></label></div>
    <div class="stacked"><p>${t`Sex`}</p><${Choice} label=${t`Sex`} value=${p.sex} options=${[['m', t`Male`], ['f', t`Female`]]} onPick=${v => set(x => { x.profile.sex = v; })}/><p class="note">${t`Used for your calories, starting weights, rests and choice of exercises.`}</p></div>
    <div class="group">
      <${Row} label=${t`Age`} value=${p.age && fmt(p.age)} onClick=${() => ask('age', t`Your age`, 'years', 18, 100, t`Vorm is made for adults.`, true)}/>
      <${Row} label=${t`Height`} value=${p.height && unit(p.height, 'cm')} onClick=${() => ask('height', t`Your height`, 'cm', 120, 230)}/>
      <${Row} label=${t`Weight`} value=${p.weight && kgText(p.weight)} onClick=${() => ask('weight', t`Your weight`, 'kg', 35, 300)}/>
      ${canLose(p) && html`<${GoalWeight} d=${d} set=${set}/>`}</div>
    ${!canLose(p) && html`<${GoalWeight} d=${d} set=${set}/>`}
    <div class="stacked"><p>${t`How active are you outside training?`}</p><${Choice} wrap label=${t`How active are you outside training?`} value=${p.activity} options=${ACTIVITY.map((a, i) => [i, tr(a)])} onPick=${v => set(x => { x.profile.activity = v; })}/></div>`;
}
const youReady = d => d.profile.sex && d.profile.age && d.profile.height && d.profile.weight && goalReady(d);

const BIG = ['bench', 'squat', 'dead', 'press'];
export function LevelPage({ d, set }) {
  const ui = useUI(), { known } = d.profile;
  const say = [t`Simple exercises and light weights to learn on.`, t`You know the main exercises.`, t`You still get stronger, but slowly.`];
  return html`<${Cards} label=${t`Experience`} value=${d.profile.level} options=${LEVELS.map((l, i) => [i, tr(l), say[i]])} onPick=${v => set(x => { x.profile.level = v; })}/>
    <h3>${t`How much can you lift?`}</h3><p class="note">${t`Your best recent set of each exercise. Skip what you don't know, and Vorm starts you off light.`}</p>
    <div class="group">${BIG.map(id => html`<${Row} key=${id} label=${tr(EX[id].name)} value=${known[id] && `${kgText(known[id].kg)} × ${known[id].r}`} onClick=${() => ui.stack('known', { id, value: known[id], onSave: v => set(x => { if (v) x.profile.known[id] = v; else delete x.profile.known[id]; }) })}/>`)}</div>`;
}
export function KnownSheet({ id, value, onSave, onClose }) {
  const ui = useUI(), [kg, setKg] = useState(value?.kg ?? null), [r, setR] = useState(value?.r ?? 5), max = kg ? oneRepMax(kg, r) : 0;
  return html`<${Sheet} title=${tr(EX[id].name)} onClose=${onClose}>
    <p class="note">${t`Your best recent set with good form. Count the bar too.`}</p>
    <div class="group"><${Row} label=${t`Weight##on the bar`} value=${kg && kgText(kg)} onClick=${() => ui.stack('number', { title: tr(EX[id].name), value: kg, unit: tr('kg'), min: 5, max: 500, onSave: setKg })}/>
      <div class="row"><span class="grow">${t`Reps`}</span><${Stepper} label=${t`Reps`} value=${r} min=${1} max=${15} onChange=${setR}/></div></div>
    <p class="note mid">${max ? t`You could probably lift about ${Math.round(max)} kg once.` : '\u00a0'}</p>
    <div class="pair">${value && html`<button class="btn quiet" onClick=${() => { onSave(null); onClose(); }}>${t`Clear`}</button>`}<button class="btn" disabled=${!kg} onClick=${() => { onSave({ kg, r }); onClose(); }}>${t`Save`}</button></div>
  <//>`;
}

export function WeekPage({ d, set }) {
  const { days, minutes } = d.profile;
  const flip = i => set(x => { const l = x.profile.days; x.profile.days = l.includes(i) ? l.filter(y => y !== i) : [...l, i].sort((a, b) => a - b); });
  return html`<div class="stacked"><p>${t`Strength training days`}</p><div class="days" role="group" aria-label=${t`Strength training days`}>${WEEK.map((date, i) => html`<button key=${i} aria-pressed=${days.includes(i)} aria-label=${dayName(date)} onClick=${() => flip(i)}>${dayLetter(date)}</button>`)}</div>
      <p class=${`note${days.length < 2 || days.length > 6 ? ' error' : ''}`}>${days.length < 2 ? t`Choose at least two days.` : days.length > 6 ? t`Keep at least one day free.` : d.profile.level === 0 && days.length > 4 ? t`In your first months, three or four days are enough.` : d.profile.goal === 'stamina' && days.length > 4 ? t`Your goal needs cardio as well. Four days or fewer leave room for it.` : t`${days.length} days a week. Leave a rest day between them when you can.`}</p></div>
    <div class="stacked"><p>${t`Minutes per workout`}</p><${Choice} label=${t`Minutes per workout`} value=${minutes} options=${Object.keys(LENGTHS).map(Number).map(m => [m, fmt(m)])} onPick=${v => set(x => { x.profile.minutes = v; })}/><p class="note">${t`In ${minutes} minutes you can do about ${exercisesIn(d.profile)} exercises.`}</p></div>`;
}

export function GearPage({ d, set }) {
  const { have } = d.gear, flip = k => set(x => { const l = x.gear.have; x.gear.have = l.includes(k) ? l.filter(y => y !== k) : [...l, k]; });
  const art = { gym: 'gym', barbell: 'barbell', dumbbells: 'dumbbells', none: 'none' };
  return html`<p class="note">${t`Pick the closest match, then tick what you really have.`}</p>
    <${Cards} small="two" label=${t`Closest match`} value=${Object.keys(PRESETS).find(k => same([...PRESETS[k].make().have].sort(), [...have].sort()))} options=${Object.keys(PRESETS).map(k => [k, tr(PRESETS[k].name), null, html`<${GearArt} name=${art[k]}/>`])}
      onPick=${k => set(x => { const { bar, ezBar, smithBar, colours, bumper } = x.gear; x.gear = { ...PRESETS[k].make(), bar, ezBar, smithBar, colours, bumper }; })}/>
    ${GEAR_GROUPS.map(([name, list]) => html`<div key=${name}><h3>${tr(name)}</h3><${Cards} small label=${tr(name)} value=${have} options=${list.map(k => [k, tr(GEAR[k]), null, html`<${GearArt} name=${k}/>`])} onPick=${flip}/></div>`)}`;
}

/* ---------- the weights themselves ---------- */

export const hasWeights = gear => ['barbell', 'ezbar', 'smith', 'dumbbells', 'cable', 'legext', 'legcurl', 'abductor', 'chestm'].some(k => gear.have.includes(k));
const NAMES = Object.keys(COLOURS);

export function WeightsPage({ d, set }) {
  const ui = useUI(), { gear } = d, has = k => gear.have.includes(k), bars = has('barbell') || has('ezbar') || has('smith');
  const ask = (title, value, min, max, note, save) => ui.stack('number', { title, value, unit: tr('kg'), min, max, note, onSave: save });
  const plan = { gear, profile: d.profile, sessions: [] }, step = Math.min(...pairsOf(gear.plates).map(([k]) => 2 * k)), top = bars && pairsOf(gear.plates).length ? loadsFor(has('barbell') ? 'squat' : has('ezbar') ? 'curl' : 'smsquat', gear).at(-1) : 0;
  return html`
    ${bars && html`<h3>${t`Plates`}</h3><p class="note">${t`How many plates of each weight do you have in total? Tap a plate to change its colour.`}</p>
      <div class="group stock">${PLATES.map(k => html`<div class="row" key=${k}><button class="face-btn" aria-label=${t`Colour of the ${k} kg plate`} onClick=${() => set(x => { const now = colourOf(k, x.gear); x.gear.colours = { ...x.gear.colours, [k]: NAMES[(NAMES.indexOf(now) + 1) % NAMES.length] }; })}><${PlateFace} kg=${k} colour=${colourOf(k, gear)}/></button><span class="grow"><b>${kgText(k)}</b></span><${Stepper} label=${t`${k} kg plates`} value=${gear.plates[k]} step=${2} max=${20} onChange=${n => set(x => { x.gear.plates[k] = n; })}/></div>`)}
        <div class="row slim"><span class="grow">${t`Total`}</span><b class="num">${kgText(stockKg(gear.plates))}</b></div></div>
      ${top > 0 && html`<p class="note">${t`The most you can lift with these is ${top} kg, bar included. The smallest step is ${step} kg.`}</p>`}
      <${Switch} id="bumper" label=${t`Bumper plates`} note=${t`From 5 kg up they all have the same diameter. Heavier ones are just thicker.`} checked=${gear.bumper} onChange=${v => set(x => { x.gear.bumper = v; x.gear.colours = {}; })}/>
      <h3>${t`Bars`}</h3><div class="group">
        ${has('barbell') && html`<${Row} label=${t`Barbell`} value=${kgText(gear.bar)} onClick=${() => ask(t`Barbell`, gear.bar, 2, 30, t`Weigh it once. Many home bars are not exactly 20 kg.`, n => set(x => { x.gear.bar = n; }))}/>`}
        ${has('ezbar') && html`<${Row} label=${t`Curl bar`} value=${kgText(gear.ezBar)} onClick=${() => ask(t`Curl bar`, gear.ezBar, 2, 20, t`Weigh it once. Most are between 7 and 11 kg.`, n => set(x => { x.gear.ezBar = n; }))}/>`}
        ${has('smith') && html`<${Row} label=${t`Smith machine bar`} value=${kgText(gear.smithBar)} onClick=${() => ask(t`Smith machine bar`, gear.smithBar, 0, 30, t`It is usually written on the machine, often about 15 kg.`, n => set(x => { x.gear.smithBar = n; }))}/>`}</div>`}
    ${has('dumbbells') && html`<h3>${t`Dumbbells`}</h3>
      <${Choice} label=${t`How many`} value=${gear.db.n} options=${[[1, t`One`], [2, t`A pair`]]} onPick=${n => set(x => { x.gear.db.n = n; })}/>
      <div class="stacked"><p>${t`Adjustable`}</p><${Choice} label=${t`Adjustable`} value=${same(gear.db.list, DIALS.ten) ? 'ten' : same(gear.db.list, DIALS.thirteen) ? 'thirteen' : null} options=${Object.entries(DIALS).map(([k, l]) => [k, t`${l.length} weights up to ${l.at(-1)} kg`])} onPick=${k => set(x => { x.gear.db.list = [...DIALS[k]]; })}/></div>
      <div class="stacked"><p>${t`Fixed, in steps of 2 kg`}</p><${Choice} label=${t`Fixed, in steps of 2 kg`} value=${[20, 30, 40, 50].find(m => same(gear.db.list, range(2, m, 2)))} options=${[20, 30, 40, 50].map(m => [m, t`to ${m} kg`])} onPick=${m => set(x => { x.gear.db.list = range(2, m, 2); })}/></div>
      <p class="note">${t`Vorm uses these weights. Tap one to remove it.`}</p>
      <div class="dial edit">${gear.db.list.map(w => html`<button key=${w} disabled=${gear.db.list.length < 2} aria-label=${t`Remove ${w} kg`} onClick=${() => set(x => { x.gear.db.list = x.gear.db.list.filter(y => y !== w); })}>${fmt(w)}<${Icon} name="close"/></button>`)}
        <button class="add" onClick=${() => ui.stack('number', { title: t`Add a weight`, value: null, unit: tr('kg'), min: 0.5, max: 100, onSave: n => set(x => { x.gear.db.list = [...new Set([...x.gear.db.list, n])].sort((a, b) => a - b); }) })}><${Icon} name="plus"/>${t`Add`}</button></div>`}
    ${['cable', 'legext', 'legcurl', 'abductor', 'chestm'].some(has) && html`<h3>${t`Machines`}</h3><p class="note">${t`The weights you can choose with the pin.`}</p>
      <div class="group">${[['from', t`Lightest`, 1, 50], ['to', t`Heaviest`, 20, 300], ['step', t`Step`, 1, 25]].map(([k, name, min, max]) => html`<${Row} key=${k} label=${name} value=${kgText(gear.stack[k])} onClick=${() => ask(name, gear.stack[k], min, max, '', n => set(x => { x.gear.stack[k] = n; }))}/>`)}</div>`}`;
}

/* ---------- the result ---------- */

export function Preview({ s, food, children }) {
  const { plan } = s, rest = restFor(s.profile), days = plan.week.map((x, i) => [i, x]).filter(([, x]) => x.type !== 'rest');
  return html`${food && html`<div class="tiles four"><div><small>${t`Calories`}</small><b>${fmt(food.kcal)}</b></div><div><small>${t`Protein`}</small><b>${unit(food.p, 'g')}</b></div><div><small>${t`Carbs##short`}</small><b>${unit(food.c, 'g')}</b></div><div><small>${t`Fat`}</small><b>${unit(food.f, 'g')}</b></div></div>
    <p class="note">${food.kcal < food.burn - 49 ? (s.profile.goal === 'recomp' ? t`You burn about ${food.burn} kcal a day. This is only a little less, so you lose fat and can still build muscle.` : t`You burn about ${food.burn} kcal a day. This is less, so you lose fat, but enough to keep your muscle.`) : food.kcal > food.burn + 49 ? t`You burn about ${food.burn} kcal a day. This is a little more, so your muscles have something to grow from.` : t`That is about what you burn in a day.`}</p>`}
    ${children}
    ${missing(s).map(m => html`<p class="note" key=${m.title}>${m.text}</p>`)}
    ${days.map(([i, x]) => html`<section class="day-card" key=${i}><h3>${dayName(WEEK[i])}<span>${x.type === 'lift' ? `${workoutName(x.name)}, ${t`about ${minutesFor(x.items, rest)} min`}` : cardioName(plan.cardio, x.hard)}</span></h3>
      ${x.type === 'lift' && html`<ul class="mini-plan">${x.items.map(it => { const from = startOf(it, s); return html`<li key=${it.id}><${Thumb} id=${it.id}/><span class="grow">${tr(EX[it.id].name)}</span><span class="num soft">${from.kg ? `${it.sets} × ${kgText(from.kg)}` : t`${it.sets} sets`}</span></li>`; })}</ul>`}</section>`)}`;
}

/* ---------- the whole setup ---------- */

export function Setup() {
  const ui = useUI(), s = useStore(), file = useRef(null), box = useRef(null), [at, setAt] = useState(0);
  const [d, setD] = useState(() => structuredClone({ profile: s.profile, gear: s.gear, start: s.settings.startDate })), set = fn => setD(old => { const x = structuredClone(old); fn(x); return x; });
  const mon = monday(ui.date), next = firstMonday(ui.date) === ui.date ? addDays(ui.date, 7) : firstMonday(ui.date), left = d.profile.days.some(i => i >= dayIndex(ui.date));
  const [start, setStart] = useState(() => (s.look && s.settings.startDate >= mon ? s.settings.startDate : null)), from = start ?? (left ? mon : next);
  const full = { ...s, profile: d.profile, gear: d.gear };
  const pages = [
    ['goal', t`What's your main goal?`, GoalPage, () => true],
    ['wish', t`Do you want to focus on something?`, WishPage, () => true],
    ['you', t`About you`, YouPage, youReady],
    ['level', t`How experienced are you?`, LevelPage, () => true],
    ['week', t`When can you train?`, WeekPage, x => x.profile.days.length > 1 && x.profile.days.length < 7],
    ['gear', t`What equipment do you have?`, GearPage, () => true],
    ...(hasWeights(d.gear) ? [['weights', t`What weights do you have?`, WeightsPage, () => true]] : []),
    ['plan', t`Your plan`, null, () => true],
  ];
  const go = n => { setAt(n); box.current?.scrollTo(0, 0); };
  const restore = async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try { replaceAll(await readBackup(f)); ui.toast(t`Backup restored`); } catch { ui.toast(t`That file isn't a Vorm backup`); }
  };
  const finish = () => {
    change(x => { x.profile = d.profile; x.gear = d.gear; x.plan = makePlan(full); Object.assign(x.settings, restFor(d.profile), { targets: foodFor(d.profile, x.plan), startDate: from, startWeight: x.settings.startWeight ?? d.profile.weight }); x.ready = true; delete x.look; });
    ui.go('today');
  };

  if (at === 0) return html`<main class="setup hello" ref=${box}>
    <div class="hello-bar"><${LoadedBar} list=${[25, 20, 15, 10, 5]}/></div>
    <h1>${s.look ? t`Make this plan your own` : t`A training plan made for you`}</h1>
    <p class="lead">${s.look ? t`Your workouts, weights and history are still here. Answer a few questions, and Vorm fits the plan to your body, your goal and your equipment.` : t`Tell Vorm about yourself, your goal and your equipment. You get a training plan with the right weights, and you see how much to eat.`}</p>
    <div class="grow"/>
    <${Choice} label="Language" value=${language()} options=${Object.entries(LANGS)} onPick=${async l => { await setLanguage(l); change(x => { x.settings.lang = l; }); }}/>
    <button class="btn" onClick=${() => go(1)}>${s.look ? t`Personalise my plan` : t`Create my plan`}</button>
    ${s.look ? html`<button class="btn quiet" onClick=${() => { change(x => { delete x.look; }); ui.go('today'); }}>${t`Later`}</button>` : profiles().length > 1 ? html`<button class="btn quiet" onClick=${removeProfile}>${t`Cancel`}</button>`
      : html`<button class="btn quiet" onClick=${() => file.current.click()}>${t`Restore a backup`}</button><input ref=${file} type="file" id="restore-first" accept="application/json,.json" hidden onChange=${restore}/>`}
    <p class="fine mid">${t`No account needed. Everything stays on this phone.`}</p></main>`;

  const [id, title, Page, ok] = pages[at - 1], done = id === 'plan', plan = done ? makePlan(full) : null;
  return html`<main class="setup">
    <header class="setup-head"><button class="icon-btn" aria-label=${t`Go back`} onClick=${() => go(at - 1)}><${Icon} name="left"/></button><div class="steps-bar" role="progressbar" aria-label=${t`Setup`} aria-valuenow=${at} aria-valuemin="1" aria-valuemax=${pages.length}>${pages.map((_, i) => html`<i key=${i} class=${i < at ? 'on' : ''}/>`)}</div></header>
    <div class="setup-body" ref=${box}><h1 class="sr">Vorm</h1><h2>${title}</h2>
      ${done ? html`<${Preview} s=${{ ...full, plan }} food=${foodFor(d.profile, plan)}><${PlanChoices} s=${{ ...full, plan }} set=${fn => set(x => fn(x.profile))}/><//><div class="stacked"><p>${t`When do you start?`}</p><${Choice} label=${t`When do you start?`} value=${from} options=${[...new Set([mon, from, next])].sort().map(x => [x, x === mon ? t`This week` : dateText(x)])} onPick=${setStart}/></div>
          <p class="fine">${t`Talk to a doctor first if you are pregnant or had a baby recently, have a heart condition, or have been told not to exercise. Stop if something hurts.`}</p>`
        : html`<${Page} d=${d} set=${set}/>`}</div>
    <footer class="setup-foot"><button class="btn" disabled=${!ok(d)} onClick=${done ? finish : () => go(at + 1)}>${done ? t`Start this plan` : t`Continue`}</button></footer></main>`;
}

/* ---------- changing one answer later ---------- */

const PART = { goal: [() => t`Your goal`, GoalPage, goalReady], wish: [() => t`Focus`, WishPage], you: [() => t`About you`, YouPage, youReady], level: [() => t`Experience and strength`, LevelPage], week: [() => t`Training days`, WeekPage, x => x.profile.days.length > 1 && x.profile.days.length < 7], gear: [() => t`Equipment`, GearPage], weights: [() => t`Your weights`, WeightsPage] };

// before: the profile and gear from before an earlier step, when one edit leads to the next.
export function EditSheet({ part, before, onClose }) {
  const ui = useUI(), s = useStore(), [title, Page, ok = () => true] = PART[part];
  // The weight here is today's, so changing it counts as a weigh-in.
  const [first] = useState(() => structuredClone({ profile: { ...s.profile, weight: bodyWeight(s) }, gear: s.gear }));
  const [d, setD] = useState(first), set = fn => setD(old => { const x = structuredClone(old); fn(x); return x; });
  const save = () => {
    const was = before ?? { profile: s.profile, gear: s.gear }, fresh = part === 'gear' && hasWeights(d.gear) && d.gear.have.some(k => !s.gear.have.includes(k) && hasWeights({ have: [k] }));
    change(x => { x.profile = d.profile; x.gear = d.gear; if (d.profile.weight !== first.profile.weight) (x.days[today()] ??= {}).weight = d.profile.weight; });
    onClose();
    // Something new with weights on it: ask which weights before planning with it.
    if (fresh) { ui.stack('edit', { part: 'weights', before: was }); return; }
    // Weights on the bar and the name change nothing else. Everything else can change the plan or the food.
    const next = makePlan(s), food = foodFor(s.profile, next), plan = part !== 'you' && !same(makePlan({ ...s, ...was }).week, next.week);
    if (plan || (part !== 'weights' && Math.abs(food.kcal - s.settings.targets.kcal) > 49 && !same(first.profile, d.profile))) ui.stack('replan', { plan });
  };
  return html`<${Sheet} title=${title()} tall onClose=${onClose} foot=${html`<button class="btn" disabled=${!ok(d) || (!before && same(d, first))} onClick=${save}>${t`Save`}</button>`}><div class="page-in"><${Page} d=${d} set=${set}/></div><//>`;
}

// Rests somebody chose for themselves stay. The usual ones follow the plan.
const usual = [[150, 75], [120, 60], [180, 90]], asUsual = x => usual.some(([a, b]) => x.restMain === a && x.restOther === b);

// Shows another plan and lets the person decide. why: 'answers' after a change in the profile, 'browse' from Your plan,
// 'news' when the app has learned to build better plans, 'block' after twelve weeks.
export function ReplanSheet({ plan = true, why = 'answers', onClose }) {
  const ui = useUI(), s = useStore(), block = weekOf(s.settings.startDate, ui.date)?.block ?? 1;
  const [p, setP] = useState(() => ({ ...s.profile, ...(why === 'block' ? { mix: nextMix(s) ?? s.profile.mix } : {}) })), full = { ...s, profile: p };
  const next = plan ? makePlan(full) : s.plan, food = foodFor({ ...p, weight: bodyWeight(s) }, next), now = s.settings.targets;
  const apply = () => {
    const old = structuredClone({ plan: s.plan, profile: s.profile, settings: s.settings });
    change(x => {
      if (plan) { x.profile = p; x.plan = { ...next, block }; if (asUsual(x.settings)) Object.assign(x.settings, restFor(p)); }
      // Only what a new answer changes. Food targets set by hand or by the check-in stay when just the exercises are new.
      if (why === 'answers') x.settings.targets = food;
    });
    onClose(); ui.toast(t`Plan updated`, () => change(x => { x.plan = old.plan; x.profile = old.profile; x.settings.targets = old.settings.targets; x.settings.restMain = old.settings.restMain; x.settings.restOther = old.settings.restOther; }));
  };
  const keep = () => { if (why === 'news' || why === 'block') change(x => { x.plan.v = COACH; x.plan.block = block; }); onClose(); };
  const title = { answers: plan ? t`Update your plan?` : t`Update your food targets?`, browse: t`Try another plan`, news: t`Your new plan`, block: t`Your next twelve weeks` }[why];
  const note = { answers: t`This plan fits your new answers. Your history and records stay.`, browse: t`Try a different split or other exercises. Nothing changes until you tap Update.`, news: t`Vorm has learned to make better plans, based on the latest research and on your body and goal. This would be yours. Your history and records stay.`, block: t`Your main exercises stay, so you carry on from your best sets. Some of the extra exercises are new.` }[why];
  return html`<${Sheet} title=${title} tall=${plan} onClose=${onClose} foot=${html`<div class="pair"><button class="btn quiet" onClick=${keep}>${t`Keep as is`}</button><button class="btn" onClick=${apply}>${t`Update`}</button></div>`}>
    ${plan ? html`<p class="note">${note}</p><${Preview} s=${{ ...full, plan: next }} food=${why === 'answers' ? food : null}><${PlanChoices} s=${{ ...full, plan: next }} set=${fn => setP(old => { const x = structuredClone(old); fn(x); return x; })}/><//>`
      : html`<p>${t`With your new numbers, your daily target would be ${food.kcal} kcal and ${food.p} g of protein. Now it is ${now.kcal} kcal and ${now.p} g.`}</p>`}<//>`;
}
