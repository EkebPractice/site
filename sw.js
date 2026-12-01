// Service worker «Практика ЕКЕВ»
// Страница и свои файлы: сначала сеть, при отсутствии интернета — копия из кэша.
// Библиотеки с CDN: из кэша, обновляются в фоне.
// Firebase (данные, вход), карта и проверка версии сайта — всегда напрямую, не кэшируются.
const CACHE = 'ekeb-v1';
const CORE = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
const LIB_HOSTS = ['unpkg.com', 'cdnjs.cloudflare.com', 'www.gstatic.com', 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function store(req, res) {
  if (res && (res.ok || res.type === 'opaque')) {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
  }
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.search.indexOf('nocache=') !== -1) return; // проверка версии сайта

  const sameOrigin = url.origin === self.location.origin;
  const isLib = LIB_HOSTS.indexOf(url.hostname) !== -1;
  if (!sameOrigin && !isLib) return; // Firestore, Auth, плитки карты — напрямую

  if (sameOrigin) {
    e.respondWith(
      fetch(req).then((res) => store(req, res)).catch(() =>
        caches.match(req).then((r) => r || (req.mode === 'navigate' ? caches.match('./') : Response.error()))
      )
    );
    return;
  }

  e.respondWith(
    caches.match(req).then((cached) => {
      const net = fetch(req).then((res) => store(req, res)).catch(() => cached);
      return cached || net;
    })
  );
});
