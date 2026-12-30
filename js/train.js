import { html, useState, useEffect, useRef } from '../vendor/preact-htm.js';
import { DAYS, LIFTS, WEEKS, EASY_WEEK, TEST_WEEK, titleOf, walkMinutes } from './plan.js';
import { weekOf, dayIndex, dayName, dateText, monday, addDays, sessionItems, planItem, setsFor, nextSets, planText, setsText, ladder, loadsFor, stepUp, sideText, changeText, goalReps, repsAt, countSets, volume, bestMax, isRecord, recordsIn, muscleSets, usesBar, barWeight, clock, fmt } from './logic.js';
import { useStore, change, get, newId } from './store.js';
import { useUI, Sheet, Switch, Choice, useTick, useAwake, readySound, beep, tick } from './ui.js';
import { Icon, LoadedBar, MiniPlates, BodyMap, Thumb } from './graphics.js';

/* ---------- starting and saving ---------- */

const fresh = i => ({ id: i.id, test: i.test, text: i.text, left: null, heat: i.heat.map(h => ({ ...h, done: false })), sets: i.sets.map(x => ({ ...x, done: false })) });
// day: 0 for Monday and so on, or null for an empty workout.
export function startLifting(day, short, date) {
  change(s => {
    const week = weekOf(s.settings.startDate, date);
    s.draft = {
      id: newId(), type: 'lift', day, date, week: week?.n ?? 0, easy: !!week?.easy, short, start: Date.now(), open: 0, rest: null,
      items: sessionItems({ day, week, short, sessions: s.sessions, settings: s.settings, date }).map(fresh),
    };
  });
}
function addLift(id) {
  change(s => {
    const d = s.draft, week = weekOf(s.settings.startDate, d.date);
    d.items.push(fresh(planItem({ id, sets: setsFor(id, week) }, { week, sessions: s.sessions, settings: s.settings, date: d.date })));
  });
  openLift(get().draft.items.length - 1);
}
export const startWalk = date => change(s => { s.draft = { id: newId(), type: 'walk', date, start: Date.now() }; });
export const logWalk = (mins, date) => { const id = newId(); change(s => { s.sessions.push({ id, type: 'walk', date, start: Date.now(), mins }); }); return () => change(s => { s.sessions = s.sessions.filter(x => x.id !== id); }); };

const toSession = d => ({
  id: d.id, type: 'lift', day: d.day, date: d.date, week: d.week, easy: d.easy, short: d.short, start: d.start, mins: Math.max(1, Math.round((Date.now() - d.start) / 6e4)),
  lifts: Object.fromEntries(d.items.map(i => [i.id, { sets: i.sets.filter(x => x.done).map(({ kg, r }) => ({ kg, r })), left: i.left, ...(i.test ? { test: true } : {}) }]).filter(([, l]) => l.sets.length)),
});

// The row you are on: warm-ups first, unless you already started the real sets.
function here(item) {
  const set = item.sets.findIndex(x => !x.done), heat = item.sets.some(x => x.done) ? -1 : item.heat.findIndex(x => !x.done);
  return heat > -1 ? { heat, row: item.heat[heat] } : set > -1 ? { set, row: item.sets[set] } : null;
}
const barOf = (item, settings) => (usesBar(item.id) ? ladder(item.sets.map(x => x.kg), barWeight(item.id, settings), settings.stock) : null);

/* ---------- one exercise ---------- */

