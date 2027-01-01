/**
 * replay.js
 * تۆمارکردن و بینینەوەی یاری.
 */
import { heading } from './vehicle-physics.js';
import { effects } from './effects.js';
import { layoutViews } from './game-engine.js';
import { G, newView, seg } from './game-state.js';
import { ic } from './ui.js';
import { $, A, clamp, fields, lerp, ui } from './utils.js';

const RF = 7,
  RHZ = 12;
function record(dt) {
  const r = G.rec;
  if (!r || G.st === 'replay') return;
  r.t += dt;
  if (r.t < 1 / RHZ) return;
  r.t -= 1 / RHZ;
  if (r.n > RHZ * 420) return;
  const a = new Float32Array(G.cars.length * RF);
  G.cars.forEach((c, i) => {
    const o = i * RF;
    a[o] = c.d;
    a[o + 1] = c.x;
    a[o + 2] = c.h;
    a[o + 3] = c.s;
    a[o + 4] = c.v;
    a[o + 6] = c.ph ? G.P.dAng(heading(c.ph), G.P.at(c.d, c.x).th) : c.yaw || 0;
    a[o + 5] = (c.nOn || c.boost > 0 ? 1 : 0) + (c.brakeOn ? 2 : 0) + (c.out ? 4 : 0) + (c.dr > 0.3 ? 8 : c.dr < -0.3 ? 16 : 0);
  });
  r.f.push(a);
  r.n++;
}
const RP = { on: false, t: 0, sp: 1, car: 0, pause: false };
function startReplay() {
  RP.t = 0;
  RP.sp = 1;
  RP.pause = false;
  RP.car = G.cars.indexOf(G.hum[0]);
  G.st = 'replay';
  G.views = [newView(G.cars[RP.car], 0)];
  for (const s of G.T.segs) {
    for (const i of s.it) i.t = 0;
    if (s.ob) s.ob.t = 0;
  }
  layoutViews();
}
function stepReplay(dt) {
  const r = G.rec,
    n = r.n - 1;
  if (!RP.pause) RP.t = clamp(RP.t + dt * RP.sp, 0, n / RHZ);
  G.clock += RP.pause ? 0 : dt * RP.sp;
  const q = RP.t * RHZ,
    i = Math.min(n, Math.floor(q)),
    j = Math.min(n, i + 1),
    f = q - i;
  G.cars.forEach((c, k) => {
    const o = k * RF,
      a = r.f[i],
      b = r.f[j];
    if (!a) return;
    c.d = lerp(a[o], b[o], f);
    c.x = lerp(a[o + 1], b[o + 1], f);
    c.h = lerp(a[o + 2], b[o + 2], f);
    c.s = lerp(a[o + 3], b[o + 3], f);
    c.v = RP.pause ? 0 : lerp(a[o + 4], b[o + 4], f);
    c.yaw = lerp(a[o + 6], b[o + 6], f);
    const w = a[o + 5];
    c.nOn = w & 1;
    c.boost = 0;
    c.brakeOn = !!(w & 2);
    c.out = w & 4 ? 1 : 0;
    c.dr = w & 8 ? 0.8 : w & 16 ? -0.8 : 0;
  });
  for (const v of G.views) {
    v.sky += ((seg(v.car.d).c * v.car.v) / 11000) * dt * RP.sp * 46;
    if (!G.P) effects(v, dt * RP.sp);
  }
  if (RP.t >= n / RHZ) RP.pause = true;
}
function goReplay() {
  if (!G.rec.n) return;
  $('over').hidden = true;
  startReplay();
  $('rep').hidden = false;
  $('rep').innerHTML =
    `<button class="sq" data-act="rpx" aria-label="داخستن">${ic('out')}</button><button class="sq" data-act="rpp" aria-label="لێدان و ڕاگرتن" id="rpp">${ic('pause')}</button><input type="range" id="rpt" data-in="rpt" min="0" max="${((G.rec.n - 1) / RHZ).toFixed(1)}" step="0.1" value="0" aria-label="کات"><div class="seg">${[
      [0.25, 'خاو'],
      [1, 'ئاسایی'],
      [2, '×٢'],
      [4, '×٤'],
    ]
      .map(([v, t]) => `<button data-act="rps" data-arg="${v}" aria-pressed="${v === 1}">${t}</button>`)
      .join(
        '',
      )}</div><button class="lite" data-act="rpc">${ic('car')}<span id="rpn"></span></button><button class="lite" data-act="cam">${ic('cam')}کامێرا</button>`;
  fields.set('rpt', (v) => {
    RP.t = +v;
  });
  $('rpn').textContent = G.cars[RP.car].name;
}
function replayUi() {
  const r = $('rpt');
  if (r && document.activeElement !== r) r.value = RP.t;
  const b = $('rpp');
  if (b && b.dataset.s !== String(RP.pause)) {
    b.dataset.s = RP.pause;
    b.innerHTML = ic(RP.pause ? 'play' : 'pause');
  }
}
function endReplay() {
  $('rep').hidden = true;
  G.st = 'over2';
  $('over').innerHTML = ui.resHtml;
  $('over').hidden = false;
  $('over').querySelector('.go').focus({ preventScroll: true });
}
Object.assign(A, {
  replay: goReplay,
  rpx: endReplay,
  rpp: () => {
    if (RP.pause && RP.t >= (G.rec.n - 1) / RHZ) RP.t = 0;
    RP.pause = !RP.pause;
  },
  rps: (a, b) => {
    RP.sp = +a;
    for (const q of b.parentNode.children) q.setAttribute('aria-pressed', q === b);
  },
  rpc: () => {
    RP.car = (RP.car + 1) % G.cars.length;
    G.views = [newView(G.cars[RP.car], 0)];
    layoutViews();
    $('rpn').textContent = G.cars[RP.car].name;
  },
});

export { RP, endReplay, record, replayUi, stepReplay };
