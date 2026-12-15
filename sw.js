const CACHE_NAME = 'saqi55-pwa-v49';

const APP_SHELL = [
  '/',
  '/index.html',
  '/assets/manifest.webmanifest',
  '/assets/icons/saqi-logo.png',
  '/assets/icons/saqi-symbol.png',
  '/assets/icons/saqi-symbol-light.png',
  '/assets/icons/favicon.png',
  '/assets/icons/pwa-icon-512.png',
  '/assets/audio/voice-en.mp3',
  '/assets/audio/voice-ar.mp3',
  '/assets/audio/voice-ur.mp3',
  '/assets/audio/voice-hi.mp3',
  '/assets/audio/voice-bn.mp3',
  '/data/al-dhafra-2025-et0.json',
  '/src/styles/theme.css',
  '/src/styles/app.css',
  '/src/styles/game.css',
  '/src/main.js',
  '/src/science/irrigationModel.js',
  '/src/science/weatherService.js',
  '/src/science/penOcr.js',
  '/src/audio/soundEffects.js',
  '/src/audio/elevenVoiceSprites.js',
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
  '/src/game/resultsView.js',
  '/src/citationsView.js'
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
  if (request.headers.has('range') || url.pathname.endsWith('.mp4')) return;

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

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('/index.html'))
    );
    return;
  }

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
