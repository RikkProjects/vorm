import { html, useState } from '../vendor/preact-htm.js';
import { LIFTS, PORTION, MUSCLES, KEY_MUSCLES, titleOf } from './plan.js';
import { weekOf, monday, addDays, diffDays, dayIndex, dayName, dateText, dateShort, weights, average7, waistChange, checkin, maxHistory, muscleSets, plannedMuscles, countSets, volume, setsText, recordsIn, summaryText, fmt } from './logic.js';
import { useStore, change, editDay, get } from './store.js';
import { useUI, Sheet } from './ui.js';
import { Icon, TrendChart, Spark, BodyMap, Calendar, Thumb } from './graphics.js';

// The plan's own pace: about 1 kg of water in two weeks, then 0.45 kg a week, flat in the easy week.
function planWeight(settings, date) {
  const days = Math.max(0, diffDays(settings.startDate, date));
  let kg = settings.startWeight - Math.min(1, days / 14);
  for (let d = 0; d < days; d += 1) if ((Math.floor(d / 7)) % 12 + 1 !== 8) kg -= 500 / 7700;
  return Math.max(settings.goalWeight ?? 0, kg);
}

const VERDICT = { same: 'good', more: 'act', less: 'act', steps: 'act', early: 'wait', data: 'wait' };
const MAIN = ['benchH', 'squat', 'dead', 'press'];

