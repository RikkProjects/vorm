import { html } from '../vendor/preact-htm.js';
import { DAYS, LIFTS, WEEKS, titleOf, walkMinutes } from './plan.js';
import { weekOf, dayIndex, dayName, dateText, parse, monday, addDays, diffDays, sessionItems, ladder, sideText, targetsFor, sum, mealForHour, average7, countSets, volume, recordsIn, muscleSets, barWeight, usesBar, planText, fmt } from './logic.js';
import { useStore, dayOf, editDay, change, now } from './store.js';
import { useUI, Meter } from './ui.js';
import { Icon, LoadedBar, BodyMap, Ring, Thumb } from './graphics.js';
import { startLifting, startWalk, logWalk } from './train.js';

const NUMBER = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'];

export function Today() {
  const ui = useUI(), s = useStore(), { date } = ui;
  const { settings } = s, day = dayOf(date), di = dayIndex(date), D = DAYS[di];
  const week = weekOf(settings.startDate, date), target = targetsFor(settings, date);
  const done = s.sessions.filter(x => x.date === date), mon = monday(date), dates = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  const thisWeek = s.sessions.filter(x => x.date >= mon && x.date <= dates[6]);
  const missed = week ? DAYS.map((d, i) => i).filter(i => i < di && DAYS[i].type === 'lift' && !thisWeek.some(x => x.day === i)) : [];
  const lifting = done.find(x => x.day === di) ?? done.find(x => x.type === 'lift'), walked = done.find(x => x.type === 'walk');
  const eaten = sum(day.food ?? []), left = target.kcal - eaten.kcal;

  let hero;
  if (s.draft) {
    const d = s.draft, sets = d.items?.flatMap(i => i.sets) ?? [], n = sets.filter(x => x.done).length;
    hero = html`<section class="panel hero"><h2>${d.type === 'walk' ? 'Walk in progress' : 'Workout in progress'}</h2><p>${d.type === 'walk' ? 'The timer is running.' : `${titleOf(d.day)}, ${n} of ${sets.length} sets done.`}</p>
      ${sets.length > 0 && html`<div class="track"><i style=${{ width: `${n / sets.length * 100}%` }}/></div>`}<button class="btn" onClick=${() => ui.go('train')}>Continue</button></section>`;
  } else if (!week) {
    const n = diffDays(date, settings.startDate);
    hero = html`<section class="panel hero"><h2>Starts ${n === 1 ? 'tomorrow' : `${dayName(settings.startDate)} ${dateText(settings.startDate)}`}</h2><p>${n === 1 ? 'One day' : `${NUMBER[n] ?? n} days`} to go. You can log food and weight already.</p>
      <div class="hero-bar"><${LoadedBar} list=${[20, 15, 10, 5]} radius=${62} label="A loaded bar"/></div>
      <button class="btn quiet" onClick=${() => { const old = settings.startDate; change(x => { x.settings.startDate = mon; }); ui.toast('This is week 1 now', () => change(x => { x.settings.startDate = old; })); }}>Start this week instead</button></section>`;
  } else if (lifting) {
    const records = recordsIn(lifting, s.sessions.filter(x => x.date < date)), works = muscleSets([lifting]), most = Math.max(...Object.values(works), 1);
    hero = html`<section class="panel hero"><div class="session-head"><div class="grow"><p class="ok-text"><${Icon} name="check"/>Workout done</p><h2>${titleOf(lifting.day)}</h2></div><${BodyMap} crop works=${Object.fromEntries(Object.entries(works).map(([m, v]) => [m, v / most]))} label="Muscles you trained"/></div>
      <div class="tiles three"><div><small>Time</small><b>${lifting.mins} min</b></div><div><small>Sets</small><b>${countSets(lifting)}</b></div><div><small>Moved</small><b>${fmt(Math.round(volume(lifting)))} kg</b></div></div>
      ${records.length > 0 && html`<div class="group gold">${records.slice(0, 4).map(r => html`<div class="row slim" key=${r.id}><${Icon} name="trophy"/><span class="grow">${LIFTS[r.id].name}</span><b class="num">${r.kg ? `${fmt(r.kg)} kg × ${r.r}` : `${r.r}${LIFTS[r.id].kind === 'time' ? ' s' : ' reps'}`}</b></div>`)}</div>`}</section>`;
  } else if (D.type === 'lift') {
    const items = sessionItems({ day: di, week, sessions: s.sessions, settings, date }), first = items.find(i => usesBar(i.id)), kg = first.sets[0].kg;
    const list = ladder(first.sets.map(x => x.kg), barWeight(first.id, settings), settings.stock).at(kg);
    hero = html`<section class="panel hero"><h2>${D.title}</h2><p>${week.easy ? 'Easy week: same weights, fewer sets, more food.' : `${NUMBER[items.length]} exercises, about ${D.mins} minutes.`}</p>
      <div class="hero-bar"><${LoadedBar} list=${list} radius=${64} label=${`${LIFTS[first.id].name}, ${fmt(kg)} kg. ${sideText(list)}`}/></div>
      <p class="hero-load"><b>${LIFTS[first.id].name} ${fmt(kg)} kg</b><span>${sideText(list)}</span></p>
      <button class="btn" onClick=${() => { startLifting(di, false, date); ui.go('train'); }}>Start workout</button>
      <ul class="then">${items.slice(1).map(i => html`<li key=${i.id}><span>${LIFTS[i.id].name}</span><span class="num">${planText(i.id, i.sets)}</span></li>`)}</ul></section>`;
  } else if (D.type === 'walk') {
    const mins = walkMinutes(week.n);
    hero = html`<section class="panel hero"><h2>${walked ? 'Walk done' : D.title}</h2><p>${walked ? `${walked.mins} minutes. ${walked.mins >= mins ? 'That is the full target.' : `The target is ${mins}.`}` : 'At a pace where you can talk but not sing.'}</p>
      ${!walked && html`<p class="huge num">${mins}<small>minutes</small></p><div class="pair"><button class="btn quiet" onClick=${() => { const undo = logWalk(mins, date); ui.toast(`${mins}-minute walk logged`, undo); }}>Log ${mins} min</button><button class="btn" onClick=${() => { startWalk(date); ui.go('train'); }}>Start timer</button></div>`}</section>`;
  } else hero = html`<section class="panel hero"><h2>${D.title}</h2><p>${di === 6 ? 'No training today. Take five minutes for the check-in.' : `No training today. Walk to ${fmt(target.steps)} steps and eat well.`}</p>${di === 6 && html`<button class="btn" onClick=${() => ui.go('progress')}>Do the check-in</button>`}</section>`;

  const setSteps = n => editDay(date, d => { d.steps = n; });
  const weigh = n => { editDay(date, d => { d.weight = n; }); if (settings.startWeight == null) change(x => { x.settings.startWeight = n; }); };
  const avg = average7(s.days, date), lastWaist = Object.keys(s.days).filter(d => s.days[d].waist > 0 && d <= date).sort().at(-1), waistDue = !lastWaist || diffDays(lastWaist, date) >= 6;
  const ask = {
    weight: () => ui.open('number', { title: 'Weight this morning', value: day.weight ?? (avg ? Math.round(avg * 10) / 10 : settings.startWeight), unit: 'kg', min: 40, max: 250, note: 'After the toilet, before breakfast.', onSave: weigh, onClear: day.weight ? () => editDay(date, d => { delete d.weight; }) : null }),
    steps: () => ui.open('number', { title: 'Steps today', value: day.steps ?? null, unit: 'steps', whole: true, max: 100000, onSave: setSteps, onClear: day.steps ? () => setSteps(0) : null }),
    waist: () => ui.open('number', { title: 'Waist at the navel', value: day.waist ?? s.days[lastWaist]?.waist ?? null, unit: 'cm', min: 50, max: 200, note: settings.height ? `Goal: under ${fmt(settings.height / 2, 1)} cm, half your height.` : 'Breathe out normally, then measure.', onSave: n => editDay(date, d => { d.waist = n; }), onClear: day.waist ? () => editDay(date, d => { delete d.waist; }) : null }),
  };
  const steps = day.steps ?? 0;

  return html`
    <div class="page-head"><div><h1>${dayName(date)}</h1><p>${dateText(date)}${week ? `, week ${week.inBlock} of ${WEEKS}` : ''}</p></div><button class="icon-btn solid" aria-label="Settings" onClick=${() => ui.open('settings')}><${Icon} name="settings"/></button></div>
    <section class="strip" aria-label="This week">${dates.map((d, i) => {
      const type = DAYS[i].type, hit = thisWeek.some(x => (type === 'lift' ? x.day === i : type === 'walk' ? x.type === 'walk' && x.date === d : false));
      return html`<div key=${d} class=${`${d === date ? 'now ' : ''}${hit ? 'hit' : ''}`} role="img" aria-label=${`${dayName(d)}: ${DAYS[i].title}${hit ? ', done' : ''}`}><span>${dayName(d)[0]}</span><b class="num">${parse(d).getDate()}</b><i class=${`is-${type}`}>${hit && html`<${Icon} name="check"/>`}</i></div>`;
    })}</section>
    ${hero}
    ${missed.length > 0 && !lifting && !s.draft && D.type !== 'lift' && html`<div class="group"><button class="row" onClick=${() => { startLifting(missed.at(-1), false, date); ui.go('train'); }}>
      <${Thumb} id=${DAYS[missed.at(-1)].lifts[0]}/><span class="grow"><b>${dayName(dates[missed.at(-1)])}'s workout is still open</b><small>${DAYS[missed.at(-1)].title}. Do it today and carry on.</small></span><${Icon} name="right"/></button></div>`}

    ${(settings.height == null || settings.goalWeight == null) && html`<h2 class="section">Two numbers to start</h2><div class="group setup">
      ${[['height', 'Your height', 'cm', 120, 230, 'Used for your waist goal.'], ['goalWeight', 'Your goal weight', 'kg', 40, 250, 'Used on the Progress screen.']].map(([k, name, unit, min, max, why]) => html`<div class="row" key=${k}><span class="grow"><b>${name}</b><small>${settings[k] ? `${fmt(settings[k])} ${unit}` : why}</small></span>
        <button class="chip" onClick=${() => ui.open('number', { title: name, value: settings[k], unit, min, max, note: 'Stays on this phone.', onSave: n => change(x => { x.settings[k] = n; }) })}>${settings[k] ? 'Change' : 'Add'}</button></div>`)}</div>`}

    <div class="section-head"><h2>Food</h2><button class="text-btn" onClick=${() => ui.go('food')}>See the day</button></div>
    <section class="panel food-card">
      <${Ring} share=${eaten.kcal / target.kcal}><b class="num">${fmt(Math.abs(left))}</b><small>kcal ${left < 0 ? 'over' : 'left'}</small><//>
      <div class="meters"><${Meter} name="Protein" value=${eaten.p} target=${target.p} main/><${Meter} name="Carbs" value=${eaten.c} target=${target.c}/><${Meter} name="Fat" value=${eaten.f} target=${target.f}/></div>
      <button class="btn quiet" onClick=${() => ui.open('addFood', { date, meal: mealForHour(now().getHours()) })}><${Icon} name="plus"/>Add food</button>
    </section>

    <h2 class="section">Body</h2>
    <div class="body-tiles">
      <button class="tile" aria-label=${day.weight ? `Weight ${fmt(day.weight, 1)} kg, change` : 'Weigh in'} onClick=${ask.weight}><small><${Icon} name="weight"/>Weight</small><b class="num">${day.weight ? html`${fmt(day.weight, 1)}<i>kg</i>` : 'Weigh in'}</b><small>${avg ? `7-day average ${fmt(avg, 1)}` : 'Before breakfast'}</small></button>
      <div class="tile steps"><button aria-label=${`Steps ${fmt(steps)}, change`} onClick=${ask.steps}><small><${Icon} name="walk"/>Steps</small><b class="num">${fmt(steps)}</b><span class="track"><i style=${{ width: `${Math.min(100, steps / target.steps * 100)}%` }}/></span></button><button class="chip" onClick=${() => setSteps(steps + 1000)}>+1,000</button></div>
      ${(waistDue || day.waist) && html`<button class="tile wide" onClick=${ask.waist}><small><${Icon} name="waist"/>Waist</small><b class="num">${day.waist ? html`${fmt(day.waist, 1)}<i>cm</i>` : 'Measure'}</b><small>${day.waist ? 'Measured today' : lastWaist ? `Last ${fmt(s.days[lastWaist].waist, 1)} cm, ${dateText(lastWaist)}` : 'Once a week, at the navel'}</small></button>`}
    </div>`;
}
