// Shared pieces: sheets, the number pad, toasts, bars, sound and keeping the screen on.
import { html, createContext, useContext, useEffect, useRef, useState } from '../vendor/preact-htm.js';
import { Icon } from './graphics.js';
import { fmt } from './logic.js';
import { get, isDemo } from './store.js';

export const UI = createContext(null);
export const useUI = () => useContext(UI);

export function Sheet({ title, tall, onClose, children, foot }) {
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
    <section class=${`sheet${tall ? ' tall' : ''}`} role="dialog" aria-modal="true" aria-label=${title} tabindex="-1" ref=${box}>
      <header><h2>${title}</h2><button class="icon-btn" aria-label="Close" onClick=${onClose}><${Icon} name="close"/></button></header>
      <div class="sheet-body">${children}</div>
      ${foot && html`<footer>${foot}</footer>`}
    </section>
  </div>`;
}

// Our own number pad: big keys, no zooming, and no comma-or-point trouble on an Estonian keyboard.
export function NumberSheet({ title, value, unit, whole, min = 0, max = 99999, note, save = 'Save', onSave, onClear, onClose }) {
  const [text, setText] = useState(value == null ? '' : String(value));
  const [fresh, setFresh] = useState(true);
  const [error, setError] = useState('');
  const press = k => {
    setError('');
    setText(t => {
      const base = fresh && k !== 'back' ? '' : t;
      if (k === 'back') return fresh ? '' : base.slice(0, -1);
      if (k === '.') return base.includes('.') ? base : (base || '0') + '.';
      if (base.replace('.', '').length >= 6 || /\.\d\d$/.test(base)) return base;
      return base === '0' ? k : base + k;
    });
    setFresh(false);
  };
  const done = () => {
    const n = Number(text);
    if (text === '' || Number.isNaN(n) || n < min || n > max) { setError(`Enter a number from ${fmt(min)} to ${fmt(max)}.`); return; }
    onSave(n); onClose();
  };
  useEffect(() => {
    const key = e => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if ((e.key === '.' || e.key === ',') && !whole) press('.');
      else if (e.key === 'Backspace') press('back');
      else if (e.key === 'Enter') { e.preventDefault(); done(); } else return;
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', whole ? null : '.', '0', 'back'];
  return html`<${Sheet} title=${title} onClose=${onClose}>
    <p class="readout" aria-live="polite"><output class=${fresh ? 'fresh' : ''}>${text || '0'}</output> ${unit}</p>
    <p class=${error ? 'note error' : 'note'}>${error || note || ' '}</p>
    <div class="keys">${keys.map(k => k == null ? html`<span/>` : html`<button key=${k} aria-label=${k === 'back' ? 'Delete' : k === '.' ? 'Decimal point' : k} onClick=${() => press(k)}>${k === 'back' ? html`<${Icon} name="back"/>` : k}</button>`)}</div>
    <div class="pair">
      ${onClear && html`<button class="btn quiet" onClick=${() => { onClear(); onClose(); }}>Clear</button>`}
      <button class="btn" onClick=${done}>${save}</button>
    </div>
  <//>`;
}

export function Meter({ name, value, target, unit = 'g', strong }) {
  const share = target ? value / target : 0;
  return html`<div class=${`meter${strong ? ' strong' : ''}`}>
    <span>${name}</span><span class="num"><b>${fmt(Math.round(value))}</b> of ${fmt(target)} ${unit}</span>
    <div class="track" role="progressbar" aria-label=${name} aria-valuenow=${Math.round(value)} aria-valuemax=${target}><i style=${{ width: `${Math.min(100, share * 100)}%` }}/></div>
  </div>`;
}

export function Toast({ toast, onDone }) {
  useEffect(() => { const t = setTimeout(onDone, toast.undo ? 6000 : 2600); return () => clearTimeout(t); }, [toast]);
  return html`<div class="toast" role="status"><span>${toast.text}</span>${toast.undo && html`<button onClick=${() => { toast.undo(); onDone(); }}>Undo</button>`}</div>`;
}

/* ---------- sound: two short beeps when the rest is over ---------- */

let audio = null;
export function readySound() {
  if (!get().settings.sound) return;
  try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch { audio = null; }
}
export function beep() {
  if (!audio || !get().settings.sound) return;
  [0, 0.22, 0.44].forEach((at, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at;
    o.frequency.value = i === 2 ? 1175 : 880;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + (i === 2 ? 0.35 : 0.14));
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.4);
  });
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
