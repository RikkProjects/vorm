// The colours of your plates: they start out like most bumper plates, and every weight can have its own.
import { html, useState } from '../vendor/preact-htm.js';
import { PLATES, COLOURS, COLOUR_NAMES as NAMES, colourOf } from './gear.js';
import { t, tr, kg as kgText } from './i18n.js';
import { useStore, change } from './store.js';
import { useUI, Sheet } from './ui.js';
import { Icon, MiniPlates } from './graphics.js';
import { LoadedBar, PlateFace } from './bar.js';

// The plates to show: the ones you have, or the usual ones while you have none.
const mine = gear => { const have = PLATES.filter(k => gear.plates[k] > 0); return have.length ? have : [25, 20, 15, 10, 5]; };

// kg: the plate to start with. gear and onChange: while the equipment is not saved yet, during the setup or an edit.
export function ColoursSheet({ kg, gear: given, onChange, onClose }) {
  const s = useStore(), [draft, setDraft] = useState(given ?? null), gear = draft ?? s.gear, list = mine(gear), [at, setAt] = useState(kg ?? list[0]), now = colourOf(at, gear);
  const save = colours => { if (given) { setDraft({ ...gear, colours }); onChange(colours); } else change(x => { x.gear.colours = colours; }); };
  // The usual colour is not saved, so it follows when you switch between bumper and iron plates.
  const pick = c => { const { [at]: _, ...rest } = gear.colours; save(c === colourOf(at, { ...gear, colours: {} }) ? rest : { ...rest, [at]: c }); };
  const changed = Object.keys(gear.colours).length > 0, shown = list.includes(at) ? list : [...list, at].sort((a, b) => b - a);
  return html`<${Sheet} title=${t`Plate colours`} tall onClose=${onClose}>
    <div class="well"><${LoadedBar} list=${shown.slice(0, 7)} gear=${gear} label=${t`Your plates on the bar`}/></div>
    <p class="note mid">${t`Tap a plate, then the colour yours has.`}</p>
    <div class="picker pick-plate" role="group" aria-label=${t`Plates`}>${shown.map(k => html`<button key=${k} aria-pressed=${k === at} onClick=${() => setAt(k)}><${PlateFace} kg=${k} colour=${colourOf(k, gear)} gear=${gear}/><small>${kgText(k)}</small></button>`)}</div>
    <h3>${kgText(at)}: ${tr(NAMES[now])}</h3>
    <div class="swatches" role="group" aria-label=${t`Colour of the ${at} kg plate`}>${Object.keys(NAMES).map(c => html`<button key=${c} aria-pressed=${c === now} aria-label=${tr(NAMES[c])} style=${{ '--c': COLOURS[c].mid, '--on': COLOURS[c].ink }} onClick=${() => pick(c)}><i>${c === now && html`<${Icon} name="check"/>`}</i></button>`)}</div>
    <div class="group"><button class="row slim" disabled=${!changed} onClick=${() => save({})}><${Icon} name="restore"/><span class="grow">${t`Back to the usual colours`}</span></button></div>
  <//>`;
}

// The row in the profile, with your plates on it.
export function ColoursRow() {
  const ui = useUI(), { gear } = useStore();
  return html`<button class="row" onClick=${() => ui.stack('colours')}><span class="grow">${t`Plate colours`}<small>${Object.keys(gear.colours).length ? t`Your own` : t`The usual ones`}</small></span><${MiniPlates} list=${mine(gear)}/><${Icon} name="right"/></button>`;
}
