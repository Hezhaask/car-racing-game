/**
 * car-3d.js
 * مۆدێلی 3D ی ئۆتۆمۆبیلەکان: لەشی خوار و خێچ، شووشە، چرا، ناوەوە و تایەی سووڕاو.
 * هەموو شێوەکان بە کۆد دروست دەکرێن و دیزاینی تایبەتی ئەم یارییەن.
 */
import { CHASSIS } from './vehicle-physics.js';
import { Build, THREE, canvasTex, sheet } from './mesh-tools.js';
import { clamp, hex, lerp, shade } from './utils.js';

const LAMPS = ['#ff2418', '#ff8a12', '#2fb0ff', '#a050ff'];
/*
 * x: پێشەوە +. top: هێڵی سەرەوەی لەش. cab: [پێش شووشە، پێش سەقف، کۆتایی سەقف، کۆتایی شووشە]
 * ch: بەرزیی سەقف. w: نیوەپانی. wr: نیوەپانی سەقف. sill: ژێر. R: تایە. tail/head: شێوەی چرا [لا، خوار، لا، سەر]
 */
const BODY = {
  sport: {
    top: [
      [-2.2, 0.72],
      [-2.12, 0.93],
      [-1.4, 0.98],
      [-0.4, 0.92],
      [0.7, 0.86],
      [1.6, 0.74],
      [2.1, 0.56],
      [2.25, 0.42],
    ],
    cab: [1.02, 0.18, -0.72, -1.62],
    ch: 1.27,
    w: 0.93,
    wr: 0.56,
    tail: [0.5, 0.62, 0.94, 0.82],
    head: [0.52, 0.62, 0.96, 0.9],
    seat: -0.25,
  },
  super: {
    top: [
      [-2.25, 0.7],
      [-2.15, 0.9],
      [-1.5, 0.96],
      [-0.6, 0.86],
      [0.5, 0.76],
      [1.5, 0.64],
      [2.15, 0.46],
      [2.35, 0.32],
    ],
    cab: [1.25, 0.32, -0.5, -1.75],
    ch: 1.14,
    w: 0.99,
    wr: 0.52,
    tail: [0.0, 0.7, 0.95, 0.8],
    head: [0.56, 0.6, 0.97, 0.86],
    seat: -0.05,
  },
  classic: {
    top: [
      [-2.2, 0.66],
      [-2.1, 0.84],
      [-1.5, 0.95],
      [-0.5, 0.95],
      [0.6, 0.94],
      [1.5, 0.88],
      [2.05, 0.76],
      [2.18, 0.58],
    ],
    cab: [0.78, 0.36, -0.78, -1.3],
    ch: 1.4,
    w: 0.84,
    wr: 0.6,
    tail: [0.66, 0.45, 0.93, 0.8],
    head: [0.62, 0.5, 0.94, 0.9],
    seat: -0.3,
    chrome: 1,
    round: 1,
  },
  rally: {
    top: [
      [-1.98, 0.8],
      [-1.92, 1.0],
      [-1.6, 1.03],
      [-0.5, 0.98],
      [0.7, 0.93],
      [1.5, 0.82],
      [1.95, 0.66],
      [2.08, 0.48],
    ],
    cab: [0.98, 0.34, -1.25, -1.85],
    ch: 1.43,
    w: 0.91,
    wr: 0.64,
    tail: [0.72, 0.5, 0.96, 0.95],
    head: [0.5, 0.56, 0.95, 0.9],
    seat: -0.25,
    scoop: 1,
    mud: 1,
  },
  racing: {
    top: [
      [-2.1, 0.46],
      [-1.9, 0.68],
      [-1.2, 0.82],
      [-0.5, 0.74],
      [0.5, 0.58],
      [1.3, 0.46],
      [2.1, 0.32],
      [2.5, 0.2],
    ],
    w: 0.4,
    open: 1,
    tail: [0.0, 0.5, 0.3, 0.75],
    head: null,
    seat: -0.05,
  },
  off: {
    top: [
      [-2.05, 1.0],
      [-2.0, 1.22],
      [-1.6, 1.26],
      [-0.4, 1.24],
      [0.75, 1.22],
      [1.6, 1.16],
      [2.0, 1.02],
      [2.08, 0.82],
    ],
    cab: [0.92, 0.55, -1.55, -1.9],
    ch: 1.9,
    w: 0.92,
    wr: 0.74,
    sill: 0.56,
    tail: [0.76, 0.4, 0.96, 0.95],
    head: [0.6, 0.55, 0.93, 0.92],
    seat: -0.25,
    rack: 1,
    spare: 1,
  },
  tofan: {
    base: 'super',
    top: [
      [-2.2, 0.68],
      [-2.12, 0.9],
      [-1.5, 0.98],
      [-0.7, 0.86],
      [0.45, 0.74],
      [1.45, 0.66],
      [2.15, 0.44],
      [2.36, 0.3],
    ],
    cab: [1.34, 0.28, -0.36, -1.5],
    ch: 1.12,
    w: 1.0,
    wr: 0.48,
    tail: [0.44, 0.62, 0.95, 0.78],
    head: [0.6, 0.58, 0.97, 0.92],
    seat: 0.0,
  },
  shepol: {
    base: 'super',
    top: [
      [-2.3, 0.62],
      [-2.2, 0.82],
      [-1.5, 0.94],
      [-0.6, 0.84],
      [0.5, 0.76],
      [1.5, 0.7],
      [2.1, 0.52],
      [2.32, 0.34],
    ],
    cab: [1.15, 0.2, -0.5, -1.9],
    ch: 1.15,
    w: 0.97,
    wr: 0.54,
    tail: [0.56, 0.5, 0.92, 0.76],
    head: [0.58, 0.6, 0.95, 0.96],
    seat: -0.05,
    round: 1,
  },
  pasha: {
    base: 'super',
    top: [
      [-2.25, 0.66],
      [-2.15, 0.9],
      [-1.5, 1.0],
      [-0.5, 0.94],
      [0.5, 0.86],
      [1.4, 0.78],
      [2.0, 0.62],
      [2.22, 0.4],
    ],
    cab: [1.1, 0.22, -0.55, -1.7],
    ch: 1.2,
    w: 1.0,
    wr: 0.56,
    tail: [0.0, 0.66, 0.95, 0.74],
    head: [0.56, 0.66, 0.96, 0.88],
    seat: -0.15,
    two: 1,
  },
  esp: {
    base: 'sport',
    top: [
      [-2.3, 0.82],
      [-2.25, 1.02],
      [-1.5, 1.05],
      [-0.5, 1.0],
      [0.7, 0.98],
      [1.7, 0.92],
      [2.2, 0.82],
      [2.32, 0.56],
    ],
    cab: [0.72, 0.0, -0.95, -1.75],
    ch: 1.38,
    w: 0.95,
    wr: 0.58,
    tail: [0.3, 0.6, 0.9, 0.86],
    head: [0.56, 0.6, 0.94, 0.84],
    seat: -0.45,
    scoop: 1,
  },
};
const curve = (pts, x) => {
  const n = pts.length;
  let i = 0;
  while (i < n - 2 && x > pts[i + 1][0]) i++;
  const p = (k) => pts[clamp(k, 0, n - 1)],
    [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)],
    t = clamp((x - b[0]) / (c[0] - b[0]), 0, 1),
    h = c[0] - b[0],
    m0 = i === 0 ? (c[1] - b[1]) / h : (c[1] - a[1]) / (c[0] - a[0]),
    m1 = i >= n - 2 ? (c[1] - b[1]) / h : (d[1] - b[1]) / (d[0] - b[0]);
  const t2 = t * t,
    t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * b[1] + (t3 - 2 * t2 + t) * m0 * h + (-2 * t3 + 3 * t2) * c[1] + (t3 - t2) * m1 * h;
};
const geoCache = new Map();
/** شێوە جێگیرەکانی هەر جۆرێک */
function shapes(key) {
  if (geoCache.has(key)) return geoCache.get(key);
  const B = BODY[key] || BODY.sport,
    type = B.base || key,
    C = CHASSIS[type] || CHASSIS.sport,
    sill = B.sill ?? 0.2,
    x0 = B.top[0][0],
    x1 = B.top.at(-1)[0],
    ax = [C.a, -C.b],
    Ra = C.R + 0.07,
    yt = (x) => curve(B.top, x);
  const plan = (x) => {
    const e = x > 0 ? (x - 0.9) / (x1 - 0.9) : (-x - 1.1) / (-x0 - 1.1),
      k = clamp(e, 0, 1);
    return B.w * (1 - (x > 0 ? 0.2 : 0.1) * k ** 2.6);
  };
  const width = (x, t) => {
    const fl = B.open
      ? 0
      : ax.reduce((s, a) => s + 0.045 * Math.exp(-(((x - a) / (Ra * 1.25)) ** 2)) * (1 - Math.abs(t - 0.6) * 0.9), 0);
    return (
      plan(x) * (0.93 + 0.075 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62) - 0.09 * clamp((t - 0.72) / 0.28, 0, 1) ** 2) +
      fl
    );
  };
  const low = (x) => {
    if (B.open) return sill;
    let y = sill + 0.05 * clamp((Math.abs(x) - 1.7) / 0.5, 0, 1);
    for (const a of ax) {
      const q = Ra * Ra - (x - a) ** 2;
      if (q > 0) y = Math.max(y, C.R + Math.sqrt(q));
    }
    return Math.min(y, Math.max(yt(x), C.R + Ra) - 0.02);
  };
  // شانی سەر تایەکان: لێوار بەرزترە لە ناوەڕاست
  const need = C.R + Ra + 0.035,
    edge = (x) => {
      const y = yt(x);
      return B.open ? y : ax.reduce((m, a) => Math.max(m, y + Math.max(0, need - yt(a)) * Math.exp(-(((x - a) / 0.5) ** 4))), y);
    };
  // ستوونەکان، چڕتر لە نزیک تایەکان
  const xs = [];
  for (let i = 0; i <= 64; i++) xs.push(lerp(x0, x1, i / 64));
  if (!B.open) for (const a of ax) for (const o of [-1, -0.985, -0.9, 0.9, 0.985, 1]) xs.push(a + Ra * o);
  xs.sort((a, b) => a - b);
  const nx = xs.length - 1,
    NS = 8,
    NT = 10,
    uvTop = (q) => [(q[0] - x0) / (x1 - x0), 0.5 + q[2] / 2.2];
  const ring = (x, v) => {
    // v: ٠ خوارەوەی چەپ ... ١ خوارەوەی ڕاست
    const k = v * (NS * 2 + NT),
      yb = low(x),
      y = edge(x);
    if (k <= NS || k >= NS + NT) {
      const t = k <= NS ? k / NS : (NS * 2 + NT - k) / NS,
        s = k <= NS ? -1 : 1,
        yy = lerp(yb, y, t);
      return [x, yy, s * width(x, (yy - sill) / Math.max(0.1, y - sill))];
    }
    const s = ((k - NS) / NT) * 2 - 1;
    return [x, lerp(yt(x), y, Math.abs(s) ** 2.5) + 0.055 * (1 - s * s), s * width(x, 1)];
  };
  const shell = sheet(nx, NS * 2 + NT, (u, v) => ring(xs[Math.round(u * nx)], v), uvTop);
  const cap = (end, s, t, o = 0) => {
    const x = end > 0 ? x1 : x0,
      yb = sill + 0.03,
      y = yt(x) + 0.055 * (1 - s * s),
      b = Math.sin(t * Math.PI) * 0.05 + (1 - s * s) * 0.13;
    return [x + end * (b + o), lerp(yb, y, t), s * width(x, t)];
  };
  const capG = (end) => sheet(18, 8, (u, v) => cap(end, (u * 2 - 1) * end, v), uvTop);
  const patch = (end, s0, t0, s1, t1, o = 0.012, n = 6) =>
    sheet(n, 2, (u, v) => cap(end, end > 0 ? lerp(s0, s1, u) : lerp(s1, s0, u), lerp(t0, t1, v), o));
  const merge = (list) => {
    const b = new Build();
    for (const g of list) b.add(g, '#fff');
    return b.geo();
  };
  const paintB = new Build(),
    uvs = [];
  for (const g of [shell, capG(1), capG(-1)]) {
    uvs.push(...g.attributes.uv.array);
    paintB.add(g, '#fff');
  }
  const body = paintB.geo();
  body.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  // ڕاستکردنەوەی ئاراستەی ڕووەکان بەرەو دەرەوە
  const dark = new Build(),
    trim = new Build(),
    out = { type, C, B, body, sill };
  if (!B.open) {
    dark.box(x1 - x0 - 0.7, 0.16, B.w * 1.24, '#08090c', { x: (x0 + x1) / 2, y: sill + 0.12 });
    for (const a of ax)
      for (const q of [-1, 1])
        dark.cyl(Ra * 0.97, Ra * 0.97, 0.34, '#07080a', { x: a, y: C.R, z: q * (B.w - 0.21), rx: Math.PI / 2 }, 20);
    dark.box(x1 - x0 - 0.3, 0.05, B.w * 1.7, '#0b0c10', { x: (x0 + x1) / 2, y: sill + 0.04 });
  } else dark.box(3.6, 0.05, 1.3, '#101218', { x: -0.1, y: 0.12 });
  // تۆڕی پێشەوە، دیفیوزەر، پلێت
  if (!B.open) {
    dark.add(patch(1, -0.5, 0.1, 0.5, 0.5, 0.01), '#0a0b0e');
    for (const s of [-1, 1])
      dark.add(patch(1, Math.min(s * 0.6, s * 0.92), 0.12, Math.max(s * 0.6, s * 0.92), 0.42, 0.01), '#0a0b0e');
    dark.add(patch(-1, -0.72, 0.0, 0.72, 0.34, 0.014), '#0c0d11');
    for (let i = -3; i <= 3; i++) dark.box(0.16, 0.12, 0.015, '#23262e', { x: x0 - 0.1, y: sill + 0.07, z: i * 0.17 });
    dark.box(0.3, 0.025, B.w * 1.72, '#0c0d11', { x: x1 + 0.02, y: sill + 0.02 });
    for (const s of [-1, 1])
      dark.box(2 * 1.02, 0.07, 0.07, '#0c0d11', { x: (ax[0] + ax[1]) / 2, y: sill + 0.02, z: s * B.w * 0.97 });
    trim.add(patch(-1, -0.27, 0.4, 0.27, 0.56, 0.02), '#f4f6fa');
  }
  // هێڵی دەرگا، دەسک و ئاوێنە
  const side = (x, t, s, o = 0.004) => {
    const yb = low(x),
      y = lerp(yb, yt(x), t);
    return [x, y, s * (width(x, (y - sill) / Math.max(0.1, yt(x) - sill)) + o)];
  };
  if (!B.open && B.cab) {
    const d0 = B.cab[0] - 0.22,
      d1 = B.cab[2] + 0.1;
    for (const s of [-1, 1]) {
      for (const x of [d0, d1])
        dark.add(
          sheet(1, 8, (u, v) => side(x + u * 0.014, 0.1 + v * 0.89, s), 0),
          '#0b0c10',
        );
      trim.add(new THREE.BoxGeometry(0.17, 0.028, 0.02), B.chrome ? '#e8edf4' : '#15171d', {
        x: d1 + 0.22,
        y: side(d1 + 0.22, 0.76, s)[1],
        z: side(d1 + 0.22, 0.76, s, 0.012)[2],
      });
    }
  }
  out.paintX = new Build(); // پارچەی هەمان ڕەنگی لەش
  // کابین
  if (B.cab) {
    const [c0, c1, c2, c3] = B.cab,
      belt = (x) => yt(x) + 0.02,
      roof = (x) => {
        const p = [
          [c3, belt(c3)],
          [c2, B.ch - 0.03],
          [lerp(c1, c2, 0.45), B.ch + 0.012],
          [c1, B.ch - 0.025],
          [c0, belt(c0)],
        ];
        return Math.max(belt(x), curve(p, x));
      },
      wb = (x) => width(x, 1) - 0.05,
      ringC = (x, v, o = 0) => {
        const yb = belt(x) - 0.05,
          y = roof(x),
          t = clamp((y - yb) / (B.ch - yb), 0, 1),
          wt = lerp(wb(x), B.wr, t ** 1.1),
          k = v * 18;
        if (k <= 5 || k >= 13) {
          const q = k <= 5 ? k / 5 : (18 - k) / 5,
            s = k <= 5 ? -1 : 1;
          return [x, lerp(yb, y, q) + o * 0.4, s * (lerp(wb(x), wt, q ** 1.15) + o)];
        }
        const s = (k - 5) / 4 - 1;
        return [x, y + 0.035 * (1 - s * s) * t + o, s * (wt + o * 0.5)];
      };
    out.glass = sheet(30, 18, (u, v) => ringC(lerp(c3, c0, u), v));
    const rf = (a, b, v0, v1, n = 12, m = 10, o = 0.012) => sheet(n, m, (u, v) => ringC(lerp(a, b, u), lerp(v0, v1, v), o));
    out.paintX.add(rf(c2 - 0.02, c1 + 0.04, 4.6 / 18, 13.4 / 18), '#fff');
    for (const [a, b] of [
      [3.9, 5.5],
      [12.5, 14.1],
    ]) {
      out.paintX.add(rf(c1, c0 - 0.02, a / 18, b / 18, 10, 3), '#fff');
      out.paintX.add(rf(c3 + 0.02, c2, (a < 6 ? a - 1.2 : a) / 18, (a < 6 ? b : b + 1.2) / 18, 10, 4), '#fff');
    }
    const bx = lerp(c1, c2, type === 'off' || type === 'rally' ? 0.55 : 0.9);
    for (const [a, b] of [
      [0, 5],
      [13, 18],
    ])
      dark.add(rf(bx - 0.045, bx + 0.045, a / 18, b / 18, 1, 5, 0.008), '#0b0c10');
    for (const s of [-1, 1]) {
      out.paintX.ball(0.1, '#fff', {
        x: c0 - 0.42,
        y: belt(c0 - 0.42) + 0.1,
        z: s * (wb(c0 - 0.42) + 0.13),
        sx: 0.7,
        sy: 0.75,
        sz: 1.15,
      });
      dark.box(0.05, 0.03, 0.16, '#0b0c10', { x: c0 - 0.42, y: belt(c0 - 0.42) + 0.05, z: s * wb(c0 - 0.42) });
    }
    // ناوەوە
    const inn = new Build(),
      fy = sill + 0.12;
    inn.box(c0 - c3 - 0.5, 0.05, B.w * 1.5, '#191b21', { x: (c0 + c3) / 2, y: fy });
    inn.box(0.3, 0.18, B.w * 1.3, '#1c1f27', { x: c0 - 0.5, y: belt(c0 - 0.5) - 0.1 });
    inn.box(0.06, 0.12, 0.34, '#0b0d12', { x: c0 - 0.6, y: belt(c0 - 0.5) + 0.05, z: -B.w * 0.42 });
    const hs = clamp((B.ch - 0.2 - fy) / 0.86, 0.6, 1.15); // بەپێی بەرزیی سەقف
    for (const s of [-1, 1]) {
      inn.box(0.5, 0.12, 0.46, '#2b2f3a', { x: B.seat, y: fy + 0.14 * hs, z: s * B.w * 0.42 });
      inn.box(0.13, 0.6 * hs, 0.44, '#2b2f3a', { x: B.seat - 0.27, y: fy + 0.44 * hs, z: s * B.w * 0.42, rz: 0.25 });
      inn.box(0.09, 0.14, 0.24, '#3a4050', { x: B.seat - 0.38, y: fy + 0.8 * hs, z: s * B.w * 0.42, rz: 0.25 });
    }
    // لێخوڕ
    inn.ball(0.13, '#f2f4f8', { x: B.seat - 0.16, y: fy + 0.86 * hs, z: -B.w * 0.42 });
    inn.box(0.05, 0.07, 0.2, '#10131b', { x: B.seat - 0.05, y: fy + 0.87 * hs, z: -B.w * 0.42 });
    inn.box(0.24, 0.42 * hs, 0.38, '#c8352a', { x: B.seat - 0.16, y: fy + 0.5 * hs, z: -B.w * 0.42, rz: 0.2 });
    // داشبۆرد: تەنها لە کامێرای ناوەوە دەردەکەوێت
    const dy = belt(c0 - 0.35);
    out.dash = new Build()
      .box(0.5, 0.2, B.w * 1.72, '#15181f', { x: c0 - 0.36, y: dy - 0.05, rz: 0.06 })
      .box(0.14, 0.13, 0.46, '#0c0e13', { x: c0 - 0.56, y: dy + 0.07, z: -B.w * 0.42 })
      .box(0.02, 0.14, 0.3, '#2b6f8f', { x: c0 - 0.625, y: dy - 0.03, z: 0.02 })
      .box(0.34, 0.08, 0.3, '#1d212a', { x: c0 - 0.72, y: dy - 0.24, z: 0 })
      .geo();
    out.inner = inn.geo();
    out.eye = [B.seat + 0.02, fy + 0.9 * hs, -B.w * 0.42];
    out.wheelPos = [c0 - 0.68, belt(c0 - 0.5) - 0.02, -B.w * 0.42];
    if (B.scoop)
      out.paintX
        .box(0.5, 0.07, 0.42, '#fff', { x: 1.25, y: yt(1.25) + 0.08, rz: -0.06 })
        .box(0.02, 0.05, 0.36, '#111', { x: 1.5, y: yt(1.45) + 0.1 });
    if (B.rack)
      for (let i = 0; i < 4; i++) dark.box(0.04, 0.04, B.wr * 2, '#15171d', { x: lerp(c1, c2, 0.1 + i * 0.27), y: B.ch + 0.09 });
    if (B.rack)
      for (const s of [-1, 1]) dark.box(c1 - c2, 0.04, 0.04, '#15171d', { x: (c1 + c2) / 2, y: B.ch + 0.09, z: s * B.wr });
    if (B.spare)
      dark
        .cyl(0.36, 0.36, 0.2, '#121419', { x: x0 - 0.2, y: 0.98, rz: Math.PI / 2 }, 20)
        .cyl(0.2, 0.2, 0.22, '#aeb7c4', { x: x0 - 0.2, y: 0.98, rz: Math.PI / 2 }, 14);
  } else {
    // ئۆتۆمۆبیلی پێشبڕکێی کراوە
    const p = out.paintX;
    for (const s of [-1, 1]) {
      p.box(1.5, 0.34, 0.34, '#fff', { x: -0.5, y: 0.36, z: s * 0.55 });
      dark.box(0.04, 0.26, 0.28, '#0a0b0e', { x: 0.26, y: 0.36, z: s * 0.55 });
      for (const a of ax)
        for (const o of [-0.16, 0.16])
          trim.cyl(0.018, 0.018, 0.62, '#1a1d24', { x: a + o, y: 0.38, z: s * 0.52, rx: Math.PI / 2 }, 6);
      p.box(0.5, 0.26, 0.03, '#fff', { x: 2.42, y: 0.24, z: s * 0.84 });
    }
    p.box(0.42, 0.03, 1.7, '#fff', { x: 2.45, y: 0.16 }).box(0.22, 0.03, 1.5, '#fff', { x: 2.3, y: 0.26 });
    p.box(0.5, 0.34, 0.24, '#fff', { x: -0.62, y: 0.86 });
    dark.cyl(0.3, 0.33, 0.1, '#07080a', { x: -0.02, y: 0.72 }, 14);
    dark
      .add(new THREE.TorusGeometry(0.34, 0.03, 8, 20), '#14161c', { x: -0.05, y: 0.96, rx: Math.PI / 2 })
      .box(0.05, 0.3, 0.04, '#14161c', { x: 0.28, y: 0.83 });
    const inn = new Build();
    inn.ball(0.15, '#ffd02e', { x: -0.12, y: 0.87 }).box(0.06, 0.08, 0.22, '#10131b', { x: 0.01, y: 0.88 });
    out.inner = inn.geo();
    out.eye = [-0.05, 0.94, 0];
    out.wheelPos = [0.42, 0.72, 0];
  }
  // چراکان
  const pair = (end, q, o) =>
    [-1, 1].map((s) => patch(end, Math.min(s * q[0], s * q[2]), q[1], Math.max(s * q[0], s * q[2]), q[3], o, 8));
  out.tail = merge(pair(-1, B.tail, 0.018));
  out.head = B.head ? merge(pair(1, B.head, 0.016)) : null;
  out.tailX = x0 - 0.12;
  out.headX = x1;
  out.lampY = yt(x0) * 0.72 + sill * 0.28;
  out.tailZ = ((B.tail[0] + B.tail[2]) / 2) * plan(x0);
  if (!B.open)
    for (const z of type === 'sport' ? [-0.5, 0.5] : type === 'super' ? [-0.12, 0.12] : [0.5]) {
      trim.cyl(0.055, 0.055, 0.18, '#dfe5ee', { x: x0 - 0.1, y: sill + 0.12, z, rz: Math.PI / 2 }, 14);
      dark.cyl(0.042, 0.042, 0.185, '#050608', { x: x0 - 0.1, y: sill + 0.12, z, rz: Math.PI / 2 }, 12);
    }
  if (B.chrome) for (const e of [x1 + 0.12, x0 - 0.14]) trim.box(0.09, 0.1, B.w * 1.75, '#eef2f8', { x: e, y: 0.42 });
  if (B.mud)
    for (const s of [-1, 1])
      for (const a of ax) dark.box(0.02, 0.26, 0.24, '#b3261c', { x: a - C.R - 0.1, y: 0.24, z: s * B.w * 0.86 });
  out.paintX = out.paintX.geo();
  out.dark = dark.geo();
  out.trim = trim.geo();
  // باڵی پشتەوە
  out.wing = [1, 2, 3].map((v) => {
    const b = new Build(),
      x = x0 + 0.12,
      y = B.open ? 0.95 : type === 'rally' ? B.ch + 0.06 : type === 'off' ? B.ch + 0.04 : yt(x0 + 0.2) + (v === 1 ? 0.05 : 0.3),
      w = B.open ? 0.95 : v === 1 ? B.w * 1.5 : B.w * 1.84,
      foot = type !== 'rally' && type !== 'off';
    b.box(0.3, 0.035, w, '#fff', { x, y, rz: 0.1 });
    if (v === 3 || B.open) b.box(0.22, 0.03, w, '#fff', { x: x - 0.06, y: y + 0.15, rz: 0.16 });
    if (v > 1 || B.open) for (const s of [-1, 1]) b.box(0.36, 0.2, 0.025, '#fff', { x, y: y + 0.03, z: (s * w) / 2 });
    if (foot && (v > 1 || B.open))
      for (const s of [-1, 1])
        b.box(0.1, y - yt(x0 + 0.2) + 0.1, 0.03, '#222', { x: x + 0.05, y: (y + yt(x0 + 0.2)) / 2, z: s * w * 0.28 });
    return b.geo();
  });
  geoCache.set(key, out);
  return out;
}
const swRing = new THREE.TorusGeometry(0.17, 0.018, 8, 22),
  swBar = new THREE.BoxGeometry(0.32, 0.03, 0.02);
