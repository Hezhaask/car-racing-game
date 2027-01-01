/**
 * game-engine.js
 * بزوێنەر: سووڕی سەرەکی، قەبارەی شاشە و کێشانی دیمەن.
 */
import { CAM3, is3D, render3, size3 } from './renderer-3d.js';
import { engineSound } from './audio.js';
import { carImg } from './cars.js';
import { bubble, cloud, weather } from './effects.js';
import { CAMH, CAR_W, DEPTH, G, SEG, seg, world } from './game-state.js';
import { pollPads } from './gamepad.js';
import { dmgOn, update } from './physics.js';
import { replayUi, stepReplay } from './replay.js';
import { quranTick } from './quran.js';
import { S } from './settings.js';
import { saveS } from './storage.js';
import { BH, BW, SIZE, SPR } from './tracks.js';
import { hud, toast } from './ui.js';
import { $, E, P, clamp, coarse, hex, lerp, mod, shade, stage, ui } from './utils.js';

const GFX = { low: [70, 0.8, 0.5], medium: [105, 1.1, 0.8], high: [150, 1.6, 1], ultra: [210, 3, 1.2] };
let autoG = coarse ? 1 : 2;
const gq = () => (S.gfx === 'auto' ? ['low', 'medium', 'high', 'ultra'][autoG] : S.gfx);
let W = 0,
  H = 0,
  dpr = 1;
const cv = $('view'),
  g = cv.getContext('2d', { alpha: false });
