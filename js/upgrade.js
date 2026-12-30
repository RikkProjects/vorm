// Brings data saved by version 1 and 2 into today's shape. Those versions had one fixed plan for one home gym,
// so that gym and that plan come along as a finished profile.
import { EX } from './exercises.js';
import { DIALS } from './gear.js';
import { makePlan } from './coach.js';
import { loadsFor, fit } from './loads.js';
import { ready, weekOf } from './logic.js';

const KIT = { have: ['barbell', 'ezbar', 'rack', 'bench', 'pullup', 'pushboard', 'dumbbells', 'treadmill'], plates: { 20: 2, 15: 6, 10: 2, 5: 4 } };
const IDS = { benchH: ['bench'], benchL: ['bench', 'l'], tri: ['skull'] };
const DAY_NAMES = { 0: 'full:A', 2: 'full:B', 4: 'full:C' };
const rename = id => { const [now, role] = IDS[id] ?? [id]; return EX[now] ? { now, role } : null; };

export function upgrade(raw, blank) {
  const o = raw.settings ?? {}, days = raw.days ?? {}, last = Object.keys(days).filter(d => days[d]?.weight > 0).sort().at(-1);
  const gear = { ...blank.gear, have: [...KIT.have], bar: o.bar ?? 20, ezBar: o.curlBar ?? 10, plates: { ...KIT.plates, ...o.stock }, db: { n: 1, list: o.dial ?? [...DIALS.ten] } };
  const profile = { ...blank.profile, sex: null, height: o.height ?? null, weight: days[last]?.weight ?? o.startWeight ?? null, goalWeight: o.goalWeight ?? null, known: { bench: { kg: 80, r: 3 } } };
  const t = o.targets ?? {}, kcal = t.kcal ?? 2350;
  const settings = {
    ...blank.settings, startDate: o.startDate ?? blank.settings.startDate, startWeight: o.startWeight ?? null, theme: o.theme ?? 'dark', lang: null,
    targets: { kcal, p: t.p ?? 180, f: t.f ?? 75, c: t.c ?? 240, steps: t.steps ?? 7000, burn: kcal + 500, floor: 2000 },
    restMain: o.restMain ?? 150, restOther: o.restOther ?? 75, sound: o.sound ?? true, adjusted: o.adjusted ?? null, notes: {},
  };
  for (const [id, note] of Object.entries(o.notes ?? {})) { const x = rename(id); if (x) settings.notes[x.now] = note; }

  const sessions = (Array.isArray(raw.sessions) ? raw.sessions : []).filter(Boolean).map(x => (!x.lifts ? x : {
    ...x, name: DAY_NAMES[x.day] ?? null,
    lifts: Object.fromEntries(Object.entries(x.lifts).map(([id, l]) => { const n = rename(id); return n && [n.now, n.role ? { ...l, role: n.role } : l]; }).filter(Boolean)),
  }));
  const s = { ...blank, profile, gear, settings, foods: raw.foods ?? [], days, sessions, savedAt: raw.savedAt ?? 0, ready: true, look: true };     // look: ask once to check the profile
  s.plan = makePlan({ ...s, profile: { ...profile, sex: 'm', age: 30, weight: profile.weight ?? 90, height: profile.height ?? 180 } });
  s.draft = draft(raw.draft, s);
  return s;
}

// A workout that was open during the update keeps its logged sets. Exercises without any are planned again.
function draft(d, s) {
  if (d?.type !== 'lift') return d ?? null;
  const planned = s.plan.week[d.day]?.items ?? [];
  const items = (d.items ?? []).map(i => {
    const n = rename(i.id); if (!n) return null;
    const p = planned.find(x => x.id === n.now) ?? { id: n.now, sets: 3, lo: 6, hi: 12 };
    const sets = i.sets ?? (i.log ?? []).map(x => (x ? { kg: x.kg, r: x.r, goal: null, was: null, done: true } : { kg: fit(i.kg ?? 0, loadsFor(n.now, s.gear)), r: p.lo + 1, goal: null, was: null, done: false }));
    if (!sets.some(x => x.done)) { const r = ready(p, s, { date: d.date, week: weekOf(s.settings.startDate, d.date) }); return { id: r.id, role: r.role, lo: r.lo, hi: r.hi, text: r.text, left: null, heat: r.heat.map(h => ({ ...h, done: false })), sets: r.plan.map(x => ({ ...x, done: false })) }; }
    return { ...p, left: i.left ?? null, heat: [], text: '', sets };
  }).filter(i => i?.sets.length);
  return items.length ? { ...d, name: DAY_NAMES[d.day] ?? null, items, open: Math.min(Math.max(0, d.open ?? 0), items.length - 1) } : null;
}