function Exercise({ item, index, s }) {
  const ui = useUI(), L = LIFTS[item.id], { settings } = s, d = s.draft;
  const timed = L.kind === 'time', bar = barOf(item, settings), now = here(item);
  const edit = fn => change(x => fn(x.draft.items[index], x.draft));
  // Finished warm-ups fold into one row, and skipped ones leave once the real sets start.
  const heated = item.heat.filter(h => h.done), begun = item.sets.some(x => x.done), folded = begun || heated.length === item.heat.length;
  const all = !now, weightOf = kg => (kg ? fmt(kg) : 'Body');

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
    if (!x.done && x.kg && kg && !L.ownWeight) x.r = Math.max(1, Math.min(20, repsAt(x.kg, x.r, 1, kg)));
    x.kg = kg; x.goal = item.test ? null : goalReps(item.id, kg, settings);
  }));
  const askKg = i => {
    const x = item.sets[i], title = `Set ${i + 1}`, onSave = (kg, rest) => setKg(i, kg, rest);
    if (usesBar(item.id)) ui.open('load', { title, id: item.id, kg: x.kg, first: bar.at(x.kg), onSave }); else ui.open('dial', { title, id: item.id, kg: x.kg, onSave });
  };
  const askReps = i => ui.open('number', { title: timed ? `Set ${i + 1}: seconds` : `Set ${i + 1}: reps`, value: item.sets[i].r, unit: timed ? 'seconds' : `reps${L.each ? ` per ${L.each}` : ''}`, whole: true, max: timed ? 600 : 100, save: 'Set', onSave: r => setReps(i, r) });
  const record = i => { const x = item.sets[i]; return x.done && !timed && isRecord(s.sessions, item.id, x) && !item.sets.slice(0, i).some(y => y.done && y.kg >= x.kg && y.r >= x.r); };
  const next = d.items.findIndex((o, n) => n > index && o.sets.some(v => !v.done));

  // What is on the bar now, and what has to change to get there.
  const load = now?.row.kg ?? item.sets.at(-1).kg, plates = bar?.at(load) ?? [];
  const order = [...item.heat.map(h => [h.kg, h.done]), ...item.sets.map(x => [x.kg, x.done])], was = order.filter(([, ok]) => ok).at(-1);
  const swap = bar && now ? (was ? changeText(bar.at(was[0]), plates) : plates.length ? changeText([], plates) : '') : '';

  return html`<li class="ex open" id=${`ex-${index}`}>
    <div class="ex-head">
      <button class="ex-title" onClick=${() => ui.open('lift', { id: item.id })}><${Thumb} id=${item.id} disc=${bar?.at(item.sets[0].kg)[0]}/><span class="grow"><b>${L.name}</b><small>${planText(item.id, item.sets)}${L.each ? ` per ${L.each}` : ''}</small></span><${Icon} name="info"/></button>
    </div>
    ${settings.notes[item.id] && html`<button class="pin" onClick=${() => ui.open('note', { id: item.id })}><${Icon} name="note"/><span>${settings.notes[item.id]}</span></button>`}
    ${bar && html`<div class="rack"><${LoadedBar} list=${plates} radius=${56} label=${`${fmt(load)} kg. ${sideText(plates)}`}/>
      <p class="rack-text"><span><b>${fmt(load)}</b> kg</span><small>${sideText(plates)}${swap && was ? html`<br/><em>${swap}</em>` : ''}</small></p></div>`}

    <div class="table" role="table" aria-label=${`Sets for ${L.name}`}>
      <div class="t-head" role="row"><span role="columnheader">Set</span><span role="columnheader">Last time</span><span role="columnheader">${timed ? '' : 'kg'}</span><span role="columnheader">${timed ? 'Sec' : 'Reps'}</span><span role="columnheader" class="end"><span class="sr">Done</span></span></div>
      ${folded ? heated.length > 0 && html`<div class="t-row warm done" role="row"><span role="cell" class="n">W</span><span role="cell" class="prev wide">Warm-up: ${heated.map(h => fmt(h.kg)).join(', ')} kg</span>
        <span role="cell"><button class="tick" aria-pressed="true" aria-label="Warm-up done. Undo the last one" onClick=${() => warm(item.heat.indexOf(heated.at(-1)))}><${Icon} name="check"/></button></span></div>`
      : item.heat.map((h, i) => html`<div key=${`w${i}`} class=${`t-row warm${h.done ? ' done' : ''}${now?.heat === i ? ' now' : ''}`} role="row">
        <span role="cell" class="n">W</span><span role="cell" class="prev">Warm-up</span><span role="cell" class="num">${fmt(h.kg)}</span><span role="cell" class="num">${h.r}</span>
        <span role="cell"><button class="tick" aria-pressed=${h.done} aria-label=${`Warm-up ${fmt(h.kg)} kg for ${h.r} reps`} onClick=${() => warm(i)}><${Icon} name="check"/></button></span></div>`)}
      ${item.sets.map((x, i) => {
        const p = x.was, prev = p ? (timed ? `${p.r} s` : p.kg ? `${fmt(p.kg)} × ${p.r}` : `${p.r} reps`) : '–';
        const up = x.goal && !timed && L.kind !== 'body' && stepUp(x.kg, loadsFor(item.id, settings));
        if (now?.set === i) return html`<div key=${i} class="t-row now big" role="row">
          <span role="cell" class="n">${i + 1}</span>
          <span role="cell" class="now-text">${item.test ? 'As many clean reps as you can' : html`${p ? html`Last time <b>${prev}</b>` : 'First time'}${up ? html`<br/>At ${x.goal} reps this set moves to ${fmt(up)} kg` : ''}`}</span>
          <div class="now-ctl">
            ${!timed && html`<button class="field" aria-label=${`Weight ${x.kg ? `${fmt(x.kg)} kg` : 'body weight'}, change`} onClick=${() => askKg(i)}><b>${weightOf(x.kg)}</b><small>${x.kg ? 'kg' : 'weight'}</small></button>`}
            <div class="step"><button aria-label=${timed ? '5 seconds less' : 'One rep less'} onClick=${() => setReps(i, x.r - (timed ? 5 : 1))}><${Icon} name="minus"/></button>
              <button class="val" aria-label=${`${x.r} ${timed ? 'seconds' : 'reps'}, type a number`} onClick=${() => askReps(i)}><b>${x.r}</b><small>${timed ? 'sec' : 'reps'}</small></button>
              <button aria-label=${timed ? '5 seconds more' : 'One rep more'} onClick=${() => setReps(i, x.r + (timed ? 5 : 1))}><${Icon} name="plus"/></button></div>
            <button class="tick go" aria-pressed="false" aria-label=${`Log set ${i + 1}`} onClick=${() => done(i)}><${Icon} name="check"/></button>
          </div></div>`;
        return html`<div key=${i} class=${`t-row${x.done ? ' done' : ''}`} role="row">
          <span role="cell" class="n">${i + 1}</span><span role="cell" class="prev">${record(i) ? html`<em class="pr"><${Icon} name="trophy"/>Record</em>` : prev}</span>
          <span role="cell">${!timed && html`<button class="num" aria-label=${`Set ${i + 1} weight ${x.kg ? `${fmt(x.kg)} kg` : 'body weight'}, change`} onClick=${() => askKg(i)}>${weightOf(x.kg)}</button>`}</span>
          <span role="cell"><button class="num" aria-label=${`Set ${i + 1}: ${x.r} ${timed ? 'seconds' : 'reps'}, change`} onClick=${() => askReps(i)}>${x.r}</button></span>
          <span role="cell"><button class="tick" aria-pressed=${x.done} aria-label=${x.done ? `Set ${i + 1} is logged. Undo` : `Log set ${i + 1}`} onClick=${() => done(i)}><${Icon} name="check"/></button></span></div>`;
      })}
    </div>
    ${!item.test && html`<div class="between"><button class="text-btn" disabled=${item.sets.length > 7} onClick=${() => edit(it => { it.sets.push({ ...it.sets.at(-1), was: null, done: false }); })}>Add a set</button>
      <button class="text-btn" disabled=${item.sets.length < 2 || item.sets.at(-1).done} onClick=${() => edit(it => { it.sets.pop(); })}>Remove a set</button></div>`}

    ${all && !item.test && !timed && html`<div class="ask"><p><b>How many more could you have done on the last set?</b><small>This decides how fast the weight goes up.</small></p>
      <${Choice} label="Reps left" value=${item.left} options=${[[0, 'None'], [1, '1'], [2, '2'], [3, '3'], [4, '4+']]} onPick=${n => edit(it => { it.left = it.left === n ? null : n; })}/></div>`}
    ${!all && item.text && html`<p class="why">${item.text}</p>`}
    ${all && (next > -1 ? html`<button class="btn" onClick=${() => openLift(next)}>Next: ${LIFTS[d.items[next].id].name}</button>` : html`<button class="btn" onClick=${() => ui.open('finish')}>Finish workout</button>`)}
  </li>`;
}

