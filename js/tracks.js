/**
 * tracks.js
 * ڕێگا و ژینگەکان، دیکۆر، باکگراوند و نەخشە. لیستەکە لە data/tracks.json.
 */
import { GFX, gq, layoutViews } from './game-engine.js';
import { G, MODES, SEG, demo } from './game-state.js';
import { LEVELS, S } from './settings.js';
import { D, player, saveD } from './storage.js';
import { btn, draw, launch, opts, row, sel } from './ui.js';
import {
  A,
  COLORS,
  E,
  P,
  R,
  SCR,
  clamp,
  esc,
  fmt,
  hex,
  ku,
  lerp,
  loadJSON,
  mk,
  nz,
  pick,
  pick2,
  rng,
  shade,
  shadeHex,
  uid,
  win,
} from './utils.js';

const TIMES = { day: 'ڕۆژ', dawn: 'خۆرهەڵاتن', sunset: 'خۆرئاوابوون', night: 'شەو' };
const WEATHER = {
  clear: ['ئاسمانی ساماڵ', 1],
  rain: ['باران', 0.74],
  snow: ['بەفر', 0.64],
  fog: ['تەم', 0.95],
  dust: ['تۆز', 0.86],
  cloudy: ['هەور', 1],
  storm: ['بارانی بەخوڕ', 0.66],
};
const ENVS = {}; // لە data/tracks.json
const TRACKS = [];
async function loadTracks() {
  const o = await loadJSON('data/tracks.json');
  Object.assign(ENVS, o.environments);
  TRACKS.push(...o.tracks);
}
const envOf = (id) => ENVS[id] || D.envs[id] || ENVS.meadow;
const allTracks = () => [...TRACKS, ...D.tracks],
  trackOf = (id) => allTracks().find((t) => t.id === id) || TRACKS[0];
