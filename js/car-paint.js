/**
 * car-paint.js
 * کێشانی ڕاستینەی ئۆتۆمۆبیل بە Canvas: بۆیەی بریقەدار، ڕەنگدانەوە، شووشە، چرا و تایە.
 * هەموو دیزاینەکان تایبەتی ئەم یارییەن. پێویستی بە هیچ وێنەیەک لە ئینتەرنێت نییە.
 */
import { hex, mk, shade } from './utils.js';

const LAMP = ['#ff2a1c', '#ff9a1a', '#35b6ff', '#a65bff'];
// پشتەوە: سەقف، پانی سەقف، پانی شووشە، سەرپشت، لا، پانی لەش، خوارەوە، پانی تایە، بەرزی تایە، جۆری چرا، ئەگزۆز
const REAR = {
  tofan: {
    roof: 158,
    rw: 88,
    gw: 196,
    deck: 238,
    hip: 300,
    bw: 290,
    bot: 408,
    tw: 116,
    th: 172,
    lamp: 'slim',
    ex: 'mid',
    wing: 200,
  },
  shepol: {
    roof: 150,
    rw: 98,
    gw: 200,
    deck: 244,
    hip: 306,
    bw: 286,
    bot: 406,
    tw: 110,
    th: 168,
    lamp: 'oval',
    ex: 'top',
    wing: 208,
  },
  pasha: {
    roof: 132,
    rw: 112,
    gw: 210,
    deck: 240,
    hip: 300,
    bw: 292,
    bot: 408,
    tw: 112,
    th: 172,
    lamp: 'bar',
    ex: 'wide',
    wing: 196,
  },
  esp: {
    roof: 98,
    rw: 142,
    gw: 212,
    deck: 222,
    hip: 262,
    bw: 272,
    bot: 404,
    tw: 96,
    th: 160,
    lamp: 'seg',
    ex: 'quad',
    wing: 186,
  },
  sport: {
    roof: 96,
    rw: 128,
    gw: 206,
    deck: 220,
    hip: 270,
    bw: 276,
    bot: 402,
    tw: 100,
    th: 158,
    lamp: 'slim',
    ex: 'duo',
    wing: 176,
  },
  super: {
    roof: 126,
    rw: 108,
    gw: 214,
    deck: 230,
    hip: 290,
    bw: 286,
    bot: 406,
    tw: 112,
    th: 168,
    lamp: 'bar',
    ex: 'mid',
    wing: 186,
  },
  classic: {
    roof: 66,
    rw: 128,
    gw: 178,
    deck: 212,
    hip: 264,
    bw: 262,
    bot: 398,
    tw: 76,
    th: 140,
    lamp: 'round',
    ex: 'duo',
    wing: 176,
  },
  rally: {
    roof: 72,
    rw: 156,
    gw: 200,
    deck: 206,
    hip: 250,
    bw: 270,
    bot: 392,
    tw: 98,
    th: 160,
    lamp: 'tall',
    ex: 'duo',
    wing: 60,
  },
  off: {
    roof: 26,
    rw: 176,
    gw: 208,
    deck: 178,
    hip: 220,
    bw: 268,
    bot: 366,
    tw: 112,
    th: 206,
    lamp: 'tall',
    ex: 'duo',
    wing: 14,
  },
};
const lin = (c, x0, y0, x1, y1, st) => {
  const q = c.createLinearGradient(x0, y0, x1, y1);
  for (const [o, k] of st) q.addColorStop(o, k);
  return q;
};
const rad = (c, x, y, r, st, r0 = 0) => {
  const q = c.createRadialGradient(x, y, r0, x, y, r);
  for (const [o, k] of st) q.addColorStop(o, k);
  return q;
};
const rr = (c, x, y, w, h, r) => {
  c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, r);
  else c.rect(x, y, w, h);
};
const ell = (c, x, y, a, b, f) => {
  c.fillStyle = f;
  c.beginPath();
  c.ellipse(x, y, a, b, 0, 0, 7);
  c.fill();
};
// بۆیەی ئۆتۆمۆبیل: ڕەنگدانەوەی ئاسمان، هێڵی ئاسۆ، پاشان زەوی
const paint = (c, y0, y1, col) =>
  lin(c, 0, y0, 0, y1, [
    [0, shade(col, 0.62)],
    [0.1, shade(col, 0.28)],
    [0.3, col],
    [0.47, shade(col, -0.12)],
    [0.5, shade(col, -0.46)],
    [0.6, shade(col, -0.22)],
    [0.8, shade(col, -0.4)],
    [1, shade(col, -0.68)],
  ]);

