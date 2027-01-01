/**
 * service-worker.js
 * کارکردن بێ ئینتەرنێت: لە یەکەم کردنەوەدا هەموو فایلەکان پاشەکەوت دەکات.
 * هەر کاتێک فایلێک دەگۆڕیت، ژمارەی VERSION زیاد بکە.
 */
const VERSION = 'car-racing-v1';
const FILES = [
  './',
  'assets/audio/music-loop.mp3',
  'assets/backgrounds/loading.jpg',
  'assets/fonts/kufi-ar-500.woff2',
  'assets/fonts/kufi-ar-700.woff2',
  'assets/fonts/kufi-ar-900.woff2',
  'assets/fonts/kufi-la-500.woff2',
  'assets/fonts/kufi-la-700.woff2',
  'assets/fonts/kufi-la-900.woff2',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/icons/icon.svg',
  'css/animations.css',
  'css/responsive.css',
  'css/style.css',
  'css/themes.css',
  'data/cars.json',
  'data/settings.json',
  'data/tracks.json',
  'index.html',
  'js/ai-opponents.js',
  'js/audio.js',
  'js/cars.js',
  'js/championship.js',
  'js/controls.js',
  'js/effects.js',
  'js/game-engine.js',
  'js/game-state.js',
  'js/gamepad.js',
  'js/garage.js',
  'js/leaderboard.js',
  'js/main.js',
  'js/mobile-controls.js',
  'js/multiplayer.js',
  'js/physics.js',
  'js/replay.js',
  'js/settings.js',
  'js/storage.js',
  'js/track-editor.js',
  'js/tracks.js',
  'js/ui.js',
  'js/utils.js',
  'manifest.json',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(VERSION)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('car-racing-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    caches.open(VERSION).then(async (c) => {
      const hit = await c.match(e.request, { ignoreSearch: true });
      if (hit) return hit;
      try {
        return await fetch(e.request);
      } catch (err) {
        if (e.request.mode === 'navigate') return c.match('index.html');
        throw err;
      }
    }),
  );
});
