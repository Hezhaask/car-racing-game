/**
 * gamepad.js
 * دەستکی PlayStation، Xbox و USB: خوێندنەوە، نەخشەی دوگمە و لەرینەوە.
 */
import { sfx } from './audio.js';
import { away, edge, edges, gearReq, keys, navFocus, topLayer } from './controls.js';
import { nextCam } from './game-engine.js';
import { G } from './game-state.js';
import { pickMode } from './mobile-controls.js';
import { nextSound } from './quran.js';
import { S } from './settings.js';
import { saveS } from './storage.js';
import { back, draw, pause, resume, toast } from './ui.js';
import { $, A, VERSION, ku, stage, ui } from './utils.js';

const ACTIONS = {
  left: 'چەپ',
  right: 'ڕاست',
  gas: 'پێلێنان',
  brake: 'بریک',
  nitro: 'نایترۆ',
  drift: 'خلیسکان',
  pause: 'ڕاگرتن',
  cam: 'کامێرا',
  aud: 'گۆڕینی دەنگ',
  surah: 'سوورەتی داهاتوو',
};
const STD = {
  left: [
    ['b', 14],
    ['a', 0, -1],
  ],
  right: [
    ['b', 15],
    ['a', 0, 1],
  ],
  gas: [
    ['b', 7],
    ['b', 0],
  ],
  brake: [
    ['b', 6],
    ['b', 1],
  ],
  nitro: [['b', 2]],
  drift: [
    ['b', 5],
    ['b', 4],
  ],
  pause: [['b', 9]],
  cam: [['b', 3]],
  aud: [
    ['b', 8],
    ['b', 12],
  ],
  surah: [['b', 13]],
};
const OLD = {
  left: [['a', 0, -1]],
  right: [['a', 0, 1]],
  gas: [
    ['b', 0],
    ['a', 1, -1],
  ],
  brake: [
    ['b', 1],
    ['a', 1, 1],
  ],
  nitro: [['b', 2]],
  drift: [['b', 3]],
  pause: [['b', 9]],
  cam: [['b', 8]],
  aud: [['b', 4]],
  surah: [['b', 5]],
};
// دەستکی PS4/PS5 کاتێک وێبگەڕ نەخشەی ستانداردی بۆ نادات
const RAW_PS = {
  left: [
    ['a', 0, -1],
    ['h', 9, -1],
  ],
  right: [
    ['a', 0, 1],
    ['h', 9, 1],
  ],
  gas: [
    ['b', 7],
    ['b', 1],
  ],
  brake: [
    ['b', 6],
    ['b', 2],
  ],
  nitro: [['b', 0]],
  drift: [
    ['b', 5],
    ['b', 4],
  ],
  pause: [['b', 9]],
  cam: [['b', 3]],
  aud: [['b', 8]],
  surah: [['b', 10]],
};
const isRawPS = (p) => p.mapping !== 'standard' && /054c|dualshock|dualsense|wireless controller/i.test(p.id);
const rawPads = () => {
  try {
    return [...navigator.getGamepads()].filter((p) => p && p.connected);
  } catch {
    return [];
  }
};

/*
 * هەندێک ئامێر (Smart Board، DS4Windows، هەستەوەری جووڵەی دەستک) چەند «دەستک»ێک دەناسێنن.
 * تەنها ئەوەیان بەکاردەهێنرێت کە دوگمەیەکی بەڕاستی دابگیرێت، بەپێی ڕیزی یەکەم دابگرتن.
 * ئەگەر دوو ئامێر هەمیشە پێکەوە بگۆڕێن، یەک دەستکن و دووەمیان وەک هاوتا (twin) دادەنرێت.
 */
