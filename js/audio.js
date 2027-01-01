/**
 * audio.js
 * دەنگەکان بە Web Audio و مۆسیقای پشتەوە.
 */
import { G, world } from './game-state.js';
import { twoUp } from './multiplayer.js';
import { quranOn } from './quran.js';
import { RP } from './replay.js';
import { S } from './settings.js';

let ac,
  master,
  musicG,
  engs = [],
  skidG,
  windG,
  windF,
  musicBuf = null,
  musicSrc = null,
  musicWait = false;
function audio() {
  try {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain();
      master.connect(ac.destination);
      musicG = ac.createGain();
      musicG.connect(master);
      const nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate),
        d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      ac.noise = nb;
      for (let i = 0; i < 2; i++) {
        const o = ac.createOscillator(),
          o2 = ac.createOscillator(),
          f = ac.createBiquadFilter(),
          q = ac.createGain();
        o.type = 'sawtooth';
        o2.type = 'square';
        f.type = 'lowpass';
        q.gain.value = 0;
        o.connect(f);
        o2.connect(f);
        f.connect(q).connect(master);
        o.start();
        o2.start();
        engs.push({ o, o2, f, q });
      }
      const n = ac.createBufferSource(),
        f = ac.createBiquadFilter();
      n.buffer = nb;
      n.loop = true;
      f.type = 'bandpass';
      f.frequency.value = 1500;
      f.Q.value = 3;
      skidG = ac.createGain();
      skidG.gain.value = 0;
      n.connect(f).connect(skidG).connect(master);
      n.start();
      const w = ac.createBufferSource();
      w.buffer = nb;
      w.loop = true;
      windF = ac.createBiquadFilter();
      windF.type = 'lowpass';
      windG = ac.createGain();
      windG.gain.value = 0;
      w.connect(windF).connect(windG).connect(master);
      w.start();
    }
    ac.resume();
    vol();
  } catch {
    ac = null;
  }
}
// کاتی لێدانی قورئان، یان بێدەنگ: هیچ دەنگێکی یاری نییە
const silent = () => S.sound === 'off' || quranOn();
const vol = () => {
  if (ac) {
    master.gain.value = silent() ? 0 : S.vol;
    musicG.gain.value = S.music * 0.5;
  }
};
function beep(f, d = 0.12, type = 'triangle', v = 0.25, to = f, at = 0, out = master) {
  if (!ac) return;
  const o = ac.createOscillator(),
    q = ac.createGain(),
    t = ac.currentTime + at;
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(to, t + d);
  q.gain.setValueAtTime(v, t);
  q.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(q).connect(out);
  o.start(t);
  o.stop(t + d);
}
function noise(d, v, f, to = f) {
  if (!ac) return;
  const n = ac.createBufferSource(),
    q = ac.createGain(),
    b = ac.createBiquadFilter(),
    t = ac.currentTime;
  n.buffer = ac.noise;
  n.loop = true;
  b.type = 'lowpass';
  b.frequency.setValueAtTime(f, t);
  b.frequency.exponentialRampToValueAtTime(to, t + d);
  q.gain.setValueAtTime(v, t);
  q.gain.exponentialRampToValueAtTime(0.001, t + d);
  n.connect(b).connect(q).connect(master);
  n.start(t);
  n.stop(t + d);
}
const SFX = {
  count: () => beep(440, 0.2),
  go: () => beep(880, 0.5),
  star: () => {
    beep(900, 0.09);
    beep(1350, 0.16, 'triangle', 0.25, 1350, 0.07);
  },
  coin: () => {
    beep(1180, 0.07, 'square', 0.08);
    beep(1570, 0.14, 'square', 0.08, 1570, 0.06);
  },
  nitro: () => {
    noise(0.9, 0.35, 500, 4200);
    beep(120, 0.7, 'sawtooth', 0.1, 520);
  },
  boost: () => beep(260, 0.6, 'sawtooth', 0.11, 1100),
  pow: () => {
    beep(520, 0.1);
    beep(780, 0.18, 'triangle', 0.25, 780, 0.09);
  },
  repair: () => [392, 494, 587].forEach((f, i) => beep(f, 0.14, 'sine', 0.3, f, i * 0.08)),
  bonus: () => [660, 880, 1100, 1320].forEach((f, i) => beep(f, 0.1, 'triangle', 0.22, f, i * 0.06)),
  shield: () => beep(1400, 0.3, 'sine', 0.25, 500),
  crash: () => {
    noise(0.35, 0.6, 2400, 200);
    beep(150, 0.25, 'square', 0.2, 55);
  },
  bump: () => {
    noise(0.15, 0.3, 900, 200);
    beep(110, 0.12, 'square', 0.12, 70);
  },
  skid1: () => noise(0.6, 0.25, 2600, 900),
  jump: () => beep(240, 0.4, 'sine', 0.3, 620),
  shift: () => {
    noise(0.06, 0.16, 900, 300);
    beep(150, 0.05, 'triangle', 0.1, 90);
  },
  land: () => {
    noise(0.18, 0.4, 500, 120);
  },
  lap: () => {
    beep(700, 0.1);
    beep(1050, 0.22, 'triangle', 0.25, 1050, 0.1);
  },
  out: () => beep(400, 0.6, 'sawtooth', 0.14, 110),
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => beep(f, 0.26, 'triangle', 0.26, f, i * 0.13)),
  lose: () => [440, 392, 349, 294].forEach((f, i) => beep(f, 0.3, 'triangle', 0.22, f, i * 0.2)),
  tap: () => beep(620, 0.05, 'sine', 0.12),
  note: () => beep(760, 0.09, 'sine', 0.1),
};
const sfx = (n) => {
  if (ac && !silent()) SFX[n]?.();
};
const ENGS = {
  sport: [58, 1.5, 128],
  super: [50, 2.01, 165],
  classic: [40, 0.5, 85],
  rally: [54, 1.01, 135],
  racing: [85, 2.02, 250],
  off: [36, 0.75, 78],
};
function engineSound() {
  if (!ac) return;
  const on = ['race', 'replay'].includes(G.st) && !(G.st === 'replay' && RP.pause),
    t = ac.currentTime;
  let sk = 0;
  engs.forEach((e, i) => {
    const c = G.st === 'replay' ? (i ? null : G.views[0].car) : G.hum[i];
    const v = c ? c.v / 11500 : 0,
      [b, m, k] = ENGS[c?.type] || ENGS.sport;
    e.q.gain.setTargetAtTime(on && c && !c.out ? (0.045 + v * 0.045) / (twoUp() ? 1.5 : 1) : 0, t, 0.08);
    if (!c) return;
    const ph = c.ph && G.st === 'race' ? c.ph : null,
      fake = ((v * 5.2) % 1) * 0.5 + 0.35 + v * 0.25, // ئۆتۆمۆبیلی بێ فیزیا: دەنگی گێڕەکان لە خێراییەوە
      rp = ph ? ph.rpm / ph.red : fake,
      f = G.P ? b * 0.62 + rp * k * 1.15 : b + v * k * (c.nOn ? 1.18 : 1),
      ld = ph ? ph.thr : 0.6;
    if (G.P) e.q.gain.setTargetAtTime(on && !c.out ? (0.035 + rp * 0.04 + ld * 0.025) / (twoUp() ? 1.5 : 1) : 0, t, 0.05);
    e.o.frequency.setTargetAtTime(f, t, 0.07);
    e.o2.frequency.setTargetAtTime(f * m, t, 0.07);
    e.f.frequency.setTargetAtTime(G.P ? 200 + rp * 520 + ld * 420 : 230 + v * 680, t, 0.08);
    if (on && ph) sk = Math.max(sk, ph.slip * 0.2);
    else if (on && c.h <= 0) sk = Math.max(sk, Math.abs(c.dr) > 0.3 ? 0.16 : c.brakeOn && v > 0.3 ? 0.09 : 0);
  });
  skidG.gain.setTargetAtTime(sk, t, 0.05);
  // با و باران
  const c0 = G.views[0]?.car,
    wv = on && c0 ? c0.v / 11500 : 0,
    wet = world.w === 'rain' ? 0.045 : world.w === 'storm' ? 0.1 : 0;
  windG.gain.setTargetAtTime(on || G.st === 'count' ? wv * wv * 0.07 + wet : 0, t, 0.15);
  windF.frequency.setTargetAtTime(wet ? 2600 : 380 + wv * 700, t, 0.2);
  // مۆسیقای پشتەوە: assets/audio/music-loop.mp3
  if (S.music > 0 && !musicBuf && !musicWait) {
    musicWait = true;
    fetch('assets/audio/music-loop.mp3')
      .then((r) => r.arrayBuffer())
      .then((b) => ac.decodeAudioData(b))
      .then((b) => (musicBuf = b))
      .catch(() => {});
  }
  const want = S.music > 0 && musicBuf && G.st !== 'pause';
  if (want && !musicSrc) {
    musicSrc = ac.createBufferSource();
    musicSrc.buffer = musicBuf;
    musicSrc.loop = true;
    musicSrc.connect(musicG);
    musicSrc.start();
  } else if (!want && musicSrc) {
    musicSrc.stop();
    musicSrc = null;
  }
}

export { ac, audio, engineSound, sfx, vol };