function layoutViews() {
  const n = G.views.length;
  G.views.forEach((v, i) => {
    v.rect = n === 2 ? [i ? 0 : W / 2, 0, W / 2, H] : [0, 0, W, H];
    v.cx = null;
  });
}
const quad = (x1, y1, w1, x2, y2, w2, c) => {
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(x1 - w1, y1);
  g.lineTo(x2 - w2, y2);
  g.lineTo(x2 + w2, y2);
  g.lineTo(x1 + w1, y1);
  g.fill();
};
function clipDraw(im, x, y, w, h, clip, vw) {
  const vh = Math.min(h, clip - y);
  if (vh <= 0 || w < 1 || x > vw + 10 || x + w < -10) return false;
  g.drawImage(im, 0, 0, im.width, (im.height * vh) / h, x, y, w, vh);
  return true;
}
let shown3 = null;
const camNames = () => (is3D() ? CAM3 : CAM.map((c) => c[2]));
const CAM = [
  [1, 1, 'پشتەوە'],
  [1.65, 1.06, 'بەرز'],
  [0.62, 1, 'ناو ئۆتۆمۆبیل'],
  [1.25, 1.3, 'دوور'],
];
function renderAll(now) {
  const d3 = !!G.P && is3D();
  if (d3 !== shown3) {
    shown3 = d3;
    $('view3').hidden = !d3;
    cv.hidden = d3;
  }
  if (d3) return render3(now, W, H);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const v of G.views) {
    g.save();
    g.beginPath();
    g.rect(...v.rect);
    g.clip();
    g.translate(v.rect[0], v.rect[1]);
    render(v, now, v.rect[2], v.rect[3]);
    g.restore();
  }
  if (G.views.length === 2) {
    g.fillStyle = '#1c2340';
    g.fillRect(W / 2 - 3, 0, 6, H);
  }
}
function render(v, now, w, h) {
  const T = G.T,
    segs = T.segs,
    N = T.N,
    env = T.env,
    RW = T.RW,
    me = v.car,
    menu = G.st === 'menu';
  const tcx = menu ? w * ui.demoX : w / 2;
  v.cx = v.cx == null ? tcx : lerp(v.cx, tcx, 0.09);
  const cx = v.cx;
  if (v.shake > 0 && G.st !== 'pause')
    g.translate(Math.round((Math.random() - 0.5) * v.shake * 7), Math.round((Math.random() - 0.5) * v.shake * 7));
  const Kx = Math.min(h * 0.56, w * 0.44),
    Ky = Kx * 0.84,
    hor = h * 0.43,
    [ch, ck] = CAM[v.cam] || CAM[0],
    camH = CAMH * ch,
    PZ = camH * DEPTH * ck;
  const base = seg(me.d),
    bf = mod(me.d, SEG) / SEG,
    camY = camH + lerp(base.y, base.y2, bf) + me.h * 0.55,
    camX = me.x * RW * (v.cam === 2 ? 1 : 0.78),
    camZ = me.d - PZ;
  // ئاسمان
  const sk = g.createLinearGradient(0, 0, 0, hor);
  sk.addColorStop(0, world.sky[0]);
  sk.addColorStop(1, world.sky[1]);
  g.fillStyle = sk;
  g.fillRect(-10, -10, w + 20, h + 20);
  const night = world.time === 'night',
    clear = world.w === 'clear' || world.w === 'dust' || night;
  if (night) {
    g.fillStyle = '#fff';
    for (let i = 0; i < 46; i++) g.fillRect((i * 173.3) % w, (i * 61.7) % (hor * 0.8), i % 5 ? 2 : 3, i % 5 ? 2 : 3);
    E(g, w * 0.18, h * 0.17, h * 0.07, 0, '#fdfbe6');
    E(g, w * 0.18 + h * 0.03, h * 0.155, h * 0.06, 0, '#18215c');
  } else {
    if (clear)
      E(g, w * 0.18, world.time === 'day' ? h * 0.17 : h * 0.3, h * 0.085, 0, world.time === 'day' ? '#fff3a8' : '#fff8d6');
    for (let i = 0; i < 4; i++) {
      const cw = h * (0.34 + (i % 2) * 0.14),
        x = mod(i * w * 0.34 - v.sky * 0.5 + now * 0.004, w + cw * 2) - cw;
      g.globalAlpha = clear ? 0.92 : 0.6;
      g.drawImage(cloud, x, h * (0.05 + ((i * 37) % 23) / 100), cw, cw * 0.42);
      g.globalAlpha = 1;
    }
  }
  const tl = clamp((base.y2 - base.y) / SEG, -0.5, 0.5) * h * 0.12 - me.h * 0.012;
  world.bg.forEach((im, i) => {
    const bh = h * 0.44,
      bw = (bh * BW) / BH,
      o = mod((v.sky * (1 + i * 0.9) * h) / 360, bw);
    for (let x = -o; x < w + 10; x += bw) g.drawImage(im, x - 5, hor - bh * 0.78 + tl, bw + 1, bh);
  });
  g.fillStyle = env.g[0];
  g.fillRect(-10, hor + h * 0.08 + tl, w + 20, h);
  // ڕێگا
  const b = Math.floor(camZ / SEG),
    DRAW = (GFX[gq()][0] * (G.views.length > 1 ? 0.75 : 1)) | 0,
    rd = (q) => Math.round(q * dpr) / dpr;
  let x = 0,
    dx = -((segs[mod(b, N)].c * mod(camZ, SEG)) / SEG),
    maxy = h + 10;
  for (const s of v.touched || []) s.cars.length = 0;
  v.touched = [];
  for (const c of G.cars) {
    const q = seg(c.d),
      rel = c.d - me.d,
      wr = rel - Math.round(rel / T.L) * T.L;
    c.rz = me.d + wr - camZ;
    if (c.out && c.v < 50 && c !== me) continue;
    q.cars.push(c);
    v.touched.push(q);
  }
  let gh = null;
  if (G.ghost && G.st !== 'count') {
    const i = Math.min(G.ghost.length / 2 - 1, Math.floor(G.t * 10)),
      d = G.ghost[i * 2],
      e = G.ghost[Math.min(G.ghost.length - 2, i * 2 + 2)],
      f = (G.t * 10) % 1;
    gh = { d: lerp(d, e, f), x: G.ghost[i * 2 + 1] };
    gh.s = seg(gh.d);
    const rel = gh.d - me.d;
    gh.rz = me.d + rel - Math.round(rel / T.L) * T.L - camZ;
  }
  const list = [],
    zn = DEPTH * 60,
    finSeg = isFinite(G.finish) ? mod(Math.floor(G.finish / SEG), N) : 0;
  for (let n = 0; n < DRAW; n++) {
    const s = segs[mod(b + n, N)],
      z = (b + n) * SEG - camZ,
      p = s.p,
      q = s.q,
      z1 = Math.max(z, zn),
      z2 = z + SEG;
    p.s = DEPTH / z1;
    p.x = cx + p.s * (x - camX) * Kx;
    p.y = rd(hor - p.s * (s.y - camY) * Ky);
    x += dx;
    dx += s.c;
    q.s = DEPTH / Math.max(z2, zn);
    q.x = cx + q.s * (x - camX) * Kx;
    q.y = rd(hor - q.s * (s.y2 - camY) * Ky);
    s.clip = maxy;
    s.z = z;
    s.n = n;
    list.push(s);
    if (z2 < zn || q.y >= maxy || q.y >= p.y) continue;
    const alt = (s.i >> 2) & 1,
      w1 = p.s * RW * Kx,
      w2 = q.s * RW * Kx;
    g.fillStyle = env.g[alt];
    g.fillRect(-10, q.y, w + 20, p.y - q.y);
    quad(p.x, p.y, w1 * 1.11, q.x, q.y, w2 * 1.11, env.k[alt]);
    quad(p.x, p.y, w1, q.x, q.y, w2, env.r[alt]);
    if (s.i === finSeg || s.i === finSeg + 1)
      for (let c = 0; c < 10; c++)
        quad(
          p.x + w1 * (c - 4.5) * 0.2,
          p.y,
          w1 * 0.1,
          q.x + w2 * (c - 4.5) * 0.2,
          q.y,
          w2 * 0.1,
          (c + s.i) % 2 ? '#fff' : '#1c2340',
        );
    else if (alt && n < 110 && !env.dirt)
      for (const l of [-0.333, 0.333]) quad(p.x + w1 * l, p.y, w1 * 0.018, q.x + w2 * l, q.y, w2 * 0.018, '#ffffffd0');
    if (world.w === 'rain' && n < 60 && s.i % 3 === 0)
      quad(
        p.x + w1 * (((s.i * 37) % 13) - 6) * 0.13,
        p.y,
        w1 * 0.1,
        q.x + w2 * (((s.i * 37) % 13) - 6) * 0.13,
        q.y,
        w2 * 0.1,
        '#ffffff1c',
      );
    if (s.boost != null)
      quad(
        p.x + w1 * s.boost,
        p.y,
        w1 * 0.2,
        q.x + w2 * s.boost,
        q.y,
        w2 * 0.2,
        (s.i + Math.floor(now / 90)) % 2 ? '#ffd02e' : '#ff7a1a',
      );
    if (s.ramp != null) {
      const e = [0, 90, 190, 300, 420, 560],
        u = p.s * Ky * e[s.ri],
        u2 = q.s * Ky * e[s.ri + 1];
      quad(p.x + w1 * s.ramp, p.y - u, w1 * 0.3, q.x + w2 * s.ramp, q.y - u2, w2 * 0.3, s.ri % 2 ? '#ffffff' : '#2478e8');
      s.rampTop = s.ri === 4;
    }
    if (s.ob && s.ob.oil && !(s.ob.t > G.clock)) {
      g.fillStyle = '#15171fcc';
      g.beginPath();
      g.ellipse(p.x + w1 * s.ob.x, (p.y + q.y) / 2, w1 * 0.15, Math.max(1, w1 * 0.022), 0, 0, 7);
      g.fill();
    }
    maxy = Math.min(maxy, q.y);
  }
  // شتەکان لە دوورەوە بۆ نزیک
  const glows = [],
    mySeg = mod(Math.floor(me.d / SEG), N);
  const spr = (im, p, o, size, clip, a) => {
    const sw = size * p.s * Kx,
      sh = (sw * im.height) / im.width;
    return clipDraw(
      im,
      p.x + o * RW * p.s * Kx + (a < 0 ? -sw : a > 0 ? 0 : -sw / 2),
      p.y - sh * (a ? 0.98 : 0.93),
      sw,
      sh,
      clip,
      w,
    );
  };
  for (let n = list.length - 1; n >= 0; n--) {
    const s = list[n],
      p = s.p;
    if (s.z > DEPTH * 250)
      for (const [k, o] of s.d) {
        const ok = spr(SPR[k], p, o, SIZE[k], s.clip, o < 0 ? -1 : 1);
        if (ok && night && k === 'lamp' && n < 90) {
          const sw = SIZE.lamp * p.s * Kx,
            gy = p.y - sw * 3.35;
          if (gy < s.clip) glows.push([p.x + o * RW * p.s * Kx + (o < 0 ? -sw * 0.78 : sw * 0.22), gy, sw * 1.9]);
        }
      }
    if (s.z > PZ * 0.9) {
      if (s.ob && !s.ob.oil && !(s.ob.t > G.clock)) spr(SPR[s.ob.k], p, s.ob.x, SIZE[s.ob.k], s.clip, 0);
      for (const it of s.it)
        if (!(it.t > G.clock)) {
          const sz = SIZE[it.k] * p.s * Kx,
            im = SPR[it.k],
            sq = it.k === 'star' || it.k === 'coin' ? 0.35 + 0.65 * Math.abs(Math.cos(now * 0.003 + s.i)) : 1,
            hh = (sz * im.height) / im.width;
          clipDraw(
            im,
            p.x + it.x * RW * p.s * Kx - (sz * sq) / 2,
            p.y - hh * (1.3 + Math.sin(now * 0.004 + s.i) * 0.08),
            sz * sq,
            hh,
            s.clip,
            w,
          );
        }
    }
    if (s.i === finSeg) gate(s, Kx, RW, '#e8372c', true);
    else if (G.mode === 'speed' && [1, 2, 3].some((q) => s.i === Math.floor((N * q) / 4))) gate(s, Kx, RW, '#1fa94c', false);
    if (gh && gh.s === s && gh.rz > 300) {
      g.globalAlpha = 0.42;
      spr(carImg(me.type, me.look), at(gh, s), gh.x, CAR_W, s.clip, 0);
      g.globalAlpha = 1;
    }
    if (s.cars.length > 1) s.cars.sort((a, b) => b.rz - a.rz);
    for (const c of s.cars) {
      if (c === me) {
        own(v, now, cx, hor, Kx, Ky, camX, camH, PZ, w, h);
        continue;
      }
      if (c.rz < 300 || Math.abs(c.rz - s.z) > SEG * 2) continue;
      const q = at(c, s);
      q.y -= c.h * q.s * Ky;
      spr(carImg(c.type, c.look), q, c.x, CAR_W, s.clip, 0);
      if (night) {
        const sw = CAR_W * q.s * Kx,
          qx = q.x + c.x * RW * q.s * Kx;
        if (q.y - sw * 0.3 < s.clip)
          glows.push([qx - sw * 0.3, q.y - sw * 0.3, sw * 0.5, 1], [qx + sw * 0.3, q.y - sw * 0.3, sw * 0.5, 1]);
      }
      if (c.shield > 0) bubble(q.x + c.x * RW * q.s * Kx, q.y, CAR_W * q.s * Kx);
      if (G.cfg && n < 70 && n > 6) {
        const fs = clamp(CAR_W * q.s * Kx * 0.16, 9, 20);
        if (fs > 9.5) {
          g.font = `700 ${fs}px "Noto Kufi Arabic",Tahoma`;
          g.textAlign = 'center';
          g.fillStyle = '#fff';
          g.strokeStyle = '#1c2340';
          g.lineWidth = 3;
          const ty = q.y - CAR_W * q.s * Kx * 0.82;
          if (ty < s.clip) {
            g.strokeText(c.name, q.x + c.x * RW * q.s * Kx, ty);
            g.fillText(c.name, q.x + c.x * RW * q.s * Kx, ty);
          }
        }
      }
    }
  }
  weather(v, now, w, h, hor, cx, Kx, glows, me, night);
  const fast = me.nOn || me.boost > 0;
  if (fast && !S.reduce) {
    if (gq() === 'high' || gq() === 'ultra') {
      const r = v.rect;
      g.globalAlpha = 0.25;
      g.drawImage(cv, r[0] * dpr, r[1] * dpr, w * dpr, h * dpr, -w * 0.02, -h * 0.02, w * 1.04, h * 1.04);
      g.globalAlpha = 1;
    }
    g.strokeStyle = '#ffffffb0';
    g.lineWidth = 3;
    g.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = i * 0.393 + ((now * 0.01) % 1),
        r1 = h * (0.55 + ((i * 7) % 5) * 0.06),
        r2 = r1 + h * 0.25;
      g.moveTo(cx + Math.cos(a) * r1 * 1.3, hor + Math.sin(a) * r1);
      g.lineTo(cx + Math.cos(a) * r2 * 1.3, hor + Math.sin(a) * r2);
    }
    g.stroke();
  }
  if (v.conf)
    for (const q of v.conf) {
      g.fillStyle = q.k;
      g.fillRect(q.x * w, q.y * h, 9, 5 + 5 * Math.abs(Math.sin(q.y * 20 + q.p)));
    }
}
const at = (c, s) => {
  const t = clamp((c.rz - s.z) / SEG, 0, 1);
  return { s: lerp(s.p.s, s.q.s, t), x: lerp(s.p.x, s.q.x, t), y: lerp(s.p.y, s.q.y, t) };
};
function gate(s, Kx, RW, col, chk) {
  const w = RW * 1.2 * s.p.s * Kx,
    h = w * 0.62,
    t = h * 0.26;
  if (w < 8 || s.p.y - h > s.clip || s.z < 100) return;
  const x = s.p.x - w,
    y = s.p.y - h,
    pw = w * 0.05,
    vh = Math.min(h, s.clip - y);
  g.fillStyle = col;
  g.fillRect(x - pw, y, pw * 2, vh);
  g.fillRect(x + w * 2 - pw, y, pw * 2, vh);
  if (!chk) {
    g.fillRect(x, y, w * 2, Math.min(t * 0.8, vh));
    return;
  }
  const n = 16,
    c = (w * 2) / n;
  for (let r = 0; r < 2; r++)
    for (let i = 0; i < n; i++) {
      g.fillStyle = (i + r) % 2 ? '#fff' : '#1c2340';
      g.fillRect(x + i * c, y + (r * t) / 2, c + 1, t / 2 + 1);
    }
}
function own(v, now, cx, hor, Kx, Ky, camX, camH, PZ, vw, vh) {
  const me = v.car,
    sc = DEPTH / PZ,
    w = CAR_W * sc * Kx,
    h = w * 0.75,
    x = cx + (me.x * G.T.RW - camX) * sc * Kx,
    y0 = hor + camH * sc * Ky,
    lift = me.h * 0.45 * sc * Ky,
    y = y0 - lift,
    m = me.v / 11000;
  v.own = { x, y, w };
  if (v.cam === 2 && G.st !== 'menu') {
    hood(me, vw, vh);
    return;
  }
  if (me.h > 0) E(g, x, y0 - h * 0.06, w * 0.44, h * 0.07, '#0005');
  const j = m > 0.05 && G.st !== 'pause' ? Math.sin(now * 0.06) * m * 1.2 : 0,
    fast = me.nOn || me.boost > 0;
  g.save();
  g.translate(x, y + j);
  g.rotate(me.s * 0.09 * Math.min(1, 0.4 + m) + me.dr * 0.12);
  g.transform(1, 0, -me.s * 0.06 - me.dr * 0.16, 1, 0, 0);
  if (fast)
    for (const s of [-1, 1]) {
      const l = h * (0.35 + Math.random() * 0.2),
        a = me.nOn ? '#2f9bff' : '#ff7a1a',
        b = me.nOn ? '#d6f0ff' : '#ffe680';
      P(
        g,
        [
          [s * w * 0.21 - w * 0.06, -h * 0.08],
          [s * w * 0.21 + w * 0.06, -h * 0.08],
          [s * w * 0.21, l],
        ],
        a,
      );
      P(
        g,
        [
          [s * w * 0.21 - w * 0.03, -h * 0.08],
          [s * w * 0.21 + w * 0.03, -h * 0.08],
          [s * w * 0.21, l * 0.6],
        ],
        b,
      );
    }
  g.drawImage(carImg(me.type, me.look), -w / 2, -h * 0.93, w, h);
  if (me.brakeOn) for (const s of [-1, 1]) E(g, s * w * 0.297, -h * 0.35, w * 0.13, h * 0.09, '#ff8a7acc');
  if (me.dmg > 40 && dmgOn()) {
    g.strokeStyle = '#15171fb0';
    g.lineWidth = Math.max(1, w * 0.008);
    g.beginPath();
    for (let i = 0; i < Math.floor(me.dmg / 16); i++) {
      const a = (((i * 0.37) % 1) - 0.5) * w * 0.7,
        b = -h * (0.25 + ((i * 0.29) % 0.25));
      g.moveTo(a, b);
      g.lineTo(a + w * 0.05, b + h * 0.05);
      g.lineTo(a + w * 0.02, b + h * 0.1);
      g.lineTo(a + w * 0.09, b + h * 0.14);
    }
    g.stroke();
  }
  g.restore();
  if (me.shield > 0) bubble(x, y, w);
  for (const p of v.parts) {
    g.globalAlpha = clamp(p.life / p.max, 0, 1);
    if (p.txt) {
      g.font = `900 ${Math.round(w * 0.16)}px "Noto Kufi Arabic",Tahoma`;
      g.textAlign = 'center';
      g.lineWidth = 5;
      g.strokeStyle = '#1c2340';
      g.fillStyle = '#ffd02e';
      g.strokeText(p.txt, x, y + p.y * w);
      g.fillText(p.txt, x, y + p.y * w);
    } else E(g, x + p.x * w, y + p.y * w, p.r * w, 0, p.c);
  }
  g.globalAlpha = 1;
}
function hood(c, w, h) {
  const k = hex(c.look.col),
    s = c.s * w * 0.012;
  P(
    g,
    [
      [w * 0.12 + s, h + 4],
      [w * 0.24 + s, h * 0.86],
      [w * 0.76 + s, h * 0.86],
      [w * 0.88 + s, h + 4],
    ],
    k,
  );
  P(
    g,
    [
      [w * 0.24 + s, h * 0.86],
      [w * 0.76 + s, h * 0.86],
      [w * 0.78 + s, h * 0.885],
      [w * 0.22 + s, h * 0.885],
    ],
    shade(k, 0.35),
  );
  if (c.look.style === 1)
    for (const o of [-0.04, 0.015])
      P(
        g,
        [
          [w * (0.5 + o) + s, h * 0.86],
          [w * (0.525 + o) + s, h * 0.86],
          [w * (0.53 + o) + s, h + 4],
          [w * (0.49 + o) + s, h + 4],
        ],
        '#fff',
      );
}
let turned = false,
  side = 1;
