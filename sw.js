/* 360° Smart Campus Navigation — Offline-First Service Worker
 * Pre-caches Parent (2D), Student (3D), Voice Agent, Section Finder, and full 326-room catalog
 * so both Parent and Student portals work with ZERO internet connectivity after first visit.
 */
const CACHE_NAME = 'viit-smart-campus-v3';
const PRECACHE_URLS = [
  './',
  './index.html',
  './favicon.svg',
  './icons.svg',
  './campus-catalog.js',
  './sections-data.js',
  './section-finder.js',
  './voice-agent.js',
  './campus-2d/index.html',
  './campus-2d/styles.css',
  './campus-2d/campus-data.js',
  './campus-2d/app.js',
  './campus-3d/index.html',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Never cache API mutations or backend JSON endpoints
  if (url.pathname.startsWith('/api/')) return;
  // Only handle same-origin static assets (fonts/CDN degrade gracefully offline)
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      const fetchPromise = fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached || (req.mode === 'navigate' ? caches.match('./index.html') : undefined));

      // Prefer network for HTML so updates propagate quickly, cache fallback when offline
      if (req.mode === 'navigate' || url.pathname.endsWith('.html')) {
        return fetchPromise.then((res) => res || cached);
      }
      return cached || fetchPromise;
    })
  );
});
