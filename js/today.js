// The first screen: what to do today, what you have eaten, and your body numbers.
import { html } from '../vendor/preact-htm.js';
import { EX } from './exercises.js';
import { COACH, workoutName, cardioName, minutesFor } from './coach.js';
import { usesBar, sideText } from './loads.js';
import { recordsIn } from './strength.js';
import { WEEKS, weekOf, walkMinutes, dayIndex, monday, addDays, diffDays, readyDay, targetsFor, sum, average7, countSets, volume, muscleSets, planText } from './logic.js';
import { t, tr, fmt, kg as kgText, unit, parse, dayName, dayLetter, dateText } from './i18n.js';
import { useStore, dayOf, editDay, change, bodyWeight } from './store.js';
import { useUI, Meter } from './ui.js';
import { Icon, BodyMap, Figure, Ring, Thumb } from './graphics.js';
import { LoadedBar } from './bar.js';
import { startLifting, startCardio, logCardio, barOf, perText, paceText, RecordRows } from './train.js';
import { pasteHealth } from './health.js';
import { AskFood } from './food.js';
import { Avatar } from './profile.js';

export function Today() {
  const ui = useUI(), s = useStore(), { date } = ui, { settings, plan, profile } = s;
  const day = dayOf(date), di = dayIndex(date), D = plan.week[di], lift = D.type === 'lift' && D.items.length > 0;
  const week = weekOf(settings.startDate, date), target = targetsFor(s, date), cardio = cardioName(plan.cardio);
  const done = s.sessions.filter(x => x.date === date), mon = monday(date), dates = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  const thisWeek = s.sessions.filter(x => x.date >= mon && x.date <= dates[6]);
  const missed = week ? [0, 1, 2, 3, 4, 5, 6].filter(i => i < di && plan.week[i].items?.length && !thisWeek.some(x => x.day === i)) : [];
  const lifted = done.find(x => x.day === di) ?? done.find(x => x.type === 'lift'), walked = done.find(x => x.type === 'walk');
  const eaten = sum(day.food ?? []), left = target.kcal - eaten.kcal;
  const go = (i, short = false) => { startLifting(i, short, date); ui.go('train'); };

  let hero;
  if (s.draft) {
    const d = s.draft, sets = d.items?.flatMap(i => i.sets) ?? [], n = sets.filter(x => x.done).length, walk = d.type === 'walk';
    hero = html`<section class="panel hero"><p class="ok-text">${t`In progress`}</p><h2>${walk ? cardioName(d.kind) : workoutName(d.name)}</h2><p>${walk ? t`The timer is running.` : t`${n} of ${sets.length} sets`}</p>
      ${sets.length > 0 && html`<div class="track"><i style=${{ width: `${n / sets.length * 100}%` }}/></div>`}<button class="btn" onClick=${() => ui.go('train')}>${t`Continue`}</button></section>`;
  } else if (!week) {
    const n = diffDays(date, settings.startDate);
    hero = html`<section class="panel hero"><h2>${n === 1 ? t`Your plan starts tomorrow` : t`Your plan starts on ${dateText(settings.startDate)}`}</h2><p>${t`You can log food and weight already.`}</p>
      <div class="hero-bar"><${LoadedBar} list=${[20, 15, 10, 5]} label=${t`A loaded bar`}/></div>
      <button class="btn quiet" onClick=${() => { const old = settings.startDate; change(x => { x.settings.startDate = mon; }); ui.toast(t`This is week 1 now`, () => change(x => { x.settings.startDate = old; })); }}>${t`Start this week instead`}</button></section>`;
  } else if (lifted) {
    const records = recordsIn(lifted, s.sessions.filter(x => x.date < date)), works = muscleSets([lifted]), most = Math.max(...Object.values(works), 1), moved = Math.round(volume(lifted));
    hero = html`<section class="panel hero"><div class="session-head"><div class="grow"><p class="ok-text"><${Icon} name="check"/>${t`Workout done`}</p><h2>${workoutName(lifted.name)}</h2></div><${BodyMap} crop works=${Object.fromEntries(Object.entries(works).map(([m, v]) => [m, v / most]))} label=${t`Muscles trained in this workout`}/></div>
      <div class="tiles three"><div><small>${t`Time`}</small><b>${unit(lifted.mins, 'min')}</b></div><div><small>${t`Sets`}</small><b>${countSets(lifted)}</b></div>${moved > 0 && html`<div><small>${t`Total moved`}</small><b>${kgText(moved)}</b></div>`}</div>
      ${records.length > 0 && html`<${RecordRows} records=${records.slice(0, 4)}/>`}</section>`;
  } else if (lift) {
    const items = readyDay(s, di, week, date), first = items.find(i => usesBar(i.id)) ?? items[0], { kg } = first.plan[0], list = barOf(first.id, first.plan, s.gear)?.at(kg), name = tr(EX[first.id].name);
    hero = html`<section class="panel hero"><h2>${workoutName(D.name)}</h2><p>${week.easy ? t`Easy week: same weights, fewer sets, more food.` : t`${items.length} exercises, about ${minutesFor(D.items, settings)} min`}</p>
      ${list ? html`<div class="hero-bar"><${LoadedBar} list=${list} kind=${EX[first.id].kind} label=${`${name}, ${kgText(kg)}. ${sideText(list)}`}/></div><p class="hero-load"><b>${name} ${kgText(kg)}</b><span>${sideText(list)}</span></p>`
        : html`<div class="hero-fig"><${Figure} id=${first.id}/></div><p class="hero-load"><b>${name}</b><span>${perText(first.id, first.plan)}</span></p>`}
      <button class="btn" onClick=${() => go(di)}>${t`Start workout`}</button>
      <ul class="then">${items.filter(i => i !== first).map(i => html`<li key=${i.id}><span>${tr(EX[i.id].name)}</span><span class="num">${planText(i.id, i.plan)}</span></li>`)}</ul></section>`;
  } else if (D.type === 'walk') {
    const mins = walkMinutes(week.n);
    hero = html`<section class="panel hero">${walked && html`<p class="ok-text"><${Icon} name="check"/>${t`Done`}</p>`}<h2>${cardio}</h2><p>${walked ? (walked.mins >= mins ? t`${walked.mins} minutes, the full target.` : t`${walked.mins} minutes. The target is ${mins}.`) : paceText(plan.cardio)}</p>
      ${!walked && html`<p class="huge num">${mins}<small>${t`minutes`}</small></p><div class="pair"><button class="btn quiet" onClick=${() => logCardio(ui, mins, date)}>${t`Log ${mins} min`}</button><button class="btn" onClick=${() => { startCardio(date); ui.go('train'); }}>${t`Start timer`}</button></div>`}</section>`;
  } else hero = html`<section class="panel hero"><h2>${t`Rest day`}</h2><p>${t`No training today. Walk to ${target.steps} steps and eat well.`}</p></section>`;

  const setSteps = n => editDay(date, d => { d.steps = n; });
  const weigh = n => { editDay(date, d => { d.weight = n; }); if (settings.startWeight == null) change(x => { x.settings.startWeight = n; }); };
  const avg = average7(s.days, date), lastWaist = Object.keys(s.days).filter(d => s.days[d].waist > 0 && d <= date).sort().at(-1), waistDue = !lastWaist || diffDays(lastWaist, date) >= 6;
  const ask = {
    weight: () => ui.open('number', { title: t`Weight this morning`, value: day.weight ?? (avg ? Math.round(avg * 10) / 10 : bodyWeight(s)), unit: tr('kg'), min: 35, max: 300, note: t`After the toilet, before breakfast.`, onSave: weigh, onClear: day.weight ? () => editDay(date, d => { delete d.weight; }) : null }),
    steps: () => ui.open('number', { title: t`Steps today`, value: day.steps ?? null, unit: t`steps`, whole: true, max: 100000, onSave: setSteps, onClear: day.steps ? () => setSteps(0) : null }),
    waist: () => ui.open('number', { title: t`Waist at the navel`, value: day.waist ?? s.days[lastWaist]?.waist ?? null, unit: tr('cm'), min: 50, max: 200, note: profile.height ? t`Healthy is under ${Math.round(profile.height / 2)} cm, half your height.` : t`Breathe out normally, then measure.`, onSave: n => editDay(date, d => { d.waist = n; }), onClear: day.waist ? () => editDay(date, d => { delete d.waist; }) : null }),
  };
  const steps = day.steps ?? 0, unfinished = !profile.sex || !profile.age || !profile.height || !profile.weight;

  return html`
    <div class="page-head"><div><h1>${dayName(date)}</h1><p>${dateText(date)}${week ? `, ${t`week ${week.inBlock} of ${WEEKS}`}` : ''}</p></div><button class="avatar" aria-label=${t`Profile and settings`} onClick=${() => ui.open('profile')}><${Avatar}/></button></div>
    <section class="strip" aria-label=${t`This week`}>${dates.map((d, i) => {
      const { type, name } = plan.week[i], hit = thisWeek.some(x => (type === 'lift' ? x.day === i : type === 'walk' ? x.type === 'walk' && x.date === d : false)), what = type === 'lift' ? workoutName(name) : type === 'walk' ? cardio : t`Rest day`;
      return html`<div key=${d} class=${`${d === date ? 'now ' : ''}${hit ? 'hit' : ''}`} role="img" aria-label=${`${dayName(d)}: ${what}${hit ? `, ${t`done`}` : ''}`}><span>${dayLetter(d)}</span><b class="num">${parse(d).getDate()}</b><i class=${`is-${type}`}>${hit && html`<${Icon} name="check"/>`}</i></div>`;
    })}</section>
    ${hero}
    ${missed.length > 0 && !lifted && !s.draft && !lift && html`<div class="group"><button class="row" onClick=${() => go(missed.at(-1))}>
      <${Thumb} id=${plan.week[missed.at(-1)].items[0].id}/><span class="grow"><b>${t`Still open from ${dayName(dates[missed.at(-1)])}`}</b><small>${t`${workoutName(plan.week[missed.at(-1)].name)}. Do it today and carry on.`}</small></span><${Icon} name="right"/></button></div>`}
    ${!s.draft && plan.v !== COACH ? html`<div class="group"><button class="row" onClick=${() => ui.open('replan', { why: 'news' })}><${Icon} name="muscle"/><span class="grow"><b>${t`There is a new plan for you`}</b><small>${t`Built on the latest research, for your body and your goal. Have a look, you decide.`}</small></span><${Icon} name="right"/></button></div>`
      : !s.draft && week && week.block > (plan.block ?? 1) && html`<div class="group"><button class="row" onClick=${() => ui.open('replan', { why: 'block' })}><${Icon} name="swap"/><span class="grow"><b>${t`Twelve weeks done`}</b><small>${t`A good time for new small exercises. The big lifts stay.`}</small></span><${Icon} name="right"/></button></div>`}
    ${di === 6 && week && html`<div class="group"><button class="row" onClick=${() => ui.go('progress')}><${Icon} name="checkin"/><span class="grow"><b>${t`Weekly check-in`}</b><small>${t`See if your food target still fits. It takes a minute.`}</small></span><${Icon} name="right"/></button></div>`}
    ${unfinished && html`<div class="group"><button class="row" onClick=${() => ui.open('edit', { part: 'you' })}><${Icon} name="person"/><span class="grow"><b>${t`Finish your profile`}</b><small>${t`Your age, height and weight set your calories and weights.`}</small></span><${Icon} name="right"/></button></div>`}

    <div class="section-head"><h2>${t`Food`}</h2><button class="text-btn" onClick=${() => ui.go('food')}>${t`See the day`}</button></div>
    <${AskFood} date=${date}/>
    <section class="panel food-card">
      <${Ring} share=${eaten.kcal / target.kcal}><b class="num">${fmt(Math.abs(left))}</b><small>${left < 0 ? t`kcal over` : t`kcal left`}</small><//>
      <div class="meters"><${Meter} name=${t`Protein`} value=${eaten.p} target=${target.p} main/><${Meter} name=${t`Carbs`} value=${eaten.c} target=${target.c}/><${Meter} name=${t`Fat`} value=${eaten.f} target=${target.f}/></div>
    </section>

    <h2 class="section">${t`Your body`}</h2>
    <div class="body-tiles">
      <button class="tile" aria-label=${day.weight ? t`Weight ${day.weight} kg, change` : t`Weigh in`} onClick=${ask.weight}><small><${Icon} name="weight"/>${t`Weight`}</small><b class=${day.weight ? 'num' : 'word'}>${day.weight ? html`${fmt(day.weight, 1)}<i>${tr('kg')}</i>` : t`Weigh in`}</b><small>${avg ? t`7-day average ${fmt(avg, 1)}` : t`Before breakfast`}</small></button>
      <div class="tile steps"><button aria-label=${t`${steps} steps, change`} onClick=${ask.steps}><small><${Icon} name="walk"/>${t`Steps`}</small><b class="num">${fmt(steps)}</b><span class="track"><i style=${{ width: `${Math.min(100, steps / target.steps * 100)}%` }}/></span></button>
        <button class="chip" onClick=${() => (settings.health ? pasteHealth(ui) : setSteps(steps + 1000))}>${settings.health ? html`<${Icon} name="paste"/>${t`Paste`}` : `+${fmt(1000)}`}</button></div>
      ${(waistDue || day.waist) && html`<button class="tile wide" onClick=${ask.waist}><small><${Icon} name="waist"/>${t`Waist`}</small><b class="num">${day.waist ? html`${fmt(day.waist, 1)}<i>${tr('cm')}</i>` : t`Measure`}</b><small>${day.waist ? t`Measured today` : lastWaist ? t`Last time ${fmt(s.days[lastWaist].waist, 1)} cm, ${dateText(lastWaist)}` : t`Once a week, at the navel`}</small></button>`}
    </div>`;
}
