// Service worker minimal : cache la coquille de l'app pour l'installation PWA
const CACHE = 'amc-v1';
const BASE = '/AMC/';
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([BASE, BASE + 'index.html'])));
  self.skipWaiting();
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(
    caches.match(e.request).then((cache) => cache || fetch(e.request))
  );
});