const SPR = {
  tree: mk(240, 320, (c) => {
    E(c, 120, 308, 80, 10, '#0002');
    R(c, 104, 190, 32, 120, 8, '#8b5a34');
    R(c, 122, 190, 14, 120, 6, '#6c4224');
    E(c, 120, 120, 104, 108, '#2c8c43');
    E(c, 104, 104, 88, 88, '#3aa853');
    E(c, 84, 82, 50, 46, '#5cc56a');
    for (const [x, y] of [
      [70, 150],
      [130, 60],
      [160, 130],
      [110, 176],
      [182, 84],
    ])
      E(c, x, y, 10, 10, '#e8372c');
  }),
  bush: mk(200, 110, (c) => {
    E(c, 100, 102, 92, 8, '#0002');
    E(c, 55, 70, 48, 38, '#2f9447');
    E(c, 142, 72, 50, 36, '#2a8641');
    E(c, 100, 54, 54, 48, '#44b25b');
    E(c, 84, 40, 26, 18, '#6fd07c');
  }),
  flower: mk(200, 160, (c) => {
    for (const [x, y, k] of [
      [45, 60, '#ff6fae'],
      [105, 40, '#ffc21a'],
      [160, 70, '#ffffff'],
    ]) {
      R(c, x - 4, y, 8, 150 - y, 3, '#2f9447');
      for (let a = 0; a < 6; a++) E(c, x + Math.cos(a * 1.047) * 20, y + Math.sin(a * 1.047) * 20, 14, 14, k);
      E(c, x, y, 13, 13, '#f08a1c');
    }
  }),
  house: mk(320, 280, (c) => {
    E(c, 160, 272, 150, 8, '#0002');
    R(c, 40, 130, 240, 142, 4, '#fff3d9');
    c.fillStyle = '#e6d3ab';
    c.fillRect(200, 130, 80, 142);
    P(
      c,
      [
        [14, 140],
        [160, 26],
        [306, 140],
      ],
      '#e8552c',
    );
    P(
      c,
      [
        [160, 26],
        [306, 140],
        [210, 140],
      ],
      '#bd3b1a',
    );
    R(c, 130, 186, 56, 86, 8, '#2478e8');
    E(c, 174, 232, 5, 5, '#ffd02e');
    R(c, 62, 166, 46, 46, 6, '#8fdcff');
    R(c, 210, 166, 46, 46, 6, '#6ec3ea');
    c.fillStyle = '#fff';
    c.fillRect(82, 166, 5, 46);
    c.fillRect(230, 166, 5, 46);
  }),
  palm: mk(280, 360, (c) => {
    E(c, 150, 350, 60, 8, '#0002');
    c.strokeStyle = '#a56a35';
    c.lineWidth = 24;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(152, 342);
    c.quadraticCurveTo(170, 210, 136, 104);
    c.stroke();
    c.strokeStyle = '#7f4c20';
    c.lineWidth = 4;
    for (let y = 140; y < 330; y += 24) {
      c.beginPath();
      c.moveTo(142, y);
      c.lineTo(170, y + 4);
      c.stroke();
    }
    const L = (a, b, x, y, k) => {
      c.fillStyle = k;
      c.beginPath();
      c.moveTo(136, 100);
      c.quadraticCurveTo(a, b, x, y);
      c.quadraticCurveTo(a + (136 - a) * 0.35, b + 42, 136, 100);
      c.fill();
    };
    L(40, 20, 6, 130, '#1f8f56');
    L(236, 14, 272, 128, '#1a7c4a');
    L(60, 90, 44, 206, '#2aa566');
    L(220, 84, 234, 200, '#1f8f56');
    L(76, -10, 20, 46, '#37bd77');
    L(200, -14, 256, 40, '#2aa566');
    E(c, 126, 114, 13, 13, '#6c4224');
    E(c, 150, 116, 13, 13, '#8b5a34');
  }),
  hut: mk(300, 260, (c) => {
    E(c, 150, 250, 130, 8, '#0002');
    R(c, 60, 110, 180, 138, 4, '#ffffff');
    for (let x = 60; x < 240; x += 40) {
      c.fillStyle = '#19a0c4';
      c.fillRect(x, 110, 20, 138);
    }
    P(
      c,
      [
        [22, 122],
        [150, 24],
        [278, 122],
      ],
      '#ffc21a',
    );
    P(
      c,
      [
        [150, 24],
        [278, 122],
        [190, 122],
      ],
      '#e39a0c',
    );
    R(c, 122, 160, 58, 90, 8, '#7a4a24');
  }),
  pine: mk(240, 330, (c) => {
    E(c, 120, 320, 70, 8, '#0002');
    R(c, 106, 260, 28, 60, 4, '#6c4224');
    for (const [y, w] of [
      [130, 104],
      [70, 82],
      [10, 58],
    ]) {
      P(
        c,
        [
          [120, y],
          [120 + w, y + 150],
          [120 - w, y + 150],
        ],
        '#1f6f60',
      );
      P(
        c,
        [
          [120, y],
          [120 + w, y + 150],
          [140, y + 150],
        ],
        '#15554b',
      );
      P(
        c,
        [
          [120, y],
          [120 + w * 0.4, y + 60],
          [132, y + 48],
          [112, y + 64],
          [120 - w * 0.4, y + 60],
        ],
        '#ffffff',
      );
    }
  }),
  snowman: mk(200, 280, (c) => {
    E(c, 100, 270, 72, 8, '#0002');
    E(c, 100, 206, 66, 64, '#d2e0f7');
    E(c, 94, 200, 60, 58, '#ffffff');
    E(c, 100, 104, 46, 44, '#d2e0f7');
    E(c, 96, 100, 41, 39, '#ffffff');
    E(c, 82, 94, 5, 6, '#1c2340');
    E(c, 112, 94, 5, 6, '#1c2340');
    P(
      c,
      [
        [97, 104],
        [140, 112],
        [97, 116],
      ],
      '#ff8a1f',
    );
    R(c, 58, 136, 84, 16, 8, '#e8372c');
    R(c, 112, 140, 18, 48, 6, '#e8372c');
    R(c, 54, 56, 92, 10, 4, '#1c2340');
    R(c, 70, 14, 60, 46, 6, '#1c2340');
    R(c, 70, 44, 60, 10, 0, '#e8372c');
  }),
  star: mk(120, 120, (c) => {
    const st = (r, q, k, o) => {
      const p = [];
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5,
          z = i % 2 ? q : r;
        p.push([60 + Math.cos(a) * z, 62 + Math.sin(a) * z + o]);
      }
      P(c, p, k);
    };
    c.lineJoin = 'round';
    st(56, 30, '#c97a00', 3);
    st(50, 26, '#ffc21a', 0);
    st(28, 14, '#ffe680', -3);
  }),
  sign: mk(200, 190, (c) => {
    R(c, 94, 90, 12, 98, 3, '#7d8596');
    R(c, 20, 10, 160, 90, 14, '#ffffff');
    R(c, 28, 18, 144, 74, 9, '#e8372c');
    for (const x of [46, 90, 134])
      P(
        c,
        [
          [x, 30],
          [x + 14, 30],
          [x + 30, 55],
          [x + 14, 80],
          [x, 80],
          [x + 16, 55],
        ],
        '#fff',
      );
  }),
  signL: null,
};
SPR.signL = mk(200, 190, (c) => {
  c.translate(200, 0);
  c.scale(-1, 1);
  c.drawImage(SPR.sign, 0, 0);
});
Object.assign(SPR, {
  block: mk(260, 420, (c) => {
    E(c, 130, 412, 124, 7, '#0002');
    R(c, 20, 40, 220, 372, 6, '#e9dcc6');
    c.fillStyle = '#cfbfa3';
    c.fillRect(160, 40, 80, 372);
    win(c, 26, 56, 130, 300, 4, 8, '#5d88b8', '#ffe08a');
    win(c, 166, 56, 70, 300, 2, 8, '#46688f', '#ffd066');
    R(c, 12, 28, 236, 18, 5, '#b8553c');
    R(c, 60, 362, 60, 50, 4, '#8a4b2c');
  }),
  tower: mk(220, 560, (c) => {
    E(c, 110, 552, 104, 7, '#0002');
    R(c, 30, 50, 160, 502, 8, '#4f86c6');
    c.fillStyle = '#3a69a3';
    c.fillRect(130, 50, 60, 502);
    win(c, 36, 66, 92, 470, 3, 14, '#bfe4ff', '#ffe9a0');
    win(c, 134, 66, 52, 470, 2, 14, '#8fc0e8', '#ffdf80');
    R(c, 60, 22, 100, 32, 6, '#d6e6f5');
    R(c, 106, 0, 8, 26, 2, '#e8372c');
  }),
  brick: mk(300, 260, (c) => {
    E(c, 150, 252, 140, 7, '#0002');
    R(c, 20, 60, 260, 192, 3, '#c98d55');
    c.fillStyle = '#b0763f';
    c.fillRect(190, 60, 90, 192);
    for (let y = 78; y < 250; y += 18) {
      c.fillStyle = '#a86f3a55';
      c.fillRect(20, y, 260, 2);
    }
    for (let i = 0; i < 9; i++) R(c, 20 + i * 30, 44, 20, 20, 2, i > 5 ? '#b0763f' : '#c98d55');
    for (const x of [46, 112]) {
      c.fillStyle = '#2f5f86';
      c.beginPath();
      c.arc(x + 18, 120, 18, Math.PI, 0);
      c.rect(x, 120, 36, 36);
      c.fill();
    }
    c.fillStyle = '#6b4020';
    c.beginPath();
    c.arc(232, 190, 24, Math.PI, 0);
    c.rect(208, 190, 48, 62);
    c.fill();
  }),
  lamp: mk(120, 420, (c) => {
    E(c, 60, 414, 24, 5, '#0002');
    R(c, 54, 30, 12, 384, 4, '#5b6478');
    R(c, 14, 24, 52, 10, 5, '#5b6478');
    R(c, 6, 30, 40, 14, 7, '#ffe9a0');
  }),
  rock: mk(220, 140, (c) => {
    E(c, 110, 132, 104, 8, '#0002');
    P(
      c,
      [
        [8, 132],
        [40, 56],
        [96, 20],
        [150, 44],
        [208, 132],
      ],
      '#9a938c',
    );
    P(
      c,
      [
        [96, 20],
        [150, 44],
        [208, 132],
        [120, 132],
      ],
      '#766f69',
    );
    P(
      c,
      [
        [40, 56],
        [96, 20],
        [90, 60],
      ],
      '#c4beb7',
    );
  }),
  cactus: mk(160, 260, (c) => {
    E(c, 80, 252, 50, 7, '#0002');
    R(c, 62, 20, 36, 234, 18, '#3a9a58');
    R(c, 84, 20, 14, 234, 7, '#2a7a43');
    R(c, 16, 110, 24, 66, 12, '#3a9a58');
    R(c, 16, 154, 60, 22, 11, '#3a9a58');
    R(c, 120, 80, 24, 70, 12, '#2a7a43');
    R(c, 86, 128, 58, 22, 11, '#2a7a43');
    E(c, 80, 20, 12, 9, '#ff6fae');
  }),
  tent: mk(300, 190, (c) => {
    E(c, 150, 182, 140, 8, '#0002');
    P(
      c,
      [
        [10, 182],
        [80, 60],
        [150, 30],
        [220, 60],
        [290, 182],
      ],
      '#3b2d2a',
    );
    P(
      c,
      [
        [10, 182],
        [80, 60],
        [110, 182],
      ],
      '#574340',
    );
    for (let i = 0; i < 5; i++) R(c, 30 + i * 52, 150 - (i % 2) * 6, 30, 8, 2, '#e8b04a');
    P(
      c,
      [
        [126, 182],
        [150, 90],
        [180, 182],
      ],
      '#f2d9a0',
    );
  }),
  factory: mk(360, 300, (c) => {
    E(c, 180, 292, 170, 7, '#0002');
    R(c, 40, 20, 34, 180, 4, '#a8563c');
    R(c, 94, 50, 34, 150, 4, '#a8563c');
    R(c, 40, 40, 34, 14, 0, '#fff');
    R(c, 94, 70, 34, 14, 0, '#fff');
    R(c, 20, 150, 320, 142, 3, '#8f97a8');
    P(
      c,
      [
        [20, 150],
        [80, 110],
        [80, 150],
        [140, 110],
        [140, 150],
        [200, 110],
        [200, 150],
        [260, 110],
        [260, 150],
        [340, 110],
        [340, 150],
      ],
      '#6e7688',
    );
    win(c, 30, 176, 300, 50, 8, 1, '#ffe08a', '#5d88b8');
    R(c, 150, 236, 70, 56, 3, '#3d4456');
  }),
  barrels: mk(200, 130, (c) => {
    E(c, 100, 122, 90, 7, '#0002');
    for (const [x, k] of [
      [14, '#2478e8'],
      [72, '#e8372c'],
      [130, '#ffc21a'],
    ]) {
      R(c, x, 30, 52, 92, 8, k);
      R(c, x + 30, 30, 22, 92, 8, shade(k, -0.25));
      R(c, x, 54, 52, 6, 0, '#fff8');
      R(c, x, 92, 52, 6, 0, '#fff8');
    }
  }),
  flags: mk(240, 260, (c) => {
    const k = ['#e8372c', '#ffc21a', '#2478e8'];
    k.forEach((q, i) => {
      const x = 24 + i * 76;
      R(c, x, 10, 8, 244, 3, '#dfe5ee');
      c.fillStyle = q;
      c.beginPath();
      c.moveTo(x + 8, 16);
      c.quadraticCurveTo(x + 34, 2, x + 60, 20);
      c.lineTo(x + 60, 72);
      c.quadraticCurveTo(x + 34, 54, x + 8, 70);
      c.fill();
    });
  }),
  stand: mk(460, 240, (c) => {
    E(c, 230, 232, 220, 7, '#0002');
    P(
      c,
      [
        [10, 232],
        [10, 110],
        [450, 50],
        [450, 232],
      ],
      '#dfe7f2',
    );
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 22; i++) E(c, 26 + i * 19.5, 118 + j * 22 - i * 2.6 + (i % 2) * 3, 8, 9, COLORS[(i * 3 + j * 5) % 6]);
    P(
      c,
      [
        [0, 80],
        [460, 10],
        [460, 34],
        [0, 104],
      ],
      '#e8372c',
    );
    R(c, 10, 90, 8, 142, 0, '#8a94a6');
    R(c, 442, 34, 8, 198, 0, '#8a94a6');
  }),
  cone: mk(90, 110, (c) => {
    E(c, 45, 102, 40, 7, '#0003');
    P(
      c,
      [
        [38, 8],
        [52, 8],
        [72, 98],
        [18, 98],
      ],
      '#ff7a1a',
    );
    P(
      c,
      [
        [33, 40],
        [57, 40],
        [62, 62],
        [28, 62],
      ],
      '#fff',
    );
    R(c, 8, 94, 74, 10, 4, '#d9560a');
  }),
  barrel: mk(100, 130, (c) => {
    E(c, 50, 122, 44, 7, '#0003');
    R(c, 10, 10, 80, 112, 12, '#e8372c');
    R(c, 58, 10, 32, 112, 12, '#b0241b');
    R(c, 10, 40, 80, 18, 0, '#fff');
    R(c, 10, 80, 80, 18, 0, '#fff');
  }),
  hay: mk(170, 110, (c) => {
    E(c, 85, 102, 80, 7, '#0003');
    R(c, 6, 14, 158, 90, 12, '#e9bd4e');
    R(c, 100, 14, 64, 90, 12, '#cf9f35');
    for (let i = 0; i < 9; i++) R(c, 14 + i * 16, 24 + (i % 3) * 20, 22, 3, 1, '#b98a28');
    R(c, 46, 14, 8, 90, 0, '#8a5a22');
    R(c, 112, 14, 8, 90, 0, '#8a5a22');
  }),
  coin: mk(100, 100, (c) => {
    E(c, 50, 53, 44, 44, '#b87400');
    E(c, 50, 49, 44, 44, '#ffc21a');
    E(c, 50, 49, 33, 33, '#ffdf6b');
    P(
      c,
      [
        [50, 24],
        [70, 49],
        [50, 74],
        [30, 49],
      ],
      '#e09a00',
    );
  }),
  nitro: mk(90, 120, (c) => {
    R(c, 16, 24, 58, 90, 16, '#1b6fe0');
    R(c, 50, 24, 24, 90, 12, '#124fa8');
    R(c, 32, 6, 26, 20, 5, '#dfe7f2');
    P(
      c,
      [
        [52, 44],
        [30, 74],
        [44, 74],
        [38, 100],
        [62, 66],
        [47, 66],
      ],
      '#fff',
    );
  }),
  shield: mk(110, 120, (c) => {
    P(
      c,
      [
        [55, 6],
        [102, 22],
        [96, 76],
        [55, 114],
        [14, 76],
        [8, 22],
      ],
      '#fff',
    );
    P(
      c,
      [
        [55, 16],
        [92, 29],
        [87, 72],
        [55, 102],
        [23, 72],
        [18, 29],
      ],
      '#19b5a5',
    );
    P(
      c,
      [
        [55, 16],
        [55, 102],
        [23, 72],
        [18, 29],
      ],
      '#3fd6c6',
    );
  }),
  repair: mk(110, 110, (c) => {
    R(c, 6, 6, 98, 98, 20, '#fff');
    R(c, 13, 13, 84, 84, 15, '#1fa94c');
    R(c, 46, 26, 18, 58, 3, '#fff');
    R(c, 26, 46, 58, 18, 3, '#fff');
  }),
  bonus: mk(110, 110, (c) => {
    R(c, 8, 34, 94, 70, 8, '#8a4be0');
    R(c, 60, 34, 42, 70, 8, '#6c33bb');
    R(c, 4, 24, 102, 22, 6, '#a873f2');
    R(c, 46, 24, 18, 80, 0, '#ffd02e');
    E(c, 38, 16, 18, 10, '#ffd02e');
    E(c, 72, 16, 18, 10, '#ffd02e');
    E(c, 55, 20, 8, 8, '#e0a800');
  }),
});
const SIZE = {
  tree: 1900,
  bush: 1000,
  flower: 800,
  house: 2600,
  palm: 1900,
  hut: 2200,
  pine: 1800,
  snowman: 950,
  sign: 1100,
  signL: 1100,
  block: 2700,
  tower: 2700,
  brick: 2900,
  lamp: 900,
  rock: 1100,
  cactus: 900,
  tent: 2400,
  factory: 3900,
  barrels: 1000,
  flags: 1500,
  stand: 4600,
  cone: 300,
  barrel: 340,
  hay: 560,
  coin: 320,
  nitro: 330,
  shield: 380,
  repair: 360,
  bonus: 400,
  star: 430,
};
const BW = 1600,
  BH = 300,
  bgCache = new Map();
