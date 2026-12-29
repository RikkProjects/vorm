// Everything is saved on this phone: localStorage first (instant), IndexedDB as a second copy.
import { useEffect, useState } from '../vendor/preact-htm.js';
import { TARGETS } from './plan.js';
import { ymd, monday } from './logic.js';

const KEY = 'vorm';
const PLAN_START = '2027-01-04';
let state = null;
let memoryOnly = false;                 // the preview uses this, so sample data never touches real data
let shift = 0;                          // days added to the clock, preview only
const listeners = new Set();

export const now = () => { const d = new Date(); if (shift) d.setDate(d.getDate() + shift); return d; };
export const today = () => ymd(now());
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function blank() {
  const mon = monday(today());
  return {
    v: 1, savedAt: 0,
    settings: {
      startDate: mon > PLAN_START ? mon : PLAN_START,
      startWeight: null, goalWeight: null, height: null,      // asked once, kept on the phone
      targets: { ...TARGETS },
      bar: 20, curlBar: 10, plates: [25, 20, 15, 10, 5, 2.5, 1.25],
      restMain: 150, restOther: 75, sound: true, starts: {}, adjusted: null,
    },
    foods: [], days: {}, sessions: [], draft: null,
  };
}

// Fills in anything missing, so an old or partial backup still opens.
export function tidy(raw) {
  const b = blank();
  if (!raw || typeof raw !== 'object') return b;
  const s = { ...b, ...raw, settings: { ...b.settings, ...raw.settings } };
  s.settings.targets = { ...b.settings.targets, ...raw.settings?.targets };
  for (const k of ['foods', 'sessions']) if (!Array.isArray(s[k])) s[k] = [];
  if (!s.days || typeof s.days !== 'object') s.days = {};
  return s;
}

/* ---------- IndexedDB, tiny wrapper ---------- */

const openDb = () => new Promise((ok, no) => {
  const q = indexedDB.open(KEY, 1);
  q.onupgradeneeded = () => q.result.createObjectStore('kv');
  q.onsuccess = () => ok(q.result);
  q.onerror = () => no(q.error);
});
async function idb(mode, run) {
  const db = await openDb();
  try {
    return await new Promise((ok, no) => {
      const t = db.transaction('kv', mode), r = run(t.objectStore('kv'));
      t.oncomplete = () => ok(r.result);
      t.onerror = t.onabort = () => no(t.error);
    });
  } finally { db.close(); }
}

/* ---------- load and save ---------- */

export async function load({ demo } = {}) {
  if (demo) { memoryOnly = true; shift = demo.shift; state = tidy(demo.make()); return state; }
  let a = null, b = null;
  try { a = JSON.parse(localStorage.getItem(KEY)); } catch { /* unreadable: use the second copy */ }
  try { b = await idb('readonly', s => s.get(KEY)); } catch { /* not available */ }
  state = tidy((b?.savedAt ?? 0) > (a?.savedAt ?? 0) ? b : a);
  return state;
}

let timer = null;
export function flush() {
  if (memoryOnly || !state) return;
  clearTimeout(timer); timer = null;
  const copy = JSON.stringify(state);
  try { localStorage.setItem(KEY, copy); } catch { /* full or blocked: IndexedDB still has it */ }
  idb('readwrite', s => s.put(JSON.parse(copy), KEY)).catch(() => {});
}

export function change(fn) {
  fn(state);
  state.savedAt = Date.now();
  if (!memoryOnly) { clearTimeout(timer); timer = setTimeout(flush, 120); }
  listeners.forEach(f => f());
}
export const get = () => state;
export const isDemo = () => memoryOnly;

export function useStore() {
  const [, tick] = useState(0);
  useEffect(() => { const f = () => tick(n => n + 1); listeners.add(f); return () => listeners.delete(f); }, []);
  return state;
}

export const dayOf = (date, s = state) => s.days[date] ?? {};
export const editDay = (date, fn) => change(s => { s.days[date] ??= {}; fn(s.days[date]); });

/* ---------- backup ---------- */

export async function exportBackup() {
  const name = `vorm-backup-${today()}.json`;
  const file = new File([JSON.stringify(state, null, 1)], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'Backup ready'; } catch (e) { if (e.name === 'AbortError') return null; }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return 'Backup saved';
}

export async function readBackup(file) {
  const raw = JSON.parse(await file.text());
  if (!raw?.settings || !raw?.days || !Array.isArray(raw?.sessions)) throw new Error('not a backup');
  return tidy(raw);
}
export function replaceAll(next) { change(s => { for (const k of Object.keys(s)) delete s[k]; Object.assign(s, next); }); flush(); }

export const keepStorage = () => { if (!memoryOnly) navigator.storage?.persist?.().catch(() => {}); };