export function Progress() {
  const ui = useUI(), s = useStore(), { date } = ui, { settings } = s;
  const week = weekOf(settings.startDate, date), all = weights(s.days).filter(x => x.date <= date);
  const avg = average7(s.days, date) ?? (all.length ? average7(s.days, all.at(-1).date) : null);
  const first = week ? settings.startDate : all[0]?.date ?? date;
  const from = all.length && diffDays(first, date) > 84 ? addDays(date, -84) : (all[0]?.date < first ? all[0].date : first);
  const to = addDays(from, Math.max(27, Math.ceil(diffDays(from, date) / 28 + 0.01) * 28 - 1));
  const shown = all.filter(x => x.date >= from), line = shown.map(x => ({ date: x.date, v: average7(s.days, x.date) }));
  const plan = []; if (settings.startWeight && shown.length) for (let d = 0; d <= diffDays(from, to); d += 3) plan.push({ date: addDays(from, d), v: planWeight(settings, addDays(from, d)) });
  const down = avg && settings.startWeight ? settings.startWeight - avg : 0;
  const toGo = avg && settings.goalWeight ? (avg > settings.goalWeight ? `${fmt(avg - settings.goalWeight, 1)} kg to go to ${fmt(settings.goalWeight)}.` : 'You reached your goal weight.') : '';
  const c = checkin(s, date), mon = monday(date), applied = settings.adjusted === mon;
  const apply = () => {
    const old = structuredClone(settings);
    change(x => { const t = x.settings.targets; t.kcal += PORTION.kcal * c.change; t.c += PORTION.c * c.change; x.settings.adjusted = mon; });
    ui.toast(`Target is now ${fmt(get().settings.targets.kcal)} kcal`, () => change(x => { x.settings = old; }));
  };
  const copy = async () => {
    const text = summaryText(s, date);
    try { await navigator.clipboard.writeText(text); ui.toast('Copied. Paste it into Claude.'); } catch { ui.open('text', { title: 'This week', text }); }
  };
  const got = muscleSets(s.sessions.filter(x => x.date >= mon && x.date <= addDays(mon, 6))), want = plannedMuscles(week);
  const waist = waistChange(s.days, date), goal = settings.height ? settings.height / 2 : null;
  const calStart = week ? addDays(settings.startDate, (week.block - 1) * 84) : settings.startDate, lifts = s.sessions.filter(x => x.type === 'lift').length, walks = s.sessions.length - lifts;

  return html`
    <div class="page-head"><h1>Progress</h1><button class="icon-btn solid" aria-label="Settings" onClick=${() => ui.open('settings')}><${Icon} name="settings"/></button></div>
    <section class="panel">
      <p class="figure-num"><b class="num">${avg ? fmt(avg, 1) : settings.startWeight ? fmt(settings.startWeight, 1) : '0'}</b> ${avg ? 'kg average' : settings.startWeight ? 'kg to start' : 'weigh-ins so far'}</p>
      <p class="note">${!avg ? 'Weigh in on at least three mornings a week and the trend shows up here.' : `${down >= 0.1 ? `Down ${fmt(down, 1)} kg. ` : ''}${toGo}`}</p>
      ${shown.length > 0 && html`<${TrendChart} line=${line} dots=${shown} plan=${plan.length ? plan : null} from=${from} to=${to} name="7-day average" planName="Plan pace"/>
      <button class="text-btn" onClick=${() => ui.open('weighins')}>All weigh-ins</button>`}
    </section>

    <h2 class="section">${dayIndex(date) === 6 ? 'Sunday check-in' : 'Check-in'}</h2>
    <section class=${`panel verdict ${VERDICT[c.code]}`}>
      <h3>${c.title}</h3><p>${c.text}</p>
      ${c.change ? applied ? html`<p class="note">Done for this week. Your target is ${fmt(settings.targets.kcal)} kcal.</p>`
        : html`<button class="btn" onClick=${apply}>${c.change > 0 ? 'Add' : 'Drop'} one carb portion: ${fmt(settings.targets.kcal + PORTION.kcal * c.change)} kcal a day</button>` : null}
    </section>

    <h2 class="section">Strength</h2>
    <p class="under">Estimated one-rep max, and the change since you started</p>
    <div class="group">${MAIN.map(id => { const h = maxHistory(s.sessions, id), gain = h.length > 1 ? h.at(-1).v - h[0].v : 0; return html`<button class="row lift-row" key=${id} onClick=${() => ui.open('lift', { id })}><${Thumb} id=${id}/><span class="grow"><b>${LIFTS[id].short.replace('Heavy bench', 'Bench')}</b><small>${h.length > 1 ? `${gain >= 0 ? '+' : ''}${fmt(gain, 1)} kg` : h.length ? 'One session so far' : 'No sessions yet'}</small></span>
      <${Spark} values=${h.map(x => x.v)}/><span class="num right">${h.length ? html`<b>${fmt(Math.round(h.at(-1).v))}</b><small>kg</small>` : html`<span class="soft">–</span>`}</span></button>`; })}</div>

    <h2 class="section">Muscles this week</h2>
    <section class="panel"><${BodyMap} works=${Object.fromEntries(Object.entries(got).map(([m, v]) => [m, v / Math.max(want[m] ?? 1, 1)]))} label="Muscles trained this week. The brighter, the closer to the week's plan."/>
      <div class="bars plan-bars"><p class="bars-head">Sets done, out of the week's plan</p>${KEY_MUSCLES.map(m => html`<div key=${m}><span>${MUSCLES[m]}</span><i><i style=${{ width: `${Math.min(100, (got[m] ?? 0) / (want[m] || 1) * 100)}%` }}/></i><b>${fmt(got[m] ?? 0)}<small> / ${fmt(want[m] ?? 0)}</small></b></div>`)}</div></section>

    <h2 class="section">Training days</h2>
    <section class="panel"><${Calendar} start=${calStart} date=${date} mark=${d => { const x = s.sessions.filter(y => y.date === d); return x.some(y => y.type === 'lift') ? 'lift' : x.length ? 'walk' : null; }}/>
      <p class="cal-key"><span class="lift">Workout</span><span class="walk">Walk</span></p></section>

    <div class="group more">
      <div class="row"><${Icon} name="waist"/><span class="grow"><b>Waist</b><small>${waist ? `${fmt(waist.now, 1)} cm${waist.change ? `, ${waist.change < 0 ? 'down' : 'up'} ${fmt(Math.abs(waist.change), 1)}` : ''}${goal ? `. ${waist.now < goal ? 'Under' : `${fmt(waist.now - goal, 1)} cm over`} the ${fmt(goal, 1)} cm goal` : ''}` : `${goal ? `Goal: under ${fmt(goal, 1)} cm. ` : ''}Measure once a week on Today.`}</small></span></div>
      <button class="row" onClick=${() => ui.open('history')}><${Icon} name="history"/><span class="grow"><b>Past workouts</b><small>${s.sessions.length ? `${lifts} workout${lifts === 1 ? '' : 's'}, ${walks} walk${walks === 1 ? '' : 's'}` : 'None yet'}</small></span><${Icon} name="right"/></button>
      <button class="row" onClick=${copy}><${Icon} name="copy"/><span class="grow"><b>Copy this week for Claude</b><small>Weight, food and lifts as text, ready to paste.</small></span><${Icon} name="right"/></button>
    </div>`;
}

