// The end of a workout: records, the time it took and where it went, the reps next to the plan, and what comes next time.
// The same page opens for past workouts.
import { html } from '../vendor/preact-htm.js';
import { EX } from './exercises.js';
import { workoutName } from './coach.js';
import { bestMax, recordsIn } from './strength.js';
import { nextSets, countSets, volume, muscleSets, setsText, clock } from './logic.js';
import { paceOf, repsOf } from './pace.js';
import { t, tr, fmt, kg as kgText, unit, dayName, dateText } from './i18n.js';
import { useStore, change } from './store.js';
import { useUI, Sheet } from './ui.js';
import { Icon, BodyMap, Thumb } from './graphics.js';
import { toSession, RecordRows } from './train.js';

const Tiles = ({ session, planned }) => { const n = countSets(session), moved = Math.round(volume(session)); return html`<div class="tiles three"><div><small>${t`Time`}</small><b>${unit(session.mins, 'min')}</b></div><div><small>${t`Sets`}</small><b>${n < planned ? t`${n} of ${planned}` : fmt(n)}</b></div>${moved > 0 && html`<div><small>${t`Total lifted`}</small><b>${kgText(moved)}</b></div>`}</div>`; };

// On time or not, how the rests went, and the minutes for every exercise with a mark where the plan ends.
export function paceTitle(p) { return p.verdict === 'on' ? t`Right on time` : p.verdict === 'long' ? t`${p.diff} minutes longer than planned` : t`${-p.diff} minutes faster than planned`; }
function Pace({ session }) {
  const p = paceOf(session);
  if (!p) return html`<h3>${t`Your time`}</h3><p class="note">${t`There is no feedback on time for this workout, because Vorm doesn't know when each set ended.`}</p>`;
  const most = Math.max(...p.lifts.flatMap(l => [l.took, l.due]), 1), late = p.rests - p.kept;
  const say = [
    t`The plan was about ${p.due} minutes, and you took ${p.mins}.`,
    p.rests > 0 && (late ? t`You started ${p.kept} of ${p.rests} sets on time after a rest.` : t`You started every set on time after a rest.`),
    p.cut > 1 && t`After ${p.cut} heavy sets you cut the rest short. With a full rest you get more reps in the next set.`,
  ].filter(Boolean).join(' ');
  return html`<h3>${t`Your time`}</h3>
    <section class=${`panel verdict pace ${p.verdict}`}><h3><${Icon} name=${p.verdict === 'on' ? 'check' : 'timer'}/>${paceTitle(p)}</h3><p>${say}</p>
      <ul class="sets">${p.lifts.map(l => { const over = Math.round(l.took - l.due); return html`<li key=${l.id} aria-label=${t`${tr(EX[l.id].short)}: ${Math.round(l.took)} minutes, planned ${Math.round(l.due)}`}><span>${tr(EX[l.id].short)}</span><div class="lane"><i style=${{ width: `${l.took / most * 100}%` }}/><u style=${{ left: `${l.due / most * 100}%` }}/></div><b class="num">${unit(Math.round(l.took), 'min')}${Math.abs(over) > 1 && html`<small>${over > 0 ? '+' : '−'}${Math.abs(over)}</small>`}</b></li>`; })}</ul>
      <p class="note">${t`The line shows the time in the plan, with warm-up sets and rests.`}</p></section>
    ${(p.heavy || p.other) && html`<h3>${t`Average rest`}</h3><div class="tiles">${[[t`Between heavy sets`, p.heavy], [t`Between other sets`, p.other]].map(([name, r]) => r && html`<div key=${name}><small>${name}</small><b>${clock(Math.round(r.got / 5) * 5)}</b><small>${t`planned ${clock(r.due)}`}</small></div>`)}</div>`}
    ${p.slow.length > 0 && html`<h3>${t`Where it took longer`}</h3><div class="group">${p.slow.map(l => html`<div class="row slim" key=${l.id}><span class="grow">${tr(EX[l.id].short)}<small>${l.sets.map(x => (x.first ? t`${clock(x.over)} getting ready` : t`${clock(x.over)} before set ${x.set}`)).join(', ')}</small></span><b class="num">+${clock(l.over)}</b></div>`)}</div>`}
    ${p.verdict === 'long' && late > p.kept && html`<p class="note">${t`Long rests don't hurt your progress. They only make the workout longer.`}</p>`}`;
}

