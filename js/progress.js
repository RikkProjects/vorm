// The progress screen: weight, the weekly check-in, strength, muscles and training days.
import { html, useState } from '../vendor/preact-htm.js';
import { EX, MUSCLES, KEY_MUSCLES } from './exercises.js';
import { workoutName, cardioName } from './coach.js';
import { recordsIn, maxHistory, repHistory, hasMax } from './strength.js';
import { PORTION, ENOUGH_DAYS, weekOf, monday, addDays, diffDays, weights, average7, waistChange, checkin, bigLifts, muscleSets, plannedMuscles, countSets, volume, setsText, summaryText } from './logic.js';
import { t, tr, fmt, signed, kg as kgText, unit, dayName, dayShort, dateText, dateShort } from './i18n.js';
import { foodWeek } from './diet.js';
import { useStore, change, editDay, get } from './store.js';
import { useUI, Sheet } from './ui.js';
import { Icon, TrendChart, Spark, BodyMap, Calendar, Thumb } from './graphics.js';

// Where the plan expects your weight to be. Losing fat starts with about a kilo of water in two weeks, and the easy week stands still.
function planWeight(s, date) {
  const { startWeight, startDate, targets } = s.settings, lose = s.profile.goal === 'lose', days = Math.max(0, diffDays(startDate, date)), daily = (targets.burn - targets.kcal) / 7700;
  let kg = startWeight - (lose ? Math.min(1, days / 14) : 0);
  for (let d = 0; d < days; d++) if (Math.floor(d / 7) % 12 + 1 !== 8) kg -= daily;
  return lose ? Math.max(s.profile.goalWeight ?? 0, kg) : kg;
}

const VERDICT = { same: 'good', keep: 'good', more: 'act', less: 'act', eat: 'act', stick: 'act', steps: 'act', early: 'wait', data: 'wait' };

// The last seven days next to the target. Every bar opens its day, so a missing meal is quick to fill in.
function FoodWeek() {
  const ui = useUI(), s = useStore(), { days, avg, words } = foodWeek(s, ui.date), top = 1.35, high = x => Math.min(top, x) / top * 100, some = days.some(d => d.some && !d.full), num = (name, got, goal) => html`<div><small>${name}</small><b>${got}</b><small>${goal}</small></div>`;
  return html`<h2 class="section">${t`Food in the last 7 days`}</h2>
    <section class="panel"><div class="food-week"><u style=${{ bottom: `${high(1)}%` }}/>${days.map(d => { const what = d.full ? t`${d.kcal} kcal, target ${d.goal}` : d.some ? t`${d.kcal} kcal so far, not complete` : t`Nothing logged`; return html`<button key=${d.date} class=${d.full ? '' : 'undone'} aria-label=${`${dayName(d.date)}: ${what}`} onClick=${() => ui.go('food', { at: d.date })}><i style=${{ height: `${d.some ? Math.max(2, high(d.kcal / d.goal)) : 0}%` }}/></button>`; })}</div>
      <div class="food-days" aria-hidden="true">${days.map(d => html`<span key=${d.date} class=${d.date === ui.date ? 'now' : ''}>${dayShort(d.date)}</span>`)}</div>
      <p class="cal-key"><span class="goal">${t`Your target`}</span>${some && html`<span class="undone">${t`Not complete`}</span>`}</p>
      ${avg.n > 1 && html`<p class="note">${t`Average of ${avg.n} complete days`}</p><div class="tiles">${num(t`Calories`, fmt(Math.round(avg.kcal / 10) * 10), t`target ${Math.round(avg.goal.kcal)}`)}${num(t`Protein`, unit(Math.round(avg.p), 'g'), t`target ${Math.round(avg.goal.p)} g`)}</div>`}
      <div class=${`words ${words.tone}`}><h3><${Icon} name=${words.tone === 'good' ? 'check' : 'info'}/>${words.title}</h3><p>${words.text}</p></div></section>`;
}

