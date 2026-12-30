// Small drawings of the equipment, 64 x 44. f: filled body, s: lines, w: thick weights.
import { html } from '../vendor/preact-htm.js';

const D = {
  barbell: { w: 'M12 9v26M52 9v26', f: '', s: 'M3 22h58M16.5 13v18M47.5 13v18' },
  ezbar: { w: 'M10 13v18M54 13v18', f: '', s: 'M3 22h14l5-4 5 8 5-8 5 8 5-8 5 4h14' },
  rack: { w: 'M12 9v8M52 9v8', f: '', s: 'M18 41V4M46 41V4M18 6h28M12 41h12M40 41h12M6 13h52M18 28h7M46 28h-7' },
  smith: { w: 'M10 17v14M54 17v14', f: '', s: 'M17 41V4M21 41V4M43 41V4M47 41V4M14 4h36M12 41h14M38 41h14M5 24h54' },
  bench: { w: '', f: 'M7 16h50a3 3 0 0 1 0 7H7a3 3 0 0 1 0-7z', s: 'M14 23v14M50 23v14M8 37h12M44 37h12' },
  incline: { w: '', f: 'M31 26h27a3 3 0 0 1 0 6H30zM10 7.5a3 3 0 0 1 5-2.5l19 21-4.5 5z', s: 'M20 20v18M50 32v6M12 38h46M29 31l-9 7' },
  pullup: { w: '', f: 'M20 6h6v6h-6zM38 6h6v6h-6z', s: 'M5 9h54M9 9v32M55 9v32M4 41h10M50 41h10' },
  dipbars: { w: '', f: '', s: 'M6 14h34M24 24h34M10 14v26M36 14v26M28 24v16M54 24v16M6 40h52' },
  pushboard: { w: 'M14 17v8M26 15v8M38 15v8M50 17v8', f: 'M7 26h50l4 9H3z', s: 'M11 17h6M23 15h6M35 15h6M47 17h6' },
  dumbbells: { w: 'M13 10v24M51 10v24', f: '', s: 'M20 14v16M44 14v16M20 22h24' },
  cable: { w: '', f: 'M9 22h14v18H9z', s: 'M6 41V4h30M26 41V4M4 41h26M9 27h14M9 32h14M36 4a3.5 3.5 0 1 0 .1 0M39.5 8v16M33 26h13M39.5 24v2M16 4v18' },
  bands: { w: '', f: '', s: 'M18 8c-8 0-12 6-12 14s4 14 12 14c10 0 18-28 28-28 8 0 12 6 12 14s-4 14-12 14c-10 0-18-28-28-28z' },
  legpress: { w: 'M49 6v14', f: 'M5 23a3 3 0 0 1 5-2.5l15 13-4 5L6 27zM37 9l12 13-4 4L33 13z', s: 'M21 38h38M27 36l22-20M55 38V13' },
  legext: { w: '', f: 'M10 6h6v18h-6zM10 22h27v6H10zM44 31a4 4 0 1 0 .1 0', s: 'M14 28v12M34 28v12M8 40h32M37 25l7 7' },
  legcurl: { w: '', f: 'M5 21h36v6H5zM52 11a4 4 0 1 0 .1 0', s: 'M11 27v13M36 27v13M6 40h36M41 24h5l5-7' },
  chestm: { w: '', f: 'M12 6h6v20h-6zM12 24h20v6H12z', s: 'M15 30v10M29 30v10M8 40h48M52 40V8M52 12H34M34 9v7M52 19H34M34 16v7' },
  calfm: { w: '', f: 'M22 12h8v5h-8zM40 12h8v5h-8zM18 34h26v7H18z', s: 'M10 41V6h48M14 41H6M30 14h10M35 6v8' },
  hyper: { w: '', f: 'M29 8l12 9-4 6-12-9zM12 29a4 4 0 1 0 .1 0', s: 'M14 31l17-13M38 22v18M8 40h42M14 37v3' },
  treadmill: { w: '', f: 'M6 34h44l4 6H6z', s: 'M48 34l6-26M45 8h12M10 34h36' },
  bike: { w: '', f: 'M14 18h12v4H14z', s: 'M20 22l4 12M46 10l-6 24M42 10h9M24 34h16M8 41h46M32 26a8 8 0 1 0 .1 0M22 34l-6 7M42 34l6 7' },
  rower: { w: '', f: 'M24 25h12v4H24z', s: 'M4 33h56M52 33V20M46 20a7 7 0 1 0 .1 0M46 27H30M8 33v7M54 33v7M4 40h8M50 40h8' },
  gym: { w: 'M12 9v26M52 9v26', f: 'M22 30h20v5H22z', s: 'M3 15h58M26 35v6M38 35v6M20 41h24' },
  none: { w: '', f: 'M32 4a4.5 4.5 0 1 0 .1 0', s: 'M32 13v14M20 9l12 7 12-7M32 27l-9 14M32 27l9 14' },
};
export const GearArt = ({ name }) => { const d = D[name]; return html`<svg class="gear" viewBox="0 0 64 44" aria-hidden="true">${d.f && html`<path class="gf" d=${d.f}/>`}<path class="gs" d=${d.s}/>${d.w && html`<path class="gw" d=${d.w}/>`}</svg>`; };