// The sets that went better or worse than Vorm asked for.
function Reps({ session }) {
  const r = repsOf(session);
  if (!r) return null;
  return html`<h3>${t`Reps compared with the plan`}</h3>
    <div class="tiles three"><div><small>${t`More##reps`}</small><b>${fmt(r.better)}</b></div><div><small>${t`As planned`}</small><b>${fmt(r.same)}</b></div><div><small>${t`Fewer##reps`}</small><b>${fmt(r.short)}</b></div></div>
    ${r.lifts.length > 0 ? html`<div class="group">${r.lifts.map(({ id, off }) => html`<div class="row slim" key=${id}><${Icon} name=${off.every(x => x.r > x.aim) ? 'up' : off.every(x => x.r < x.aim) ? 'down' : 'swap'}/><span class="grow">${tr(EX[id].short)}<small>${off.map(x => (EX[id].kind === 'time' ? t`Set ${x.set}: ${x.r} s instead of ${x.aim}.` : t`Set ${x.set}: ${x.r} instead of ${x.aim}.`)).join(' ')}</small></span></div>`)}</div>` : html`<p class="note">${t`Every set went exactly as planned.`}</p>`}`;
}

const Trained = ({ session }) => { const works = muscleSets([session]), most = Math.max(...Object.values(works), 1); return html`<h3>${t`What you trained`}</h3><${BodyMap} works=${Object.fromEntries(Object.entries(works).map(([m, v]) => [m, v / most]))} label=${t`Muscles trained in this workout`}/>`; };

export function FinishSheet({ onClose }) {
  const ui = useUI(), s = useStore(), d = s.draft;
  if (d?.type !== 'lift') return null;
  const session = toSession(d, s.settings), n = countSets(session), planned = d.items.reduce((m, i) => m + i.sets.length, 0), after = { ...s, sessions: [...s.sessions, session] }, records = recordsIn(session, s.sessions);
  const leave = () => { const old = structuredClone(d); change(x => { x.draft = null; }); onClose(); ui.go('today'); ui.toast(t`Workout discarded`, () => change(x => { x.draft ??= old; })); };
  if (!n) return html`<${Sheet} title=${t`Nothing logged yet`} onClose=${onClose}><p>${t`Tap the check mark after each set. If you started this workout by mistake, discard it.`}</p><div class="pair"><button class="btn quiet" onClick=${leave}>${t`Discard`}</button><button class="btn" onClick=${onClose}>${t`Keep going`}</button></div><//>`;
  const save = () => { change(x => { x.sessions.push(session); x.draft = null; }); onClose(); ui.go('today'); ui.toast(t`Workout saved`); };
  return html`<${Sheet} title=${n < planned ? t`Finish early?` : t`Workout done`} tall read onClose=${onClose} foot=${html`<div class="pair"><button class="btn quiet" onClick=${leave}>${t`Discard`}</button><button class="btn" onClick=${save}>${t`Save workout`}</button></div>`}>
    <${Tiles} session=${session} planned=${planned}/>
    ${records.length > 0 && html`<h3>${t`New records`}</h3><${RecordRows} records=${records}/>`}
    <${Pace} session=${session}/>
    <${Reps} session=${session}/>
    <h3>${t`Next time`}</h3>
    <div class="group">${d.items.filter(i => session.lifts[i.id]).map(i => {
      const l = session.lifts[i.id], plan = l.test || d.easy ? null : nextSets({ id: i.id, role: i.role, lo: i.lo, hi: i.hi, sets: l.sets.length }, after);
      return html`<div class="row" key=${i.id}><${Thumb} id=${i.id}/><span class="grow"><b>${tr(EX[i.id].name)}</b><small>${l.test ? t`${l.sets[0].r} reps with ${l.sets[0].kg} kg means you could probably lift about ${Math.round(bestMax(session, i.id))} kg once.` : plan ? plan.text : t`Easy week, so nothing changes.`}</small></span>
        ${plan && plan.sets[0].kg > 0 && html`<span class="num right"><b>${fmt(plan.sets[0].kg)}</b><small>${tr('kg')}</small></span>`}</div>`;
    })}</div>
    <${Trained} session=${session}/>
  <//>`;
}

// A workout you already saved.
export function SummarySheet({ id, onClose }) {
  const s = useStore(), session = s.sessions.find(x => x.id === id);
  if (!session?.lifts) return null;
  const records = recordsIn(session, s.sessions.filter(x => x.date < session.date));
  return html`<${Sheet} title=${workoutName(session.name)} tall read onClose=${onClose}>
    <p class="note">${dayName(session.date)}, ${dateText(session.date)}</p>
    <${Tiles} session=${session}/>
    ${records.length > 0 && html`<h3>${t`New records`}</h3><${RecordRows} records=${records}/>`}
    <${Pace} session=${session}/>
    <${Reps} session=${session}/>
    <h3>${t`Sets`}</h3>
    <div class="group">${Object.entries(session.lifts).map(([k, l]) => html`<div class="row slim" key=${k}><span class="grow">${tr(EX[k].short)}</span><span class="num">${setsText(k, l.sets)}</span></div>`)}</div>
    <${Trained} session=${session}/>
  <//>`;
}
