import { html, useRef, useState } from '../vendor/preact-htm.js';
import { TARGETS, STOCK, DIALS } from './plan.js';
import { monday, addDays, dateText, stockKg, loadsFor, fmt, clock } from './logic.js';
import { useStore, change, exportBackup, readBackup, replaceAll, blank, isDemo } from './store.js';
import { useUI, Sheet, Choice, Switch } from './ui.js';
import { Icon, PlateFace } from './graphics.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function SettingsSheet({ onClose }) {
  const ui = useUI(), s = useStore(), { settings } = s, t = settings.targets;
  const file = useRef(null), [sure, setSure] = useState(false);
  const set = fn => change(x => fn(x.settings));
  const Num = ({ label, value, unit, whole, min, max, note, onSave }) => html`<button class="row slim" onClick=${() => ui.stack('number', { title: label, value, unit, whole, min, max, note, onSave })}><span class="grow">${label}</span><span class="num soft">${value == null ? 'Add' : `${fmt(value)}${unit ? ` ${unit}` : ''}`}</span><${Icon} name="right"/></button>`;
  const restore = async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try { const next = await readBackup(f), old = structuredClone(s); replaceAll(next); onClose(); ui.toast('Backup restored', () => replaceAll(old)); }
    catch { ui.toast("That file isn't a Vorm backup"); }
  };
  const starts = Array.from({ length: 9 }, (_, i) => addDays(monday(ui.date), (i - 4) * 7));
  if (!starts.includes(settings.startDate)) starts.unshift(settings.startDate);
  const heaviest = loadsFor('squat', settings).at(-1);
  return html`<${Sheet} title="Settings" tall onClose=${onClose}>
    <h3>Your plates</h3>
    <div class="group stock">${Object.keys(STOCK).map(Number).sort((a, b) => b - a).map(kg => html`<div class="row" key=${kg}><${PlateFace} kg=${kg}/><span class="grow"><b>${kg} kg</b></span>
      <div class="step small"><button aria-label=${`One pair of ${kg} kg less`} disabled=${settings.stock[kg] < 2} onClick=${() => set(x => { x.stock = { ...x.stock, [kg]: x.stock[kg] - 2 }; })}><${Icon} name="minus"/></button><b class="num" aria-label=${`${settings.stock[kg]} plates`}>${settings.stock[kg]}</b><button aria-label=${`One pair of ${kg} kg more`} disabled=${settings.stock[kg] > 10} onClick=${() => set(x => { x.stock = { ...x.stock, [kg]: x.stock[kg] + 2 }; })}><${Icon} name="plus"/></button></div></div>`)}
      <div class="row slim"><span class="grow">All together</span><b class="num">${fmt(stockKg(settings.stock))} kg</b></div></div>
    <p class="note">The heaviest you can load is ${fmt(heaviest)} kg with the bar. Plates go on in pairs, so weights change ${fmt(2 * Math.min(...Object.keys(settings.stock).filter(k => settings.stock[k] > 1).map(Number), 20))} kg at a time.</p>

    <h3>Bars and dumbbell</h3>
    <div class="group"><${Num} label="Regular bar" value=${settings.bar} unit="kg" min=${2} max=${30} note="Weigh it once. Many home bars are not exactly 20 kg." onSave=${n => set(x => { x.bar = n; })}/>
      <${Num} label="Curl bar" value=${settings.curlBar} unit="kg" min=${2} max=${20} note="Weigh it once. Most are between 7 and 11 kg." onSave=${n => set(x => { x.curlBar = n; })}/>
      <button class="row" onClick=${() => ui.stack('dialEdit')}><span class="grow">Dumbbell settings<small>${settings.dial.map(x => fmt(x)).join(', ')} kg</small></span><${Icon} name="right"/></button></div>

    <h3>Plan</h3>
    <div class="group"><label class="row slim" for="start-date"><span class="grow">Week 1 starts on Monday</span><select id="start-date" value=${settings.startDate} onChange=${e => set(x => { x.startDate = e.target.value; })}>${starts.map(d => html`<option key=${d} value=${d}>${dateText(d)}</option>`)}</select></label>
      <${Num} label="Start weight" value=${settings.startWeight} unit="kg" min=${40} max=${250} onSave=${n => set(x => { x.startWeight = n; })}/>
      <${Num} label="Goal weight" value=${settings.goalWeight} unit="kg" min=${40} max=${250} onSave=${n => set(x => { x.goalWeight = n; })}/>
      <${Num} label="Height" value=${settings.height} unit="cm" min=${120} max=${230} note="Used for your waist goal." onSave=${n => set(x => { x.height = n; })}/></div>

    <h3>Daily targets</h3>
    <div class="group"><${Num} label="Calories" value=${t.kcal} unit="kcal" whole min=${2000} max=${6000} note="Not below 2,000, so your lifts and muscle hold up." onSave=${n => set(x => { x.targets.kcal = n; })}/>
      <${Num} label="Protein" value=${t.p} unit="g" whole min=${50} max=${400} onSave=${n => set(x => { x.targets.p = n; })}/>
      <${Num} label="Carbs" value=${t.c} unit="g" whole min=${20} max=${800} onSave=${n => set(x => { x.targets.c = n; })}/>
      <${Num} label="Fat" value=${t.f} unit="g" whole min=${40} max=${300} onSave=${n => set(x => { x.targets.f = n; })}/>
      <${Num} label="Steps" value=${t.steps} unit="" whole min=${1000} max=${40000} onSave=${n => set(x => { x.targets.steps = n; })}/>
      ${(t.kcal !== TARGETS.kcal || t.p !== TARGETS.p || t.c !== TARGETS.c || t.f !== TARGETS.f) && html`<button class="row slim" onClick=${() => set(x => { x.targets = { ...TARGETS, steps: x.targets.steps }; })}><span class="grow">Back to the plan's numbers</span></button>`}</div>

    <h3>Rest timer</h3>
    <div class="group pad">${[['restMain', 'Between heavy sets', [120, 150, 180, 210]], ['restOther', 'Between other sets', [60, 75, 90, 120]]].map(([k, name, opts]) => html`<div key=${k} class="stacked"><p>${name}</p><${Choice} label=${name} value=${settings[k]} options=${opts.map(o => [o, clock(o)])} onPick=${o => set(x => { x[k] = o; })}/></div>`)}
      <${Switch} id="sound" label="Beep when rest is over" note="Your phone has to be unmuted." checked=${settings.sound} onChange=${v => set(x => { x.sound = v; })}/></div>

    <h3>Look</h3>
    <div class="group pad"><${Choice} label="Look" value=${settings.theme} options=${[['dark', 'Dark'], ['light', 'Light'], ['auto', 'Like the phone']]} onPick=${v => set(x => { x.theme = v; })}/></div>

    ${!isDemo() && html`<h3>Backup</h3>
    <p class="note">Everything lives on this phone only. Save a copy now and then, for example to iCloud Drive.</p>
    <div class="group"><button class="row slim" onClick=${async () => { const m = await exportBackup(); if (m) ui.toast(m); }}><${Icon} name="save"/><span class="grow">Save a backup</span></button>
      <button class="row slim" onClick=${() => file.current.click()}><${Icon} name="restore"/><span class="grow">Restore a backup</span></button>
      <input ref=${file} type="file" id="restore" accept="application/json,.json" hidden onChange=${restore}/>
      ${sure ? html`<div class="row"><div class="grow"><b>Delete all your data?</b><small>You can't undo this after closing the message.</small><div class="pair"><button class="btn quiet small" onClick=${() => setSure(false)}>Keep it</button><button class="btn small danger" onClick=${() => { const old = structuredClone(s); replaceAll(blank()); setSure(false); onClose(); ui.toast('All data deleted', () => replaceAll(old)); }}>Delete everything</button></div></div></div>`
        : html`<button class="row slim danger" onClick=${() => setSure(true)}><${Icon} name="trash"/><span class="grow">Delete all data</span></button>`}</div>`}
    <p class="fine">Food values: USDA National Nutrient Database, plus typical Estonian labels for kohupiim, skyr, kefir, kama and rye bread. Exercise drawings: Everkinetic, CC BY-SA 4.0, restyled. Muscle map: Hicham El Abbassi, MIT. Icons: Lucide.</p>
  <//>`;
}

