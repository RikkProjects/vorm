import { html, useState, useEffect, useRef } from '../vendor/preact-htm.js';
import { DAYS, LIFTS, DUMBBELL, walkMinutes } from './plan.js';
import { weekOf, dayIndex, dayName, dateText, monday, addDays, sessionPlan, nextLoad, expectedReps, lastTime, platesFor, warmups, countSets, volume, bestMax, maxHistory, barWeight, sideText, clock, fmt } from './logic.js';
import { useStore, change, get, newId } from './store.js';
import { useUI, Sheet, useTick, useAwake, readySound, beep } from './ui.js';
import { Icon, LoadedBar, Treadmill, PLATE } from './graphics.js';

/* ---------- starting and saving ---------- */

export function startLifting(day, short, date) {
  change(s => {
    const week = weekOf(s.settings.startDate, date);
    s.draft = {
      id: newId(), type: 'lift', day, date, week: week?.n ?? 0, easy: !!week?.easy, short, start: Date.now(), open: 0, rest: null,
      items: sessionPlan(day, week, short).map(p => ({
        id: p.id, lo: p.lo, hi: p.hi, test: p.test, kg: p.test ? p.kg : nextLoad(p.id, s.sessions, s.settings.starts).kg, log: Array(p.sets).fill(null), left: null,
      })),
    };
  });
}
export const startWalk = date => change(s => { s.draft = { id: newId(), type: 'walk', date, start: Date.now() }; });
export const logWalk = (mins, date) => change(s => { s.sessions.push({ id: newId(), type: 'walk', date, start: Date.now(), mins }); });

const toSession = d => ({
  id: d.id, type: 'lift', day: d.day, date: d.date, week: d.week, easy: d.easy, short: d.short, start: d.start, mins: Math.max(1, Math.round((Date.now() - d.start) / 6e4)),
  lifts: Object.fromEntries(d.items.map(i => [i.id, { sets: i.log.filter(Boolean).map(({ kg, r }) => ({ kg, r })), left: i.left, ...(i.test ? { test: true } : {}) }]).filter(([, l]) => l.sets.length)),
});

/* ---------- one exercise ---------- */

const plateColour = (item, settings) => {
  const kind = LIFTS[item.id].kind;
  if (kind !== 'bar' && kind !== 'curlbar') return null;
  const top = platesFor(item.kg, barWeight(item.id, settings), settings.plates).list[0];
  return top >= 10 ? PLATE[top] : null;
};