function paintRear(type, L) {
  const q = REAR[type],
    X = 320,
    col = hex(L.col),
    lampC = LAMP[L.light] || LAMP[0];
  return mk(640, 480, (c) => {
    const mir = (f) => {
      for (const s of [-1, 1]) {
        c.save();
        c.translate(X, 0);
        c.scale(s, 1);
        f(s);
        c.restore();
      }
    };
    // سێبەر
    c.save();
    c.translate(X, 444);
    c.scale(1, 0.1);
    ell(
      c,
      0,
      0,
      318,
      318,
      rad(c, 0, 0, 318, [
        [0, '#000000d0'],
        [0.7, '#00000090'],
        [1, '#00000000'],
      ]),
    );
    c.restore();
    // تایەکان
    mir(() => {
      const x = q.bw - q.tw + (type === 'off' ? 12 : 2),
        y = 448 - q.th;
      rr(c, x, y, q.tw, q.th, 30);
      c.fillStyle = lin(c, x, 0, x + q.tw, 0, [
        [0, '#08090c'],
        [0.25, '#2c2f37'],
        [0.6, '#1a1c22'],
        [1, '#050608'],
      ]);
      c.fill();
      c.save();
      c.clip();
      c.strokeStyle = '#00000090';
      c.lineWidth = L.tyre === 2 ? 7 : 3;
      for (let y2 = y; y2 < 460; y2 += L.tyre === 2 ? 18 : 11) {
        c.beginPath();
        c.moveTo(x, y2);
        c.lineTo(x + q.tw / 2, y2 + 7);
        c.lineTo(x + q.tw, y2);
        c.stroke();
      }
      c.fillStyle = '#0009';
      for (const g of [0.3, 0.62]) c.fillRect(x + q.tw * g, y, 5, q.th);
      c.restore();
    });
    // ژێر لەش
    rr(c, X - q.bw + 46, q.bot - 30, q.bw * 2 - 92, 62, 10);
    c.fillStyle = '#0a0b0e';
    c.fill();

    // کابین
    const cabin = (i) => {
      c.beginPath();
      c.moveTo(X - q.gw + i, q.deck + 14);
      c.bezierCurveTo(
        X - q.gw + 34 + i,
        q.deck - 26,
        X - q.rw - 26 + i * 0.7,
        q.roof + 20 + i * 0.5,
        X - q.rw + i * 0.6,
        q.roof + 7 + i,
      );
      c.quadraticCurveTo(X, q.roof - 9 + i, X + q.rw - i * 0.6, q.roof + 7 + i);
      c.bezierCurveTo(X + q.rw + 26 - i * 0.7, q.roof + 20 + i * 0.5, X + q.gw - 34 - i, q.deck - 26, X + q.gw - i, q.deck + 14);
      c.closePath();
    };
    cabin(0);
    c.fillStyle = paint(c, q.roof - 6, q.deck + 70, col);
    c.fill();
    cabin(0);
    c.fillStyle = lin(c, X - q.gw, 0, X + q.gw, 0, [
      [0, '#0009'],
      [0.2, '#0000'],
      [0.8, '#0000'],
      [1, '#0009'],
    ]);
    c.fill();
    cabin(17);
    c.fillStyle = lin(c, 0, q.roof, 0, q.deck, [
      [0, '#1b2636'],
      [0.35, '#4d6683'],
      [0.55, '#26364a'],
      [1, '#0b1018'],
    ]);
    c.fill();
    c.save();
    c.clip();
    // ناوەوە: پشتی کورسی و لێخوڕ
    for (const s of [-1, 1]) {
      rr(c, X + s * q.rw * 0.5 - 27, q.deck - (q.deck - q.roof) * 0.46, 54, 90, 18);
      c.fillStyle = '#05080db8';
      c.fill();
    }
    ell(
      c,
      X + q.rw * 0.5,
      q.deck - (q.deck - q.roof) * 0.52,
      21,
      24,
      rad(c, X + q.rw * 0.5 - 7, q.deck - (q.deck - q.roof) * 0.6, 34, [
        [0, '#ffffff'],
        [0.5, '#c9d2de'],
        [1, '#5b6878'],
      ]),
    );
    // ڕەنگدانەوەی شووشە
    c.fillStyle = lin(c, X - q.gw, q.roof, X + 40, q.deck, [
      [0, '#ffffff70'],
      [0.45, '#ffffff14'],
      [0.46, '#ffffff00'],
    ]);
    c.fillRect(0, 0, 640, 480);
    if (type === 'tofan' || type === 'shepol' || type === 'super') {
      c.fillStyle = '#0a0d13cc';
      for (let i = 0; i < 4; i++) c.fillRect(X - q.gw, q.deck - 8 - i * 13, q.gw * 2, 6);
    }
    c.restore();
    cabin(17);
    c.strokeStyle = '#05070b';
    c.lineWidth = 5;
    c.stroke();

    // لەش
    const body = () => {
      c.beginPath();
      c.moveTo(X - q.bw + 34, q.bot);
      c.bezierCurveTo(X - q.bw + 4, q.bot - 8, X - q.bw - 4, q.hip + 46, X - q.bw, q.hip);
      c.bezierCurveTo(X - q.bw + 4, q.hip - (q.hip - q.deck) * 0.72, X - q.gw - 34, q.deck + 2, X - q.gw + 12, q.deck - 2);
      c.quadraticCurveTo(X, q.deck - 13, X + q.gw - 12, q.deck - 2);
      c.bezierCurveTo(X + q.gw + 34, q.deck + 2, X + q.bw - 4, q.hip - (q.hip - q.deck) * 0.72, X + q.bw, q.hip);
      c.bezierCurveTo(X + q.bw + 4, q.hip + 46, X + q.bw - 4, q.bot - 8, X + q.bw - 34, q.bot);
      c.closePath();
    };
    body();
    c.fillStyle = paint(c, q.deck - 12, q.bot, col);
    c.fill();
    c.save();
    c.clip();
    if (type === 'pasha') {
      // دوو ڕەنگ: ناوەڕاستی تاریک
      c.fillStyle = lin(c, 0, q.deck, 0, q.bot, [
        [0, '#4a515f'],
        [0.2, '#1d212a'],
        [1, '#07080b'],
      ]);
      c.beginPath();
      c.moveTo(X - 150, q.deck - 20);
      c.bezierCurveTo(X - 190, q.deck + 50, X - 176, q.bot - 60, X - 120, q.bot + 10);
      c.lineTo(X + 120, q.bot + 10);
      c.bezierCurveTo(X + 176, q.bot - 60, X + 190, q.deck + 50, X + 150, q.deck - 20);
      c.fill();
    }
    if (L.style === 1) {
      const sw = type === 'esp' ? 74 : 26;
      for (const o of type === 'esp' ? [0] : [-24, 24]) {
        c.fillStyle = lin(c, 0, q.deck - 10, 0, q.bot, [
          [0, '#ffffff'],
          [0.45, '#e8ecf2'],
          [0.5, '#9ba5b4'],
          [1, '#59626f'],
        ]);
        c.fillRect(X + o - sw / 2, q.deck - 16, sw, 86);
      }
    }
    if (L.style === 2)
      for (let i = 0; i < 9; i++) {
        c.fillStyle = i % 2 ? '#ffb41fd0' : '#ff5a14d0';
        c.beginPath();
        c.moveTo(40 + i * 66, q.bot - 30);
        c.quadraticCurveTo(64 + i * 66, q.hip, 80 + i * 66, q.deck + 22 + (i % 3) * 14);
        c.quadraticCurveTo(92 + i * 66, q.hip + 20, 110 + i * 66, q.bot - 30);
        c.fill();
      }
    if (L.style === 3)
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 26; i++) {
          c.fillStyle = (i + j) % 2 ? '#ffffffe0' : '#0b0d12e0';
          c.fillRect(i * 25, q.deck + 4 + j * 15, 25, 15);
        }
    // سێبەری لاکان و بریقەی شانەکان
    c.fillStyle = lin(c, X - q.bw, 0, X + q.bw, 0, [
      [0, '#000000b0'],
      [0.13, '#00000000'],
      [0.87, '#00000000'],
      [1, '#000000b0'],
    ]);
    c.fillRect(0, 0, 640, 480);
    mir(() => {
      c.save();
      c.translate(q.bw - 74, q.hip - (q.hip - q.deck) * 0.5);
      c.rotate(0.5);
      c.scale(1, 0.26);
      ell(
        c,
        0,
        0,
        92,
        92,
        rad(c, 0, 0, 92, [
          [0, '#ffffffb0'],
          [0.45, '#ffffff38'],
          [1, '#ffffff00'],
        ]),
      );
      c.restore();
    });
    c.fillStyle = lin(c, 0, q.deck - 12, 0, q.deck + 16, [
      [0, '#ffffffc0'],
      [1, '#ffffff00'],
    ]);
    c.fillRect(X - q.gw, q.deck - 14, q.gw * 2, 30);
    c.restore();
    body();
    c.strokeStyle = '#00000070';
    c.lineWidth = 2.5;
    c.stroke();

    // چراکان
    const ly = q.hip + (type === 'esp' || type === 'rally' || type === 'off' ? 4 : -4);
    const glowOn = () => {
      c.shadowColor = lampC;
      c.shadowBlur = 20;
    };
    const lens = (x, y, w, h, r) => {
      rr(c, x - 5, y - 5, w + 10, h + 10, r + 4);
      c.fillStyle = lin(c, 0, y - 5, 0, y + h + 5, [
        [0, '#05060a'],
        [0.8, '#1f232c'],
        [1, '#5a6270'],
      ]);
      c.fill();
      rr(c, x, y, w, h, r);
      c.fillStyle = lin(c, 0, y, 0, y + h, [
        [0, shade(lampC, -0.35)],
        [0.5, lampC],
        [1, shade(lampC, -0.6)],
      ]);
      c.fill();
    };
    const led = (x, y, w, h) => {
      c.save();
      glowOn();
      rr(c, x, y, w, h, h / 2);
      c.fillStyle = shade(lampC, 0.62);
      c.fill();
      c.fill();
      c.restore();
    };
    if (q.lamp === 'bar') {
      lens(X - q.bw + 40, ly, q.bw * 2 - 80, 20, 10);
      led(X - q.bw + 48, ly + 7, q.bw * 2 - 96, 5);
    } else
      mir(() => {
        const e = q.bw - 30;
        if (q.lamp === 'slim') {
          c.transform(1, -0.1, 0, 1, 0, e * 0.1);
          lens(e - 124, ly, 124, 24, 12);
          led(e - 116, ly + 5, 108, 4.5);
          led(e - 88, ly + 15, 80, 3.5);
        } else if (q.lamp === 'oval') {
          lens(e - 104, ly - 2, 100, 36, 18);
          c.save();
          glowOn();
          rr(c, e - 96, ly + 5, 84, 22, 11);
          c.strokeStyle = shade(lampC, 0.6);
          c.lineWidth = 4;
          c.stroke();
          c.restore();
        } else if (q.lamp === 'seg') {
          lens(e - 132, ly, 130, 42, 7);
          for (let i = 0; i < 6; i++) led(e - 126 + i * 21, ly + 6, 14, 30);
        } else if (q.lamp === 'round') {
          for (const [x, r] of [[e - 32, 29]]) {
            ell(
              c,
              x,
              ly + 26,
              r + 7,
              r + 7,
              lin(c, 0, ly - 10, 0, ly + 62, [
                [0, '#ffffff'],
                [0.5, '#8a94a4'],
                [1, '#e6ebf2'],
              ]),
            );
            c.save();
            glowOn();
            ell(
              c,
              x,
              ly + 26,
              r,
              r,
              rad(c, x - 7, ly + 16, r * 1.3, [
                [0, shade(lampC, 0.7)],
                [0.4, lampC],
                [1, shade(lampC, -0.6)],
              ]),
            );
            c.restore();
          }
        } else {
          lens(e - 44, ly - 6, 42, 88, 8);
          led(e - 36, ly, 26, 30);
          led(e - 36, ly + 50, 26, 22);
          rr(c, e - 36, ly + 34, 26, 12, 3);
          c.fillStyle = '#e9eef5';
          c.fill();
        }
      });

    // بەشی خوارەوە: تۆڕ، دیفیوزەر، پلێت و ئەگزۆز
    const fy = q.bot - 62;
    c.beginPath();
    c.moveTo(X - q.bw + 88, fy);
    c.lineTo(X + q.bw - 88, fy);
    c.lineTo(X + q.bw - 118, q.bot + 22);
    c.lineTo(X - q.bw + 118, q.bot + 22);
    c.closePath();
    c.fillStyle = lin(c, 0, fy, 0, q.bot + 22, [
      [0, '#2a2e38'],
      [0.15, '#0d0f14'],
      [1, '#16181f'],
    ]);
    c.fill();
    c.save();
    c.clip();
    c.strokeStyle = '#ffffff12';
    c.lineWidth = 2;
    for (let i = -40; i < 90; i++) {
      c.beginPath();
      c.moveTo(i * 9, fy);
      c.lineTo(i * 9 + 90, fy + 90);
      c.moveTo(i * 9 + 90, fy);
      c.lineTo(i * 9, fy + 90);
      c.stroke();
    }
    c.fillStyle = lin(c, 0, q.bot - 22, 0, q.bot + 22, [
      [0, '#3d434f'],
      [1, '#0a0b0f'],
    ]);
    for (let i = -4; i <= 4; i++) c.fillRect(X + i * 32 - 3, q.bot - 22, 6, 50);
    c.restore();
    if (type !== 'off') {
      rr(c, X - 56, fy - 30, 112, 29, 5);
      c.fillStyle = lin(c, 0, fy - 30, 0, fy, [
        [0, '#ffffff'],
        [1, '#c6ced9'],
      ]);
      c.fill();
      c.fillStyle = '#1c2340';
      c.font = '900 20px Tahoma,sans-serif';
      c.textAlign = 'center';
      c.fillText('KRD 21', X, fy - 8.5);
    }
    const pipe = (x, y, r, w = 1) => {
      ell(
        c,
        x,
        y,
        r * w + 5,
        r + 5,
        lin(c, 0, y - r - 5, 0, y + r + 5, [
          [0, '#ffffff'],
          [0.35, '#8c96a5'],
          [0.55, '#3c434e'],
          [1, '#d5dbe4'],
        ]),
      );
      ell(
        c,
        x,
        y,
        r * w,
        r,
        rad(c, x, y, r * w, [
          [0, '#000'],
          [0.8, '#15171c'],
          [1, '#3a3f49'],
        ]),
      );
    };
    const ey = q.bot - 14;
    if (q.ex === 'mid') [-24, 24].forEach((o) => pipe(X + o, ey - 8, 16));
    else if (q.ex === 'top') [-34, 34].forEach((o) => pipe(X + o, q.deck + 34, 13));
    else if (q.ex === 'wide') pipe(X, ey - 6, 15, 3.4);
    else if (q.ex === 'quad') [-150, -112, 112, 150].forEach((o) => pipe(X + o, ey, 14));
    else [-142, 142].forEach((o) => pipe(X + o, ey, 15));
    // هێڵی دەرگای پشتەوە
    c.strokeStyle = '#00000060';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(X - q.gw + 24, q.deck + 8);
    c.quadraticCurveTo(X - q.gw + 30, ly - 12, X - q.gw + 60, ly - 12);
    c.lineTo(X + q.gw - 60, ly - 12);
    c.quadraticCurveTo(X + q.gw - 30, ly - 12, X + q.gw - 24, q.deck + 8);
    c.stroke();
    if (type === 'off') {
      // تایەی یەدەگ
      ell(
        c,
        X,
        q.hip + 54,
        78,
        78,
        rad(c, X - 20, q.hip + 30, 110, [
          [0, '#4a4f5b'],
          [0.6, '#1c1f26'],
          [1, '#08090c'],
        ]),
      );
      ell(
        c,
        X,
        q.hip + 54,
        46,
        46,
        lin(c, X - 40, q.hip, X + 40, q.hip + 100, [
          [0, '#ffffff'],
          [0.5, '#8f99a8'],
          [1, '#dfe5ec'],
        ]),
      );
      ell(c, X, q.hip + 54, 15, 15, '#20242c');
    }
    // باڵ
    if (L.sp) {
      const w = L.sp === 1 ? q.gw - 6 : q.bw - 22,
        y = L.sp === 1 ? q.deck - 18 : Math.min(q.wing, q.deck - 24),
        bar = (yy, h) => {
          c.beginPath();
          c.moveTo(X - w, yy + 4);
          c.quadraticCurveTo(X, yy - 10, X + w, yy + 4);
          c.lineTo(X + w - 4, yy + h + 4);
          c.quadraticCurveTo(X, yy + h - 8, X - w + 4, yy + h + 4);
          c.closePath();
          c.fillStyle = lin(c, 0, yy - 6, 0, yy + h + 4, [
            [0, shade(col, 0.75)],
            [0.25, shade(col, 0.15)],
            [0.55, shade(col, -0.2)],
            [1, shade(col, -0.65)],
          ]);
          c.fill();
          c.strokeStyle = '#0007';
          c.lineWidth = 2;
          c.stroke();
        };
      if (L.sp > 1 && y < q.deck - 30)
        mir(() => {
          c.fillStyle = lin(c, q.gw * 0.55, 0, q.gw * 0.55 + 14, 0, [
            [0, '#4b525f'],
            [1, '#101218'],
          ]);
          c.beginPath();
          c.moveTo(q.gw * 0.55, y + 8);
          c.lineTo(q.gw * 0.55 + 13, y + 8);
          c.lineTo(q.gw * 0.55 + 20, q.deck + 4);
          c.lineTo(q.gw * 0.55 - 4, q.deck + 4);
          c.fill();
        });
      bar(y, L.sp === 1 ? 13 : 20);
      if (L.sp === 3) {
        bar(y - 24, 11);
        mir(() => {
          rr(c, w - 9, y - 28, 11, 62, 4);
          c.fillStyle = shade(col, -0.35);
          c.fill();
        });
      }
    }
    // ئاوێنەکان
    mir(() => {
      c.beginPath();
      c.ellipse(q.gw + (type === 'off' || type === 'rally' ? 14 : 4), q.deck - 30, 26, 15, -0.15, 0, 7);
      c.fillStyle = paint(c, q.deck - 48, q.deck - 8, col);
      c.fill();
    });
  });
}

export { REAR, paintRear };
