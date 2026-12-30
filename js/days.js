// Changing when you train: other days, more or fewer of them, or another length. The plan follows, and the page says what that does to your week.
import { html, useMemo, useState } from '../vendor/preact-htm.js';
import { EX, MUSCLES } from './exercises.js';
import { fitDays, makePlan, weekChanges, coverOf, foodFor, exercisesIn, workoutName, cardioName, minutesFor, LENGTHS, restFor } from './coach.js';
import { addDays, monday } from './logic.js';
import { t, tr, fmt, and, low, dayName, dayIn, dayLetter } from './i18n.js';
import { useStore, change, bodyWeight } from './store.js';
import { useUI, Sheet, Choice } from './ui.js';
import { Icon, Thumb } from './graphics.js';
import { PlanChoices } from './planinfo.js';

// What you already did this week stays with its workout when that moves. from: which day it was on before.
const follow = (s, from, mon) => s.sessions.forEach(x => { if (x.type !== 'lift' || x.day == null || x.date < mon) return; const to = DAYS.find(i => from[i] === x.day); if (to != null) x.day = to; });
const DATE = i => addDays('2027-01-04', i), DAYS = [0, 1, 2, 3, 4, 5, 6], same = (a, b) => JSON.stringify(a) === JSON.stringify(b);      // any Monday to Sunday, for day names
const flip = (list, i) => (list.includes(i) ? list.filter(x => x !== i) : [...list, i].sort((a, b) => a - b));

export const DayPicker = ({ days, onPick, label, off = [] }) => html`<div class="days" role="group" aria-label=${label}>${DAYS.map(i => html`<button key=${i} aria-pressed=${days.includes(i)} disabled=${off.includes(i)} aria-label=${dayName(DATE(i))} onClick=${() => onPick(i)}>${dayLetter(DATE(i))}</button>`)}</div>`;

// The two questions about time. The setup asks them too.
export function WhenPage({ profile: p, onDays, onMinutes }) {
  const { days, minutes } = p, n = days.length;
  return html`<div class="stacked"><p>${t`Strength training days`}</p><${DayPicker} days=${days} label=${t`Strength training days`} onPick=${i => onDays(flip(days, i))}/>
      <p class=${`note${n < 2 || n > 6 ? ' error' : ''}`}>${n < 2 ? t`Choose at least two days.` : n > 6 ? t`Keep at least one day free.` : p.level === 0 && n > 4 ? t`In your first months, three or four days are enough.` : p.goal === 'stamina' && n > 4 ? t`Your goal needs cardio as well. Four days or fewer leave room for it.` : t`${n} days a week. Leave a rest day between them when you can.`}</p></div>
    <div class="stacked"><p>${t`Minutes per workout`}</p><${Choice} label=${t`Minutes per workout`} value=${minutes} options=${Object.keys(LENGTHS).map(Number).map(m => [m, fmt(m)])} onPick=${onMinutes}/><p class="note">${t`In ${minutes} minutes you can do about ${exercisesIn(p)} exercises.`}</p></div>`;
}

const names = list => and(list.map(m => low(tr(MUSCLES[m]))));

// Is everything still covered? The big muscles decide. Abs, calves and arms also work in the big lifts.
const SMALL = ['abs', 'calves', 'biceps', 'triceps'];
function Check({ week, before, profile, was }) {
  const now = coverOf(week, profile), old = coverOf(before, was), big = now.few.filter(m => !SMALL.includes(m)), small = now.few.filter(m => SMALL.includes(m)), worse = big.some(m => !old.few.includes(m));
  return html`<section class=${`panel verdict check${big.length ? ' act' : ' good'}`} aria-live="polite"><h3><${Icon} name=${big.length ? 'info' : 'check'}/>${big.length ? t`Not enough sets for: ${names(big)}` : small.length ? t`Your big muscles still get enough sets` : t`Every muscle still gets enough sets`}</h3>
    <p>${[
      big.length > 0 && (worse ? t`Longer workouts or one more day would fix that.` : t`It was like that before, too.`),
      small.length > 0 && t`Fewer than your goal asks for: ${names(small)}.`,
      now.less.length > 0 && t`A little less than your goal, which is fine: ${names(now.less)}.`,
      now.sets !== old.sets && t`${now.sets} sets a week instead of ${old.sets}.`,
    ].filter(Boolean).join(' ')}</p></section>`;
}