function Exercise({ item, index, open, s, date }) {
  const ui = useUI(), L = LIFTS[item.id], { settings } = s;
  const [picked, setPicked] = useState(null);
  const done = item.log.filter(Boolean).length, all = done === item.log.length;
  const isBar = L.kind === 'bar' || L.kind === 'curlbar', timed = L.kind === 'time', loaded = isBar || L.kind === 'db' || item.kg > 0;
  const edit = fn => change(x => fn(x.draft.items[index], x.draft));
  const unit = timed ? 's' : 'reps', step = isBar ? 2.5 : L.kind === 'db' ? 1 : 1;
  const range = item.test ? 'As many as you can' : `${item.log.length} × ${item.lo}–${item.hi}${timed ? ' s' : ''}${L.each ? ` per ${L.each}` : ''}`;
  const weight = timed ? '' : item.kg ? `${fmt(item.kg)} kg` : 'Body weight';

  if (!open) {
    return html`<li class=${`lift${all ? ' all' : ''}`}><button class="lift-head" aria-expanded="false" onClick=${() => change(x => { x.draft.open = index; })}>
      <span><b>${L.name}</b><small>${done ? item.log.filter(Boolean).map(x => x.r).join(', ') + (timed ? ' s' : '') : range}</small></span>
      <span class="num">${weight}</span>${all ? html`<${Icon} name="check"/>` : html`<${Icon} name="down"/>`}</button></li>`;
  }

  const plan = item.test ? { text: 'Test day. Warm up, set the safety bars, then one all-out set with clean reps.' } : nextLoad(item.id, s.sessions, settings.starts);
  const plates = isBar ? platesFor(item.kg, barWeight(item.id, settings), settings.plates) : null;
  const before = lastTime(item.id, s.sessions);
  const heat = L.main && isBar ? warmups(item.kg, barWeight(item.id, settings)) : [];
  const colour = plateColour(item, settings);
  const setKg = kg => edit(i => { i.kg = Math.max(0, Math.round(kg * 100) / 100); });
  const bump = dir => {
    let kg = item.kg + dir * step;
    if (L.kind === 'db') kg = item.kg === 0 && dir > 0 ? DUMBBELL.min : kg < DUMBBELL.min ? 0 : Math.min(DUMBBELL.max, kg);
    setKg(kg);
  };
  const tap = i => {
    readySound();
    const x = item.log[i];
    if (x && picked === i) { edit(it => { it.log[i] = null; }); setPicked(null); return; }
    if (!x) {
      const r = expectedReps(item.id, item.kg, i, s.sessions, item);
      edit((it, d) => {
        it.log[i] = { kg: it.kg, r };
        const more = it.log.some(v => !v) || d.items.some((o, n) => n !== index && o.log.some(v => !v));
        d.rest = more ? { until: Date.now() + (L.main ? settings.restMain : settings.restOther) * 1000, total: L.main ? settings.restMain : settings.restOther } : null;
      });
    }
    setPicked(i);
  };
  const tweak = dir => edit(it => { const x = it.log[picked]; if (x) x.r = Math.max(0, x.r + dir * (timed ? 5 : 1)); });
  const next = s.draft.items.findIndex((o, n) => n > index && o.log.some(v => !v));

  return html`<li class="lift open">
    <button class="lift-head" aria-expanded="true" onClick=${() => change(x => { x.draft.open = -1; })}><span><b>${L.name}</b><small>${range}</small></span><${Icon} name="down"/></button>
    ${isBar && html`<div class="rack"><${LoadedBar} list=${plates.list} height=${120} label=${`${fmt(item.kg)} kg, ${sideText(plates)}`}/><div class="floor"/></div>`}
    ${!timed && html`<div class="weight">
      <button class="icon-btn solid" aria-label="Less weight" disabled=${item.kg <= 0} onClick=${() => bump(-1)}><${Icon} name="minus"/></button>
      <button class="kg" aria-label=${`Weight ${weight}, tap to type`} onClick=${() => ui.open('number', { title: L.name, value: item.kg, unit: 'kg', max: 400, note: isBar ? 'Total weight, bar included.' : 'Added weight. Zero means body weight.', save: 'Set weight', onSave: setKg })}>
        ${item.kg || isBar || L.kind === 'db' && item.kg ? html`<b>${fmt(item.kg)}</b> kg` : html`<b class="words">Body weight</b>`}</button>
      <button class="icon-btn solid" aria-label="More weight" onClick=${() => bump(1)}><${Icon} name="plus"/></button>
    </div>`}
    ${isBar && html`<p class="side">${sideText(plates)}${plates.missing ? `, ${fmt(plates.missing)} kg can't be made with your plates` : ''}</p>`}

    <div class="sets">
      ${item.log.map((x, i) => html`<button key=${i} class=${`set${x ? ' done' : ''}${picked === i ? ' picked' : ''}`} style=${x && colour ? { '--plate': colour[0], '--plate-ink': colour[1] } : {}}
        aria-label=${x ? `Set ${i + 1}: ${x.r} ${unit}, logged` : `Log set ${i + 1}`} onClick=${() => tap(i)}>${x ? x.r : expectedReps(item.id, item.kg, i, s.sessions, item)}</button>`)}
      ${!item.test && item.log.length < 6 && html`<button class="set add" aria-label="Add a set" onClick=${() => edit(it => { it.log.push(null); })}><${Icon} name="plus"/></button>`}
    </div>
    ${picked != null && item.log[picked]
      ? html`<div class="tweak"><button class="icon-btn solid" aria-label="One fewer" onClick=${() => tweak(-1)}><${Icon} name="minus"/></button>
          <span>Set ${picked + 1}: <b>${item.log[picked].r}</b> ${unit}</span>
          <button class="icon-btn solid" aria-label="One more" onClick=${() => tweak(1)}><${Icon} name="plus"/></button></div>`
      : html`<p class="hint">${done ? 'Tap a set to change it.' : 'Tap a circle when the set is done. You can fix the number after.'}</p>`}

    ${all && !item.test && !timed && html`<div class="left"><p>How many more could you have done?</p>
      <div class="choices" role="group" aria-label="Reps left">${[0, 1, 2, 3, 4].map(n => html`<button key=${n} aria-pressed=${item.left === n} onClick=${() => edit(it => { it.left = it.left === n ? null : n; })}>${n === 4 ? '4+' : n}</button>`)}</div></div>`}
    ${all && next > -1 && html`<button class="btn" onClick=${() => { change(x => { x.draft.open = next; }); setPicked(null); }}>Next: ${LIFTS[s.draft.items[next].id].name}</button>`}

    <dl class="facts">
      <div><dt>Plan</dt><dd>${plan.text}</dd></div>
      ${before && html`<div><dt>Last time</dt><dd>${before.lifts[item.id].sets.at(-1).kg ? `${fmt(before.lifts[item.id].sets.at(-1).kg)} kg × ` : ''}${before.lifts[item.id].sets.map(x => x.r).join(', ')}${timed ? ' s' : ''}, ${dateText(before.date)}</dd></div>`}
      ${heat.length > 0 && html`<div><dt>Warm up</dt><dd>${heat.map((h, i) => `${i ? `${fmt(h.kg)} kg` : 'Empty bar'} × ${h.r}`).join(', ')}</dd></div>`}
      <div><dt>Form</dt><dd>${L.cue}${L.demo && html` <a href=${L.demo} target="_blank" rel="noopener">See it</a>`}</dd></div>
    </dl>
  </li>`;
}

