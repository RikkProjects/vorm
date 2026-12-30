// The sounds of the rest timer: a short note for each of the last five seconds, then one that says go.
// There are two ways to play them, because an iPhone doesn't let a web app have both:
// - Web Audio plays next to your music, but silent mode mutes it, although the music itself plays on.
// - A sound file also plays in silent mode (settings.loud), but the music from other apps stops.
import { useEffect } from '../vendor/preact-htm.js';
import { get } from './store.js';

const nav = globalThis.navigator ?? {};
// An iPad says it is a Mac, but no Mac has a touch screen.
export const apple = /iPhone|iPad|iPod/.test(nav.userAgent ?? '') || (/Mac/.test(nav.platform ?? '') && nav.maxTouchPoints > 1);

/* ---------- the notes ---------- */

// A struck note is the tone itself and a few overtones that fade faster. [times the tone, how loud, how long]
const BELL = [[1, 1, 1], [2, 0.3, 0.6], [3.01, 0.1, 0.35]], WOOD = [[1, 1, 1], [3.93, 0.3, 0.3], [9.2, 0.08, 0.12]], PLAIN = [[1, 1, 1]];
// What you can choose from. count: one of the last five seconds. go: the next set starts.
// Every note: [pitch in Hz, seconds from the start, how loud, how long it rings, what it is made of].
export const TONES = {
  chime: { count: [[784, 0, 0.42, 0.4, BELL]], go: [[1046.5, 0, 0.28, 1.5, BELL], [1318.5, 0.13, 0.28, 2, BELL], [1568, 0.26, 0.28, 2.5, BELL]] },
  wood: { count: [[698.5, 0, 0.62, 0.26, WOOD]], go: [[932.3, 0, 0.55, 0.55, WOOD], [1244.5, 0.15, 0.55, 0.8, WOOD]] },
  beep: { count: [[880, 0, 0.44, 0.3, PLAIN]], go: [[1174.7, 0, 0.42, 1.3, PLAIN]] },
};
// sample: the same as the real thing, only a little faster, for choosing one.
export const PLANS = { rest: [[0, 'count'], [1, 'count'], [2, 'count'], [3, 'count'], [4, 'count'], [5, 'go']], sample: [[0, 'count'], [0.45, 'count'], [0.9, 'count'], [1.35, 'go']] };
export const lengthOf = (tone, plan) => Math.max(...PLANS[plan].flatMap(([at, what]) => TONES[tone][what].map(([, off, , ring]) => at + off + ring)));

const START = 0.006, SILENT = 0.0001;                        // every note swells for 6 ms, so it doesn't click
const toneNow = () => (TONES[get().settings.tone] ? get().settings.tone : 'chime'), inFile = () => apple && !!get().settings.loud;
// Tells an iPhone what the sound is for: next to your music, or in place of it.
const session = type => { try { if (nav.audioSession) nav.audioSession.type = type; } catch { /* older iPhones decide for themselves */ } };

/* ---------- next to your music: Web Audio ---------- */

// stale: another app was open, or the phone took the sound away. It can then stay dead although it says it is running (WebKit bugs 276016,
// 283419 and 291892), so the next tap makes a new one. A clock that stands still means the same.
let audio = null, stale = false, clock = null;
const broken = () => !audio || stale || !['running', 'suspended'].includes(audio.state) || (audio.state === 'running' && clock?.of === audio && performance.now() - clock.at > 400 && audio.currentTime === clock.time);

function readyAudio(fresh) {
  session('ambient');
  if (fresh || broken()) {
    audio?.close?.().catch(() => {}); stale = false;
    audio = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audio.state !== 'running') audio.resume().catch(() => {});
  clock = { of: audio, at: performance.now(), time: audio.currentTime };
}

function play(what, at = 0) {
  if (!audio) return;
  for (const [hz, off, loud, ring, parts] of TONES[toneNow()][what]) for (const [times, share, last] of parts) {
    const o = audio.createOscillator(), g = audio.createGain(), t0 = audio.currentTime + at + off, end = t0 + ring * last;
    o.frequency.value = hz * times;
    g.gain.setValueAtTime(SILENT, t0); g.gain.exponentialRampToValueAtTime(loud * share, t0 + START); g.gain.exponentialRampToValueAtTime(SILENT, end);
    o.connect(g).connect(audio.destination); o.start(t0); o.stop(end + 0.02);
  }
}

/* ---------- also in silent mode: a sound file ---------- */

