// Changing the plan by hand: swap, add, move or remove exercises, and set your own sets and reps.
import { html, useState } from '../vendor/preact-htm.js';
import { EX, PATTERNS } from './exercises.js';
import { itemFor, swaps, broken, workoutName, cardioName, minutesFor } from './coach.js';
import { owns, canDo } from './gear.js';
import { addDays, eachText } from './logic.js';
import { t, tr, fmt, dayName, dayShort, unit } from './i18n.js';
import { useStore, change } from './store.js';
import { useUI, Sheet, Choice, Stepper } from './ui.js';
import { Icon, Thumb } from './graphics.js';
import { PlanPanel } from './planinfo.js';

const DATE = i => addDays('2027-01-04', i);
export const repsText = i => (EX[i.id].kind === 'time' ? t`${i.sets} sets of ${i.lo} to ${i.hi} seconds` : t`${i.sets} sets of ${i.lo} to ${i.hi} reps`) + (EX[i.id].each ? ` ${eachText(i.id)}` : '');
const edit = (day, fn) => change(s => fn(s.plan.week[day].items, s));

export function PlanSheet({ onClose }) {
  const ui = useUI(), s = useStore(), { plan } = s, lost = broken(s);
  return html`<${Sheet} title=${t`Your plan`} tall onClose=${onClose}>
    ${lost.length > 0 && html`<p class="note error">${t`You no longer have the equipment for: ${lost.map(id => tr(EX[id].name)).join(', ')}. Tap one to swap it.`}</p>`}
    <${PlanPanel}/>
    <div class="group"><button class="row" onClick=${() => ui.stack('days')}><${Icon} name="calendar"/><span class="grow"><b>${t`Change your training days`}</b><small>${plan.week.flatMap((d, i) => (d.type === 'lift' ? [dayShort(DATE(i))] : [])).join(', ')}. ${t`${s.profile.minutes} minutes`}</small></span><${Icon} name="right"/></button>
      <button class="row slim" onClick=${() => ui.stack('replan', { why: 'browse' })}><${Icon} name="swap"/><span class="grow">${t`Try another plan`}</span><${Icon} name="right"/></button></div>
    ${plan.week.map((d, i) => d.type === 'lift' && html`<div key=${i}><div class="day-head"><h3>${dayName(DATE(i))}<span>${workoutName(d.name)}, ${t`about ${minutesFor(d.items, s.settings)} min`}</span></h3><button class="icon-btn" aria-label=${t`${dayName(DATE(i))}: move or remove`} onClick=${() => ui.stack('day', { day: i })}><${Icon} name="more"/></button></div>
      <ul class="plan">${d.items.map((it, n) => html`<li key=${it.id}><button class=${lost.includes(it.id) ? 'lost' : ''} onClick=${() => ui.stack('slot', { day: i, n })}><${Thumb} id=${it.id}/><span class="grow"><b>${tr(EX[it.id].name)}</b><small>${repsText(it)}</small></span><${Icon} name="right"/></button></li>`)}
        <li><button class="add-row" disabled=${d.items.length > 9} onClick=${() => ui.stack('library', { without: d.items.map(x => x.id), onPick: id => edit(i, (list, st) => { list.push(itemFor(id, st)); }) })}><${Icon} name="plus"/><span class="grow">${t`Add an exercise`}</span></button></li></ul></div>`)}
    <h3>${t`Cardio`}</h3>
    <${Choice} label=${t`Cardio`} value=${plan.cardio} wrap options=${['walk', 'run', 'bike', 'row'].map(k => [k, cardioName(k)])} onPick=${k => change(x => { x.plan.cardio = k; })}/>
    <div class="cardio-days">${plan.week.map((d, i) => d.type !== 'lift' && html`<div class="stacked" key=${i}><p>${dayName(DATE(i))}</p><${Choice} label=${dayName(DATE(i))} value=${d.type !== 'walk' ? 'rest' : d.hard ? 'hard' : 'easy'} options=${[['rest', t`Rest`], ['easy', t`Easy`], ['hard', t`Intervals`]]} onPick=${v => change(x => { x.plan.week[i] = v === 'rest' ? { type: 'rest' } : { type: 'walk', ...(v === 'hard' ? { hard: true } : {}) }; })}/></div>`)}</div>
  <//>`;
}