const setSide = (v) => {
  side = v;
};
function layout() {
  const w = innerWidth,
    h = innerHeight,
    port = h > w;
  turned = port && (coarse || w < 560);
  if (turned) {
    W = h;
    H = w;
  } else {
    W = w;
    H = port ? Math.min(h, Math.round(w * 0.62)) : h;
  }
  stage.style.width = W + 'px';
  stage.style.height = H + 'px';
  stage.style.transform = 'translate(-50%,-50%)' + (turned ? ` rotate(${side * 90}deg)` : '');
  stage.classList.toggle('turned', turned);
  const u = clamp(Math.min(H / 375, W / 700), 0.86, 6) * 13.5 * S.text * (S.smart ? 1.12 : 1);
  stage.style.fontSize = u.toFixed(2) + 'px';
  // دوگمەکان لە شاشەی گەورەدا لەگەڵ شاشەکە گەورە نابن؛ قەبارەی پەنجە هەر هەمان شتە
  stage.style.setProperty('--bz', (clamp(Math.min(H / 375, W / 700), 0.86, 1.7) * 8.8 * S.btnSize).toFixed(2) + 'px');
  const q = GFX[gq()][1];
  dpr = Math.min(devicePixelRatio || 1, q);
  const lim = gq() === 'ultra' ? 8.3e6 : gq() === 'high' ? 3.7e6 : 2.1e6;
  if (W * H * dpr * dpr > lim) dpr = Math.sqrt(lim / (W * H));
  size3(W, H, dpr);
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  layoutViews();
}
let rzT;
addEventListener('resize', () => {
  clearTimeout(rzT);
  rzT = setTimeout(layout, 60);
});
let last = 0,
  slow = 0;
