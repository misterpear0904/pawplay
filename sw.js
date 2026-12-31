const CACHE_NAME = 'pawplay-v4';

const PRECACHE_URLS = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './src/main.js',
  './src/config.js',
  './src/storage.js',
  './src/audio.js',
  './src/soundboard.js',
  './src/camera.js',
  './src/sensors.js',
  './src/puppet.js',
  './src/engine.js',
  './src/ui.js',
  './src/games/fly.js',
  './src/games/string.js',
  './src/games/tissue.js',
  './src/games/sunbeam.js',
  './src/games/window.js',
  './src/games/worms.js',
  './src/games/rug.js',
  './src/games/spider.js',
  './src/games/bubbles.js',
  './src/games/mouse.js',
  './src/games/koi.js',
  './src/games/laser.js',
  './src/games/bugs.js',
  './src/games/ribbon.js',
  './src/games/butterfly.js',
  './src/games/peekaboo.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Cross-origin requests (e.g. Google Fonts): network-first, graceful cache fallback
  if (url.origin !== self.location.origin) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // Same-origin assets: cache-first with background stale-while-revalidate refresh
  event.respondWith(
    caches.match(request).then((cached) => {
      const fetchPromise = fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => cached);

      return cached || fetchPromise;
    })
  );
});