function backdrop(env) {
  const key = env.back + env.far + env.near;
  if (bgCache.has(key)) return bgCache.get(key);
  const w = (Math.PI * 2) / BW,
    r = rng(5),
    ridge = (c, k, f, step = 8) => {
      c.fillStyle = k;
      c.beginPath();
      c.moveTo(0, BH);
      for (let x = 0; x <= BW; x += step) c.lineTo(x, f(x));
      c.lineTo(BW, BH);
      c.fill();
    };
  const hillF = (x) => 150 - 52 * Math.sin(x * w * 3) - 34 * Math.sin(x * w * 7 + 1) - 14 * Math.sin(x * w * 13),
    hillN = (x) => 212 - 24 * Math.sin(x * w * 4 + 2) - 13 * Math.sin(x * w * 11);
  const peaks = (c, k, n, top, snow) => {
    const d = BW / n;
    for (let i = -1; i <= n; i++) {
      const q = (i + n) % n,
        x = i * d + ((q * 37) % 40),
        y = top + ((q * 53) % 70);
      P(
        c,
        [
          [x - d * 0.8, BH],
          [x + d * 0.5, y],
          [x + d * 1.7, BH],
        ],
        k,
      );
      P(
        c,
        [
          [x + d * 0.5, y],
          [x + d * 1.7, BH],
          [x + d * 0.6, BH],
        ],
        shade(k, -0.12),
      );
      if (snow)
        P(
          c,
          [
            [x + d * 0.5, y],
            [x + d * 0.5 + 26, y + 38],
            [x + d * 0.5 + 8, y + 30],
            [x + d * 0.5 - 6, y + 42],
            [x + d * 0.5 - 24, y + 34],
          ],
          '#fff',
        );
    }
  };
  const blocks = (c, k, a, b) => {
    for (let x = 0; x < BW;) {
      const q = 34 + r() * 50,
        h = a + r() * b;
      c.fillStyle = k;
      c.fillRect(x, BH - 60 - h, q + 1, h + 60);
      win(c, x + 4, BH - 56 - h, q - 8, h, 3, Math.ceil(h / 18), shade(k, 0.22), shade(k, -0.1));
      x += q;
    }
  };
  const a = mk(BW, BH, (c) => {
    const B = env.back;
    if (B === 'peaks') peaks(c, env.far, 7, 20, true);
    else if (B === 'city') blocks(c, env.far, 60, 130);
    else if (B === 'dunes') ridge(c, env.far, (x) => 190 - 34 * Math.abs(Math.sin(x * w * 2.5)) - 10 * Math.sin(x * w * 5));
    else if (B === 'factory') {
      blocks(c, env.far, 30, 60);
      for (let i = 0; i < 7; i++) {
        const x = 90 + i * 225;
        R(c, x, 70 + (i % 3) * 18, 26, 200, 2, shade(env.far, -0.15));
        E(c, x + 34, 50 + (i % 3) * 14, 34, 16, '#fff7');
        E(c, x + 70, 34 + (i % 3) * 14, 44, 20, '#fff5');
      }
    } else if (B === 'citadel') {
      ridge(c, env.far, (x) => 200 - 16 * Math.sin(x * w * 3));
      for (const o of [180, 980]) {
        P(
          c,
          [
            [o - 50, BH],
            [o + 40, 150],
            [o + 470, 150],
            [o + 560, BH],
          ],
          '#c99a5e',
        );
        P(
          c,
          [
            [o + 300, 150],
            [o + 470, 150],
            [o + 560, BH],
            [o + 330, BH],
          ],
          '#b28449',
        );
        for (let i = 0; i < 14; i++) {
          const h = 34 + ((i * 17) % 22);
          R(c, o + 44 + i * 30, 150 - h, 31, h + 4, 1, i % 2 ? '#d8a968' : '#c8965a');
          R(c, o + 54 + i * 30, 158 - h, 9, 12, 4, '#7a4f28');
        }
        c.fillStyle = '#8c5f33';
        c.beginPath();
        c.arc(o + 255, 150, 22, Math.PI, 0);
        c.rect(o + 233, 150, 44, 16);
        c.fill();
        R(c, o + 251, 58, 8, 46, 2, '#eee');
        P(
          c,
          [
            [o + 259, 60],
            [o + 292, 68],
            [o + 259, 80],
          ],
          '#1fa94c',
        );
      }
    } else ridge(c, env.far, hillF);
  });
  const b = mk(BW, BH, (c) => {
    const B = env.back;
    if (B === 'sea') {
      c.fillStyle = env.near;
      c.fillRect(0, 214, BW, 90);
      for (let i = 0; i < 60; i++) {
        c.fillStyle = '#ffffff70';
        c.fillRect((i * 137) % BW, 222 + ((i * 31) % 60), 30 + (i % 4) * 14, 3);
      }
    } else if (B === 'city') {
      blocks(c, env.near, 20, 70);
    } else if (B === 'factory') blocks(c, env.near, 10, 30);
    else ridge(c, env.near, hillN);
  });
  const out = [a, b];
  if (bgCache.size > 8) bgCache.clear();
  bgCache.set(key, out);
  return out;
}
function trackShape(t) {
  // تەنها پێچ و بەرزی، بۆ نەخشەش بەکاردێت
  const r = rng(t.seed),
    c = [],
    y = [],
    N = Math.max(400, Math.round(t.len));
  let h = 0;
  const add = (n, cu, hy) => {
    const h0 = h;
    for (let k = 0; k < n && c.length < N; k++) {
      const f = k / n,
        e = (v) => (1 - Math.cos(Math.PI * v)) / 2;
      c.push(cu * (f < 0.25 ? e(f / 0.25) : f > 0.75 ? e((1 - f) / 0.25) : 1));
      y.push(lerp(h0, h0 + hy, e(f)));
    }
    h = h0 + hy;
  };
  add(70, 0, 0);
  const room = N - 150,
    n = Math.max(1, t.curves),
    each = Math.floor(room / n);
  for (let i = 0; i < n; i++) {
    const q = Math.max(20, Math.round(each * (0.75 + r() * 0.5))),
      s = r() < 0.5 ? -1 : 1,
      cu = (r() < 0.15 ? 0.3 : 1) * s * (1.1 + r() * 2.5) * t.curv,
      to = clamp(h + (r() - 0.5) * 5200 * t.hills, -3500, 3500);
    if (c.length + q > N - 70) break;
    add(q, cu, to - h);
  }
  const left = N - c.length;
  if (left > 0) add(left, 0, -h);
  return { c, y, N };
}
const mapCache = new Map();
/*
 * هێڵی ناوەڕاستی ڕێگا وەک بازنەیەکی داخراو. پێچەکان تا ئەو ئاستە دەهێڵرێنەوە
 * کە ڕێگاکە خۆی نەبڕێت و بەشەکانی لانیکەم ٤٥ پارچە لە یەکەوە دوور بن (بۆ جیهانی 3D پێویستە).
 */
