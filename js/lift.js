// Everything about one exercise: how to do it, records and history, plus the sheets for choosing a weight.
import { html, useState } from '../vendor/preact-htm.js';
import { LIFTS, MUSCLES } from './plan.js';
import { loadsFor, barWeight, usesBar, platesFor, ladder, sideText, pairsOf, stockKg, stepUp, stepDown, fit, goalReps, nextSets, planText, setsText, bestReps, maxHistory, oneRepMax, dateText, dateShort, dayName, fmt } from './logic.js';
import { useStore, change } from './store.js';
import { useUI, Sheet, Switch, Choice } from './ui.js';
import { Icon, LoadedBar, PlateFace, MiniPlates, BodyMap, Figure, TrendChart } from './graphics.js';

/* ---------- build the bar: tap plates on and off ---------- */

export function LoadSheet({ title = 'Plate calculator', id, kg, first, onSave, onClose }) {
  const { settings } = useStore();
  const [which, setWhich] = useState(id && LIFTS[id].kind === 'curlbar' ? 'curlBar' : 'bar');
  const bar = id ? barWeight(id, settings) : settings[which];
  const [list, setList] = useState(() => first ?? platesFor(kg ?? bar, bar, settings.stock).list);
  const [all, setAll] = useState(true);
  const total = Math.round((bar + 2 * list.reduce((a, b) => a + b, 0)) * 100) / 100;
  const loads = [...new Set(loadsFor(id ?? (which === 'bar' ? 'squat' : 'curl'), settings))];
  const go = to => to != null && setList(platesFor(to, bar, settings.stock).list);
  const left = p => (pairsOf(settings.stock).find(([k]) => k === p)?.[1] ?? 0) - list.filter(x => x === p).length;
  const take = () => setList(l => l.slice(0, -1));
  return html`<${Sheet} title=${title} onClose=${onClose} foot=${onSave && html`<button class="btn" onClick=${() => { onSave(total, all); onClose(); }}>Set ${fmt(total)} kg</button>`}>
    ${!id && html`<${Choice} label="Bar" value=${which} options=${[['bar', `Regular bar, ${fmt(settings.bar)} kg`], ['curlBar', `Curl bar, ${fmt(settings.curlBar)} kg`]]} onPick=${v => { setWhich(v); setList([]); }}/>`}
    <div class="well"><${LoadedBar} list=${list} radius=${60} label=${`${fmt(total)} kg. ${sideText(list)}`} onTake=${take}/></div>
    <div class="dialer">
      <button class="icon-btn solid big" aria-label="Lighter" disabled=${stepDown(total, loads) == null} onClick=${() => go(stepDown(total, loads))}><${Icon} name="minus"/></button>
      <p aria-live="polite"><b>${fmt(total)}</b> kg<small>${sideText(list)}</small></p>
      <button class="icon-btn solid big" aria-label="Heavier" disabled=${stepUp(total, loads) == null} onClick=${() => go(stepUp(total, loads))}><${Icon} name="plus"/></button>
    </div>
    <div class="picker">${pairsOf(settings.stock).map(([p]) => html`<button key=${p} disabled=${left(p) < 1} aria-label=${`Add ${p} kg to each side, ${left(p)} pairs left`} onClick=${() => setList(l => [...l, p].sort((a, b) => b - a))}><${PlateFace} kg=${p}/><small>${left(p)} pair${left(p) === 1 ? '' : 's'} left</small></button>`)}</div>
    <div class="between"><button class="text-btn" disabled=${!list.length} onClick=${take}>Take the last one off</button><button class="text-btn" disabled=${!list.length} onClick=${() => setList([])}>Empty the bar</button></div>
    ${onSave && html`<${Switch} id="all-sets" label="Use it for the sets after this one too" checked=${all} onChange=${setAll}/>`}
  <//>`;
}

export function DialSheet({ title, id, kg, onSave, onClose }) {
  const { settings } = useStore(), loads = loadsFor(id, settings);
  const [at, setAt] = useState(fit(kg, loads)), [all, setAll] = useState(true);
  return html`<${Sheet} title=${title} onClose=${onClose} foot=${html`<button class="btn" onClick=${() => { onSave(at, all); onClose(); }}>${at ? `Set ${fmt(at)} kg` : 'Set body weight'}</button>`}>
    <p class="note">${LIFTS[id].kind === 'body' ? 'Weight you add with the dumbbell.' : "Your dumbbell's settings."} You can change this list in Settings.</p>
    <div class="dial" role="group" aria-label="Dumbbell weight">${loads.map(x => html`<button key=${x} class=${x ? '' : 'wide'} aria-pressed=${x === at} onClick=${() => setAt(x)}>${x ? fmt(x) : 'Body weight'}</button>`)}</div>
    <${Switch} id="all-sets" label="Use it for the sets after this one too" checked=${all} onChange=${setAll}/>
  <//>`;
}

/* ---------- one exercise in full ---------- */

export function muscleNames(works) {
  const pick = v => Object.entries(works).filter(([, x]) => x === v).map(([m]) => MUSCLES[m]);
  return { main: pick(1), helps: pick(0.5) };
}
const list = names => names.map((n, i) => (i ? n.toLowerCase() : n)).join(', ');