const wheelCache = new Map();
/** تایە، جەنت و دیسکی بریک. R: ڕادیۆس */
function wheelGeo(R, rim, tyre, wd) {
  const key = [R, rim, tyre, wd].join();
  if (wheelCache.has(key)) return wheelCache.get(key);
  const t = new Build(),
    m = new Build(),
    rr = R * (tyre === 2 ? 0.6 : 0.7),
    h = wd / 2;
  const pr = [
    [rr, -h * 0.9],
    [R * 0.93, -h],
    [R * 0.99, -h * 0.78],
    [R, -h * 0.4],
    [R, h * 0.4],
    [R * 0.99, h * 0.78],
    [R * 0.93, h],
    [rr, h * 0.9],
  ].map((q) => new THREE.Vector2(q[0], q[1]));
  t.add(new THREE.LatheGeometry(pr, 30), '#15161a', { rx: Math.PI / 2 });
  if (tyre === 1)
    for (const s of [-1, 1]) t.add(new THREE.TorusGeometry(R * 0.86, 0.008, 5, 30), '#e8372c', { z: s * (h + 0.001) });
  if (tyre === 2)
    for (let i = 0; i < 26; i++)
      t.box(R * 0.13, 0.03, wd * 0.96, '#0d0e11', {
        x: Math.cos((i / 26) * 6.283) * R,
        y: Math.sin((i / 26) * 6.283) * R,
        rz: (i / 26) * 6.283,
      });
  const gold = rim === 3,
    a = gold ? '#e2b04a' : '#cfd6e0',
    b = gold ? '#a87822' : '#8e98a8';
  m.cyl(rr * 1.01, rr * 1.01, wd * 0.86, '#2a2e37', { rx: Math.PI / 2 }, 28);
  for (const s of [-1, 1]) {
    m.add(new THREE.TorusGeometry(rr * 0.97, 0.016, 6, 30), a, { z: s * h * 0.9 });
    m.cyl(rr * 0.62, rr * 0.62, 0.02, '#7d8591', { z: s * h * 0.45, rx: Math.PI / 2 }, 22);
    m.cyl(rr * 0.16, rr * 0.19, 0.06, b, { z: s * h * 0.86, rx: Math.PI / 2 }, 12);
    const n = [5, 12, 7, 10][rim] || 5;
    for (let i = 0; i < n; i++) {
      const g = (i / n) * 6.283,
        q = rim === 1 ? 0.018 : rim === 2 ? 0.075 : rim === 3 ? 0.03 : 0.055;
      for (const o of rim === 0 || rim === 3 ? [-0.1, 0.1] : [0])
        m.box(rr * 0.84, q, 0.03, a, {
          x: Math.cos(g + o) * rr * 0.52,
          y: Math.sin(g + o) * rr * 0.52,
          z: s * h * 0.8,
          rz: g + o,
        });
    }
  }
  const out = [t.geo(), m.geo()];
  wheelCache.set(key, out);
  return out;
}
const mats = {
  tyre: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }),
  rim: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.28 }),
  dark: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }),
  trim: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.7, roughness: 0.25, side: THREE.DoubleSide }),
  inner: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
  liner: new THREE.MeshStandardMaterial({ color: '#20242d', roughness: 0.95, side: THREE.DoubleSide }),
  glass: new THREE.MeshStandardMaterial({
    color: '#0a1018',
    metalness: 0.9,
    roughness: 0.06,
    transparent: true,
    opacity: 0.8,
    side: THREE.DoubleSide,
  }),
  head: new THREE.MeshStandardMaterial({
    color: '#f4f9ff',
    emissive: '#dcebff',
    emissiveIntensity: 0.35,
    roughness: 0.15,
    metalness: 0.3,
    side: THREE.DoubleSide,
  }),
  wheelIn: new THREE.MeshStandardMaterial({ color: '#15181f', roughness: 0.6 }),
  shadow: null,
};
/** ڕەنگ و نەخشی لەش */
function paintTex(L, two) {
  return canvasTex(512, 256, (c, w, h) => {
    const col = hex(L.col);
    c.fillStyle = col;
    c.fillRect(0, 0, w, h);
    if (two) {
      c.fillStyle = '#14171e';
      c.fillRect(w * 0.0, h * 0.26, w * 0.62, h * 0.48);
      c.beginPath();
      c.ellipse(w * 0.62, h * 0.5, w * 0.12, h * 0.24, 0, 0, 7);
      c.fill();
    }
    if (L.style === 1) {
      c.fillStyle = '#f6f8fb';
      for (const o of [-0.085, 0.035]) c.fillRect(0, h * (0.5 + o), w, h * 0.05);
    }
    if (L.style === 2)
      for (const s of [-1, 1])
        for (let i = 0; i < 7; i++) {
          c.fillStyle = i % 2 ? '#ffc21a' : '#ff6a14';
          c.beginPath();
          const y = h * (0.5 + s * (0.06 + i * 0.05));
          c.moveTo(w, y - h * 0.03);
          c.quadraticCurveTo(w * 0.8, y + s * 6, w * (0.5 + (i % 3) * 0.08), y + s * 4);
          c.quadraticCurveTo(w * 0.8, y + h * 0.03, w, y + h * 0.03);
          c.fill();
        }
    if (L.style === 3)
      for (let i = 0; i < 32; i++)
        for (let j = 0; j < 4; j++) {
          c.fillStyle = (i + j) % 2 ? '#ffffff' : '#10131b';
          c.fillRect((i * w) / 32, h * (0.5 - 0.06 + j * 0.03), w / 32 + 1, h * 0.03 + 1);
        }
  });
}
/** دروستکردنی ئۆتۆمۆبیلێک. o: { body, own, rich } */
function makeCar(type, L, o = {}) {
  const key = BODY[o.body] ? o.body : BODY[type] ? type : 'sport',
    s = shapes(key),
    g = new THREE.Group(),
    hull = new THREE.Group(),
    tex = paintTex(L, s.B.two),
    P = o.rich
      ? { metalness: 0.35, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.15 }
      : { metalness: 0.45, roughness: 0.24, envMapIntensity: 1.1 },
    Mat = o.rich ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial,
    paint = new Mat({ map: tex, side: THREE.DoubleSide, ...P }),
    flat = new Mat({ color: hex(L.col), side: THREE.DoubleSide, ...P }),
    tailM = new THREE.MeshStandardMaterial({
      color: shade(LAMPS[L.light] || LAMPS[0], -0.35),
      emissive: LAMPS[L.light] || LAMPS[0],
      emissiveIntensity: 0.7,
      roughness: 0.3,
      side: THREE.DoubleSide,
    });
  const mesh = (geo, m, sh = true) => {
    const q = new THREE.Mesh(geo, m);
    q.castShadow = sh;
    hull.add(q);
    return q;
  };
  const bodyGeo = o.own ? s.body.clone() : s.body,
    bodyM = mesh(bodyGeo, paint);
  bodyM.receiveShadow = true;
  const extra = mesh(s.paintX, flat),
    dash = s.dash && o.own ? mesh(s.dash, mats.inner, false) : null;
  if (dash) dash.visible = false;
  mesh(s.dark, mats.dark, false);
  mesh(s.trim, mats.trim, false);
  const inner = mesh(s.inner, mats.inner, false);
  const glass = s.glass ? mesh(s.glass, o.own ? mats.glass.clone() : mats.glass) : null;
  mesh(s.tail, tailM, false);
  if (s.head) mesh(s.head, mats.head, false);
  const v = s.B.open ? Math.max(1, L.sp) : L.sp;
  if (v) mesh(s.wing[v - 1], flat);
  // سوکان
  const sw = new THREE.Group(),
    ring = new THREE.Mesh(swRing, mats.wheelIn),
    bar = new THREE.Mesh(swBar, mats.wheelIn);
  sw.add(ring, bar);
  sw.position.set(...s.wheelPos);
  sw.rotation.set(0, Math.PI / 2, 0);
  hull.add(sw);
  g.add(hull);
  const C = s.C,
    wd = s.B.open ? 0.36 : s.type === 'off' ? 0.28 : s.type === 'classic' ? 0.19 : 0.27,
    [tg, rg] = wheelGeo(C.R, L.rim, L.tyre, wd),
    wheels = [
      [C.a, -1, 1],
      [C.a, 1, 1],
      [-C.b, -1, 0],
      [-C.b, 1, 0],
    ].map(([x, z, f]) => {
      const st = new THREE.Group(),
        sp = new THREE.Group(),
        a = new THREE.Mesh(tg, mats.tyre),
        b = new THREE.Mesh(rg, mats.rim);
      a.castShadow = true;
      sp.add(a, b);
      st.add(sp);
      const zz = z * (s.B.open ? 0.82 : s.B.w - wd / 2 + 0.035);
      st.position.set(x, C.R, zz);
      g.add(st);
      return { st, sp, y0: C.R, front: f };
    });
  return {
    g,
    hull,
    wheels,
    sw,
    paint,
    flat,
    tailM,
    tex,
    shapes: s,
    bodyGeo,
    glass,
    inner,
    dash,
    extra,
    own: !!o.own,
    C,
    base: o.own ? bodyGeo.attributes.position.array.slice() : null,
    key,
  };
}
/** گۆڕانی لەش لە شوێنی لێداندا. zone: f b l r */
function dent(m, zone, amount) {
  if (!m.base) return;
  const P = m.bodyGeo.attributes.position,
    A = P.array,
    { a } = m.C,
    cx = zone === 'f' ? a + 0.75 : zone === 'b' ? -2 : (Math.random() - 0.5) * 2,
    cz = zone === 'l' ? -0.95 : zone === 'r' ? 0.95 : (Math.random() - 0.5) * 1.1,
    cy = 0.55 + Math.random() * 0.25,
    R = 0.75;
  for (let i = 0; i < A.length; i += 3) {
    const dx = A[i] - cx,
      dy = A[i + 1] - cy,
      dz = A[i + 2] - cz,
      d = Math.sqrt(dx * dx + dy * dy * 1.5 + dz * dz);
    if (d > R) continue;
    const k = (1 - d / R) ** 1.5 * amount * (0.75 + 0.5 * Math.sin(A[i] * 31 + A[i + 1] * 47 + A[i + 2] * 23)),
      back = Math.hypot(A[i] - m.base[i], A[i + 1] - m.base[i + 1], A[i + 2] - m.base[i + 2]);
    if (back > 0.24) continue;
    if (zone === 'f' || zone === 'b') {
      A[i] += (zone === 'f' ? -1 : 1) * k;
      A[i + 1] += k * 0.25 * Math.sin(A[i + 2] * 9);
    } else A[i + 2] += (zone === 'l' ? 1 : -1) * k * 0.8;
  }
  P.needsUpdate = true;
  m.bodyGeo.computeVertexNormals();
}
function disposeCar(m) {
  m.paint.dispose();
  m.flat.dispose();
  m.tailM.dispose();
  m.tex.dispose();
  if (m.own) {
    m.bodyGeo.dispose();
    m.glass?.material.dispose();
  }
  m.tag?.material.map.dispose();
  m.tag?.material.dispose();
}

export { BODY, dent, disposeCar, makeCar, mats };
