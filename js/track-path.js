/**
 * track-path.js
 * شێوەی ڕاستەقینەی ڕێگا لە جیهانی 3D: هێڵی ناوەڕاست، بەرزی، پێچ و خێراییی گونجاو بۆ هەر خاڵێک.
 * یەکەکان بە مەترن. هەر پارچەیەک (segment) ی یاری ٢ مەترە. ئەم فایلە Three.js بەکارناهێنێت.
 */
import { clamp, lerp, mod, rng } from './utils.js';

const KV = 0.0212 / 3.6; // یەکەی خێراییی یاری بۆ م/چ (KMH = 0.0212 لە game-state.js)
const DS = (KV * 200) / 2; // خێراییی یاری بۆ گۆڕانی دووری d لە جیهانی 3D
const MPS = 2; // مەتر بۆ هەر پارچەیەک
const YM = 0.0042; // بەرزیی یاری بۆ مەتر
const ROAD = 7; // نیوەپانی ڕێگا بە مەتر کاتێک width = 1
const SHOULDER = 11;

/** جیهانی ڕێگا؛ path.ground(x, z, i) ڕووی زەوی لە هەر خاڵێکدا دەداتەوە */
function makePath(T) {
  const N = T.N,
    hw = ROAD * T.width,
    px = new Float32Array(N),
    pz = new Float32Array(N),
    py = new Float32Array(N),
    th = new Float32Array(N),
    kap = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const m = T.loop[(i + T.off) % N];
    px[i] = m[0] * MPS;
    pz[i] = m[1] * MPS;
    py[i] = T.segs[i].y * YM;
  }
  for (let i = 0; i < N; i++) {
    const a = (i + N - 1) % N,
      b = (i + 1) % N;
    th[i] = Math.atan2(pz[b] - pz[a], px[b] - px[a]);
  }
  const dAng = (a, b) => mod(a - b + Math.PI, 2 * Math.PI) - Math.PI;
  for (let i = 0; i < N; i++) {
    let s = 0;
    for (let k = -3; k < 3; k++) s += dAng(th[mod(i + k + 1, N)], th[mod(i + k, N)]);
    kap[i] = s / (6 * MPS);
  }
  // بەرزیی زەوی دەوروبەر: تۆڕێک کە لە نزیک ڕێگا بەرزیی ڕێگای هەیە
  let x0 = 1e9,
    x1 = -1e9,
    z0 = 1e9,
    z1 = -1e9,
    yMin = 1e9;
  for (let i = 0; i < N; i++) {
    x0 = Math.min(x0, px[i]);
    x1 = Math.max(x1, px[i]);
    z0 = Math.min(z0, pz[i]);
    z1 = Math.max(z1, pz[i]);
    yMin = Math.min(yMin, py[i]);
  }
  const PAD = 420,
    CELL = Math.max(8, Math.ceil(Math.max(x1 - x0, z1 - z0) + PAD * 2) / 230);
  const gx = Math.ceil((x1 - x0 + PAD * 2) / CELL) + 1,
    gz = Math.ceil((z1 - z0 + PAD * 2) / CELL) + 1,
    ox = x0 - PAD,
    oz = z0 - PAD,
    H = new Float32Array(gx * gz),
    DD = new Float32Array(gx * gz).fill(1e9),
    NI = new Int32Array(gx * gz).fill(-1);
  const REACH = 150;
  for (let i = 0; i < N; i += 2) {
    const a = Math.max(0, Math.floor((px[i] - REACH - ox) / CELL)),
      b = Math.min(gx - 1, Math.ceil((px[i] + REACH - ox) / CELL)),
      c = Math.max(0, Math.floor((pz[i] - REACH - oz) / CELL)),
      d = Math.min(gz - 1, Math.ceil((pz[i] + REACH - oz) / CELL));
    for (let q = c; q <= d; q++)
      for (let p = a; p <= b; p++) {
        const u = ox + p * CELL - px[i],
          v = oz + q * CELL - pz[i],
          e = u * u + v * v,
          k = q * gx + p;
        if (e < DD[k]) {
          DD[k] = e;
          NI[k] = i;
        }
      }
  }
  const r = rng(T.def.seed + 5),
    w = [0, 1, 2, 3, 4].map(() => [0.004 + r() * 0.012, 0.004 + r() * 0.012, r() * 7, r() * 7]);
  const back = T.env.back,
    amp = { peaks: 46, hills: 20, dunes: 15, city: 3, factory: 3, citadel: 8, sea: 9 }[back] ?? 12,
    sea = back === 'sea',
    seaY = yMin - 5;
  const noise = (x, z) => {
    let s = 0;
    for (let i = 0; i < 5; i++) s += Math.sin(x * w[i][0] + w[i][2]) * Math.cos(z * w[i][1] + w[i][3]) * (i < 2 ? 1 : 0.5);
    return s / 2.6;
  };
  let midY = 0;
  for (let i = 0; i < N; i += 10) midY += py[i];
  midY /= Math.ceil(N / 10);
  const cxm = (x0 + x1) / 2,
    czm = (z0 + z1) / 2;
  for (let q = 0; q < gz; q++)
    for (let p = 0; p < gx; p++) {
      const k = q * gx + p,
        x = ox + p * CELL,
        z = oz + q * CELL,
        dist = Math.sqrt(DD[k]),
        i = NI[k];
      let far = midY + (noise(x, z) * 0.75 + 0.35) * amp;
      if (sea) {
        // دەرەوەی بازنەی ڕێگا دەریایە
        const out = i < 0 ? 1 : (x - px[i]) * -Math.sin(th[i]) + (z - pz[i]) * Math.cos(th[i]) < 0 ? 1 : 0;
        if (out) far = seaY - 4;
      }
      if (back === 'peaks') far += Math.max(0, Math.hypot(x - cxm, z - czm) - Math.max(x1 - x0, z1 - z0) * 0.55) * 0.18;
      if (i >= 0) {
        const t = clamp((dist - hw - SHOULDER - 4) / 105, 0, 1),
          e = t * t * (3 - 2 * t);
        H[k] = lerp(py[i] - 0.9, far, e);
      } else H[k] = far;
    }
  const grid = (x, z) => {
    const u = clamp((x - ox) / CELL, 0, gx - 1.001),
      v = clamp((z - oz) / CELL, 0, gz - 1.001),
      i = u | 0,
      j = v | 0,
      f = u - i,
      g = v - j,
      k = j * gx + i;
    return f + g <= 1
      ? H[k] + (H[k + 1] - H[k]) * f + (H[k + gx] - H[k]) * g
      : H[k + gx + 1] + (H[k + gx] - H[k + gx + 1]) * (1 - f) + (H[k + 1] - H[k + gx + 1]) * (1 - g);
  };
  // پردەکان: زەوی لە ژێریان دادەکەوێت
  const bridge = new Uint8Array(N),
    tunnel = new Uint8Array(N);
  const br = Math.floor(N * 0.34),
    tu = Math.floor(N * 0.68);
  for (let i = br; i < br + 34; i++) bridge[i % N] = 1;
  if (back === 'peaks' || back === 'hills' || back === 'city') for (let i = tu; i < tu + 46; i++) tunnel[i % N] = 1;
  for (let i = br + 4; i < br + 30; i++) {
    const a = Math.floor((px[i % N] - ox) / CELL),
      b = Math.floor((pz[i % N] - oz) / CELL);
    for (let q = -5; q <= 6; q++)
      for (let p = -5; p <= 6; p++) {
        const k = (b + q) * gx + a + p;
        if (k >= 0 && k < H.length) H[k] = Math.min(H[k], py[br % N] - 7);
      }
  }
  const RAMP = [0, 0.22, 0.46, 0.74, 1.04, 1.36];
  /** نزیکترین خاڵی ڕێگا. hint: پارچەی پێشوو (یان -1 بۆ گەڕانی تەواو) */
  const near = { i: 0, t: 0, lat: 0 };
  function nearest(x, z, hint) {
    let bi = 0,
      bd = 1e18;
    if (hint < 0)
      for (let i = 0; i < N; i += 2) {
        const d = (x - px[i]) ** 2 + (z - pz[i]) ** 2;
        if (d < bd) {
          bd = d;
          bi = i;
        }
      }
    else bi = hint;
    for (let n = 0; n < 24; n++) {
      // بەرەو پێش یان دوا، تا دوورییەکە کەم دەبێتەوە
      const a = (bi + 1) % N,
        b = (bi + N - 1) % N,
        d0 = (x - px[bi]) ** 2 + (z - pz[bi]) ** 2,
        da = (x - px[a]) ** 2 + (z - pz[a]) ** 2,
        db = (x - px[b]) ** 2 + (z - pz[b]) ** 2;
      if (da < d0 && da <= db) bi = a;
      else if (db < d0) bi = b;
      else break;
    }
    const c = Math.cos(th[bi]),
      s = Math.sin(th[bi]),
      u = x - px[bi],
      v = z - pz[bi];
    let t = (u * c + v * s) / MPS;
    let i = bi;
    if (t < 0) {
      i = (bi + N - 1) % N;
      t += 1;
    }
    near.i = i;
    near.t = clamp(t, 0, 1);
    near.lat = -u * s + v * c;
    return near;
  }
  const out = { y: 0, surf: 0, i: 0, t: 0, lat: 0 }; // surf: 0 ڕێگا، 1 کەنار، 2 زەوی
  function ground(x, z, hint) {
    const n = nearest(x, z, hint),
      i = n.i,
      j = (i + 1) % N,
      a = Math.abs(n.lat),
      ry = py[i] + (py[j] - py[i]) * n.t;
    out.i = i;
    out.t = n.t;
    out.lat = n.lat;
    if (a <= hw + 0.9) {
      out.surf = a <= hw + 0.1 ? 0 : 1;
      out.y = ry;
      const s = T.segs[i];
      if (s.ramp != null && Math.abs(n.lat / hw - s.ramp) < 0.3) out.y += lerp(RAMP[s.ri], RAMP[s.ri + 1], n.t);
    } else if (bridge[i]) {
      out.surf = a < hw + 1.6 ? 1 : 2;
      out.y = a < hw + 1.6 ? ry : ry - 7;
    } else {
      out.surf = 2;
      const sh = ry - 0.05 - (a - hw - 0.9) * 0.035,
        k = clamp((a - hw - SHOULDER) / 5, 0, 1);
      out.y = k <= 0 ? sh : lerp(sh, Math.max(grid(x, z), sea ? seaY - 1.5 : -1e9), k);
    }
    return out;
  }
  /** شوێن لە جیهاندا بۆ (دووری، لا) ی ڕێگا. x بە یەکەی نیوەپانی ڕێگایە */
  const pos = { x: 0, y: 0, z: 0, th: 0, pitch: 0, i: 0 };
  function at(d, x) {
    const q = mod(d / T.segLen, N),
      i = q | 0,
      f = q - i,
      j = (i + 1) % N,
      a = th[i] + dAng(th[j], th[i]) * f,
      l = x * hw;
    pos.x = lerp(px[i], px[j], f) - Math.sin(a) * l;
    pos.z = lerp(pz[i], pz[j], f) + Math.cos(a) * l;
    pos.y = lerp(py[i], py[j], f);
    pos.th = a;
    pos.pitch = Math.atan2(py[j] - py[i], MPS);
    pos.i = i;
    return pos;
  }
  // خێراییی گونجاو (م/چ) بۆ هەر پارچەیەک، بەپێی پێچ و بریک
  const vmax = new Float32Array(N);
  function speeds(mu) {
    for (let i = 0; i < N; i++) vmax[i] = Math.min(120, Math.sqrt((mu * 9.81) / Math.max(1e-4, Math.abs(kap[i]))));
    for (let n = 0; n < 2; n++)
      for (let i = N - 1; i >= 0; i--) vmax[i] = Math.min(vmax[i], Math.sqrt(vmax[(i + 1) % N] ** 2 + 2 * mu * 6.5 * MPS));
  }
  speeds(1.5);
  /** کاتی نزیکەی یەک خول بە خێراییی بەرزترینی v */
  const lapTime = (v) => {
    let t = 0;
    for (let i = 0; i < N; i++) t += MPS / Math.min(v, vmax[i]);
    return t;
  };
  // بەربەستی ئاسن لە لای دەرەوەی پێچە توندەکان و لەسەر پرد
  const rail = [new Uint8Array(N), new Uint8Array(N)]; // ٠ چەپ، ١ ڕاست
  for (let i = 0; i < N; i++) {
    if (bridge[i] || tunnel[i]) rail[0][i] = rail[1][i] = 1;
    if (Math.abs(kap[i]) > 1 / 260) for (let k = -14; k < 14; k++) rail[kap[i] > 0 ? 0 : 1][mod(i + k, N)] = 1;
    if (sea) rail[0][i] = 1;
  }
  return {
    N,
    hw,
    px,
    py,
    pz,
    th,
    kap,
    vmax,
    speeds,
    lapTime,
    rail,
    bridge,
    tunnel,
    near,
    nearest,
    ground,
    at,
    dAng,
    grid: { H, gx, gz, ox, oz, CELL, DD },
    gridY: grid,
    seaY: sea ? seaY : null,
    railX: hw + 1.5,
    box: [x0, x1, z0, z1],
    RAMP,
  };
}

export { DS, KV, MPS, ROAD, SHOULDER, makePath };
