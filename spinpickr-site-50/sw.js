const CACHE = 'spinpickr-v3-20261229';
const CORE = ['/style.css', '/wheel.css', '/site.js', '/wheel.js', '/tools.js', '/search-data.js', '/icon-192.png', '/icon-512.png'];
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // Network-first for HTML/navigation so updates and rollbacks apply immediately.
  if (req.mode === 'navigate' || req.headers.get('accept')?.includes('text/html')) {
    event.respondWith(fetch(req).then((res) => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(async () => (await caches.match(req)) || (await caches.match('/')) || new Response('<!doctype html><meta charset="utf-8"><title>Offline · SpinPickr</title><body style="font-family:sans-serif;padding:32px"><h1>You are offline</h1><p>Reconnect once to load this wheel page, or open a previously visited SpinPickr page from your browser history.</p><p><a href="/">Try home</a></p>')));
    return;
  }
  event.respondWith(caches.match(req).then((cached) => cached || fetch(req).then((res) => {
    if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  })));
});
