// Shared by the tests: a few made-up people, home gyms, and a list of every text the app can show.
import fs from 'node:fs';
import { noGear, PRESETS, DIALS, range } from '../js/gear.js';
import { makePlan } from '../js/coach.js';
import { blank } from '../js/store.js';

export const root = new URL('../', import.meta.url);
export const START = '2027-01-04';                          // a Monday
const plates = o => ({ ...noGear().plates, ...o });

export const GEARS = {
  home: { ...noGear(), have: ['barbell', 'ezbar', 'rack', 'bench', 'pullup', 'pushboard', 'dumbbells', 'treadmill'], plates: plates({ 20: 2, 15: 6, 10: 2, 5: 4 }), db: { n: 1, list: DIALS.ten } },
  gym: PRESETS.gym.make(), barbell: PRESETS.barbell.make(), dumbbells: PRESETS.dumbbells.make(), none: PRESETS.none.make(),
  bands: { ...noGear(), have: ['bands'] },
  oneDumbbell: { ...noGear(), have: ['dumbbells', 'pullup'], db: { n: 1, list: DIALS.thirteen } },
  noRack: { ...noGear(), have: ['barbell'], plates: plates({ 20: 2, 10: 2, 5: 2, 2.5: 2 }) },
  bars: { ...noGear(), have: ['pullup', 'dipbars'] },
  machines: { ...noGear(), have: ['smith', 'cable', 'bench', 'dumbbells', 'legpress'], plates: plates({ 20: 6, 10: 4, 5: 4, 2.5: 2 }), db: { n: 2, list: range(2, 30, 2) } },
};
export function person(profile = {}, gear = GEARS.home) {
  const s = blank();
  s.ready = true; s.gear = structuredClone(gear);
  Object.assign(s.profile, { sex: 'm', age: 33, height: 185, weight: 95, goalWeight: 85, goal: 'lose', level: 1, days: [0, 2, 4], minutes: 60, activity: 0, known: { bench: { kg: 80, r: 3 } } }, profile);
  s.settings.startDate = START; s.plan = makePlan(s);
  return s;
}

/* ---------- every English text in the code ---------- */

const past = (src, i) => { for (let depth = 1; depth;) { const c = src[i]; if (c === '`') { i = pastText(src, i + 1); continue; } if (c === "'" || c === '"') { for (i++; src[i] !== c; i++) if (src[i] === '\\') i++; } else if (c === '{') depth++; else if (c === '}') depth--; i++; } return i; };
const pastText = (src, i) => { while (src[i] !== '`') { if (src[i] === '\\') i += 2; else if (src[i] === '$' && src[i + 1] === '{') i = past(src, i + 2); else i++; } return i + 1; };
function textsIn(src) {
  const out = [];
  for (const m of src.matchAll(/(?<![\w$.])t`/g)) {
    let i = m.index + 2, key = '', n = 0;
    while (src[i] !== '`') if (src[i] === '\\') { key += src[i + 1]; i += 2; } else if (src[i] === '$' && src[i + 1] === '{') { key += `{${n++}}`; i = past(src, i + 2); } else key += src[i++];
    out.push(key);
  }
  for (const m of src.matchAll(/(?<![\w$.])tr\('((?:[^'\\]|\\.)*)'\)/g)) out.push(m[1].replace(/\\(.)/g, '$1'));
  for (const m of src.matchAll(/(?<![\w$.])unit\([^`]*?, '([a-z]+)'/g)) out.push(m[1]);
  return out;
}
export async function appTexts() {
  const all = new Set(), add = list => list.forEach(x => x && all.add(x)), dir = new URL('js/', root);
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.js') && !['art.js', 'body.js', 'icons.js', 'i18n.js'].includes(f)) add(textsIn(fs.readFileSync(new URL(f, dir), 'utf8')));
  const { EX, PATTERNS, MUSCLES } = await import('../js/exercises.js'), G = await import('../js/gear.js'), C = await import('../js/coach.js'), F = await import('../js/foods.js'), S = await import('../js/slots.js'), W = await import('../js/wishes.js');
  for (const L of Object.values(EX)) add([L.name, L.short, L.harder, ...L.how]);
  add([...Object.values(PATTERNS), ...Object.values(MUSCLES), ...Object.values(G.GEAR), ...Object.values(G.COLOUR_NAMES), ...G.GEAR_GROUPS.map(g => g[0]), ...Object.values(G.PRESETS).map(p => p.name)]);
  add([...Object.values(C.GOALS), ...C.LEVELS, ...C.ACTIVITY, ...Object.values(C.NAMES), ...Object.values(W.WISHES), ...W.WISH_GROUPS.map(([x]) => x), ...Object.values(S.SPLITS), ...Object.values(F.GROUPS), ...Object.values(F.IDEAS).flat().map(x => x.name)]);
  add(['years', 'Quick entry']);                              // these two reach tr() through a variable
  return all;
}
