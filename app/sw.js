/* Travel Itinerary Builder — service worker
   Caches the app shell so the planner opens offline.
   Bump CACHE_VERSION with every release. */
const CACHE_VERSION = 'tib-v3.20.0';   // replaced at build time from VERSION
const CACHE_PREFIX = 'tib-';            // only ever touch caches with this prefix
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  // libraries the app needs offline, pinned to the exact versions the page loads
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then(cache => cache.addAll(SHELL).catch(() => Promise.resolve()))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(k => k.indexOf(CACHE_PREFIX) === 0 && k !== CACHE_VERSION)   // ours only
          .map(k => caches.delete(k))
      ))
      /* Drop any API response cached by an earlier version of this worker. The
         cache is keyed by URL alone, so a response fetched for one account would
         otherwise be handed to the next person who signs in here. */
      .then(() => caches.open(CACHE_VERSION))
      .then(cache => cache.keys()
        .then(reqs => Promise.all(reqs
          .filter(r => new URL(r.url).pathname.indexOf('/api/') === 0)
          .map(r => cache.delete(r))))
        .catch(() => Promise.resolve()))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  /* Never cache API traffic. Those responses belong to whoever was signed in,
     and the cache is matched on the URL alone — no Authorization header — so a
     cached /api/trips or /api/auth/me would be served to the next account on
     this browser. Trips are kept in IndexedDB for offline use, so nothing here
     is needed to work without a network. */
  if (url.origin === self.location.origin && url.pathname.indexOf('/api/') === 0) return;

  // App navigation: network first, fall back to the cached shell (offline)
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE_VERSION).then(c => c.put('./index.html', copy)).catch(() => {});
        return res;
      }).catch(() => caches.match('./index.html').then(r => r || caches.match('./')))
    );
    return;
  }

  // Same-origin assets: cache first, refresh in the background
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then(cached => {
        const network = fetch(req).then(res => {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then(c => c.put(req, copy)).catch(() => {});
          return res;
        }).catch(() => cached);
        return cached || network;
      })
    );
    return;
  }

  // Third-party libraries (Chart.js, Leaflet, jsPDF): stale-while-revalidate
  event.respondWith(
    caches.match(req).then(cached => {
      const network = fetch(req).then(res => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => cached);
      return cached || network;
    })
  );
});
