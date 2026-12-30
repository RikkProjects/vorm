// The workout screen: choosing a session, logging sets, cardio, and the rest timer.
import { html, useState, useEffect, useRef } from '../vendor/preact-htm.js';
import { EX } from './exercises.js';
import { itemFor, workoutName, cardioName, minutesFor } from './coach.js';
import { loadsFor, usesBar, barWeight, ladder, stepUp, sideText, changeText } from './loads.js';
import { isRecord, recordsIn, bestMax } from './strength.js';
import { WEEKS, EASY_WEEK, TEST_WEEK, weekOf, cardioOf, partsOf, dayIndex, monday, addDays, ready, readyDay, nextSets, goalReps, repsAt, planText, setsText, eachText, handText, countSets, volume, muscleSets, clock } from './logic.js';
import { t, tr, fmt, kg as kgText, unit, low, dayName, dayShort, dateText } from './i18n.js';
import { useStore, change, get, newId } from './store.js';
import { useUI, Sheet, Switch, Choice, useTick, useAwake, readySound, beep, tick } from './ui.js';
import { Icon, MiniPlates, BodyMap, Thumb } from './graphics.js';
import { LoadedBar } from './bar.js';
import { MusicButton, MusicRow } from './music.js';

/* ---------- starting and saving ---------- */

const fresh = ({ id, role, lo, hi, test, text, plan, heat }) => ({ id, role, lo, hi, test, text, left: null, heat: heat.map(h => ({ ...h, done: false })), sets: plan.map(x => ({ ...x, done: false })) });
// day: 0 for Monday and so on, or null for an empty workout.
export function startLifting(day, short, date) {
  change(s => {
    const week = weekOf(s.settings.startDate, date), own = day == null;
    s.draft = {
      id: newId(), type: 'lift', day, name: own ? 'own' : s.plan.week[day].name, date, week: week?.n ?? 0, easy: !own && !!week?.easy, short, start: Date.now(), open: 0, rest: null,
      items: own ? [] : readyDay(s, day, week, date, short).map(fresh),
    };
  });
}
const newItem = (s, id, role) => fresh(ready(itemFor(id, s, role), s, { date: s.draft.date, week: weekOf(s.settings.startDate, s.draft.date) }));
function addLift(id) {
  change(s => { s.draft.items.push(newItem(s, id)); });
  openLift(get().draft.items.length - 1);
}
// Swapped for this workout only, with the plan one tap away.
function swapLift(ui, index, id) {
  const { draft, plan } = get(), old = draft.items[index], role = EX[id].of ? old.role : undefined, items = plan.week[draft.day]?.items ?? [], spot = items.findIndex(i => i.id === old.id);
  change(s => { s.draft.items[index] = newItem(s, id, role); });
  const inPlan = spot > -1 && !items.some(i => i.id === id);
  ui.toast(inPlan ? t`Swapped for today` : t`Swapped`, inPlan ? () => change(s => { s.plan.week[draft.day].items[spot] = itemFor(id, s, role); }) : null, t`Change my plan too`);
}

// cardio: what cardioOf worked out for the day.
export function startCardio(date, { kind, rounds }) { readySound(); change(s => { s.draft = { id: newId(), type: 'walk', kind, date, start: Date.now(), ...(rounds ? { rounds } : {}) }; }); }
export function logCardio(ui, { kind, rounds, mins }, date) {
  const id = newId();
  change(s => { s.sessions.push({ id, type: 'walk', kind, date, start: Date.now(), mins, ...(rounds ? { hard: true } : {}) }); });
  ui.toast(t`${mins} minutes logged`, () => change(s => { s.sessions = s.sessions.filter(x => x.id !== id); }));
}

const toSession = d => ({
  id: d.id, type: 'lift', day: d.day, name: d.name, date: d.date, week: d.week, easy: d.easy, short: d.short, start: d.start, mins: Math.max(1, Math.round((Date.now() - d.start) / 6e4)),
  lifts: Object.fromEntries(d.items.map(i => [i.id, { sets: i.sets.filter(x => x.done).map(({ kg, r }) => ({ kg, r })), left: i.left, range: [i.lo, i.hi], ...(i.role ? { role: i.role } : {}), ...(i.test ? { test: true } : {}) }]).filter(([, l]) => l.sets.length)),
});

