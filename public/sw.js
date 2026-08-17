// Minimal service worker. Its only job is to satisfy the installability requirement browsers
// impose before firing `beforeinstallprompt` — it does not cache or intercept anything, so the
// app always gets a fresh network response and there is no offline behavior to keep in sync.
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', () => {
  // Intentionally unhandled: falls through to the network for every request.
});
