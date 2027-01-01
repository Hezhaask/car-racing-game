/**
 * game-state.js
 * دۆخی یاری: دەستپێک، یاساکانی هەر شێوازێک، پلە و کۆتایی.
 */
import { is3D, setupWorld } from './renderer-3d.js';
import { DS, KV, makePath } from './track-path.js';
import { initBody, saveWear, surface, wearOf, wearSum } from './vehicle-controller.js';
import { AINAMES } from './ai-opponents.js';
import { sfx } from './audio.js';
import { CARS, carOf, lookOf, stats, upOf } from './cars.js';
import { confetti } from './effects.js';
import { showResults } from './leaderboard.js';
import { LEVELS, S } from './settings.js';
import { D, IDB, player } from './storage.js';
import { WEATHER, backdrop, buildTrack, trackOf } from './tracks.js';
import { big, toast } from './ui.js';
import { COLORS, clamp, ku, lerp, mod } from './utils.js';

const MODES = {
  single: ['پێشبڕکێی خێرا', 'لەگەڵ هەموو ڕکابەرەکان پێشبڕکێ بکە', 'flag'],
  two: ['دوو یاریزان', 'شاشەی دابەشکراو لەسەر یەک ئامێر', 'users'],
  duel: ['یاریزان و کۆمپیوتەر', 'یەک بەرامبەر یەک لەگەڵ زیرەکی دەستکرد', 'robot'],
  trial: ['دژی کات', 'ڕکابەرت تارمایی باشترین کاتی خۆتە', 'clock'],
  champ: ['پاڵەوانێتی', '٥ پێشبڕکێ و کۆکردنەوەی خاڵ', 'trophy'],
  knock: ['دەرکردن', 'هەر نیو خولێک، دوایین ئۆتۆمۆبیل دەردەچێت', 'out'],
  surv: ['مانەوە', 'وزەکەت کەم دەبێتەوە؛ خۆت لە بەربەستەکان بپارێزە', 'heart'],
  speed: ['ئاستەنگی خێرایی', 'بگە بە خاڵی پشکنین پێش تەواوبوونی کات', 'gauge'],
  drift: ['ئاستەنگی خلیسکان', 'لە ٧٥ چرکەدا زۆرترین خاڵی خلیسکان', 'drift'],
  free: ['لێخوڕینی ئازاد', 'بێ ڕکابەر و بێ کۆتایی', 'road'],
  tour: ['جامی دەرکردن', '٨ یاریزان، ٣ قۆناغ، یەک پاڵەوان', 'cup'],
  random: ['ڕێگای هەڕەمەکی', 'هەر جارێک ڕێگایەکی نوێ', 'dice'],
};
const SEG = 200,
  DEPTH = 0.84,
  CAMH = 1000,
  CAR_W = 780,
  KMH = 0.0212;
