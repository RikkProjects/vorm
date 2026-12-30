// Puts the screens together: tabs, sheets, toasts, the theme and starting up.
import { html, render, useEffect, useMemo, useRef, useState } from '../vendor/preact-htm.js';
import { load, flush, today, keepStorage, isDemo, useStore } from './store.js';
import { t } from './i18n.js';
import { UI, Toast, NumberSheet, android } from './ui.js';
import { Icon, loadArt } from './graphics.js';
import { Setup, KnownSheet, EditSheet, ReplanSheet } from './setup.js';
import { Today } from './today.js';
import { Train, FinishSheet, RestBar } from './train.js';
import { LoadSheet, DialSheet, LiftSheet, NoteSheet } from './lift.js';
import { PlanSheet, SlotSheet, SwapSheet, LibrarySheet } from './planedit.js';
import { SetsSheet, WhySheet } from './planinfo.js';
import { Food, AddFoodSheet, AmountSheet, NewFoodSheet, QuickAddSheet, ScanSheet } from './food.js';
import { Progress, HistorySheet, WeighinsSheet, TextSheet } from './progress.js';
import { ProfileSheet } from './profile.js';
import { HealthSheet } from './health.js';
import { MusicSheet, MusicCodeSheet, comeBack } from './music.js';

const TABS = { today: [() => t`Today`, Today], train: [() => t`Workout`, Train], food: [() => t`Food`, Food], progress: [() => t`Progress`, Progress] };
const SHEETS = {
  number: NumberSheet, text: TextSheet,
  finish: FinishSheet, load: LoadSheet, dial: DialSheet, lift: LiftSheet, note: NoteSheet,
  plan: PlanSheet, slot: SlotSheet, swap: SwapSheet, library: LibrarySheet, sets: SetsSheet, why: WhySheet,
  addFood: AddFoodSheet, amount: AmountSheet, newFood: NewFoodSheet, quickAdd: QuickAddSheet, scan: ScanSheet,
  history: HistorySheet, weighins: WeighinsSheet,
  profile: ProfileSheet, edit: EditSheet, known: KnownSheet, replan: ReplanSheet, health: HealthSheet, music: MusicSheet, musicCode: MusicCodeSheet,
};

// True on an iPhone when the page is open in a browser instead of from its Home Screen icon. The two keep separate data, so on the
// very first screen it has to say so before anyone answers a question. Android keeps the data together, so there it is only a tip.
const inSafari = 'standalone' in navigator && !navigator.standalone, inChrome = android && !matchMedia('(display-mode: standalone)').matches;
function Banner({ first }) {
  const text = isDemo() ? t`This is a preview with sample data. Nothing you do here is saved.`
    : inSafari ? (first ? t`Do this first: in Safari, tap Share (it can be behind the three dots), then Add to Home Screen. Open Vorm from there, because what you enter here doesn't come along.` : t`Vorm isn't on your Home Screen yet. Tap Share, then Add to Home Screen, and use it from there. Safari keeps its own separate data.`)
      : inChrome && first && t`To use Vorm like any other app, open the browser menu and tap Add to Home screen.`;
  return text && html`<p class=${`demo${first && !isDemo() ? ' first' : ''}`}>${text}</p>`;
}

