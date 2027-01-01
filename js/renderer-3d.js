/**
 * renderer-3d.js
 * بزوێنەری وێنەی 3D: دیمەن، ڕووناکی، سێبەر، کامێراکان، کەشوهەوا، گەرد و نیشاندانی گەراج.
 * ئەگەر WebGL بەردەست نەبێت یان بەکارهێنەر بیکوژێنێتەوە، یارییەکە بە دیمەنی 2D بەردەوام دەبێت.
 */
import { KV } from './track-path.js';
import { dent, disposeCar, makeCar, mats } from './car-3d.js';
import { gq } from './game-engine.js';
import { G, world } from './game-state.js';
import { Build, THREE, canvasTex } from './mesh-tools.js';
import { buildWorld, makeSky, materials } from './scenery-3d.js';
import { S } from './settings.js';
import { $, COLORS, clamp, lerp, mod, ui } from './utils.js';

const R = { ok: false, lost: false, r: null, scene: null, world: null, key: '', cars: new Map(), w: 0, h: 0, pr: 1, err: '' };
const CAM3 = ['پشتەوە', 'نزیک', 'سەر بۆنێت', 'ناو ئۆتۆمۆبیل', 'سینەمایی'];
const is3D = () => R.ok && S.r3d !== false;
const QL = () => ({ low: 0, medium: 1, high: 2, ultra: 3 })[gq()];
const aoGeo = new THREE.PlaneGeometry(5.6, 2.9),
  bubGeo = new THREE.SphereGeometry(2.7, 20, 14),
  bubMat = new THREE.MeshStandardMaterial({
    color: '#5fe8d8',
    transparent: true,
    opacity: 0.22,
    roughness: 0.05,
    metalness: 0.3,
    depthWrite: false,
  });
const V = new THREE.Vector3(),
  V2 = new THREE.Vector3(),
  Q = new THREE.Quaternion(),
  EU = new THREE.Euler(0, 0, 0, 'YZX'),
  MX = new THREE.Matrix4();
let sky, sun, hemi, pm, envRT, envScene, envGround, cams, spots, parts, skid, precip, pick, flames, glowTex, sunDir, aoMat;

