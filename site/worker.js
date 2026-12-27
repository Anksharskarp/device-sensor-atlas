// The build prefixes this worker with the version and integrity of each public file.
const scope = self.registration.scope;
const prefix = 'sensor-atlas:' + scope + ':';
const cacheName = prefix + version;
const files = new Map(Object.entries(resources).map(([path, hash]) => [new URL(path, scope).href, hash]));

self.addEventListener('install', event => {
  const requests = Array.from(files, ([url, integrity]) => new Request(url, {
    integrity, cache: 'reload', credentials: 'omit', mode: 'same-origin', redirect: 'error',
  }));
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(requests)));
});

// Leave the previous worker in control until its open experiments close.
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  const url = new URL(request.url);
  url.hash = '';
  if (request.mode === 'navigate') {
    url.search = '';
    url.pathname = url.pathname.replace(/\/index\.html$/, '/');
    if (!url.pathname.endsWith('/') && files.has(url.href + '/')) {
      const target = new URL(request.url);
      target.pathname += '/';
      event.respondWith(Response.redirect(target));
      return;
    }
  }
  if (!files.has(url.href)) return;
  event.respondWith(caches.match(url.href, { cacheName }).then(cached => cached || fetch(request)));
});