// The new week next to the old one. Workouts that stay as they are take one line, in the others everything new is marked.
function Changed({ was, next, settings }) {
  const { days, left, once } = weekChanges(was.week, next.plan.week, next.from), goes = DAYS.filter(i => was.week[i].type === 'lift' && next.plan.week[i].type !== 'lift'), walks = w => DAYS.filter(i => w[i].type === 'walk'), list = ids => ids.map(id => tr(EX[id].short)).join(', ');
  const calm = d => d.from != null && d.items.every(i => !i.new && i.had === i.sets && !i.reps) && !d.gone.length;
  const card = at => {
    const d = days.find(x => x.at === at), now = next.plan.week[at];
    if (!d) return html`<section class="day-card calm" key=${at}><h3>${dayName(DATE(at))}<span>${now.type === 'walk' ? cardioName(next.plan.cardio, now.hard) : t`Rest day`}</span></h3><small>${t`Before: ${low(workoutName(was.week[at].name))}`}</small></section>`;
    const head = html`<h3>${dayName(DATE(at))}<span>${workoutName(now.name)}, ${t`about ${minutesFor(d.items, settings)} min`}</span></h3>`, from = d.from == null ? html`<small>${t`A new workout`}</small>` : d.from !== at && html`<small>${t`Before: ${dayIn(DATE(d.from))}`}</small>`;
    return calm(d) ? html`<section class="day-card calm" key=${at}>${head}${from || html`<small>${t`Stays the same`}</small>`}</section>` : html`<section class="day-card" key=${at}>${head}${from}
      <ul class="mini-plan">${d.items.map(i => html`<li key=${i.id}><${Thumb} id=${i.id}/><span class="grow">${tr(EX[i.id].name)}${i.new && d.from != null && html` <em class="tag">${t`New here`}</em>`}</span><span class="num soft">${i.had && i.had !== i.sets ? t`${i.sets} sets, was ${i.had}` : t`${i.sets} sets`}</span></li>`)}</ul>
      ${d.gone.length > 0 && html`<p class="note out">${t`Taken out: ${list(d.gone)}`}</p>`}</section>`;
  };
  return html`<h3>${t`Your new week`}</h3>${[...new Set([...goes, ...days.map(d => d.at)])].sort((a, b) => a - b).map(card)}
    ${left.length > 0 && html`<p class="note">${t`No longer in your plan: ${list(left)}.`}</p>`}
    ${once.length > 0 && html`<p class="note">${t`Less often than before: ${list(once)}.`}</p>`}
    ${!same(walks(was.week), walks(next.plan.week)) && walks(next.plan.week).length > 0 && html`<p class="note">${t`Cardio is now on: ${walks(next.plan.week).map(i => dayIn(DATE(i))).join(', ')}.`}</p>`}`;
}

// days: what to start with, when a day was already taken out or added elsewhere.
export function DaysSheet({ days: first, onClose }) {
  const ui = useUI(), s = useStore(), now = DAYS.filter(i => s.plan.week[i].type === 'lift'), [days, setDays] = useState(first ?? now), [minutes, setMinutes] = useState(s.profile.minutes), [way, setWay] = useState('keep'), [more, setMore] = useState({});
  const profile = { ...s.profile, ...(way === 'new' ? more : {}), days, minutes }, ok = days.length > 1 && days.length < 7, moved = !same(days, now) || minutes !== s.profile.minutes;
  const next = useMemo(() => (!ok || !moved ? null : way === 'keep' ? fitDays(s, { days, minutes }) : { plan: { ...makePlan({ ...s, profile }), block: s.plan.block }, profile, from: null }), [String(days), minutes, way, JSON.stringify(more)]);
  // Training less or more changes what you burn. A target you set yourself moves by the same amount.
  const full = p => p.sex && p.age && p.height && bodyWeight(s), kcal = next && full(s.profile) ? foodFor({ ...next.profile, weight: bodyWeight(s) }, next.plan).kcal - foodFor({ ...s.profile, weight: bodyWeight(s) }, s.plan).kcal : 0;
  const apply = () => {
    const old = structuredClone({ plan: s.plan, profile: s.profile, targets: s.settings.targets, sessions: s.sessions });
    change(x => { if (next.from) follow(x, next.from, monday(ui.date)); x.plan = next.plan; x.profile = next.profile; if (kcal) { const g = x.settings.targets; g.kcal += kcal; g.c = Math.max(50, g.c + Math.round(kcal / 20) * 5); } });
    onClose(); ui.toast(t`Plan updated`, () => change(x => { x.plan = old.plan; x.profile = old.profile; x.settings.targets = old.targets; x.sessions = old.sessions; }));
  };
  return html`<${Sheet} title=${t`Training days`} tall steady onClose=${onClose} foot=${html`<div class="pair"><button class="btn quiet" onClick=${onClose}>${t`Keep as is`}</button><button class="btn" disabled=${!next} onClick=${apply}>${t`Update`}</button></div>`}>
    <div class="page-in"><${WhenPage} profile=${profile} onDays=${setDays} onMinutes=${setMinutes}/>
    ${!moved && html`<p class="note">${t`Tap a day to add or remove it. You will see what that does to your plan before anything changes.`}</p>`}
    ${next && html`<div class="stacked"><p>${t`What happens to your plan`}</p><${Choice} label=${t`What happens to your plan`} value=${way} options=${[['keep', t`Keep my workouts`], ['new', t`Make a new plan`]]} onPick=${setWay}/></div>
      <${Check} week=${next.plan.week} before=${s.plan.week} profile=${next.profile} was=${s.profile}/>
      ${way === 'keep' ? html`<${Changed} was=${s.plan} next=${next} settings=${s.settings}/>
          <div class="group"><button class="row slim" onClick=${() => ui.stack('sets', { s: { ...s, plan: next.plan, profile: next.profile } })}><${Icon} name="muscle"/><span class="grow">${t`Sets per muscle`}</span><${Icon} name="right"/></button></div>`
        : html`<${PlanChoices} s=${{ ...s, plan: next.plan, profile: next.profile }} set=${fn => setMore(old => { const p = { ...s.profile, ...old, days, minutes }; fn(p); return { split: p.split, mix: p.mix }; })}/><${Fresh} plan=${next.plan} rest=${restFor(next.profile)}/>`}
      ${Math.abs(kcal) > 24 && html`<p class="note">${kcal < 0 ? t`You burn less when you train less, so your daily target goes down by ${-kcal} kcal.` : t`You burn more when you train more, so your daily target goes up by ${kcal} kcal.`}</p>`}`}</div>
  <//>`;
}
const Fresh = ({ plan, rest }) => html`${DAYS.filter(i => plan.week[i].type !== 'rest').map(i => { const d = plan.week[i]; return html`<section class="day-card" key=${i}><h3>${dayName(DATE(i))}<span>${d.items ? `${workoutName(d.name)}, ${t`about ${minutesFor(d.items, rest)} min`}` : cardioName(plan.cardio, d.hard)}</span></h3>
  ${d.items && html`<ul class="mini-plan">${d.items.map(x => html`<li key=${x.id}><${Thumb} id=${x.id}/><span class="grow">${tr(EX[x.id].name)}</span><span class="num soft">${t`${x.sets} sets`}</span></li>`)}</ul>`}</section>`; })}`;