const RATE = 24000;
// The same notes, worked out one sample at a time.
export function samples(tone, plan) {
  const out = new Float32Array(Math.ceil((lengthOf(tone, plan) + 0.1) * RATE));
  for (const [at, what] of PLANS[plan]) for (const [hz, off, loud, ring, parts] of TONES[tone][what]) for (const [times, share, last] of parts) {
    const from = Math.round((at + off) * RATE), n = Math.round(ring * last * RATE), up = START * RATE, top = loud * share, turn = 2 * Math.PI * hz * times / RATE;
    for (let i = 0; i < n; i++) out[from + i] += Math.sin(turn * i) * (i < up ? SILENT * (top / SILENT) ** (i / up) : top * (SILENT / top) ** ((i - up) / (n - up)));
  }
  return out;
}
export function wav(data) {
  const b = new DataView(new ArrayBuffer(44 + data.length * 2)), text = (at, s) => [...s].forEach((c, i) => b.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); b.setUint32(4, 36 + data.length * 2, true); text(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
  b.setUint32(24, RATE, true); b.setUint32(28, RATE * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); text(36, 'data'); b.setUint32(40, data.length * 2, true);
  data.forEach((x, i) => b.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, x)) * 32767), true));
  return b.buffer;
}

// open: this player has played at a tap, so it may also play by itself.
let player = null, open = false; const files = {};
const fileOf = plan => { const name = plan === 'none' ? plan : `${toneNow()} ${plan}`; return files[name] ??= URL.createObjectURL(new Blob([wav(plan === 'none' ? new Float32Array(RATE / 5) : samples(toneNow(), plan))], { type: 'audio/wav' })); };
const load = plan => { const file = fileOf(plan); if (player.src !== file) player.src = file; };
// from: where to start, in seconds, when the countdown is already on its way.
function playFile(plan, from = 0) {
  load(plan);
  const go = () => { if (from || player.currentTime) player.currentTime = from; };
  if (player.readyState) go(); else if (from) player.addEventListener('loadedmetadata', go, { once: true });
  return player.play();
}
// An iPhone lets a file play by itself only after one has played at your tap. A moment of silence is enough.
function readyFile(fresh) {
  session('playback');
  if (!player || fresh || stale) { player?.pause(); stale = open = false; player = new Audio(); player.preload = 'auto'; }
  if (!open && !fresh) playFile('none').then(() => { open = true; }, () => {});
}

/* ---------- what the rest of the app uses ---------- */

// Has to be called at a tap, or the phone doesn't allow any sound later. fresh: start over with a new one.
export function readySound(fresh = false) {
  if (!get().settings.sound) return;
  try { if (inFile()) readyFile(fresh); else readyAudio(fresh); } catch { audio = null; player = null; }
}
const ready = () => !stale && (inFile() ? open : audio?.state === 'running');
const hush = () => { player?.pause(); };

// Plays the end of a rest. Answers whether the phone really started the sound. It can't tell if you heard it.
export async function trySound() {
  hush(); readySound(true);
  try {
    if (inFile()) { await playFile('sample'); open = true; return true; }
    PLANS.sample.forEach(([at, what]) => play(what, at));
    // Headphones can take a second or two to wake up.
    const mine = audio, runs = () => mine !== audio || (mine?.state === 'running' && mine.currentTime > 0);
    for (let i = 0; i < 30 && !runs(); i++) await new Promise(ok => setTimeout(ok, 100));
    return runs();
  } catch { return false; }
}

if (globalThis.document?.addEventListener) {
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (audio || player) stale = true; } else audio?.resume?.().catch(() => {}); });
  // During a workout any tap is enough to get the sound back.
  for (const what of ['pointerup', 'click']) addEventListener(what, () => { if (get().draft && !ready()) readySound(); }, true);
}

// Counts down the last five seconds of something that ends at until (in ms), then says go. Changing the end starts over.
export function useCountdown(until) {
  useEffect(() => {
    if (!until) return;
    const said = new Set(); let filed = false;
    const look = () => {
      const left = until - Date.now();
      if (get().settings.sound && inFile() && player && !filed) {
        if (left < 9000 && left > 5000) load('rest');                              // so it can start without a wait
        if (left <= 5000) { filed = true; if (left > -250 && !document.hidden) playFile('rest', Math.max(0, 5 - left / 1000)).catch(() => {}); }
      }
      for (let n = 5; n >= 0; n--) {
        const wait = left - n * 1000;
        if (said.has(n) || wait > 300) continue;
        said.add(n);
        if (wait < -250 || document.hidden) continue;                              // too late for this one
        if (get().settings.sound && !inFile()) play(n ? 'count' : 'go', Math.max(0, wait) / 1000);
        if (!n && nav.vibrate) setTimeout(() => nav.vibrate([70, 60, 120]), Math.max(0, wait));
      }
    };
    look(); const timer = setInterval(look, 100);
    return () => { clearInterval(timer); if (filed) hush(); };
  }, [until]);
}