function openLift(i) {
  change(x => { x.draft.open = i; });
  requestAnimationFrame(() => document.getElementById(`ex-${i}`)?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
}

function Closed({ item, index, settings }) {
  const L = LIFTS[item.id], bar = barOf(item, settings), done = item.sets.filter(x => x.done), all = done.length === item.sets.length;
  return html`<li class=${`ex${all ? ' all' : ''}`} id=${`ex-${index}`}><button class="ex-title" aria-expanded="false" onClick=${() => openLift(index)}>
    <${Thumb} id=${item.id} disc=${bar?.at(item.sets[0].kg)[0]}/><span class="grow"><b>${L.name}</b><small>${done.length ? setsText(item.id, done) : `${planText(item.id, item.sets)}${L.each ? ` per ${L.each}` : ''}`}</small></span>
    ${all ? html`<i class="ok"><${Icon} name="check"/></i>` : done.length ? html`<span class="num soft">${done.length}/${item.sets.length}</span>` : html`<${Icon} name="down"/>`}</button></li>`;
}

/* ---------- the whole session ---------- */

const Elapsed = ({ start }) => { useTick(1000); const t = Math.floor((Date.now() - start) / 1000); return html`<b class="num">${t >= 3600 ? `${Math.floor(t / 3600)}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}` : clock(t)}</b>`; };

