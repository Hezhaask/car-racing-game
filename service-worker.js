/**
 * service-worker.js
 * کارکردن بێ ئینتەرنێت: لە یەکەم کردنەوەدا هەموو فایلەکان پاشەکەوت دەکات.
 * هەر کاتێک فایلێک دەگۆڕیت، ژمارەی VERSION زیاد بکە.
 */
const VERSION = 'car-racing-v5';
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
  'css/game-3d.css',
  'css/responsive.css',
  'css/style.css',
  'css/themes.css',
  'data/cars.json',
  'data/settings.json',
  'data/tracks.json',
  'index.html',
  'js/ai-opponents.js',
  'js/audio.js',
  'js/car-3d.js',
  'js/car-paint.js',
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
  'js/mesh-tools.js',
  'js/mobile-controls.js',
  'js/multiplayer.js',
  'js/physics.js',
  'js/quran.js',
  'js/renderer-3d.js',
  'js/replay.js',
  'js/scenery-3d.js',
  'js/settings.js',
  'js/storage.js',
  'js/track-editor.js',
  'js/track-path.js',
  'js/tracks.js',
  'js/ui.js',
  'js/utils.js',
  'js/vehicle-controller.js',
  'js/vehicle-physics.js',
  'libs/three/three.module.min.js',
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

// سەرەتا ئینتەرنێت (بۆ ئەوەی هەمیشە نوێترین وەشان بێت)، پاشان وەشانی پاشەکەوتکراو
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    caches.open(VERSION).then(async (c) => {
      const hit =
        (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && (await c.match('index.html')));
      if (url.pathname.includes('/assets/') && hit) return hit;
      const net = fetch(e.request.url, { cache: 'no-cache' }).then((r) => {
        if (r.ok) c.put(e.request.url, r.clone());
        return r;
      });
      if (!hit) return net;
      const slow = new Promise((r) => setTimeout(() => r(hit), 4000));
      return Promise.race([net.catch(() => hit), slow]);
    }),
  );
});
