/**
 * vehicle-physics.js
 * فیزیای ڕاستەقینەی ئۆتۆمۆبیل بۆ جیهانی 3D: جەستەی ڕەق بە شەش ئاراستە، چوار تایەی سەربەخۆ
 * بە سەسپێنشن، مۆدێلی خلیسکانی تایە، بزوێنەر و گێڕبۆکس، گواستنەوەی کێش و زیان.
 * یەکەکان SI ن: مەتر، کیلۆگرام، چرکە. ئاراستەکان: X پێشەوە، Y سەرەوە، Z ڕاست.
 */
import { clamp, lerp } from './utils.js';

const G0 = 9.81,
  HZ = 240;
// هەر جۆرێک: کێش، مەودای تایەکان، پانی، ڕادیۆسی تایە، بەرزیی ناوەندی کێش، سپرینگ، دامپەر، گرتنی تایە، هێزی خوارەوە
const CHASSIS = {
  sport: { m: 1380, a: 1.3, b: 1.3, tw: 1.6, R: 0.34, cg: 0.46, f: 1.9, z: 0.42, mu: 1, cl: 0.9 },
  super: { m: 1420, a: 1.38, b: 1.3, tw: 1.68, R: 0.35, cg: 0.4, f: 2.3, z: 0.46, mu: 1.1, cl: 1.7 },
  classic: { m: 1180, a: 1.3, b: 1.25, tw: 1.44, R: 0.32, cg: 0.55, f: 1.35, z: 0.3, mu: 0.88, cl: 0.2 },
  rally: { m: 1260, a: 1.28, b: 1.24, tw: 1.58, R: 0.34, cg: 0.5, f: 1.7, z: 0.42, mu: 1, cl: 0.7 },
  racing: { m: 760, a: 1.55, b: 1.45, tw: 1.66, R: 0.35, cg: 0.3, f: 3.2, z: 0.55, mu: 1.25, cl: 3.2 },
  off: { m: 1900, a: 1.4, b: 1.35, tw: 1.64, R: 0.43, cg: 0.72, f: 1.3, z: 0.34, mu: 0.92, cl: 0.1 },
};
const TYRE = [
  { name: 'ئاسایی', road: 1, wet: 1, dirt: 0.8 },
  { name: 'وەرزشی', road: 1.07, wet: 0.86, dirt: 0.66 },
  { name: 'شاخەوانی', road: 0.93, wet: 1.02, dirt: 1.08 },
];
const SUSP = 0.34; // درێژیی سەسپێنشن
const TRQ = [
  [0, 0.5],
  [0.15, 0.68],
  [0.35, 0.9],
  [0.6, 1],
  [0.8, 0.97],
  [1, 0.8],
  [1.08, 0],
];
const torque = (x) => {
  for (let i = 1; i < TRQ.length; i++)
    if (x <= TRQ[i][0]) return lerp(TRQ[i - 1][1], TRQ[i][1], (x - TRQ[i - 1][0]) / (TRQ[i][0] - TRQ[i - 1][0]));
  return 0;
};
/** ڕێژەی هێزی تایە: بەرز دەبێتەوە تا خلیسکانی گونجاو، پاشان کەم دەبێتەوە */
const pac = (s) => (s < 1 ? s * (1.5 - 0.5 * s * s) : 1 - 0.24 * (1 - Math.exp(-(s - 1) * 0.55)));

