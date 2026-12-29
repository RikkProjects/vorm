import { html, useRef, useState } from '../vendor/preact-htm.js';
import { DAYS, LIFTS, PORTION, TARGETS } from './plan.js';
import { weekOf, monday, addDays, diffDays, dayIndex, dayName, dateText, dateShort, weights, average7, waistChange, checkin, maxHistory, countSets, volume, summaryText, fmt } from './logic.js';
import { useStore, change, exportBackup, readBackup, replaceAll, blank, isDemo, get } from './store.js';
import { useUI, Sheet } from './ui.js';
import { Icon, WeightChart, Spark } from './graphics.js';

// The plan's own pace: about 1 kg of water in two weeks, then 0.45 kg a week, flat in the easy week.
function planWeight(settings, date) {
  const days = Math.max(0, diffDays(settings.startDate, date));
  let kg = settings.startWeight - Math.min(1, days / 14);
  for (let d = 0; d < days; d += 1) if ((Math.floor(d / 7)) % 12 + 1 !== 8) kg -= 500 / 7700;
  return Math.max(settings.goalWeight ?? 0, kg);
}

const VERDICT = { same: 'good', more: 'act', less: 'act', steps: 'act', early: 'wait', data: 'wait' };

export function Progress() {
  const ui = useUI(), s = useStore(), { date } = ui, { settings } = s;
  const week = weekOf(settings.startDate, date), all = weights(s.days).filter(x => x.date <= date);
  const avg = average7(s.days, date) ?? (all.length ? average7(s.days, all.at(-1).date) : null);
  const first = week ? settings.startDate : all[0]?.date ?? date;
  const from = all.length && diffDays(first, date) > 84 ? addDays(date, -84) : (all[0]?.date < first ? all[0].date : first);
  const to = addDays(from, Math.max(27, Math.ceil(diffDays(from, date) / 28 + 0.01) * 28 - 1));
  const shown = all.filter(x => x.date >= from);
  const line = shown.map(x => ({ date: x.date, v: average7(s.days, x.date) }));
  const plan = []; if (settings.startWeight) for (let d = 0; d <= diffDays(from, to); d += 3) plan.push({ date: addDays(from, d), v: planWeight(settings, addDays(from, d)) });
  const down = avg && settings.startWeight ? settings.startWeight - avg : 0;
  const toGo = avg && settings.goalWeight ? `${fmt(Math.max(0, avg - settings.goalWeight), 1)} kg to go to ${fmt(settings.goalWeight)}.` : '';
  const waist = waistChange(s.days, date), goal = settings.height ? settings.height / 2 : null;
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
  const lifts = ['benchH', 'squat', 'dead', 'press'].map(id => ({ id, h: maxHistory(s.sessions, id) }));

  return html`
    <section class="wood">
      <div class="topline"><p><b>Progress</b></p><button class="icon-btn" aria-label="Settings" onClick=${() => ui.open('settings')}><${Icon} name="gear"/></button></div>
      <p class="big"><b>${avg ? fmt(avg, 1) : settings.startWeight ? fmt(settings.startWeight, 1) : '0'}</b> ${avg ? 'kg average' : settings.startWeight ? 'kg to start' : 'weigh-ins so far'}</p>
      <p class="meta">${!avg ? 'Weigh in on at least three mornings a week and the trend shows up here.' : `${down >= 0.1 ? `Down ${fmt(down, 1)} kg. ` : ''}${toGo}`}</p>
      <${WeightChart} points=${shown} line=${line} plan=${plan} from=${from} to=${to} goal=${settings.goalWeight}/>
      ${(shown.length > 0 || plan.length > 0) && html`<p class="key"><span class="solid">7-day average</span><span class="dash">Plan pace</span></p>`}
    </section>
    <div class="ply"/>

    <section class=${`block verdict ${VERDICT[c.code]}`}>
      <div class="head"><h2>${dayIndex(date) === 6 ? 'Sunday check-in' : 'Check-in'}</h2></div>
      <p class="say">${c.title}</p><p>${c.text}</p>
      ${c.change ? applied ? html`<p class="note">Done for this week. Your target is ${fmt(settings.targets.kcal)} kcal.</p>`
        : html`<button class="btn" onClick=${apply}>${c.change > 0 ? 'Add' : 'Drop'} one carb portion: ${fmt(settings.targets.kcal + PORTION.kcal * c.change)} kcal a day</button>` : null}
    </section>

    <section class="block">
      <div class="head"><h2>Strength</h2></div>
      <p class="note">Estimated one-rep max</p>
      <ul class="maxes">${lifts.map(({ id, h }) => { const gain = h.length > 1 ? h.at(-1).v - h[0].v : 0; return html`<li key=${id}><span><b>${LIFTS[id].short.replace('Heavy bench', 'Bench')}</b><small>${h.length > 1 ? `${gain >= 0 ? '+' : ''}${fmt(gain, 1)} kg since ${dateShort(h[0].date)}` : h.length ? 'One session so far' : 'No sessions yet'}</small></span>
        <${Spark} values=${h.map(x => x.v)}/><span class="num">${h.length ? html`<b>${fmt(Math.round(h.at(-1).v))}</b> kg` : '–'}</span></li>`; })}</ul>
    </section>

    <section class="block list">
      <div class="row"><div><b>Waist</b><small>${waist ? `${fmt(waist.now, 1)} cm${waist.change ? `, ${waist.change < 0 ? 'down' : 'up'} ${fmt(Math.abs(waist.change), 1)}` : ''}${goal ? `. ${waist.now < goal ? 'Under' : `${fmt(waist.now - goal, 1)} cm over`} the ${fmt(goal, 1)} cm goal` : ''}` : `${goal ? `Goal: under ${fmt(goal, 1)} cm. ` : ''}Measure once a week on Today.`}</small></div></div>
      <button class="row-btn" onClick=${copy}><span><b>Copy this week for Claude</b><small>Weight, food and lifts as text, ready to paste.</small></span><${Icon} name="right"/></button>
      <button class="row-btn" onClick=${() => ui.open('history')}><span><b>Past workouts</b><small>${s.sessions.length ? (([l, w]) => `${l} workout${l === 1 ? '' : 's'}, ${w} walk${w === 1 ? '' : 's'}`)(['lift', 'walk'].map(k => s.sessions.filter(x => x.type === k).length)) : 'None yet'}</small></span><${Icon} name="right"/></button>
    </section>`;
}

