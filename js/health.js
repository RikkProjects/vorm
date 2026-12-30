// Apple Health. Web apps may not read it, but an Apple Shortcut may: it copies today's numbers and opens Vorm,
// and one tap here pastes them in. The text looks like "vorm steps 8423 weight 94.6 kg".
import { html, useState } from '../vendor/preact-htm.js';
import { t, tr, fmt, kg } from './i18n.js';
import { useStore, change, isDemo } from './store.js';
import { useUI, Sheet, Switch } from './ui.js';
import { Icon } from './graphics.js';

// A number the way any iPhone writes it: 8,423 or 8 423 or 8.423,5.
function number(text) {
  const s = text.replace(/[\s\u00a0\u202f'’]/g, ''), last = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
  if (last < 0) return Number(s);
  const tail = s.slice(last + 1), many = (s.match(/[.,]/g) ?? []).length > 1;
  return tail.length === 3 && (many ? new Set(s.match(/[.,]/g)).size === 1 : true) ? Number(s.replace(/[.,]/g, '')) : Number(`${s.slice(0, last).replace(/[.,]/g, '')}.${tail}`);
}
const NUM = '([\\d][\\d.,\\s\\u00a0\\u202f\'’]*)';
export function readHealth(text) {
  const s = String(text ?? ''), out = {};
  const steps = s.match(new RegExp(`steps\\D{0,6}?${NUM}`, 'i')), weight = s.match(new RegExp(`weight\\D{0,6}?${NUM}(lb|lbs|st)?`, 'i'));
  if (steps) { const n = Math.round(number(steps[1])); if (n > 0 && n < 150000) out.steps = n; }
  if (weight) {
    // 94.625 kg has three decimals but is not ninety-four thousand.
    let n = number(weight[1]); if (n > 1000) n /= 1000;
    if (/lb/i.test(weight[2] ?? '')) n *= 0.45359237;
    if (n > 30 && n < 350) out.weight = Math.round(n * 10) / 10;
  }
  return out.steps || out.weight ? out : null;
}

const LINE = 'vorm steps  weight ';

// Has to run right inside a tap, or the phone refuses. Says whether anything came in.
export async function pasteHealth(ui) {
  let text = null;
  try { text = await navigator.clipboard.readText(); } catch { ui.toast(t`Nothing was pasted. When your phone shows “Paste”, tap it.`); return false; }
  const got = readHealth(text);
  if (!got) { ui.toast(t`There is nothing from Health to paste. Run the shortcut first.`); return false; }
  put(ui, got);
  return true;
}
function put(ui, got) {
  let old;
  change(s => { const d = s.days[ui.date] ??= {}; old = structuredClone(d); Object.assign(d, got); s.settings.health = true; });
  ui.toast([got.steps && t`${got.steps} steps`, got.weight && kg(got.weight)].filter(Boolean).join(', '), () => change(s => { s.days[ui.date] = old; }));
}

export function HealthSheet({ onClose }) {
  const ui = useUI(), s = useStore(), [copied, setCopied] = useState('');
  const copy = async (text, id) => { try { await navigator.clipboard.writeText(text); setCopied(id); } catch { ui.toast(t`Couldn't copy`); } };
  const Code = ({ text, id, children = text }) => html`<button class="copy" aria-label=${t`Copy`} onClick=${() => copy(text, id)}><code>${children}</code><${Icon} name=${copied === id ? 'check' : 'copy'}/></button>`;
  return html`<${Sheet} title=${t`Apple Health`} tall onClose=${onClose} foot=${html`<button class="btn" disabled=${isDemo()} onClick=${async () => { if (await pasteHealth(ui)) ui.go('today'); }}>${t`Paste from Health`}</button>`}>
    <p class="note">${t`Vorm can't read Health on its own, because iPhones only let apps from the App Store do that. But a shortcut can copy today's steps and weight for you. Building it takes about five minutes, once. After that, run it and tap Paste in Vorm.`}</p>
    <h3>${t`Build the shortcut`}</h3>
    <ol class="how">
      <li>${t`Open the Shortcuts app and tap +. Name it Vorm.`}</li>
      <li>${t`Add “Find Health Samples”. Type is Steps, Start Date is today, Group By Day.`}</li>
      <li>${t`Add “Find Health Samples” again. Type is Weight, Sort By Start Date, Latest First, Limit 1.`}</li>
      <li>${t`Add “Text” with this line. Where the two boxes are, insert the first and the second Health Samples, then tap each one and choose Value.`}<${Code} text=${LINE} id="line">vorm steps <i>${t`Health Samples`} 1</i> weight <i>${t`Health Samples`} 2</i><//></li>
      <li>${t`Add “Copy to Clipboard”.`}</li>
      <li>${t`Add “Open App” and choose Vorm, so you land back here. If Vorm isn't in that list, leave this step out and open Vorm yourself.`}</li>
    </ol>
    <h3>${t`Every day`}</h3>
    <ol class="how"><li>${t`Run the shortcut, for example with a button on your Home Screen.`}</li><li>${t`On Today, tap Paste next to your steps. Allow it if your phone asks.`}</li></ol>
    <${Switch} id="health" label=${t`Show the Paste button on Today`} checked=${s.settings.health} onChange=${v => change(x => { x.settings.health = v; })}/>
    <p class="fine">${t`The menu names can differ a little between iOS versions.`}</p>
  <//>`;
}