export function WeighinsSheet({ onClose }) {
  const ui = useUI(), s = useStore(), list = weights(s.days).reverse();
  const edit = x => ui.stack('number', { title: `${dayName(x.date)} ${dateText(x.date)}`, value: x.v, unit: 'kg', min: 40, max: 250, onSave: n => editDay(x.date, d => { d.weight = n; }), onClear: () => editDay(x.date, d => { delete d.weight; }) });
  return html`<${Sheet} title="All weigh-ins" tall onClose=${onClose}>
    ${list.length ? html`<p class="note">Tap one to fix it.</p><div class="group">${list.slice(0, 200).map(x => html`<button class="row slim" key=${x.date} onClick=${() => edit(x)}><span class="grow">${dayName(x.date).slice(0, 3)} ${dateText(x.date)}</span><span class="num soft">average ${fmt(average7(s.days, x.date), 1)}</span><b class="num">${fmt(x.v, 1)} kg</b></button>`)}</div>` : html`<p class="empty">No weigh-ins yet.</p>`}
  <//>`;
}

export function HistorySheet({ onClose }) {
  const ui = useUI(), s = useStore(), [open, setOpen] = useState(null);
  const list = [...s.sessions].sort((a, b) => (a.date === b.date ? b.start - a.start : a.date < b.date ? 1 : -1));
  const remove = x => { change(st => { st.sessions = st.sessions.filter(y => y.id !== x.id); }); ui.toast('Workout deleted', () => change(st => { st.sessions.push(x); })); };
  return html`<${Sheet} title="Past workouts" tall onClose=${onClose}>
    ${!list.length && html`<p class="empty">Your workouts show up here once you finish the first one.</p>`}
    ${list.slice(0, 100).map(x => { const records = x.type === 'lift' ? recordsIn(x, s.sessions.filter(y => y.date < x.date)).length : 0; return html`<section class="past" key=${x.id}><button class="row" aria-expanded=${open === x.id} onClick=${() => setOpen(open === x.id ? null : x.id)}><${Icon} name=${x.type === 'walk' ? 'walk' : 'train'}/><span class="grow"><b>${x.type === 'walk' ? 'Walk' : titleOf(x.day)}</b><small>${dayName(x.date).slice(0, 3)} ${dateShort(x.date)}, ${x.mins} min${x.type === 'lift' ? `, ${fmt(Math.round(volume(x)))} kg moved` : ''}</small></span>${records > 0 && html`<em class="pr"><${Icon} name="trophy"/>${records}</em>`}<${Icon} name="down"/></button>
      ${open === x.id && html`<div class="past-body">${x.type === 'lift' && html`<ul>${Object.entries(x.lifts).map(([id, l]) => html`<li key=${id}><span>${LIFTS[id].short}</span><span class="num">${setsText(id, l.sets)}</span></li>`)}<li><span>Sets</span><span class="num">${countSets(x)}</span></li></ul>`}
        <button class="text-btn danger" onClick=${() => remove(x)}>Delete</button></div>`}</section>`; })}
  <//>`;
}

export function TextSheet({ title, text, onClose }) {
  return html`<${Sheet} title=${title} onClose=${onClose}><p class="note">Press and hold to select it all, then copy.</p><textarea id="copy-text" rows="10" readonly onFocus=${e => e.target.select()}>${text}</textarea><//>`;
}
