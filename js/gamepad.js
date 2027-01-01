/**
 * gamepad.js
 * دەستکی PlayStation، Xbox و USB: خوێندنەوە، نەخشەی دوگمە و لەرینەوە.
 */
import { sfx } from './audio.js';
import { edge, edges, navFocus } from './controls.js';
import { nextCam } from './game-engine.js';
import { G } from './game-state.js';
import { pickMode } from './mobile-controls.js';
import { S } from './settings.js';
import { saveS } from './storage.js';
import { back, draw, pause, resume, toast } from './ui.js';
import { A, ku, ui } from './utils.js';

const ACTIONS = {
  left: 'چەپ',
  right: 'ڕاست',
  gas: 'پێلێنان',
  brake: 'بریک',
  nitro: 'نایترۆ',
  drift: 'خلیسکان',
  pause: 'ڕاگرتن',
  cam: 'کامێرا',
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
};
const pads = () => {
  try {
    return [...navigator.getGamepads()].filter((p) => p && p.connected);
  } catch {
    return [];
  }
};
const bindVal = (p, b) => {
  if (b[0] === 'b') return p.buttons[b[1]]?.value || +(p.buttons[b[1]]?.pressed || 0);
  const v = (p.axes[b[1]] || 0) * b[2];
  return v < 0.14 ? 0 : (v - 0.14) / 0.86;
};
const padMap = (p, i) => ({
  ...(p.mapping === 'standard' ? STD : OLD),
  ...Object.fromEntries(Object.entries(S.map[i] || {}).map(([k, b]) => [k, [b]])),
});
const padAct = (p, i, a) => Math.max(0, ...padMap(p, i)[a].map((b) => bindVal(p, b)));
let lastPads = 0;
function pollPads() {
  const ps = pads();
  if (ps.length !== lastPads) {
    toast(ps.length > lastPads ? `دەستک پەیوەست بوو (${ku(ps.length)})` : 'دەستک پچڕا', 2200);
    lastPads = ps.length;
    if (['race', 'count'].includes(G.st)) pickMode();
    if (ui.scr === 'settings') draw();
  }
  if (ui.bind) {
    for (const p of ps) {
      const b = p.buttons.findIndex((q) => q.pressed);
      if (b >= 0 && performance.now() > ui.bind.at) {
        S.map[ui.bind.i][ui.bind.a] = ['b', b];
        return bound();
      }
      const a = p.axes.findIndex((q) => Math.abs(q) > 0.7 && Math.abs(q) < 1.1);
      if (a >= 0 && performance.now() > ui.bind.at) {
        S.map[ui.bind.i][ui.bind.a] = ['a', a, Math.sign(p.axes[a])];
        return bound();
      }
    }
    return;
  }
  ps.slice(0, 2).forEach((p, i) => {
    const racing = ['race', 'count'].includes(G.st);
    if (edge('p' + i, padAct(p, i, 'pause') > 0.5)) {
      if (racing) pause();
      else if (G.st === 'pause') resume();
    }
    if (racing && edge('c' + i, padAct(p, i, 'cam') > 0.5)) nextCam();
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
      if (edge('a' + i, !!p.buttons[0]?.pressed)) document.activeElement?.click?.();
      if (edge('b' + i, !!p.buttons[1]?.pressed) && ui.stack.length) back();
    } else {
      edges['a' + i] = !!p.buttons[0]?.pressed;
      edges['b' + i] = !!p.buttons[1]?.pressed;
    }
  });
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

export { ACTIONS, buzz, padAct, padMap, pads, pollPads };
