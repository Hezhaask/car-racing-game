/**
 * storage.js
 * پاشەکەوتکردن: localStorage بۆ داتای بچووک، IndexedDB بۆ وێنە و تارمایی، و Backup/Restore.
 */
import { CARS, TYPES } from './cars.js';
import { layout } from './game-engine.js';
import { ACH } from './leaderboard.js';
import { DEF, S, fixS, replaceSettings } from './settings.js';
import { ENVS, cleanTrack, makeEnv } from './tracks.js';
import { ask, draw, exportBox, importBox, sel, toast } from './ui.js';
import { A, COLORS, clamp, hex, nz, ui, uid } from './utils.js';

const LS = {
  get(k, d) {
    try {
      const v = JSON.parse(localStorage.getItem(k));
      return v ?? d;
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
      return true;
    } catch {
      return false;
    }
  },
};
const IDB = {
  db: null,
  open: () =>
    new Promise((r) => {
      try {
        const q = indexedDB.open('carrace', 1);
        q.onupgradeneeded = () => q.result.createObjectStore('kv');
        q.onsuccess = () => {
          IDB.db = q.result;
          r(true);
        };
        q.onerror = () => r(false);
        q.onblocked = () => r(false);
      } catch {
        r(false);
      }
    }),
  run(m, f) {
    return new Promise((r) => {
      if (!IDB.db) return r(null);
      try {
        const q = f(IDB.db.transaction('kv', m).objectStore('kv'));
        q.onsuccess = () => r(q.result);
        q.onerror = () => r(null);
      } catch {
        r(null);
      }
    });
  },
  get: (k) => IDB.run('readonly', (s) => s.get(k)),
  set: (k, v) => IDB.run('readwrite', (s) => s.put(v, k)),
  del: (k) => IDB.run('readwrite', (s) => s.delete(k)),
  clear: () => IDB.run('readwrite', (s) => s.clear()),
};
const newPlayer = (name, i = 0) => ({
  id: uid(),
  name,
  color: COLORS[i % 6],
  av: i % 8,
  photo: false,
  coins: 100,
  car: CARS[i % CARS.length].id,
  look: {},
  up: {},
  st: { races: 0, wins: 0, pts: 0, topV: 0, stars: 0, drift: 0, g: 0, s: 0, b: 0, surv: 0 },
  best: {},
  seen: [],
  hist: [],
  ach: [],
  troph: [],
});
const freshData = () => {
  const a = newPlayer('یاریزانی ١', 0),
    b = newPlayer('یاریزانی ٢', 2);
  a.color = COLORS[clamp(LS.get('carrace.color', 0), 0, 5)] || COLORS[0];
  return {
    v: 1,
    players: [a, b],
    p: [a.id, b.id],
    tracks: [],
    cars: [],
    envs: {},
    champ: null,
    tour: null,
    track: ['meadow', 'beach', 'snow'][LS.get('carrace.track', 0)] || 'meadow',
  };
};
const D = {}; // داتای یاریزانان
function setData(o) {
  for (const k in D) delete D[k];
  Object.assign(D, o);
}
function initStorage() {
  replaceSettings(LS.get('carrace.settings', {}));
  const d = LS.get('carrace.data', null);
  setData(d?.players?.length ? d : freshData());
}
const PH = {}; // وێنەی یاریزانان
let saveT;
const saveD = () => {
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    if (!LS.set('carrace.data', D)) toast('پاشەکەوتکردن نەکرا؛ بیرگەی وێبگەڕ پڕە یان داخراوە');
  }, 150);
};
const saveS = () => LS.set('carrace.settings', S);
const player = (i) => D.players.find((p) => p.id === D.p[i]) || D.players[i] || D.players[0];
function cleanData(o) {
  // پشکنینی فایلی هاوردەکراو پێش بەکارهێنان
  if (o?.app !== 'carrace' || !Array.isArray(o.D?.players) || !o.D.players.length) throw 0;
  const d = freshData(),
    i = (v, m) => Math.round(nz(v, 0, m, 0)),
    ph = {};
  const envs = {};
  for (const [k, e] of Object.entries(o.D.envs || {}).slice(0, 40))
    if (/^e[a-z0-9]+$/.test(k) && ENVS[e.base]) envs[k] = makeEnv({ ...e, sky: hex(e.skyC), g: hex(e.gC), road: hex(e.roadC) });
  d.envs = envs;
  const keep = D.envs;
  D.envs = envs;
  const ids = {};
  d.tracks = (o.D.tracks || []).slice(0, 100).map((t) => {
    const c = cleanTrack(t);
    if (/^t[a-z0-9]+$/.test(t.id)) c.id = t.id;
    return c;
  });
  D.envs = keep;
  d.cars = (o.D.cars || [])
    .slice(0, 60)
    .filter((c) => /^c[a-z0-9]+$/.test(c.id) && TYPES[c.type])
    .map((c) => ({
      id: c.id,
      own: true,
      name: String(c.name).slice(0, 16),
      type: c.type,
      sp: nz(c.sp, 50, 100, 75),
      ac: nz(c.ac, 50, 100, 75),
      ha: nz(c.ha, 50, 100, 75),
      br: nz(c.br, 50, 100, 75),
    }));
  const carIds = [...CARS, ...d.cars].map((c) => c.id);
  d.players = o.D.players.slice(0, 40).map((p, n) => {
    const q = newPlayer(String(p.name || 'یاریزان').slice(0, 16), n);
    if (/^[a-z0-9]+$/.test(p.id)) q.id = p.id;
    q.color = hex(p.color);
    q.av = i(p.av, 7);
    q.coins = i(p.coins, 1e7);
    q.car = carIds.includes(p.car) ? p.car : 'baz';
    for (const [k, l] of Object.entries(p.look || {}))
      if (carIds.includes(k)) {
        q.look[k] = {};
        if (l.col) q.look[k].col = hex(l.col);
        for (const [a, m] of [
          ['rim', 3],
          ['tyre', 2],
          ['sp', 3],
          ['light', 3],
          ['style', 3],
        ])
          if (l[a] != null) q.look[k][a] = i(l[a], m);
      }
    for (const [k, u] of Object.entries(p.up || {}))
      if (carIds.includes(k) && Array.isArray(u)) q.up[k] = [0, 1, 2, 3].map((j) => i(u[j], 5));
    for (const k in q.st) q.st[k] = nz(p.st?.[k], 0, 1e9, 0);
    for (const [k, b] of Object.entries(p.best || {}))
      if (/^[\w]+:\d+$/.test(k)) q.best[k] = { t: nz(b.t, 0, 1e5, 999), lap: nz(b.lap, 0, 1e5, 999) };
    q.wear = {};
    for (const [k, w] of Object.entries(p.wear || {}))
      if (carIds.includes(k)) q.wear[k] = { f: i(w.f, 100), b: i(w.b, 100), l: i(w.l, 100), r: i(w.r, 100) };
    q.hist = (p.hist || [])
      .slice(0, 20)
      .map((h) => ({ m: String(h.m), tr: String(h.tr).slice(0, 20), pl: i(h.pl, 9), t: nz(h.t, 0, 1e5, 0) }));
    q.ach = (p.ach || []).filter((a) => ACH[a]);
    q.seen = (p.seen || []).map(String).slice(0, 200);
    q.troph = (p.troph || []).map((t) => String(t).slice(0, 60)).slice(0, 40);
    const im = o.PH?.[p.id];
    if (typeof im === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(im) && im.length < 4e5) {
      ph[q.id] = im;
      q.photo = true;
    }
    return q;
  });
  d.p = [0, 1].map((j) => d.players.find((p) => p.id === o.D.p?.[j])?.id || d.players[j]?.id || d.players[0].id);
  return [d, ph];
}
Object.assign(A, {
  backup: () => exportBox('پاڵپشت', { app: 'carrace', v: 1, S, D, PH }, 'carrace-backup.json'),
  restore: () =>
    importBox('گەڕاندنەوەی پاڵپشت', (o) => {
      let r;
      try {
        r = cleanData(o);
      } catch {
        return toast('ئەمە فایلی پاڵپشتی ئەم گەمەیە نییە');
      }
      ask('گەڕاندنەوە', 'داتای ئێستا بە داتای فایلەکە دەگۆڕدرێت.', async () => {
        setData(r[0]);
        for (const k in PH) {
          delete PH[k];
          IDB.del('photo:' + k);
        }
        for (const k in r[1]) {
          PH[k] = r[1][k];
          IDB.set('photo:' + k, PH[k]);
        }
        for (const k in DEF) if (o.S && typeof o.S[k] === typeof DEF[k] && k !== 'map') S[k] = o.S[k];
        fixS();
        sel.track = D.track;
        saveS();
        saveD();
        layout();
        draw();
        toast('داتا گەڕێندرایەوە');
      });
    }),
  wipe: () =>
    ask(
      'سڕینەوەی هەموو داتا',
      'هەموو یاریزانان، وێنە، ڕێگا و ئەنجامەکان دەسڕێنەوە و ناگەڕێنەوە.',
      () => {
        setData(freshData());
        for (const k in PH) delete PH[k];
        IDB.clear();
        ui.ed = null;
        sel.track = D.track;
        saveD();
        draw();
        toast('هەموو داتا سڕایەوە');
      },
      'هەمووی بسڕەوە',
    ),
});

export { D, IDB, LS, PH, initStorage, newPlayer, player, saveD, saveS };
