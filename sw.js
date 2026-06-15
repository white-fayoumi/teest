const CACHE_NAME = 'mora-lotif-v5';
const CORE_ASSETS = [
  'index.html',
  'manifest.json',
  'app.js',
  'prayTimes.js',
  'azkar-data.js',
  'assets/metadata.json'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((c) => {
      return c.addAll(CORE_ASSETS);
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.map((k) => { if(k !== CACHE_NAME) return caches.delete(k); })
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  e.respondWith(
    caches.match(e.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(e.request).then((networkResponse) => {
        if (
          e.request.url.includes('assets/surah/') || 
          e.request.url.includes('assets/verses/') ||
          e.request.url.match(/\.(png|jpg|jpeg|gif|svg|webp|json)$/)
        ) {
          return caches.open(CACHE_NAME).then((cache) => {
            cache.put(e.request, networkResponse.clone());
            return networkResponse;
          });
        }
        return networkResponse;
      }).catch(() => {
         
      });
    })
  );
});
