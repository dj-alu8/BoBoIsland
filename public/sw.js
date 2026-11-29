// Offline cache. Online, every request goes to the network first, so an update is never mixed with old files;
// the copy kept here is only used when there is no connection. Asset URLs carry a version (?v=), and
// lookups match the exact URL first.
// The page registers sw.js?v=<build id>: every build is a new worker with its own cache, and activating it
// drops the caches of older builds.
const VERSION = `bubble-isle-${new URL(self.location.href).searchParams.get('v') ?? 'dev'}`;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(['./', 'index.html', 'manifest.webmanifest'])));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  event.respondWith(
    caches.open(VERSION).then(async (cache) => {
      try {
        const res = await fetch(req, { cache: 'no-cache' });
        if (res.ok) cache.put(req, res.clone());
        return res;
      } catch {
        // offline: the exact version if we have it, otherwise any copy of that file
        return (await cache.match(req)) || (await cache.match(req, { ignoreSearch: true })) || Response.error();
      }
    }),
  );
});
