// How a workout went next to the plan: the time it took and where it went, the rests, and the reps.
// Everything comes from when each set was ticked off. at: seconds since the start. aim: the reps Vorm asked for.
import { EX } from './exercises.js';
import { exact } from './coach.js';

const LATE = 20;                                            // seconds. A set started this little after the timer still counts as on time
// How long a set takes, with getting into place.
export const setSecs = (id, r) => { const L = EX[id]; return L.kind === 'time' ? r + 10 : (r * 3.5 + 8) * (L.each ? 2 : 1); };

// null when there is nothing to go by: a workout from before this was saved, or sets that were all ticked off in one go.
export function paceOf(session) {
  if (!session.rests) return null;
  const sets = Object.entries(session.lifts).flatMap(([id, l]) => l.sets.map((x, i) => ({ id, i, r: x.r, at: x.at }))), marks = sets.filter(x => x.at != null).sort((a, b) => a.at - b.at);
  if (marks.length < 3 || marks.length < sets.length * 0.8) return null;
  const seen = new Set(), restAfter = id => session.rests[EX[id].main ? 0 : 1]; let before = null;
  for (const m of marks) {
    const first = !seen.has(m.id); seen.add(m.id);
    // Before the first set of an exercise there is time to set up and warm up, and five minutes to get going at the start.
    m.took = m.at - (before?.at ?? 0); m.due = (before ? restAfter(before.id) : 300) + (first ? (EX[m.id].main ? 180 : 90) : 0) + setSecs(m.id, m.r);
    Object.assign(m, { over: m.took - m.due, first, last: before }); before = m;
  }
  if (marks.filter(m => m.last && m.took < 25).length > marks.length / 2) return null;

  const lifts = [...seen].map(id => { const mine = marks.filter(m => m.id === id), sum = k => mine.reduce((n, m) => n + m[k], 0); return { id, took: sum('took') / 60, due: sum('due') / 60 }; });
  const rests = marks.filter(m => m.last && !m.first), late = rests.filter(m => m.over > LATE), done = Object.entries(session.lifts).map(([id, l]) => ({ id, sets: l.sets.length }));
  const due = Math.round(exact(done, { restMain: session.rests[0], restOther: session.rests[1] }) / 5) * 5, diff = session.mins - due;
  const of = main => { const l = rests.filter(m => !!EX[m.last.id].main === main); return l.length ? { got: l.reduce((n, m) => n + Math.max(0, m.took - setSecs(m.id, m.r)), 0) / l.length, due: session.rests[main ? 0 : 1] } : null; };
  return {
    mins: session.mins, due, diff, verdict: Math.abs(diff) <= Math.max(4, due * 0.08) ? 'on' : diff > 0 ? 'long' : 'quick', lifts,
    rests: rests.length, kept: rests.length - late.length, cut: rests.filter(m => m.over < -30 && EX[m.last.id].main).length, heavy: of(true), other: of(false),
    // Where it went over, for every exercise with a hold-up of more than half a minute. set: the one you were getting ready for.
    slow: lifts.map(l => { const sets = marks.filter(m => m.id === l.id && m.over > 30).map(m => ({ set: m.i + 1, first: m.first, over: Math.round(m.over / 5) * 5 })); return { id: l.id, sets, over: sets.reduce((n, x) => n + x.over, 0) }; }).filter(l => l.sets.length).sort((a, b) => b.over - a.over),
  };
}

// The sets that went differently from what Vorm asked for. null when it wasn't saved.
export function repsOf(session) {
  const lifts = [], n = { better: 0, same: 0, short: 0 };
  for (const [id, l] of Object.entries(session.lifts)) {
    const off = l.sets.map((x, i) => ({ set: i + 1, r: x.r, aim: x.aim })).filter(x => { if (x.aim == null) return false; n[x.r > x.aim ? 'better' : x.r < x.aim ? 'short' : 'same']++; return x.r !== x.aim; });
    if (off.length) lifts.push({ id, off });
  }
  return n.better + n.same + n.short ? { ...n, lifts } : null;
}