// The row you are on: warm-ups first, unless you already started the real sets.
function here(item) {
  const set = item.sets.findIndex(x => !x.done), heat = item.sets.some(x => x.done) ? -1 : item.heat.findIndex(x => !x.done);
  return heat > -1 ? { heat, row: item.heat[heat] } : set > -1 ? { set, row: item.sets[set] } : null;
}
export const barOf = (id, sets, gear) => (usesBar(id) ? ladder(sets.map(x => x.kg), barWeight(id, gear), gear.plates) : null);
export const perText = (id, sets) => [planText(id, sets), eachText(id) || (sets.some(x => x.kg) ? handText(id) : '')].filter(Boolean).join(' ');
export const recordText = r => (EX[r.id].kind === 'time' ? unit(r.r, 's') : r.kg ? `${kgText(r.kg)} × ${r.r}` : t`${r.r} reps`);
export const RecordRows = ({ records }) => html`<div class="group gold">${records.map(r => html`<div class="row slim" key=${r.id}><${Icon} name="trophy"/><span class="grow">${tr(EX[r.id].name)}</span><b class="num">${recordText(r)}</b></div>`)}</div>`;

/* ---------- one exercise ---------- */

function Exercise({ item, index, s }) {
  const ui = useUI(), L = EX[item.id], { settings, gear } = s, d = s.draft, loads = loadsFor(item.id, gear), name = tr(L.name);
  const timed = L.kind === 'time', bar = barOf(item.id, item.sets, gear), now = here(item), fixed = timed || loads.length < 2;    // fixed: there is no weight to choose
  const edit = fn => change(x => fn(x.draft.items[index], x.draft));
  // Finished warm-ups fold into one row, and skipped ones leave once the real sets start.
  const heated = item.heat.filter(h => h.done), begun = item.sets.some(x => x.done), folded = begun || heated.length === item.heat.length;
  const all = !now, weightOf = kg => (kg ? fmt(kg) : t`Body`);

  const done = i => {
    readySound(); tick();
    edit((it, dr) => {
      const x = it.sets[i]; x.done = !x.done;
      if (!x.done) { dr.rest = null; return; }
      const secs = L.main ? settings.restMain : settings.restOther;
      dr.rest = dr.items.some(o => o.sets.some(v => !v.done)) ? { until: Date.now() + secs * 1000, total: secs } : null;
    });
  };
  const warm = i => { readySound(); tick(); edit(it => { it.heat[i].done = !it.heat[i].done; }); };
  const setReps = (i, r) => edit(it => { it.sets[i].r = Math.max(0, r); });
  // A new weight also changes how many reps to expect.
  const setKg = (i, kg, rest) => edit(it => it.sets.forEach((x, k) => {
    if (k !== i && !(rest && k > i && !x.done)) return;
    if (!x.done && x.kg && kg && !L.own) x.r = Math.max(1, Math.min(20, repsAt(x.kg, x.r, 1, kg)));
    x.kg = kg; x.goal = item.test ? null : goalReps(item, kg, gear);
  }));
  const askKg = i => {
    const x = item.sets[i], title = t`Set ${i + 1}`, onSave = (kg, rest) => setKg(i, kg, rest);
    if (usesBar(item.id)) ui.open('load', { title, id: item.id, kg: x.kg, first: bar.at(x.kg), onSave }); else ui.open('dial', { title, id: item.id, kg: x.kg, onSave });
  };
  const askReps = i => ui.open('number', { title: timed ? t`Set ${i + 1}: seconds` : t`Set ${i + 1}: reps`, value: item.sets[i].r, unit: timed ? t`seconds` : `${t`reps`} ${eachText(item.id)}`, whole: true, max: timed ? 600 : 100, onSave: r => setReps(i, r) });
  const record = i => { const x = item.sets[i]; return x.done && isRecord(s.sessions, item.id, x) && !item.sets.slice(0, i).some(y => y.done && y.kg >= x.kg && y.r >= x.r); };
  const next = d.items.findIndex((o, n) => n > index && o.sets.some(v => !v.done));

  // What is on the bar now, and what has to change to get there.
  const load = now?.row.kg ?? item.sets.at(-1).kg, plates = bar?.at(load) ?? [];
  const was = [...item.heat, ...item.sets].filter(x => x.done).at(-1), move = bar && now && was ? changeText(bar.at(was.kg), plates) : '';
  const drop = () => {
    const old = structuredClone(item);
    change(x => { x.draft.items.splice(index, 1); x.draft.open = Math.min(x.draft.open, Math.max(0, x.draft.items.length - 1)); });
    ui.toast(t`${name}: removed`, () => change(x => { x.draft?.items.splice(index, 0, old); }));
  };
  const swap = () => ui.open('swap', { id: item.id, without: d.items.map(i => i.id), onPick: id => swapLift(ui, index, id), onRemove: drop });

  // Past sixty the way up is where you train the power for stairs, and for catching yourself.
  const quick = s.profile.age >= 60 && ['squat', 'lunge', 'thrust'].includes(L.p);
  return html`<li class="ex open" id=${`ex-${index}`}>
    <div class="ex-head"><button class="ex-title" onClick=${() => ui.open('lift', { id: item.id })}><${Thumb} id=${item.id} disc=${bar?.at(item.sets[0].kg)[0]}/><span class="grow"><b>${name}</b><small>${perText(item.id, item.sets)}</small></span><${Icon} name="info"/></button></div>
    ${quick && html`<p class="why">${t`Up as fast as you can with control, down slowly.`}</p>`}
    ${settings.notes[item.id] && html`<button class="pin" onClick=${() => ui.open('note', { id: item.id })}><${Icon} name="note"/><span>${settings.notes[item.id]}</span></button>`}
    ${bar && html`<div class="rack"><${LoadedBar} list=${plates} kind=${EX[item.id].kind} label=${`${kgText(load)}. ${sideText(plates)}`}/>
      <p class="rack-text"><span><b>${fmt(load)}</b> ${tr('kg')}</span><small>${sideText(plates)}${move && html`<br/><em>${move}</em>`}</small></p></div>`}

    <div class="table" role="table" aria-label=${t`Sets for ${name}`}>
      <div class="t-head" role="row"><span role="columnheader">${t`Set##column`}</span><span role="columnheader">${t`Last time##column`}</span><span role="columnheader">${fixed ? '' : tr('kg')}</span><span role="columnheader">${timed ? t`Sec##column` : t`Reps##column`}</span><span role="columnheader" class="end"><span class="sr">${t`Done`}</span></span></div>
      ${folded ? heated.length > 0 && html`<div class="t-row warm done" role="row"><span role="cell" class="n">${t`W`}</span><span role="cell" class="prev wide">${t`Warm-up: ${heated.map(h => fmt(h.kg)).join(', ')} kg`}</span>
        <span role="cell"><button class="tick" aria-pressed="true" aria-label=${t`Warm-up done. Undo the last one`} onClick=${() => warm(item.heat.indexOf(heated.at(-1)))}><${Icon} name="check"/></button></span></div>`
      : item.heat.map((h, i) => html`<div key=${`w${i}`} class=${`t-row warm${h.done ? ' done' : ''}${now?.heat === i ? ' now' : ''}`} role="row">
        <span role="cell" class="n">${t`W`}</span><span role="cell" class="prev">${t`Warm-up`}</span><span role="cell" class="num">${fmt(h.kg)}</span><span role="cell" class="num">${h.r}</span>
        <span role="cell"><button class="tick" aria-pressed=${h.done} aria-label=${t`Warm-up, ${h.kg} kg for ${h.r} reps`} onClick=${() => warm(i)}><${Icon} name="check"/></button></span></div>`)}
      ${item.sets.map((x, i) => {
        const p = x.was, prev = p ? (timed ? unit(p.r, 's') : p.kg ? `${fmt(p.kg)} × ${p.r}` : t`${p.r} reps`) : '–';
        const up = x.goal && !timed && L.kind !== 'body' && stepUp(x.kg, loads);
        if (now?.set === i) return html`<div key=${i} class="t-row now big" role="row">
          <span role="cell" class="n">${i + 1}</span>
          <span role="cell" class="now-text">${item.test ? t`As many clean reps as you can` : html`${p ? html`${t`Last time`} <b>${prev}</b>` : t`First time`}${up ? html`<br/>${t`Do ${x.goal} reps, and this set goes up to ${up} kg`}` : ''}`}</span>
          <div class="now-ctl" role="cell">
            ${!fixed && html`<button class="field" aria-label=${x.kg ? t`Weight ${x.kg} kg, change` : t`Body weight, change`} onClick=${() => askKg(i)}><b>${weightOf(x.kg)}</b><small>${x.kg ? tr('kg') : t`weight`}</small></button>`}
            <div class="step"><button aria-label=${timed ? t`5 seconds less` : t`One rep less`} onClick=${() => setReps(i, x.r - (timed ? 5 : 1))}><${Icon} name="minus"/></button>
              <button class="val" aria-label=${timed ? t`${x.r} seconds, type a number` : t`${x.r} reps, type a number`} onClick=${() => askReps(i)}><b>${x.r}</b><small>${timed ? t`sec` : t`reps`}</small></button>
              <button aria-label=${timed ? t`5 seconds more` : t`One rep more`} onClick=${() => setReps(i, x.r + (timed ? 5 : 1))}><${Icon} name="plus"/></button></div>
            <button class="tick go" aria-pressed="false" aria-label=${t`Log set ${i + 1}`} onClick=${() => done(i)}><${Icon} name="check"/></button>
          </div></div>`;
        return html`<div key=${i} class=${`t-row${x.done ? ' done' : ''}`} role="row">
          <span role="cell" class="n">${i + 1}</span><span role="cell" class="prev">${record(i) ? html`<em class="pr"><${Icon} name="trophy"/>${t`Record`}</em>` : prev}</span>
          <span role="cell">${!fixed && html`<button class="num" aria-label=${x.kg ? t`Set ${i + 1}: ${x.kg} kg, change` : t`Set ${i + 1}: body weight, change`} onClick=${() => askKg(i)}>${weightOf(x.kg)}</button>`}</span>
          <span role="cell"><button class="num" aria-label=${timed ? t`Set ${i + 1}: ${x.r} seconds, change` : t`Set ${i + 1}: ${x.r} reps, change`} onClick=${() => askReps(i)}>${x.r}</button></span>
          <span role="cell"><button class="tick" aria-pressed=${x.done} aria-label=${x.done ? t`Set ${i + 1} is logged. Undo` : t`Log set ${i + 1}`} onClick=${() => done(i)}><${Icon} name="check"/></button></span></div>`;
      })}
    </div>
    ${!item.test && html`<div class="between"><button class="text-btn" disabled=${item.sets.length > 7} onClick=${() => edit(it => { it.sets.push({ ...it.sets.at(-1), was: null, done: false }); })}>${t`Add a set`}</button>
      <button class="text-btn" disabled=${item.sets.length < 2 || item.sets.at(-1).done} onClick=${() => edit(it => { it.sets.pop(); })}>${t`Remove a set`}</button>
      <button class="text-btn" disabled=${begun} onClick=${swap}>${t`Swap`}</button></div>`}

    ${all && !item.test && !timed && html`<div class="ask"><p><b>${t`How many more reps could you have done in the last set?`}</b><small>${t`Vorm uses this to choose your next weight.`}</small></p>
      <${Choice} label=${t`Reps left`} value=${item.left} options=${[[0, t`None`], [1, '1'], [2, '2'], [3, '3'], [4, '4+']]} onPick=${n => edit(it => { it.left = it.left === n ? null : n; })}/></div>`}
    ${!all && item.text && html`<p class="why">${item.text}</p>`}
    ${all && (next > -1 ? html`<button class="btn" onClick=${() => openLift(next)}>${t`Next: ${tr(EX[d.items[next].id].name)}`}</button>` : html`<button class="btn" onClick=${() => ui.open('finish')}>${t`Finish workout`}</button>`)}
  </li>`;
}

function openLift(i) {
  change(x => { x.draft.open = i; });
  requestAnimationFrame(() => document.getElementById(`ex-${i}`)?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
}

function Closed({ item, index, gear }) {
  const bar = barOf(item.id, item.sets, gear), done = item.sets.filter(x => x.done), all = done.length === item.sets.length;
  return html`<li class=${`ex${all ? ' all' : ''}`} id=${`ex-${index}`}><button class="ex-title" aria-expanded="false" onClick=${() => openLift(index)}>
    <${Thumb} id=${item.id} disc=${bar?.at(item.sets[0].kg)[0]}/><span class="grow"><b>${tr(EX[item.id].name)}</b><small>${done.length ? setsText(item.id, done) : perText(item.id, item.sets)}</small></span>
    ${all ? html`<i class="ok"><${Icon} name="check"/></i>` : done.length ? html`<span class="num soft">${done.length}/${item.sets.length}</span>` : html`<${Icon} name="down"/>`}</button></li>`;
}

/* ---------- the whole session ---------- */

const two = n => String(n).padStart(2, '0');
const Elapsed = ({ start }) => { useTick(1000); const secs = Math.max(0, Math.floor((Date.now() - start) / 1000)); return html`<b class="num">${secs >= 3600 ? `${Math.floor(secs / 3600)}:${two(Math.floor(secs / 60) % 60)}:${two(secs % 60)}` : clock(secs)}</b>`; };

function Session({ s }) {
  const ui = useUI(), d = s.draft;
  useAwake(true);
  const sets = d.items.flatMap(i => i.sets), done = sets.filter(x => x.done).length;
  return html`
    <header class="live-bar"><p><${Elapsed} start=${d.start}/><small>${sets.length ? t`${done} of ${sets.length} sets` : t`No exercises yet`}</small></p><${MusicButton}/><button class=${`btn small${done && done === sets.length ? '' : ' quiet'}`} onClick=${() => ui.open('finish')}>${t`Finish`}</button>
      <div class="pips" role="img" aria-label=${t`${done} of ${sets.length} sets`}>${d.items.map((i, n) => html`<span key=${n} style=${{ flexGrow: i.sets.length }}>${i.sets.map((x, k) => html`<i key=${k} class=${x.done ? 'on' : ''}/>`)}</span>`)}</div><${MusicRow}/></header>
    <h1 class="small-title">${workoutName(d.name)}</h1>
    ${(d.short || d.easy) && html`<p class="sub">${d.easy ? t`Easy week: same weights, fewer sets.` : t`The 20-minute version.`}</p>`}
    <ol class="lifts">${d.items.map((item, i) => (d.open === i ? html`<${Exercise} key=${item.id} item=${item} index=${i} s=${s}/>` : html`<${Closed} key=${item.id} item=${item} index=${i} gear=${s.gear}/>`))}</ol>
    <button class="btn quiet add" onClick=${() => ui.open('library', { without: d.items.map(i => i.id), onPick: addLift })}><${Icon} name="plus"/>${t`Add an exercise`}</button>`;
}

export function FinishSheet({ onClose }) {
  const ui = useUI(), s = useStore(), d = s.draft;
  if (d?.type !== 'lift') return null;
  const session = toSession(d), n = countSets(session), planned = d.items.reduce((m, i) => m + i.sets.length, 0), after = { ...s, sessions: [...s.sessions, session] }, records = recordsIn(session, s.sessions), moved = Math.round(volume(session));
  const leave = () => { const old = structuredClone(d); change(x => { x.draft = null; }); onClose(); ui.go('today'); ui.toast(t`Workout discarded`, () => change(x => { x.draft ??= old; })); };
  if (!n) return html`<${Sheet} title=${t`Nothing logged yet`} onClose=${onClose}><p>${t`Tap the check mark after each set. If you started this workout by mistake, discard it.`}</p><div class="pair"><button class="btn quiet" onClick=${leave}>${t`Discard`}</button><button class="btn" onClick=${onClose}>${t`Keep going`}</button></div><//>`;
  const save = () => { change(x => { x.sessions.push(session); x.draft = null; }); onClose(); ui.go('today'); ui.toast(t`Workout saved`); };
  const works = muscleSets([session]), most = Math.max(...Object.values(works), 1);
  return html`<${Sheet} title=${n < planned ? t`Finish early?` : t`Workout done`} tall read onClose=${onClose} foot=${html`<div class="pair"><button class="btn quiet" onClick=${leave}>${t`Discard`}</button><button class="btn" onClick=${save}>${t`Save workout`}</button></div>`}>
    <div class="tiles three"><div><small>${t`Time`}</small><b>${unit(session.mins, 'min')}</b></div><div><small>${t`Sets`}</small><b>${n < planned ? t`${n} of ${planned}` : fmt(n)}</b></div>${moved > 0 && html`<div><small>${t`Total lifted`}</small><b>${kgText(moved)}</b></div>`}</div>
    ${records.length > 0 && html`<h3>${t`New records`}</h3><${RecordRows} records=${records}/>`}
    <h3>${t`Next time`}</h3>
    <div class="group">${d.items.filter(i => session.lifts[i.id]).map(i => {
      const l = session.lifts[i.id], plan = l.test || d.easy ? null : nextSets({ id: i.id, role: i.role, lo: i.lo, hi: i.hi, sets: l.sets.length }, after);
      return html`<div class="row" key=${i.id}><${Thumb} id=${i.id}/><span class="grow"><b>${tr(EX[i.id].name)}</b><small>${l.test ? t`${l.sets[0].r} reps with ${l.sets[0].kg} kg means you could probably lift about ${Math.round(bestMax(session, i.id))} kg once.` : plan ? plan.text : t`Easy week, so nothing changes.`}</small></span>
        ${plan && plan.sets[0].kg > 0 && html`<span class="num right"><b>${fmt(plan.sets[0].kg)}</b><small>${tr('kg')}</small></span>`}</div>`;
    })}</div>
    <h3>${t`What you trained`}</h3>
    <${BodyMap} works=${Object.fromEntries(Object.entries(works).map(([m, v]) => [m, v / most]))} label=${t`Muscles trained in this workout`}/>
  <//>`;
}

