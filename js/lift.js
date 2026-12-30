// Everything about one exercise: how to do it, records and history, plus the sheets for choosing a weight.
import { html, useState } from '../vendor/preact-htm.js';
import { EX, MUSCLES } from './exercises.js';
import { GEAR, owns, canDo } from './gear.js';
import { itemFor } from './coach.js';
import { loadsFor, barWeight, usesBar, platesFor, sideText, pairsOf, pile, stepUp, stepDown, fit } from './loads.js';
import { bestReps, maxHistory } from './strength.js';
import { goalReps, nextSets, ready, setsText, weekOf } from './logic.js';
import { t, tr, fmt, kg as kgText, unit, dateText, dateShort, dayShort, and, low } from './i18n.js';
import { useStore, change } from './store.js';
import { useUI, Sheet, Switch, Choice } from './ui.js';
import { Icon, MiniPlates, BodyMap, Figure, TrendChart } from './graphics.js';
import { LoadedBar, PlateFace } from './bar.js';
import { barOf, perText } from './train.js';

/* ---------- build the bar: tap plates on and off ---------- */

const BARS = [['bar', 'barbell', 'squat'], ['ezBar', 'ezbar', 'curl'], ['smithBar', 'smith', 'smsquat']];

export function LoadSheet({ title = t`Plate calculator`, id, kg, first, onSave, onClose }) {
  const { gear } = useStore(), mine = BARS.filter(([, k]) => gear.have.includes(k));
  const [which, setWhich] = useState(mine[0]?.[0] ?? 'bar');
  const like = id ?? BARS.find(b => b[0] === which)[2], bar = barWeight(like, gear), loads = loadsFor(like, gear), pairs = pairsOf(gear.plates);
  const [list, setList] = useState(() => first ?? platesFor(kg ?? bar, bar, gear.plates).list);
  const [all, setAll] = useState(true);
  const total = Math.round((bar + 2 * list.reduce((a, b) => a + b, 0)) * 100) / 100;
  const go = to => to != null && setList(platesFor(to, bar, gear.plates).list);
  const left = p => (pairs.find(([k]) => k === p)?.[1] ?? 0) - list.filter(x => x === p).length;
  const take = () => setList(l => l.slice(0, -1));
  return html`<${Sheet} title=${title} onClose=${onClose} foot=${onSave && html`<button class="btn" onClick=${() => { onSave(total, all); onClose(); }}>${t`Use ${total} kg`}</button>`}>
    ${!id && mine.length > 1 && html`<${Choice} label=${t`Bar`} value=${which} options=${mine.map(([k, g]) => [k, `${tr(GEAR[g])}, ${kgText(gear[k])}`])} onPick=${v => { setWhich(v); setList([]); }}/>`}
    <div class="well"><${LoadedBar} list=${list} kind=${EX[like].kind} label=${`${kgText(total)}. ${sideText(list)}`} onTake=${take}/></div>
    <div class="dialer">
      <button class="icon-btn solid big" aria-label=${t`Lighter`} disabled=${stepDown(total, loads) == null} onClick=${() => go(stepDown(total, loads))}><${Icon} name="minus"/></button>
      <p aria-live="polite"><b>${fmt(total)}</b> ${tr('kg')}<small>${sideText(list)}</small></p>
      <button class="icon-btn solid big" aria-label=${t`Heavier`} disabled=${stepUp(total, loads) == null} onClick=${() => go(stepUp(total, loads))}><${Icon} name="plus"/></button>
    </div>
    ${pairs.length ? html`<div class="picker">${pairs.map(([p]) => html`<button key=${p} disabled=${left(p) < 1} aria-label=${t`Add ${p} kg to each side`} onClick=${() => setList(l => [...l, p].sort((a, b) => b - a))}><${PlateFace} kg=${p}/><small>${t`${left(p)} pairs left`}</small></button>`)}</div>
      <div class="between"><button class="text-btn" disabled=${!list.length} onClick=${take}>${t`Take off the last plate`}</button><button class="text-btn" disabled=${!list.length} onClick=${() => setList([])}>${t`Take everything off`}</button></div>`
      : html`<p class="empty">${t`You haven't added any plates yet. You can do that in your profile, under Your weights.`}</p>`}
    ${onSave && html`<${Switch} id="all-sets" label=${t`Use this weight for the next sets too`} checked=${all} onChange=${setAll}/>`}
  <//>`;
}

