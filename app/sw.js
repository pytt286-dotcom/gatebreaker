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
  'js/i18n.js', 'js/foods-th.js', 'js/lang/th.js', 'js/lang/th-guide.js', 'js/lang/th-train.js', // 1.10: English / Thai (+ 1.11 training)
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/badge-96.png',
  'fonts/barlow-400-latin.woff2', 'fonts/barlow-500-latin.woff2', 'fonts/barlow-600-latin.woff2',
  'fonts/barlow-400-latin-ext.woff2', 'fonts/barlow-500-latin-ext.woff2', 'fonts/barlow-600-latin-ext.woff2',
  'fonts/chakrapetch-500-latin.woff2', 'fonts/chakrapetch-600-latin.woff2', 'fonts/chakrapetch-700-latin.woff2',
  'fonts/chakrapetch-500-latin-ext.woff2', 'fonts/chakrapetch-600-latin-ext.woff2', 'fonts/chakrapetch-700-latin-ext.woff2',
  'fonts/chakrapetch-500-thai.woff2', 'fonts/chakrapetch-600-thai.woff2', 'fonts/chakrapetch-700-thai.woff2',
  'fonts/plexthailooped-400-thai.woff2', 'fonts/plexthailooped-500-thai.woff2', 'fonts/plexthailooped-600-thai.woff2',
  // Appearance art (1.8): rendered by tools/looks-render.mjs from public-domain artwork
  'img/looks/bar-runes.webp', 'img/looks/bg-circle.webp', 'img/looks/bg-citadel.webp', 'img/looks/bg-runes.webp', 'img/looks/bg-wyrm.webp',
  'img/looks/fx-ring.webp', 'img/looks/fx-bolt.webp', 'img/looks/fx-spark.webp',
  'img/looks/em-crown.webp', 'img/looks/em-dragon.webp', 'img/looks/em-laurel.webp', 'img/looks/em-seal.webp', 'img/looks/em-wings.webp',
  'img/looks/f-blade-bl.webp', 'img/looks/f-blade-br.webp', 'img/looks/f-blade-tl.webp', 'img/looks/f-blade-tr.webp', 'img/looks/f-crest-bc.webp',
  'img/looks/f-crest-bl.webp', 'img/looks/f-crest-br.webp', 'img/looks/f-crest-tc.webp', 'img/looks/f-crest-tl.webp', 'img/looks/f-crest-tr.webp',
  'img/looks/f-dragon-bl.webp', 'img/looks/f-dragon-br.webp', 'img/looks/f-dragon-tl.webp', 'img/looks/f-dragon-tr.webp', 'img/looks/f-knot-bc.webp',
  'img/looks/f-knot-bl.webp', 'img/looks/f-knot-br.webp', 'img/looks/f-knot-tc.webp', 'img/looks/f-knot-tl.webp', 'img/looks/f-knot-tr.webp',
  'img/looks/f-royal-br.webp', 'img/looks/f-royal-tl.webp', 'img/looks/f-thorn-bl.webp', 'img/looks/f-thorn-br.webp', 'img/looks/f-thorn-tl.webp',
  'img/looks/f-thorn-tr.webp', 'img/looks/f-vine-bl.webp', 'img/looks/f-vine-br.webp', 'img/looks/f-vine-tl.webp', 'img/looks/f-vine-tr.webp',
  'img/looks/fx-circle.webp', 'img/looks/fx-dragon.webp', 'img/looks/nm-flourish.webp', 'img/looks/ring-ornate.webp', 'img/looks/ring-runic.webp',
  'img/looks/ring-wyrm.webp',
  'js/exercises.js', 'js/strength.js', 'js/programs.js', 'js/bodymap.js', 'js/train.js', 'js/avatar.js', 'js/foods-micro.js', // 1.11: training, profile pictures, more nutrients
  // 1.11 classical art (public domain, CC0 museum open access) for plans, strength tiers and Hunter ranks
  'img/art/plan-fb-f.webp', 'img/art/plan-fb-m.webp', 'img/art/plan-hyb-f.webp', 'img/art/plan-hyb-m.webp',
  'img/art/plan-ppl-f.webp', 'img/art/plan-ppl-m.webp', 'img/art/plan-ul-f.webp', 'img/art/plan-ul-m.webp',
  'img/art/rank-A-f.webp', 'img/art/rank-A-m.webp', 'img/art/rank-B-f.webp', 'img/art/rank-B-m.webp',
  'img/art/rank-C-f.webp', 'img/art/rank-C-m.webp', 'img/art/rank-D-f.webp', 'img/art/rank-D-m.webp',
  'img/art/rank-E-f.webp', 'img/art/rank-E-m.webp', 'img/art/rank-N-f.webp', 'img/art/rank-N-m.webp',
  'img/art/rank-S-f.webp', 'img/art/rank-S-m.webp', 'img/art/tier-demigod-f.webp', 'img/art/tier-demigod-m.webp',
  'img/art/tier-hero-f.webp', 'img/art/tier-hero-m.webp', 'img/art/tier-immortal-f.webp', 'img/art/tier-immortal-m.webp',
  'img/art/tier-knight-f.webp', 'img/art/tier-knight-m.webp', 'img/art/tier-legend-f.webp', 'img/art/tier-legend-m.webp',
  'img/art/tier-mortal-f.webp', 'img/art/tier-mortal-m.webp', 'img/art/tier-warrior-f.webp', 'img/art/tier-warrior-m.webp',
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