export function HistorySheet({ onClose }) {
  const ui = useUI(), s = useStore();
  const list = [...s.sessions].sort((a, b) => (a.date === b.date ? b.start - a.start : a.date < b.date ? 1 : -1));
  const remove = x => { change(st => { st.sessions = st.sessions.filter(y => y.id !== x.id); }); ui.toast('Workout deleted', () => change(st => { st.sessions.push(x); })); };
  return html`<${Sheet} title="Past workouts" tall onClose=${onClose}>
    ${!list.length && html`<p class="empty">Your workouts show up here once you finish the first one.</p>`}
    ${list.slice(0, 80).map(x => html`<details key=${x.id} class="past"><summary><span><b>${x.type === 'walk' ? 'Walk' : DAYS[x.day].title}</b><small>${dayName(x.date)} ${dateText(x.date)}, ${x.mins} min${x.type === 'lift' ? `, ${countSets(x)} sets` : ''}</small></span><${Icon} name="down"/></summary>
      ${x.type === 'lift' && html`<ul>${Object.entries(x.lifts).map(([id, l]) => html`<li key=${id}><span>${LIFTS[id].short}</span><span class="num">${l.sets.at(-1).kg ? `${fmt(l.sets.at(-1).kg)} kg × ` : ''}${l.sets.map(y => y.r).join(', ')}${LIFTS[id].kind === 'time' ? ' s' : ''}</span></li>`)}<li><span>Total moved</span><span class="num">${fmt(Math.round(volume(x)))} kg</span></li></ul>`}
      <button class="text-btn danger" onClick=${() => remove(x)}>Delete</button></details>`)}
  <//>`;
}

export function TextSheet({ title, text, onClose }) {
  return html`<${Sheet} title=${title} onClose=${onClose}><p class="note">Press and hold to select it all, then copy.</p><textarea id="copy-text" rows="10" readonly onFocus=${e => e.target.select()}>${text}</textarea><//>`;
}

/* ---------- settings ---------- */

