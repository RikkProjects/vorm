// Your profile: everything the setup asked, daily targets, the app's own settings, other profiles and backups.
import { html, useRef, useState } from '../vendor/preact-htm.js';
import { GEAR } from './gear.js';
import { GOALS, LEVELS, foodFor } from './coach.js';
import { WISHES, wishesOf } from './wishes.js';
import { stockKg } from './loads.js';
import { monday, addDays, clock } from './logic.js';
import { LANGS, language, t, tr, fmt, kg, unit, low, dateText, dayShort } from './i18n.js';
import { useStore, get, change, exportBackup, readBackup, replaceAll, isDemo, profiles, profileName, switchProfile, addProfile, removeProfile, bodyWeight, speak } from './store.js';
import { useUI, Sheet, Choice, Switch, android } from './ui.js';
import { trySound, lengthOf, apple } from './sound.js';
import { Icon } from './graphics.js';
import { hasWeights } from './setup.js';
import { musicName } from './music.js';
import { ColoursRow } from './colours.js';

export const Avatar = () => { const s = useStore(), first = s.profile.name.trim().charAt(0).toLocaleUpperCase(); return first ? html`<b>${first}</b>` : html`<${Icon} name="person"/>`; };

// Choosing a sound plays it, and its button shows that it does. In silent mode that is all an iPhone lets you notice.
function Sounds({ settings, set }) {
  const [state, setState] = useState(null), turn = useRef(0);                         // playing, failed, or null
  const hear = async () => {
    const mine = ++turn.current, from = Date.now(); setState('playing');
    const ok = await trySound();
    if (mine !== turn.current) return;
    if (ok) setTimeout(() => { if (mine === turn.current) setState(null); }, Math.max(0, lengthOf(get().settings.tone, 'sample') * 1000 - (Date.now() - from))); else setState('failed');
  };
  const pick = v => { set(x => { x.tone = v; }); hear(); }, names = [['chime', t`Chime`], ['wood', t`Wood`], ['beep', t`Beep`]];
  return html`<${Switch} id="sound" label=${t`Sounds at the end of a rest`} note=${t`A short sound for each of the last five seconds, then a longer one when your set starts. Intervals work the same way.`} checked=${settings.sound} onChange=${v => { set(x => { x.sound = v; }); if (v) hear(); }}/>
    ${settings.sound && html`<div class="stacked"><p>${t`Which sound?`}</p><${Choice} label=${t`Which sound?`} value=${settings.tone} options=${names.map(([v, name]) => [v, html`${state === 'playing' && v === settings.tone && html`<span class="playing" aria-hidden="true"><i/><i/><i/></span>`}${name}`])} onPick=${pick}/>
      ${state === 'failed' ? html`<p class="note error" role="alert">${t`Your phone didn't start the sound. Close Vorm completely, open it again and try once more.`}</p>`
        : html`<p class="note">${t`Tap one to hear it.`} ${apple ? !settings.loud && t`If you hear nothing, your iPhone is in silent mode. That mutes Vorm too, even while your music plays on.` : t`If you hear nothing, turn up the volume.`}</p>`}</div>
    ${apple && html`<${Switch} id="loud" label=${t`Play in silent mode too`} note=${t`The sounds then play even when your iPhone is in silent mode, but music from other apps stops.`} checked=${settings.loud} onChange=${v => { set(x => { x.loud = v; }); hear(); }}/>`}`}`;
}