function trackLoop(t) {
  const key = [t.seed, t.len, t.curves, t.curv].join();
  if (mapCache.has(key)) return mapCache.get(key);
  const { c, N } = trackShape({ ...t, hills: 0 });
  let tot = 0;
  for (const v of c) tot += v * 0.0042;
  const make = (amp) => {
    const p = [];
    let a = 0,
      x = 0,
      y = 0;
    for (let i = 0; i < N; i++) {
      a += (c[i] * 0.0042 - tot / N) * amp + (Math.PI * 2) / N;
      x += Math.cos(a);
      y += Math.sin(a);
      p.push([x, y]);
    }
    for (let i = 0; i < N; i++) {
      p[i][0] -= (x * (i + 1)) / N;
      p[i][1] -= (y * (i + 1)) / N;
    }
    return p;
  };
  const clear = (p) => {
    for (let i = 0; i < N; i += 9)
      for (let j = i + 110; j < N; j += 9) {
        if (N - j + i < 110) break;
        if ((p[i][0] - p[j][0]) ** 2 + (p[i][1] - p[j][1]) ** 2 < 2025) return false;
      }
    return true;
  };
  let loop;
  for (const amp of [1, 0.88, 0.76, 0.65, 0.55, 0.45, 0.36, 0.27, 0.18, 0.1, 0]) {
    loop = make(amp);
    if (clear(loop)) break;
  }
  if (mapCache.size > 60) mapCache.clear();
  let x0 = 1e9,
    x1 = -1e9,
    y0 = 1e9,
    y1 = -1e9;
  for (const q of loop) {
    x0 = Math.min(x0, q[0]);
    x1 = Math.max(x1, q[0]);
    y0 = Math.min(y0, q[1]);
    y1 = Math.max(y1, q[1]);
  }
  const k = 84 / Math.max(x1 - x0, y1 - y0, 1),
    out = { loop, map: loop.map((q) => [50 + (q[0] - (x0 + x1) / 2) * k, 50 + (q[1] - (y0 + y1) / 2) * k]) };
  mapCache.set(key, out);
  return out;
}
const trackMap = (t) => trackLoop(t).map;
const mapPath = (t) => {
  const m = trackMap(t);
  let s = '';
  for (let i = 0; i < m.length; i += 8) s += (i ? 'L' : 'M') + m[i][0].toFixed(1) + ' ' + m[i][1].toFixed(1);
  return s + 'Z';
};
function buildTrack(t, o = {}) {
  const env = envOf(t.env),
    sh = trackShape(t),
    N = sh.N,
    r = rng(t.seed + 991),
    off = Math.round((N * clamp(t.start || 0, 0, 95)) / 100),
    segs = [];
  for (let i = 0; i < N; i++) {
    const j = (i + off) % N;
    segs.push({ i, c: sh.c[j], y: sh.y[j], y2: sh.y[(j + 1) % N], d: [], it: [], ob: null, p: {}, q: {}, cars: [] });
  }
  const dens = GFX[gq()][2],
    step = Math.max(4, Math.round(5 / dens));
  for (let k = 4; k < N; k += step) {
    const sd = k % 2 ? 1 : -1,
      kind = env.decor[Math.floor(r() * env.decor.length)];
    const far = kind === 'stand' || kind === 'factory' || kind === 'tower' || kind === 'block' || kind === 'brick';
    segs[k].d.push([kind, sd * ((far ? 1.5 : 1.6) + r() * (far ? 1.2 : 2.3))]);
    if (r() < 0.5 * dens) segs[k].d.push([env.decor[Math.floor(r() * env.decor.length)], -sd * (1.9 + r() * 3.3)]);
  }
  for (let k = 0; k < N; k += 14)
    if (Math.abs(segs[k].c) > 1.5) segs[k].d.push([segs[k].c > 0 ? 'sign' : 'signL', segs[k].c > 0 ? -1.32 : 1.32]);
  const items = t.items * (o.items ?? 1),
    W = (x) => x / 1;
  if (items > 0) {
    for (let k = 90; k < N - 30; k += Math.round((95 + r() * 40) / items)) {
      const x = (Math.floor(r() * 5) - 2) * 0.3,
        kind = r() < 0.62 ? 'star' : 'coin';
      for (let j = 0; j < 5; j++) if (segs[k + j * 7]) segs[k + j * 7].it.push({ k: kind, x: W(x), t: 0 });
    }
    for (let k = 150; k < N - 30; k += Math.round((170 + r() * 90) / items)) {
      const q = r();
      segs[k].it.push({
        k: q < 0.42 ? 'nitro' : q < 0.6 ? 'shield' : q < 0.82 ? 'repair' : 'bonus',
        x: (Math.floor(r() * 5) - 2) * 0.32,
        t: 0,
      });
    }
    for (let k = 210; k < N - 60; k += Math.round(330 / items)) {
      const x = (Math.floor(r() * 3) - 1) * 0.5;
      for (let j = 0; j < 4; j++) segs[k + j].boost = x;
    }
  }
  for (let i = 0; i < (o.noRamp ? 0 : t.ramps); i++) {
    const k = Math.floor((N * (i + 0.6)) / (t.ramps + 0.2));
    if (segs[k] && k < N - 60) {
      const x = (Math.floor(r() * 3) - 1) * 0.45;
      for (let j = 0; j < 5; j++) {
        segs[k + j].ramp = x;
        segs[k + j].boost = null;
        segs[k + j].ri = j;
      }
    }
  }
  const ob = Math.min(1, o.obst ?? t.obst);
  if (ob > 0)
    for (let k = 110; k < N - 25; k += Math.round(lerp(150, 16, ob) * (0.7 + r() * 0.6)))
      if (segs[k].ramp == null && segs[k].boost == null)
        segs[k].ob = {
          k: env.dirt ? pick2(r, ['hay', 'rock', 'cone']) : pick2(r, ['cone', 'cone', 'barrel', 'hay']),
          x: (Math.floor(r() * 7) - 3) * 0.25,
          t: 0,
          oil: r() < 0.18,
        };
  const L = N * SEG;
  return {
    def: t,
    env,
    segs,
    N,
    L,
    width: t.width,
    RW: 2000 * t.width,
    map: trackMap(t),
    loop: trackLoop(t).loop,
    segLen: 200,
    off,
    dist: 0,
  };
}
const mapSvg = (t) =>
  `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${mapPath(t)}" fill="none" stroke="#1c2340" stroke-width="11" stroke-linejoin="round"/><path d="${mapPath(t)}" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round"/></svg>`;