function Session({ s }) {
  const ui = useUI(), d = s.draft;
  useAwake(true);
  const sets = d.items.flatMap(i => i.sets), done = sets.filter(x => x.done).length;
  return html`
    <header class="live-bar"><p><${Elapsed} start=${d.start}/><small>${sets.length ? `${done} of ${sets.length} sets` : 'No exercises yet'}</small></p><button class=${`btn small${done && done === sets.length ? '' : ' quiet'}`} onClick=${() => ui.open('finish')}>Finish</button>
      <div class="pips" role="img" aria-label=${`${done} of ${sets.length} sets done`}>${d.items.map((i, n) => html`<span key=${n} style=${{ flexGrow: i.sets.length }}>${i.sets.map((x, k) => html`<i key=${k} class=${x.done ? 'on' : ''}/>`)}</span>`)}</div></header>
    <h1 class="small-title">${titleOf(d.day)}</h1>
    ${(d.short || d.easy) && html`<p class="sub">${d.easy ? 'Easy week: same weights, fewer sets.' : 'The 20-minute version.'}</p>`}
    <ol class="lifts">${d.items.map((item, i) => (d.open === i ? html`<${Exercise} key=${item.id} item=${item} index=${i} s=${s}/>` : html`<${Closed} key=${item.id} item=${item} index=${i} settings=${s.settings}/>`))}</ol>
    <button class="btn quiet add" onClick=${() => ui.open('library', { without: d.items.map(i => i.id), onPick: addLift })}><${Icon} name="plus"/>Add an exercise</button>`;
}