export function LiftSheet({ id, onClose }) {
  const ui = useUI(), s = useStore(), L = LIFTS[id], { settings } = s;
  const mine = s.sessions.filter(x => x.lifts?.[id]).sort((a, b) => (a.date < b.date ? 1 : -1));
  const max = maxHistory(s.sessions, id), best = bestReps(s.sessions, id), timed = L.kind === 'time';
  const next = L.old ? null : nextSets(id, s.sessions, settings, L.sets, { date: ui.date });
  const plates = next && usesBar(id) ? ladder(next.sets.map(x => x.kg), barWeight(id, settings), settings.stock).at(next.sets[0].kg) : null;
  const names = muscleNames(L.works), most = Math.max(...best.map(b => b.r), 1);
  const top = max.length ? max.reduce((m, x) => (x.v > m.v ? x : m)) : null;
  // The road ahead: the reps that unlock each next weight.
  const steps = []; if (next && !timed && L.kind !== 'body') { let kg = next.sets.at(-1).kg; const loads = loadsFor(id, settings); for (let i = 0; i < 3 && kg != null; i++) { const g = goalReps(id, kg, settings), up = stepUp(kg, loads); if (g == null || up == null) break; steps.push({ kg, g, up }); kg = up; } }
  return html`<${Sheet} title=${L.name} tall onClose=${onClose}>
    <div class="stage"><${Figure} id=${id} disc=${plates?.[0]}/><${BodyMap} works=${L.works} crop label=${`Main muscles: ${list(names.main)}`}/></div>
    <p class="muscles"><b>${list(names.main)}</b>${names.helps.length > 0 && html`<span> with ${names.helps.join(', ').toLowerCase()}</span>`}</p>

    ${L.how.length > 0 && html`<h3>How to do it</h3><ol class="how">${L.how.map((t, i) => html`<li key=${i}>${t}</li>`)}</ol>`}

    <h3>Your note</h3>
    <button class="note-card" onClick=${() => ui.stack('note', { id })}><${Icon} name="note"/><span>${settings.notes[id] || 'Add one, for example which hole the safety bars go in. It shows up every time you do this exercise.'}</span></button>

    ${next && html`<h3>Next time</h3>
    <div class="group"><div class="row"><span class="grow"><b>${planText(id, next.sets)}</b><small>${next.text}</small></span>${plates && html`<${MiniPlates} list=${plates}/>`}</div>
      ${steps.map(x => html`<div class="row slim" key=${x.kg}><span class="grow">${x.kg ? `${fmt(x.kg)} kg` : 'Body weight'} for ${x.g} reps</span><span class="num soft">then ${fmt(x.up)} kg</span></div>`)}</div>`}

    <h3>Records</h3>
    ${best.length ? html`
      ${top && html`<div class="tiles"><div><small>Estimated one-rep max</small><b>${fmt(Math.round(top.v))} kg</b><small>${dateText(top.date)}</small></div><div><small>Heaviest set</small><b>${fmt(best[0].kg)} kg × ${best[0].r}</b><small>${dateText(best[0].date)}</small></div></div>`}
      ${max.length > 1 && html`<${TrendChart} line=${max} from=${max[0].date} to=${max.at(-1).date} name="Estimated one-rep max" height=${150} round=${0}/>`}
      <div class="bars"><p class="bars-head">${timed ? 'Longest hold' : `Most reps${best.length > 1 || best[0].kg ? ' at each weight' : ''}`}</p>${best.slice(0, 8).map(b => html`<div key=${b.kg}><span>${timed ? 'Hold' : b.kg ? `${fmt(b.kg)} kg` : 'Body weight'}</span><i><i style=${{ width: `${Math.max(4, b.r / most * 100)}%` }}/></i><b>${b.r}${timed ? ' s' : ''}</b></div>`)}</div>`
    : html`<p class="empty">Nothing yet. Your best sets show up here after the first workout with this exercise.</p>`}

    ${mine.length > 0 && html`<h3>History</h3><div class="group">${mine.slice(0, 30).map(x => html`<div class="row slim" key=${x.id}><span class="grow">${dayName(x.date).slice(0, 3)} ${dateShort(x.date)}</span><span class="num">${setsText(id, x.lifts[id].sets)}</span></div>`)}</div>`}
  <//>`;
}

export function NoteSheet({ id, onClose }) {
  const s = useStore(), [text, setText] = useState(s.settings.notes[id] ?? '');
  const save = () => { change(x => { const t = text.trim(); if (t) x.settings.notes[id] = t; else delete x.settings.notes[id]; }); onClose(); };
  return html`<${Sheet} title=${`Note for ${LIFTS[id].short.toLowerCase()}`} onClose=${onClose} foot=${html`<button class="btn" onClick=${save}>Save note</button>`}>
    <textarea id="lift-note" rows="3" maxlength="200" placeholder="Safety bars in hole 7, hands on the rings" value=${text} onInput=${e => setText(e.target.value)}/>
  <//>`;
}

export { oneRepMax, stockKg };