const thumb = (t) => {
  const e = envOf(t.env),
    s = e.time === 'night' ? '#18215c' : e.time === 'sunset' ? '#ffb36b' : e.time === 'dawn' ? '#c9a6d6' : e.sky[0];
  return `<i style="background:linear-gradient(${hex(s)} 46%,${hex(e.g[0])} 46%)">${mapSvg(t)}</i>`;
};
const startDot = (t) => {
  const p = trackMap(t)[Math.round((t.len * (t.start || 0)) / 100) % trackMap(t).length] || [50, 50];
  return `<span style="left:${p[0]}%;top:${p[1]}%"></span>`;
};
const cleanTrack = (t) => ({
  id: 't' + uid(),
  own: true,
  name: String(t.name || 'ڕێگا').slice(0, 20),
  env: ENVS[t.env] || D.envs[t.env] ? t.env : 'meadow',
  len: Math.round(nz(t.len, 500, 3000, 1500)),
  curves: Math.round(nz(t.curves, 1, 30, 10)),
  curv: nz(t.curv, 0.2, 1.7, 1),
  hills: nz(t.hills, 0, 2, 0.6),
  width: nz(t.width, 0.75, 1.4, 1),
  seed: Math.round(nz(t.seed, 1, 99999, 77)),
  obst: nz(t.obst, 0, 1, 0.2),
  ramps: Math.round(nz(t.ramps, 0, 8, 2)),
  items: nz(t.items, 0, 2, 1),
  start: nz(t.start, 0, 95, 0),
  sprint: !!t.sprint,
  fin: nz(t.fin, 20, 100, 100),
});
const makeEnv = (e) => {
  const b = ENVS[e.base] || ENVS.erbil;
  return {
    ...b,
    name: String(e.name || 'شار').slice(0, 18),
    base: e.base,
    skyC: e.sky,
    gC: e.g,
    roadC: e.road,
    sky: [e.sky, shadeHex(e.sky, 0.72)],
    g: [e.g, shadeHex(e.g, -0.06)],
    r: [e.road, shadeHex(e.road, -0.05)],
  };
};
const randomTrack = () =>
  cleanTrack({
    name: 'ڕێگای هەڕەمەکی',
    env: pick(Object.keys(ENVS)),
    seed: 1 + Math.floor(Math.random() * 99998),
    len: 1300 + Math.random() * 900,
    curves: 8 + Math.random() * 14,
    curv: 0.7 + Math.random() * 0.8,
    hills: Math.random() * 1.4,
    obst: Math.random() * 0.5,
    ramps: Math.random() * 5,
    width: 0.9 + Math.random() * 0.3,
  });
