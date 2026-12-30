// Languages. English is written right in the code: t`${n} sets` or tr('Bench press').
// Every other language is one file in lang/ that maps each English text to its own, with {0}, {1} for the values.
// {0|set|sets} prints the number with the right word, {0~set|sets} only the word. Russian takes three forms: one, few, many.
// A text that ends in ##something is the same English for two different things: the part after ## is a hint and never shows.
import { EN } from './lang/en.js';

export const LANGS = { et: 'Eesti', en: 'English', ru: 'Русский' };
const LOCALE = { en: 'en-GB', et: 'et-EE', ru: 'ru-RU' };
const LOAD = { et: () => import('./lang/et.js'), ru: () => import('./lang/ru.js') };

let lang = 'en', words = EN, rules = new Intl.PluralRules('en-GB');
const dates = new Map();

export const language = () => lang;
export const locale = () => LOCALE[lang];
// The phone's own language, if Vorm speaks it.
export const phoneLanguage = () => (navigator.languages ?? [navigator.language]).map(l => l.slice(0, 2)).find(l => LANGS[l]) ?? 'en';

export async function setLanguage(code) {
  const next = LANGS[code] ? code : 'en';
  words = next === 'en' ? EN : (await LOAD[next]()).default;
  lang = next; rules = new Intl.PluralRules(LOCALE[next]); dates.clear();
  if (typeof document !== 'undefined') document.documentElement.lang = next;
}

/* ---------- text ---------- */

const FORM = { one: 0, few: 1, many: 2, two: 1, other: 1 };
function form(n, list) {
  const kind = rules.select(Math.abs(Number(n))), i = lang === 'ru' && kind === 'other' ? 1 : FORM[kind];
  return list[Math.min(i, list.length - 1)];
}
const show = v => (typeof v === 'number' ? fmt(v) : v ?? '');
// A number and its unit stay on one line.
const glue = text => text.replace(/(\d) (?=(?:kg|g|kcal|min|cm|s|ml|spl|tl|кг|г|ккал|мин|см|с|мл|шт|ст|ч)(?![\p{L}\p{N}]))/gu, '$1\u00a0');
const fill = (text, v) => glue(text.replace(/\{(\d)(?:([|~])([^}]*))?\}/g, (_, i, how, list) => (!how ? show(v[i]) : how === '~' ? form(v[i], list.split('|')) : `${show(v[i])}\u00a0${form(v[i], list.split('|'))}`)));

const plain = text => { const i = text.indexOf('##'); return i < 0 ? text : text.slice(0, i); };
export const tr = text => (text ? words[text] ?? plain(text) : '');
export function t(parts, ...v) {
  const key = parts.reduce((s, p, i) => `${s}{${i - 1}}${p}`);
  return fill(words[key] ?? plain(key), v);
}

/* ---------- numbers ---------- */

// 1,234.5 in English, 1 234,5 in Estonian and Russian.
export function fmt(x, dp) {
  const v = dp == null ? Math.round(x * 100) / 100 : Math.round(x * 10 ** dp) / 10 ** dp, [i, d] = String(Math.abs(v)).split('.');
  const group = lang === 'en' ? ',' : '\u00a0', point = lang === 'en' ? '.' : ',';
  const whole = i.replace(/\B(?=(\d{3})+(?!\d))/g, group), rest = dp ? (d ?? '').padEnd(dp, '0') : d;
  return (v < 0 ? '−' : '') + whole + (rest ? point + rest : '');
}
export const point = () => (lang === 'en' ? '.' : ',');
// For the middle of a sentence: a small first letter, except in a name.
export const low = s => (/^(Smith|\p{L}\p{Lu})/u.test(s) ? s : s.charAt(0).toLocaleLowerCase(LOCALE[lang]) + s.slice(1));
export const signed = (x, dp) => `${x > 0 ? '+' : ''}${fmt(x, dp)}`;
export const unit = (x, name, dp) => `${typeof x === 'number' ? fmt(x, dp) : x}\u00a0${tr(name)}`;
export const kg = (x, dp) => unit(x, 'kg', dp);

/* ---------- dates: stored as YYYY-MM-DD, always local ---------- */

export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const cap = s => s.charAt(0).toLocaleUpperCase(LOCALE[lang]) + s.slice(1);
function date(s, opts) {
  const key = JSON.stringify(opts);
  if (!dates.has(key)) dates.set(key, new Intl.DateTimeFormat(LOCALE[lang], opts));
  return dates.get(key).format(parse(s));
}
export const dayName = s => cap(date(s, { weekday: 'long' }));
export const dayIn = s => date(s, { weekday: 'long' });                  // inside a sentence, where only English has a capital
export const dayShort = s => (lang === 'en' ? date(s, { weekday: 'short' }) : cap(date(s, { weekday: 'short' }))).replace('.', '');
export const dayLetter = s => (lang === 'ru' ? dayShort(s) : dayShort(s).charAt(0));
export const dateText = s => date(s, { day: 'numeric', month: 'long' }).replace(/ /g, '\u00a0');      // the day never ends a line without its month
export const dateShort = s => date(s, { day: 'numeric', month: 'short' }).replace(/\.$/, '');
// A list in words: "a, b and c".
export const and = list => new Intl.ListFormat(LOCALE[lang], { type: 'conjunction' }).format(list.map(String));