function init3D() {
  const cv = $('view3');
  try {
    R.r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    R.err = String(e.message || e);
    return false;
  }
  const r = R.r;
  r.toneMapping = THREE.NeutralToneMapping;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.setScissorTest(true);
  r.info.autoReset = false;
  R.ok = true;
  cv.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    R.lost = true;
  });
  cv.addEventListener('webglcontextrestored', () => {
    // تەکسچەرەکان و جیهان لەلایەن Three.js ەوە دووبارە بار دەکرێنەوە؛ ڕووناکیی دەوروبەر خۆمان نوێی دەکەینەوە
    R.lost = false;
    pm = new THREE.PMREMGenerator(r);
    if (G.T) setLight();
  });
  const s = (R.scene = new THREE.Scene());
  sky = makeSky();
  s.add(sky);
  sun = new THREE.DirectionalLight('#fff', 3);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 260;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  hemi = new THREE.HemisphereLight('#bcd8f0', '#6b6a5c', 0.6);
  s.add(sun, sun.target, hemi);
  sunDir = new THREE.Vector3(0.4, 0.8, 0.3);
  pm = new THREE.PMREMGenerator(r);
  envScene = new THREE.Scene();
  envGround = new THREE.Mesh(new THREE.CircleGeometry(60, 24), new THREE.MeshBasicMaterial({ color: '#555' }));
  envGround.rotation.x = -Math.PI / 2;
  envGround.position.y = -3;
  cams = [0, 1].map(() => new THREE.PerspectiveCamera(60, 1, 0.12, 3200));
  spots = [0, 1].map(() => {
    const l = new THREE.SpotLight('#fff1d0', 0, 130, 0.5, 0.55, 1.1);
    s.add(l, l.target);
    return l;
  });
  glowTex = canvasTex(64, 64, (c) => {
    const q = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    q.addColorStop(0, 'rgba(255,255,255,1)');
    q.addColorStop(0.25, 'rgba(255,255,255,.55)');
    q.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = q;
    c.fillRect(0, 0, 64, 64);
  });
  aoMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: '#000',
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
  });
  parts = makeParticles(520);
  s.add(parts.mesh);
  skid = makeSkids(900);
  s.add(skid.mesh);
  precip = makePrecip();
  s.add(precip.rain, precip.snow);
  pick = makePickups();
  s.add(pick.group);
  flames = [0, 1].map(() => {
    const g = new THREE.Group(),
      mk = (col, r0, l) => {
        const geo = new THREE.ConeGeometry(r0, l, 10, 1, true);
        geo.translate(0, -l / 2, 0);
        geo.rotateZ(-Math.PI / 2);
        return new THREE.Mesh(
          geo,
          new THREE.MeshBasicMaterial({
            color: col,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        );
      };
    for (const z of [-0.5, 0.5]) {
      const a = mk(new THREE.Color(2.2, 0.75, 0.15), 0.13, 1.3),
        b = mk(new THREE.Color(0.4, 1.1, 3.2), 0.08, 0.8);
      a.position.z = b.position.z = z;
      a.rotation.y = b.rotation.y = Math.PI;
      g.add(a, b);
    }
    g.visible = false;
    return g;
  });
  return true;
}
/* ---------- گەرد ---------- */
function makeParticles(n) {
  const g = new THREE.BufferGeometry(),
    pos = new Float32Array(n * 3),
    col = new Float32Array(n * 4),
    siz = new Float32Array(n);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aC', new THREE.BufferAttribute(col, 4));
  g.setAttribute('aS', new THREE.BufferAttribute(siz, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { h: { value: 400 } },
    vertexShader:
      'attribute vec4 aC; attribute float aS; uniform float h; varying vec4 c; void main(){ c = aC; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = aS * h / max(.5, -p.z); }',
    fragmentShader:
      'varying vec4 c; void main(){ float d = length(gl_PointCoord - .5); if(d > .5) discard; gl_FragColor = vec4(c.rgb, c.a * smoothstep(.5, .12, d)); \n#include <colorspace_fragment>\n}',
  });
  const mesh = new THREE.Points(g, m);
  mesh.frustumCulled = false;
  return {
    mesh,
    n,
    i: 0,
    pos,
    col,
    siz,
    v: new Float32Array(n * 3),
    life: new Float32Array(n),
    max: new Float32Array(n),
    grow: new Float32Array(n),
    grav: new Float32Array(n),
    a: new Float32Array(n),
  };
}
const KINDS = {
  smoke: { c: [0.82, 0.83, 0.85], a: 0.34, s: 0.5, g: 2.4, life: 1.1, v: 1, up: 0.9, grav: -0.3 },
  dark: { c: [0.16, 0.17, 0.2], a: 0.5, s: 0.4, g: 1.6, life: 1.4, v: 0.5, up: 1.6, grav: -0.6 },
  dust: { c: [0.72, 0.6, 0.42], a: 0.4, s: 0.5, g: 2.2, life: 0.9, v: 1.6, up: 1.3, grav: 1 },
  grass: { c: [0.35, 0.5, 0.22], a: 0.8, s: 0.12, g: 0, life: 0.6, v: 2.4, up: 2.8, grav: 9 },
  snowp: { c: [0.95, 0.97, 1], a: 0.6, s: 0.35, g: 1.6, life: 0.8, v: 1.6, up: 1.8, grav: 3 },
  splash: { c: [0.8, 0.88, 0.95], a: 0.34, s: 0.35, g: 1.8, life: 0.55, v: 1.5, up: 2, grav: 5 },
  spark: { c: [1, 0.75, 0.25], a: 1, s: 0.09, g: 0, life: 0.45, v: 5, up: 3, grav: 9 },
  conf: { c: null, a: 1, s: 0.16, g: 0, life: 3, v: 5, up: 8, grav: 5 },
};
const CC = COLORS.map((k) => new THREE.Color(k));
/** دروستکردنی گەرد لە شوێنێکدا */
function emit(k, x, y, z, n = 1, vx = 0, vz = 0) {
  if (!parts || !is3D() || S.reduce) return;
  const K = KINDS[k];
  for (let q = 0; q < n; q++) {
    const i = (parts.i = (parts.i + 1) % parts.n),
      r = () => Math.random() - 0.5;
    parts.pos.set([x + r() * 0.3, y + r() * 0.1, z + r() * 0.3], i * 3);
    parts.v.set([vx + r() * K.v, K.up * (0.5 + Math.random()), vz + r() * K.v], i * 3);
    const c = K.c || CC[(Math.random() * 6) | 0].toArray();
    parts.col.set([c[0], c[1], c[2], K.a], i * 4);
    parts.siz[i] = K.s * (0.7 + Math.random() * 0.6);
    parts.life[i] = parts.max[i] = K.life * (0.7 + Math.random() * 0.6);
    parts.grow[i] = K.g;
    parts.grav[i] = K.grav;
    parts.a[i] = K.a;
  }
}
function stepParticles(dt) {
  const p = parts;
  for (let i = 0; i < p.n; i++) {
    if (p.life[i] <= 0) {
      p.siz[i] = 0;
      continue;
    }
    p.life[i] -= dt;
    p.v[i * 3 + 1] -= p.grav[i] * dt;
    for (let k = 0; k < 3; k++) p.pos[i * 3 + k] += p.v[i * 3 + k] * dt;
    p.siz[i] += p.grow[i] * dt;
    p.col[i * 4 + 3] = p.a[i] * Math.max(0, p.life[i] / p.max[i]);
  }
  for (const k of ['position', 'aC', 'aS']) p.mesh.geometry.attributes[k].needsUpdate = true;
}
/* ---------- شوێن تایە ---------- */
function makeSkids(n) {
  const g = new THREE.BufferGeometry(),
    pos = new Float32Array(n * 12),
    ix = [];
  for (let i = 0; i < n; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(ix);
  const m = new THREE.Mesh(
    g,
    new THREE.MeshBasicMaterial({
      color: '#0c0d10',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      side: THREE.DoubleSide,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 1;
  return { mesh: m, pos, n, i: 0, last: new Map() };
}
function addSkid(key, x, y, z, rx, rz, on) {
  const l = skid.last.get(key);
  if (!on) {
    skid.last.delete(key);
    return;
  }
  const a = [x - rx * 0.11, y + 0.025, z - rz * 0.11, x + rx * 0.11, y + 0.025, z + rz * 0.11];
  if (l) {
    const d = Math.hypot(a[0] - l[0], a[2] - l[2]);
    if (d < 0.35) return;
    if (d < 4) {
      const i = (skid.i = (skid.i + 1) % skid.n);
      skid.pos.set([...l, ...a], i * 12);
      skid.mesh.geometry.attributes.position.needsUpdate = true;
    }
  }
  skid.last.set(key, a);
}
/* ---------- باران و بەفر: جووڵەکان لە کارتی گرافیکدایە ---------- */
function makePrecip() {
  const n = 1500,
    box = [44, 22, 44],
    a = new Float32Array(n * 6),
    e = new Float32Array(n * 2),
    b = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const p = box.map((k) => Math.random() * k);
    a.set([...p, ...p], i * 6);
    e[i * 2 + 1] = 1;
    b.set(p, i * 3);
  }
  const u = {
      t: { value: 0 },
      cam: { value: new THREE.Vector3() },
      wind: { value: new THREE.Vector3() },
      h: { value: 400 },
      op: { value: 0.4 },
    },
    wrap = 'vec3 B = vec3(44., 22., 44.); ';
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.BufferAttribute(a, 3));
  rg.setAttribute('e', new THREE.BufferAttribute(e, 1));
  const rain = new THREE.LineSegments(
    rg,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: u,
      vertexShader: `attribute float e; uniform float t; uniform vec3 cam, wind; void main(){ ${wrap} vec3 v = vec3(0., -21., 0.) - wind; vec3 p = mod(position + v * t - cam, B) - B * .5; p += normalize(v) * e * .75; gl_Position = projectionMatrix * viewMatrix * vec4(p + cam, 1.); }`,
      fragmentShader: 'uniform float op; void main(){ gl_FragColor = vec4(.78, .86, .95, op); }',
    }),
  );
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(b, 3));
  const snow = new THREE.Points(
    sg,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: u,
      vertexShader: `uniform float t, h; uniform vec3 cam; void main(){ ${wrap} vec3 q = position + vec3(sin(t + position.y) * .8, -2.6 * t, cos(t * .8 + position.x) * .8); vec3 p = mod(q - cam, B) - B * .5; vec4 m = viewMatrix * vec4(p + cam, 1.); gl_Position = projectionMatrix * m; gl_PointSize = .085 * h / max(.6, -m.z); }`,
      fragmentShader:
        'void main(){ float d = length(gl_PointCoord - .5); if(d > .5) discard; gl_FragColor = vec4(1., 1., 1., .85 * smoothstep(.5, .2, d)); }',
    }),
  );
  rain.frustumCulled = snow.frustumCulled = false;
  rain.visible = snow.visible = false;
  return { rain, snow, u };
}
/* ---------- ئەستێرە، خەڵات و بەربەستی بچووک ---------- */
function makePickups() {
  const group = new THREE.Group(),
    M = 40,
    star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5,
      r = i % 2 ? 0.28 : 0.6;
    star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, -Math.sin(a) * r);
  }
  const sg = new THREE.ExtrudeGeometry(star, {
    depth: 0.14,
    bevelEnabled: true,
    bevelSize: 0.05,
    bevelThickness: 0.05,
    bevelSegments: 2,
  });
  const gold = new THREE.MeshStandardMaterial({
      color: '#ffc21a',
      emissive: '#ff9a00',
      emissiveIntensity: 0.45,
      metalness: 0.6,
      roughness: 0.25,
    }),
    vm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0.06 });
  const cyl = (r, h) => {
    const g = new THREE.CylinderGeometry(r, r, h, 20);
    g.rotateX(Math.PI / 2);
    return g;
  };
  const B = (f) => f(new Build()).geo();
  const defs = {
    star: [sg, gold],
    coin: [cyl(0.5, 0.12), gold],
    nitro: [
      B((b) =>
        b
          .cyl(0.3, 0.3, 0.9, '#1e74ea', { y: 0 }, 14)
          .ball(0.3, '#1e74ea', { y: 0.45, sy: 0.6 })
          .cyl(0.11, 0.11, 0.24, '#e7edf5', { y: 0.7 })
          .box(0.64, 0.16, 0.64, '#ffffff', { y: 0 }),
      ),
      vm,
    ],
    shield: [B((b) => b.cyl(0.55, 0.12, 1.05, '#19b5a5', { sz: 0.35 }, 6).cyl(0.38, 0.06, 0.8, '#d8fbf5', { sz: 0.42 }, 6)), vm],
    repair: [B((b) => b.box(0.9, 0.9, 0.3, '#1fa94c').box(0.6, 0.2, 0.34, '#ffffff').box(0.2, 0.6, 0.34, '#ffffff')), vm],
    bonus: [
      B((b) =>
        b
          .box(0.85, 0.7, 0.85, '#8a4be0')
          .box(0.95, 0.18, 0.95, '#a873f2', { y: 0.38 })
          .box(0.16, 0.92, 0.97, '#ffd02e', { y: 0.02 })
          .box(0.97, 0.92, 0.16, '#ffd02e', { y: 0.02 }),
      ),
      vm,
    ],
    cone: [
      B((b) =>
        b
          .box(0.62, 0.06, 0.62, '#d9560a', { y: 0.03 })
          .cone(0.25, 0.82, '#ff7a1a', { y: 0.45 }, 14)
          .cyl(0.13, 0.17, 0.16, '#ffffff', { y: 0.42 }, 14),
      ),
      vm,
    ],
    barrel: [
      B((b) =>
        b
          .cyl(0.36, 0.36, 1, '#d5342a', { y: 0.5 }, 16)
          .cyl(0.37, 0.37, 0.16, '#ffffff', { y: 0.34 }, 16)
          .cyl(0.37, 0.37, 0.16, '#ffffff', { y: 0.68 }, 16),
      ),
      vm,
    ],
    hay: [
      B((b) =>
        b
          .box(0.8, 0.75, 1.5, '#dcb04a', { y: 0.38 })
          .box(0.82, 0.77, 0.07, '#96692a', { y: 0.38, z: -0.4 })
          .box(0.82, 0.77, 0.07, '#96692a', { y: 0.38, z: 0.4 }),
      ),
      vm,
    ],
    rock: [B((b) => b.blob(0.6, '#8b857e', { y: 0.35, sy: 0.8 }, 0.3)), vm],
  };
  const im = {};
  for (const [k, [g, m]] of Object.entries(defs)) {
    const q = (im[k] = new THREE.InstancedMesh(g, m, M));
    q.frustumCulled = false;
    q.castShadow = true;
    q.count = 0;
    group.add(q);
  }
  const og = new THREE.CircleGeometry(1.15, 18);
  og.rotateX(-Math.PI / 2);
  const oil = (im.oil = new THREE.InstancedMesh(
    og,
    new THREE.MeshStandardMaterial({
      color: '#08090d',
      roughness: 0.06,
      metalness: 0.6,
      transparent: true,
      opacity: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    }),
    M,
  ));
  oil.frustumCulled = false;
  oil.count = 0;
  group.add(oil);
  return { group, im, M };
}
function fillPickups(now) {
  const P = G.P,
    T = G.T,
    n = {},
    seen = new Set(),
    sp = now * 0.0022;
  const put = (k, i, lat, y, ry, hang) => {
    const im = pick.im[k],
      c = n[k] || 0;
    if (!im || c >= pick.M) return;
    n[k] = c + 1;
    const th = P.th[i];
    V.set(P.px[i] - Math.sin(th) * lat * P.hw, P.py[i] + y, P.pz[i] + Math.cos(th) * lat * P.hw);
    im.setMatrixAt(c, MX.compose(V, Q.setFromEuler(EU.set(0, hang ? ry : -th, 0)), V2.set(1, 1, 1)));
  };
  for (const v of G.views) {
    const b = Math.floor(v.car.d / T.segLen);
    for (let k = -6; k < 110; k++) {
      const i = mod(b + k, P.N);
      if (seen.has(i)) continue;
      seen.add(i);
      const s = T.segs[i];
      for (const it of s.it) if (!(it.t > G.clock)) put(it.k, i, it.x, 1 + Math.sin(sp * 2 + i) * 0.1, sp + i, true);
      const o = s.ob;
      if (o && !(o.t > G.clock)) put(o.oil ? 'oil' : o.k, i, o.x, o.oil ? 0.035 : 0, 0, false);
    }
  }
  for (const k in pick.im) {
    pick.im[k].count = n[k] || 0;
    pick.im[k].instanceMatrix.needsUpdate = true;
  }
}
/* ---------- ڕووناکی ---------- */
const TIME = {
  day: { el: 0.85, az: 0.7, c: '#fff4e0', i: 3.1, hemi: 0.75, exp: 0.95 },
  dawn: { el: 0.2, az: 2.2, c: '#ffc9a8', i: 2.3, hemi: 0.65, exp: 0.98 },
  sunset: { el: 0.17, az: -0.9, c: '#ffc596', i: 2.6, hemi: 0.7, exp: 0.95 },
  night: { el: 0.7, az: 1.2, c: '#8fa9e8', i: 0.75, hemi: 0.5, exp: 1.2 },
};
// هەور، کەمبوونەوەی خۆر، دەستپێک و کۆتایی تەم
const AIR = {
  clear: [0.32, 1, 260, 1900],
  cloudy: [0.85, 0.5, 220, 1500],
  rain: [0.95, 0.34, 90, 800],
  storm: [1.05, 0.2, 45, 430],
  fog: [0.8, 0.35, 8, 190],
  snow: [0.9, 0.48, 60, 520],
  dust: [0.35, 0.62, 50, 560],
};
function setLight() {
  const t = TIME[world.time] || TIME.day,
    a = AIR[world.w] || AIR.clear,
    u = sky.material.uniforms,
    night = world.time === 'night';
  sunDir.set(Math.cos(t.az) * Math.cos(t.el), Math.sin(t.el), Math.sin(t.az) * Math.cos(t.el));
  u.sunD.value.copy(sunDir);
  const top = new THREE.Color(world.sky[0]),
    low = new THREE.Color(world.sky[1]);
  if (!night) {
    const q = {};
    top.getHSL(q);
    top.setHSL(q.h, Math.min(1, q.s * 1.1), q.l * 0.66);
  }
  u.top.value.copy(top);
  u.low.value.copy(low);
  const haze = low.clone().lerp(top, night ? 0.45 : 0.22);
  if (world.w === 'dust') haze.lerp(new THREE.Color('#e2b878'), 0.55);
  u.haze.value.copy(haze);
  u.sunC.value.set(night ? '#8fa9e8' : t.c).multiplyScalar(a[1] * (night ? 0.4 : 1));
  u.cloud.value = a[0];
  u.night.value = night ? 1 : 0;
  sun.color.set(t.c);
  sun.intensity = t.i * a[1];
  hemi.color.copy(low).lerp(top, 0.4);
  hemi.groundColor.set(G.T.env.g[1]).multiplyScalar(0.5);
  hemi.intensity = t.hemi * lerp(1.25, 1, a[1]);
  R.scene.fog = new THREE.Fog(haze, a[2] * (night ? 0.8 : 1), a[3] * (night ? 0.75 : 1));
  R.r.toneMappingExposure = t.exp;
  envGround.material.color.set(G.T.env.r[0]).multiplyScalar(night ? 0.12 : 0.6);
  envScene.clear();
  const s2 = sky.clone();
  s2.material = sky.material;
  envScene.add(s2, envGround);
  envRT?.dispose();
  envRT = pm.fromScene(envScene, 0.01, 0.1, 200);
  R.scene.environment = envRT.texture;
  R.scene.environmentIntensity = night ? 0.5 : 0.75;
  const m = materials();
  for (const k of ['block', 'tower', 'brick', 'factory', 'shop']) m[k].emissiveIntensity = night ? 0.62 : 0;
  m.lamp.emissiveIntensity = night ? 7 : 0.1;
  mats.head.emissiveIntensity = night || world.w === 'fog' || world.w === 'storm' ? 4 : 0.35;
  precip.rain.visible = world.w === 'rain' || world.w === 'storm';
  precip.u.op.value = world.w === 'storm' ? 0.5 : 0.32;
  precip.u.wind.value.set(world.w === 'storm' ? 7 : 2, 0, 1.5);
  precip.snow.visible = world.w === 'snow';
}
/** پێش هەر پێشبڕکێیەک: جیهانی نوێ یان هەمان جیهانی پێشوو */
function setupWorld() {
  const q = QL(),
    o = {
      detail: q,
      night: world.time === 'night',
      wet: world.w === 'rain' || world.w === 'storm',
      snow: world.w === 'snow',
      finish: G.finish,
    },
    key = JSON.stringify([G.T.def, G.T.env, o.detail, o.wet, o.snow, o.finish]);
  if (key !== R.key || !R.world) {
    R.world?.dispose();
    if (R.world) R.scene.remove(R.world.group);
    R.world = buildWorld(G.T, G.P, o);
    R.scene.add(R.world.group);
    R.w3 = G.T.segs.map((s) => s.w3);
    R.key = key;
    setLamps(R.world.lampPos);
  } else G.T.segs.forEach((s, i) => (s.w3 = R.w3[i]));
  setLight();
  R.lampPool.visible = o.night;
  for (const m of R.cars.values()) {
    R.scene.remove(m.g);
    disposeCar(m);
  }
  R.cars.clear();
  skid.pos.fill(0);
  skid.last.clear();
  skid.mesh.geometry.attributes.position.needsUpdate = true;
  parts.life.fill(0);
  for (const v of G.views) v.c3 = null;
  const r = R.r;
  r.shadowMap.enabled = q > 0;
  sun.castShadow = q > 0;
  const sz = [0, 1024, 2048, 3072][q],
    half = [30, 34, 46, 60][q];
  if (sz && sun.shadow.mapSize.x !== sz) {
    sun.shadow.mapSize.set(sz, sz);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }
  Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half });
  sun.shadow.camera.updateProjectionMatrix();
}
/** بازنەی ڕووناکی ژێر چرای شەقام لە شەودا */
function setLamps(list) {
  if (R.lampPool) {
    R.scene.remove(R.lampPool);
    R.lampPool.geometry.dispose();
    R.lampPool.dispose();
  }
  const g = new THREE.PlaneGeometry(19, 19);
  g.rotateX(-Math.PI / 2);
  const m = (R.lampPool = new THREE.InstancedMesh(
    g,
    new THREE.MeshBasicMaterial({
      map: glowTex,
      color: '#ffce86',
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      fog: false,
    }),
    Math.max(1, list.length),
  ));
  list.forEach((p, i) => m.setMatrixAt(i, MX.makeTranslation(p[0], p[1] + 0.09, p[2])));
  m.count = list.length;
  m.frustumCulled = false;
  R.scene.add(m);
}
/* ---------- ئۆتۆمۆبیلەکان ---------- */
const label = (txt) => {
  const t = canvasTex(256, 64, (c) => {
    c.font = '700 34px "Noto Kufi Arabic",Tahoma';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 8;
    c.strokeStyle = '#0b0e16';
    c.fillStyle = '#fff';
    c.strokeText(txt, 128, 32);
    c.fillText(txt, 128, 32);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, fog: false }));
  s.scale.set(2.6, 0.65, 1);
  s.position.y = 2;
  return s;
};
function carOf3(c) {
  let m = R.cars.get(c);
  if (m) return m;
  const own = c.hum >= 0;
  m = makeCar(c.type, c.look, { body: c.kind?.body, own, rich: QL() > 1 });
  if (!own && G.cfg) m.g.add((m.tag = label(c.name || '')));
  const gm = (col) =>
    new THREE.SpriteMaterial({
      map: glowTex,
      color: col,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  m.glows = [-1, 1].map((s) => {
    const q = new THREE.Sprite(gm('#ff3a22'));
    q.position.set(m.shapes.tailX - 0.1, m.shapes.lampY, s * Math.max(0.3, m.shapes.tailZ));
    q.scale.setScalar(0.9);
    m.g.add(q);
    return q;
  });
  m.beams = [-1, 1].map((s) => {
    const q = new THREE.Sprite(gm('#dbe9ff'));
    q.position.set(m.shapes.headX + 0.2, m.shapes.lampY, s * m.shapes.B.w * 0.68);
    q.scale.setScalar(1.3);
    m.g.add(q);
    return q;
  });
  m.bub = new THREE.Mesh(bubGeo, bubMat);
  m.bub.scale.set(1, 0.6, 0.62);
  m.bub.position.y = 0.6;
  m.g.add(m.bub);
  // سێبەری نەرمی ژێر ئۆتۆمۆبیل
  const ao = new THREE.Mesh(aoGeo, aoMat);
  ao.rotation.x = -Math.PI / 2;
  ao.position.y = 0.05;
  m.g.add(ao);
  m.ao = ao;
  m.rot = 0;
  m.yv = 0;
  if (own && c.ph) {
    // زیانی پێشووی ئەم ئۆتۆمۆبیلە
    for (const z of ['f', 'b', 'l', 'r']) for (let i = 0; i < c.ph.dz[z] / 14; i++) dent(m, z, 0.07);
  }
  R.cars.set(c, m);
  R.scene.add(m.g);
  return m;
}
const phOf = (c) => (c.ph && G.st !== 'replay' ? c.ph : null);
/** شوێن و ئاراستەی مۆدێل لە فیزیا یان لە دووری سەر ڕێگا */
function syncCar(c, dt) {
  const m = carOf3(c),
    b = phOf(c),
    v = c.v * KV;
  if (b) {
    const k = b.C.cg;
    m.g.position.set(b.p[0] - b.u[0] * k, b.p[1] - b.u[1] * k, b.p[2] - b.u[2] * k);
    m.g.quaternion.set(...b.q);
    m.hull.rotation.x = lerp(m.hull.rotation.x, -b.aLat * 0.0042, Math.min(1, dt * 9));
    m.hull.rotation.z = lerp(m.hull.rotation.z, clamp(b.acc, -14, 9) * 0.0028, Math.min(1, dt * 9));
    m.wheels.forEach((w, i) => {
      const q = b.wh[i];
      w.st.position.y = w.y0 + clamp(q.y, -0.13, 0.13) + (m.C.R - w.y0);
      w.st.rotation.y = -q.steer;
      w.sp.rotation.z = -q.rot;
    });
    m.sw.rotation.x = b.steer * 5;
  } else {
    const a = G.P.at(c.d, c.x),
      yaw = c.yaw || 0,
      bump = Math.sin(c.d * 0.021) * 0.006 * Math.min(1, v / 20);
    if (G.st !== 'replay') {
      // کۆمپیوتەر: ئاراستە لە جووڵەی لاوە
      const vx = ((c.x - (m.px ?? c.x)) * G.P.hw) / Math.max(dt, 0.001);
      m.px = c.x;
      m.yv = lerp(m.yv, clamp(Math.atan2(vx, Math.max(6, v)), -0.35, 0.35), Math.min(1, dt * 7));
      if (c.yaw) c.yaw *= Math.max(0, 1 - dt * 3);
    } else m.yv = 0;
    const lat = v * v * G.P.kap[a.i];
    m.g.position.set(a.x, a.y + c.h / 100 + bump, a.z);
    m.g.quaternion.setFromEuler(EU.set(0, -(a.th + yaw + m.yv), a.pitch * (c.h > 5 ? 0.4 : 1)));
    m.hull.rotation.x = lerp(m.hull.rotation.x, clamp(-lat * 0.0042, -0.07, 0.07), Math.min(1, dt * 6));
    m.hull.rotation.z = lerp(m.hull.rotation.z, c.brakeOn ? -0.03 : c.nOn || c.boost > 0 ? 0.022 : 0, Math.min(1, dt * 6));
    m.rot += (v / m.C.R) * dt;
    const st = clamp(G.P.kap[a.i] * 3.4 + m.yv * 1.2 + (G.st === 'replay' ? c.s * 0.12 : 0), -0.5, 0.5);
    for (const w of m.wheels) {
      w.st.position.y = w.y0;
      w.sp.rotation.z = -m.rot;
      if (w.front) w.st.rotation.y = -st;
    }
    m.sw.rotation.x = st * 5;
  }
  const night = world.time === 'night',
    dim = night || world.w === 'fog' || world.w === 'storm',
    br = c.brakeOn || (G.st === 'count' && c.hum >= 0);
  m.tailM.emissiveIntensity = br ? 5 : dim ? 1.8 : 0.7;
  for (const q of m.glows) q.material.opacity = br ? (dim ? 0.85 : 0.4) : dim ? 0.35 : 0;
  for (const q of m.beams) q.material.opacity = dim ? 0.55 : 0;
  m.ao.visible = c.h < 40;
  m.bub.visible = c.shield > 0;
  m.g.visible = !(c.out && c.v < 50 && c.hum < 0);
  return m;
}
/** گەرد و شوێن تایە بۆ هەر ئۆتۆمۆبیلێک */
function carFx(c, m, dt) {
  const b = phOf(c),
    v = c.v * KV,
    wet = world.w === 'rain' || world.w === 'storm',
    snow = world.w === 'snow' || G.T.env.snow,
    q = QL(),
    rnd = Math.random;
  if (b) {
    b.wh.forEach((w, i) => {
      const X = b.p[0] + (w.rx || 0),
        Y = b.p[1] + (w.ry || 0),
        Z = b.p[2] + (w.rz || 0),
        sl = w.on && w.slip > 1.4 && v > 4;
      addSkid(c.hum * 4 + i, X, Y, Z, b.r[0], b.r[2], sl && w.surf < 2 && !wet);
      if (!w.on) return;
      if (sl && w.surf < 2 && rnd() < dt * 26 * (q + 1))
        emit(wet ? 'splash' : snow ? 'snowp' : 'smoke', X, Y + 0.1, Z, 1, b.v[0] * 0.25, b.v[2] * 0.25);
      if (w.surf === 2 && v > 5 && rnd() < dt * 22)
        emit(
          snow ? 'snowp' : G.T.env.back === 'dunes' || G.T.env.dirt ? 'dust' : 'grass',
          X,
          Y + 0.05,
          Z,
          1,
          b.v[0] * 0.2,
          b.v[2] * 0.2,
        );
    });
    if (c.dmg > 45 && rnd() < dt * (c.dmg - 30) * 0.35)
      emit('dark', b.p[0] + b.f[0] * 1.5, b.p[1] + 0.35, b.p[2] + b.f[2] * 1.5, 1, b.v[0] * 0.5, b.v[2] * 0.5);
  }
  if (v > 9 && c.h < 10 && rnd() < dt * 20 * (c.hum >= 0 ? 1.6 : 0.5)) {
    const k = wet ? 'splash' : snow ? 'snowp' : G.T.env.dirt || world.w === 'dust' ? 'dust' : null;
    if (k) {
      V.set(-1.5, 0.15, rnd() < 0.5 ? -0.75 : 0.75).applyMatrix4(m.g.matrixWorld);
      emit(k, V.x, V.y, V.z, 1, 0, 0);
    }
  }
}
function impactFx(c, zone, v, amount) {
  if (!is3D() || !c.ph) return;
  const m = R.cars.get(c),
    b = c.ph,
    s = { f: [2, 0], b: [-2, 0], l: [0, -1], r: [0, 1] }[zone] || [0, 0],
    x = b.p[0] + b.f[0] * s[0] + b.r[0] * s[1],
    z = b.p[2] + b.f[2] * s[0] + b.r[2] * s[1];
  emit('spark', x, b.p[1] + 0.1, z, clamp(v * 2, 4, 22) | 0, b.v[0] * 0.4, b.v[2] * 0.4);
  if (m && amount && v > 2) dent(m, zone, Math.min(0.16, amount * v * 0.16));
  const w = G.views[c.hum];
  if (w && !S.reduce) w.shake = Math.max(w.shake, clamp(v / 9, 0.2, 1));
}
function confetti3() {
  for (const v of G.views) {
    const m = R.cars.get(v.car);
    if (m) emit('conf', m.g.position.x, m.g.position.y + 2, m.g.position.z, 90, 0, 0);
  }
}
/* ---------- کامێرا ---------- */
function moveCam(v, k, dt, now, w, h) {
  const cam = cams[k],
    c = v.car,
    m = R.cars.get(c),
    b = phOf(c),
    sp = c.v * KV,
    s = (v.c3 ??= { p: new THREE.Vector3(), l: new THREE.Vector3(), f: new THREE.Vector3(1, 0, 0), fov: 60, new: true, ct: 0 }),
    menu = G.st === 'menu',
    mode = menu ? 9 : v.cam % 5;
  m.g.updateMatrixWorld(true);
  const fwd = V2.set(1, 0, 0).applyQuaternion(m.g.quaternion);
  // لە خلیسکاندا کامێرا نیوە بەرەو ئاراستەی جووڵە دەڕوانێت
  if (b && sp > 5) fwd.lerp(V.set(b.v[0], b.v[1], b.v[2]).normalize(), 0.45);
  fwd.y *= 0.35;
  fwd.normalize();
  s.f.lerp(fwd, s.new ? 1 : 1 - Math.exp(-dt * (mode === 1 ? 7 : 5.2))).normalize();
  const o = m.g.position,
    a = b ? clamp(b.acc, -12, 10) : 0,
    boost = c.nOn || c.boost > 0;
  let fov = 58 + clamp(sp / 62, 0, 1.3) * 15 + (boost ? 7 : 0);
  m.hull.visible = true;
  if (m.inner) m.inner.visible = true;
  if (m.glass) m.glass.visible = true;
  if (m.dash) {
    m.dash.visible = mode === 3;
    m.extra.material = mode === 3 ? mats.liner : m.flat;
  }
  if (mode === 2 || mode === 3) {
    const e = m.shapes.eye;
    if (mode === 2)
      V.set(Math.min(1.1, m.shapes.headX - 0.9), m.shapes.B.open ? 1.0 : 1.12 + (m.shapes.sill > 0.4 ? 0.42 : 0), 0);
    else V.set(e[0], e[1], e[2]);
    m.hull.updateMatrixWorld(true);
    V.applyMatrix4(m.hull.matrixWorld);
    cam.position.copy(V);
    Q.copy(m.g.quaternion).multiply(
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -Math.PI / 2 - (b ? b.steer * 0.25 : 0), 0)),
    );
    cam.quaternion.slerpQuaternions(s.q || Q, Q, s.q ? 1 - Math.exp(-dt * 22) : 1);
    s.q = cam.quaternion.clone();
    if (mode === 3) {
      if (m.glass) m.glass.visible = false;
      m.inner.visible = true;
      fov += 8;
    }
  } else {
    s.q = null;
    let back, up, look, ahead;
    if (mode === 4 || mode === 9) {
      // سینەمایی: هێواش بە دەوری ئۆتۆمۆبیلەکەدا
      const t = now * 0.00016 + (menu ? 2.45 + Math.sin(now * 0.00012) * 0.5 : 0) * 1;
      const g = menu ? 2.5 + Math.sin(now * 0.00015) * 0.55 : t,
        r = menu ? 6.6 : 7.5;
      V.set(Math.cos(g) * r, menu ? 1.55 : 1.9 + Math.sin(t * 1.7) * 0.9, Math.sin(g) * r)
        .applyQuaternion(Q.setFromEuler(EU.set(0, Math.atan2(-s.f.z, s.f.x), 0)))
        .add(o);
      s.p.copy(V);
      s.l.copy(o).y += 0.65;
      fov = menu ? 42 : 46;
    } else {
      [back, up, look, ahead] = mode === 1 ? [4.5, 1.7, 0.95, 4] : [6, 2.25, 0.95, 5];
      back += clamp(a * 0.07, -0.55, 0.6) + (boost ? 0.7 : 0);
      V.copy(o).addScaledVector(s.f, -back);
      V.y += up;
      // شوێن ڕاستەوخۆ، بەڵام بەرزی نەرم دەکرێتەوە
      const y = s.new ? V.y : lerp(s.p.y, V.y, 1 - Math.exp(-dt * 11));
      s.p.set(V.x, clamp(y, V.y - 0.8, V.y + 0.8), V.z);
      // بەرزی هێواشتر بۆ ئەوەی قەڕەبالغی نەکات
      V.copy(o).addScaledVector(s.f, ahead);
      V.y += look;
      const ly = s.new ? V.y : lerp(s.l.y, V.y, 1 - Math.exp(-dt * 13));
      s.l.set(V.x, clamp(ly, V.y - 0.8, V.y + 0.8), V.z);
    }
    cam.position.copy(s.p);
    const i = G.P.nearest(cam.position.x, cam.position.z, Math.floor(mod(c.d / G.T.segLen, G.P.N))).i,
      g = G.P.ground(cam.position.x, cam.position.z, i).y + 0.55;
    if (cam.position.y < g) cam.position.y = g;
    if (P_tun(i) && cam.position.y > G.P.py[i] + 4.6) cam.position.y = G.P.py[i] + 4.6;
    cam.up.set(0, 1, 0);
    cam.lookAt(s.l);
  }
  s.new = false;
  if (v.shake > 0 && G.st !== 'pause') {
    const q = v.shake * 0.05;
    cam.position.x += (Math.random() - 0.5) * q;
    cam.position.y += (Math.random() - 0.5) * q;
  }
  const asp = w / h;
  s.fov = lerp(s.fov, fov, Math.min(1, dt * 4));
  // لە شاشەی تەسکدا (دوو یاریزان) گۆشەی ئاسۆیی دەپارێزرێت
  cam.fov = asp < 1.35 ? (2 * Math.atan((Math.tan((s.fov * Math.PI) / 360) * 1.35) / asp) * 180) / Math.PI : s.fov;
  cam.aspect = asp;
  if (menu) cam.setViewOffset(w, h, (0.5 - ui.demoX) * w, h * 0.02, w, h);
  else cam.clearViewOffset();
  cam.updateProjectionMatrix();
  return cam;
}
const P_tun = (i) => G.P.tunnel[i];
/* ---------- کێشانی فرەیم ---------- */
let lastT = 0;
function size3(W, H, pr) {
  if (!R.ok) return;
  R.w = W;
  R.h = H;
  R.pr = pr;
  R.r.setPixelRatio(pr);
  R.r.setSize(W, H, false);
}
function render3(now, W, H) {
  if (R.lost || !G.P || !R.world) return;
  const r = R.r,
    dt = clamp((now - lastT) / 1000, 0.001, 0.05);
  lastT = now;
  if (R.garage) {
    R.garage = false;
    size3(R.w, R.h, R.pr);
  }
  const paused = G.st === 'pause';
  for (const c of G.cars) {
    const m = syncCar(c, paused ? 0.0001 : dt);
    if (!paused && G.st !== 'count') carFx(c, m, dt);
  }
  fillPickups(now);
  if (!paused) stepParticles(dt);
  sky.material.uniforms.t.value = now * 0.001;
  precip.u.t.value = S.reduce ? now * 0.0003 : now * 0.001;
  if (R.world.sea) R.world.sea.offset.set(now * 0.00001, now * 0.000016);
  const night = world.time === 'night' || world.w === 'storm';
  G.views.forEach((v, k) => {
    const c = v.car,
      m = R.cars.get(c),
      f = flames[k],
      on = c.nOn || c.boost > 0;
    if (f.parent !== m.g) m.g.add(f);
    f.visible = !!on;
    if (on) {
      f.position.set(m.shapes.tailX - 0.05, m.shapes.sill + 0.13, 0);
      const q = 0.75 + Math.random() * 0.6;
      f.scale.set(q * (c.nOn ? 1.15 : 0.8), 1, 1);
    }
    const l = spots[k];
    l.intensity = night ? 900 : 0;
    if (l.intensity) {
      l.position.copy(V.set(m.shapes.headX + 0.25, 0.75, 0).applyMatrix4(m.g.matrixWorld));
      l.target.position.copy(V.set(m.shapes.headX + 26, -0.6, 0).applyMatrix4(m.g.matrixWorld));
    }
  });
  if (G.views.length < 2) spots[1].intensity = 0;
  r.info.reset();
  G.views.forEach((v, k) => {
    const [x, , w, h] = v.rect,
      cam = moveCam(v, k, dt, now, w, h);
    for (const c of G.cars) {
      const t = R.cars.get(c)?.tag;
      if (t) {
        const d = V.setFromMatrixPosition(R.cars.get(c).g.matrixWorld).distanceTo(cam.position);
        t.visible = d > 13 && d < 110;
        t.scale.set(2.6, 0.65, 1).multiplyScalar(clamp(d / 24, 0.75, 2.6));
      }
    }
    sky.position.copy(cam.position);
    precip.u.cam.value.copy(cam.position);
    precip.u.h.value = parts.mesh.material.uniforms.h.value = (h * R.pr) / (2 * Math.tan((cam.fov * Math.PI) / 360));
    const o = R.cars.get(v.car).g.position,
      f = sun.shadow.camera.right * 0.55;
    V.copy(v.c3.f).setY(0).multiplyScalar(f).add(o);
    const st = (sun.shadow.camera.right * 2) / sun.shadow.mapSize.x;
    V.set(Math.round(V.x / st) * st, V.y, Math.round(V.z / st) * st);
    sun.target.position.copy(V);
    sun.position.copy(V).addScaledVector(sunDir, 130);
    r.setViewport(x, 0, w, h);
    r.setScissor(x, 0, w, h);
    r.render(R.scene, cam);
  });
}
/* ---------- پیشانگای گەراج ---------- */
let show = null;
function garage3(cx, W, H, yaw, kind, look, wear) {
  if (!is3D() || R.lost) return false;
  const key = JSON.stringify([kind.type, kind.body, look, wear]);
  if (!show) {
    const s = new THREE.Scene(),
      fl = new THREE.Mesh(
        new THREE.CylinderGeometry(3.6, 3.8, 0.16, 64),
        new THREE.MeshStandardMaterial({ color: '#20242d', metalness: 0.75, roughness: 0.28 }),
      ),
      rim = new THREE.Mesh(
        new THREE.TorusGeometry(3.66, 0.035, 8, 90),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.5, 0.35) }),
      ),
      gd = new THREE.Mesh(
        new THREE.CircleGeometry(30, 40),
        new THREE.MeshStandardMaterial({ color: '#12151b', roughness: 0.5, metalness: 0.4 }),
      );
    fl.position.y = -0.08;
    fl.receiveShadow = gd.receiveShadow = true;
    gd.rotation.x = rim.rotation.x = -Math.PI / 2;
    gd.position.y = -0.17;
    s.background = new THREE.Color('#171b24');
    s.fog = new THREE.Fog('#171b24', 9, 24);
    const k = new THREE.SpotLight('#fff6ea', 320, 30, 0.6, 0.7, 1.7);
    k.position.set(4, 7.5, 5);
    k.castShadow = true;
    k.shadow.mapSize.set(1024, 1024);
    k.shadow.bias = -0.0008;
    const b = new THREE.SpotLight('#7fb2ff', 190, 30, 0.8, 0.8, 1.7);
    b.position.set(-6, 5, -5);
    s.add(fl, rim, gd, k, k.target, b, b.target, new THREE.HemisphereLight('#aebfd8', '#20242d', 0.7));
    // ستۆدیۆ: پانێڵی ڕووناکی بۆ ڕەنگدانەوەی سەر بۆیە
    const e = new THREE.Scene(),
      P = (w, h, x, y, z, i) => {
        const m = new THREE.Mesh(
          new THREE.BoxGeometry(w, 0.1, h),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i * 1.05) }),
        );
        m.position.set(x, y, z);
        e.add(m);
      };
    e.background = new THREE.Color('#1b2029');
    P(9, 1.4, 0, 6, -2, 7);
    P(9, 1.4, 0, 6, 2, 7);
    P(1, 9, -7, 3, 0, 2.5);
    P(1, 9, 7, 3, 0, 2.5);
    const pg = new THREE.PMREMGenerator(R.r);
    s.environment = pg.fromScene(e, 0.02).texture;
    s.environmentIntensity = 1.1;
    show = { s, cam: new THREE.PerspectiveCamera(30, 1, 0.1, 60), key: '', m: null };
  }
  if (show.key !== key) {
    if (show.m) {
      show.s.remove(show.m.g);
      disposeCar(show.m);
    }
    show.m = makeCar(kind.type, look, { body: kind.body, own: true, rich: true });
    if (wear) for (const z of ['f', 'b', 'l', 'r']) for (let i = 0; i < wear[z] / 14; i++) dent(show.m, z, 0.07);
    show.s.add(show.m.g);
    show.key = key;
  }
  show.m.g.rotation.y = yaw;
  show.m.wheels.forEach((w) => w.front && (w.st.rotation.y = -0.35));
  const r = R.r;
  R.garage = true;
  r.setPixelRatio(1);
  r.setSize(W, H, false);
  r.setViewport(0, 0, W, H);
  r.setScissor(0, 0, W, H);
  const keep = [r.shadowMap.enabled, r.toneMappingExposure];
  r.shadowMap.enabled = true;
  r.toneMappingExposure = 1;
  const c = show.cam;
  c.aspect = W / H;
  c.fov = W / H > 1.5 ? 27 : 40 / Math.max(0.6, W / H);
  c.position.set(0, 2.1, 9.2);
  c.lookAt(0, 0.55, 0);
  c.updateProjectionMatrix();
  r.render(show.s, c);
  [r.shadowMap.enabled, r.toneMappingExposure] = keep;
  cx.drawImage(r.domElement, 0, 0, W, H);
  return true;
}
/** بینینی ڕێگا لە سەرەوە لە دروستکەری ڕێگادا */
function orbit3(cx, W, H, t) {
  if (!is3D() || !R.world || !G.P) return false;
  const r = R.r,
    c = (orbit3.cam ??= new THREE.PerspectiveCamera(42, 1, 1, 6000)),
    P = G.P,
    x = (P.box[0] + P.box[1]) / 2,
    z = (P.box[2] + P.box[3]) / 2,
    d = Math.max(P.box[1] - P.box[0], P.box[3] - P.box[2]),
    fog = R.scene.fog;
  R.garage = true;
  r.setPixelRatio(1);
  r.setSize(W, H, false);
  r.setViewport(0, 0, W, H);
  r.setScissor(0, 0, W, H);
  c.aspect = W / H;
  c.position.set(x + Math.cos(t) * d * 0.85, d * 0.62, z + Math.sin(t) * d * 0.85);
  c.lookAt(x, 0, z);
  c.updateProjectionMatrix();
  R.scene.fog = null;
  sky.position.copy(c.position);
  const sh = r.shadowMap.enabled;
  sun.castShadow = false;
  r.render(R.scene, c);
  sun.castShadow = sh;
  R.scene.fog = fog;
  cx.drawImage(r.domElement, 0, 0, W, H);
  return true;
}
const info3 = () =>
  R.ok
    ? {
        calls: R.r.info.render.calls,
        tris: R.r.info.render.triangles,
        geo: R.r.info.memory.geometries,
        tex: R.r.info.memory.textures,
      }
    : { err: R.err };

export { CAM3, R, confetti3, emit, garage3, impactFx, info3, init3D, is3D, orbit3, render3, setupWorld, size3 };
