// Everything is saved on this phone: localStorage first (instant), IndexedDB as a second copy.
// Each profile is one saved state of its own, under its own key.
import { useEffect, useState } from '../vendor/preact-htm.js';
import { EX } from './exercises.js';
import { noGear, PLATES } from './gear.js';
import { makePlan } from './coach.js';
import { WISHES } from './wishes.js';
import { ymd, monday, addDays, weights } from './logic.js';

import { setLanguage, phoneLanguage, t } from './i18n.js';
import { upgrade } from './upgrade.js';

const listeners = new Set();
let state = null;
let memoryOnly = false;                 // the preview uses this, so sample data never touches real data
let shift = 0;                          // days added to the clock, preview only

export const now = () => { const d = new Date(); if (shift) d.setDate(d.getDate() + shift); return d; };
export const today = () => ymd(now());
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// The plan starts this week if there is enough of it left, otherwise next Monday.
export const firstMonday = date => (date === monday(date) ? date : addDays(monday(date), 7));

export const blank = () => ({
  v: 3, savedAt: 0, ready: false,                             // ready: the setup is finished
  profile: { name: '', sex: null, age: null, height: null, weight: null, goalWeight: null, goal: 'lose', wishes: [], level: 1, days: [0, 2, 4], minutes: 60, activity: 0, known: {} },
  gear: noGear(), plan: null,
  settings: { lang: null, theme: 'dark', startDate: firstMonday(today()), targets: { kcal: 2300, p: 150, f: 75, c: 260, steps: 7000, burn: 2300, floor: 1500 }, restMain: 150, restOther: 75, sound: true, tone: 'chime', loud: false, notes: {}, adjusted: null, health: false },
  foods: [], days: {}, sessions: [], draft: null,
});

const isMap = x => x && typeof x === 'object' && !Array.isArray(x);
// Fills in anything missing and brings older data up to date, so old saves and backups still open.
export function tidy(raw) {
  const b = blank();
  if (!isMap(raw)) return b;
  const old = (raw.v ?? 1) < 3 ? upgrade(raw, b) : raw;
  const s = { ...b, ...old, v: 3 };
  for (const k of ['profile', 'gear', 'settings']) s[k] = { ...b[k], ...(isMap(old[k]) ? old[k] : {}) };
  s.settings.targets = { ...b.settings.targets, ...s.settings.targets };
  // Until version 5 there was one focus, with fewer to choose from.
  if (!Array.isArray(old.profile?.wishes)) s.profile.wishes = WISHES[old.profile?.focus] ? [old.profile.focus] : [];
  delete s.profile.focus;
  s.gear.plates = Object.fromEntries(PLATES.map(kg => [kg, s.gear.plates?.[kg] ?? 0]));
  for (const k of ['foods', 'sessions']) if (!Array.isArray(s[k])) s[k] = [];
  if (!isMap(s.days)) s.days = {};
  if (!isMap(s.settings.notes)) s.settings.notes = {};
  s.sessions = s.sessions.filter(x => x && (x.type === 'walk' || x.lifts)).map(x => (x.lifts ? { ...x, lifts: Object.fromEntries(Object.entries(x.lifts).filter(([id]) => EX[id])) } : x));
  if (s.draft?.type === 'lift') { s.draft.items = (s.draft.items ?? []).filter(i => EX[i.id]); s.draft.open = Math.min(s.draft.open ?? 0, Math.max(0, s.draft.items.length - 1)); }
  if (s.ready && !Array.isArray(s.plan?.week)) s.plan = makePlan(s);
  // An exercise that left the app since this was saved leaves the plan too.
  s.plan?.week.forEach(d => { if (d.items) d.items = d.items.filter(i => EX[i.id]); });
  return s;
}

/* ---------- IndexedDB, tiny wrapper ---------- */

