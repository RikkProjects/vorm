// Putting Vorm on the Home Screen: the hint before the first question, and the short video behind its question mark.
import { html, useEffect, useRef, useState } from '../vendor/preact-htm.js';
import { language, t } from './i18n.js';
import { isDemo } from './store.js';
import { useUI, Sheet, android } from './ui.js';

// True on an iPhone when the page is open in a browser instead of from its Home Screen icon. The two keep separate data, so on the
// very first screen it has to say so before anyone answers a question. Android keeps the data together, so there it is only a tip.
const inSafari = 'standalone' in navigator && !navigator.standalone, inChrome = android && !matchMedia('(display-mode: standalone)').matches;

export function Banner({ first }) {
  const ui = useUI();
  if (isDemo()) return html`<p class="demo">${t`This is a preview with sample data. Nothing you do here is saved.`}</p>`;
  if (inSafari) return html`<button class=${`demo hint${first ? ' first' : ''}`} onClick=${() => ui.open('install')}><span>${first ? t`Do this first: add Vorm to your Home Screen and open it from there. What you enter here doesn't come along.` : t`Vorm isn't on your Home Screen yet. Add it and use it from there. Safari keeps its own separate data.`}</span><span class="sr">${t`Show me how`}</span><i aria-hidden="true">?</i></button>`;
  return inChrome && first && html`<p class="demo first">${t`To use Vorm like any other app, open the browser menu, tap Install and create shortcut, then Install.`}</p>`;
}

// One video for each language, without sound. It is not part of the offline copy: whoever needs it is online anyway.
export function InstallSheet({ onClose }) {
  const video = useRef(null), [gone, setGone] = useState(false), at = end => new URL(`../video/install-${language()}.${end}`, import.meta.url).href;
  useEffect(() => { video.current?.play().catch(() => {}); }, []);
  return html`<${Sheet} title=${t`Add Vorm to your Home Screen`} tall read onClose=${onClose}>
    ${!gone && html`<video class="clip" ref=${video} src=${at('mp4')} poster=${at('jpg')} width="360" height="640" muted autoplay loop playsinline controls preload="auto" aria-label=${t`The steps below as a video, without sound`} onError=${() => setGone(true)}/>`}
    <ol class="how">
      <li>${t`Open this page in Safari. Tap the three lines next to the address, then Share.`}<small>${t`On iOS 26 it's the three dots on the right. If you already see Share, just tap it.`}</small></li>
      <li>${t`Tap View More, then Add to Home Screen.`}</li>
      <li>${t`Leave Open as Web App on and tap Add.`}</li>
      <li>${t`Open Vorm from your Home Screen and create your plan there.`}</li>
    </ol>
  <//>`;
}
