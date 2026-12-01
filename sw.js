const CACHE_NAME = 'kakusukun-offline-v2.11';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './manual.pdf',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './favicon.png',
  './qr-public.png',
  './lib/pdf.min.js',
  './lib/pdf.worker.min.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  // 同一オリジン以外・APIリクエストはキャッシュ対象外
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) {
    return;
  }

  // キャッシュ優先＋裏で最新版を更新（Stale-While-Revalidate）
  // 電波が弱い場所やオフライン、時間経過後でもホーム画面から一瞬で確実に起動できるようにする
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(event.request, { ignoreSearch: true }).then((cachedResponse) => {
        const networkFetch = fetch(event.request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.ok && networkResponse.type === 'basic') {
              cache.put(event.request, networkResponse.clone());
            }
            return networkResponse;
          })
          .catch(() => null);

        if (cachedResponse) {
          event.waitUntil(networkFetch);
          return cachedResponse;
        }

        return networkFetch.then((netRes) => {
          if (netRes) return netRes;
          return cache.match('./index.html');
        });
      })
    )
  );
});