/* ---------- cardio ---------- */

// What to do and how hard, in a sentence or two.
export const paceText = ({ kind, rounds }) => (rounds ? `${kind === 'bike' || kind === 'row' ? '' : `${t`Run, or walk fast uphill.`} `}${t`Hard means you can only say a few words. Easy means slow enough to catch your breath.`}`
  : { bike: t`Ride at a pace where you can talk, but not sing.`, row: t`Row at a pace where you can talk, but not sing.`, run: t`Run slowly enough to talk in full sentences. Walk in between when you need to.` }[kind] ?? t`Walk at 5 to 6 km/h, a pace where you can talk, but not sing. On a treadmill, don't hold on to the rails.`);
export const roundsText = r => t`${r.rounds} rounds: ${r.hard} min hard, ${r.easy} min easy`;

// Ends the timer. The minutes are the ones you really did.
function useStop(d) {
  const ui = useUI();
  return keep => {
    const old = structuredClone(d), mins = Math.max(1, Math.round((Date.now() - d.start) / 6e4));
    change(x => { if (keep) x.sessions.push({ id: d.id, type: 'walk', kind: d.kind, date: d.date, start: d.start, mins, ...(d.rounds ? { hard: true } : {}) }); x.draft = null; });
    ui.go('today'); ui.toast(keep ? t`Cardio saved` : t`Cardio discarded`, keep ? null : () => change(x => { x.draft ??= old; }));
  };
}
const StopButtons = ({ stop }) => html`<div class="pair"><button class="btn quiet" onClick=${() => stop(false)}>${t`Discard`}</button><button class="btn" onClick=${() => stop(true)}>${t`Finish`}</button></div>`;

