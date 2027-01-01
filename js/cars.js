/**
 * cars.js
 * ئۆتۆمۆبیلەکان، تایبەتمەندی و کێشانیان (پشتەوە بۆ یاری، 3D بۆ گەراج). لیستەکە لە data/cars.json.
 */
import { REAR, paintRear } from './car-paint.js';
import { S } from './settings.js';
import { D } from './storage.js';
import { E, P, R, hex, loadJSON, mk, shade } from './utils.js';

const TYPES = { sport: 'وەرزشی', super: 'سوپەر', classic: 'کلاسیک', rally: 'ڕالی', racing: 'پێشبڕکێ', off: 'شاخەوانی' };
// خێرایی، تاودان، کۆنتڕۆڵ، بریک
const CARS = []; // لە data/cars.json
async function loadCars() {
  CARS.push(...(await loadJSON('data/cars.json')).cars);
}
const RIMS = ['پێنج باڵ', 'بازنەیی', 'ئەستێرەیی', 'زێڕین'],
  TYRES = ['ئاسایی', 'وەرزشی', 'شاخەوانی'],
  SPOIL = ['بێ باڵ', 'بچووک', 'گەورە', 'دووانە'],
  LIGHTS = ['#ff4a3d', '#ffb020', '#48c6ff', '#b46bff'],
  LNAME = ['سوور', 'پرتەقاڵی', 'شین', 'مۆر'],
  STYLES = ['سادە', 'دوو هێڵ', 'ئاگر', 'خانەخانە'];
const UPG = ['بزوێنەر', 'خێرایی', 'کۆنتڕۆڵ', 'بریک'];
const allCars = () => [...CARS, ...D.cars],
  carOf = (id) => allCars().find((c) => c.id === id) || CARS[0];
