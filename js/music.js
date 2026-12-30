// Music on the workout screen. Spotify is controlled from here through its Web API. Other music apps let no web page control them,
// so those open with one tap, and the iPhone's back link in the top left corner brings you back.
// Everything here stays on this phone under its own key. It is not part of a profile or a backup.
import { html, useEffect, useState } from '../vendor/preact-htm.js';
import { t } from './i18n.js';
import { isDemo } from './store.js';
import { useUI, Sheet } from './ui.js';
import { Icon } from './graphics.js';

const APPS = {
  spotify: ['Spotify', 'spotify:', 'https://open.spotify.com'], apple: ['Apple Music', 'music://', 'https://music.apple.com'], youtube: ['YouTube Music', 'youtubemusic://', 'https://music.youtube.com'],
  soundcloud: ['SoundCloud', 'soundcloud://', 'https://soundcloud.com'], deezer: ['Deezer', 'deezer://', 'https://www.deezer.com'], tidal: ['TIDAL', 'tidal://', 'https://listen.tidal.com'], podcasts: ['Apple Podcasts', 'podcasts://', 'https://podcasts.apple.com'],
};
const nameOf = app => APPS[app][0], linkOf = app => APPS[app][/android/i.test(navigator.userAgent) ? 2 : 1];

/* ---------- what is saved, and what is playing ---------- */

const KEY = 'vorm-music', LOGIN = 'vorm-music-login', EMPTY = { app: null, on: false, id: '', access: null, refresh: null, until: 0 };
const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const write = (key, value) => { try { if (value) localStorage.setItem(key, JSON.stringify(value)); else localStorage.removeItem(key); } catch { /* blocked */ } };
let saved = { ...EMPTY, ...read(KEY) }, song = null, trouble = '';       // song: { title, by, art, playing, ends }
const listeners = new Set(), tell = () => listeners.forEach(f => f());
const save = patch => { saved = { ...saved, ...patch }; if (!isDemo()) write(KEY, saved); tell(); };
const show = (next, problem = '') => { song = next; trouble = problem; tell(); };
function useMusic() { const [, set] = useState(0); useEffect(() => { const f = () => set(n => n + 1); listeners.add(f); return () => listeners.delete(f); }, []); return { ...saved, song, trouble }; }

// The preview plays an invented song and asks nobody.
const FAKE = [['Iron Morning', 'The Early Shift'], ['Second Wind', 'Nordlys'], ['Last Set', 'Paper Engines']];
let track = 0;
const fake = playing => ({ title: FAKE[track][0], by: FAKE[track][1], art: null, playing, ends: 0 });

/* ---------- signing in: OAuth with PKCE, so there is no secret to keep ---------- */

export const HOME = () => `${location.origin}${location.pathname.replace(/[^/]*$/, '')}`;
const SCOPES = 'user-read-playback-state user-modify-playback-state user-read-currently-playing playlist-read-private';
const base64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const random = n => base64(crypto.getRandomValues(new Uint8Array(n)));

async function connect(id) {
  const verifier = random(48), state = random(12), hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  save({ app: 'spotify', id }); write(LOGIN, { verifier, state, id });
  location.assign(`https://accounts.spotify.com/authorize?${new URLSearchParams({ client_id: id, response_type: 'code', redirect_uri: HOME(), scope: SCOPES, code_challenge_method: 'S256', code_challenge: base64(new Uint8Array(hash)), state })}`);
}
async function token(body) {
  const r = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body) }), d = await r.json().catch(() => ({}));
  if (!r.ok) return d.error ?? 'failed';
  save({ access: d.access_token, until: Date.now() + d.expires_in * 1000, ...(d.refresh_token ? { refresh: d.refresh_token } : {}) });
  return null;
}
async function finish(code, state) {
  const login = read(LOGIN);
  if (!login || login.state !== state) return false;
  const error = await token({ grant_type: 'authorization_code', code, redirect_uri: HOME(), client_id: login.id, code_verifier: login.verifier }).catch(() => 'offline');
  if (error) return false;
  write(LOGIN, null); save({ app: 'spotify', on: true });
  return true;
}
// Spotify sends you back to Vorm's address with a code. When it opened in Safari instead of the installed app, the code has to travel on.
// Returns null, 'connected', 'failed' or { code } for the second case.
export async function comeBack() {
  const q = new URLSearchParams(location.search), code = q.get('code'), state = q.get('state');
  if (!state || !(code || q.get('error'))) return null;
  history.replaceState(null, '', location.pathname);
  if (!code) return 'failed';
  if (!read(LOGIN)) return { code: `${code} ${state}` };
  return (await finish(code, state)) ? 'connected' : 'failed';
}