/** st: لە cars.js (stats)، vmax بە م/چ */
function newBody(type, st, vmax, drv, tyre) {
  const C = CHASSIS[type] || CHASSIS.sport,
    L = C.a + C.b,
    wheel = (x, z, front) => {
      const load = (C.m * G0 * (front ? C.b : C.a)) / L / 2,
        w2 = (2 * Math.PI * C.f) ** 2,
        ms = load / G0;
      return {
        x,
        z,
        front,
        k: ms * w2,
        cd: 2 * C.z * ms * Math.sqrt(w2),
        load,
        rest: load / (ms * w2),
        w: 0,
        comp: load / (ms * w2),
        N: load,
        rot: 0,
        steer: 0,
        sr: 0,
        sa: 0,
        slip: 0,
        y: 0,
        on: true,
        surf: 0,
      };
    };
  const top = (vmax * 1.03) / C.R, // ڕادیان لە چرکەدا
    red = { racing: 11500, super: 8600, sport: 7800, rally: 7400, classic: 6000, off: 5200 }[type] || 7500,
    redW = (red * 2 * Math.PI) / 60,
    gTop = redW / top,
    n = 6,
    gears = [];
  for (let i = 0; i < n; i++) gears.push(gTop * (1 / 0.27) ** ((n - 1 - i) / (n - 1)));
  const power = C.m * (150 + Math.max(0, st.acc - 0.2) * 950);
  return {
    C,
    L,
    type,
    drv,
    tyre: TYRE[tyre] || TYRE[0],
    p: [0, 0, 0],
    v: [0, 0, 0],
    q: [0, 0, 0, 1],
    w: [0, 0, 0],
    f: [1, 0, 0],
    u: [0, 1, 0],
    r: [0, 0, 1],
    I: [C.m * 0.42, C.m * 1.75, C.m * 1.6],
    wh: [wheel(C.a, -C.tw / 2, true), wheel(C.a, C.tw / 2, true), wheel(-C.b, -C.tw / 2, false), wheel(-C.b, C.tw / 2, false)],
    gears,
    gear: 1,
    shiftT: 0,
    rpm: 900,
    red,
    idle: type === 'racing' ? 2400 : 850,
    thr: 0,
    load: 0,
    Tmax: power / (0.86 * redW),
    power,
    vmax,
    drag: (power * 0.62) / vmax ** 3,
    steer: 0,
    acc: 0,
    aLat: 0,
    hint: -1,
    air: 0,
    land: 0,
    acc0: 0,
    dz: { f: 0, b: 0, l: 0, r: 0 },
    hitV: 0,
    slip: 0,
    t: 0,
    beta: 0,
  };
}
const axes = (b) => {
  const [x, y, z, w] = b.q;
  b.f[0] = 1 - 2 * (y * y + z * z);
  b.f[1] = 2 * (x * y + z * w);
  b.f[2] = 2 * (x * z - y * w);
  b.u[0] = 2 * (x * y - z * w);
  b.u[1] = 1 - 2 * (x * x + z * z);
  b.u[2] = 2 * (y * z + x * w);
  b.r[0] = 2 * (x * z + y * w);
  b.r[1] = 2 * (y * z - x * w);
  b.r[2] = 1 - 2 * (x * x + y * y);
};
/** دانانی ئۆتۆمۆبیل لەسەر ڕێگا. th: ئاراستە، pitch: لێژی */
function placeBody(b, x, y, z, th, pitch, speed = 0) {
  const cy = Math.cos(-th / 2),
    sy = Math.sin(-th / 2),
    cp = Math.cos(pitch / 2),
    sp = Math.sin(pitch / 2);
  // یەکەم سووڕان لە دەوری Z (لێژی)، پاشان لە دەوری Y (ئاراستە)
  b.q = [sy * sp, sy * cp, cy * sp, cy * cp];
  axes(b);
  b.p = [x, y + b.C.cg + 0.02, z];
  b.v = b.f.map((k) => k * speed);
  b.w = [0, 0, 0];
  b.hint = -1;
  for (const w of b.wh) {
    w.w = speed / b.C.R;
    w.comp = w.rest;
  }
  b.gear = 1;
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** هێزێک لە خاڵێکدا (r: لە ناوەندی کێشەوە) */
function push(b, F, T, fx, fy, fz, rx, ry, rz) {
  F[0] += fx;
  F[1] += fy;
  F[2] += fz;
  T[0] += ry * fz - rz * fy;
  T[1] += rz * fx - rx * fz;
  T[2] += rx * fy - ry * fx;
}
const impulse = (b, jx, jy, jz, rx, ry, rz) => {
  b.v[0] += jx / b.C.m;
  b.v[1] += jy / b.C.m;
  b.v[2] += jz / b.C.m;
  const T = [ry * jz - rz * jy, rz * jx - rx * jz, rx * jy - ry * jx];
  for (const [ax, k] of [
    [b.f, 0],
    [b.u, 1],
    [b.r, 2],
  ]) {
    const t = dot(T, ax) / b.I[k];
    for (let i = 0; i < 3; i++) b.w[i] += ax[i] * t;
  }
};

/**
 * یەک فرەیم. k: { steer, gas, brake, hand, nitro, boost, up, down }
 * o: { mu, wet, snow, assist 0..2, manual, track, tx (پێچ و جیاوازیی ئاراستە) }
 */
function stepBody(b, path, k, o, dt) {
  const n = Math.max(1, Math.round(dt * HZ)),
    h = dt / n,
    C = b.C;
  b.land = 0;
  b.slip = 0;
  const v0 = dot(b.v, b.f);
  // گۆڕینی گێڕ
  b.shiftT = Math.max(0, b.shiftT - dt);
  if (o.manual) {
    if (k.up && b.gear < b.gears.length) shift(b, b.gear < 0 ? 0 : b.gear + 1);
    if (k.down && b.gear > -1) shift(b, b.gear - 1 || (v0 < 2 ? -1 : 1));
    if (b.gear === 0) b.gear = 1;
  } else if (b.shiftT <= 0) {
    if (b.gear > 0) {
      if (k.brake > 0.1 && k.gas < 0.1 && v0 < 0.8 && !k.hold) shift(b, -1);
      else if (b.rpm > b.red * (0.8 + 0.17 * b.thr) && b.gear < b.gears.length && !b.air) shift(b, b.gear + 1);
      else if (b.gear > 1) {
        const r = (Math.max(0, v0) / C.R) * b.gears[b.gear - 2] * 9.549;
        if (r < b.red * (0.5 + 0.22 * b.thr)) shift(b, b.gear - 1);
      }
    } else if (k.gas > 0.1 && v0 > -1.5) shift(b, 1);
  }
  const rev = b.gear < 0;
  let gas = k.gas,
    brake = k.brake;
  if (o.assist < 2 && !k.hand && Math.abs(b.beta) > 0.2) gas *= 0.35;
  if (rev && !o.manual) [gas, brake] = [k.brake, k.gas];
  const eng = 1 - (b.dz.f / 100) * 0.35,
    extra = k.nitro ? 1.45 : 1;
  b.thr = lerp(b.thr, b.shiftT > 0.06 ? 0 : gas, Math.min(1, dt * 14));
  // گۆشەی سوکان: لە خێراییدا کەم دەبێتەوە
  const spd = Math.hypot(b.v[0], b.v[2]),
    lim = clamp(Math.atan((b.L * 1.25 * (o.mu * C.mu * G0 + 2)) / Math.max(20, spd * spd)) + 0.075, 0.06, 0.58),
    align = ((b.dz.l - b.dz.r) / 100) * 0.03,
    want = clamp(k.delta ?? k.steer * lim, -0.6, 0.6) + align;
  b.steer += clamp(want - b.steer, -3.2 * dt, 3.2 * dt);
  let airT = 0,
    acc = [0, 0, 0];
  for (let s = 0; s < n; s++) {
    axes(b);
    const F = [0, -C.m * G0, 0],
      T = [0, 0, 0],
      vx = dot(b.v, b.f),
      vr = dot(b.v, b.r);
    // بەرگریی هەوا و هێزی خوارەوە
    const sp2 = Math.hypot(b.v[0], b.v[1], b.v[2]),
      dg = b.drag * sp2 * (k.nitro || k.boost ? 0.62 : 1);
    F[0] -= b.v[0] * dg;
    F[1] -= b.v[1] * dg;
    F[2] -= b.v[2] * dg;
    const dn = C.cl * vx * vx * 0.9;
    for (let i = 0; i < 3; i++) F[i] -= b.u[i] * dn;
    if (k.boost && !b.air) for (let i = 0; i < 3; i++) F[i] += b.f[i] * C.m * 7;
    // ڕووی زەوی و سەسپێنشن
    let on = 0;
    for (const w of b.wh) {
      const ax = b.f[0] * w.x + b.r[0] * w.z,
        ay = b.f[1] * w.x + b.r[1] * w.z,
        az = b.f[2] * w.x + b.r[2] * w.z,
        X = b.p[0] + ax,
        Y = b.p[1] + ay,
        Z = b.p[2] + az,
        g = path.ground(X, Z, b.hint < 0 ? -1 : b.hint);
      if (b.hint < 0) b.hint = g.i;
      w.surf = g.surf;
      w.gi = g.i;
      w.lat = g.lat;
      // لە بارودۆخی ئاساییدا: بەرزیی ناوەند = ڕادیۆس + سەسپێنشن
      const gap = (Y - g.y) / Math.max(0.35, b.u[1]),
        full = C.cg + w.rest, // دوورییەک کە تایە تێیدا تەنها بەر زەوی دەکەوێت
        c = clamp(full - gap, 0, SUSP + 0.25),
        rate = (c - w.comp) / h;
      w.comp = c;
      w.on = c > 0;
      w.y = Math.min(c, SUSP) - w.rest;
      if (!w.on) {
        w.N = 0;
        continue;
      }
      on++;
      w.N = w.k * c + w.cd * clamp(rate, -4, 4);
      if (c > w.rest + 0.16) w.N += w.k * 7 * (c - w.rest - 0.16);
      w.N = clamp(w.N, 0, w.load * 7);
      w.rx = ax;
      w.ry = g.y - b.p[1];
      w.rz = az;
    }
    // بارەکانی دژە لاربوون
    for (const [l, r] of [
      [0, 1],
      [2, 3],
    ]) {
      const A = b.wh[l],
        B = b.wh[r];
      if (!A.on || !B.on) continue;
      const q = clamp((A.comp - B.comp) * A.k * 0.55, -B.N, A.N * 3);
      A.N = Math.max(0, A.N + q);
      B.N = Math.max(0, B.N - q);
    }
    if (!on) airT += h;
    // بزوێنەر
    const ratio = rev ? -b.gears[0] : b.gears[b.gear - 1],
      dw = b.drv === 'fwd' ? [0, 1] : b.drv === 'rwd' ? [2, 3] : [0, 1, 2, 3],
      wAvg = dw.reduce((q, i) => q + b.wh[i].w, 0) / dw.length,
      er = Math.abs(wAvg * ratio) * 9.549,
      clutch = Math.max(b.idle + b.thr * b.red * 0.26, er);
    b.rpm = lerp(b.rpm, b.shiftT > 0 ? er : clutch, Math.min(1, h * 22));
    const x = clutch / b.red;
    let te = er > b.red * 1.07 && !k.nitro ? 0 : torque(Math.min(x, k.nitro ? 1 : 2)) * b.Tmax * 1.62 * b.thr * extra * eng;
    if (b.thr < 0.05 && er > b.idle * 1.3) te = -b.Tmax * 0.16 * (er / b.red);
    if (b.shiftT > 0.05) te = 0;
    const drive = (te * ratio * 0.9) / dw.length;
    b.load = te / b.Tmax;
    // تایەکان
    for (let i = 0; i < 4; i++) {
      const w = b.wh[i],
        powered = dw.includes(i);
      w.steer = w.front ? b.steer * (1 + (b.steer > 0 === w.z > 0 ? 0.07 : -0.05)) : 0;
      let tq = 0;
      if (powered) {
        const mate = b.wh[i ^ 1];
        tq = drive - clamp((w.w - mate.w) * 26, -500, 500); // دیفرێنشڵی نیمچە داخراو
      }
      const cs = Math.cos(w.steer),
        sn = Math.sin(w.steer);
      let fx = b.f[0] * cs + b.r[0] * sn,
        fy = b.f[1] * cs + b.r[1] * sn,
        fz = b.f[2] * cs + b.r[2] * sn;
      let brk = brake * C.m * G0 * 1.3 * C.R * (w.front ? 0.31 : 0.19) * o.brk + 6;
      if (k.hand && !w.front) brk += C.m * G0 * C.R * 0.5;
      let Fx = 0;
      if (w.on) {
        // ئاراستەکانی سەر ڕووی ڕێگا
        const sx = -fz,
          sz = fx,
          sl = Math.hypot(sx, sz) || 1,
          px = sx / sl,
          pz = sz / sl;
        const vpx = b.v[0] + b.w[1] * w.rz - b.w[2] * w.ry,
          vpy = b.v[1] + b.w[2] * w.rx - b.w[0] * w.rz,
          vpz = b.v[2] + b.w[0] * w.ry - b.w[1] * w.rx;
        const lx = vpx * fx + vpy * fy + vpz * fz,
          ly = vpx * px + vpz * pz,
          off = w.surf === 2;
        const ty = b.tyre,
          grip =
            o.mu *
            C.mu *
            (off ? 0.62 * ty.dirt * o.off : w.surf === 1 ? 0.92 * ty.road : ty.road * lerp(1, ty.wet, o.wet)) *
            (1.06 - 0.06 * (w.N / w.load)) *
            (k.hand && !w.front ? 0.66 : 1);
        w.sr = (w.w * C.R - lx) / Math.max(Math.abs(lx), 6);
        w.sa = Math.atan2(ly, Math.abs(lx) + 1.2);
        // یارمەتیدەری دژە قفڵبوون و دژە خلیسکان
        if (o.assist < 2 && !k.hand) {
          if (w.sr < -0.13) brk *= 0.12;
          if (w.sr > 0.14 && tq * (rev ? -1 : 1) > 0) tq *= 0.15;
        }
        const a = w.sr / 0.1,
          e = w.sa / (off ? 0.2 : 0.135),
          m = Math.hypot(a, e) || 1e-6,
          P = grip * w.N * pac(m);
        Fx = (P * a) / m;
        const Fy = (-P * e) / m,
          roll = off ? w.N * 0.06 * Math.sign(lx) * Math.min(1, Math.abs(lx)) : 0;
        w.slip = m;
        if (w.surf < 2 && m > 1.15 && Math.abs(lx) + Math.abs(ly) > 5) b.slip = Math.max(b.slip, Math.min(1, (m - 1.15) * 0.6));
        // هێزی ستوونی بە ئاراستەی سەرەوەی جەستە
        const ux = b.u[0] * 0.5,
          uz = b.u[2] * 0.5;
        push(
          b,
          F,
          T,
          ux * w.N * 0 + fx * (Fx - roll) + px * Fy,
          w.N + fy * (Fx - roll),
          uz * w.N * 0 + fz * (Fx - roll) + pz * Fy,
          w.rx,
          w.ry,
          w.rz,
        );
      } else {
        w.sr = w.sa = w.slip = 0;
      }
      // خێراییی سووڕانەوەی تایە
      const Iw = 1.4 + (powered ? 0.9 : 0);
      w.w += ((tq - Fx * C.R) / Iw) * h;
      const db = (brk / Iw) * h;
      w.w = Math.abs(w.w) <= db ? 0 : w.w - Math.sign(w.w) * db;
      w.rot += w.w * h;
    }
    // سەقامگیری
    const yaw = dot(b.w, b.u); // + بەرەو چەپ
    if (on > 1 && vx > 4 && o.stab) {
      const rd = clamp(
          (-vx * Math.tan(b.steer)) / (b.L * (1 + 0.0022 * vx * vx)),
          (-o.mu * C.mu * 11) / vx,
          (o.mu * C.mu * 11) / vx,
        ),
        q = (rd - yaw) * b.I[1] * o.stab * (k.hand ? 0.12 : 1);
      // کاتێک دواوەی ئۆتۆمۆبیل زۆر دەخلیسکێت، ئاراستەکەی بەرەو جووڵە دەگەڕێننەوە
      const bt = Math.atan2(vr, vx),
        cap = k.hand ? 0.5 : o.assist ? 0.13 : 0.06,
        ex = Math.abs(bt) > cap ? bt - Math.sign(bt) * cap : 0,
        fix = -ex * b.I[1] * (k.hand ? 26 : 16 + o.stab * 5);
      for (let i = 0; i < 3; i++) T[i] += b.u[i] * (q + fix);
    }
    if (!on)
      for (let i = 0; i < 3; i++) T[i] -= b.w[i] * C.m * 1.1; // لە ئاسماندا
    else for (let i = 0; i < 3; i++) T[i] -= b.w[i] * C.m * 0.35;
    // لە ئاسمان یان سەروژێر: هێواش ڕاست ببێتەوە
    if (b.u[1] < 0.75) {
      T[0] += b.u[2] * -C.m * 9;
      T[2] += b.u[0] * C.m * 9;
    }
    for (let i = 0; i < 3; i++) {
      b.v[i] += (F[i] / C.m) * h;
      acc[i] += F[i] / C.m / n;
    }
    for (const [A, j] of [
      [b.f, 0],
      [b.u, 1],
      [b.r, 2],
    ]) {
      const t = (dot(T, A) / b.I[j]) * h;
      for (let i = 0; i < 3; i++) b.w[i] += A[i] * t;
    }
    for (let i = 0; i < 3; i++) b.p[i] += b.v[i] * h;
    const [qx, qy, qz, qw] = b.q,
      [wx, wy, wz] = b.w,
      hh = h / 2,
      Q = [
        qx + hh * (wx * qw + wy * qz - wz * qy),
        qy + hh * (wy * qw + wz * qx - wx * qz),
        qz + hh * (wz * qw + wx * qy - wy * qx),
        qw - hh * (wx * qx + wy * qy + wz * qz),
      ],
      ql = Math.hypot(...Q);
    b.q = Q.map((e) => e / ql);
    if (on && vr === vr) b.hint = b.wh[0].gi ?? b.hint;
    // وەستانی تەواو: نەخلیسکێت
    if (on === 4 && gas < 0.02 && Math.abs(vx) < 0.5 && Math.abs(vr) < 0.5) for (let i = 0; i < 3; i++) b.v[i] *= 1 - h * 6;
  }
  axes(b);
  // بنی ئۆتۆمۆبیل نابێت بچێتە ناو زەوی
  const g = path.ground(b.p[0], b.p[2], b.hint);
  b.hint = g.i;
  if (b.p[1] < g.y + 0.16) {
    b.p[1] = g.y + 0.16;
    if (b.v[1] < 0) b.v[1] *= -0.1;
  }
  b.gy = g.y;
  b.lat = g.lat;
  b.gt = g.t;
  const wasAir = b.air;
  b.air = airT > dt * 0.6 ? b.air + dt : 0;
  if (wasAir > 0.25 && !b.air) b.land = Math.min(1, wasAir);
  b.acc = lerp(b.acc, dot(acc, b.f), Math.min(1, dt * 8));
  b.aLat = lerp(b.aLat, dot(acc, b.r), Math.min(1, dt * 8));
  const vf = dot(b.v, b.f);
  b.beta = Math.abs(vf) > 4 ? Math.atan2(dot(b.v, b.r), Math.abs(vf)) : 0;
}
function shift(b, g) {
  b.gear = g;
  b.shiftT = 0.16;
  b.shifted = true;
}
const heading = (b) => Math.atan2(b.f[2], b.f[0]);
const speedOf = (b) => dot(b.v, b.f);

export { CHASSIS, TYRE, heading, impulse, newBody, placeBody, speedOf, stepBody };
