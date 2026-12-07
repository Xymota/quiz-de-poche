const scope = self.registration.scope;
const cachePrefix = `quiz-de-poche:${scope}:`;
const cacheName = `${cachePrefix}v2`;
const indexUrl = new URL('index.html', scope).href;
const assets = new Set(
  ['index.html', 'style.css', 'app.js', 'questions.csv', 'questions-local.js',
    'manifest.webmanifest', 'favicon.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png']
    .map((path) => new URL(path, scope).href)
);

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll([...assets].map((url) => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const versions = await caches.keys();
    await Promise.all(versions.filter((name) => name.startsWith(cachePrefix) && name !== cacheName)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function serve(request, key) {
  const cache = await caches.open(cacheName);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const response = await fetch(request, { signal: controller.signal, cache: 'no-cache' });
    if (response.ok) {
      try {
        await cache.put(key, response.clone());
      } catch {
        // A storage error must not prevent the online response from loading.
      }
      return response;
    }
    return (await cache.match(key)) ?? response;
  } catch {
    return (await cache.match(key)) ?? Response.error();
  } finally {
    clearTimeout(timeout);
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const key = url.origin + url.pathname;
  if (request.mode === 'navigate' && (key === scope || key === indexUrl)) {
    event.respondWith(serve(request, indexUrl));
  } else if (assets.has(key)) {
    event.respondWith(serve(request, key));
  }
});
