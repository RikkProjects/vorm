// Keeps the whole app on the phone so it opens without internet.
// Changed any file? Raise VERSION, or phones keep the old copy.
const VERSION = 2;
const CACHE = `vorm-${VERSION}`;
const FILES = [
  './', 'index.html', 'app.css', 'manifest.webmanifest',
  'js/app.js', 'js/art.js', 'js/body.js', 'js/demo.js', 'js/food.js', 'js/foods.js', 'js/graphics.js', 'js/icons.js', 'js/lift.js', 'js/logic.js', 'js/plan.js',
  'js/progress.js', 'js/settings.js', 'js/store.js', 'js/today.js', 'js/train.js', 'js/ui.js',
  'vendor/preact-htm.js', 'fonts/archivo-latin.woff2', 'fonts/archivo-latin-ext.woff2',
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
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const wanted = e.request.mode === 'navigate' ? 'index.html' : e.request;
  e.respondWith(caches.open(CACHE).then(c => c.match(wanted, { ignoreSearch: true })).then(hit => hit || fetch(e.request)));
});
