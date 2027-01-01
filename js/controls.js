/**
 * controls.js
 * تەختەکلیل، دوگمەکانی سەر شاشە و کۆکردنەوەی هەموو کۆنتڕۆڵەکان.
 */
import { resetCar } from './vehicle-controller.js';
import { nextCam } from './game-engine.js';
import { G } from './game-state.js';
import { activePads, padAct, pads } from './gamepad.js';
import { mode, tiltSteer } from './mobile-controls.js';
import { twoUp } from './multiplayer.js';
import { nextSound, q, setSurah } from './quran.js';
import { endReplay } from './replay.js';
import { S } from './settings.js';
import { back, draw, pause, restart, resume } from './ui.js';
import { $, clamp, coarse, stage, ui } from './utils.js';

const K = {};
const touch = [{}, {}];
const away = [false, false]; // ئەو یاریزانانەی بە دەستک یان تەختەکلیل یاری دەکەن: دوگمەکانیان دەشاردرێنەوە
const gearReq = [0, 0]; // داواکاری گۆڕینی گێڕ لە شێوازی دەستیدا
/*
 * هەندێک Smart Board ی ئەندرۆید دەستک وەک تەختەکلیل دەنێرێت، بێ e.code.
 * لێرە هەموو جۆرەکان دەکرێن بە یەک ناو. لەو حاڵەتەدا ئۆتۆمۆبیلەکە خۆی پێدەنێت (keys.emu).
 */
const keys = { emu: false, last: '—' };
const BY_KEY = {
  ' ': 'Space',
  Spacebar: 'Space',
  Up: 'ArrowUp',
  Down: 'ArrowDown',
  Left: 'ArrowLeft',
  Right: 'ArrowRight',
  Select: 'Enter',
  Accept: 'Enter',
  GoBack: 'Escape',
  BrowserBack: 'Escape',
};
const BY_NUM = { 13: 'Enter', 27: 'Escape', 32: 'Space', 37: 'ArrowLeft', 38: 'ArrowUp', 39: 'ArrowRight', 40: 'ArrowDown' };
const codeOf = (e) =>
  e.code && e.code !== 'Unidentified'
    ? e.code
    : BY_KEY[e.key] || (/^(Arrow\w+|Enter|Escape)$/.test(e.key) ? e.key : BY_NUM[e.keyCode] || e.key || '');