/* ---------- talking to Spotify ---------- */

let renewing = null;
function renew() {
  renewing ??= token({ grant_type: 'refresh_token', refresh_token: saved.refresh, client_id: saved.id }).then(error => { if (error === 'invalid_grant') save({ access: null, refresh: null, until: 0 }); return !error; }, () => false).finally(() => { renewing = null; });
  return renewing;
}
async function call(method, path, body, again = true) {
  if (!saved.refresh || (Date.now() > saved.until - 30000 && !(await renew()))) return { status: saved.refresh ? 0 : 401 };
  let r;
  try { r = await fetch(`https://api.spotify.com/v1${path}`, { method, headers: { Authorization: `Bearer ${saved.access}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined }); } catch { return { status: 0 }; }
  if (r.status === 401 && again) { saved.until = 0; return call(method, path, body, false); }
  return { status: r.status, data: r.status === 204 ? null : await r.json().catch(() => null) };
}
const problemOf = ({ status, data }) => (status === 0 ? t`No internet` : status === 401 ? t`Connect Spotify again` : status === 403 && data?.error?.reason === 'PREMIUM_REQUIRED' ? t`Spotify needs Premium for this` : status === 403 ? t`Spotify refused. Is this account added to your app?` : status === 404 ? t`Start a song in Spotify first` : status === 429 ? t`Too many taps. Wait a minute.` : status >= 400 ? t`Spotify didn't answer` : '');

let muted = 0;                                              // no new questions before this time
async function sync() {
  if (isDemo()) { if (!song) show(fake(true)); return; }
  if (Date.now() < muted) return;
  const r = await call('GET', '/me/player?additional_types=track,episode'), i = r.data?.item;
  if (r.status === 429) muted = Date.now() + 60000;
  if (r.status !== 200) { show(r.status === 204 ? null : song, problemOf(r)); return; }
  show(i ? { title: i.name, by: i.artists?.map(a => a.name).join(', ') ?? i.show?.name ?? '', art: (i.album?.images ?? i.images ?? []).at(-1)?.url ?? null, playing: r.data.is_playing, ends: Date.now() + i.duration_ms - (r.data.progress_ms ?? 0) } : null);
}
const later = () => setTimeout(sync, 600);
async function press(what) {
  if (isDemo()) { if (what !== 'toggle') track = (track + (what === 'next' ? 1 : FAKE.length - 1)) % FAKE.length; show(fake(what === 'toggle' ? !song?.playing : true)); return; }
  const was = song, on = song?.playing;
  if (what === 'toggle' && song) show({ ...song, playing: !on });
  let r = what === 'toggle' ? await call('PUT', on ? '/me/player/pause' : '/me/player/play') : await call('POST', `/me/player/${what}`);
  // Spotify went to sleep. Wake it on this phone if it still answers.
  if (r.status === 404 && !on) { const { data } = await call('GET', '/me/player/devices'), d = data?.devices?.find(x => x.type === 'Smartphone' && !x.is_restricted) ?? data?.devices?.find(x => !x.is_restricted); if (d) r = await call('PUT', '/me/player', { device_ids: [d.id], play: true }); }
  if (r.status >= 400 || r.status === 0) show(was, problemOf(r)); else later();
}
async function playList(uri) { const r = await call('PUT', '/me/player/play', { context_uri: uri }); if (r.status >= 400 || !r.status) show(song, problemOf(r)); else later(); return problemOf(r); }

// Asks what is playing when the song should be over, at least every half minute, and only while the row is on screen.
function useSync(on) {
  useEffect(() => {
    if (!on) return;
    let timer = null, gone = false;
    const round = async () => { clearTimeout(timer); if (!document.hidden) await sync(); if (!gone) timer = setTimeout(round, song?.playing && song.ends ? Math.max(3000, Math.min(30000, song.ends - Date.now() + 1200)) : 30000); };
    const seen = () => { if (!document.hidden) round(); };
    round();
    document.addEventListener('visibilitychange', seen);
    return () => { gone = true; clearTimeout(timer); document.removeEventListener('visibilitychange', seen); };
  }, [on]);
}

/* ---------- on the workout screen ---------- */

export function MusicButton() {
  const ui = useUI(), m = useMusic();
  return html`<button class="icon-btn solid" aria-label=${t`Music`} aria-pressed=${m.on} onClick=${() => { if (isDemo() && !m.app) save({ app: 'spotify', refresh: 'preview' }); if (saved.app) save({ on: !m.on }); else ui.open('music'); }}><${Icon} name="music"/></button>`;
}
// One slim row inside the header, so it never covers anything. The button above folds it away.
export function MusicRow() {
  const ui = useUI(), m = useMusic(), spotify = m.app === 'spotify' && !!m.refresh;
  useSync(m.on && spotify);
  if (!m.on || !m.app) return null;
  const Text = ({ a, b }) => html`<button class="grow" onClick=${() => ui.open('music')}><b>${a}</b><small>${b}</small></button>`;
  const Open = () => html`<a class="btn small quiet" href=${linkOf(m.app)}>${t`Open##app`}</a>`;
  if (!spotify) return html`<div class="music"><i class="cover"><${Icon} name="music"/></i><${Text} a=${nameOf(m.app)} b=${m.app === 'spotify' ? t`Not connected yet` : t`Opens the app`}/>${m.app === 'spotify' ? html`<button class="btn small quiet" onClick=${() => ui.open('music')}>${t`Connect`}</button>` : html`<${Open}/>`}</div>`;
  const s = m.song;
  return html`<div class="music" aria-label=${t`Music`} role="group"><i class="cover">${s?.art ? html`<img src=${s.art} alt=""/>` : html`<${Icon} name="music"/>`}</i>
    <${Text} a=${s?.title ?? 'Spotify'} b=${m.trouble || (s ? s.by : t`Nothing is playing`)}/>
    ${s ? html`<button class="icon-btn" aria-label=${t`Previous song`} onClick=${() => press('previous')}><${Icon} name="previous"/></button>
      <button class="icon-btn" aria-label=${s.playing ? t`Pause` : t`Play`} onClick=${() => press('toggle')}><${Icon} name=${s.playing ? 'pause' : 'play'}/></button>
      <button class="icon-btn" aria-label=${t`Next song`} onClick=${() => press('next')}><${Icon} name="next"/></button>`
    : html`<button class="icon-btn" aria-label=${t`Play`} onClick=${() => press('toggle')}><${Icon} name="play"/></button><${Open}/>`}</div>`;
}

/* ---------- setting it up, and playlists ---------- */

export function MusicSheet({ onClose }) {
  const ui = useUI(), m = useMusic(), [id, setId] = useState(m.id), [lists, setLists] = useState(null), [copied, setCopied] = useState(false);
  const linked = m.app === 'spotify' && !!m.refresh, good = /^[0-9a-f]{32}$/i.test(id.trim());
  useEffect(() => {
    if (!linked) return;
    if (isDemo()) { setLists(['Heavy days', 'Easy walk', 'Friday deadlifts'].map((name, i) => ({ name, uri: `preview:${i}`, n: [42, 88, 27][i] }))); return; }
    call('GET', '/me/playlists?limit=50').then(r => setLists(r.data?.items ? r.data.items.filter(Boolean).map(p => ({ name: p.name, uri: p.uri, art: p.images?.at(-1)?.url })) : problemOf(r)));
  }, [linked]);
  const copy = async () => { try { await navigator.clipboard.writeText(HOME()); setCopied(true); } catch { ui.toast(t`Couldn't copy`); } };
  const paste = async () => {
    let text = ''; try { text = await navigator.clipboard.readText(); } catch { /* said no */ }
    const [code, state] = text.trim().split(/\s+/);
    ui.toast(code && state && await finish(code, state) ? t`Spotify is connected` : t`That didn't work. Tap Connect again.`);
  };
  const App = ({ app, note }) => html`<button class="row" aria-pressed=${m.app === app} onClick=${() => save({ app, on: true })}><span class="grow"><b>${nameOf(app)}</b>${note && html`<small>${note}</small>`}</span><i class="mark">${m.app === app && html`<${Icon} name="check"/>`}</i></button>`;
  const Apps = () => html`<div class="group"><${App} app="spotify" note=${t`Pause, skip and choose playlists right here`}/>${Object.keys(APPS).slice(1).map(app => html`<${App} key=${app} app=${app} note=${app === 'apple' ? t`Opens the app, and one tap brings you back` : null}/>`)}</div>`;

  if (linked) return html`<${Sheet} title="Spotify" tall onClose=${onClose}>
    ${m.trouble && html`<p class="note error" role="alert">${m.trouble}</p>`}
    <h3>${t`Your playlists`}</h3>
    ${lists == null ? html`<p class="note">${t`Loading`}…</p>` : typeof lists === 'string' ? html`<p class="note">${lists || t`No playlists yet`}</p>` : html`<ul class="group items">${lists.map(p => html`<li key=${p.uri}><button class="row slim" onClick=${async () => { if (isDemo()) { show(fake(true)); onClose(); return; } const error = await playList(p.uri); if (error) ui.toast(error); else onClose(); }}><i class="cover">${p.art ? html`<img src=${p.art} alt="" loading="lazy"/>` : html`<${Icon} name="playlist"/>`}</i><span class="grow">${p.name}</span><${Icon} name="play"/></button></li>`)}</ul>`}
    <h3>${t`Settings`}</h3>
    <div class="group"><a class="row slim" href=${linkOf('spotify')}><span class="grow">${t`Open Spotify`}</span><${Icon} name="leave"/></a>
      <button class="row slim danger" onClick=${() => { song = null; save({ ...EMPTY, id: m.id }); }}><span class="grow">${t`Disconnect`}</span></button></div>
  <//>`;

  return html`<${Sheet} title=${t`Music while you train`} tall onClose=${onClose} foot=${m.app === 'spotify' ? html`<button class="btn" disabled=${!good || isDemo()} onClick=${() => connect(id.trim())}>${t`Connect Spotify`}</button>` : m.app && html`<button class="btn" onClick=${onClose}>${t`Done##button`}</button>`}>
    <p class="note">${t`Control your music right from your workout. The note button shows and hides the controls. Which app do you use?`}</p>
    <${Apps}/>
    ${m.app === 'spotify' && html`<h3>${t`Connect it once`}</h3>
      <p class="note">${t`You need Spotify Premium and a Client ID. That is a free code you create on Spotify's page for developers. It takes about two minutes, and the code stays on this phone.`}</p>
      <ol class="how">
        <li>${t`Open the Spotify developer page, sign in and tap Create app. Name it Vorm.`}<a class="copy" href="https://developer.spotify.com/dashboard" target="_blank" rel="noopener"><code>developer.spotify.com/dashboard</code><${Icon} name="leave"/></a></li>
        <li>${t`Paste this as the Redirect URI. Any short description will do. Accept the terms and save.`}<button class="copy" aria-label=${t`Copy`} onClick=${copy}><code>${HOME()}</code><${Icon} name=${copied ? 'check' : 'copy'}/></button></li>
        <li>${t`Copy the Client ID it shows and paste it here.`}<input class="plain-field" id="client-id" type="text" inputmode="text" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Client ID" aria-label="Client ID" value=${id} onInput=${e => setId(e.target.value)}/></li>
        <li>${t`Tap Connect Spotify and agree. Spotify asks again every six months.`}</li>
      </ol>
      ${read(LOGIN) && !isDemo() && html`<div class="between missed"><p class="note">${t`Did Spotify show you a code?`}</p><button class="text-btn" onClick=${paste}>${t`Paste the code`}</button></div>`}`}
    ${m.app && html`<div class="group more"><button class="row slim danger" onClick=${() => { save({ ...EMPTY }); onClose(); }}><span class="grow">${t`Remove music from Vorm`}</span></button></div>`}
  <//>`;
}

// Shown in Safari when the sign-in ended up there instead of in the installed app.
export function MusicCodeSheet({ code, onClose }) {
  const [copied, setCopied] = useState(false), [c, state] = code.split(' ');
  return html`<${Sheet} title=${t`Almost connected`} onClose=${onClose}>
    <p class="note">${t`Spotify opened Safari, but the app on your Home Screen still needs the code. Open Vorm with the button, or copy the code and paste it in the app under Music.`}</p>
    <a class="btn" href=${`webapp://${location.host}${location.pathname}?${new URLSearchParams({ code: c, state })}`}>${t`Open Vorm`}</a>
    <button class="btn quiet" onClick=${async () => { try { await navigator.clipboard.writeText(code); setCopied(true); } catch { /* no clipboard */ } }}>${copied ? t`Copied` : t`Copy the code`}</button>
  <//>`;
}
export const musicName = () => (saved.app ? nameOf(saved.app) : '');