const known = new Map();
const TWIN_MS = 120;
const keyOf = (p) => p.index + '|' + p.id;
function scanPads() {
  const now = performance.now(),
    raw = rawPads(),
    alive = new Set(raw.map(keyOf));
  for (const k of known.keys()) if (!alive.has(k)) known.delete(k);
  for (const p of raw) {
    const k = keyOf(p),
      sig = p.buttons.map((b) => (b.pressed ? 1 : 0)).join('');
    let e = known.get(k);
    // ئەنالۆگیش دەستکەکە چالاک دەکات، بەڵام نەک تەچ یان هەستەوەری جووڵە
    const moved =
      e &&
      !e.on &&
      p.buttons.length > 3 &&
      !/touch|motion|accel|gyro/i.test(p.id) &&
      [0, 1].some((a) => Math.abs((p.axes[a] || 0) - (e.axes[a] || 0)) > 0.6);
    if (!e) known.set(k, (e = { sig, last: -1e9, on: 0, twin: null, checked: true, axes: [...p.axes] }));
    else if (e.sig !== sig || moved) {
      e.sig = sig;
      e.last = now;
      e.checked = false;
    }
  }
  for (const [k, e] of known) {
    if (e.last === now && !e.on) {
      const t = [...known].find(([q, o]) => q !== k && o.on && !o.twin && Math.abs(o.last - now) < TWIN_MS);
      e.on = now + (t ? 0.5 : 0);
      e.twin = t ? t[0] : null;
    }
    if (e.twin && !e.checked && now - e.last > TWIN_MS) {
      e.checked = true;
      const t = known.get(e.twin);
      if (!t || Math.abs(t.last - e.last) > TWIN_MS) e.twin = null; // بە تەنها گۆڕا: دەستکێکی جیاوازە
    }
  }
}
const activePads = () =>
  rawPads()
    .filter((p) => known.get(keyOf(p))?.on)
    .sort((a, b) => known.get(keyOf(a)).on - known.get(keyOf(b)).on);
const pads = () => activePads().filter((p) => !known.get(keyOf(p)).twin);
// کورتەی هەموو داخڵکردنەکان، بۆ دۆزینەوەی کێشە
const inputInfo = () =>
  [
    'v' + VERSION,
    ...rawPads().map(
      (p) =>
        `${p.index}:${known.get(keyOf(p))?.on ? 'on' : 'off'} ${p.mapping || 'raw'} ${p.id.slice(0, 22)} b[${p.buttons
          .map((b, j) => (b.pressed ? j : ''))
          .filter((v) => v !== '')
          .join()}] a[${p.axes
          .slice(0, 4)
          .map((v) => v.toFixed(1))
          .join()}]`,
    ),
    rawPads().length ? '' : 'no-gamepad',
    'key ' + keys.last,
  ]
    .filter(Boolean)
    .join(' | ');