// hello: how a Spotify sign-in ended, when the app was opened by one.
function App({ hello }) {
  const s = useStore();
  const [tab, setTab] = useState('today');
  const [sheets, setSheets] = useState([]);           // last one is on top
  const [toast, setToast] = useState(null);
  const [date, setDate] = useState(today());
  const [, drawn] = useState(false);
  const page = useRef(null);

  useEffect(() => { document.documentElement.dataset.theme = s.settings.theme; }, [s.settings.theme]);
  useEffect(() => {
    const check = () => { if (document.hidden) flush(); else setDate(today()); };
    document.addEventListener('visibilitychange', check);
    addEventListener('pagehide', flush);
    const timer = setInterval(check, 60000);
    addEventListener('pointerdown', keepStorage, { once: true });
    loadArt().then(() => drawn(true)).catch(() => {});
    return () => { document.removeEventListener('visibilitychange', check); removeEventListener('pagehide', flush); clearInterval(timer); };
  }, []);
  useEffect(() => { page.current?.scrollTo(0, 0); }, [tab]);

  const ui = useMemo(() => ({
    date,
    go: id => { setSheets([]); setTab(id); page.current?.scrollTo(0, 0); },
    open: (name, props = {}) => setSheets([{ name, props, key: Math.random() }]),
    stack: (name, props = {}) => setSheets(l => [...l, { name, props, key: Math.random() }]),
    toast: (text, run, label = t`Undo`) => setToast({ text, run, label, key: Math.random() }),
  }), [date]);

  useEffect(() => {
    if (hello?.code) ui.open('musicCode', hello);
    else if (hello) ui.toast(hello === 'connected' ? t`Spotify is connected` : t`Spotify didn't connect. Try again under Music.`);
  }, []);

  // A newer version arrived while the app was open.
  useEffect(() => {
    const sw = navigator.serviceWorker;
    if (isDemo() || !sw?.controller) return;
    const ready = () => ui.toast(t`A new version of Vorm is ready`, () => { flush(); location.reload(); }, t`Reload`);
    sw.addEventListener('controllerchange', ready);
    return () => sw.removeEventListener('controllerchange', ready);
  }, [ui]);

  const Screen = TABS[tab][1], setup = !s.ready || s.look, busy = sheets.length > 0;
  const toaster = toast && html`<${Toast} key=${toast.key} toast=${toast} onDone=${() => setToast(null)}/>`;
  return html`<${UI.Provider} value=${ui}>
    <div class="cap"/>
    ${setup ? html`<div class="full" inert=${busy}><${Banner} first=${!s.ready}/><${Setup}/></div><div class="dock">${!busy && toaster}</div>` : html`
    <main ref=${page} key=${tab} class=${`page ${tab}`} inert=${busy}><${Banner}/><${Screen}/></main>
    <div class="dock">${!busy && toaster}<${RestBar}/>
      <nav aria-label=${t`Main menu`}>${Object.entries(TABS).map(([id, [name]]) => html`<button key=${id} aria-current=${tab === id ? 'page' : null} onClick=${() => ui.go(id)}><${Icon} name=${id}/><span>${name()}</span>${id === 'train' && s.draft && html`<i class="live" aria-label=${t`In progress`}/>`}</button>`)}</nav>
    </div>`}
    ${sheets.map(x => html`<${SHEETS[x.name]} key=${x.key} ...${x.props} onClose=${() => setSheets(l => l.filter(y => y.key !== x.key))}/>`)}
    ${busy && toaster && html`<div class="over">${toaster}</div>`}
  <//>`;
}

// When the iPhone keyboard opens, shrink the app to the part you can still see, so buttons stay above it.
function followKeyboard(app) {
  const v = window.visualViewport;
  if (!v) return;
  const fit = () => {
    const open = innerHeight - v.height > 120 && v.scale === 1;
    app.classList.toggle('typing', open);
    Object.assign(app.style, open ? { height: `${v.height}px`, top: `${v.offsetTop}px`, bottom: 'auto' } : { height: '', top: '', bottom: '' });
  };
  v.addEventListener('resize', fit); v.addEventListener('scroll', fit); addEventListener('focusout', () => setTimeout(fit, 400));
}

// app.css asks iOS to stretch the app to the bottom of the screen. If it stays short anyway, the home bar is below the app too,
// so the menu doesn't have to keep room for it.
function reachBottom() {
  const fit = () => { const gap = screen.height - innerHeight, cap = document.querySelector('.cap')?.offsetHeight ?? 0; document.documentElement.classList.toggle('short', cap > 20 && innerHeight > innerWidth && gap > 20 && gap < 90); if (scrollY) scrollTo(0, 0); };
  addEventListener('resize', fit); fit(); setTimeout(fit, 1500);
}

const start = async () => {
  const framed = (() => { try { return window.top !== window.self; } catch { return true; } })();
  const ask = new URLSearchParams(location.search);
  const demo = framed || ask.has('demo') ? (await import('./demo.js')).demo(ask.get('demo')) : null;
  await load({ demo });
  const hello = demo ? null : await comeBack().catch(() => 'failed');
  const app = document.getElementById('app');
  render(html`<${App} hello=${hello}/>`, app);
  followKeyboard(app); reachBottom();
  if (!demo && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
};
start();
