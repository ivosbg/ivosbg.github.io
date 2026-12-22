'use strict';

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL('./', self.registration.scope).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if ('focus' in client) {
        await client.focus();
        return;
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow(target);
  })());
});

/* Offline: always try the network first, fall back to the last saved copy. */
const CACHE = 'sofia-motion-offline-v1';
const keyFor = (url) => (url.origin === self.location.origin ? url.origin + url.pathname : url.href);

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => Promise.allSettled(
    ['./', './data/stops.json', './data/planner.json'].map((path) => cache.add(path)),
  )));
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  const wanted = url.origin === self.location.origin || url.hostname === 'unpkg.com' || url.hostname.startsWith('fonts.');
  if (event.request.method !== 'GET' || !wanted) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(event.request);
      if (response.ok) cache.put(keyFor(url), response.clone()).catch(() => {});
      return response;
    } catch (error) {
      const saved = await cache.match(keyFor(url));
      if (saved) return saved;
      throw error;
    }
  })());
});