const bindVal = (p, b) => {
  if (b[0] === 'b') return p.buttons[b[1]]?.value || +(p.buttons[b[1]]?.pressed || 0);
  if (b[0] === 'h') {
    const v = p.axes[b[1]];
    if (v == null || v > 1.1) return 0;
    const n = Math.round((v + 1) * 3.5); // ٠ سەرەوە، ٢ ڕاست، ٤ خوارەوە، ٦ چەپ
    return b[2] > 0 ? +(n >= 1 && n <= 3) : +(n >= 5 && n <= 7);
  }
  const v = (p.axes[b[1]] || 0) * b[2];
  return v < 0.14 ? 0 : (v - 0.14) / 0.86;
};
const sameBind = (a, b) => a.join() === b.join();
const padMap = (p, i) => {
  const base = p.mapping === 'standard' ? STD : isRawPS(p) ? RAW_PS : OLD,
    mine = S.map[i] || {},
    used = Object.values(mine),
    out = {};
  // دوگمەی هەڵبژێردراو یەکەمە؛ بنەڕەتەکانیش دەمێننەوە، مەگەر بۆ کارێکی تر دانرابن
  for (const k in base) out[k] = [...(mine[k] ? [mine[k]] : []), ...base[k].filter((b) => !used.some((u) => sameBind(u, b)))];
  return out;
};
const padAct = (p, i, a) => Math.max(0, ...padMap(p, i)[a].map((b) => bindVal(p, b)));
let lastPads = 0;
function pollPads() {
  scanPads();
  const ps = pads();
  if (ps.length !== lastPads) {
    toast(ps.length > lastPads ? `دەستک پەیوەست بوو (${ku(ps.length)})` : 'دەستک پچڕا', 2200);
    if (ps.length < lastPads) away.fill(false);
    lastPads = ps.length;
    if (['race', 'count'].includes(G.st)) pickMode();
    if (ui.scr === 'settings') draw();
  }
  if (ui.bind) {
    for (const p of ps) {
      const base = (ui.bind.axes ??= {});
      const rest = (base[p.index] ??= [...p.axes]);
      const b = p.buttons.findIndex((q) => q.pressed);
      if (b >= 0 && performance.now() > ui.bind.at) {
        S.map[ui.bind.i][ui.bind.a] = ['b', b];
        return bound();
      }
      const a = p.axes.findIndex((q, n) => Math.abs(q) > 0.7 && Math.abs(q) < 1.1 && Math.abs(q - rest[n]) > 0.5);
      if (a >= 0 && performance.now() > ui.bind.at) {
        S.map[ui.bind.i][ui.bind.a] = ['a', a, Math.sign(p.axes[a])];
        return bound();
      }
    }
    return;
  }
  ps.slice(0, 2).forEach((p, i) => {
    const okB = isRawPS(p) ? 1 : 0;
    const racing = ['race', 'count'].includes(G.st);
    if (edge('p' + i, padAct(p, i, 'pause') > 0.5)) {
      if (racing) pause();
      else if (G.st === 'pause') resume();
    }
    if (racing && edge('c' + i, padAct(p, i, 'cam') > 0.5)) nextCam();
    const aud = edge('s' + i, padAct(p, i, 'aud') > 0.5),
      sur = edge('q' + i, padAct(p, i, 'surah') > 0.5);
    // ئەنالۆگی ڕاست بۆ سەرەوە و خوارەوە: گێڕ (تەنها لە شێوازی دەستی)
    const ry = p.axes[p.mapping === 'standard' ? 3 : 5] || 0,
      gu = edge('gu' + i, ry < -0.6),
      gd = edge('gd' + i, ry > 0.6 && ry < 1.1);
    if (racing && S.manual && (gu || gd)) gearReq[i] = gu ? 1 : -1;
    if (racing && aud) nextSound();
    if (racing && sur) A.surah(1);
    if (!racing) {
      const d = [
        [0, -1, p.buttons[12]?.pressed || p.axes[1] < -0.6],
        [0, 1, p.buttons[13]?.pressed || p.axes[1] > 0.6],
        [-1, 0, p.buttons[14]?.pressed || p.axes[0] < -0.6],
        [1, 0, p.buttons[15]?.pressed || p.axes[0] > 0.6],
      ];
      d.forEach((q, k) => {
        if (edge('n' + i + k, !!q[2])) navFocus(q);
      });
      if (edge('a' + i, !!p.buttons[okB]?.pressed)) pressFocused();
      if (edge('b' + i, !!p.buttons[okB + 1]?.pressed) && ui.stack.length) back();
    } else {
      edges['a' + i] = !!p.buttons[okB]?.pressed;
      edges['b' + i] = !!p.buttons[okB + 1]?.pressed;
    }
  });
}
// ئەگەر هێشتا هیچ دوگمەیەک هەڵنەبژێردرابێت، دوگمەی سەرەکیی پەڕەکە بەکاردێت
function pressFocused() {
  const el = document.activeElement,
    top = topLayer();
  if (el && el !== document.body && top.contains(el) && el.matches('button,input,select,label')) el.click();
  else (top === stage ? $('menu') : top).querySelector('.go')?.click();
}
const bound = () => {
  ui.bind = null;
  saveS();
  sfx('coin');
  draw();
};
const buzz = (n, i = 0) => {
  if (!S.vibe) return;
  try {
    navigator.vibrate?.(n);
  } catch {}
  try {
    const p = pads()[i || 0];
    p?.vibrationActuator?.playEffect?.('dual-rumble', {
      duration: n * 2,
      strongMagnitude: Math.min(1, n / 90),
      weakMagnitude: 0.4,
    });
  } catch {}
};
Object.assign(A, {
  bind: (a) => {
    const [i, k] = a.split(':');
    ui.bind = { i: +i, a: k, at: performance.now() + 350 };
    draw();
  },
  unbind: (i) => {
    S.map[i] = {};
    saveS();
    draw();
  },
});

export { inputInfo, activePads, ACTIONS, buzz, padAct, padMap, pads, pollPads };