Object.assign(SCR, {
  tracks: () => {
    const t = trackOf(sel.track),
      p = player(0),
      key = t.id + ':' + (t.sprint ? 1 : S.laps),
      best = p.best[key];
    return [
      'هەڵبژاردنی ڕێگا',
      `<div class="cards tk">${allTracks()
        .map(
          (q) =>
            `<button class="tc" data-act="track" data-arg="${esc(q.id)}" aria-pressed="${q.id === t.id}">${thumb(q)}<b>${esc(q.name)}</b></button>`,
        )
        .join('')}</div>
  <div class="two"><div>${row(
    'خولەکان',
    opts(
      'laps',
      [1, 2, 3, 5].map((v) => [v, ku(v)]),
      S.laps,
    ),
  )}${row(
    'ڕکابەرەکان',
    opts(
      'ai',
      [1, 3, 5, 7].map((v) => [v, ku(v)]),
      S.ai,
    ),
  )}${row(
    'ئاست',
    opts(
      'level',
      Object.entries(LEVELS).map(([k, v]) => [k, v[0]]),
      S.level,
    ),
  )}</div>
  <div>${row('کات', opts('time', [['track', 'خۆی'], ...Object.entries(TIMES)], S.time))}${row(
    'کەشوهەوا',
    opts(
      'weather',
      [
        ['track', 'خۆی'],
        ['clear', 'ساماڵ'],
        ['rain', 'باران'],
        ['snow', 'بەفر'],
        ['fog', 'تەم'],
        ['dust', 'تۆز'],
      ],
      S.weather,
    ),
  )}</div></div>`,
      `<span class="ft"><b>${MODES[sel.mode][0]} — ${esc(t.name)}</b><small>${best ? 'باشترین کات: ' + fmt(best.t) : MODES[sel.mode][1]}</small></span>${btn('race', 'دەستپێبکە', 'go')}`,
    ];
  },
});
Object.assign(A, {
  track: (a) => {
    sel.track = a;
    draw();
  },
  ktrack: (a) => {
    D.track = sel.track = a;
    saveD();
    demo();
    layoutViews();
    draw();
  },
  nextrace: () => {
    const L = allTracks();
    sel.track = L[(L.findIndex((t) => t.id === G.T.def.id) + 1) % L.length].id;
    D.track = sel.track;
    saveD();
    sel.mode = G.mode;
    launch();
  },
});

export {
  BH,
  BW,
  ENVS,
  SIZE,
  SPR,
  TIMES,
  TRACKS,
  WEATHER,
  backdrop,
  buildTrack,
  cleanTrack,
  envOf,
  loadTracks,
  makeEnv,
  mapSvg,
  randomTrack,
  startDot,
  thumb,
  trackOf,
};
