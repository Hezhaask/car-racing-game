/**
 * utils.js
 * یارمەتیدەرە هاوبەشەکان: بیرکاری، نووسین، کێشان و تۆمارگەی شاشە و کردارەکان. ئەم فایلە هیچ فایلێکی تر import ناکات.
 */

const $ = (id) => document.getElementById(id);
const ku = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  lerp = (a, b, t) => a + (b - a) * t,
  mod = (a, n) => ((a % n) + n) % n;
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const rng = (s) => {
  s = ((s * 7919 + 13) % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};
const fmt = (t) => {
  if (t == null || !isFinite(t)) return '—';
  const m = Math.floor(t / 60),
    s = (t % 60).toFixed(1).padStart(4, '0');
  return ku(`${m}:${s}`);
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const coarse = matchMedia('(pointer:coarse)').matches;
const hex = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#e8372c');
const COLORS = ['#e8372c', '#ffc21a', '#2478e8', '#ff6fae', '#8a4be0', '#19b5a5'];
const CNAME = ['سوور', 'زەرد', 'شین', 'پەمەیی', 'مۆر', 'پیرۆزەیی'];
const RANK = ['یەکەم', 'دووەم', 'سێیەم', 'چوارەم', 'پێنجەم', 'شەشەم', 'حەوتەم', 'هەشتەم'];
const mk = (w, h, f) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  return c;
};
const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16),
    t = k < 0 ? 0 : 255,
    a = Math.abs(k),
    f = (s) => Math.round(lerp((n >> s) & 255, t, a));
  return `rgb(${f(16)},${f(8)},${f(0)})`;
};
const E = (c, x, y, a, b, col) => {
  c.fillStyle = col;
  c.beginPath();
  c.ellipse(x, y, a, b || a, 0, 0, 7);
  c.fill();
};
const R = (c, x, y, w, h, r, col) => {
  c.fillStyle = col;
  c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, r);
  else c.rect(x, y, w, h);
  c.fill();
};
const P = (c, pts, col) => {
  c.fillStyle = col;
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  c.closePath();
  c.fill();
};
const win = (c, x, y, w, h, nx, ny, on, off) => {
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      c.fillStyle = (i * 7 + j * 5) % 4 ? on : off;
      c.fillRect(x + (i * w) / nx + (w / nx) * 0.2, y + (j * h) / ny + (h / ny) * 0.2, (w / nx) * 0.6, (h / ny) * 0.55);
    }
};
const pick2 = (r, a) => a[Math.floor(r() * a.length)];
const stage = $('stage');
const ui = { demoX: 0.255, scr: 'home', arg: null, stack: [] };
const pct = (v) => ku(Math.round(v * 100)) + '٪';
const fields = new Map(); // کارکردی خانەکانی نووسین
const VERSION = 3; // لەگەڵ service-worker.js پێکەوە بیگۆڕە
const SCR = {}; // شاشەکان: هەر فایلێک شاشەی خۆی تۆمار دەکات
const nz = (v, a, b, d) => {
  v = Number(v);
  return isFinite(v) ? clamp(v, a, b) : d;
};
const shadeHex = (h, k) =>
  '#' +
  shade(h, k)
    .match(/\d+/g)
    .map((v) => (+v).toString(16).padStart(2, '0'))
    .join('');
const A = {}; // کردارەکانی دوگمەکان (data-act)
async function loadJSON(u) {
  const r = await fetch(u);
  if (!r.ok) throw new Error(u + ' ' + r.status);
  return r.json();
}

export {
  VERSION,
  $,
  A,
  CNAME,
  COLORS,
  E,
  P,
  R,
  RANK,
  SCR,
  clamp,
  coarse,
  esc,
  fields,
  fmt,
  hex,
  ku,
  lerp,
  loadJSON,
  mk,
  mod,
  nz,
  pct,
  pick,
  pick2,
  rng,
  shade,
  shadeHex,
  stage,
  ui,
  uid,
  win,
};