export function FinishSheet({ onClose }) {
  const ui = useUI(), s = useStore(), d = s.draft;
  if (d?.type !== 'lift') return null;
  const session = toSession(d), n = countSets(session), planned = d.items.reduce((m, i) => m + i.sets.length, 0), after = [...s.sessions, session], records = recordsIn(session, s.sessions);
  const leave = () => { const old = structuredClone(d); change(x => { x.draft = null; }); onClose(); ui.go('today'); ui.toast('Workout thrown away', () => change(x => { x.draft ??= old; })); };
  if (!n) return html`<${Sheet} title="Nothing logged yet" onClose=${onClose}><p>Tap the check mark after each set. If you started this by mistake, throw it away.</p><div class="pair"><button class="btn quiet" onClick=${leave}>Throw away</button><button class="btn" onClick=${onClose}>Keep going</button></div><//>`;
  const save = () => { change(x => { x.sessions.push(session); x.draft = null; }); onClose(); ui.go('today'); ui.toast('Workout saved'); };
  const works = muscleSets([session]), most = Math.max(...Object.values(works), 1);
  return html`<${Sheet} title=${n < planned ? 'Finish early?' : 'Workout done'} tall onClose=${onClose} foot=${html`<div class="pair"><button class="btn quiet" onClick=${leave}>Throw away</button><button class="btn" onClick=${save}>Save workout</button></div>`}>
    <div class="tiles three"><div><small>Time</small><b>${session.mins} min</b></div><div><small>Sets</small><b>${n}${n < planned ? ` of ${planned}` : ''}</b></div><div><small>Total moved</small><b>${fmt(Math.round(volume(session)))} kg</b></div></div>
    ${records.length > 0 && html`<h3>${records.length === 1 ? 'New record' : `${records.length} new records`}</h3><div class="group gold">${records.map(r => html`<div class="row slim" key=${r.id}><${Icon} name="trophy"/><span class="grow">${LIFTS[r.id].name}</span><b class="num">${r.kg ? `${fmt(r.kg)} kg × ${r.r}` : `${r.r}${LIFTS[r.id].kind === 'time' ? ' s' : ' reps'}`}</b></div>`)}</div>`}
    <h3>Next time</h3>
    <div class="group">${Object.entries(session.lifts).map(([id, l]) => {
      const L = LIFTS[id], plan = l.test || d.easy ? null : nextSets(id, after, s.settings);
      return html`<div class="row" key=${id}><${Thumb} id=${id}/><span class="grow"><b>${L.name}</b><small>${l.test ? `${l.sets[0].r} reps at ${fmt(l.sets[0].kg)} kg puts your one-rep max near ${fmt(Math.round(bestMax(session, id)))} kg.` : plan ? plan.text : 'Easy week, so nothing changes.'}</small></span>
        ${plan && usesBar(id) && html`<span class="num right"><b>${fmt(plan.sets[0].kg)}</b><small>kg</small></span>`}</div>`;
    })}</div>
    <h3>What you trained</h3>
    <${BodyMap} works=${Object.fromEntries(Object.entries(works).map(([m, v]) => [m, v / most]))} label="Muscles trained in this workout"/>
  <//>`;
}

function Walk({ s }) {
  const ui = useUI(), d = s.draft;
  useTick(1000); useAwake(true);
  const secs = Math.floor((Date.now() - d.start) / 1000), goal = walkMinutes(weekOf(s.settings.startDate, d.date)?.n ?? 1);
  const stop = keep => { const old = structuredClone(d); change(x => { if (keep) x.sessions.push({ id: d.id, type: 'walk', date: d.date, start: d.start, mins: Math.max(1, Math.round(secs / 60)) }); x.draft = null; }); ui.go('today'); ui.toast(keep ? 'Walk saved' : 'Walk thrown away', keep ? null : () => change(x => { x.draft ??= old; })); };
  return html`<div class="page-head"><h1>Walk</h1></div>
    <section class="panel walk"><p class="timer num" role="timer">${clock(secs)}</p>
      <div class="track" role="progressbar" aria-label="Walk" aria-valuenow=${Math.floor(secs / 60)} aria-valuemin="0" aria-valuemax=${goal}><i style=${{ width: `${Math.min(100, secs / goal / 0.6)}%` }}/></div>
      <p class="note mid">${secs / 60 >= goal ? `You reached ${goal} minutes.` : `${goal} minutes is the target.`} Walk at 5 to 6 km/h: you can talk, but not sing. Hands off the rails.</p>
      <div class="pair"><button class="btn quiet" onClick=${() => stop(false)}>Throw away</button><button class="btn" onClick=${() => stop(true)}>Finish walk</button></div></section>`;
}

/* ---------- choosing what to do ---------- */

const LIFT_DAYS = DAYS.map((d, i) => i).filter(i => DAYS[i].type === 'lift');