export function Progress() {
  const ui = useUI(), s = useStore(), { date } = ui, { settings, profile } = s, { goal } = profile;
  const week = weekOf(settings.startDate, date), all = weights(s.days).filter(x => x.date <= date);
  const avg = average7(s.days, date) ?? (all.length ? average7(s.days, all.at(-1).date) : null);
  const first = week ? settings.startDate : all[0]?.date ?? date;
  const from = all.length && diffDays(first, date) > 84 ? addDays(date, -84) : (all[0]?.date < first ? all[0].date : first);
  const to = addDays(from, Math.max(27, Math.ceil(diffDays(from, date) / 28 + 0.01) * 28 - 1));
  const shown = all.filter(x => x.date >= from), line = shown.map(x => ({ date: x.date, v: average7(s.days, x.date) }));
  const plan = []; if (settings.startWeight && shown.length && (goal === 'lose' || goal === 'build')) for (let d = 0; d <= diffDays(from, to); d += 3) plan.push({ date: addDays(from, d), v: planWeight(s, addDays(from, d)) });
  const moved = avg && settings.startWeight ? avg - settings.startWeight : 0, target = goal === 'lose' ? profile.goalWeight : null;
  const story = [Math.abs(moved) >= 0.1 && (moved < 0 ? t`Down ${kgText(-moved, 1)} since the start.` : t`Up ${kgText(moved, 1)} since the start.`), avg && target && (avg > target ? t`${kgText(avg - target, 1)} to go until ${kgText(target)}.` : t`You reached your goal weight.`)].filter(Boolean).join(' ');
  const c = checkin(s, date), mon = monday(date), applied = settings.adjusted === mon;
  const apply = () => {
    const old = structuredClone(settings);
    change(x => { const g = x.settings.targets; g.c = Math.max(0, g.c + Math.round((c.to - g.kcal) / 20) * 5); g.kcal = c.to; x.settings.adjusted = mon; });
    ui.toast(t`Your target is now ${get().settings.targets.kcal} kcal`, () => change(x => { x.settings = old; }));
  };
  const copy = async () => {
    const text = summaryText(s, date);
    try { await navigator.clipboard.writeText(text); ui.toast(t`Copied`); } catch { ui.open('text', { title: t`This week`, text }); }
  };
  const got = muscleSets(s.sessions.filter(x => x.date >= mon && x.date <= addDays(mon, 6))), want = plannedMuscles(s, week);
  const waist = waistChange(s.days, date), half = profile.height ? Math.round(profile.height / 2) : null;
  const calStart = week ? addDays(settings.startDate, (week.block - 1) * 84) : settings.startDate, lifts = s.sessions.filter(x => x.type === 'lift').length, walks = s.sessions.length - lifts;
  // Without weights there is no one-rep max, so the best set stands in for it.
  const big = bigLifts(s), strong = big.length ? big : [...new Set(s.plan.week.flatMap(d => d.items ?? []).map(i => i.id))].slice(0, 4);

  return html`
    <div class="page-head"><h1>${t`Progress`}</h1></div>
    <section class="panel">
      <p class="figure-num"><b class="num">${fmt(avg ?? settings.startWeight ?? profile.weight ?? 0, 1)}</b> ${avg ? t`kg average` : t`kg at the start`}</p>
      <p class="note">${avg ? story : t`Weigh yourself on at least three mornings a week, and your trend will show up here.`}</p>
      ${shown.length > 0 && html`<${TrendChart} line=${line} dots=${shown} plan=${plan.length ? plan : null} from=${from} to=${to} name=${t`7-day average`} planName=${t`Plan`}/>
      <button class="text-btn" onClick=${() => ui.open('weighins')}>${t`All weigh-ins`}</button>`}
    </section>

    <h2 class="section">${t`Weekly check-in`}</h2>
    <section class=${`panel verdict ${VERDICT[c.code]}`}>
      <h3>${c.title}</h3><p>${c.text}</p>
      ${c.to ? applied ? html`<p class="note">${t`Done for this week. Your target is now ${settings.targets.kcal} kcal.`}</p>`
        : html`<button class="btn" onClick=${apply}>${t`Change my target to ${c.to} kcal`}</button>${Math.abs(c.to - settings.targets.kcal) === PORTION.kcal && html`<p class="note mid">${c.to > settings.targets.kcal ? t`That is one more portion of carbs a day, for example 70 g of dry rice.` : t`That is one portion of carbs less a day, for example 70 g of dry rice.`}</p>`}` : null}
      ${c.known === false && html`<p class="note">${t`This is based on your weight alone. Once ${ENOUGH_DAYS} of the last 14 days are complete in Food, it also counts what you really ate. So far it's ${c.days}.`}</p>`}
    </section>

    <${FoodWeek}/>

    <h2 class="section">${t`Strength`}</h2>
    <p class="under">${big.length ? t`The most you could probably lift once, and how it has changed` : t`Your best set, and how it has changed`}</p>
    <div class="group">${strong.map(id => { const max = hasMax(id), timed = EX[id].kind === 'time', h = max ? maxHistory(s.sessions, id) : repHistory(s.sessions, id), gain = h.length > 1 ? h.at(-1).v - h[0].v : 0, name = max ? 'kg' : timed ? 's' : 'reps';
      return html`<button class="row lift-row" key=${id} onClick=${() => ui.open('lift', { id })}><${Thumb} id=${id}/><span class="grow"><b>${tr(EX[id].short)}</b><small>${h.length > 1 ? `${signed(gain, max ? 1 : 0)} ${tr(name)}` : h.length ? t`One workout so far` : t`No workouts yet`}</small></span>
      <${Spark} values=${h.map(x => x.v)}/><span class="num right">${h.length ? html`<b>${fmt(Math.round(h.at(-1).v))}</b><small>${tr(name)}</small>` : html`<span class="soft">–</span>`}</span></button>`; })}</div>

    <h2 class="section">${t`Muscles trained this week`}</h2>
    <section class="panel"><${BodyMap} works=${Object.fromEntries(Object.entries(got).map(([m, v]) => [m, v / Math.max(want[m] ?? 1, 1)]))} label=${t`Muscles trained this week. The brighter, the closer to the week's plan.`}/>
      <div class="bars plan-bars"><p class="bars-head">${t`Sets done this week, out of the planned sets`}</p>${KEY_MUSCLES.map(m => html`<div key=${m}><span>${tr(MUSCLES[m])}</span><i><i style=${{ width: `${Math.min(100, (got[m] ?? 0) / (want[m] || 1) * 100)}%` }}/></i><b>${fmt(got[m] ?? 0)}<small> / ${fmt(want[m] ?? 0)}</small></b></div>`)}</div></section>

    <h2 class="section">${t`Training days`}</h2>
    <section class="panel"><${Calendar} start=${calStart} date=${date} mark=${d => { const x = s.sessions.filter(y => y.date === d); return x.some(y => y.type === 'lift') ? 'lift' : x.length ? 'walk' : null; }}/>
      <p class="cal-key"><span class="lift">${t`Workout`}</span><span class="walk">${t`Cardio`}</span></p></section>

    <div class="group more">
      <div class="row"><${Icon} name="waist"/><span class="grow"><b>${t`Waist`}</b><small>${waist ? `${unit(waist.now, 'cm', 1)}${waist.change ? ` (${signed(waist.change, 1)})` : ''}. ` : ''}${half ? t`A healthy waist is under ${half} cm, half your height.` : waist ? '' : t`Measure once a week on Today.`}</small></span></div>
      <button class="row" onClick=${() => ui.open('history')}><${Icon} name="history"/><span class="grow"><b>${t`Past workouts`}</b><small>${s.sessions.length ? t`Workouts: ${lifts}. Cardio: ${walks}.` : t`None yet`}</small></span><${Icon} name="right"/></button>
      <button class="row" onClick=${copy}><${Icon} name="copy"/><span class="grow"><b>${t`Copy this week as text`}</b><small>${t`Weight, food and workouts, for example to send to a coach.`}</small></span><${Icon} name="right"/></button>
    </div>`;
}

export function WeighinsSheet({ onClose }) {
  const ui = useUI(), s = useStore(), list = weights(s.days).reverse();
  const edit = x => ui.stack('number', { title: `${dayName(x.date)}, ${dateText(x.date)}`, value: x.v, unit: tr('kg'), min: 35, max: 300, onSave: n => editDay(x.date, d => { d.weight = n; }), onClear: () => editDay(x.date, d => { delete d.weight; }) });
  return html`<${Sheet} title=${t`All weigh-ins`} tall onClose=${onClose}>
    ${list.length ? html`<p class="note">${t`Tap a weigh-in to change it.`}</p><div class="group">${list.slice(0, 200).map(x => html`<button class="row slim" key=${x.date} onClick=${() => edit(x)}><span class="grow">${dayShort(x.date)} ${dateText(x.date)}</span><span class="num soft">${t`average ${fmt(average7(s.days, x.date), 1)}`}</span><b class="num">${kgText(x.v, 1)}</b></button>`)}</div>` : html`<p class="empty">${t`No weigh-ins yet.`}</p>`}
  <//>`;
}

