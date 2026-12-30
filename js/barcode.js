// Reads the barcode on food packs (EAN-13, EAN-8 and UPC-A) from the camera. iPhones have no barcode reader for web pages, so this is our own.
import { html, useEffect, useRef, useState } from '../vendor/preact-htm.js';
import { t } from './i18n.js';
import { useUI, Sheet, tick, android } from './ui.js';

// How wide the four stripes of each digit are, in modules. The left half also uses them backwards.
const DIGITS = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112'].map(s => [...s].map(Number)), BACK = DIGITS.map(d => [...d].reverse());
// Which left digits are backwards tells the first digit of a 13-digit code.
const FIRST = ['000000', '001011', '001101', '001110', '010011', '011001', '011100', '010101', '010110', '011010'];

export function validCode(code) {
  const d = [...code].map(Number), last = d.pop();
  return /^(\d{8}|\d{12,13})$/.test(code) && (10 - d.reverse().reduce((n, x, i) => n + x * (i % 2 ? 1 : 3), 0) % 10) % 10 === last;
}

// Where one line of brightness values turns dark or light, to a fraction of a pixel. The first edge is always a turn to dark.
function edgesOf(line) {
  const n = line.length, w = Math.max(12, Math.round(n / 24)), out = [];
  let before = 1;
  for (let i = 0; i < n; i++) {
    let lo = 255, hi = 0;
    for (let k = Math.max(0, i - w); k < Math.min(n, i + w); k++) { const v = line[k]; if (v < lo) lo = v; if (v > hi) hi = v; }
    const now = hi - lo < 36 ? 1 : (line[i] - (hi + lo) / 2) || 0.01;
    if ((now < 0) !== (before < 0)) out.push(i - now / (now - before));
    before = now;
  }
  return out;
}

function digit(runs, at, both) {
  const w = runs.slice(at, at + 4), sum = w[0] + w[1] + w[2] + w[3];
  let best = null, off = 1.5;
  for (const [set, table] of [DIGITS, BACK].slice(0, both ? 2 : 1).entries()) table.forEach((p, d) => { const e = p.reduce((n, x, i) => n + Math.abs(x - w[i] * 7 / sum), 0); if (e < off) { off = e; best = { d, set, sum }; } });
  return best;
}

// One line of the picture as a code, or null.
export function readLine(line) {
  const edges = edgesOf(line), runs = edges.slice(1).map((x, i) => x - edges[i]);
  for (let i = 0; i + 42 < runs.length; i += 2) {
    const m = (runs[i] + runs[i + 1] + runs[i + 2]) / 3, even = k => Math.abs(runs[k] - m) < m * 0.6;
    if (m < 0.9 || !even(i) || !even(i + 1) || !even(i + 2) || (i > 0 && runs[i - 1] < m * 4)) continue;
    for (const half of [6, 4]) {
      if (i + 11 + half * 8 > runs.length) continue;
      let text = '', sets = '', good = true;
      for (let k = 0; k < half * 2 && good; k++) {
        const x = digit(runs, i + 3 + k * 4 + (k < half ? 0 : 5), k < half && half === 6);
        if (!x || Math.abs(x.sum / 7 - m) > m * 0.4) good = false; else { text += x.d; if (k < half) sets += x.set; }
      }
      const code = !good ? '' : half === 4 ? text : FIRST.includes(sets) ? FIRST.indexOf(sets) + text : '';
      if (code && validCode(code)) return code;
    }
  }
  return null;
}

// Tries lines across the picture and down it, both ways round. picture: { data, width, height } as from a canvas.
export function readPicture({ data, width, height }) {
  const grey = (x, y) => { const i = (y * width + x) * 4; return data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11; };
  const lines = [];
  for (let k = 1; k < 14; k++) {
    const y = Math.round(height * k / 14), x = Math.round(width * k / 14);
    lines.push(Float32Array.from({ length: width }, (_, i) => (grey(i, y) + grey(i, Math.min(height - 1, y + 1))) / 2), Float32Array.from({ length: height }, (_, i) => grey(x, i)));
  }
  for (const line of lines) { const code = readLine(line) ?? readLine(line.reverse()); if (code) return code; }
  return null;
}

export function ScanSheet({ onCode, onClose }) {
  const ui = useUI(), video = useRef(null), [problem, setProblem] = useState('');
  const done = code => { onClose(); onCode(code); };
  useEffect(() => {
    let stream = null, timer = null, gone = false, seen = null;
    const canvas = document.createElement('canvas'), pen = canvas.getContext('2d', { willReadFrequently: true });
    const look = () => {
      const v = video.current;
      if (v?.videoWidth) {
        // Only what the frame on screen shows, which is a wide strip from the middle.
        const w = Math.round(v.videoWidth * 0.86), h = Math.round(Math.min(v.videoHeight * 0.5, w * 0.7));
        canvas.width = Math.min(1100, w); canvas.height = Math.round(canvas.width * h / w);
        pen.drawImage(v, (v.videoWidth - w) / 2, (v.videoHeight - h) / 2, w, h, 0, 0, canvas.width, canvas.height);
        const code = readPicture(pen.getImageData(0, 0, canvas.width, canvas.height));
        // The same code twice in a row, so a blurred picture can't bring up the wrong food.
        if (code && code === seen) { tick(); done(code); return; }
        if (code) seen = code;
      }
      timer = setTimeout(look, 90);
    };
    (navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } }) ?? Promise.reject(new Error('none'))).then(async s => {
      if (gone) { s.getTracks().forEach(x => x.stop()); return; }
      stream = s; video.current.srcObject = s;
      await video.current.play().catch(() => {});
      look();
    }).catch(e => !gone && setProblem(e.name === 'NotAllowedError' ? (android ? t`Vorm isn't allowed to use the camera. Allow it in your browser's settings, or type the number.` : t`Vorm isn't allowed to use the camera. Allow it in your iPhone's settings under Safari, or type the number.`) : t`The camera didn't start. Type the number under the barcode instead.`));
    return () => { gone = true; clearTimeout(timer); stream?.getTracks().forEach(x => x.stop()); };
  }, []);
  return html`<${Sheet} title=${t`Scan a barcode`} onClose=${onClose}>
    ${problem ? html`<p class="empty">${problem}</p>` : html`<div class="camera"><video ref=${video} playsinline muted aria-label=${t`Camera picture`}/><i/></div><p class="note mid">${t`Hold the barcode inside the frame, about 15 cm from the camera.`}</p>`}
    <button class="btn quiet" onClick=${() => ui.stack('number', { title: t`Number under the barcode`, value: null, unit: '', whole: true, long: true, max: 1e14, save: t`Look it up`, onSave: (n, text) => done(text) })}>${t`Type the number`}</button>
  <//>`;
}