// The weights on the adjustable dumbbell.
export function DialEditSheet({ onClose }) {
  const ui = useUI(), { settings } = useStore(), set = list => change(x => { x.settings.dial = [...new Set(list)].sort((a, b) => a - b); });
  const which = same(settings.dial, DIALS.ten) ? 'ten' : same(settings.dial, DIALS.thirteen) ? 'thirteen' : null;
  return html`<${Sheet} title="Dumbbell settings" onClose=${onClose}>
    <p class="note">Match this to the numbers on your dumbbell, so the app only suggests weights you can dial in.</p>
    <${Choice} label="Dumbbell type" value=${which} options=${[['ten', '10 settings, to 24.9'], ['thirteen', '13 settings, to 24']]} onPick=${v => set(DIALS[v])}/>
    <div class="dial edit">${settings.dial.map(x => html`<button key=${x} disabled=${settings.dial.length < 2} aria-label=${`Remove ${fmt(x)} kg`} onClick=${() => set(settings.dial.filter(y => y !== x))}>${fmt(x)}<${Icon} name="close"/></button>`)}
      <button class="add" onClick=${() => ui.stack('number', { title: 'Add a weight', value: null, unit: 'kg', min: 1, max: 60, onSave: n => set([...settings.dial, n]) })}><${Icon} name="plus"/>Add</button></div>
  <//>`;
}
