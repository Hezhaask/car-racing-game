/**
 * mobile-controls.js
 * جۆڵاندنی مۆبایل وەک سوکان و هەڵبژاردنی شێوازی کۆنتڕۆڵ.
 */
import { audio } from './audio.js';
import { H, W, layout, setSide, side, turned } from './game-engine.js';
import { G } from './game-state.js';
import { pads } from './gamepad.js';
import { twoUp } from './multiplayer.js';
import { S } from './settings.js';
import { saveS } from './storage.js';
import { pause, showCtl, toast } from './ui.js';
import { A, clamp, coarse, mod, ui } from './utils.js';

let tiltAt = 0,
  roll = 0,
  mode = coarse ? 'tilt' : 'keys';
const scrAngle = () => mod(screen.orientation?.angle ?? window.orientation ?? 0, 360);
function onTilt(e) {
  if (e.beta == null || e.gamma == null) return;
  const b = (e.beta * Math.PI) / 180,
    c = (e.gamma * Math.PI) / 180,
    ux = -Math.cos(b) * Math.sin(c),
    uy = Math.sin(b),
    a = scrAngle();
  let right;
  if (!turned && W > H && a % 180 === 0) right = a === 180 ? -ux : ux;
  else {
    if (!turned && !tiltAt) setSide(a === 270 ? -1 : 1);
    if (Math.abs(ux) > 0.5 && Math.abs(ux) > Math.abs(uy) * 1.3) {
      const s = ux > 0 ? 1 : -1;
      if (s !== side) {
        setSide(s);
        if (turned) layout();
      }
    }
    right = -uy * side;
  }
  tiltAt = performance.now();
  roll = (Math.asin(clamp(-right, -1, 1)) * 180) / Math.PI;
}
const tiltSteer = () => {
  const r = roll - S.calib,
    a = Math.abs(r) < S.dead ? 0 : r - Math.sign(r) * S.dead;
  return clamp((a / 24) * S.sens, -1, 1) * (S.invert ? -1 : 1);
};
let perms = null,
  motionState = '';
(async () => {
  try {
    if (!window.claude?.use) return;
    perms = await window.claude.use('permissions');
    if (perms) motionState = await perms.state('motion');
  } catch {}
})();
let listening = false;
async function startTilt() {
  if (!coarse || S.touch) return;
  try {
    if (perms && motionState !== 'granted' && motionState !== 'unavailable') {
      await perms.request(['motion']);
      motionState = await perms.state('motion');
    }
    const O = window.DeviceOrientationEvent;
    if (O?.requestPermission) await O.requestPermission();
  } catch {}
  if (!listening) {
    listening = true;
    addEventListener('deviceorientation', onTilt);
  }
}
const needAsk = () =>
  coarse &&
  !S.touch &&
  !listening &&
  (!!window.DeviceOrientationEvent?.requestPermission || (perms && motionState !== 'granted' && motionState !== 'unavailable'));
let usedTouch = coarse;
addEventListener(
  'pointerdown',
  (e) => {
    if (e.pointerType === 'touch') usedTouch = true;
  },
  true,
);
function pickMode(first) {
  const live = tiltAt > 0 && performance.now() - tiltAt < 1500;
  const m = twoUp()
    ? usedTouch && pads().length < 2
      ? 'touch'
      : 'keys'
    : S.touch
      ? 'touch'
      : live
        ? 'tilt'
        : usedTouch && !pads().length
          ? 'touch'
          : 'keys';
  if (m !== mode || first) {
    mode = m;
    showCtl();
    if (first && m === 'touch' && !S.touch && !twoUp() && coarse)
      toast(
        ['http:', 'file:'].includes(location.protocol)
          ? 'جۆڵاندن تەنها لەسەر HTTPS کار دەکات؛ تیرەکان بەکاربهێنە'
          : 'جۆڵاندن لێرە بەردەست نییە؛ لە Chrome یان Safari بیکەرەوە، یان تیرەکان بەکاربهێنە',
        5000,
      );
    if (first && m === 'keys' && !pads().length)
      toast(
        twoUp()
          ? `${G.hum[0].name}: تیرەکان — ${G.hum[1].name}: WASD`
          : 'تیرەکان: لێخوڕین — Shift: نایترۆ — C: خلیسکان — V: کامێرا',
        4200,
      );
  }
}
Object.assign(A, {
  tiltask: () => {
    audio();
    if (!coarse) return toast('ئەم ئامێرە هەستەوەری جووڵەی نییە');
    startTilt().then(() => setTimeout(() => toast(tiltAt ? 'هەستەوەر کار دەکات' : 'هەستەوەر لێرە بەردەست نییە'), 900));
  },
  calib: () => {
    if (!tiltAt) return toast('سەرەتا هەستەوەرەکە چالاک بکە');
    S.calib = clamp(Math.round(roll * 10) / 10, -45, 45);
    saveS();
    toast('ناوەڕاستی سوکان دیاری کرا');
  },
  calib0: () => {
    S.calib = 0;
    saveS();
    toast('سڕایەوە');
  },
  calibp: () => A.calib(),
  ctlmode: () => {
    S.touch = !S.touch;
    saveS();
    startTilt();
    pickMode();
    ui.was && (G.st = 'pause');
    G.st = ui.was;
    pause();
  },
});

export { mode, needAsk, pickMode, roll, startTilt, tiltAt, tiltSteer };