function Cardio({ s }) {
  const d = s.draft, name = cardioName(d.kind, d.rounds), stop = useStop(d);
  useTick(1000); useAwake(true);
  const secs = Math.max(0, Math.floor((Date.now() - d.start) / 1000)), { mins: goal } = cardioOf(s, weekOf(s.settings.startDate, d.date));
  return html`<div class="page-head"><h1>${name}</h1><${MusicButton}/></div>
    <${MusicRow}/>
    ${d.rounds ? html`<${Rounds} d=${d} secs=${secs + (d.skip ?? 0)} stop=${stop}/>` : html`<section class="panel walk"><p class="timer num" role="timer">${clock(secs)}</p>
      <div class="track" role="progressbar" aria-label=${name} aria-valuenow=${Math.floor(secs / 60)} aria-valuemin="0" aria-valuemax=${goal}><i style=${{ width: `${Math.min(100, secs / goal / 0.6)}%` }}/></div>
      <p class="note mid">${secs / 60 >= goal ? t`You reached ${goal} minutes.` : t`The target is ${goal} minutes.`} ${paceText(d)}</p><${StopButtons} stop=${stop}/></section>`}`;
}

// Intervals: counts down the part you are in and beeps when the next one starts.
function Rounds({ d, secs, stop }) {
  const parts = partsOf(d.rounds), rang = useRef(null);
  let at = 0, before = 0;
  while (at < parts.length && secs >= before + parts[at].secs) before += parts[at++].secs;
  useEffect(() => { if (rang.current != null && rang.current !== at) beep(); rang.current = at; }, [at]);
  const part = parts[at], left = part ? before + part.secs - secs : 0, next = parts[at + 1];
  const name = { warm: t`Warm-up`, hard: t`Hard`, easy: t`Easy`, cool: t`Cool-down` };
  const say = { warm: t`Start slowly and get a little faster.`, hard: t`Go hard. You should only be able to say a few words.`, easy: t`Slow down and catch your breath.`, cool: t`Slow down until your breathing is calm.` };
  return html`<section class="panel walk rounds">
    <p class=${`part${part?.kind === 'hard' ? ' hard' : ''}`} aria-live="polite"><b>${part ? name[part.kind] : t`All rounds done`}</b>${part?.n && html`<span>${t`Round ${part.n} of ${d.rounds.rounds}`}</span>`}</p>
    <p class="timer num" role="timer">${clock(part ? left : Math.floor((Date.now() - d.start) / 1000))}</p>
    <div class="laps" role="img" aria-label=${roundsText(d.rounds)}>${parts.map((p, i) => html`<i key=${i} class=${p.kind} style=${{ flexGrow: p.secs }}><i style=${{ width: `${i < at ? 100 : i > at ? 0 : (1 - left / p.secs) * 100}%` }}/></i>`)}</div>
    <p class="note mid">${part ? say[part.kind] : t`Well done. Tap Finish to save it.`}${next ? ` ${t`Next: ${low(name[next.kind])}, ${next.secs / 60} min.`}` : ''}</p>
    ${part && html`<button class="text-btn skip" onClick=${() => change(x => { x.draft.skip = (x.draft.skip ?? 0) + left; })}>${t`Skip to the next part`}</button>`}
    <${StopButtons} stop=${stop}/></section>`;
}