export function DialSheet({ title, id, kg, onSave, onClose }) {
  const { gear } = useStore(), loads = loadsFor(id, gear), { kind } = EX[id];
  const [at, setAt] = useState(fit(kg, loads)), [all, setAll] = useState(true);
  return html`<${Sheet} title=${title} onClose=${onClose} foot=${html`<button class="btn" onClick=${() => { onSave(at, all); onClose(); }}>${at ? t`Use ${at} kg` : t`No extra weight`}</button>`}>
    <p class="note">${kind === 'stack' ? t`Set the pin of the machine to this weight.` : kind === 'body' ? t`The extra weight you hold, such as a dumbbell.` : t`Your dumbbells. You can change this list in your profile.`}</p>
    <div class="dial" role="group" aria-label=${t`Weight##on the bar`}>${loads.map(x => html`<button key=${x} class=${x ? '' : 'wide'} aria-pressed=${x === at} onClick=${() => setAt(x)}>${x ? fmt(x) : t`Body weight`}</button>`)}</div>
    <${Switch} id="all-sets" label=${t`Use this weight for the next sets too`} checked=${all} onChange=${setAll}/>
  <//>`;
}

/* ---------- one exercise in full ---------- */

const muscles = (works, v) => Object.entries(works).filter(([, x]) => x === v).map(([m], i) => (i ? low(tr(MUSCLES[m])) : tr(MUSCLES[m])));

// The equipment an exercise is short of, for the way that needs the least.
function missing(id, gear) {
  const have = owns(gear), ways = EX[id].need.map(way => way.filter(x => !have.has(x))).sort((a, b) => a.length - b.length);
  return ways[0].map(x => (x === 'db1' ? t`a dumbbell` : x === 'db2' ? t`two dumbbells` : low(tr(GEAR[x]))));
}

// Which plates to lay out before you start, and what goes on the bar for every set.
function Prep({ id, heat, sets }) {
  const ui = useUI(), { gear } = useStore(), bar = barOf(id, sets, gear), rows = heat.map(h => ({ name: t`W`, say: t`Warm-up`, kg: h.kg, r: [h.r] }));
  sets.forEach((x, i) => { const row = rows.at(-1); if (row?.from && row.kg === x.kg) { row.r.push(x.r); row.name = `${row.from}–${i + 1}`; row.say = t`Sets ${row.from} to ${i + 1}`; } else rows.push({ from: i + 1, name: String(i + 1), say: t`Set ${i + 1}`, kg: x.kg, r: [x.r] }); });
  const all = pile(rows.map(x => bar.at(x.kg)));
  return html`<h3>${t`Plates to get ready`}</h3>
    <section class="panel prep">
      ${all.length ? html`<ul class="kit">${all.map(([kg, n]) => html`<li key=${kg} aria-label=${t`${n} plates of ${kg} kg`}><${PlateFace} kg=${kg}/><b>${n} × ${kgText(kg)}</b></li>`)}</ul><p class="note">${t`For both sides together.`}</p>` : html`<p class="note">${t`You only need the empty bar.`}</p>`}
      <ol class="loads">${rows.map((x, i) => { const side = bar.at(x.kg); return html`<li key=${i}><span class="n" aria-label=${x.say}>${x.name}</span><span class="grow"><b>${kgText(x.kg)}</b> × ${x.r.every(r => r === x.r[0]) ? fmt(x.r[0]) : x.r.join(', ')}<small>${sideText(side)}</small></span><${MiniPlates} list=${side}/></li>`; })}</ol>
      ${all.length > 0 && html`<button class="text-btn" onClick=${() => ui.stack('colours')}>${t`Change the colours of your plates`}</button>`}
    </section>`;
}

