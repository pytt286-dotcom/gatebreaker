// Service worker: makes the app open instantly and work offline, and shows notifications.
//
// Speed: every file of the app is stored on the phone when a version is installed, and the
// app opens straight from that copy (no waiting for the internet, which is slow or patchy in
// many gyms). The Firebase code from gstatic is stored too (its address includes the
// version, so it never changes).
// Updates: each deploy stamps a new CACHE name into this file, so the phone sees a new
// service worker on the next open, downloads the whole new version in the background and
// switches over; the page then reloads itself once (see watchUpdates in app.js).
const CACHE = 'pt-system-v1';
const EXT = 'pt-ext-v1'; // pinned third-party files (Firebase SDK); kept across deploys
const SHELL = [
  'index.html', 'styles.css', 'manifest.webmanifest',
  'js/app.js', 'js/calc.js', 'js/chartmath.js', 'js/coach.js', 'js/config.js', 'js/data.js', 'js/foods.js', 'js/guide.js', 'js/looks.js',
  'js/state.js', 'js/theme.js', 'js/theme-boot.js', 'js/ui.js', 'js/views.js', 'js/store/demo.js', 'js/store/firebase.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/badge-96.png',
  'fonts/barlow-400-latin.woff2', 'fonts/barlow-500-latin.woff2', 'fonts/barlow-600-latin.woff2',
  'fonts/barlow-400-latin-ext.woff2', 'fonts/barlow-500-latin-ext.woff2', 'fonts/barlow-600-latin-ext.woff2',
  'fonts/chakrapetch-500-latin.woff2', 'fonts/chakrapetch-600-latin.woff2', 'fonts/chakrapetch-700-latin.woff2',
  'fonts/chakrapetch-500-latin-ext.woff2', 'fonts/chakrapetch-600-latin-ext.woff2', 'fonts/chakrapetch-700-latin-ext.woff2',
  'fonts/chakrapetch-500-thai.woff2', 'fonts/chakrapetch-600-thai.woff2', 'fonts/chakrapetch-700-thai.woff2',
];
const SDK = /^https:\/\/www\.gstatic\.com\/firebasejs\/\d+\.\d+\.\d+\//;

// Install = download the complete new version (bypassing the browser cache). If anything
// fails (no signal), the install fails and the phone keeps the working version it has.
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== EXT).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
const fromNet = (req, cacheName) => fetch(req).then((res) => {
  if (res.ok && (res.type === 'basic' || res.type === 'cors')) { const copy = res.clone(); caches.open(cacheName).then((c) => c.put(req, copy)).catch(() => {}); }
  return res;
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    const scope = new URL(self.registration.scope).pathname;
    const rel = url.pathname.startsWith(scope) ? url.pathname.slice(scope.length) : null;
    if (rel === null || rel === 'sw.js') return;
    if (req.mode === 'navigate') {
      if (rel !== '' && rel !== 'index.html') return; // only the app itself opens from storage
      e.respondWith(caches.match('index.html', { cacheName: CACHE }).then((r) => r || fromNet(req, CACHE)).catch(() => fetch(req)));
      return;
    }
    // ?v=… on file links is only for browsers without this service worker
    e.respondWith(caches.match(req, { cacheName: CACHE, ignoreSearch: true }).then((r) => r || fromNet(req, CACHE)));
    return;
  }
  if (SDK.test(req.url)) e.respondWith(caches.match(req, { cacheName: EXT }).then((r) => r || fromNet(req, EXT)));
});
// Push notifications sent while the app is closed (by the notifier job, via Firebase Cloud Messaging).
// Every push must show a notification (iPhone stops delivering pushes to apps that don't).
self.addEventListener('push', (e) => {
  let j = {};
  try { j = e.data ? e.data.json() : {}; } catch (err) { j = { data: { body: e.data && e.data.text() } }; }
  const d = j.data || {}, n = j.notification || {};
  const title = String(n.title || d.title || 'Gatebreaker').slice(0, 80);
  const opts = { body: String(n.body || d.body || '').slice(0, 300), tag: String(d.tag || 'gb'), renotify: true, icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', data: { url: String(d.url || './') } };
  e.waitUntil(self.registration.showNotification(title, opts));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const raw = (e.notification.data && e.notification.data.url) || './';
  const hash = /^#[a-z0-9/_-]*$/i.test(raw) ? raw : ''; // only in-app links
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ws) => {
    for (const w of ws) if ('focus' in w) { if (hash && 'navigate' in w) w.navigate('./' + hash).catch(() => {}); return w.focus(); }
    return self.clients.openWindow('./' + hash);
  }));
});