/* ---------- choosing what to do ---------- */

function SessionList({ items, gear }) {
  const ui = useUI();
  return html`<ul class="plan">${items.map(i => { const side = barOf(i.id, i.plan, gear)?.at(i.plan[0].kg); return html`<li key=${i.id}><button onClick=${() => ui.open('lift', { id: i.id })}><${Thumb} id=${i.id} disc=${side?.[0]}/><span class="grow"><b>${tr(EX[i.id].name)}</b><small>${perText(i.id, i.plan)}</small></span>${side && html`<${MiniPlates} list=${side}/>`}<${Icon} name="right"/></button></li>`; })}</ul>`;
}

export function Train() {
  const ui = useUI(), s = useStore(), { date } = ui, { settings, plan, gear } = s;
  const week = weekOf(settings.startDate, date), di = dayIndex(date), mon = monday(date), days = [0, 1, 2, 3, 4, 5, 6].filter(i => plan.week[i].items?.length);
  const did = i => s.sessions.some(x => x.day === i && x.date >= mon && x.date <= addDays(mon, 6));
  const first = days.includes(di) && !did(di) ? di : days.find(i => i >= di && !did(i)) ?? days.find(i => !did(i)) ?? days[0];
  const [picked, setPicked] = useState(null), [short, setShort] = useState(false), [hard, setHard] = useState(null), day = days.includes(picked) ? picked : first;
  if (s.draft?.type === 'lift') return html`<${Session} s=${s}/>`;
  if (s.draft?.type === 'walk') return html`<${Cardio} s=${s}/>`;
  const D = plan.week[day], items = D ? readyDay(s, day, week, date, short) : [], works = {}, nameOf = i => dayName(addDays(mon, i));
  for (const i of items) for (const [m, v] of Object.entries(EX[i.id].works)) works[m] = Math.max(works[m] ?? 0, v);
  const intervals = plan.week.some(x => x.hard) && !week?.easy, nextCardio = [0, 1, 2, 3, 4, 5, 6].map(i => plan.week[(di + i) % 7]).find(x => x.type === 'walk'), cardio = cardioOf(s, week, intervals && (hard ?? nextCardio.hard)), moved = s.sessions.some(x => x.type === 'walk' && x.date === date), test = plan.test && tr(EX[plan.test.id].short);
  const soon = !week ? '' : week.easy ? t`Easy week: same weights, fewer sets, more food.` : week.inBlock < EASY_WEEK ? t`Easy week in ${EASY_WEEK - week.inBlock} weeks.` : !test ? '' : week.inBlock === TEST_WEEK ? t`Test week: one set of ${test} with as many reps as you can.` : t`Test in ${TEST_WEEK - week.inBlock} weeks: ${test}.`;
  return html`
    <div class="page-head"><h1>${t`Workout`}</h1><button class="btn small quiet" onClick=${() => ui.open('plan')}>${t`Edit plan`}</button></div>
    ${week ? html`<section class="weeks"><p><b>${t`Week ${week.inBlock} of ${WEEKS}`}</b><small>${soon}</small></p>
      <div role="img" aria-label=${t`Week ${week.inBlock} of ${WEEKS}`}>${Array.from({ length: WEEKS }, (_, i) => html`<i key=${i} class=${i + 1 < week.inBlock ? 'on' : i + 1 === week.inBlock ? 'now' : ''}/>`)}</div></section>`
    : html`<p class="sub">${t`Week 1 starts on ${dateText(settings.startDate)}.`}</p>`}

    ${D ? html`
    <div class="seg" role="tablist" aria-label=${t`Workouts`}>${days.map(i => html`<button key=${i} role="tab" aria-selected=${day === i} aria-label=${nameOf(i)} onClick=${() => setPicked(i)}>${days.length > 3 || days.some(x => nameOf(x).length > 10) ? dayShort(addDays(mon, i)) : nameOf(i)}${did(i) && html`<${Icon} name="check"/>`}</button>`)}</div>
    <section class="panel session">
      <div class="session-head"><div class="grow"><h2>${workoutName(D.name)}</h2><p>${t`${items.length} exercises, about ${short ? 20 : minutesFor(D.items, settings)} min`}</p>${did(day) && html`<p class="ok-text"><${Icon} name="check"/>${t`Done this week`}</p>`}</div><${BodyMap} works=${works} crop label=${t`Muscles in this workout`}/></div>
      <${SessionList} items=${items} gear=${gear}/>
      <${Switch} id="short" label=${t`20-minute version`} note=${t`Short on time? Just the first two exercises, two sets each.`} checked=${short} onChange=${setShort}/>
      <button class=${`btn${did(day) ? ' quiet' : ''}`} onClick=${() => { startLifting(day, short, date); ui.go('train'); }}>${did(day) ? t`Do it again` : t`Start workout`}</button>
    </section>` : html`<p class="empty">${t`Your plan has no workouts yet. Add some under Edit plan.`}</p>`}

    <h2 class="section">${t`Cardio`}</h2>
    <section class="panel cardio">${intervals && html`<${Choice} label=${t`Cardio`} value=${!!cardio.rounds} options=${[[false, t`Easy`], [true, t`Intervals`]]} onPick=${setHard}/>`}
      <p><b>${cardioName(cardio.kind, cardio.rounds)}, ${t`${cardio.mins} minutes`}</b></p>${cardio.rounds && html`<p>${roundsText(cardio.rounds)}</p>`}<p class="note">${moved ? t`Already done today.` : paceText(cardio)}</p>
      <div class="pair"><button class="btn quiet" onClick=${() => logCardio(ui, cardio, date)}>${t`Log ${cardio.mins} min`}</button><button class="btn quiet" onClick=${() => { startCardio(date, cardio); ui.go('train'); }}>${t`Start timer`}</button></div></section>

    <h2 class="section">${t`Tools`}</h2>
    <div class="group"><button class="row" onClick=${() => { startLifting(null, false, date); ui.go('train'); }}><${Icon} name="plus"/><span class="grow"><b>${t`Empty workout`}</b><small>${t`Pick the exercises yourself.`}</small></span><${Icon} name="right"/></button>
      ${['barbell', 'ezbar', 'smith'].some(x => gear.have.includes(x)) && html`<button class="row" onClick=${() => ui.open('load')}><${Icon} name="plates"/><span class="grow"><b>${t`Plate calculator`}</b><small>${t`See which plates to put on the bar.`}</small></span><${Icon} name="right"/></button>`}
      <button class="row" onClick=${() => ui.open('library')}><${Icon} name="list"/><span class="grow"><b>${t`All exercises`}</b><small>${t`How to do them, records and history.`}</small></span><${Icon} name="right"/></button></div>`;
}

