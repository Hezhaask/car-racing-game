/**
 * vehicle-controller.js
 * بەستنەوەی فیزیای 3D بە یاسا و داتای یارییەکە: کۆنتڕۆڵ، یارمەتی لێخوڕین، پێکدادان و زیان.
 * c: ئۆتۆمۆبیلی یاری (d دووری، x لا، v خێرایی). c.ph: جەستەی فیزیایی، تەنها بۆ مرۆڤەکان.
 */
import { sfx } from './audio.js';
import { G, SEG, world } from './game-state.js';
import { buzz } from './gamepad.js';

import { emit, impactFx } from './renderer-3d.js';
import { S } from './settings.js';
import { D, saveD } from './storage.js';
import { KV, MPS } from './track-path.js';
import { clamp, lerp, mod } from './utils.js';
import { heading, impulse, newBody, placeBody, speedOf, stepBody } from './vehicle-physics.js';

const DECOR_R = {
  tree: 0.6,
  pine: 0.6,
  palm: 0.45,
  lamp: 0.3,
  rock: 1.6,
  cactus: 0.5,
  house: 4.6,
  hut: 3.4,
  block: 7,
  tower: 7,
  brick: 6,
  factory: 9,
  tent: 4,
  barrels: 1.6,
  stand: 7,
  flags: 0.5,
  snowman: 1,
  fir: 0.6,
  barn: 5,
};
const assistLevel = () => (S.assist === 'auto' ? (S.kids ? 0 : 1) : ({ easy: 0, normal: 1, sim: 2 }[S.assist] ?? 1));
const options = { mu: 1.4, wet: 0, brk: 1, off: 1, assist: 1, stab: 2, manual: false };
function surface() {
  const a = assistLevel(),
    rainy = world.w === 'rain' || world.w === 'storm',
    snow = world.w === 'snow' || !!G.T.env.snow;
  options.assist = a;
  options.stab = [5, 2.4, 0][a];
  options.wet = rainy ? 1 : 0;
  // گرتنی ڕێگا: وشک ١، باران کەمتر، بەفر زۆر کەمتر
  const w = { rain: 0.8, storm: 0.68, snow: 0.6, dust: 0.93 }[world.w] ?? (snow ? 0.72 : 1),
    dirt = G.T.env.dirt ? 0.86 : 1;
  options.mu = (a === 0 ? 1.75 : a === 1 ? 1.45 : 1.25) * lerp(w, 1, a === 0 ? 0.45 : 0) * dirt;
  options.brk = clamp(options.mu, 0.5, 1.4);
  options.off = a === 0 ? 1.55 : 1;
  options.manual = !!S.manual && a > 0;
  G.P.speeds(options.mu * (a === 0 ? 0.74 : 0.86));
  return options;
}
const vmaxOf = (c) => c.st.max * KV;
function initBody(c) {
  c.ph = newBody(c.type, c.st, vmaxOf(c), c.kind?.drv || 'rwd', c.look.tyre);
  const wear = c.wear || { f: 0, b: 0, l: 0, r: 0 };
  Object.assign(c.ph.dz, wear);
  const a = G.P.at(c.d, c.x);
  placeBody(c.ph, a.x, a.y, a.z, a.th, a.pitch);
  c.ph.hint = a.i;
  c.stuck = 0;
}
/** گەڕاندنەوە بۆ سەر ڕێگا */
function resetCar(c, speed = 6) {
  const a = G.P.at(c.d, clamp(c.x, -0.5, 0.5));
  placeBody(c.ph, a.x, a.y + 0.15, a.z, a.th, a.pitch, speed);
  c.ph.hint = a.i;
  c.stuck = 0;
}
const ctl = { steer: 0, delta: null, gas: 0, brake: 0, hand: false, nitro: false, boost: false, up: false, down: false };
function driveBody(c, k, dt, ok) {
  const b = c.ph,
    P = G.P,
    o = options,
    i = b.hint < 0 ? 0 : b.hint,
    v = speedOf(b),
    rel = P.dAng(heading(b), P.th[i]);
  ctl.gas = ok ? k.gas : 0;
  ctl.brake = ok ? k.brake : c.done || c.out ? 0.5 : G.st === 'race' ? 0 : 1;
  ctl.hand = ok && !!k.drift;
  ctl.nitro = !!c.nOn;
  ctl.boost = c.boost > 0;
  ctl.up = ok && !!k.up;
  ctl.down = ok && !!k.down;
  ctl.hold = !ok;
  ctl.steer = c.s;
  ctl.delta = null;
  if (o.assist === 0 && v > 3 && !ctl.hand && Math.abs(rel) < 1.3) {
    // یارمەتی منداڵان: سوکان ئاراستە بەپێی ڕێگا دەگۆڕێت، نەک بەپێی جیهان
    const look = (i + Math.round(clamp(v * 0.14, 1, 8))) % P.N,
      ff = Math.atan(b.L * (1 + 0.0022 * v * v) * P.kap[look]),
      out = Math.abs(c.x) > 0.68 ? -Math.sign(c.x) * (Math.abs(c.x) - 0.68) * 1.5 : 0,
      want = c.s * clamp(5.2 / Math.max(8, v) + 0.09, 0.1, 0.45) + clamp(out, -0.45, 0.45);
    // زیاتر لەم گۆشەیە تایەکان گرتن لەدەست دەدەن
    const top = Math.atan((b.L * o.mu * b.C.mu * 9.8) / Math.max(30, v * v)) + 0.11;
    ctl.delta = clamp(ff + (want - rel) * clamp(26 / Math.max(10, v), 0.5, 2.2), -Math.min(0.5, top), Math.min(0.5, top));
    // پێش پێچی توند خۆی خاو دەبێتەوە
    const lim = P.vmax[(i + 4) % P.N] * (Math.abs(c.x) > 0.85 ? 0.86 : 1.02);
    if (v > lim && !ctl.brake) {
      ctl.gas *= clamp(1 - (v - lim) * 0.35, 0, 1);
      if (v > lim + 2.5) ctl.brake = clamp((v - lim) * 0.06, 0, 0.55);
    }
  }
  stepBody(b, P, ctl, o, dt);
  if (b.shifted) {
    b.shifted = false;
    sfx('shift');
  }
  walls(c, dt);
  // گواستنەوەی ئەنجام بۆ یاسا و نیشاندەر
  const at = b.hint + (b.gt || 0),
    prev = mod(c.d / SEG, P.N);
  let step = at - prev;
  step -= Math.round(step / P.N) * P.N;
  c.dNext = c.d + step * SEG;
  c.x = b.lat / P.hw;
  const fv = speedOf(b);
  c.v = Math.max(0, fv) / KV;
  c.rev = fv < -0.5;
  c.h = b.air > 0.06 ? Math.max(0, (b.p[1] - b.gy - b.C.cg) * 100) : 0;
  c.dr = Math.abs(b.beta) > 0.09 && fv > 6 ? clamp(-b.beta / 0.32, -1, 1) : 0;
  if (b.land > 0.3) {
    sfx('land');
    buzz(30, c.hum);
    if (b.land > 0.8) damage(c, 0, (b.land - 0.6) * 14);
  }
  // گیرخواردن یان سەروژێری: دوای ٣ چرکە بۆ سەر ڕێگا
  const bad = b.u[1] < 0.35 || Math.abs(b.lat) > P.hw + 34 || (ok && ctl.gas > 0.5 && Math.abs(fv) < 1);
  c.stuck = bad ? c.stuck + dt : 0;
  if (c.stuck > (b.u[1] < 0.35 || Math.abs(b.lat) > P.hw + 34 ? 1.4 : 3.2)) resetCar(c);
}
/** بەربەستی ڕێگا و شتەکانی دەوروبەر */
function walls(c, dt) {
  const b = c.ph,
    P = G.P,
    i = b.hint,
    th = P.th[i],
    nx = -Math.sin(th),
    nz = Math.cos(th);
  for (const s of [-1, 1]) {
    if (!P.rail[s < 0 ? 0 : 1][i]) continue;
    const ext = 0.95 + Math.abs(Math.sin(P.dAng(heading(b), th))) * 1.2,
      over = b.lat * s + ext - P.railX;
    if (over <= 0 || over > 4.5) continue;
    b.p[0] -= nx * s * over;
    b.p[2] -= nz * s * over;
    b.lat -= s * over;
    const vn = (b.v[0] * nx + b.v[2] * nz) * s;
    if (vn > 0) {
      const j = -vn * 1.25;
      b.v[0] += nx * s * j;
      b.v[2] += nz * s * j;
      const tx = Math.cos(th),
        tz = Math.sin(th),
        vt = b.v[0] * tx + b.v[2] * tz,
        fr = Math.min(Math.abs(vt), vn * 0.3 + dt * 3) * Math.sign(vt);
      b.v[0] -= tx * fr;
      b.v[2] -= tz * fr;
      // ئاراستەی ئۆتۆمۆبیل دەگەڕێتەوە بۆ درێژایی بەربەستەکە
      const r = P.dAng(heading(b), th);
      b.w[1] += clamp(r, -0.6, 0.6) * Math.min(3, vn) * 0.6;
      if (vn > 1.2) hitCar(c, r * s > 0.35 ? 'f' : s < 0 ? 'l' : 'r', vn, 0.1);
      if (Math.abs(vt) > 6) emit('spark', b.p[0] + nx * s, b.p[1] - 0.1, b.p[2] + nz * s, 2);
    }
  }
  // دار، خانوو و بەرد
  if (Math.abs(b.lat) > P.hw + 1)
    for (let k = -4; k <= 4; k++)
      for (const o of G.T.segs[mod(i + k, P.N)].w3 || []) {
        const dx = b.p[0] - o.x,
          dz = b.p[2] - o.z,
          q = Math.hypot(dx, dz),
          R = o.r + 1.1;
        if (q > R || q < 0.01) continue;
        const ux = dx / q,
          uz = dz / q,
          vn = b.v[0] * ux + b.v[2] * uz;
        b.p[0] += ux * (R - q);
        b.p[2] += uz * (R - q);
        if (vn < 0) {
          b.v[0] -= ux * vn * 1.3;
          b.v[2] -= uz * vn * 1.3;
          const side = ux * b.f[0] + uz * b.f[2];
          if (-vn > 1.5) hitCar(c, side < -0.6 ? 'f' : side > 0.6 ? 'b' : ux * b.r[0] + uz * b.r[2] > 0 ? 'l' : 'r', -vn, 0.2);
        }
      }
}
const dmgOn = () => S.dmg && !S.kids;
/** زیان بۆ بەشێک: f پێشەوە (بزوێنەر)، b دواوە، l و r لاکان (ڕێکیی تایەکان). 0: هەمووی */
function damage(c, zone, n) {
  if (!dmgOn() || c.shield > 0) return;
  const z = c.ph?.dz;
  if (z) for (const k of zone ? [zone] : ['f', 'b', 'l', 'r']) z[k] = clamp(z[k] + n * (zone ? 1.6 : 0.5), 0, 100);
  c.dmg = clamp(c.dmg + n, 0, 100);
}
/** دەنگ، لەرین، زیان و گۆڕانی لەش دوای پێکدادان. v: خێراییی لێدان بە م/چ */
function hitCar(c, zone, v, dent = 0.1) {
  if (c.shield > 0) {
    if (c.hitT <= 0) sfx('shield');
    c.hitT = 0.4;
    return;
  }
  if (c.hitT > 0) return;
  c.hitT = 0.35;
  c.hits++;
  damage(c, zone, clamp(v * 1.5, 1, 30));
  if (G.mode === 'surv' && c.hum === 0) G.energy -= clamp(v * 1.3, 3, 16);
  if (c.hum >= 0) {
    sfx(v > 4 ? 'crash' : 'bump');
    buzz(v > 4 ? 90 : 40, c.hum);
  }
  impactFx(c, zone, v, dmgOn() ? dent : 0);
}
/** ئۆتۆمۆبیل لەگەڵ ئۆتۆمۆبیل: هەر یەکێک دوو بازنەیە (پێشەوە و دواوە) */
const poses = new Map();
function poseOf(c) {
  let p = poses.get(c);
  if (!p) poses.set(c, (p = {}));
  if (c.ph) {
    p.x = c.ph.p[0];
    p.z = c.ph.p[2];
    p.fx = c.ph.f[0];
    p.fz = c.ph.f[2];
    p.vx = c.ph.v[0];
    p.vz = c.ph.v[2];
  } else {
    const a = G.P.at(c.d, c.x),
      t = a.th + (c.yaw || 0);
    p.x = a.x;
    p.z = a.z;
    p.fx = Math.cos(t);
    p.fz = Math.sin(t);
    p.vx = Math.cos(t) * c.v * KV;
    p.vz = Math.sin(t) * c.v * KV;
  }
  return p;
}
function collide3() {
  const cs = G.cars,
    R = 1.02,
    O = 1.15;
  for (let i = 0; i < cs.length; i++)
    for (let j = i + 1; j < cs.length; j++) {
      const a = cs[i],
        b = cs[j];
      if ((!a.ph && !b.ph) || a.out || b.out) continue;
      const gap = Math.abs(a.d - b.d) % G.T.L;
      if (gap > 900 && gap < G.T.L - 900) continue;
      if (Math.abs(a.h - b.h) > 130) continue;
      const A = poseOf(a),
        B = poseOf(b);
      let best = 0,
        bx = 0,
        bz = 0,
        sa = 0,
        sb = 0;
      for (const p of [-O, O])
        for (const q of [-O, O]) {
          const dx = A.x + A.fx * p - B.x - B.fx * q,
            dz = A.z + A.fz * p - B.z - B.fz * q,
            l = Math.hypot(dx, dz) || 0.01,
            pen = 2 * R - l;
          if (pen > best) {
            best = pen;
            bx = dx / l;
            bz = dz / l;
            sa = p;
            sb = q;
          }
        }
      if (best <= 0) continue;
      const vn = (A.vx - B.vx) * bx + (A.vz - B.vz) * bz,
        ma = a.ph ? a.ph.C.m : 1400,
        mb = b.ph ? b.ph.C.m : 1400,
        J = vn < 0 ? (-1.3 * vn) / (1 / ma + 1 / mb) : 0,
        ka = mb / (ma + mb);
      nudge(a, bx, bz, best * ka, J, sa, A);
      nudge(b, -bx, -bz, best * (1 - ka), J, sb, B);
      if (vn < -0.8) {
        if (a.hum >= 0) hitCar(a, zoneOf(A, -bx, -bz), -vn, 0.12);
        if (b.hum >= 0) hitCar(b, zoneOf(B, bx, bz), -vn, 0.12);
      }
    }
}
const zoneOf = (p, x, z) => {
  const f = p.fx * x + p.fz * z;
  return f > 0.7 ? 'f' : f < -0.7 ? 'b' : -p.fz * x + p.fx * z > 0 ? 'r' : 'l';
};
function nudge(c, x, z, pen, J, off, p) {
  if (c.ph) {
    c.ph.p[0] += x * pen;
    c.ph.p[2] += z * pen;
    if (J) impulse(c.ph, x * J, 0, z * J, p.fx * off * 0.5, 0, p.fz * off * 0.5);
  } else {
    // ئۆتۆمۆبیلی کۆمپیوتەر لەسەر هێڵی ڕێگایە: کاریگەرییەکە دەگۆڕدرێت بۆ لا و خێرایی
    const th = G.P.at(c.d, c.x).th,
      ct = Math.cos(th),
      st = Math.sin(th),
      dv = J / 1400;
    c.x = clamp(c.x + ((-st * x + ct * z) * (pen + dv * 0.06)) / G.P.hw, -1, 1);
    c.d += ((ct * x + st * z) * pen * SEG) / MPS;
    c.v = Math.max(0, c.v + ((ct * x + st * z) * dv) / KV);
    c.yaw = clamp((c.yaw || 0) + (-st * x + ct * z) * dv * 0.02, -0.5, 0.5);
  }
}
/** خاوکردنەوە دوای بەرکەوتن بە بەربەستی بچووک */
function slow(c, f) {
  c.v *= f;
  if (c.ph) for (let i = 0; i < 3; i++) c.ph.v[i] *= f;
}
/** زیانی ئۆتۆمۆبیل لەگەڵ یاریزان پاشەکەوت دەکرێت تا لە گەراج چاک بکرێتەوە */
function saveWear() {
  if (!dmgOn()) return;
  for (const c of G.hum) {
    const p = D.players.find((q) => q.id === c.pid);
    if (!p || !c.ph) continue;
    p.wear ??= {};
    const z = c.ph.dz;
    p.wear[c.kind.id] = { f: Math.round(z.f), b: Math.round(z.b), l: Math.round(z.l), r: Math.round(z.r) };
  }
  saveD();
}
const wearOf = (p, id = p.car) => ({ f: 0, b: 0, l: 0, r: 0, ...p.wear?.[id] });
const wearSum = (w) => Math.round((w.f + w.b + w.l + w.r) / 4);

export {
  DECOR_R,
  assistLevel,
  collide3,
  damage,
  driveBody,
  hitCar,
  initBody,
  options,
  resetCar,
  saveWear,
  slow,
  surface,
  wearOf,
  wearSum,
};
