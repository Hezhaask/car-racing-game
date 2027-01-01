/**
 * ai-opponents.js
 * زیرەکیی ڕکابەرەکان: تێپەڕاندن، پێچ، هەڵە و ئاستی گونجاو.
 */
import { KV } from './track-path.js';
import { G, SEG, hw, seg, world } from './game-state.js';
import { clamp, lerp } from './utils.js';

const AINAMES = ['ئارام', 'دلێر', 'شنە', 'هێمن', 'ژیار', 'ڕێبین', 'سۆزان'];
function aiDrive(c, dt) {
  const a = c.ai || (c.ai = { lane: c.x * 0.5, react: 0.08, mist: 0, mT: 0, tx: 0, ph: 0, nT: 99 }),
    st = c.st,
    s = seg(c.d);
  if (c.out) {
    c.v = Math.max(0, c.v - 6000 * dt);
    return;
  }
  let tv = st.max;
  const human = G.hum[0];
  if (c.done || c.d > G.finish) tv *= 0.35;
  else if (human && G.mode !== 'demo') {
    const gap = Math.max(...G.hum.map((h) => h.d)) - c.d;
    tv *= 1 + clamp(gap / 42000, -0.12, 0.14);
  }
  const ahead = seg(c.d + SEG * 8);
  if (!G.P) tv *= 1 - clamp((Math.abs(ahead.c) - 2.4) * 0.06 * (1.4 - world.grip), 0, 0.25);
  // هەڵەی مرۆیی
  a.mT -= dt;
  if (a.mT < -6 / Math.max(0.05, a.mist) && Math.random() < dt * 0.3) a.mT = 0.8;
  let tx = a.lane + clamp(s.c * 0.09, -0.3, 0.3) + Math.sin(G.clock * 0.5 + a.ph) * 0.1;
  if (a.mT > 0) {
    tx += -Math.sign(s.c || 1) * 0.55;
    tv *= 0.86;
  }
  for (let k = 3; k < 14; k++) {
    const o = seg(c.d + k * SEG).ob;
    if (o && !o.t && Math.abs(o.x - c.x) < hw() * 2 + 0.1) {
      tx = o.x + (o.x > 0 ? -1 : 1) * 0.5;
      break;
    }
  }
  for (const o of G.cars) {
    if (o === c) continue;
    const g = o.d - c.d;
    if (g > 0 && g < 2200 && Math.abs(o.x - c.x) < hw() * 2 + 0.08 && c.v > o.v * 0.97) {
      tx = o.x + (o.x > 0 ? -1 : 1) * (hw() * 2 + 0.16);
      if (g < 600) tv = Math.min(tv, o.v * 1.02);
    }
  }
  a.nT -= dt;
  if (a.nT < 0 && Math.abs(s.c) < 1) {
    a.nT = 9 + Math.random() * 9;
    c.boost = 1.1;
  }
  c.boost = Math.max(0, c.boost - dt);
  if (c.boost > 0) tv *= 1.15;
  c.oil = Math.max(0, c.oil - dt);
  c.shield = Math.max(0, c.shield - dt);
  c.hitT -= dt;
  if (G.P) {
    // جیهانی 3D: خێرایی بەپێی پێچەکان و گرتنی ڕێگا، بە تاودان و بریکی ڕاستەقینە
    const i = (Math.floor(c.d / SEG) + 2) % G.P.N,
      lim = (G.P.vmax[i] * (0.9 + (st.max / 20000) * 0.14)) / KV,
      w = c.d > G.finish || c.done ? 0.5 : 1,
      v = Math.max(18, c.v * KV),
      up = (Math.min(7.5, (135 + Math.max(0, st.acc - 0.2) * 900) / v) * (c.boost > 0 ? 1.5 : 1)) / KV;
    c.brakeOn = c.v > lim * 1.03 && G.mode !== 'demo';
    c.v += clamp(Math.min(tv, lim) * w - c.v, (-11 / KV) * dt, up * dt);
    c.v = Math.max(0, c.v);
  } else c.v += clamp(tv - c.v, -st.max * 0.6 * dt, st.max * st.acc * (c.v < st.max * 0.5 ? 1.2 : 0.75) * dt);
  const want = clamp((clamp(tx, -0.88, 0.88) - c.x) * 3, -1, 1) * 0.45;
  c.s = lerp(c.s, want + s.c * 0.06, Math.min(1, (dt / a.react) * 0.5));
  c.x = clamp(c.x + want * dt * 1.7 * Math.min(1, c.v / 4000), -1, 1);
  if (c.h > 0 || c.vh > 0) {
    c.h += c.vh * dt;
    c.vh -= 9500 * dt;
    if (c.h <= 0) c.h = c.vh = 0;
  }
}

export { AINAMES, aiDrive };
