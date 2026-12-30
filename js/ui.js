// Shared pieces: sheets, the number pad, choices, toasts, bars, sound, haptics and keeping the screen on.
import { html, createContext, useContext, useEffect, useRef, useState } from '../vendor/preact-htm.js';
import { Icon } from './graphics.js';
import { t, tr, fmt, point } from './i18n.js';
import { get, isDemo } from './store.js';

// A few things only exist on iPhones, such as Apple Health and separate data for every Home Screen app.
export const android = /android/i.test(globalThis.navigator?.userAgent ?? '');

export const UI = createContext(null);
export const useUI = () => useContext(UI);

// A sheet is as tall as what is in it. tall: a page of its own. steady: keeps its height while a list in it changes.
// read: nothing inside to tap, so the text itself can be reached and scrolled with a keyboard.
export function Sheet({ title, tall, steady, read, onClose, children, foot, lead }) {
  const box = useRef(null);
  useEffect(() => {
    const before = document.activeElement;
    box.current?.focus({ preventScroll: true });
    const top = () => [...document.querySelectorAll('.veil')].at(-1)?.contains(box.current);
    const key = e => e.key === 'Escape' && top() && onClose();
    addEventListener('keydown', key);
    return () => { removeEventListener('keydown', key); before?.focus?.({ preventScroll: true }); };
  }, []);
  return html`<div class="veil" onClick=${e => e.target === e.currentTarget && onClose()}>
    <section class=${`sheet${tall ? ' tall' : ''}${steady ? ' steady' : ''}`} role="dialog" aria-modal="true" aria-label=${title} tabindex="-1" ref=${box}>
      <header role="none">${lead}<h2>${title}</h2><button class="icon-btn solid" aria-label=${t`Close`} onClick=${onClose}><${Icon} name="close"/></button></header>
      <div class="sheet-body" tabindex=${read ? 0 : null}>${children}</div>
      ${foot && html`<footer>${foot}</footer>`}
    </section>
  </div>`;
}