const openDb = () => new Promise((ok, no) => {
  const q = indexedDB.open('vorm', 1);
  q.onupgradeneeded = () => q.result.createObjectStore('kv');
  q.onsuccess = () => ok(q.result);
  q.onerror = () => no(q.error);
});
async function idb(mode, run) {
  const db = await openDb();
  try {
    return await new Promise((ok, no) => {
      const tx = db.transaction('kv', mode), r = run(tx.objectStore('kv'));
      tx.oncomplete = () => ok(r.result);
      tx.onerror = tx.onabort = () => no(tx.error);
    });
  } finally { db.close(); }
}
const put = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* full or blocked: IndexedDB still has it */ } return idb('readwrite', s => s.put(value, key)).catch(() => {}); };
async function read(key) {
  let a = null, b = null;
  try { a = JSON.parse(localStorage.getItem(key)); } catch { /* unreadable: use the second copy */ }
  try { b = await idb('readonly', s => s.get(key)); } catch { /* not available */ }
  return (b?.savedAt ?? 0) > (a?.savedAt ?? 0) ? b : a;
}
const erase = key => { try { localStorage.removeItem(key); } catch { /* blocked */ } return idb('readwrite', s => s.delete(key)).catch(() => {}); };

/* ---------- profiles ---------- */

const INDEX = 'vorm-profiles', keyOf = id => (id === 'main' ? 'vorm' : `vorm:${id}`);
let index = { active: 'main', list: ['main'], savedAt: 0 };
const saveIndex = () => { index.savedAt = Date.now(); if (!memoryOnly) put(INDEX, index); };
const names = new Map();                // what each profile is called, for the list in Settings

export const profileName = (id = index.active) => (id === index.active ? state.profile.name : names.get(id)) || (index.list.length > 1 ? t`Profile ${index.list.indexOf(id) + 1}` : t`Your profile`);
export const profiles = () => index.list.map(id => ({ id, name: profileName(id), active: id === index.active }));

async function open(id) {
  if (state) names.set(index.active, state.profile.name);
  index.active = id;
  state = tidy(await read(keyOf(id)));
  await speak();
  listeners.forEach(f => f());
}
export async function switchProfile(id) { flush(); await open(id); saveIndex(); }
export async function addProfile() { flush(); const id = newId(), { lang, theme } = state.settings; index.list.push(id); await open(id); Object.assign(state.settings, { lang, theme }); await speak(); saveIndex(); listeners.forEach(f => f()); }
export async function removeProfile() {
  const gone = index.active, next = index.list.find(x => x !== gone);
  clearTimeout(timer); timer = null;
  if (next == null) { replaceAll(blank()); return; }
  index.list = index.list.filter(x => x !== gone);
  await open(next); saveIndex();
  await erase(keyOf(gone));
}
export const speak = () => setLanguage(state.settings.lang ?? phoneLanguage());

/* ---------- load and save ---------- */

export async function load({ demo } = {}) {
  if (demo) { memoryOnly = true; shift = demo.shift; state = tidy(demo.make()); await speak(); return state; }
  const saved = await read(INDEX);
  if (saved?.list?.length) index = { ...index, ...saved };
  await open(index.active);
  for (const id of index.list) if (id !== index.active) names.set(id, (await read(keyOf(id)))?.profile?.name ?? '');
  return state;
}

let timer = null;
export function flush() {
  if (memoryOnly || !state) return;
  clearTimeout(timer); timer = null;
  put(keyOf(index.active), JSON.parse(JSON.stringify(state)));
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
// Today's body weight: the last weigh-in, or the number from the profile.
export const bodyWeight = (s = state) => weights(s.days).at(-1)?.v ?? s.profile.weight;

/* ---------- backup ---------- */

export async function exportBackup() {
  const name = `vorm-${(state.profile.name || 'backup').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-')}-${today()}.json`;
  const file = new File([JSON.stringify(state, null, 1)], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return t`Backup ready`; } catch (e) { if (e.name === 'AbortError') return null; }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return t`Backup saved`;
}
export async function readBackup(file) {
  const raw = JSON.parse(await file.text());
  if (!raw?.settings || !raw?.days || !Array.isArray(raw?.sessions)) throw new Error('not a backup');
  return tidy(raw);
}
export function replaceAll(next) { change(s => { for (const k of Object.keys(s)) delete s[k]; Object.assign(s, next); }); speak().then(() => listeners.forEach(f => f())); flush(); }

export const keepStorage = () => { if (!memoryOnly) navigator.storage?.persist?.().catch(() => {}); };
