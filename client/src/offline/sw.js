/*
 * Keeps the app's own files on the device, so it opens without a connection.
 * It never touches the API: nothing personal and no login ends up in its cache.
 * With a connection pages always come from the server, so a new version (or
 * going back to an old one) arrives as if this file didn't exist.
 */
const FILES = __FILES__;
const CACHE = `taskflow-app-${__VERSION__}`;
const NOT_PAGES = /^\/(api|uploads|wake)\//;
const PATIENCE_MS = 6000;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter((k) => k.startsWith('taskflow-app-') && k !== CACHE);
    await Promise.all(old.map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

async function page(request) {
  const kept = () => caches.match('/index.html', { cacheName: CACHE });
  const slow = new Promise((resolve) => { setTimeout(resolve, PATIENCE_MS); });
  try { return (await Promise.race([fetch(request), slow])) ?? (await kept()) ?? (await fetch(request)); } catch { return (await kept()) ?? Response.error(); }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== 'GET' || origin !== self.location.origin || NOT_PAGES.test(pathname)) return;
  if (request.mode === 'navigate') event.respondWith(page(request));
  else if (FILES.includes(pathname) && pathname !== '/index.html') event.respondWith(caches.match(pathname, { cacheName: CACHE }).then((kept) => kept ?? fetch(request)));
});