const lookOf = (p, id = p.car) => ({ col: p.color, rim: 0, tyre: 0, sp: 2, light: 0, style: 1, ...p.look[id] });
const upOf = (p, id = p.car) => p.up[id] || [0, 0, 0, 0];
const stats = (car, up = [0, 0, 0, 0]) => ({
  max: (8600 + car.sp * 42) * S.speed * (1 + up[1] * 0.018 + up[0] * 0.008),
  acc: 0.2 + car.ac * 0.0022 + up[0] * 0.022,
  grip: 0.55 + car.ha * 0.005 + up[2] * 0.035,
  brk: 0.55 + car.br * 0.005 + up[3] * 0.06,
});
// وێنەی پشتەوەی ئۆتۆمۆبیل لە کاتی پێشبڕکێدا
const SHAPE = {
  // سەقف، پانی سەقف، پانی خوارەوە، لەش سەرەوە، لەش خوارەوە، تایە پانی، تایە بەرزی
  sport: [28, 68, 102, 104, 194, 62, 78],
  super: [46, 58, 112, 106, 194, 70, 84],
  classic: [14, 70, 86, 100, 192, 48, 70],
  rally: [18, 82, 98, 98, 190, 62, 82],
  racing: [60, 26, 40, 104, 186, 82, 112],
  off: [2, 92, 104, 84, 176, 70, 104],
};
const carSprite = (type, L) =>
  mk(320, 240, (c) => {
    const col = hex(L.col),
      d = shade(col, -0.32),
      l = shade(col, 0.35),
      [rt, rw, bw, bt, bb, ww, wh] = SHAPE[type],
      X = 160,
      lig = LIGHTS[L.light] || LIGHTS[0],
      f1 = type === 'racing',
      hw = f1 ? 84 : 138;
    E(c, X, 222, 150, 15, '#00000040');
    for (const s of [-1, 1]) {
      const x = s < 0 ? 16 : 304 - ww;
      R(c, x, 228 - wh, ww, wh, 16, '#20232e');
      const k = L.tyre === 2 ? 10 : L.tyre === 1 ? 22 : 14;
      for (let y = 236 - wh; y < 220; y += k) R(c, x + 7, y, ww - 14, L.tyre === 2 ? 6 : 4, 2, '#454b5e');
      if (L.rim === 3) R(c, s < 0 ? x + ww - 7 : x, 232 - wh, 7, wh - 12, 3, '#ffc21a');
    }
    if (f1) {
      R(c, 30, 150, 260, 12, 4, '#2b2f3d');
    }
    P(
      c,
      [
        [X - rw, rt + 14],
        [X + rw, rt + 14],
        [X + bw, bt + 14],
        [X - bw, bt + 14],
      ],
      d,
    );
    R(c, X - rw - 4, rt, rw * 2 + 8, 28, type === 'classic' ? 14 : 11, col);
    R(c, X - rw + 4, rt + 2, rw * 2 - 8, 7, 4, l);
    if (type === 'rally') {
      R(c, X - 22, rt - 10, 44, 14, 5, d);
      R(c, X - 16, rt - 6, 32, 6, 2, '#20232e');
    }
    if (type === 'off') {
      R(c, X - rw, rt - 2, rw * 2, 5, 2, '#20232e');
    }
    const gt = rt + 28;
    if (!f1) {
      P(
        c,
        [
          [X - rw + 10, gt],
          [X + rw - 10, gt],
          [X + bw - 20, bt + 8],
          [X - bw + 20, bt + 8],
        ],
        '#26345c',
      );
      P(
        c,
        [
          [X - rw + 10, gt],
          [X - rw + 44, gt],
          [X - bw + 50, bt + 8],
          [X - bw + 20, bt + 8],
        ],
        '#5d7bb8',
      );
    }
    const hy = f1 ? 62 : Math.min(bt - 16, gt + 34);
    E(c, X + (f1 ? 0 : 16), hy, 25, 27, '#fff');
    R(c, X - (f1 ? 24 : 10), hy, 52, 22, 0, f1 ? d : '#26345c');
    R(c, X + (f1 ? -4 : 12), hy - 27, 9, 24, 3, col);
    c.save();
    c.beginPath();
    if (c.roundRect) c.roundRect(X - hw, bt, hw * 2, bb - bt, type === 'off' || type === 'rally' ? 16 : 30);
    else c.rect(X - hw, bt, hw * 2, bb - bt);
    c.clip();
    c.fillStyle = col;
    c.fillRect(0, bt, 320, bb - bt);
    c.fillStyle = d;
    c.fillRect(0, bb - 30, 320, 40);
    c.fillStyle = l;
    c.fillRect(0, bt, 320, 8);
    if (L.style === 1) {
      c.fillStyle = '#fff';
      c.fillRect(143, bt, 12, 58);
      c.fillRect(165, bt, 12, 58);
    }
    if (L.style === 2)
      for (let i = 0; i < 8; i++)
        P(
          c,
          [
            [20 + i * 40, bb - 26],
            [40 + i * 40, bt + 8 + (i % 2) * 16],
            [58 + i * 40, bb - 26],
          ],
          i % 2 ? '#ffc21a' : '#ff7a1a',
        );
    if (L.style === 3)
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 16; i++) {
          c.fillStyle = (i + j) % 2 ? '#fff' : '#1c2340';
          c.fillRect(i * 20, bb - 50 + j * 12, 20, 12);
        }
    c.restore();
    const ly = bt + 20;
    if (type === 'classic')
      for (const x of [56, 264]) {
        E(c, x, ly + 16, 19, 19, '#dfe5ee');
        E(c, x, ly + 16, 14, 14, lig);
        E(c, x - 4, ly + 11, 5, 4, '#fff9');
      }
    else if (f1) R(c, X - 10, bt + 36, 20, 16, 4, lig);
    else if (type === 'super')
      for (const x of [34, 222]) {
        R(c, x, ly, 64, 14, 7, '#5c0d10');
        R(c, x + 4, ly + 3, 56, 7, 4, lig);
      }
    else if (type === 'off')
      for (const x of [28, 266]) {
        R(c, x, ly, 26, 46, 6, '#5c0d10');
        R(c, x + 4, ly + 4, 18, 38, 5, lig);
      }
    else
      for (const x of [36, 226]) {
        R(c, x, ly + 2, 58, 28, 12, '#5c0d10');
        R(c, x + 5, ly + 6, 48, 20, 9, lig);
        R(c, x + 10, ly + 8, 20, 7, 4, '#fff8');
      }
    if (type === 'off') {
      E(c, X, bt + 44, 38, 38, '#20232e');
      E(c, X, bt + 44, 22, 22, L.rim === 3 ? '#ffc21a' : '#c9d1de');
      E(c, X, bt + 44, 8, 8, '#20232e');
    } else if (!f1) {
      R(c, 112, bb - 22, 96, 24, 6, '#fff');
      R(c, 116, bb - 18, 88, 16, 4, '#ffd02e');
      for (let i = 0; i < 4; i++) E(c, 132 + i * 19, bb - 10, 4.5, 4.5, '#1c2340');
    }
    if (type === 'classic') R(c, 24, bb - 4, 272, 13, 6, '#dfe5ee');
    else if (!f1) R(c, 34, bb - 2, 252, 16, 8, '#2b2f3d');
    for (const x of f1 ? [160] : [92, 228]) {
      E(c, x, bb + 12, 11, 8, '#8d95a8');
      E(c, x, bb + 12, 6, 4, '#20232e');
    }
    const sp = f1 ? Math.max(1, L.sp) : L.sp,
      sy = f1 ? 92 : type === 'off' || type === 'classic' ? rt + 4 : bt - 32;
    if (sp) {
      const w = sp === 1 ? 108 : 136;
      for (const x of [62, 246]) {
        if (sp > 1) R(c, x, sy + 12, 12, bt - sy, 3, d);
      }
      R(c, X - w, sp === 1 ? bt - 12 : sy, w * 2, sp === 1 ? 12 : 20, 8, col);
      R(c, X - w + 8, sp === 1 ? bt - 10 : sy + 2, w * 2 - 16, 5, 3, l);
      if (sp === 3) {
        R(c, X - w, sy - 22, w * 2, 12, 6, d);
        R(c, X - w, sy - 22, 10, 40, 3, d);
        R(c, X + w - 10, sy - 22, 10, 40, 3, d);
      }
    }
  });
