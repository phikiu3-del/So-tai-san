// Chỉ đụng tới cache của riêng app này: các app khác dùng chung tên miền.
const CACHE = 'nghenhac-v2';
const ASSETS = ['./', 'index.html', 'mediabunny.min.mjs', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(
    ks.filter(k => k.startsWith('nghenhac-') && k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(r, copy))); }
    return res;
  }).catch(async () => {
    const c = await caches.open(CACHE);
    return (await c.match(r, { ignoreSearch: true })) || (r.mode === 'navigate' ? c.match('index.html') : Response.error());
  }));
});