/* ---------- one day ---------- */

// Muscles that two days in a row would both work hard.
const BIG = ['chest', 'upper-back', 'quadriceps', 'hamstring', 'gluteal'], hard = d => BIG.filter(m => (d?.items ?? []).reduce((n, i) => n + (EX[i.id].works[m] === 1 ? i.sets : 0), 0) > 2);
const tight = (week, i) => [(i + 6) % 7, (i + 1) % 7].map(j => [j, hard(week[i]).filter(m => hard(week[j]).includes(m))]).filter(([, m]) => m.length);

export function DaySheet({ day, onClose }) {
  const ui = useUI(), s = useStore(), { week } = s.plan, D = week[day], [to, setTo] = useState(day), lifting = DAYS.filter(i => week[i].type === 'lift');
  if (D?.type !== 'lift') return null;
  const next = [...week]; [next[day], next[to]] = [week[to], week[day]];
  const close = to === day ? [] : [...tight(next, to), ...(week[to].items ? tight(next, day).map(([j, m]) => [j, m, day]) : [])], other = week[to];
  const move = () => {
    const old = structuredClone({ plan: s.plan, days: s.profile.days, sessions: s.sessions });
    change(x => { follow(x, { [to]: day, [day]: to }, monday(ui.date)); x.plan.week = next; x.profile.days = DAYS.filter(i => next[i].type === 'lift'); });
    onClose(); ui.toast(other.items ? t`Days swapped` : t`Moved to ${dayIn(DATE(to))}`, () => change(x => { x.plan = old.plan; x.profile.days = old.days; x.sessions = old.sessions; }));
  };
  const what = d => (d.type === 'walk' ? cardioName(s.plan.cardio, d.hard) : workoutName(d.name));
  return html`<${Sheet} title=${dayName(DATE(day))} onClose=${onClose} foot=${to !== day && html`<button class="btn" onClick=${move}>${other.items ? t`Swap the days` : t`Move`}</button>`}>
    <p class="note">${workoutName(D.name)}, ${t`about ${minutesFor(D.items, s.settings)} min`}</p>
    <div class="stacked"><p>${t`Move to another day`}</p><${DayPicker} days=${[to]} label=${t`Move to another day`} onPick=${setTo}/></div>
    ${to !== day && html`<p class="note">${[other.type !== 'rest' && t`${what(other)} moves to ${dayIn(DATE(day))}.`, ...close.slice(0, 1).map(([j, m, i = to]) => t`${dayName(DATE(i))} and ${dayIn(DATE(j))} would then both work these muscles hard: ${m.map(x => low(tr(MUSCLES[x]))).join(', ')}. A day of rest between them is better.`)].filter(Boolean).join(' ') || t`Everything else stays the same.`}</p>`}
    <div class="group"><button class="row danger" disabled=${lifting.length < 3} onClick=${() => { onClose(); ui.stack('days', { days: lifting.filter(i => i !== day) }); }}><${Icon} name="trash"/><span class="grow"><b>${t`Remove this day`}</b><small>${lifting.length < 3 ? t`Vorm needs at least two training days.` : t`You will see what that does to your plan first.`}</small></span></button></div>
  <//>`;
}
