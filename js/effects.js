/**
 * effects.js
 * گەرد، دووکەڵ، کەشوهەوا و ڕووناکی.
 */
import { confetti3 } from './renderer-3d.js';
import { g, gq } from './game-engine.js';
import { G, world } from './game-state.js';
import { dmgOn } from './physics.js';
import { S } from './settings.js';
import { $, COLORS, E, mk, mod } from './utils.js';

const cloud = mk(260, 110, (c) => {
  E(c, 70, 72, 56, 32, '#fff');
  E(c, 130, 52, 58, 46, '#fff');
  E(c, 192, 74, 54, 30, '#fff');
});
const glow = mk(128, 128, (c) => {
  const q = c.createRadialGradient(64, 64, 2, 64, 64, 62);
  q.addColorStop(0, '#fff6c8ee');
  q.addColorStop(0.3, '#ffe08a88');
  q.addColorStop(1, '#ffe08a00');
  c.fillStyle = q;
  c.fillRect(0, 0, 128, 128);
});
const shake = (c, n) => {
  const v = G.views[c.hum];
  if (v && !S.reduce) v.shake = Math.max(v.shake, n);
};
const pool = [];
function part(v, x, y, vx, vy, r, life, c, grow = 0) {
  if (v.parts.length > 90 || S.reduce) return {}; // شوێن نییە: گەردێکی بەتاڵ
  const p = pool.pop() || {};
  Object.assign(p, { x, y, vx, vy, r, life, max: life, c, grow, s: 0, txt: null });
  v.parts.push(p);
  return p;
}
function sparks(c) {
  const v = G.views[c.hum];
  if (v)
    for (let i = 0; i < 14; i++)
      part(
        v,
        0,
        -0.3,
        (Math.random() - 0.5) * 5,
        -Math.random() * 3,
        0.03 + Math.random() * 0.04,
        0.5,
        i % 2 ? '#ffd02e' : '#ff7a1a',
      ).s = 6;
}
function pop(c, k) {
  const v = G.views[c.hum];
  const q = { cone: '#ff7a1a', barrel: '#e8372c', hay: '#e9bd4e', rock: '#9a938c' }[k];
  if (v)
    for (let i = 0; i < 10; i++)
      part(v, 0, -0.2, (Math.random() - 0.5) * 6, -1 - Math.random() * 4, 0.05 + Math.random() * 0.06, 0.7, q).s = 8;
}
function floatText(v, t) {
  if (G.P) return pop3(v, t);
  const p = part(v, 0, -1.1, 0, -0.6, 0.1, 1.1, '#fff');
  if (p) p.txt = t;
}
/** نووسینی بچووکی سەر شاشە لە دیمەنی 3D */
function pop3(v, t) {
  const e = document.createElement('div');
  e.className = 'pop3';
  e.textContent = t;
  e.style.left = v.rect[0] + v.rect[2] / 2 + 'px';
  $('hud').append(e);
  setTimeout(() => e.remove(), 1100);
}
function confetti() {
  if (G.P) return S.reduce ? 0 : confetti3();
  for (const v of G.views)
    v.conf = S.reduce
      ? null
      : Array.from({ length: 70 }, (_, i) => ({
          x: Math.random(),
          y: -Math.random(),
          v: 0.25 + Math.random() * 0.35,
          p: i,
          k: COLORS[i % 6],
        }));
}
function effects(v, dt) {
  // شوێنی گەردەکان بە یەکەی پانی ئۆتۆمۆبیلە
  const c = v.car,
    m = c.v / 11000,
    R = Math.random,
    hq = gq() !== 'low';
  if (c.h <= 0 && hq) {
    for (const s of [-0.4, 0.4]) {
      if (Math.abs(c.dr) > 0.3 || (c.brakeOn && m > 0.35))
        if (R() < dt * 40) part(v, s, -0.05, R() - 0.5 - c.dr, -0.3 - R() * 0.5, 0.07, 0.7, '#ffffff90', 0.28);
      if (Math.abs(c.x) > 1.06 && m > 0.1 && R() < dt * 36)
        part(v, s, -0.04, (R() - 0.5) * 1.6, -0.6 - R(), 0.08, 0.55, G.T.env.snow ? '#ffffff' : G.T.env.g[1], 0.1);
      else if ((G.T.env.dirt || world.w === 'dust') && m > 0.25 && R() < dt * 22)
        part(v, s, -0.04, R() - 0.5, -0.25 - R() * 0.4, 0.07, 0.8, '#d9b98390', 0.3);
      if (world.w === 'rain' && m > 0.25 && R() < dt * 36)
        part(v, s * 1.1, -0.04, s * (1 + R()), -0.8 - R(), 0.035, 0.4, '#dff1ffc0', 0.03);
    }
  }
  if (c.dmg > 45 && dmgOn() && R() < dt * (c.dmg - 35) * 0.4)
    part(v, (R() - 0.5) * 0.3, -0.6, (R() - 0.5) * 0.4, -0.9, 0.06, 1.1, '#3a3f4c70', 0.16);
  for (let i = v.parts.length; i--;) {
    const p = v.parts[i];
    p.life -= dt;
    if (p.life <= 0) {
      pool.push(p);
      v.parts.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.s * dt;
    p.r += p.grow * dt;
  }
  if (v.conf)
    for (const q of v.conf) {
      q.y += q.v * dt;
      q.x += Math.sin(q.y * 9 + q.p) * 0.05 * dt;
      if (q.y > 1.05) q.y = -0.05;
    }
}
const bubble = (x, y, s) => {
  g.strokeStyle = '#7df0e2';
  g.lineWidth = Math.max(1.5, s * 0.02);
  g.fillStyle = '#7df0e22e';
  g.beginPath();
  g.ellipse(x, y - s * 0.34, s * 0.62, s * 0.5, 0, 0, 7);
  g.fill();
  g.stroke();
};
function weather(v, now, w, h, hor, cx, Kx, glows, me, night) {
  if (world.w === 'fog' || world.w === 'dust' || world.w === 'snow') {
    const k = world.w === 'dust' ? '226,186,120' : night ? '120,135,190' : '226,234,240',
      a = world.w === 'fog' ? 0.93 : 0.5,
      q = g.createLinearGradient(0, hor - h * 0.3, 0, hor + h * 0.33);
    q.addColorStop(0, `rgba(${k},0)`);
    q.addColorStop(0.5, `rgba(${k},${a})`);
    q.addColorStop(1, `rgba(${k},0)`);
    g.fillStyle = q;
    g.fillRect(-10, hor - h * 0.3, w + 20, h * 0.63);
  }
  if (world.dark) {
    const o = v.own || { x: cx, y: h * 0.9, w: 100 };
    if (night && G.st !== 'menu') {
      const ly = hor + h * 0.13,
        q = g.createRadialGradient(o.x, ly, h * 0.05, o.x, ly, h * 0.5);
      q.addColorStop(0, `rgba(8,12,46,.02)`);
      q.addColorStop(0.55, `rgba(8,12,46,${world.dark * 0.55})`);
      q.addColorStop(1, `rgba(8,12,46,${world.dark})`);
      g.fillStyle = q;
    } else g.fillStyle = night ? `rgba(8,12,46,${world.dark * 0.7})` : `rgba(255,120,60,${world.dark})`;
    g.fillRect(-10, -10, w + 20, h + 20);
    if (glows.length) {
      g.globalCompositeOperation = 'lighter';
      for (const [x, y, s, red] of glows) {
        g.globalAlpha = red ? 0.5 : 0.9;
        g.drawImage(glow, x - s / 2, y - s / 2, s, s);
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
  }
  const dens = gq() === 'low' ? 0.5 : 1,
    sp = S.reduce ? 0.3 : 1;
  if (world.w === 'snow') {
    g.fillStyle = '#ffffffe0';
    for (let i = 0; i < 50 * dens; i++) {
      const y = (i * 53 + now * (0.05 + (i % 4) * 0.015) * sp) % h,
        x = mod(i * 97 + Math.sin(now * 0.001 + i) * 20 - me.s * y * 0.2, w);
      g.fillRect(x, y, 3 + (i % 2), 3 + (i % 2));
    }
  }
  if (world.w === 'rain') {
    g.strokeStyle = '#d8ecff90';
    g.lineWidth = 1.5;
    g.beginPath();
    for (let i = 0; i < 80 * dens; i++) {
      const y = ((i * 71 + now * (0.9 + (i % 5) * 0.12) * sp) % (h + 40)) - 20,
        x = mod(i * 131 - me.s * y * 0.3, w);
      g.moveTo(x, y);
      g.lineTo(x - 3 - me.s * 6, y + 17);
    }
    g.stroke();
  }
  if (world.w === 'dust') {
    g.fillStyle = '#e8c68a80';
    for (let i = 0; i < 36 * dens; i++)
      g.fillRect(mod(i * 137 + now * (0.12 + (i % 4) * 0.04) * sp, w + 20) - 10, (i * 59) % h, 8 + (i % 3) * 5, 2);
  }
}

export { bubble, cloud, confetti, effects, floatText, pop, shake, sparks, weather };