const G = { st: 'menu', mode: 'demo', cars: [], views: [], hum: [], t: 0, clock: 0, count: 0, T: null, laps: 2, rec: null };
const seg = (d) => {
  const s = G.T.segs;
  return s[mod(Math.floor(d / SEG), G.T.N)];
};
const hw = () => (G.P ? 0.98 / G.P.hw : CAR_W / 2 / G.T.RW); // نیوەپانی ئۆتۆمۆبیل بە یەکەی ڕێگا
function newCar(o) {
  return {
    d: 0,
    x: 0,
    v: 0,
    s: 0,
    dr: 0,
    h: 0,
    vh: 0,
    nitro: 0.35,
    nOn: 0,
    boost: 0,
    shield: 0,
    dmg: 0,
    oil: 0,
    hitT: 0,
    stars: 0,
    coins: 0,
    pts: 0,
    drift: 0,
    top: 0,
    hits: 0,
    lapT: 0,
    bestLap: null,
    done: 0,
    out: 0,
    lap: 0,
    ai: null,
    hum: -1,
    brakeOn: false,
    ...o,
  };
}
const world = {};
function setWorld(cfg) {
  const e = G.T.env,
    t = cfg.time && cfg.time !== 'track' ? cfg.time : G.T.def.time || e.time,
    w = cfg.weather && cfg.weather !== 'track' ? cfg.weather : G.T.def.weather || e.weather;
  world.time = t;
  world.w = w;
  world.grip = WEATHER[w][1] * (e.dirt ? 0.9 : 1);
  if (S.kids) world.grip = lerp(world.grip, 1, 0.6);
  world.sky =
    t === 'night'
      ? ['#0d1440', '#4657ac']
      : t === 'dawn'
        ? ['#7d8fe0', '#ffd3b0']
        : t === 'sunset'
          ? ['#ff9a56', '#ffe9ad']
          : e.sky;
  if (t !== 'night' && (w === 'rain' || w === 'fog' || w === 'snow'))
    world.sky = w === 'rain' ? ['#6d8296', '#c3d0da'] : w === 'snow' ? ['#9dbbd8', '#eef5fc'] : ['#b9c9d2', '#e9eff2'];
  world.bg = backdrop(e);
  world.dark = t === 'night' ? (e.snow ? 0.26 : 0.46) : t === 'dawn' || t === 'sunset' ? 0.07 : 0;
}
function startRace(cfg) {
  G.cfg = cfg;
  const m = (G.mode = cfg.mode),
    two = !!cfg.two,
    def = cfg.track;
  const o =
    m === 'surv'
      ? { obst: 0.75, items: 1.5 }
      : m === 'drift'
        ? { obst: 0, noRamp: true }
        : m === 'speed'
          ? { obst: def.obst * 0.5 }
          : {};
  G.T = buildTrack(def, o);
  setWorld(cfg);
  const solo = ['trial', 'surv', 'speed', 'drift', 'free'].includes(m);
  let nAI = solo ? 0 : m === 'duel' || m === 'tour' ? 1 : m === 'two' ? clamp(cfg.ai, 0, 6) : clamp(cfg.ai, 1, 7);
  if (m === 'knock' && nAI < 3) nAI = 5;
  G.laps = m === 'free' || m === 'surv' || m === 'speed' || m === 'drift' ? 0 : cfg.laps;
  G.finish = G.laps ? (def.sprint ? (G.T.L * clamp(def.fin, 20, 100)) / 100 : G.T.L * G.laps) : Infinity;
  if (m === 'knock') {
    G.laps = 0;
    G.finish = Infinity;
    G.round = 1;
  }
  enter3D();
  G.cars = [];
  G.hum = [];
  const people = two ? [player(0), player(1)] : [player(0)];
  people.forEach((p, i) => {
    const c = carOf(p.car),
      k = newCar({ name: p.name, pid: p.id, hum: i, type: c.type, look: lookOf(p), st: stats(c, upOf(p)), kind: c });
    G.hum.push(k);
  });
  const lv = LEVELS[cfg.level] || LEVELS.easy,
    ref = G.hum[0].st,
    pool = CARS.filter((c) => c.type !== 'off'),
    ais = [];
  const names = cfg.names || AINAMES;
  for (let i = 0; i < nAI; i++) {
    const c = pool[(i * 5 + 3 + def.seed) % pool.length],
      col = COLORS[(i + 1 + COLORS.indexOf(player(0).color) + 6) % 6];
    ais.push(
      newCar({
        name: names[i % names.length],
        av: i + 1,
        type: c.type,
        kind: c,
        look: { col, rim: i % 4, tyre: 0, sp: i % 4, light: i % 4, style: i % 4 },
        st: { ...ref, acc: ref.acc * 0.97, max: ref.max * (lv[1] + i * 0.022) },
        ai: { lane: ((i % 3) - 1) * 0.5, react: lv[2], mist: lv[3], mT: 0, tx: 0, ph: i * 1.7, nT: 4 + i * 2 },
      }),
    );
  }
  const grid = [...ais, ...G.hum];
  grid.forEach((c, i) => {
    const row = grid.length - 1 - i;
    c.d = SEG * (3 + Math.floor(row / 2) * 3.2) + 1;
    c.x = row % 2 ? 0.42 : -0.42;
    if (grid.length === 1) c.x = 0;
  });
  if (two && !nAI)
    G.hum.forEach((c, i) => {
      c.d = SEG * 3;
      c.x = i ? -0.4 : 0.4;
    });
  G.cars = grid;
  G.views = G.hum.map((c, i) => newView(c, i));
  if (G.P) {
    for (const c of G.hum) {
      const p = D.players.find((q) => q.id === c.pid);
      if (p && S.dmg && !S.kids) {
        c.wear = wearOf(p, c.kind.id);
        c.dmg = wearSum(c.wear);
      }
      initBody(c);
    }
    setupWorld();
  }
  G.clock = 0;
  G.count = 3.99;
  G.st = 'count';
  G.over = 0;
  G.endT = 0;
  G.ck = 0;
  G.left = m === 'drift' ? 75 : m === 'speed' ? (G.P ? 32 : 24) : null;
  G.energy = 100;
  G.hum.forEach((c) => {
    c.ck = 0;
  });
  G.rec = { n: 0, t: 0, f: [], cars: G.cars };
  G.ghost = null;
  G.gRec = [];
  if (m === 'trial')
    IDB.get('ghost:' + def.id + ':' + G.laps).then((g) => {
      if (g && G.mode === 'trial') G.ghost = g;
    });
  big(ku(3));
  sfx('count');
}
const newView = (car, i) => ({ car, i, shake: 0, sky: 0, parts: [], cam: S.cam, cx: null, rect: [0, 0, 1, 1] });
/** ئەگەر 3D چالاک بێت، شێوەی ڕاستەقینەی ڕێگا دروست دەکات؛ ئەگینا G.P = null (دیمەنی 2D) */
function enter3D() {
  G.P = is3D() ? makePath(G.T) : null;
  if (G.P) surface();
}
function demo(track) {
  const t = track || trackOf(D.track);
  G.cfg = null;
  G.mode = 'demo';
  G.T = buildTrack(t);
  setWorld({});
  G.finish = Infinity;
  enter3D();
  const p = player(0),
    c = carOf(p.car),
    k = newCar({
      type: c.type,
      kind: c,
      look: lookOf(p),
      st: stats(c),
      ai: { lane: 0, react: 0.08, mist: 0, mT: 0, tx: 0, ph: 0, nT: 99 },
    });
  k.st.max *= 0.36;
  k.d = SEG * 10;
  k.v = 3500;
  G.cars = [k];
  G.hum = [];
  G.views = [newView(k, 0)];
  if (G.P) setupWorld();
  G.st = 'menu';
  G.clock = 0;
  G.finish = Infinity;
  G.laps = 0;
  G.ghost = null;
}
const order = () =>
  [...G.cars].sort(
    (a, b) =>
      (b.out ? 0 : 1) - (a.out ? 0 : 1) ||
      (a.out && b.out ? b.out - a.out : 0) ||
      (a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.d - a.d),
  );