const startLoop = () =>
  requestAnimationFrame((t) => {
    last = t;
    frame(t);
  });
function frame(now) {
  requestAnimationFrame(frame);
  const raw = now - last,
    dt = Math.min(0.05, raw / 1000);
  last = now;
  pollPads();
  const hidden = !$('screen').hidden && !ui.live;
  if (G.st === 'replay') stepReplay(dt);
  else if (G.st !== 'pause' && !(hidden && G.st === 'menu') && G.T) update(dt);
  if (!hidden && G.T) renderAll(now);
  if (['race', 'count', 'over'].includes(G.st)) hud(now);
  if (G.st === 'replay') replayUi();
  engineSound();
  quranTick(now);
  ui.tick?.(now);
  if (S.gfx === 'auto' && G.st === 'race' && raw < 200) {
    if (raw > 27) slow++;
    else slow = Math.max(0, slow - 0.34);
    if (slow > 50 && autoG > 0) {
      autoG--;
      slow = 0;
      layout();
    }
  }
}
const nextCam = () => {
  S.cam = (S.cam + 1) % camNames().length;
  saveS();
  for (const v of G.views) v.cam = S.cam;
  toast('کامێرا: ' + camNames()[S.cam], 1100);
};

export { GFX, camNames, H, W, g, gq, layout, layoutViews, nextCam, setSide, side, startLoop, turned };