export function HistorySheet({ onClose }) {
  const ui = useUI(), s = useStore(), [open, setOpen] = useState(null);
  const list = [...s.sessions].sort((a, b) => (a.date === b.date ? b.start - a.start : a.date < b.date ? 1 : -1));
  const remove = x => { change(st => { st.sessions = st.sessions.filter(y => y.id !== x.id); }); ui.toast(t`Workout deleted`, () => change(st => { st.sessions.push(x); })); };
  return html`<${Sheet} title=${t`Past workouts`} tall onClose=${onClose}>
    ${!list.length && html`<p class="empty">${t`Your workouts show up here once you finish the first one.`}</p>`}
    ${list.slice(0, 100).map(x => {
      const walk = x.type === 'walk', records = walk ? 0 : recordsIn(x, s.sessions.filter(y => y.date < x.date)).length, moved = walk ? 0 : Math.round(volume(x));
      return html`<section class="past" key=${x.id}><button class="row" aria-expanded=${open === x.id} onClick=${() => setOpen(open === x.id ? null : x.id)}><${Icon} name=${walk ? (x.kind === 'bike' ? 'bike' : 'walk') : 'train'}/><span class="grow"><b>${walk ? cardioName(x.kind, x.hard) : workoutName(x.name)}</b><small>${[`${dayShort(x.date)} ${dateShort(x.date)}`, unit(x.mins, 'min'), moved > 0 && kgText(moved)].filter(Boolean).join(', ')}</small></span>${records > 0 && html`<em class="pr"><${Icon} name="trophy"/>${records}</em>`}<${Icon} name="down"/></button>
      ${open === x.id && html`<div class="past-body">${!walk && html`<ul>${Object.entries(x.lifts).map(([id, l]) => html`<li key=${id}><span>${tr(EX[id].short)}</span><span class="num">${setsText(id, l.sets)}</span></li>`)}<li><span>${t`Sets`}</span><span class="num">${countSets(x)}</span></li></ul>`}
        <div class="between">${!walk && html`<button class="text-btn" onClick=${() => ui.stack('summary', { id: x.id })}>${t`How it went`}</button>`}<button class="text-btn danger" onClick=${() => remove(x)}>${t`Delete`}</button></div></div>`}</section>`; })}
  <//>`;
}

export function TextSheet({ title, text, onClose }) {
  return html`<${Sheet} title=${title} onClose=${onClose}><p class="note">${t`Press and hold to select it all, then copy.`}</p><textarea id="copy-text" rows="10" readonly aria-label=${title} onFocus=${e => e.target.select()}>${text}</textarea><//>`;
}