// Our own number pad: big keys, no zooming, and no comma-or-point trouble on an Estonian keyboard.
export function NumberSheet({ title, value, unit, whole, long, min = 0, max = 99999, note, save = t`Save`, onSave, onClear, onClose }) {
  // The text lives in a ref too, so two quick taps never work from an old value. fresh: the first digit replaces what was there.
  const live = useRef({ text: value == null ? '' : String(value), fresh: true });
  const [{ text, fresh }, show] = useState(live.current), [error, setError] = useState('');
  const press = k => {
    const { text: old, fresh: first } = live.current, base = first ? '' : old;
    let next = base === '0' ? k : base + k;
    if (k === 'back') next = base.slice(0, -1);
    else if (k === '.') next = base.includes('.') ? base : `${base || '0'}.`;
    else if (base.replace('.', '').length >= (long ? 14 : 6) || /\.\d\d$/.test(base)) next = base;
    live.current = { text: next, fresh: false }; setError(''); show(live.current);
  };
  const done = () => {
    const n = Number(live.current.text);
    if (live.current.text === '' || Number.isNaN(n) || n < min || n > max) { setError(t`Enter a number from ${min} to ${max}.`); return; }
    onClose(); onSave(n, live.current.text);
  };
  useEffect(() => {
    const key = e => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if ((e.key === '.' || e.key === ',') && !whole) press('.');
      else if (e.key === 'Backspace') press('back');
      else if (e.key === 'Enter') { e.preventDefault(); done(); }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', whole ? null : '.', '0', 'back'];
  return html`<${Sheet} title=${title} onClose=${onClose}>
    <p class=${`readout${long ? ' long' : ''}`} aria-live="polite"><output class=${fresh ? 'fresh' : ''}>${(text || '0').replace('.', point())}</output><span>${unit}</span></p>
    <p class=${error ? 'note mid error' : 'note mid'}>${error || note || ' '}</p>
    <div class="keys">${keys.map(k => k == null ? html`<span/>` : html`<button key=${k} aria-label=${k === 'back' ? t`Delete` : k === '.' ? t`Decimal point` : k} onClick=${() => press(k)}>${k === 'back' ? html`<${Icon} name="back"/>` : k === '.' ? point() : k}</button>`)}</div>
    <div class="pair">
      ${onClear && html`<button class="btn quiet" onClick=${() => { onClear(); onClose(); }}>${t`Clear`}</button>`}
      <button class="btn" onClick=${done}>${save}</button>
    </div>
  <//>`;
}

// options: [[value, label], ...]. A list as the value: several can be on, and full means no more fit.
export const Choice = ({ label, value, options, onPick, wrap, full }) => html`<div class=${`choice${wrap ? ' wrap' : ''}`} role="group" aria-label=${label}>${options.map(([v, name]) => { const on = Array.isArray(value) ? value.includes(v) : value === v; return html`<button key=${v} aria-pressed=${on} disabled=${full && !on} onClick=${() => onPick(v)}>${name}</button>`; })}</div>`;

export const Switch = ({ id, label, note, checked, onChange }) => html`<label class="row switch" for=${id}><span class="grow"><b>${label}</b>${note && html`<small>${note}</small>`}</span><input type="checkbox" id=${id} checked=${checked} onChange=${e => onChange(e.target.checked)}/></label>`;

// Minus, a number, plus. label says what the number is, for screen readers.
export const Stepper = ({ label, value, show = fmt(value), step = 1, min = 0, max = 99, onChange }) => html`<div class="step small" role="group" aria-label=${label}>
  <button aria-label=${t`Less`} disabled=${value - step < min} onClick=${() => onChange(value - step)}><${Icon} name="minus"/></button><b class="num" aria-live="polite">${show}</b><button aria-label=${t`More`} disabled=${value + step > max} onClick=${() => onChange(value + step)}><${Icon} name="plus"/></button></div>`;

// Big cards to choose from, one or several. options: [[value, title, text, picture], ...]
export const Cards = ({ label, value, options, onPick, small }) => html`<div class=${`cards${small ? ` grid ${small}` : ''}`} role="group" aria-label=${label}>${options.map(([v, title, text, art]) => { const on = Array.isArray(value) ? value.includes(v) : value === v; return html`<button key=${v} class="card" aria-pressed=${on} onClick=${() => onPick(v)}>${art && html`<span class="card-art">${art}</span>`}<span class="grow"><b>${title}</b>${text && html`<small>${text}</small>`}</span><i class="mark">${on && html`<${Icon} name="check"/>`}</i></button>`; })}</div>`;

export function Meter({ name, value, target, unit = 'g', main }) {
  const share = target ? value / target : 0;
  return html`<div class=${`meter${main ? ' main' : ''}`}>
    <span>${name}</span><span class="num"><b>${fmt(Math.round(value))}</b> / ${fmt(target)}${unit ? `\u00a0${tr(unit)}` : ''}</span>
    <div class="track" role="progressbar" aria-label=${name} aria-valuenow=${Math.round(value)} aria-valuemin="0" aria-valuemax=${target}><i style=${{ width: `${Math.min(100, share * 100)}%` }}/></div>
  </div>`;
}

export function Toast({ toast, onDone }) {
  useEffect(() => { const t = setTimeout(onDone, toast.run ? 6000 : 2600); return () => clearTimeout(t); }, [toast]);
  return html`<div class="toast" role="status"><span>${toast.text}</span>${toast.run && html`<button onClick=${() => { toast.run(); onDone(); }}>${toast.label}</button>`}</div>`;
}

/* ---------- sound: five short notes at the end of a rest, then one that says go ---------- */

// iPhones play these next to your music, but not while the phone is muted or another app is open.
let audio = null, stale = false;
export function readySound() {
  if (!get().settings.sound) return;
  try {
    // After you were in another app, the sound of a Home Screen app can stay dead although it says it is running (WebKit bug 291892). A new one works.
    if (stale) { audio?.close().catch(() => {}); audio = null; stale = false; }
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state !== 'running') audio.resume().catch(() => {});
  } catch { audio = null; }
}
if (globalThis.document?.addEventListener) {
  document.addEventListener('visibilitychange', () => { if (audio && document.hidden) stale = true; else audio?.resume().catch(() => {}); });
  addEventListener('pointerup', () => { if (stale) readySound(); }, true);         // any tap after coming back is enough
}

// A struck note: the tone itself and a few overtones that fade faster. [times the tone, how loud, how long]
const BELL = [[1, 1, 1], [2, 0.3, 0.6], [3.01, 0.1, 0.35]], WOOD = [[1, 1, 1], [3.93, 0.3, 0.3], [9.2, 0.08, 0.12]], PLAIN = [[1, 1, 1]];
function strike(hz, at, loud, ring, parts, out = audio) {
  for (const [times, share, last] of parts) {
    const o = out.createOscillator(), g = out.createGain(), t0 = out.currentTime + at;
    o.frequency.value = hz * times;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(loud * share, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t0 + ring * last);
    o.connect(g).connect(out.destination); o.start(t0); o.stop(t0 + ring * last + 0.02);
  }
}
// What you can choose from. count: one of the last five seconds. go: the next set starts.
export const TONES = {
  chime: { count: (at, out) => strike(784, at, 0.42, 0.4, BELL, out), go: (at, out) => [1046.5, 1318.5, 1568].forEach((hz, i) => strike(hz, at + i * 0.13, 0.28, 1.5 + i * 0.5, BELL, out)) },
  wood: { count: (at, out) => strike(698.5, at, 0.62, 0.26, WOOD, out), go: (at, out) => [932.3, 1244.5].forEach((hz, i) => strike(hz, at + i * 0.15, 0.55, 0.55 + i * 0.25, WOOD, out)) },
  beep: { count: (at, out) => strike(880, at, 0.44, 0.3, PLAIN, out), go: (at, out) => strike(1174.7, at, 0.42, 1.3, PLAIN, out) },
};
const play = (what, at = 0) => { const { sound, tone } = get().settings; if (audio && sound) (TONES[tone] ?? TONES.chime)[what](at); };
// The end of a rest as you will hear it, a little faster.
export function trySound() { readySound(); [0, 0.45, 0.9].forEach(at => play('count', at)); play('go', 1.35); }

// Counts down the last five seconds of something that ends at until (in ms), then says go. Changing the end starts over.
export function useCountdown(until) {
  useEffect(() => {
    if (!until) return;
    const said = new Set(), look = () => {
      const left = until - Date.now();
      for (let n = 5; n >= 0; n--) {
        const wait = left - n * 1000;
        if (said.has(n) || wait > 300) continue;
        said.add(n);
        if (wait < -250 || document.hidden) continue;                              // too late for this one
        play(n ? 'count' : 'go', Math.max(0, wait) / 1000);
        if (!n && navigator.vibrate) setTimeout(() => navigator.vibrate([70, 60, 120]), Math.max(0, wait));
      }
    };
    look(); const timer = setInterval(look, 100);
    return () => clearInterval(timer);
  }, [until]);
}

// A small tap you can feel. iPhones only allow it through a switch control, other phones through vibrate.
export function tick() {
  try {
    if (navigator.vibrate) { navigator.vibrate(12); return; }
    const l = document.createElement('label'), i = document.createElement('input');
    i.type = 'checkbox'; i.setAttribute('switch', ''); l.setAttribute('aria-hidden', 'true'); l.style.display = 'none';
    l.append(i); document.head.append(l); l.click(); l.remove();
  } catch { /* not supported */ }
}

/* ---------- keep the screen on during a workout ---------- */

export function useAwake(on) {
  useEffect(() => {
    if (!on || isDemo() || !navigator.wakeLock) return;
    let lock = null, gone = false;
    const take = () => { if (!document.hidden) navigator.wakeLock.request('screen').then(l => { if (gone) l.release(); else lock = l; }).catch(() => {}); };
    take();
    document.addEventListener('visibilitychange', take);
    return () => { gone = true; document.removeEventListener('visibilitychange', take); lock?.release().catch(() => {}); };
  }, [on]);
}

export function useTick(ms, on = true) {
  const [, set] = useState(0);
  useEffect(() => { if (!on) return; const t = setInterval(() => set(n => n + 1), ms); return () => clearInterval(t); }, [ms, on]);
}