const place = (c) => order().indexOf(c) + 1;
function rules(dt) {
  const m = G.mode,
    hs = G.hum,
    h = hs[0];
  if (G.left != null) {
    const p = Math.ceil(G.left);
    G.left = Math.max(0, G.left - dt);
    if (G.left <= 5 && Math.ceil(G.left) !== p) sfx('count');
    if (G.left <= 0) return finish();
  }
  if (m === 'speed') {
    const q = Math.floor(h.d / (G.T.L / 4));
    if (q > h.ck) {
      h.ck = q;
      const add = Math.max(
        2.5,
        (G.P ? G.P.lapTime(h.st.max * KV * 0.9) / 4 + 1.5 : G.T.L / 4 / (h.st.max * 0.85)) - q * (G.P ? 0.7 : 0.25),
      );
      G.left += add;
      h.pts += 50;
      toast(`خاڵی پشکنین! +${ku(add.toFixed(1))} چرکە`, 1400);
      sfx('lap');
    }
    h.pts += Math.max(0, h.v * KMH - 120) * dt * 0.25;
  }
  if (m === 'drift') h.pts = Math.round(h.drift);
  if (m === 'surv') {
    G.energy -= dt * (1.6 + G.t * 0.03);
    h.pts = Math.floor(G.t * 10) + h.stars * 10;
    if (G.energy <= 0) {
      G.energy = 0;
      h.out = G.t;
      return finish();
    }
  }
  if (m === 'trial') {
    const i = Math.floor(G.t * 10);
    if (i >= G.gRec.length / 2) G.gRec.push(Math.round(h.d), +h.x.toFixed(3));
  }
  if (m === 'knock') {
    const on = G.cars.filter((c) => !c.out),
      line = (G.round * G.T.L) / 2 + SEG * 12;
    if (on.filter((c) => c.d >= line).length >= on.length - 1) {
      const last = on.sort((a, b) => a.d - b.d)[0];
      last.out = G.t;
      G.round++;
      toast(`${last.name} دەرچوو!`, 2000);
      sfx('out');
      const left = G.cars.filter((c) => !c.out);
      if (left.length === 1 || hs.every((c) => c.out)) {
        if (left.length === 1) left[0].done = G.t;
        return finish();
      }
    }
  }
  if (G.laps) {
    if (hs.every((c) => c.done)) return finish();
    if (hs.some((c) => c.done)) {
      G.endT = G.endT || G.t + 30;
      if (G.t > G.endT) return finish();
    }
  }
}
function finish() {
  G.st = 'over';
  if (G.P) saveWear();
  for (const c of G.cars)
    if (!c.done && !c.out && isFinite(G.finish))
      c.est = G.t + Math.max(0.3, (G.finish - c.d) / Math.max(4000, c.st.max * 0.8 * (G.P ? DS * 0.8 : 1)));
  const p = place(G.hum[0]),
    good = ['trial', 'speed', 'drift', 'surv'].includes(G.mode) || p <= 3;
  sfx(good ? 'win' : 'lose');
  if (good) confetti();
  setTimeout(() => {
    if (G.st === 'over') showResults();
  }, 1900);
}

export { CAMH, CAR_W, DEPTH, G, KMH, MODES, SEG, demo, hw, newView, order, rules, seg, startRace, world };