/* ---------- the whole session ---------- */

function Session({ s }) {
  const ui = useUI(), d = s.draft;
  useTick(15000);
  useAwake(true);
  const sets = d.items.reduce((n, i) => n + i.log.length, 0), done = d.items.reduce((n, i) => n + i.log.filter(Boolean).length, 0);
  const mins = Math.floor((Date.now() - d.start) / 6e4);
  return html`
    <section class="wood slim">
      <div class="topline"><p><b>${d.short ? '20-minute version' : dayName(addDays(monday(d.date), d.day))}</b> ${mins} min</p>
        <button class="btn small" onClick=${() => ui.open('finish')}>Finish</button></div>
      <h1>${DAYS[d.day].title}</h1>
      <div class="pips" role="img" aria-label=${`${done} of ${sets} sets done`}>${d.items.map((i, n) => html`<span key=${n}>${i.log.map((x, k) => html`<i key=${k} class=${x ? 'on' : ''}/>`)}</span>`)}</div>
    </section>
    <div class="ply"/>
    <ol class="lifts">${d.items.map((item, i) => html`<${Exercise} key=${item.id} item=${item} index=${i} open=${d.open === i} s=${s} date=${d.date}/>`)}</ol>
    <section class="action"><button class=${`btn${done === sets ? '' : ' quiet'}`} onClick=${() => ui.open('finish')}>Finish workout</button></section>`;
}

export function FinishSheet({ onClose }) {
  const ui = useUI(), s = useStore(), d = s.draft;
  if (!d) return null;
  const session = toSession(d), n = countSets(session);
  const after = [...s.sessions, session];
  const leave = () => { const old = structuredClone(d); change(x => { x.draft = null; }); onClose(); ui.go('today'); ui.toast('Workout thrown away', () => change(x => { x.draft = old; })); };
  if (!n) return html`<${Sheet} title="Nothing logged yet" onClose=${onClose}><p>Tap a circle for each set you do. If you started this by mistake, throw it away.</p><div class="pair"><button class="btn quiet" onClick=${leave}>Throw away</button><button class="btn" onClick=${onClose}>Keep going</button></div><//>`;
  const save = () => { change(x => { x.sessions.push(session); x.draft = null; }); onClose(); ui.go('today'); ui.toast('Workout saved'); };
  return html`<${Sheet} title="Finish workout" onClose=${onClose} foot=${html`<div class="pair"><button class="btn quiet" onClick=${leave}>Throw away</button><button class="btn" onClick=${save}>Save workout</button></div>`}>
    <p class="big"><b>${n}</b> set${n === 1 ? '' : 's'} in ${session.mins} min</p>
    <p class="note">${fmt(Math.round(volume(session)))} kg moved in total.</p>
    <ul class="next">${Object.entries(session.lifts).map(([id, l]) => {
      const L = LIFTS[id], plan = l.test || d.easy ? null : nextLoad(id, after, s.settings.starts);
      const best = maxHistory(s.sessions, id).reduce((m, x) => Math.max(m, x.v), 0), mine = bestMax(session, id);
      return html`<li key=${id}><span><b>${L.name}</b><small>${l.test ? `${l.sets[0].r} reps at ${fmt(l.sets[0].kg)} kg puts your max near ${fmt(Math.round(mine))} kg` : plan ? plan.text : 'Easy week, so nothing changes.'}</small></span>
        <span class="num">${plan && L.kind !== 'time' && L.kind !== 'body' ? `${fmt(plan.kg)} kg` : ''}${best && mine > best + 0.01 ? html`<em>Best yet</em>` : ''}</span></li>`;
    })}</ul>
  <//>`;
}