export function SettingsSheet({ onClose }) {
  const ui = useUI(), s = useStore(), { settings } = s, t = settings.targets;
  const file = useRef(null);
  const [sure, setSure] = useState(false);
  const set = fn => change(x => fn(x.settings));
  const Num = ({ label, value, unit, whole, min, max, note, onSave }) => html`<button class="row-btn" onClick=${() => ui.stack('number', { title: label, value, unit, whole, min, max, note, onSave })}><span><b>${label}</b></span><span class="num">${value == null ? 'Add' : `${fmt(value)} ${unit}`}</span></button>`;
  const rest = x => `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`;
  const restore = async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try { const next = await readBackup(f), old = structuredClone(s); replaceAll(next); onClose(); ui.toast('Backup restored', () => replaceAll(old)); }
    catch { ui.toast("That file isn't a Vorm backup"); }
  };
  const starts = Array.from({ length: 9 }, (_, i) => addDays(monday(ui.date), (i - 4) * 7));
  if (!starts.includes(settings.startDate)) starts.unshift(settings.startDate);
  return html`<${Sheet} title="Settings" tall onClose=${onClose}>
    <h3>Plan</h3>
    <div class="list"><label class="row-btn" for="start-date"><span><b>Week 1 starts on Monday</b></span><select id="start-date" value=${settings.startDate} onChange=${e => set(x => { x.startDate = e.target.value; })}>${starts.map(d => html`<option key=${d} value=${d}>${dateText(d)}</option>`)}</select></label>
      <${Num} label="Start weight" value=${settings.startWeight} unit="kg" min=${40} max=${250} onSave=${n => set(x => { x.startWeight = n; })}/>
      <${Num} label="Goal weight" value=${settings.goalWeight} unit="kg" min=${40} max=${250} onSave=${n => set(x => { x.goalWeight = n; })}/>
      <${Num} label="Height" value=${settings.height} unit="cm" min=${120} max=${230} note="Used for your waist goal." onSave=${n => set(x => { x.height = n; })}/></div>
    <h3>Daily targets</h3>
    <div class="list"><${Num} label="Calories" value=${t.kcal} unit="kcal" whole min=${2000} max=${6000} note="Not below 2,000, so your lifts and muscle hold up." onSave=${n => set(x => { x.targets.kcal = n; })}/>
      <${Num} label="Protein" value=${t.p} unit="g" whole min=${50} max=${400} onSave=${n => set(x => { x.targets.p = n; })}/>
      <${Num} label="Carbs" value=${t.c} unit="g" whole min=${20} max=${800} onSave=${n => set(x => { x.targets.c = n; })}/>
      <${Num} label="Fat" value=${t.f} unit="g" whole min=${40} max=${300} onSave=${n => set(x => { x.targets.f = n; })}/>
      <${Num} label="Steps" value=${t.steps} unit="" whole min=${1000} max=${40000} onSave=${n => set(x => { x.targets.steps = n; })}/>
      ${(t.kcal !== TARGETS.kcal || t.p !== TARGETS.p || t.c !== TARGETS.c || t.f !== TARGETS.f) && html`<button class="row-btn" onClick=${() => set(x => { x.targets = { ...TARGETS, steps: x.targets.steps }; })}><span><b>Back to the plan's numbers</b></span></button>`}</div>
    <h3>Your gym</h3>
    <div class="list"><${Num} label="Regular bar" value=${settings.bar} unit="kg" min=${2} max=${30} note="Weigh it. Many home bars are under 20 kg." onSave=${n => set(x => { x.bar = n; })}/>
      <${Num} label="Curl bar" value=${settings.curlBar} unit="kg" min=${2} max=${20} onSave=${n => set(x => { x.curlBar = n; })}/>
      <div class="row tall"><div><b>Plates you own</b><small>Turn off the sizes you don't have.</small></div><div class="choices wrap" role="group" aria-label="Plates">${[25, 20, 15, 10, 5, 2.5, 1.25].map(p => html`<button key=${p} aria-pressed=${settings.plates.includes(p)} onClick=${() => set(x => { x.plates = x.plates.includes(p) ? x.plates.filter(y => y !== p) : [...x.plates, p]; })}>${p}</button>`)}</div></div></div>
    <h3>Rest timer</h3>
    <div class="list">${[['restMain', 'Between heavy sets', [120, 150, 180, 210]], ['restOther', 'Between other sets', [60, 75, 90, 120]]].map(([k, name, opts]) => html`<div class="row tall" key=${k}><div><b>${name}</b></div><div class="choices" role="group" aria-label=${name}>${opts.map(o => html`<button key=${o} aria-pressed=${settings[k] === o} onClick=${() => set(x => { x[k] = o; })}>${rest(o)}</button>`)}</div></div>`)}
      <label class="switch"><span><b>Beep when rest is over</b><small>Your phone has to be unmuted.</small></span><input type="checkbox" id="sound" checked=${settings.sound} onChange=${e => set(x => { x.sound = e.target.checked; })}/></label></div>
    ${!isDemo() && html`<h3>Backup</h3>
    <p class="note">Everything lives on this phone only. Save a copy now and then, for example to iCloud Drive.</p>
    <div class="list"><button class="row-btn" onClick=${async () => { const m = await exportBackup(); if (m) ui.toast(m); }}><span><b>Save a backup</b></span><${Icon} name="right"/></button>
      <button class="row-btn" onClick=${() => file.current.click()}><span><b>Restore a backup</b></span><${Icon} name="right"/></button>
      <input ref=${file} type="file" id="restore" accept="application/json,.json" hidden onChange=${restore}/>
      ${sure ? html`<div class="row tall"><div><b>Delete all your data?</b><small>You can't undo this after closing the message.</small></div><div class="pair"><button class="btn quiet small" onClick=${() => setSure(false)}>Keep it</button><button class="btn small danger" onClick=${() => { const old = structuredClone(s); replaceAll(blank()); setSure(false); onClose(); ui.toast('All data deleted', () => replaceAll(old)); }}>Delete everything</button></div></div>`
        : html`<button class="row-btn" onClick=${() => setSure(true)}><span><b class="danger">Delete all data</b></span></button>`}</div>`}
    <p class="note fine">Food values: USDA National Nutrient Database, plus typical Estonian labels for kohupiim, skyr, kefir, kama and rye bread.</p>
  <//>`;
}