export function SessionList({ items, settings }) {
  const ui = useUI();
  return html`<ul class="plan">${items.map(i => { const bar = barOf(i, settings); return html`<li key=${i.id}><button onClick=${() => ui.open('lift', { id: i.id })}><${Thumb} id=${i.id} disc=${bar?.at(i.sets[0].kg)[0]}/><span class="grow"><b>${LIFTS[i.id].name}</b><small>${planText(i.id, i.sets)}${LIFTS[i.id].each ? ` per ${LIFTS[i.id].each}` : ''}</small></span>${bar && html`<${MiniPlates} list=${bar.at(i.sets[0].kg)}/>`}<${Icon} name="right"/></button></li>`; })}</ul>`;
}

export function Train() {
  const ui = useUI(), s = useStore(), { date } = ui, { settings } = s;
  const week = weekOf(settings.startDate, date), di = dayIndex(date), mon = monday(date);
  const did = i => s.sessions.some(x => x.day === i && x.date >= mon && x.date <= addDays(mon, 6));
  const [day, setDay] = useState(() => (LIFT_DAYS.includes(di) && !did(di) ? di : LIFT_DAYS.find(i => i >= di && !did(i)) ?? LIFT_DAYS.find(i => !did(i)) ?? LIFT_DAYS[0]));
  const [short, setShort] = useState(false);
  if (s.draft?.type === 'lift') return html`<${Session} s=${s}/>`;
  if (s.draft?.type === 'walk') return html`<${Walk} s=${s}/>`;
  const items = sessionItems({ day, week, short, sessions: s.sessions, settings, date }), works = {};
  for (const i of items) for (const [m, v] of Object.entries(LIFTS[i.id].works)) works[m] = Math.max(works[m] ?? 0, v);
  const mins = walkMinutes(week?.n ?? 1), walked = s.sessions.some(x => x.type === 'walk' && x.date === date);
  return html`
    <div class="page-head"><h1>Workout</h1></div>
    ${week ? html`<section class="weeks"><p><b>Week ${week.inBlock} of ${WEEKS}</b><small>${week.easy ? 'Easy week: same weights, fewer sets, more food.' : week.inBlock === TEST_WEEK ? 'Test week: one all-out bench set on Monday.' : week.inBlock < EASY_WEEK ? `Easy week in ${EASY_WEEK - week.inBlock} week${EASY_WEEK - week.inBlock === 1 ? '' : 's'}.` : `Bench test in ${TEST_WEEK - week.inBlock} week${TEST_WEEK - week.inBlock === 1 ? '' : 's'}.`}</small></p>
      <div role="img" aria-label=${`Week ${week.inBlock} of ${WEEKS}`}>${Array.from({ length: WEEKS }, (_, i) => html`<i key=${i} class=${i + 1 < week.inBlock ? 'on' : i + 1 === week.inBlock ? 'now' : ''}/>`)}</div></section>`
    : html`<p class="sub">Week 1 starts on ${dayName(settings.startDate)} ${dateText(settings.startDate)}.</p>`}

    <div class="seg" role="tablist" aria-label="Session">${LIFT_DAYS.map(i => html`<button key=${i} role="tab" aria-selected=${day === i} onClick=${() => setDay(i)}>${dayName(addDays(mon, i))}${did(i) && html`<${Icon} name="check"/>`}</button>`)}</div>
    <section class="panel session">
      <div class="session-head"><div class="grow"><h2>${DAYS[day].title}</h2><p>${items.length} exercises, about ${short ? 20 : DAYS[day].mins} min</p>${did(day) && html`<p class="ok-text"><${Icon} name="check"/>Done this week</p>`}</div><${BodyMap} works=${works} crop label="Muscles in this session"/></div>
      <${SessionList} items=${items} settings=${settings}/>
      <${Switch} id="short" label="20-minute version" note="For bad days: the first two lifts, two sets each." checked=${short} onChange=${setShort}/>
      <button class=${`btn${did(day) ? ' quiet' : ''}`} onClick=${() => { startLifting(day, short, date); ui.go('train'); }}>${did(day) ? 'Do it again' : 'Start workout'}</button>
    </section>

    <h2 class="section">Walk</h2>
    <section class="panel"><p><b>${mins} minutes, brisk</b></p><p class="note">On the treadmill or outside.${walked ? ' You already walked today.' : ''}</p>
      <div class="pair"><button class="btn quiet" onClick=${() => { const undo = logWalk(mins, date); ui.toast(`${mins}-minute walk logged`, undo); }}>Log ${mins} min</button><button class="btn quiet" onClick=${() => { startWalk(date); ui.go('train'); }}>Start timer</button></div></section>

    <h2 class="section">Tools</h2>
    <div class="group"><button class="row" onClick=${() => { startLifting(null, false, date); ui.go('train'); }}><${Icon} name="plus"/><span class="grow"><b>Empty workout</b><small>Pick the exercises yourself.</small></span><${Icon} name="right"/></button>
      <button class="row" onClick=${() => ui.open('load')}><${Icon} name="plates"/><span class="grow"><b>Plate calculator</b><small>Tap plates on and off the bar.</small></span><${Icon} name="right"/></button>
      <button class="row" onClick=${() => ui.open('library')}><${Icon} name="train"/><span class="grow"><b>All exercises</b><small>How to do them, records and history.</small></span><${Icon} name="right"/></button></div>`;
}