function Walk({ s }) {
  const ui = useUI(), d = s.draft;
  useTick(1000); useAwake(true);
  const secs = Math.floor((Date.now() - d.start) / 1000), goal = walkMinutes(weekOf(s.settings.startDate, d.date)?.n ?? 1);
  const stop = keep => { const old = structuredClone(d); change(x => { if (keep) x.sessions.push({ id: d.id, type: 'walk', date: d.date, start: d.start, mins: Math.max(1, Math.round(secs / 60)) }); x.draft = null; }); ui.go('today'); ui.toast(keep ? 'Walk saved' : 'Walk thrown away', keep ? null : () => change(x => { x.draft = old; })); };
  return html`
    <section class="wood"><div class="topline"><p><b>Walk</b> ${goal} minutes</p></div>
      <p class="timer">${clock(secs)}</p>
      <${Treadmill}/></section>
    <div class="ply progress"><i style=${{ width: `${Math.min(100, secs / goal / 0.6)}%` }}/></div>
    <section class="action"><p class="hint">5 to 6 km/h. You should be able to talk, but not sing. Hands off the rails.</p>
      <div class="pair"><button class="btn quiet" onClick=${() => stop(false)}>Throw away</button><button class="btn" onClick=${() => stop(true)}>Finish walk</button></div></section>`;
}

/* ---------- choosing what to do ---------- */

export function Train() {
  const ui = useUI(), s = useStore(), { date } = ui;
  const [short, setShort] = useState(false);
  if (s.draft?.type === 'lift') return html`<${Session} s=${s}/>`;
  if (s.draft?.type === 'walk') return html`<${Walk} s=${s}/>`;
  const week = weekOf(s.settings.startDate, date), di = dayIndex(date), mon = monday(date);
  const did = i => s.sessions.some(x => x.day === i && x.date >= mon && x.date <= addDays(mon, 6));
  const mins = walkMinutes(week?.n ?? 1);
  return html`
    <section class="wood slim"><h1>Train</h1><p class="meta">${week?.easy ? 'Easy week: fewer sets at the same weights.' : 'Pick a session. The weights are worked out from last time.'}</p></section>
    <div class="ply"/>
    <section class="action"><label class="switch"><span><b>20-minute version</b><small>For bad days: the first two lifts, two sets each.</small></span><input type="checkbox" id="short" checked=${short} onChange=${e => setShort(e.target.checked)}/></label></section>
    <ul class="sessions">
      ${[0, 2, 4].map(i => html`<li key=${i}>
        <div class="head"><h2>${DAYS[i].title}</h2>${did(i) ? html`<span class="tag">Done</span>` : i === di ? html`<span class="tag now">Today</span>` : html`<span class="tag">${dayName(addDays(mon, i))}</span>`}</div>
        <p>${sessionPlan(i, week, short).map(p => { const L = LIFTS[p.id], n = p.test ? p : nextLoad(p.id, s.sessions, s.settings.starts); return `${L.short}${n.kg ? ` ${fmt(n.kg)} kg` : ''}`; }).join(', ')}</p>
        <button class=${`btn${i === di && !did(i) ? '' : ' quiet'}`} onClick=${() => { startLifting(i, short, date); }}>Start</button></li>`)}
      <li><div class="head"><h2>Brisk walk</h2>${DAYS[di].type === 'walk' && html`<span class="tag now">Today</span>`}</div>
        <p>${mins} minutes on the treadmill, or outside.</p>
        <div class="pair"><button class="btn quiet" onClick=${() => { logWalk(mins, date); ui.toast(`${mins}-minute walk logged`); }}>Log ${mins} min</button><button class=${`btn${DAYS[di].type === 'walk' ? '' : ' quiet'}`} onClick=${() => startWalk(date)}>Start timer</button></div></li>
    </ul>`;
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
  const set = fn => change(x => { if (x.draft) fn(x.draft); });
  const over = left <= 0;
  return html`<div class=${`rest${over ? ' over' : ''}`} role="timer" aria-label=${over ? 'Rest is over' : `Rest, ${left} seconds left`}>
    <i style=${{ transform: `scaleX(${over ? 1 : left / rest.total})` }}/>
    <span>${over ? 'Go' : 'Rest'} <b>${over ? (left > -5 ? '' : `+${clock(-left)}`) : clock(left)}</b></span>
    ${!over && html`<button onClick=${() => set(d => { d.rest.until += 30000; d.rest.total = Math.max(d.rest.total, left + 30); })}>+30 s</button>`}
    <button onClick=${() => set(d => { d.rest = null; })}>${over ? 'Close' : 'Skip'}</button>
  </div>`;
}
export const resting = () => !!get()?.draft?.rest;
