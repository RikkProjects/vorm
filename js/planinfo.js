// What a plan adds up to and why: the sets for every muscle, the reasons with their sources, and the choices that make another plan.
import { html } from '../vendor/preact-htm.js';
import { MUSCLES } from './exercises.js';
import { SPLITS } from './slots.js';
import { weekGoal, weekSets, splitsOf, splitOf, nextMix } from './coach.js';
import { STUDIES, reasonsFor } from './why.js';
import { t, tr, fmt, and, low } from './i18n.js';
import { useStore } from './store.js';
import { useUI, Sheet, Choice } from './ui.js';
import { Icon, BodyMap } from './graphics.js';

const share = (got, goal) => Object.fromEntries(Object.keys(goal).map(m => [m, Math.min(1, got[m] / goal[m])]));

// s: the state the plan belongs to. During the setup that is not the saved one yet.
export function SetsSheet({ s: given, onClose }) {
  const saved = useStore(), s = given ?? saved, got = weekSets(s.plan.week), goal = weekGoal(s.profile), most = Math.max(...Object.values(got), ...Object.values(goal));
  return html`<${Sheet} title=${t`Sets per muscle`} tall read onClose=${onClose}>
    <div class="stage one"><${BodyMap} works=${share(got, goal)} sex=${s.profile.sex} label=${t`How much each muscle is trained in a week`}/></div>
    <ul class="sets">${Object.keys(goal).map(m => html`<li key=${m} aria-label=${`${tr(MUSCLES[m])}: ${t`${fmt(got[m], got[m] % 1 ? 1 : 0)} sets a week, the goal is ${Math.round(goal[m])}`}`}><span>${tr(MUSCLES[m])}</span><div class="lane"><i style=${{ width: `${got[m] / most * 100}%` }}/><u style=${{ left: `${goal[m] / most * 100}%` }}/></div><b class="num">${fmt(got[m], got[m] % 1 ? 1 : 0)}</b></li>`)}</ul>
    <p class="note">${t`Hard sets in one week. For muscles that only help, a set counts as half. The line shows how many sets suit your goal. A little less is fine when you are short on time, and more than that adds little.`}</p>
  <//>`;
}

export function WhySheet({ s: given, onClose }) {
  const saved = useStore(), s = given ?? saved;
  return html`<${Sheet} title=${t`Why this plan?`} tall onClose=${onClose}>
    <div class="reasons">${reasonsFor(s).map(r => html`<section key=${r.title}><h3>${r.title}</h3><p>${r.text}</p>${r.from.length > 0 && html`<p class="src">${r.from.map(k => html`<a key=${k} href=${STUDIES[k][1]} target="_blank" rel="noopener">${STUDIES[k][0]}</a>`)}</p>`}</section>`)}</div>
    <p class="fine">${t`Studies show what works for most people. If an exercise hurts or doesn't suit you, swap it.`}</p>
  <//>`;
}

const InfoRows = ({ s }) => { const ui = useUI(); return html`<button class="row slim" onClick=${() => ui.stack('sets', { s })}><${Icon} name="muscle"/><span class="grow">${t`Sets per muscle`}</span><${Icon} name="right"/></button>
  <button class="row slim" onClick=${() => ui.stack('why', { s })}><${Icon} name="book"/><span class="grow">${t`Why this plan?`}</span><${Icon} name="right"/></button>`; };

// The choices on the page that shows a new plan. set: changes the profile the plan is built from.
export function PlanChoices({ s, set }) {
  const ui = useUI(), { profile, gear } = s, all = splitsOf(profile, gear);
  const other = () => {
    const mix = nextMix(s);
    if (mix == null) { ui.toast(t`Nothing else fits your equipment`); return; }
    set(p => { p.mix = mix; }); ui.toast(t`New extra exercises. Your main exercises stay.`);
  };
  return html`${all.length > 1 && html`<div class="stacked"><p>${t`How to split your week`}</p><${Choice} wrap label=${t`How to split your week`} value=${splitOf(profile, gear).key} options=${all.map(x => [x.key, tr(SPLITS[x.key])])} onPick=${k => set(p => { p.split = k; })}/><p class="note">${t`With the same number of sets they all work equally well, so choose the one you like.`}</p></div>`}
    <div class="group"><button class="row slim" onClick=${other}><${Icon} name="swap"/><span class="grow">${t`Show me other exercises`}</span></button><${InfoRows} s=${s}/></div>`;
}

// At the top of Your plan: what the week adds up to, also after changes made by hand.
export function PlanPanel() {
  const s = useStore(), got = weekSets(s.plan.week), goal = weekGoal(s.profile), short = Object.keys(goal).filter(m => got[m] < goal[m] * 0.6);
  return html`<section class="panel sum"><div class="session-head"><div class="grow"><h2>${t`Your week`}</h2><p>${short.length ? t`Not quite enough sets for your goal: ${and(short.map(m => low(tr(MUSCLES[m]))))}.` : t`Every muscle gets enough sets.`}</p></div><${BodyMap} works=${share(got, goal)} crop label=${t`How much each muscle is trained in a week`}/></div></section>
    <div class="group"><${InfoRows}/></div>`;
}
