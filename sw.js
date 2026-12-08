const CACHE = 'domna-offline-v5';
const CORE = [
  './', './index.html', './styles.css', './app.js', './manifest.webmanifest',
  './cloud-sync.mjs', './firebase-cloud.mjs', './firebase-store.mjs',
  './assets/icon.svg', './assets/icon-192.png', './assets/icon-512.png',
];
const scope = self.registration.scope;
const home = new URL('./', scope).href;
const index = new URL('./index.html', scope).href;
const coreURLs = new Set(CORE.map(path => new URL(path, scope).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll([...coreURLs].map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key === 'domna-offline-v3' || key === 'domna-offline-v4').map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function latest(request, cacheKey) {
  const cache = await caches.open(CACHE);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  let response;

  try {
    response = await fetch(request, { cache: 'no-cache', signal: controller.signal });
    if (response.ok) {
      // Finish reading the body before removing the network timeout.
      await cache.put(cacheKey, response.clone()).catch(() => {});
      return response;
    }
  } catch {
    // A saved copy lets the installed app open while offline.
  } finally {
    clearTimeout(timer);
  }

  return (await cache.match(cacheKey)) || response || Response.error();
}

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.search = '';

  if (!coreURLs.has(url.href)) return;
  const cacheKey = url.href === index ? home : url.href;
  event.respondWith(latest(event.request, cacheKey));
});
