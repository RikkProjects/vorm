// Keeps the whole app on the phone so it opens without internet.
// Changed any file? Raise VERSION, or phones keep the old copy.
const VERSION = 11;
const CACHE = `vorm-${VERSION}`;
const FILES = [
  './', 'index.html', 'app.css', 'manifest.webmanifest',
  'js/app.js', 'js/art.js', 'js/bar.js', 'js/bar-parts.js', 'js/barcode.js', 'js/body.js', 'js/coach.js', 'js/colours.js', 'js/days.js', 'js/demo.js', 'js/diet.js', 'js/eat.js', 'js/exercises.js', 'js/food.js', 'js/foods.js', 'js/gear.js',
  'js/graphics.js', 'js/health.js', 'js/i18n.js', 'js/icons.js', 'js/install.js', 'js/lift.js', 'js/loads.js', 'js/logic.js', 'js/music.js', 'js/pace.js', 'js/packs.js', 'js/planedit.js', 'js/planinfo.js', 'js/profile.js', 'js/progress.js',
  'js/setup.js', 'js/slots.js', 'js/sound.js', 'js/store.js', 'js/strength.js', 'js/summary.js', 'js/today.js', 'js/train.js', 'js/ui.js', 'js/upgrade.js', 'js/why.js', 'js/wishes.js', 'js/lang/en.js', 'js/lang/et.js', 'js/lang/ru.js',
  'vendor/preact-htm.js', 'fonts/archivo-latin.woff2', 'fonts/archivo-latin-ext.woff2', 'fonts/golos-cyrillic.woff2',
  'img/steel.webp', 'img/bumper-light.webp', 'img/bumper-shine.webp', 'img/small-light.webp', 'img/small-shine.webp', 'img/iron-light.webp', 'img/iron-shine.webp',
  'img/gear/abductor.webp', 'img/gear/bands.webp', 'img/gear/barbell.webp', 'img/gear/bench.webp', 'img/gear/bike.webp', 'img/gear/cable.webp', 'img/gear/calfm.webp', 'img/gear/chestm.webp', 'img/gear/dipbars.webp',
  'img/gear/dumbbells.webp', 'img/gear/ezbar.webp', 'img/gear/gym.webp', 'img/gear/hyper.webp', 'img/gear/incline.webp', 'img/gear/legcurl.webp', 'img/gear/legext.webp', 'img/gear/legpress.webp',
  'img/gear/none.webp', 'img/gear/pullup.webp', 'img/gear/pushboard.webp', 'img/gear/rack.webp', 'img/gear/rower.webp', 'img/gear/smith.webp', 'img/gear/treadmill.webp',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('vorm-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // Videos are asked for in pieces, which only the server can give.
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('.mp4')) return;
  const wanted = e.request.mode === 'navigate' ? 'index.html' : e.request;
  e.respondWith(caches.open(CACHE).then(c => c.match(wanted, { ignoreSearch: true })).then(hit => hit || fetch(e.request)));
});