export function ProfileSheet({ onClose }) {
  const ui = useUI(), s = useStore(), { profile: p, gear, settings } = s, goals = settings.targets;
  const file = useRef(null), [sure, setSure] = useState(false), all = profiles();
  if (!s.plan) return null;                                    // a new profile is on its way
  const set = fn => change(x => fn(x.settings));
  const Go = ({ label, value, onClick, icon }) => html`<button class="row" onClick=${onClick}>${icon && html`<${Icon} name=${icon}/>`}<span class="grow">${label}${value && html`<small>${value}</small>`}</span><${Icon} name="right"/></button>`;
  const Num = ({ label, value, unitName, min, max, note, onSave }) => html`<button class="row slim" onClick=${() => ui.stack('number', { title: label, value, unit: tr(unitName), whole: true, min, max, note, onSave })}><span class="grow">${label}</span><span class="num soft">${unitName ? unit(value, unitName) : fmt(value)}</span><${Icon} name="right"/></button>`;
  const restore = async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try { const next = await readBackup(f), old = structuredClone(s); replaceAll(next); onClose(); ui.toast(t`Backup restored`, () => replaceAll(old)); }
    catch { ui.toast(t`That file isn't a Vorm backup`); }
  };
  const starts = Array.from({ length: 9 }, (_, i) => addDays(monday(ui.date), (i - 4) * 7));
  if (!starts.includes(settings.startDate)) starts.unshift(settings.startDate);
  const worked = foodFor({ ...p, weight: bodyWeight(s) }, s.plan), known = p.sex && p.age && p.height && bodyWeight(s), own = known && ['kcal', 'p', 'c', 'f'].some(k => worked[k] !== goals[k]);
  const body = [p.sex && p.age && t`${p.age} years`, p.height && unit(p.height, 'cm'), bodyWeight(s) && kg(bodyWeight(s))].filter(Boolean).join(', ');
  const tools = gear.have.map((k, i) => (i ? low(tr(GEAR[k])) : tr(GEAR[k])));
  return html`<${Sheet} title=${profileName()} tall onClose=${onClose} lead=${html`<span class="avatar big"><${Avatar}/></span>`}>
    <div class="group">
      <${Go} label=${t`About you`} value=${body} onClick=${() => ui.stack('edit', { part: 'you' })}/>
      <${Go} label=${t`Your goal`} value=${tr(GOALS[p.goal])} onClick=${() => ui.stack('edit', { part: 'goal' })}/>
      <${Go} label=${t`Focus`} value=${wishesOf(p).map(w => tr(WISHES[w])).join(', ') || t`Whole body`} onClick=${() => ui.stack('edit', { part: 'wish' })}/>
      <${Go} label=${t`Experience and strength`} value=${tr(LEVELS[p.level])} onClick=${() => ui.stack('edit', { part: 'level' })}/>
      <${Go} label=${t`Training days`} value=${`${p.days.map(i => dayShort(addDays('2027-01-04', i))).join(', ')}. ${t`${p.minutes} minutes`}`} onClick=${() => ui.stack('days')}/>
      <${Go} label=${t`Equipment`} value=${tools.length ? tools.join(', ') : t`No equipment`} onClick=${() => ui.stack('edit', { part: 'gear' })}/>
      ${hasWeights(gear) && html`<${Go} label=${t`Your weights`} value=${stockKg(gear.plates) ? t`${stockKg(gear.plates)} kg of plates` : t`Plates, bars and dumbbells`} onClick=${() => ui.stack('edit', { part: 'weights' })}/>`}
      ${['barbell', 'ezbar', 'smith'].some(k => gear.have.includes(k)) && html`<${ColoursRow}/>`}</div>

    <h3>${t`Plan`}</h3>
    <div class="group"><${Go} label=${t`Change the plan`} value=${t`Swap exercises, see your sets per muscle and why the plan looks like this.`} onClick=${() => ui.stack('plan')}/>
      <label class="row" for="start-date"><span class="grow">${t`First week starts on`}</span><select id="start-date" value=${settings.startDate} onChange=${e => set(x => { x.startDate = e.target.value; })}>${starts.map(d => html`<option key=${d} value=${d}>${dateText(d)}</option>`)}</select></label></div>

    <h3>${t`Daily targets`}</h3>
    <div class="group"><${Num} label=${t`Calories`} value=${goals.kcal} unitName="kcal" min=${goals.floor ?? 1500} max=${7000} note=${t`At least ${goals.floor ?? 1500}, because your body needs that much even at rest.`} onSave=${n => set(x => { x.targets.kcal = n; })}/>
      <${Num} label=${t`Protein`} value=${goals.p} unitName="g" min=${40} max=${400} onSave=${n => set(x => { x.targets.p = n; })}/>
      <${Num} label=${t`Carbs`} value=${goals.c} unitName="g" min=${20} max=${900} onSave=${n => set(x => { x.targets.c = n; })}/>
      <${Num} label=${t`Fat`} value=${goals.f} unitName="g" min=${30} max=${300} onSave=${n => set(x => { x.targets.f = n; })}/>
      <${Num} label=${t`Steps`} value=${goals.steps} unitName="" min=${1000} max=${40000} onSave=${n => set(x => { x.targets.steps = n; })}/>
      ${own && html`<button class="row slim" onClick=${() => { const old = { ...goals }; set(x => { x.targets = { ...worked, steps: x.targets.steps }; }); ui.toast(t`Targets updated`, () => set(x => { x.targets = old; })); }}><span class="grow">${t`Calculate from your profile`}</span><span class="num soft">${unit(worked.kcal, 'kcal')}</span></button>`}</div>

    ${!android && html`<h3>${t`Apple Health`}</h3>
    <div class="group"><${Go} icon="heart" label=${t`Steps and weight from Health`} value=${settings.health ? t`On. Use the Paste button on Today.` : t`Set it up once with a shortcut.`} onClick=${() => ui.stack('health')}/></div>`}

    <h3>${t`Music`}</h3>
    <div class="group"><${Go} icon="music" label=${t`Music while you train`} value=${musicName() || t`Control your music without leaving your workout.`} onClick=${() => ui.stack('music')}/></div>

    <h3>${t`Rest timer`}</h3>
    <div class="group pad">${[['restMain', t`Between heavy sets`, [120, 150, 180, 210]], ['restOther', t`Between other sets`, [60, 75, 90, 120]]].map(([k, name, opts]) => html`<div key=${k} class="stacked"><p>${name}</p><${Choice} label=${name} value=${settings[k]} options=${opts.map(o => [o, clock(o)])} onPick=${o => set(x => { x[k] = o; })}/></div>`)}
      <${Sounds} settings=${settings} set=${set}/></div>

    <h3>${t`App`}</h3>
    <div class="group pad"><div class="stacked"><p>${t`Language`}</p><${Choice} label=${t`Language`} value=${language()} options=${Object.entries(LANGS)} onPick=${async v => { set(x => { x.lang = v; }); await speak(); change(() => {}); }}/></div>
      <div class="stacked"><p>${t`Appearance`}</p><${Choice} label=${t`Appearance`} value=${settings.theme} options=${[['dark', t`Dark`], ['light', t`Light`], ['auto', t`Auto`]]} onPick=${v => set(x => { x.theme = v; })}/></div></div>

    ${!isDemo() && html`<h3>${t`Profiles`}</h3>
    <p class="note">${t`For anyone else who trains with this phone. Each profile has its own plan, food and history.`}</p>
    <div class="group">${all.map(x => html`<button class="row slim" key=${x.id} aria-current=${x.active} disabled=${x.active && all.length === 1} onClick=${() => { if (!x.active) { ui.go('today'); switchProfile(x.id); } }}><span class="grow">${x.name}</span>${x.active && html`<${Icon} name="check"/>`}</button>`)}
      <button class="row slim" onClick=${() => { ui.go('today'); addProfile(); }}><${Icon} name="plus"/><span class="grow">${t`Add a profile`}</span></button></div>

    <h3>${t`Backup`}</h3>
    <p class="note">${t`Your data is only on this phone. If you delete the app, it is gone. So save a copy now and then, for example to iCloud Drive or Google Drive.`}</p>
    <div class="group"><button class="row slim" onClick=${async () => { const m = await exportBackup(); if (m) ui.toast(m); }}><${Icon} name="save"/><span class="grow">${t`Save a backup`}</span></button>
      <button class="row slim" onClick=${() => file.current.click()}><${Icon} name="restore"/><span class="grow">${t`Restore a backup`}</span></button>
      <input ref=${file} type="file" id="restore" accept="application/json,.json" hidden onChange=${restore}/>
      ${sure ? html`<div class="row"><div class="grow"><b>${t`Delete this profile and all its data?`}</b><small>${t`You can't undo this.`}</small><div class="pair"><button class="btn quiet small" onClick=${() => setSure(false)}>${t`Keep it`}</button><button class="btn small danger" onClick=${() => { ui.go('today'); removeProfile(); }}>${t`Delete everything`}</button></div></div></div>`
        : html`<button class="row slim danger" onClick=${() => setSure(true)}><${Icon} name="trash"/><span class="grow">${t`Delete this profile`}</span></button>`}</div>`}
    <p class="fine">${t`Vorm is a training and food log, not medical advice.`} ${t`Food values: USDA FNDDS and National Nutrient Database, typical Estonian labels and home recipes. Packaged foods: Open Food Facts, ODbL. Calories: the Mifflin-St Jeor equation. Exercise drawings: Everkinetic, CC BY-SA 4.0, restyled. Muscle map: Hicham El Abbassi, MIT. Icons: Lucide.`}</p>
  <//>`;
}