// Every exercise by day. With onPick it adds the one you tap to the workout you are in.
export function LibrarySheet({ onClose, onPick, without = [] }) {
  const ui = useUI(), s = useStore(), days = LIFT_DAYS.map(i => [i, DAYS[i].lifts.filter(id => !without.includes(id))]).filter(([, ids]) => ids.length);
  return html`<${Sheet} title=${onPick ? 'Add an exercise' : 'All exercises'} tall onClose=${onClose}>${days.map(([i, ids]) => html`<div key=${i}><h3>${dayName(addDays('2027-01-04', i))}: ${DAYS[i].title.toLowerCase()}</h3>
    <ul class="plan">${ids.map(id => { const best = s.sessions.reduce((m, x) => Math.max(m, bestMax(x, id)), 0); return html`<li key=${id}><button onClick=${() => { if (onPick) { onClose(); onPick(id); } else ui.stack('lift', { id }); }}><${Thumb} id=${id}/><span class="grow"><b>${LIFTS[id].name}</b><small>${best ? `One-rep max about ${fmt(Math.round(best))} kg` : `${LIFTS[id].sets} sets`}</small></span><${Icon} name=${onPick ? 'plus' : 'right'}/></button></li>`; })}</ul></div>`)}<//>`;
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
    const L = LIFTS[item.id], bar = barOf(item, s.settings), last = item.sets.filter(x => x.done).at(-1);
    const swap = bar ? changeText(last ? bar.at(last.kg) : [], bar.at(now.row.kg)) : '';
    hint = `${last ? 'Next' : L.short}: ${L.kind === 'time' ? `${now.row.r} s` : `${now.row.kg ? `${fmt(now.row.kg)} kg × ` : ''}${now.row.r}${now.row.kg ? '' : ' reps'}`}${swap && last ? `. ${swap}` : ''}`;
  }
  return html`<div class=${`rest${over ? ' over' : ''}`} role="timer" aria-label=${over ? 'Rest is over' : `Rest, ${left} seconds left`}>
    <i style=${{ transform: `scaleX(${over ? 1 : Math.min(1, left / rest.total)})` }}/>
    <p><b class="num">${over ? (left > -5 ? 'Go' : `+${clock(-left)}`) : clock(left)}</b><small>${hint}</small></p>
    ${!over && html`<button aria-label="15 seconds less" onClick=${() => set(d => { d.rest.until -= 15000; })}>−15</button><button aria-label="15 seconds more" onClick=${() => set(d => { d.rest.until += 15000; d.rest.total = Math.max(d.rest.total, left + 15); })}>+15</button>`}
    <button onClick=${() => set(d => { d.rest = null; })}>${over ? 'Close' : 'Skip'}</button>
  </div>`;
}
export const resting = () => !!get()?.draft?.rest;
