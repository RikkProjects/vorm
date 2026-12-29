import { html } from '../vendor/preact-htm.js';
import { DAYS, LIFTS, walkMinutes } from './plan.js';
import { weekOf, dayIndex, dayName, dateText, monday, addDays, diffDays, sessionPlan, nextLoad, platesFor, targetsFor, sum, byMeal, mealForHour, average7, countSets, volume, barWeight, sideText, fmt } from './logic.js';
import { useStore, dayOf, editDay, change, now } from './store.js';
import { useUI, Meter } from './ui.js';
import { Icon, LoadedBar, MealBar, Treadmill } from './graphics.js';
import { startLifting, startWalk, logWalk } from './train.js';

const NUMBER = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'];

export function Today() {
  const ui = useUI(), s = useStore(), { date } = ui;
  const { settings } = s, day = dayOf(date), di = dayIndex(date), D = DAYS[di];
  const week = weekOf(settings.startDate, date), target = targetsFor(settings, date);
  const done = s.sessions.filter(x => x.date === date);
  const mon = monday(date), dates = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  const thisWeek = s.sessions.filter(x => x.date >= mon && x.date <= dates[6]);
  const missed = week ? DAYS.map((d, i) => i).filter(i => i < di && DAYS[i].type === 'lift' && !thisWeek.some(x => x.day === i)) : [];

  const eaten = sum(day.food ?? []), meals = byMeal(day.food ?? []);
  const perMeal = Object.fromEntries(Object.entries(meals).map(([m, l]) => [m, sum(l).kcal]));
  const left = target.kcal - eaten.kcal;

  let title = D.title, meta = '', art = html`<${LoadedBar} list=${[]} label="Empty bar"/>`, below = null;
  const lifting = done.find(x => x.type === 'lift'), walked = done.find(x => x.type === 'walk');

  if (s.draft) {
    const d = s.draft;
    title = d.type === 'walk' ? 'Walk in progress' : 'Workout in progress';
    meta = d.type === 'walk' ? 'The timer is running.' : DAYS[d.day].title;
    if (d.type === 'walk') art = html`<${Treadmill}/>`;
    else { const it = d.items.find(i => i.log.some(x => !x)) ?? d.items[0]; art = html`<${LoadedBar} list=${LIFTS[it.id].kind === 'bar' || LIFTS[it.id].kind === 'curlbar' ? platesFor(it.kg, barWeight(it.id, settings), settings.plates).list : []} label="Loaded bar"/>`; }
    below = html`<button class="btn" onClick=${() => ui.go('train')}>Continue</button>`;
  } else if (!week) {
    const n = diffDays(date, settings.startDate);
    title = `Starts ${n === 1 ? 'tomorrow' : `Monday ${dateText(settings.startDate)}`}`;
    meta = `${n === 1 ? 'One day' : `${NUMBER[n] ?? n} days`} to go. You can log food and weight already.`;
    below = html`<button class="btn quiet" onClick=${() => { const old = settings.startDate; change(x => { x.settings.startDate = mon; }); ui.toast('This is week 1 now', () => change(x => { x.settings.startDate = old; })); }}>Start this week instead</button>`;
  } else if (lifting) {
    title = 'Workout done';
    meta = `${DAYS[lifting.day].title}. ${countSets(lifting)} sets, ${fmt(Math.round(volume(lifting)))} kg moved.`;
    const top = Object.entries(lifting.lifts).filter(([id]) => LIFTS[id].kind === 'bar').sort((a, b) => b[1].sets.at(-1).kg - a[1].sets.at(-1).kg)[0];
    if (top) art = html`<${LoadedBar} list=${platesFor(top[1].sets.at(-1).kg, barWeight(top[0], settings), settings.plates).list} label="Your heaviest bar today"/>`;
  } else if (D.type === 'lift') {
    const plan = sessionPlan(di, week), first = plan[0], load = first.test ? first : nextLoad(first.id, s.sessions, settings.starts);
    const plates = platesFor(load.kg, barWeight(first.id, settings), settings.plates);
    meta = week.easy ? 'Easy week: fewer sets, same weights, more food.' : `${NUMBER[plan.length]} exercises, about ${D.mins} minutes.`;
    art = html`<${LoadedBar} list=${plates.list} label=${`${LIFTS[first.id].name}, ${fmt(load.kg)} kg, ${sideText(plates)}`}/>`;
    below = html`<p class="load"><b>${LIFTS[first.id].name}, ${fmt(load.kg)} kg</b><br/>${sideText(plates)}</p><button class="btn" onClick=${() => { startLifting(di, false, date); ui.go('train'); }}>Start workout</button>`;
  } else if (D.type === 'walk') {
    const mins = walkMinutes(week.n);
    title = walked ? 'Walk done' : D.title;
    meta = walked ? `${walked.mins} minutes. ${walked.mins >= mins ? 'That is the full target.' : `The target is ${mins}.`}` : `${mins} minutes at a pace where you can talk but not sing.`;
    art = html`<${Treadmill}/>`;
    if (!walked) below = html`<div class="pair"><button class="btn quiet" onClick=${() => { logWalk(mins, date); ui.toast(`${mins}-minute walk logged`); }}>Log ${mins} min</button><button class="btn" onClick=${() => { startWalk(date); ui.go('train'); }}>Start timer</button></div>`;
  } else {
    meta = di === 6 ? 'The bar stays empty. Take five minutes for the check-in.' : `The bar stays empty. Walk to ${fmt(target.steps)} steps and eat well.`;
    if (di === 6) below = html`<button class="btn" onClick=${() => ui.go('progress')}>Do the check-in</button>`;
  }

  const setSteps = n => editDay(date, d => { d.steps = n; });
  const weigh = n => { editDay(date, d => { d.weight = n; }); if (settings.startWeight == null) change(x => { x.settings.startWeight = n; }); };
  const avg = average7(s.days, date);
  const lastWaist = Object.keys(s.days).filter(d => s.days[d].waist > 0 && d <= date).sort().at(-1);
  const waistDue = !lastWaist || diffDays(lastWaist, date) >= 6;

  return html`
    <section class="wood">
      <div class="topline"><p><b>${dayName(date)}</b> ${dateText(date)}</p>
        ${week && html`<p class="week">Week ${week.n}</p>`}
        <button class="icon-btn" aria-label="Settings" onClick=${() => ui.open('settings')}><${Icon} name="gear"/></button></div>
      <h1>${title}</h1>
      <p class="meta">${meta}</p>
      ${art}
    </section>
    <div class="ply"/>
    ${below && html`<section class="action">${below}</section>`}
    ${missed.length > 0 && !lifting && !s.draft && D.type !== 'lift' && html`<section class="action"><button class="row-btn" onClick=${() => { startLifting(missed.at(-1), false, date); ui.go('train'); }}>
      <span><b>${dayName(dates[missed.at(-1)])}'s session is still open</b><small>${DAYS[missed.at(-1)].title}. Do it today and carry on.</small></span><${Icon} name="right"/></button></section>`}

    ${(settings.height == null || settings.goalWeight == null) && html`<section class="block list setup"><div class="head"><h2>Two numbers to start</h2></div>
      ${[['height', 'Your height', 'cm', 120, 230, 'Used for your waist goal.'], ['goalWeight', 'Your goal weight', 'kg', 40, 250, 'Used on the Progress screen.']].map(([k, name, unit, min, max, why]) => html`<div class="row" key=${k}><div><b>${name}</b><small>${settings[k] ? `${fmt(settings[k])} ${unit}` : why}</small></div>
        <button class="chip" onClick=${() => ui.open('number', { title: name, value: settings[k], unit, min, max, note: 'Stays on this phone.', onSave: n => change(x => { x.settings[k] = n; }) })}>${settings[k] ? 'Change' : 'Add'}</button></div>`)}</section>`}

    <section class="strip" aria-label="This week">
      ${dates.map((d, i) => {
        const type = DAYS[i].type, hit = thisWeek.some(x => (type === 'lift' ? x.day === i : type === 'walk' ? x.type === 'walk' && x.date === d : false));
        return html`<div key=${d} class=${`${d === date ? 'now ' : ''}${hit ? 'hit' : ''}`}><span>${dayName(d)[0]}</span><i class=${`is-${type}`} role="img" aria-label=${`${dayName(d)}: ${DAYS[i].title}${hit ? ', done' : ''}`}/></div>`;
      })}
    </section>

    <section class="block">
      <div class="head"><h2>Food</h2><button class="text-btn" onClick=${() => ui.go('food')}>Open</button></div>
      <p class="big"><b>${fmt(Math.abs(left))}</b> kcal ${left < 0 ? 'over' : 'left'}</p>
      <${MealBar} meals=${perMeal} target=${target.kcal} height=${104}/>
      <div class="floor"/>
      <${Meter} name="Protein" value=${eaten.p} target=${target.p} strong/>
      <button class="btn" onClick=${() => ui.open('addFood', { date, meal: mealForHour(now().getHours()) })}><${Icon} name="plus"/> Add food</button>
    </section>

    <section class="block list">
      <div class="row"><div><b>Steps</b><small>${fmt(day.steps ?? 0)} of ${fmt(target.steps)}</small></div>
        <button class="chip" onClick=${() => setSteps((day.steps ?? 0) + 1000)}>+1,000</button>
        <button class="chip" onClick=${() => ui.open('number', { title: 'Steps today', value: day.steps ?? null, unit: 'steps', whole: true, max: 100000, onSave: setSteps, onClear: day.steps ? () => setSteps(0) : null })}>Set</button></div>
      <div class="row"><div><b>Weight</b><small>${day.weight ? `${fmt(day.weight, 1)} kg today` : 'Not weighed today'}${avg ? `, average ${fmt(avg, 1)}` : ''}</small></div>
        <button class="chip" onClick=${() => ui.open('number', { title: 'Weight this morning', value: day.weight ?? (avg ? Math.round(avg * 10) / 10 : settings.startWeight), unit: 'kg', min: 40, max: 250, note: 'After the toilet, before breakfast.', onSave: weigh, onClear: day.weight ? () => editDay(date, d => { delete d.weight; }) : null })}>${day.weight ? 'Change' : 'Weigh in'}</button></div>
      ${(waistDue || day.waist) && html`<div class="row"><div><b>Waist</b><small>${day.waist ? `${fmt(day.waist, 1)} cm today` : lastWaist ? `Last ${fmt(s.days[lastWaist].waist, 1)} cm on ${dateText(lastWaist)}` : 'Measure once a week, at the navel'}</small></div>
        <button class="chip" onClick=${() => ui.open('number', { title: 'Waist at the navel', value: day.waist ?? s.days[lastWaist]?.waist ?? null, unit: 'cm', min: 50, max: 200, note: settings.height ? `Goal: under ${fmt(settings.height / 2, 1)} cm, half your height.` : 'Breathe out normally, then measure.', onSave: n => editDay(date, d => { d.waist = n; }), onClear: day.waist ? () => editDay(date, d => { delete d.waist; }) : null })}>${day.waist ? 'Change' : 'Measure'}</button></div>`}
    </section>`;
}
