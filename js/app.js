import { html, render, useEffect, useMemo, useRef, useState } from '../vendor/preact-htm.js';
import { load, flush, today, keepStorage, isDemo, useStore } from './store.js';
import { UI, Toast, NumberSheet } from './ui.js';
import { Icon, Defs } from './graphics.js';
import { Today } from './today.js';
import { Train, FinishSheet, LibrarySheet, RestBar } from './train.js';
import { LoadSheet, DialSheet, LiftSheet, NoteSheet } from './lift.js';
import { Food, AddFoodSheet, AmountSheet, NewFoodSheet, QuickAddSheet } from './food.js';
import { Progress, HistorySheet, WeighinsSheet, TextSheet } from './progress.js';
import { SettingsSheet, DialEditSheet } from './settings.js';

const TABS = [['today', 'Today', Today], ['train', 'Workout', Train], ['food', 'Food', Food], ['progress', 'Progress', Progress]];
const SHEETS = {
  number: NumberSheet, finish: FinishSheet, load: LoadSheet, dial: DialSheet, lift: LiftSheet, note: NoteSheet, library: LibrarySheet,
  addFood: AddFoodSheet, amount: AmountSheet, newFood: NewFoodSheet, quickAdd: QuickAddSheet,
  history: HistorySheet, weighins: WeighinsSheet, settings: SettingsSheet, dialEdit: DialEditSheet, text: TextSheet,
};

// True on an iPhone when the page is open in Safari instead of from its Home Screen icon.
const inSafari = 'standalone' in navigator && !navigator.standalone;

function App() {
  const s = useStore();
  const [tab, setTab] = useState('today');
  const [sheets, setSheets] = useState([]);           // last one is on top
  const [toast, setToast] = useState(null);
  const [date, setDate] = useState(today());
  const page = useRef(null);

  useEffect(() => { document.documentElement.dataset.theme = s.settings.theme; }, [s.settings.theme]);
  useEffect(() => {
    const check = () => { if (document.hidden) flush(); else setDate(today()); };
    document.addEventListener('visibilitychange', check);
    addEventListener('pagehide', flush);
    const t = setInterval(check, 60000);
    addEventListener('pointerdown', keepStorage, { once: true });
    return () => { document.removeEventListener('visibilitychange', check); removeEventListener('pagehide', flush); clearInterval(t); };
  }, []);
  useEffect(() => { page.current?.scrollTo(0, 0); }, [tab]);

  const ui = useMemo(() => ({
    date,
    go: t => { setSheets([]); setTab(t); page.current?.scrollTo(0, 0); },
    open: (name, props = {}) => setSheets([{ name, props, key: Math.random() }]),
    stack: (name, props = {}) => setSheets(l => [...l, { name, props, key: Math.random() }]),
    toast: (text, run, label = 'Undo') => setToast({ text, run, label, key: Math.random() }),
  }), [date]);

  // A newer version arrived while the app was open.
  useEffect(() => {
    const sw = navigator.serviceWorker;
    if (isDemo() || !sw?.controller) return;
    const ready = () => ui.toast('Vorm was updated', () => { flush(); location.reload(); }, 'Reload');
    sw.addEventListener('controllerchange', ready);
    return () => sw.removeEventListener('controllerchange', ready);
  }, [ui]);

  const Screen = TABS.find(t => t[0] === tab)[2];
  return html`<${UI.Provider} value=${ui}>
    <${Defs}/>
    <div class="cap"/>
    <main ref=${page} key=${tab} class=${`page ${tab}`} inert=${sheets.length > 0}>
      ${isDemo() ? html`<p class="demo">Preview with sample data. Nothing you tap here is saved.</p>` : inSafari && html`<p class="demo">Not installed yet: tap Share, then Add to Home Screen. Log everything in that app, because Safari keeps its own separate copy.</p>`}
      <${Screen}/></main>
    <div class="dock">
      ${toast && html`<${Toast} key=${toast.key} toast=${toast} onDone=${() => setToast(null)}/>`}
      <${RestBar}/>
      <nav aria-label="Main">${TABS.map(([id, name]) => html`<button key=${id} aria-current=${tab === id ? 'page' : null} onClick=${() => ui.go(id)}><${Icon} name=${id}/><span>${name}</span>${id === 'train' && s.draft && html`<i class="live" aria-label="in progress"/>`}</button>`)}</nav>
    </div>
    ${sheets.map(x => html`<${SHEETS[x.name]} key=${x.key} ...${x.props} onClose=${() => setSheets(l => l.filter(y => y.key !== x.key))}/>`)}
  <//>`;
}

// When the iPhone keyboard opens, shrink the app to the part you can still see, so buttons stay above it.
function followKeyboard(app) {
  const v = window.visualViewport;
  if (!v) return;
  const fit = () => {
    const open = innerHeight - v.height > 120 && v.scale === 1;
    Object.assign(app.style, open ? { height: `${v.height}px`, top: `${v.offsetTop}px`, bottom: 'auto' } : { height: '', top: '', bottom: '' });
  };
  v.addEventListener('resize', fit); v.addEventListener('scroll', fit);
}

const start = async () => {
  const framed = (() => { try { return window.top !== window.self; } catch { return true; } })();
  const ask = new URLSearchParams(location.search);
  const demo = framed || ask.has('demo') ? (await import('./demo.js')).demo(ask.get('demo')) : null;
  await load({ demo });
  const app = document.getElementById('app');
  render(html`<${App}/>`, app);
  followKeyboard(app);
  if (!demo && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
};
start();