/* ---------- rest timer, shown above the tab bar on every screen ---------- */

export function RestBar() {
  const s = useStore(), rest = s.draft?.rest, rang = useRef(null);
  useTick(250, !!rest);
  const left = rest ? Math.ceil((rest.until - Date.now()) / 1000) : 0;
  useEffect(() => {
    if (!rest || left > 0 || rang.current === rest.until) return;
    rang.current = rest.until;
    if (left > -3) beep();
  });
  if (!rest || left < -600) return null;
  const set = fn => change(x => { if (x.draft?.rest) fn(x.draft); }), over = left <= 0;
  // What comes next, so you can load the bar while you rest.
  const { items, open } = s.draft, item = items[open] && here(items[open]) ? items[open] : items.find(i => here(i)), now = item && here(item);
  let hint = '';
  if (now) {
    const L = EX[item.id], bar = barOf(item.id, item.sets, s.gear), last = item.sets.filter(x => x.done).at(-1), move = bar && last ? changeText(bar.at(last.kg), bar.at(now.row.kg)) : '';
    hint = `${last ? t`Next set` : tr(L.short)}: ${recordText({ id: item.id, ...now.row })}${move ? `. ${move}` : ''}`;
  }
  return html`<div class=${`rest${over ? ' over' : ''}`} role="timer" aria-label=${over ? t`Rest is over` : t`Rest, ${left} seconds left`}>
    <i style=${{ transform: `scaleX(${over ? 1 : Math.min(1, left / rest.total)})` }}/>
    <p><b class="num">${over ? (left > -5 ? t`Go` : `+${clock(-left)}`) : clock(left)}</b><small>${hint}</small></p>
    ${!over && html`<button aria-label=${t`15 seconds less`} onClick=${() => set(d => { d.rest.until -= 15000; })}>−15</button><button aria-label=${t`15 seconds more`} onClick=${() => set(d => { d.rest.until += 15000; d.rest.total = Math.max(d.rest.total, left + 15); })}>+15</button>`}
    <button onClick=${() => set(d => { d.rest = null; })}>${over ? t`Close` : t`Skip`}</button>
  </div>`;
}