function noteKey(e) {
  if (!e.code || e.code === 'Unidentified') keys.emu = true;
  keys.last = `${e.key}/${e.code || '∅'}/${e.keyCode}`;
}
addEventListener('keydown', (e) => {
  const code = codeOf(e);
  noteKey(e);
  if (ui.bind) {
    ui.bind = null;
    draw();
    return;
  }
  if (e.target.matches?.('input,textarea,select')) {
    if (e.key === 'Escape') e.target.blur();
    return;
  }
  const race = ['race', 'count'].includes(G.st);
  if (race) {
    if (!e.repeat) {
      if (code === 'KeyP' || code === 'Escape') return pause();
      if (code === 'KeyR') return restart();
      if (code === 'KeyV') return nextCam();
      if (code === 'KeyT' && G.hum[0]?.ph) return resetCar(G.hum[0]);
      if (code === 'KeyX' || code === 'KeyZ') gearReq[0] = code === 'KeyX' ? 1 : -1;
      if (code === 'KeyM') return nextSound();
      if (code === 'KeyB') return setSurah(q.surah + 1);
    }
    K[code] = true;
    if (code) away[twoUp() && /^Key[WASDQE]$|^(Shift|Control)Left$/.test(code) ? 1 : 0] = true;
    if (/Arrow|Space|Enter|Tab/.test(code) || keys.emu) e.preventDefault();
  } else if (G.st === 'pause' && (code === 'KeyP' || code === 'Escape')) return resume();
  else if (G.st === 'replay' && code === 'Escape') return endReplay();
  else if (code === 'Escape' && ui.stack.length) return back();
  else if (/^Arrow/.test(code) && !(e.target.type === 'range')) {
    e.preventDefault();
    navFocus({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[code]);
  }
  if (code === 'KeyF' && !e.repeat) fullscreen();
});
addEventListener('keyup', (e) => {
  K[codeOf(e)] = false;
  if (['race', 'count'].includes(G.st) && /Enter|Space/.test(codeOf(e))) e.preventDefault(); // دوگمەی سەر شاشە دانەگیرێت
});
const edges = {};
const edge = (key, on) => {
  const was = edges[key];
  edges[key] = on;
  return on && !was;
};
function navFocus([dx, dy]) {
  // گەڕان بەناو دوگمەکاندا بە تیر یان دەستک
  const root = topLayer(),
    els = [...root.querySelectorAll('button,input,select,textarea')].filter((e) => !e.disabled && e.offsetParent);
  if (!els.length) return;
  const pos = (e) => {
    let x = e.offsetWidth / 2,
      y = e.offsetHeight / 2;
    for (let n = e; n && n !== stage; n = n.offsetParent) {
      x += n.offsetLeft - (n !== e ? n.scrollLeft : 0);
      y += n.offsetTop - (n !== e ? n.scrollTop : 0);
    }
    return [x, y];
  };
  const cur = els.includes(document.activeElement) ? document.activeElement : null;
  if (!cur) return (root.querySelector('.go') || els[0]).focus();
  const [a, b] = pos(cur);
  let best = null,
    bs = 1e9;
  for (const e of els) {
    if (e === cur) continue;
    const [x, y] = pos(e),
      u = (x - a) * dx + (y - b) * dy,
      o = Math.abs((x - a) * dy) + Math.abs((y - b) * dx);
    if (u < 4) continue;
    const s = u + o * 2.2;
    if (s < bs) {
      bs = s;
      best = e;
    }
  }
  if (best) {
    best.focus();
    best.scrollIntoView({ block: 'nearest' });
  }
}
const topLayer = () =>
  !$('modal').hidden ? $('modal') : !$('over').hidden ? $('over') : !$('screen').hidden ? $('screen') : stage;
function control(i) {
  const k = { steer: 0, gas: 0, brake: 0, nitro: false, drift: false, analog: false },
    two = twoUp(),
    t = touch[i],
    ps = pads(),
    any = (...a) => a.some((c) => K[c]);
  let L = t.l,
    R = t.r;
  if (!two || i === 0) {
    L = L || any('ArrowLeft');
    R = R || any('ArrowRight');
    k.gas = +any('ArrowUp');
    k.brake = +(any('ArrowDown') || (!two && any('Space')));
    k.nitro = two ? any('ShiftRight', 'Slash', 'Enter') : any('ShiftLeft', 'ShiftRight', 'KeyN');
    k.drift = two ? any('Period', 'ControlRight') : any('KeyC', 'ControlLeft');
  }
  if (!two || i === 1) {
    L = L || any('KeyA');
    R = R || any('KeyD');
    k.gas = Math.max(k.gas, +any('KeyW'));
    k.brake = Math.max(k.brake, +any('KeyS'));
    if (two) {
      k.nitro = any('ShiftLeft', 'KeyQ');
      k.drift = any('KeyE', 'ControlLeft');
    }
  }
  if (!two && any('Enter')) k.gas = 1;
  if (keys.emu && !two && !k.brake) k.gas = 1;
  if (t.gas) k.gas = 1;
  if (t.brake) k.brake = 1;
  k.nitro = k.nitro || !!t.nitro;
  k.drift = k.drift || !!t.drift;
  k.steer = (R ? 1 : 0) - (L ? 1 : 0);
  if (mode === 'tilt' && i === 0 && !L && !R && !two) {
    k.steer = tiltSteer();
    k.analog = true;
  }
  // یەک یاریزان: هەموو دەستکە چالاکەکان پێکەوە. دوو یاریزان: هەرکەسە دەستکی خۆی.
  const mine = two ? ps.slice(i, i + 1) : activePads(),
    most = (a) => Math.max(0, ...mine.map((p) => padAct(p, i, a)));
  if (mine.length) {
    const s = most('right') - most('left');
    if (Math.abs(s) > 0.02) {
      k.steer = clamp(s * S.sens, -1, 1) * (S.invert ? -1 : 1);
      k.analog = true;
    }
    if (['left', 'right', 'gas', 'brake', 'nitro', 'drift'].some((a) => most(a) > 0.3)) away[i] = true;
    k.gas = Math.max(k.gas, most('gas'));
    k.brake = Math.max(k.brake, most('brake'));
    k.nitro = k.nitro || most('nitro') > 0.4;
    k.drift = k.drift || most('drift') > 0.4;
  }
  if (mode === 'touch' && !k.brake && !(two && mine.length)) k.gas = 1;
  k.up = gearReq[i] > 0;
  k.down = gearReq[i] < 0;
  gearReq[i] = 0;
  return k;
}
function release() {
  for (const k in K) K[k] = false;
  for (const t of touch) for (const k in t) t[k] = false;
  document.querySelectorAll('.pedal.on,.arrow.on').forEach((b) => b.classList.remove('on'));
  holds.clear();
}
const holds = new Map();
// دەستدان لە شاشە دوگمەکان دەگەڕێنێتەوە
addEventListener(
  'pointerdown',
  (e) => {
    const b = e.target.closest?.('[data-hold]');
    if (b) away[+b.dataset.hold[0]] = false;
    else away.fill(false);
  },
  true,
);
$('hud').addEventListener('pointerdown', (e) => {
  const b = e.target.closest('[data-hold]');
  if (!b) return;
  e.preventDefault();
  try {
    b.setPointerCapture(e.pointerId);
  } catch {}
  const [i, k] = b.dataset.hold.split(':');
  holds.set(e.pointerId, [+i, k, b]);
  touch[i][k] = true;
  b.classList.add('on');
});
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'])
  $('hud').addEventListener(t, (e) => {
    const q = holds.get(e.pointerId);
    if (!q) return;
    holds.delete(e.pointerId);
    if (![...holds.values()].some((o) => o[0] === q[0] && o[1] === q[1])) {
      touch[q[0]][q[1]] = false;
      q[2].classList.remove('on');
    }
  });
async function wake() {
  try {
    await navigator.wakeLock?.request('screen');
  } catch {}
}
async function fullscreen(only) {
  try {
    if (document.fullscreenElement) {
      if (!only) await document.exitFullscreen();
    } else await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
  } catch {}
  try {
    if (coarse) await screen.orientation?.lock?.('landscape');
  } catch {}
}

export { away, gearReq, keys, topLayer, control, edge, edges, fullscreen, navFocus, release, touch, wake };
