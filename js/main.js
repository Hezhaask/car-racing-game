/**
 * main.js
 * خاڵی دەستپێک: بارکردنی داتا و ڕووداوە گشتییەکان.
 */
import { R, info3, init3D } from './renderer-3d.js';
import { ac } from './audio.js';
import { loadCars } from './cars.js';
import { release } from './controls.js';
import { layout, startLoop } from './game-engine.js';
import { G, demo } from './game-state.js';
import { RP } from './replay.js';
import { initQuran } from './quran.js';
import { S, fixS, loadSettings } from './settings.js';
import { D, IDB, PH, initStorage } from './storage.js';
import { loadTracks } from './tracks.js';
import { draw, pause, sel } from './ui.js';
import { $, A, ui } from './utils.js';
import './garage.js';
import './track-editor.js';
import './championship.js';
import './leaderboard.js';
import './gamepad.js';
import './multiplayer.js';
import './mobile-controls.js';

document.addEventListener('contextmenu', (e) => {
  if (!e.target.matches('input,textarea')) e.preventDefault();
});
document.addEventListener(
  'touchmove',
  (e) => {
    if (!e.target.closest?.('#menu,#body,#modal,#over,input,textarea')) e.preventDefault();
  },
  { passive: false },
);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause();
    if (ac) ac.suspend();
  } else ac?.resume();
});
addEventListener('blur', () => {
  if (G.st === 'race' || G.st === 'count') release();
});
async function boot() {
  await Promise.all([loadCars(), loadTracks(), loadSettings()]);
  initStorage();
  fixS();
  initQuran();
  await IDB.open();
  Object.assign(sel, { track: D.track });
  for (const p of D.players)
    if (p.photo) {
      const v = await IDB.get('photo:' + p.id);
      if (v) PH[p.id] = v;
      else p.photo = false;
    }
  init3D(); // ئەگەر WebGL نەبوو، یارییەکە بە دیمەنی 2D کار دەکات
  layout();
  demo();
  layout();
  draw(true);
  startLoop();
  $('load').hidden = true;
  // کارکردن بێ ئینتەرنێت: service-worker.js هەموو فایلەکان لە یەکەم کردنەوەدا پاشەکەوت دەکات
  if ('serviceWorker' in navigator && !window.claude && (location.protocol === 'https:' || location.hostname === 'localhost'))
    try {
      // کاتێک وەشانی نوێ دێت و یاری نەکراوە، پەڕەکە خۆی نوێ دەبێتەوە
      if (navigator.serviceWorker.controller)
        navigator.serviceWorker.addEventListener('controllerchange', () => G.st === 'menu' && location.reload(), { once: true });
      await navigator.serviceWorker.register('service-worker.js');
    } catch {}
}
boot().catch((e) => {
  $('load').textContent = 'گەمەکە بارنەبوو. پێویستە لەسەر سێرڤەر (GitHub Pages یان localhost) بکرێتەوە، نەک ڕاستەوخۆ لە فایلەوە.';
  console.error(e);
});
window.RaceGame = { G, S: () => S, D: () => D, A, ui, RP, info3, R3: R }; // بۆ گەشەپێدەران
