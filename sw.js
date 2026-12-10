/**
 * SAQI 55 — Offline-First Progressive Web App Service Worker
 * Keeps both /app (Farmer PWA) and /sim (2D Al Dhafra Farm Simulator)
 * working reliably in remote desert areas with weak or zero mobile coverage.
 */

const CACHE_NAME = 'saqi55-pwa-v8';

const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/assets/icons/saqi-logo.png',
  '/assets/icons/saqi-symbol.png',
  '/assets/icons/saqi-symbol-light.png',
  '/assets/icons/pwa-icon-512.png',
  '/data/al-dhafra-2025-et0.json',
  '/styles/theme.css',
  '/styles/app.css',
  '/styles/game.css',
  '/src/main.js',
  '/src/science/irrigationModel.js',
  '/src/science/weatherService.js',
  '/src/science/penOcr.js',
  '/src/audio/soundEffects.js',
  '/src/audio/voiceGuide.js',
  '/src/app/farmerAppView.js',
  '/src/app/setupTab.js',
  '/src/app/saltCheckTab.js',
  '/src/app/dailyCommandTab.js',
  '/src/game/gameView.js',
  '/src/game/farmCanvas.js',
  '/src/game/farmArt.js',
  '/src/game/particles.js',
  '/src/game/sidePanelApp.js',
  '/src/game/resultsView.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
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

  // Network-first for live Open-Meteo API calls, falling back to cache
  if (url.hostname.includes('open-meteo.com')) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(request, clone));
          return res;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // SPA navigation routes (/app, /sim) -> serve cached index.html when offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('/index.html'))
    );
    return;
  }

  // Stale-while-revalidate for static assets
  event.respondWith(
    caches.match(request).then((cached) => {
      const fetched = fetch(request)
        .then((networkRes) => {
          if (networkRes && networkRes.status === 200 && url.origin === self.location.origin) {
            const clone = networkRes.clone();
            caches.open(CACHE_NAME).then((c) => c.put(request, clone));
          }
          return networkRes;
        })
        .catch(() => cached);
      return cached || fetched;
    })
  );
});