export function LiftSheet({ id, onClose }) {
  const ui = useUI(), s = useStore(), L = EX[id], { settings, gear, plan } = s, can = canDo(L, owns(gear));
  const mine = s.sessions.filter(x => x.lifts?.[id]).sort((a, b) => (a.date < b.date ? 1 : -1));
  const max = maxHistory(s.sessions, id), best = bestReps(s.sessions, id), timed = L.kind === 'time';
  const planned = plan.week.flatMap(d => d.items ?? []).find(i => i.id === id), item = planned ?? itemFor(id, s), next = can ? nextSets(item, s, { date: ui.date }) : null;
  const plates = next && barOf(id, next.sets, gear)?.at(next.sets[0].kg), main = muscles(L.works, 1), helps = muscles(L.works, 0.5).map(low), most = Math.max(...best.map(b => b.r), 1);
  const top = max.length ? max.reduce((m, x) => (x.v > m.v ? x : m)) : null;
  // In the middle of a workout it is about the sets you are doing, otherwise about the next time.
  const live = s.draft?.items?.find(i => i.id === id), today = !can || !usesBar(id) ? null : live ?? (planned && ready(planned, s, { date: ui.date, week: weekOf(settings.startDate, ui.date) }));
  // The road ahead: the reps that unlock each next weight.
  const steps = [];
  if (next && !timed && L.kind !== 'body' && L.kind !== 'band') {
    const loads = loadsFor(id, gear);
    for (let kg = next.sets.at(-1).kg; steps.length < 3 && kg != null;) { const g = goalReps(item, kg, gear), up = stepUp(kg, loads); if (g == null || up == null) break; steps.push({ kg, g, up }); kg = up; }
  }
  return html`<${Sheet} title=${tr(L.name)} tall onClose=${onClose}>
    <div class="stage"><${Figure} id=${id} disc=${plates?.[0]}/><${BodyMap} works=${L.works} crop label=${t`Main muscles: ${main.join(', ')}`}/></div>
    <p class="muscles"><b>${main.join(', ')}</b>${helps.length > 0 && html` <span>${t`with help from ${and(helps)}`}</span>`}</p>
    ${!can && html`<p class="note">${t`You need: ${missing(id, gear).join(', ')}.`}</p>`}

    ${today && html`<${Prep} id=${id} heat=${today.heat} sets=${live ? live.sets : today.plan}/>`}

    <h3>${t`How to do it`}</h3><ol class="how">${L.how.map((x, i) => html`<li key=${i}>${tr(x)}</li>`)}</ol>

    <h3>${t`Your note`}</h3>
    <button class="note-card" onClick=${() => ui.stack('note', { id })}><${Icon} name="note"/><span>${settings.notes[id] || t`Write a note, for example which hole the safety bars go in. You will see it every time you do this exercise.`}</span></button>

    ${next && html`<h3>${t`Next time`}</h3>
    <div class="group"><div class="row"><span class="grow"><b>${perText(id, next.sets)}</b><small>${next.text}</small></span>${plates && html`<${MiniPlates} list=${plates}/>`}</div>
      ${steps.map(x => html`<div class="row slim" key=${x.kg}><span class="grow">${x.kg ? t`${x.kg} kg for ${x.g} reps` : t`Body weight for ${x.g} reps`}</span><span class="num soft">${t`then ${x.up} kg`}</span></div>`)}</div>`}

    <h3>${t`Records`}</h3>
    ${best.length ? html`
      ${top && html`<div class="tiles"><div><small>${t`Estimated max for one rep`}</small><b>${kgText(Math.round(top.v))}</b><small>${dateText(top.date)}</small></div><div><small>${t`Heaviest set`}</small><b>${kgText(best[0].kg)} × ${best[0].r}</b><small>${dateText(best[0].date)}</small></div></div>`}
      ${max.length > 1 && html`<${TrendChart} line=${max} from=${max[0].date} to=${max.at(-1).date} name=${t`Estimated max for one rep`} height=${150} round=${0}/>`}
      <div class="bars"><p class="bars-head">${timed ? t`Longest hold` : t`Most reps at each weight`}</p>${best.slice(0, 8).map(b => html`<div key=${b.kg}><span>${timed ? t`Hold` : b.kg ? kgText(b.kg) : t`Body weight`}</span><i><i style=${{ width: `${Math.max(4, b.r / most * 100)}%` }}/></i><b>${timed ? unit(b.r, 's') : b.r}</b></div>`)}</div>`
    : html`<p class="empty">${t`Nothing yet. Your best sets show up here after the first workout with this exercise.`}</p>`}

    ${mine.length > 0 && html`<h3>${t`History`}</h3><div class="group">${mine.slice(0, 30).map(x => html`<div class="row slim" key=${x.id}><span class="grow">${dayShort(x.date)} ${dateShort(x.date)}</span><span class="num">${setsText(id, x.lifts[id].sets)}</span></div>`)}</div>`}
  <//>`;
}

export function NoteSheet({ id, onClose }) {
  const s = useStore(), [text, setText] = useState(s.settings.notes[id] ?? '');
  const save = () => { change(x => { const v = text.trim(); if (v) x.settings.notes[id] = v; else delete x.settings.notes[id]; }); onClose(); };
  return html`<${Sheet} title=${tr(EX[id].name)} onClose=${onClose} foot=${html`<button class="btn" onClick=${save}>${t`Save note`}</button>`}>
    <label class="stacked" for="lift-note"><p>${t`Your note`}</p><textarea id="lift-note" rows="3" maxlength="200" placeholder=${t`Safety bars in hole 7, hands on the rings`} value=${text} onInput=${e => setText(e.target.value)}/></label>
  <//>`;
}