const spriteCache = new Map();
const isLocked = (p, c) => !!c.wins && p.st.wins < c.wins;
const carImg = (type, L) => {
  const k = type + JSON.stringify(L);
  if (!spriteCache.has(k)) {
    if (spriteCache.size > 60) spriteCache.clear();
    spriteCache.set(k, REAR[type] ? paintRear(type, L) : carSprite(type, L));
  }
  return spriteCache.get(k);
};
const MODEL = {
  // لەش (درێژی، بەرزی)، کابین، نیوەپانی، تایە، شوێنی تایەکان
  sport: {
    h: [
      [-2.15, 0.42],
      [-2.1, 0.95],
      [-1, 1.02],
      [0.95, 0.93],
      [2.05, 0.68],
      [2.2, 0.38],
    ],
    c: [
      [-1.45, 0.99],
      [-0.75, 1.42],
      [0.2, 1.42],
      [1.05, 0.92],
    ],
    w: 0.95,
    r: 0.4,
    a: 1.35,
  },
  super: {
    h: [
      [-2.1, 0.45],
      [-2.1, 1],
      [-0.9, 1],
      [0.9, 0.8],
      [2.2, 0.5],
      [2.3, 0.32],
    ],
    c: [
      [-1.3, 0.99],
      [-0.5, 1.28],
      [0.3, 1.28],
      [1.35, 0.74],
    ],
    w: 1.02,
    r: 0.42,
    a: 1.38,
  },
  classic: {
    h: [
      [-2.2, 0.45],
      [-2.15, 0.85],
      [-1.2, 1.02],
      [1, 1.02],
      [2, 0.95],
      [2.15, 0.5],
    ],
    c: [
      [-1.35, 1],
      [-1, 1.6],
      [0.3, 1.6],
      [0.75, 1],
    ],
    w: 0.9,
    r: 0.4,
    a: 1.35,
  },
  rally: {
    h: [
      [-1.9, 0.45],
      [-1.9, 1.05],
      [-1.4, 1.08],
      [0.85, 1],
      [1.9, 0.85],
      [2, 0.42],
    ],
    c: [
      [-1.85, 1.05],
      [-1.45, 1.62],
      [0.15, 1.62],
      [0.9, 0.99],
    ],
    w: 0.93,
    r: 0.43,
    a: 1.25,
  },
  racing: {
    h: [
      [-2.1, 0.3],
      [-2.05, 0.72],
      [-0.5, 0.9],
      [0.3, 0.62],
      [2, 0.4],
      [2.4, 0.25],
    ],
    c: [
      [-1.3, 0.78],
      [-0.6, 1.18],
      [-0.35, 1.18],
      [-0.1, 0.76],
    ],
    w: 0.42,
    r: 0.47,
    a: 1.45,
  },
  off: {
    h: [
      [-2, 0.65],
      [-2, 1.25],
      [-1.9, 1.28],
      [0.95, 1.25],
      [2, 1.15],
      [2.05, 0.62],
    ],
    c: [
      [-1.95, 1.25],
      [-1.85, 1.95],
      [0.35, 1.95],
      [0.8, 1.24],
    ],
    w: 0.98,
    r: 0.56,
    a: 1.3,
  },
};
function draw3d(c, W, H, yaw, type, L) {
  const M = MODEL[type],
    col = hex(L.col),
    cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    pt = 0.27,
    cp = Math.cos(pt),
    sp = Math.sin(pt),
    K = Math.min(W / 5.1, H / 3);
  const pj = ([x, y, z]) => {
    const X = x * cy + z * sy,
      Z = -x * sy + z * cy,
      Y = y - 0.75,
      dz = Z * cp + Y * sp,
      k = (K * 9) / (9 - dz);
    return [W / 2 + X * k, H * 0.52 - (Y * cp - Z * sp) * k, dz];
  };
  const face = (pts, k, force) => {
    const q = pts.map(pj);
    let a = 0;
    for (let i = 0; i < q.length; i++) {
      const b = q[(i + 1) % q.length];
      a += q[i][0] * b[1] - b[0] * q[i][1];
    }
    if (!force && a >= 0) return;
    c.fillStyle = k;
    c.strokeStyle = k;
    c.lineWidth = 0.8;
    c.beginPath();
    q.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
    c.closePath();
    c.fill();
    c.stroke();
  };
  const disc = (x, y, z, r, k) => {
    const p = [];
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * 6.283;
      p.push([x + Math.cos(a) * r, y + Math.sin(a) * r, z]);
    }
    face(p, k, true);
  };
  const wheel = (x, s) => {
    const z = s * (M.w < 0.6 ? 0.98 : M.w + 0.02),
      rim = ['#cfd7e3', '#aeb8c8', '#e6ebf2', '#ffc21a'][L.rim],
      r = M.r * (L.tyre === 2 ? 1.07 : 1);
    for (let k = 3; k >= 0; k--) disc(x, M.r, z - s * k * 0.1, r, '#20232e');
    if (L.tyre === 1) disc(x, M.r, z, r * 0.86, '#e8372c');
    disc(x, M.r, z, r * 0.78, '#20232e');
    disc(x, M.r, z, r * 0.68, rim);
    const n = [5, 0, 6, 5][L.rim];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + 0.3,
        b = L.rim === 2 ? 0.34 : 0.24;
      face(
        [
          [x, M.r, z],
          [x + Math.cos(a - b) * r * 0.62, M.r + Math.sin(a - b) * r * 0.62, z],
          [x + Math.cos(a + b) * r * 0.62, M.r + Math.sin(a + b) * r * 0.62, z],
        ],
        '#3b4254',
        true,
      );
    }
    if (!n) disc(x, M.r, z, r * 0.5, '#3b4254');
    disc(x, M.r, z, r * 0.14, '#20232e');
  };
  const near = cy > 0 ? 1 : -1; // لای نزیک
  // سێبەر
  c.fillStyle = '#0003';
  c.beginPath();
  [
    [-2.4, 0, -1.2],
    [2.5, 0, -1.2],
    [2.5, 0, 1.2],
    [-2.4, 0, 1.2],
  ]
    .map(pj)
    .forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  c.fill();
  for (const x of [-M.a, M.a]) wheel(x, -near);
  const w = M.w,
    wt = (y) => w * (1 - (y - M.c[0][1]) * 0.5),
    h = M.h,
    C = M.c;
  const bot = h[0][1] < 0.5 ? 0.24 : 0.45;
  face([...h.map((p) => [p[0], p[1], w]), [h.at(-1)[0], bot, w], [h[0][0], bot, w]].reverse(), shade(col, -0.12));
  face([...h.map((p) => [p[0], p[1], -w]), [h.at(-1)[0], bot, -w], [h[0][0], bot, -w]], shade(col, -0.12));
  if (L.style === 2)
    for (const s of [1, -1])
      if (s === near)
        for (let i = 0; i < 5; i++)
          face(
            [
              [1.9 - i * 0.5, 0.5, s * (w + 0.01)],
              [1.9 - i * 0.5, 0.72, s * (w + 0.01)],
              [1 - i * 0.5, 0.6, s * (w + 0.01)],
            ],
            i % 2 ? '#ffc21a' : '#ff7a1a',
            true,
          );
  if (L.style === 3)
    for (let i = 0; i < 12; i++)
      for (let j = 0; j < 2; j++)
        face(
          [
            [-1.9 + i * 0.32, 0.5 + j * 0.12, near * (w + 0.01)],
            [-1.58 + i * 0.32, 0.5 + j * 0.12, near * (w + 0.01)],
            [-1.58 + i * 0.32, 0.62 + j * 0.12, near * (w + 0.01)],
            [-1.9 + i * 0.32, 0.62 + j * 0.12, near * (w + 0.01)],
          ],
          (i + j) % 2 ? '#fff' : '#1c2340',
          true,
        );
  const strip = (a, b, wa, wb, k) =>
    face(
      [
        [a[0], a[1], wa],
        [b[0], b[1], wb],
        [b[0], b[1], -wb],
        [a[0], a[1], -wa],
      ],
      k,
    );
  strip([h[0][0], bot], h[0], w, w, '#2b2f3d');
  for (let i = 0; i < h.length - 1; i++) {
    const up = Math.abs(h[i + 1][0] - h[i][0]) > Math.abs(h[i + 1][1] - h[i][1]);
    strip(h[i], h[i + 1], w, w, up ? shade(col, 0.16) : shade(col, -0.2));
    if (L.style === 1)
      for (const o of [0.12, -0.3].map((v) => v * Math.min(1, w)))
        face(
          [
            [h[i][0], h[i][1] + 0.005, o + 0.18],
            [h[i + 1][0], h[i + 1][1] + 0.005, o + 0.18],
            [h[i + 1][0], h[i + 1][1] + 0.005, o],
            [h[i][0], h[i][1] + 0.005, o],
          ],
          '#fff',
        );
  }
  strip(h.at(-1), [h.at(-1)[0], bot], w, w, '#2b2f3d');
  // چراکان
  const fx = h.at(-1)[0] + 0.01,
    fy = h.at(-2)[1],
    rx = h[0][0] - 0.01,
    ry = h[1][1];
  for (const s of [1, -1]) {
    const a = s * w * 0.95,
      b = s * w * 0.5,
      o = s > 0 ? [a, b] : [b, a];
    face(
      [
        [fx - 0.06, fy - 0.05, o[0]],
        [fx, fy - 0.22, o[0]],
        [fx, fy - 0.22, o[1]],
        [fx - 0.06, fy - 0.05, o[1]],
      ],
      '#fff6c8',
    );
    face(
      [
        [rx, ry - 0.32, o[0]],
        [rx, ry - 0.12, o[0]],
        [rx, ry - 0.12, o[1]],
        [rx, ry - 0.32, o[1]],
      ],
      LIGHTS[L.light],
    );
  }
  for (const x of [-M.a, M.a]) wheel(x, near);
  const spoiler = () => {
    const v = type === 'racing' ? Math.max(1, L.sp) : L.sp;
    if (!v) return;
    const x = h[1][0] + 0.12,
      y = h[1][1] + (v === 1 ? 0.1 : 0.42),
      ww = type === 'racing' ? 0.85 : w;
    for (const s of [0.7, -0.7])
      face(
        [
          [x, h[1][1], s * ww],
          [x + 0.16, h[1][1], s * ww],
          [x + 0.1, y, s * ww],
          [x - 0.05, y, s * ww],
        ],
        shade(col, -0.35),
        true,
      );
    const bar = (q) => {
      face(
        [
          [x - 0.12, q, ww],
          [x + 0.3, q - 0.04, ww],
          [x + 0.3, q - 0.04, -ww],
          [x - 0.12, q, -ww],
        ],
        shade(col, 0.1),
        true,
      );
      face(
        [
          [x - 0.12, q - 0.1, ww],
          [x - 0.12, q, ww],
          [x - 0.12, q, -ww],
          [x - 0.12, q - 0.1, -ww],
        ],
        shade(col, -0.3),
      );
    };
    bar(y);
    if (v === 3) bar(y + 0.26);
  };
  // ڕیزبەندی کێشان بەپێی ئاراستە
  const fromFront = sy < 0;
  if (fromFront) spoiler();
  const gl = '#2a3a66',
    gl2 = '#4b66a4';
  for (const s of [1, -1]) {
    const p = C.map((q) => [q[0], q[1], s * wt(q[1])]);
    face(s > 0 ? p.reverse() : p, gl);
  }
  strip(C[0], C[1], wt(C[0][1]), wt(C[1][1]), gl2);
  strip(C[1], C[2], wt(C[1][1]), wt(C[2][1]), shade(col, 0.24));
  strip(C[2], C[3], wt(C[2][1]), wt(C[3][1]), gl2);
  if (!fromFront) spoiler();
}

export {
  isLocked,
  CARS,
  LNAME,
  RIMS,
  SPOIL,
  STYLES,
  TYPES,
  TYRES,
  UPG,
  allCars,
  carImg,
  carOf,
  draw3d,
  loadCars,
  lookOf,
  spriteCache,
  stats,
  upOf,
};
