const CACHE_NAME = 'pomodoro-v41';
const urlsToCache = [
  '/time/',
  '/time/index.html',
  '/time/style.css',
  '/time/js/main.js',
  '/time/js/dom.js',
  '/time/js/state.js',
  '/time/js/storage.js',
  '/time/js/pwa.js',
  '/time/js/timer.js',
  '/time/js/dial.js',
  '/time/js/adjust.js',
  '/time/js/dust.js',
  '/time/js/ui.js',
  '/time/js/sound.js',
  '/time/js/chimeData.js',
  '/time/manifest.json',
  '/time/icon.svg',
  '/time/icon-192.png',
  '/time/icon-512.png',
  '/time/icon-maskable-512.png',
  '/time/apple-touch-icon.png',
];
// Nice to have offline, but not worth failing the whole install over
const FONT_URL = 'https://fonts.googleapis.com/css2?family=Crimson+Text:ital,wght@0,400;0,600;1,400&family=Italiana&family=Jost:wght@500&display=swap';

// Install event - cache all resources
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('Opened cache');
        cache.add(FONT_URL).catch(() => {});
        // Skip the browser's HTTP cache (GitHub Pages lets it keep files for 10 minutes),
        // otherwise this could store files from the previous deploy
        return cache.addAll(urlsToCache.map(url => new Request(url, { cache: 'reload' })));
      })
      .then(() => self.skipWaiting()) // Immediately activate new service worker
  );
});

// Fetch event - network-first for HTML, cache-first for assets
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // Network-first for HTML, CSS and JS (so users get updates immediately when online).
  // `no-cache` makes the browser check every file with the server instead of reusing its 10-minute
  // HTTP cache, which could otherwise mix a new index.html with old JS from the previous deploy.
  if (event.request.mode === 'navigate' ||
      url.pathname === '/time/' ||
      url.pathname === '/time/index.html' ||
      url.pathname.endsWith('.html') ||
      url.pathname.endsWith('.css') ||
      url.pathname.endsWith('.js')) {
    event.respondWith(
      fetch(event.request, { cache: 'no-cache' })
        .then(response => {
          // Update cache with the fresh file
          if (response.ok) {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then(cache => {
              cache.put(event.request, responseClone);
            });
          }
          return response;
        })
        .catch(() => {
          // Offline - serve from cache
          return caches.match(event.request);
        })
    );
    return;
  }

  // Cache-first for other assets (images, audio, fonts)
  event.respondWith(
    caches.match(event.request, { ignoreVary: true })
      .then(response => {
        if (response) {
          return response;
        }
        return fetch(event.request);
      })
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME) {
            console.log('Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim()) // Take control of all pages immediately
  );
});