export function SlotSheet({ day, n, onClose }) {
  const ui = useUI(), s = useStore(), list = s.plan.week[day].items, it = list[n];
  if (!it) return null;
  const L = EX[it.id], timed = L.kind === 'time', step = timed ? 5 : 1, set = (k, v) => edit(day, items => { items[n][k] = v; });
  const move = by => { edit(day, items => { [items[n], items[n + by]] = [items[n + by], items[n]]; }); onClose(); };
  const swap = id => { edit(day, (items, st) => { items[n] = itemFor(id, st, EX[id].of ? it.role : undefined); }); onClose(); };
  const remove = () => { const old = structuredClone(it); edit(day, items => { items.splice(n, 1); }); onClose(); ui.toast(t`${tr(L.name)}: removed`, () => edit(day, items => { items.splice(n, 0, old); })); };
  return html`<${Sheet} title=${tr(L.name)} onClose=${onClose}>
    <div class="group"><div class="row"><span class="grow">${t`Sets`}</span><${Stepper} label=${t`Sets`} value=${it.sets} min=${1} max=${8} onChange=${v => set('sets', v)}/></div>
      <div class="row"><span class="grow">${timed ? t`Hold for at least` : t`Fewest reps`}</span><${Stepper} label=${timed ? t`Hold for at least` : t`Fewest reps`} value=${it.lo} show=${timed ? unit(it.lo, 's') : fmt(it.lo)} step=${step} min=${step} max=${it.hi - step} onChange=${v => set('lo', v)}/></div>
      <div class="row"><span class="grow">${timed ? t`Hold for up to` : t`Most reps`}</span><${Stepper} label=${timed ? t`Hold for up to` : t`Most reps`} value=${it.hi} show=${timed ? unit(it.hi, 's') : fmt(it.hi)} step=${step} min=${it.lo + step} max=${timed ? 300 : 40} onChange=${v => set('hi', v)}/></div></div>
    <div class="group"><button class="row slim" onClick=${() => ui.stack('swap', { id: it.id, without: list.map(x => x.id), onPick: swap })}><${Icon} name="swap"/><span class="grow">${t`Swap for another exercise`}</span><${Icon} name="right"/></button>
      <button class="row slim" onClick=${() => ui.stack('lift', { id: it.id })}><${Icon} name="info"/><span class="grow">${t`How to do it`}</span><${Icon} name="right"/></button>
      ${n > 0 && html`<button class="row slim" onClick=${() => move(-1)}><${Icon} name="up"/><span class="grow">${t`Move up`}</span></button>`}
      ${n < list.length - 1 && html`<button class="row slim" onClick=${() => move(1)}><${Icon} name="down"/><span class="grow">${t`Move down`}</span></button>`}
      <button class="row slim danger" disabled=${list.length < 2} onClick=${remove}><${Icon} name="trash"/><span class="grow">${t`Remove from the plan`}</span></button></div>
  <//>`;
}

const Pick = ({ ids, onPick }) => html`<ul class="plan">${ids.map(id => html`<li key=${id}><button onClick=${() => onPick(id)}><${Thumb} id=${id}/><span class="grow"><b>${tr(EX[id].name)}</b><small>${tr(PATTERNS[EX[id].p])}</small></span><${Icon} name="plus"/></button></li>`)}</ul>`;

export function SwapSheet({ id, without = [], onPick, onRemove, onClose }) {
  const s = useStore(), { same, near } = swaps(id, s), left = list => list.filter(x => !without.includes(x)), pick = x => { onClose(); onPick(x); };
  return html`<${Sheet} title=${t`Instead of ${tr(EX[id].short)}`} tall onClose=${onClose}>
    ${left(same).length > 0 && html`<h3>${t`The same movement`}</h3><${Pick} ids=${left(same)} onPick=${pick}/>`}
    ${left(near).length > 0 && html`<h3>${t`The same muscles`}</h3><${Pick} ids=${left(near)} onPick=${pick}/>`}
    ${!left(same).length && !left(near).length && html`<p class="empty">${t`Nothing else fits your equipment. Add more in your profile.`}</p>`}
    ${onRemove && html`<div class="group"><button class="row slim danger" onClick=${() => { onClose(); onRemove(); }}><${Icon} name="trash"/><span class="grow">${t`Leave it out today`}</span></button></div>`}<//>`;
}

// Every exercise you have the equipment for. With onPick it picks one, otherwise it opens it.
export function LibrarySheet({ onClose, onPick, without = [] }) {
  const ui = useUI(), s = useStore(), [all, setAll] = useState(false), have = owns(s.gear);
  const groups = Object.entries(Object.groupBy ? Object.groupBy(Object.keys(EX), id => PATTERNS[EX[id].p]) : Object.keys(EX).reduce((o, id) => { (o[PATTERNS[EX[id].p]] ??= []).push(id); return o; }, {}));
  const show = ids => ids.filter(id => !without.includes(id) && (all || canDo(EX[id], have)));
  return html`<${Sheet} title=${onPick ? t`Add an exercise` : t`All exercises`} tall steady onClose=${onClose}>
    <${Choice} label=${t`Show`} value=${all} options=${[[false, t`With my equipment`], [true, t`Everything`]]} onPick=${setAll}/>
    ${groups.map(([name, ids]) => show(ids).length > 0 && html`<div key=${name}><h3>${tr(name)}</h3><ul class="plan">${show(ids).map(id => html`<li key=${id}><button onClick=${() => { if (onPick) { onClose(); onPick(id); } else ui.stack('lift', { id }); }}><${Thumb} id=${id}/><span class="grow"><b>${tr(EX[id].name)}</b></span><${Icon} name=${onPick ? 'plus' : 'right'}/></button></li>`)}</ul></div>`)}<//>`;
}
