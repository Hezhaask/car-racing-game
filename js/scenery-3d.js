/**
 * scenery-3d.js
 * جیهانی 3D: زەوی، ڕێگا، بەربەست، پرد، تونێل، ئاسمان، دەریا و دیکۆر. هەمووی بە کۆد دروست دەکرێت.
 */
import { Build, THREE, canvasTex } from './mesh-tools.js';
import { MPS } from './track-path.js';
import { DECOR_R } from './vehicle-controller.js';
import { clamp, lerp, mod, rng, shade } from './utils.js';

const facade = (wall, on, off, nx, ny, lit) =>
  canvasTex(128, 256, (c, w, h) => {
    c.fillStyle = lit ? '#000' : wall;
    c.fillRect(0, 0, w, h);
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const k = (i * 7 + j * 5 + i * j) % 4;
        c.fillStyle = lit ? (k < 2 ? '#ffd98a' : '#000') : k ? on : off;
        c.fillRect(((i + 0.2) * w) / nx, ((j + 0.2) * h) / ny, (w / nx) * 0.6, (h / ny) * 0.56);
        if (!lit) {
          c.fillStyle = '#ffffff30';
          c.fillRect(((i + 0.2) * w) / nx, ((j + 0.2) * h) / ny, (w / nx) * 0.6, 3);
        }
      }
  });
let M = null; // مادە هاوبەشەکان
function materials() {
  if (M) return M;
  const fac = (wall, on, off, nx, ny) =>
    new THREE.MeshStandardMaterial({
      map: facade(wall, on, off, nx, ny),
      emissiveMap: facade(wall, on, off, nx, ny, true),
      emissive: '#ffcf80',
      emissiveIntensity: 0,
      roughness: 0.55,
      metalness: 0.1,
    });
  M = {
    v: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }),
    lamp: new THREE.MeshStandardMaterial({ color: '#fff3cf', emissive: '#ffe0a0', emissiveIntensity: 0.1 }),
    block: fac('#d9cdb8', '#6b8db0', '#3c5570', 5, 10),
    tower: fac('#5f8fc0', '#bfe0f6', '#2f5580', 6, 22),
    brick: fac('#b98550', '#31506c', '#5a3a20', 4, 4),
    factory: fac('#8d95a5', '#4a6280', '#333b48', 8, 3),
    shop: fac('#e7a05c', '#7fb0cf', '#3c5570', 4, 5),
  };
  return M;
}
const tri = (w, h, d) => {
  // سەقفی سێگۆشە
  const g = new THREE.BufferGeometry(),
    a = w / 2,
    b = d / 2,
    p = [-a, 0, b, a, 0, b, 0, h, b, -a, 0, -b, a, 0, -b, 0, h, -b];
  const ix = [0, 1, 2, 4, 3, 5, 1, 4, 5, 1, 5, 2, 3, 0, 2, 3, 2, 5, 3, 4, 1, 3, 1, 0];
  const q = [];
  for (const i of ix) q.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
  g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3));
  g.computeVertexNormals();
  return g;
};
const KIND = {
  tree: (b) =>
    b
      .cyl(0.16, 0.26, 2.6, '#6e4a2c', { y: 1.3 }, 7)
      .blob(1.9, '#3c8a3a', { y: 4, sy: 0.9 })
      .blob(1.35, '#4fa348', { x: 0.9, y: 4.9, z: 0.5 })
      .blob(1.25, '#2f7433', { x: -1, y: 4.3, z: -0.5 }),
  pine: (b) =>
    b
      .cyl(0.14, 0.24, 1.6, '#5d3f26', { y: 0.8 }, 6)
      .cone(1.9, 2.8, '#235c3a', { y: 2.6 })
      .cone(1.5, 2.5, '#2b6b43', { y: 4.1 })
      .cone(1.05, 2.2, '#34794c', { y: 5.6 }),
  bush: (b) => b.blob(0.9, '#3f8a3c', { y: 0.55, sy: 0.75 }).blob(0.65, '#559f49', { x: 0.8, y: 0.45, z: 0.2, sy: 0.8 }),
  flower: (b) => {
    for (let i = 0; i < 9; i++) {
      const x = Math.sin(i * 2.4) * 0.9,
        z = Math.cos(i * 3.7) * 0.9;
      b.cyl(0.02, 0.02, 0.5, '#3f8a3c', { x, y: 0.25, z }, 4).ball(
        0.11,
        ['#ff6fae', '#ffc21a', '#ffffff'][i % 3],
        { x, y: 0.55, z, sy: 0.6 },
        6,
        4,
      );
    }
    return b;
  },
  house: (b) =>
    b
      .box(6, 3.2, 7, '#f0e4cc', { y: 1.6 })
      .add(tri(7.2, 2.4, 7.8), '#b8472c', { y: 3.2 })
      .box(1.1, 2.1, 0.1, '#3d628a', { x: 0.4, y: 1.05, z: 3.53 })
      .box(0.1, 1, 1.3, '#7fb7d8', { x: 3.03, y: 1.8, z: 1.6 })
      .box(0.1, 1, 1.3, '#7fb7d8', { x: 3.03, y: 1.8, z: -1.6 })
      .box(0.1, 1, 1.3, '#7fb7d8', { x: -3.03, y: 1.8, z: 1.6 })
      .box(0.1, 1, 1.3, '#7fb7d8', { x: -3.03, y: 1.8, z: -1.6 })
      .box(0.7, 1.5, 0.7, '#8f4a38', { x: -1.6, y: 5, z: -1.5 }),
  barn: (b) =>
    b
      .box(7, 4, 9, '#a8392c', { y: 2 })
      .add(tri(8, 3, 9.6), '#5c6470', { y: 4 })
      .box(3, 3.2, 0.1, '#f4f0e6', { y: 1.6, z: 4.53 })
      .cyl(1.4, 1.4, 8, '#c6ced8', { x: 5.4, y: 4 }, 14)
      .ball(1.4, '#9aa6b4', { x: 5.4, y: 8 }),
  palm: (b) => {
    for (let i = 0; i < 6; i++)
      b.cyl(0.17, 0.2, 1.1, i % 2 ? '#94683c' : '#85592f', { x: Math.sin(i * 0.25) * 0.5, y: 0.5 + i, rz: -0.08 }, 7);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283;
      b.box(2.5, 0.05, 0.55, i % 2 ? '#2f8a4a' : '#3da05a', {
        x: 0.55 + Math.cos(a) * 1.1,
        y: 6.2 - (i % 2) * 0.12,
        z: Math.sin(a) * 1.1,
        ry: -a,
        rz: -0.35,
      });
    }
    return b.ball(0.2, '#6b4326', { x: 0.7, y: 6, z: 0.2 }).ball(0.2, '#6b4326', { x: 0.4, y: 6, z: -0.2 });
  },
  hut: (b) =>
    b
      .box(4.4, 2.6, 4, '#f3f6f8', { y: 1.3 })
      .box(4.5, 0.5, 4.1, '#2a9ab5', { y: 2.2 })
      .cone(4, 2, '#d8a63a', { y: 3.6 }, 4)
      .box(1, 1.9, 0.1, '#70492a', { y: 0.95, z: 2.03 }),
  snowman: (b) =>
    b
      .ball(0.85, '#f6fafe', { y: 0.75 })
      .ball(0.6, '#f6fafe', { y: 1.85 })
      .ball(0.42, '#f6fafe', { y: 2.65 })
      .cone(0.08, 0.45, '#ff8a1f', { x: 0, y: 2.66, z: 0.55, rx: Math.PI / 2 }, 6)
      .cyl(0.34, 0.34, 0.5, '#1c2340', { y: 3.2 })
      .cyl(0.52, 0.52, 0.06, '#1c2340', { y: 2.98 })
      .cyl(0.47, 0.47, 0.16, '#d5342a', { y: 2.3 }),
  lamp: (b) => b.cyl(0.07, 0.11, 7.2, '#5a6372', { y: 3.6 }, 8).box(1.9, 0.09, 0.12, '#5a6372', { x: -0.9, y: 7.15 }),
  rock: (b) => b.blob(1.5, '#8d8780', { y: 0.55, sy: 0.75 }, 0.35).blob(0.85, '#a49d95', { x: 1.3, y: 0.35, z: 0.5 }, 0.35),
  cactus: (b) =>
    b
      .cyl(0.3, 0.34, 3.4, '#3f8a50', { y: 1.7 }, 10)
      .ball(0.3, '#3f8a50', { y: 3.4 })
      .cyl(0.17, 0.17, 0.9, '#3f8a50', { x: 0.6, y: 1.9, rz: Math.PI / 2 })
      .cyl(0.17, 0.17, 1, '#3f8a50', { x: 1, y: 2.35 })
      .ball(0.17, '#3f8a50', { x: 1, y: 2.85 })
      .cyl(0.17, 0.17, 0.8, '#37794a', { x: -0.55, y: 1.4, rz: Math.PI / 2 })
      .cyl(0.17, 0.17, 0.8, '#37794a', { x: -0.9, y: 1.75 }),
  tent: (b) =>
    b
      .add(tri(7, 2.7, 5), '#4a3833', { y: 0.05 })
      .box(1.4, 1.5, 0.1, '#e6cb92', { y: 0.75, z: 2.5 })
      .box(7.1, 0.16, 5.1, '#d9a04a', { y: 0.1 }),
  barrels: (b) => {
    ['#2478e8', '#e8372c', '#ffc21a'].forEach((k, i) =>
      b
        .cyl(0.42, 0.42, 1.25, k, { x: i * 0.95 - 0.95, y: 0.63, z: (i % 2) * 0.4 }, 14)
        .cyl(0.44, 0.44, 0.08, '#f2f4f7', { x: i * 0.95 - 0.95, y: 0.8, z: (i % 2) * 0.4 }, 14),
    );
    return b;
  },
  flags: (b) => {
    ['#e8372c', '#ffc21a', '#2478e8'].forEach((k, i) =>
      b
        .cyl(0.05, 0.06, 6, '#dfe5ee', { x: i * 1.9 - 1.9, y: 3 }, 6)
        .box(0.06, 1.9, 1.2, k, { x: i * 1.9 - 1.9, y: 4.9, z: 0.65 }),
    );
    return b;
  },
  stand: (b) => {
    for (let r = 0; r < 6; r++) {
      b.box(14, 0.5 + r * 0.75, 1.1, r % 2 ? '#aeb8c6' : '#c3ccd8', { y: 0.25 + r * 0.375, z: -r * 1.1 });
      for (let i = 0; i < 20; i++)
        if ((i * 7 + r * 3) % 5)
          b.box(0.42, 0.75, 0.35, ['#e8372c', '#ffc21a', '#2478e8', '#ff6fae', '#19b5a5', '#f2f4f8'][(i * 3 + r * 5) % 6], {
            x: i * 0.7 - 6.6,
            y: 0.85 + r * 0.75,
            z: -r * 1.1,
          });
    }
    return b
      .box(15, 0.2, 8, '#d5342a', { y: 7.6, z: -2.6, rx: 0.1 })
      .box(0.25, 7.5, 0.25, '#6d7788', { x: -7.2, y: 3.75, z: -5.8 })
      .box(0.25, 7.5, 0.25, '#6d7788', { x: 7.2, y: 3.75, z: -5.8 });
  },
  sign: (b) => {
    b.cyl(0.05, 0.05, 2.2, '#8b94a3', { y: 1.1, z: -0.6 }, 6)
      .cyl(0.05, 0.05, 2.2, '#8b94a3', { y: 1.1, z: 0.6 }, 6)
      .box(0.08, 1.2, 2.2, '#d5342a', { y: 2 });
    for (const z of [-0.6, 0, 0.6])
      b.box(0.1, 0.55, 0.16, '#ffffff', { y: 2.2, z: z, rx: 0.7 }).box(0.1, 0.55, 0.16, '#ffffff', { y: 1.8, z: z, rx: -0.7 });
    return b;
  },
};
KIND.signL = (b) => {
  KIND.sign(b);
  for (let i = 2; i < b.p.length; i += 3) {
    b.p[i] *= -1;
    b.n[i] *= -1;
  }
  for (let i = 0; i < b.i.length; i += 3) [b.i[i], b.i[i + 1]] = [b.i[i + 1], b.i[i]];
  return b;
};
// باڵەخانەکان: قەبارە و مادەی پەنجەرە
const BUILD = {
  block: [11, 24, 11, 'block'],
  tower: [13, 52, 13, 'tower'],
  brick: [10, 8.5, 9, 'brick'],
  factory: [20, 8, 15, 'factory'],
  shop: [9, 11, 9, 'shop'],
};
const kinds = new Map();
/** بەشەکانی هەر دیکۆرێک: [{ geo, mat }] */
function parts(k) {
  if (kinds.has(k)) return kinds.get(k);
  const m = materials(),
    out = [];
  if (BUILD[k]) {
    const [w, h, d, mat] = BUILD[k],
      g = new THREE.BoxGeometry(w, h, d);
    g.translate(0, h / 2, 0);
    out.push({ geo: g, mat: m[mat] });
    const b = new Build()
      .box(w + 0.5, 0.7, d + 0.5, '#8a8580', { y: h + 0.2 })
      .box(w + 0.15, 1.1, d + 0.15, '#6f6a66', { y: 0.55 });
    if (k === 'tower') b.cyl(0.12, 0.12, 7, '#c9d2dd', { y: h + 3.8 }, 6).box(4, 2, 4, '#7d8794', { y: h + 1.4 });
    if (k === 'block')
      b.box(2.6, 1.8, 2.6, '#9a948c', { x: 2, y: h + 1.2 }).box(3, 2.6, 0.2, '#7a4a32', { y: 1.3, z: d / 2 + 0.1 });
    if (k === 'brick')
      for (let i = 0; i < 6; i++) b.box(0.9, 0.9, 0.9, '#c08a52', { x: i * 1.8 - 4.5, y: h + 0.9, z: d / 2 - 0.4 });
    if (k === 'factory')
      b.cyl(0.9, 1.2, 15, '#a8563c', { x: -6, y: 7.5, z: -3 }, 14)
        .cyl(0.9, 1.2, 13, '#a8563c', { x: -2.5, y: 6.5, z: -3 }, 14)
        .cyl(0.95, 0.95, 1, '#f2f2f2', { x: -6, y: 13.4, z: -3 }, 14);
    out.push({ geo: b.geo(), mat: m.v });
  } else if (KIND[k]) {
    out.push({ geo: KIND[k](new Build()).geo(), mat: m.v });
    if (k === 'lamp') {
      const g = new THREE.BoxGeometry(0.7, 0.12, 0.3);
      g.translate(-1.7, 7.06, 0);
      out.push({ geo: g, mat: m.lamp });
    }
  }
  kinds.set(k, out);
  return out;
}
const asphalt = (dirt, snow) =>
  canvasTex(
    512,
    512,
    (c, w, h) => {
      const r = rng(9);
      c.fillStyle = dirt ? '#a9825a' : snow ? '#8f9aab' : '#4c4f56';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) {
        const v = r();
        c.fillStyle = v < 0.5 ? `rgba(0,0,0,${r() * 0.16})` : `rgba(255,255,255,${r() * 0.1})`;
        c.fillRect(r() * w, r() * h, 1 + r() * 2.4, 1 + r() * 2.4);
      }
      // شوێن تایەکان
      for (const x of [0.17, 0.3, 0.44, 0.57, 0.7, 0.83]) {
        const q = c.createLinearGradient((x - 0.05) * w, 0, (x + 0.05) * w, 0);
        q.addColorStop(0, 'rgba(0,0,0,0)');
        q.addColorStop(0.5, dirt ? 'rgba(60,36,14,.28)' : 'rgba(0,0,0,.2)');
        q.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = q;
        c.fillRect((x - 0.05) * w, 0, 0.1 * w, h);
      }
      if (!dirt) {
        c.fillStyle = '#eef1f4';
        c.fillRect(w * 0.022, 0, w * 0.013, h);
        c.fillRect(w * 0.965, 0, w * 0.013, h);
        for (const x of [1 / 3, 2 / 3]) c.fillRect(w * x - 3, 0, 7, h * 0.42);
      } else
        for (let i = 0; i < 60; i++) {
          c.fillStyle = '#8a6844';
          c.beginPath();
          c.ellipse(r() * w, r() * h, 3 + r() * 5, 2 + r() * 3, r() * 3, 0, 7);
          c.fill();
        }
    },
    true,
  );
const noiseTex = () =>
  canvasTex(
    256,
    256,
    (c, w, h) => {
      const r = rng(3);
      c.fillStyle = '#d8d8d8';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 5200; i++) {
        const v = 150 + r() * 105;
        c.fillStyle = `rgba(${v},${v},${v},.5)`;
        c.fillRect(r() * w, r() * h, 1 + r() * 3, 2 + r() * 5);
      }
    },
    true,
  );
/** شریتێک بە درێژایی ڕێگا. f(i) → لیستی خاڵ [lat, y, ڕەنگ]؛ null: پچڕان */
function ribbon(P, f, uvS = 0.1) {
  const p = [],
    c = [],
    u = [],
    ix = [],
    col = new THREE.Color();
  let prev = -1,
    cnt = 0;
  for (let n = 0; n <= P.N; n++) {
    const i = n % P.N,
      l = f(i, n);
    if (!l) {
      prev = -1;
      continue;
    }
    const base = p.length / 3,
      sx = -Math.sin(P.th[i]),
      sz = Math.cos(P.th[i]);
    l.forEach(([lat, y, k], j) => {
      p.push(P.px[i] + sx * lat, P.py[i] + y, P.pz[i] + sz * lat);
      col.set(k || '#ffffff');
      c.push(col.r, col.g, col.b);
      u.push(j / (l.length - 1), n * uvS);
    });
    if (prev >= 0)
      for (let j = 0; j < l.length - 1; j++) {
        const a = prev + j,
          b = base + j;
        ix.push(a, a + 1, b, a + 1, b + 1, b);
      }
    prev = base;
    cnt = l.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
const SKY_V =
  'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }';
const SKY_F = `varying vec3 d; uniform vec3 top, low, sunC, sunD, haze; uniform float cloud, night, t;
float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fb(vec2 p){ float s = 0., a = .5; for(int i=0;i<4;i++){ s += a*n(p); p = p*2.03 + 7.; a *= .5; } return s; }
void main(){ vec3 v = normalize(d); float y = max(v.y, 0.);
 vec3 c = mix(low, top, pow(y, .5)); c = mix(haze, c, smoothstep(0., .16, y + .02));
 float s = max(dot(v, sunD), 0.); c += sunC * (pow(s, 900.) * 6. + pow(s, 24.) * .32 + pow(s, 5.) * .1);
 if(night > .5){ vec2 q = v.xz / (v.y + .4) * 90.; float k = h(floor(q)); c += step(.985, k) * smoothstep(.5, 0., length(fract(q) - .5)) * .9 * step(.05, v.y); }
 if(cloud > .01 && v.y > .015){ vec2 q = v.xz / (v.y + .12) * 1.25 + t * .006; float f = fb(q), m = smoothstep(.74 - cloud * .42, 1.02 - cloud * .42, f + .12);
  vec3 cc = mix(mix(haze, vec3(1.), .55), haze * .62, smoothstep(.45, 1., fb(q * 1.7 + 3.)) * (.35 + cloud * .6)); cc += sunC * .12 * pow(s, 3.); if(night > .5) cc *= .16; c = mix(c, cc, m * smoothstep(.015, .14, v.y)); }
 gl_FragColor = vec4(c, 1.); 
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
function makeSky() {
  const m = new THREE.ShaderMaterial({
    vertexShader: SKY_V,
    fragmentShader: SKY_F,
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color() },
      low: { value: new THREE.Color() },
      haze: { value: new THREE.Color() },
      sunC: { value: new THREE.Color() },
      sunD: { value: new THREE.Vector3(0, 1, 0) },
      cloud: { value: 0.4 },
      night: { value: 0 },
      t: { value: 0 },
    },
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), m);
  s.frustumCulled = false;
  s.renderOrder = -10;
  return s;
}
/**
 * دروستکردنی جیهان. o: { detail 0..3, night, wet, snow, shadow }
 * دەگەڕێنێتەوە: { group, dispose, lampPos, road }
 */
function buildWorld(T, P, o) {
  const grp = new THREE.Group(),
    trash = [],
    env = T.env,
    hw = P.hw,
    snowy = env.snow || o.snow,
    dirt = env.dirt;
  const keep = (x) => (trash.push(x), x),
    mesh = (g, m, recv = true, cast = false) => {
      const q = new THREE.Mesh(keep(g), m);
      q.receiveShadow = recv;
      q.castShadow = cast;
      grp.add(q);
      return q;
    };
  // زەوی
  const G_ = P.grid,
    pos = new Float32Array(G_.H.length * 3),
    col = new Float32Array(G_.H.length * 3),
    uv = new Float32Array(G_.H.length * 2),
    ix = [],
    a = new THREE.Color(env.g[0]),
    b = new THREE.Color(shade(env.g[1], -0.16)),
    rock = new THREE.Color(env.back === 'dunes' ? '#c98f4c' : '#8b8378'),
    white = new THREE.Color('#eef4fb'),
    far = new THREE.Color(env.near),
    c = new THREE.Color();
  for (let q = 0, k = 0; q < G_.gz; q++)
    for (let p = 0; p < G_.gx; p++, k++) {
      const x = G_.ox + p * G_.CELL,
        z = G_.oz + q * G_.CELL,
        h = G_.H[k],
        hx = p < G_.gx - 1 ? G_.H[k + 1] : h,
        hz = q < G_.gz - 1 ? G_.H[k + G_.gx] : h,
        sl = Math.hypot(hx - h, hz - h) / G_.CELL,
        n = Math.sin(x * 0.031) * Math.cos(z * 0.027) * 0.5 + Math.sin(x * 0.11 + z * 0.07) * 0.25 + 0.5;
      pos.set([x, h, z], k * 3);
      uv.set([x / 9, z / 9], k * 2);
      c.copy(a)
        .lerp(b, clamp(n, 0, 1))
        .lerp(far, clamp(Math.sqrt(G_.DD[k]) / 420 - 0.15, 0, 0.45));
      c.lerp(rock, clamp((sl - 0.32) * 2.6, 0, 0.9));
      if (snowy) c.lerp(white, clamp(1 - (sl - 0.35) * 2, 0, 0.85));
      else if (env.back === 'peaks') c.lerp(white, clamp((h - 42) / 26, 0, 0.9));
      if (P.seaY != null && h < P.seaY + 1.6) c.set('#e6cf98');
      c.toArray(col, k * 3);
      if (p < G_.gx - 1 && q < G_.gz - 1) ix.push(k, k + G_.gx, k + 1, k + 1, k + G_.gx, k + G_.gx + 1);
    }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  tg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  tg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  tg.setIndex(ix);
  tg.computeVertexNormals();
  const nt = keep(noiseTex()),
    land = keep(new THREE.MeshStandardMaterial({ vertexColors: true, map: nt, roughness: 0.97 }));
  mesh(tg, land);
  // کەناری ڕێگا
  const g0 = env.g[0],
    g1 = shade(env.g[1], -0.05),
    edge = dirt ? '#9c7a52' : snowy ? '#e8eff7' : '#9a9486';
  const shoulder = (s) =>
    ribbon(
      P,
      (i) =>
        P.bridge[i]
          ? null
          : [
              [s * (hw + 0.85), -0.02, edge],
              [s * (hw + 2), -0.09, edge],
              [s * (hw + 3), -0.12, g0],
              [s * (hw + 7), -0.27, i % 3 ? g0 : g1],
              [s * (hw + 12), -0.44, g1],
              [s * (hw + 17), -2, g1],
            ].sort((m, n) => m[0] - n[0]),
      0.22,
    );
  const sh = keep(new THREE.MeshStandardMaterial({ vertexColors: true, map: nt, roughness: 0.96, side: THREE.DoubleSide }));
  mesh(shoulder(-1), sh);
  mesh(shoulder(1), sh);
  // ڕێگا
  const rt = keep(asphalt(dirt, snowy)),
    road = keep(
      new THREE.MeshStandardMaterial({
        map: rt,
        roughness: o.wet ? 0.16 : 0.86,
        metalness: o.wet ? 0.35 : 0,
        color: o.wet ? '#8d95a3' : '#ffffff',
        envMapIntensity: o.wet ? 1.5 : 0.6,
      }),
    );
  mesh(
    ribbon(P, () => [-1, -0.5, 0, 0.5, 1].map((k) => [k * hw, 0.012 - Math.abs(k) * 0.01, '#fff']), 0.1),
    road,
  );
  // جەدوەل (curb)
  const cb = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }));
  for (const s of [-1, 1])
    mesh(
      ribbon(P, (i, n) => {
        const k = env.k[(n >> 1) & 1];
        return [
          [s * (hw - 0.05), 0.012, k],
          [s * (hw + 0.4), 0.07, k],
          [s * (hw + 0.9), 0.0, k],
        ].sort((m, n2) => m[0] - n2[0]);
      }),
      cb,
    );
  // بەربەستی ئاسن
  const steel = keep(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.65, side: THREE.DoubleSide }),
  );
  const posts = [];
  for (const s of [0, 1]) {
    const q = s ? 1 : -1,
      L = q * (P.railX + 0.12);
    mesh(
      ribbon(P, (i) =>
        P.rail[s][i] && !P.tunnel[i]
          ? [
              [L, 0.42, '#b9c2cd'],
              [L - q * 0.07, 0.52, '#dfe5ec'],
              [L, 0.6, '#98a2af'],
              [L - q * 0.07, 0.7, '#dfe5ec'],
              [L, 0.8, '#b9c2cd'],
            ]
          : null,
      ),
      steel,
      true,
      o.detail > 1,
    );
    for (let i = 0; i < P.N; i += 2) if (P.rail[s][i] && !P.tunnel[i]) posts.push([i, L + q * 0.06]);
  }
  const inst = (geo, mat, list, cast) => {
    if (!list.length) return null;
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((q, i) => m.setMatrixAt(i, q));
    m.castShadow = !!cast;
    m.receiveShadow = o.detail > 1;
    m.computeBoundingSphere();
    grp.add(m);
    trash.push({ dispose: () => m.dispose() });
    return m;
  };
  const mat4 = (x, y, z, ry = 0, s = 1) =>
    new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry),
      new THREE.Vector3(s, s, s),
    );
  const onRoad = (i, lat) => [P.px[i] - Math.sin(P.th[i]) * lat, P.pz[i] + Math.cos(P.th[i]) * lat];
  const V = materials().v;
  const pg = keep(new THREE.BoxGeometry(0.1, 0.9, 0.12));
  inst(
    pg,
    keep(new THREE.MeshStandardMaterial({ color: '#8b95a3', roughness: 0.5, metalness: 0.6 })),
    posts.map(([i, l]) => mat4(onRoad(i, l)[0], P.py[i] + 0.38, onRoad(i, l)[1], -P.th[i])),
  );
  // پرد: پایەکان و لاکانی
  const deck = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }));
  mesh(
    ribbon(P, (i) =>
      P.bridge[i]
        ? [
            [-hw - 2, 0.02, '#8f969f'],
            [-hw - 0.85, 0.02, '#a9b0b9'],
          ]
        : null,
    ),
    deck,
  );
  mesh(
    ribbon(P, (i) =>
      P.bridge[i]
        ? [
            [hw + 0.85, 0.02, '#a9b0b9'],
            [hw + 2, 0.02, '#8f969f'],
          ]
        : null,
    ),
    deck,
  );
  for (const s of [-1, 1])
    mesh(
      ribbon(P, (i) =>
        P.bridge[i]
          ? [
              [s * (hw + 2), 0.02, '#7a828d'],
              [s * (hw + 2), -1.3, '#5f6772'],
            ]
          : null,
      ),
      deck,
      true,
      true,
    );
  const br = [],
    arch = [];
  for (let i = 0; i < P.N; i++) if (P.bridge[i] && i % 8 === 0) br.push(mat4(P.px[i], P.py[i] - 4.8, P.pz[i], -P.th[i]));
  inst(
    keep(
      new Build()
        .box(1.1, 8, hw * 2 - 1, '#8d949d')
        .box(1.6, 0.7, hw * 2 + 3.4, '#757d88', { y: 3.8 })
        .geo(),
    ),
    V,
    br,
    true,
  );
  for (let i = 0; i < P.N; i++) if (P.bridge[i] && i % 11 === 5) arch.push(mat4(P.px[i], P.py[i], P.pz[i], -P.th[i]));
  const w2 = hw + 1.9,
    ar = new Build();
  for (const s of [-1, 1]) ar.box(0.5, 9, 0.5, '#c23b2c', { y: 4.5, z: s * w2 });
  ar.box(0.45, 0.6, w2 * 2, '#c23b2c', { y: 8.8 }).box(0.3, 0.35, w2 * 2, '#d9503f', { y: 7.6 });
  inst(keep(ar.geo()), V, arch, true);
  // تونێل
  const tq = [];
  for (let k = 0; k <= 12; k++) tq.push([-Math.cos((k / 12) * Math.PI), Math.sin((k / 12) * Math.PI)]);
  const tun = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }));
  mesh(
    ribbon(P, (i, n) =>
      P.tunnel[i] ? tq.map(([x, y]) => [x * (hw + 2.2), y * 6.6 - 0.2, n % 6 < 1 ? '#6d737d' : '#8b919b']) : null,
    ),
    tun,
    true,
    false,
  );
  mesh(
    ribbon(P, (i) => (P.tunnel[i] ? tq.map(([x, y]) => [x * (hw + 13), y * 13 - 2.5, snowy ? '#e6edf6' : g1]) : null)),
    land,
    true,
    o.detail > 1,
  );
  const ends = [],
    lights = [];
  for (let i = 0; i < P.N; i++) {
    if (P.tunnel[i] && (!P.tunnel[(i + 1) % P.N] || !P.tunnel[(i + P.N - 1) % P.N]))
      ends.push(mat4(P.px[i], P.py[i], P.pz[i], -P.th[i]));
    if (P.tunnel[i] && i % 5 === 0) lights.push(mat4(P.px[i], P.py[i] + 6.1, P.pz[i], -P.th[i]));
  }
  const ring = new THREE.Shape();
  ring.absarc(0, -2.5, hw + 13, 0, Math.PI, false);
  const hole = new THREE.Path();
  hole.moveTo(hw + 2.2, -2.5);
  hole.lineTo(hw + 2.2, -0.2);
  for (let k = 0; k <= 12; k++) hole.lineTo(Math.cos((k / 12) * Math.PI) * (hw + 2.2), Math.sin((k / 12) * Math.PI) * 6.6 - 0.2);
  hole.lineTo(-hw - 2.2, -2.5);
  ring.holes.push(hole);
  const eg = new THREE.ExtrudeGeometry(ring, { depth: 1, bevelEnabled: false, curveSegments: 16 });
  eg.translate(0, 0, -0.5);
  eg.rotateY(Math.PI / 2);
  inst(keep(eg), keep(new THREE.MeshStandardMaterial({ color: '#9b958b', roughness: 0.9, side: THREE.DoubleSide })), ends, true);
  inst(
    keep(new THREE.BoxGeometry(1.6, 0.1, 0.5)),
    keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.1, 1.5) })),
    lights,
  );
  // دەرگای دەستپێک
  const gate = new Build();
  for (const s of [-1, 1]) gate.box(0.5, 7, 0.5, '#d5342a', { y: 3.5, z: s * (hw + 1.9) });
  gate.box(0.6, 1.6, hw * 2 + 4.4, '#d5342a', { y: 7 });
  const nq = Math.round(hw * 2.6);
  for (let i = 0; i < nq; i++)
    for (let j = 0; j < 2; j++)
      gate.box(0.64, 0.5, (hw * 2 + 3) / nq, (i + j) % 2 ? '#ffffff' : '#12151d', {
        y: 6.75 + j * 0.5,
        z: ((i + 0.5) / nq - 0.5) * (hw * 2 + 3),
      });
  const fin = isFinite(o.finish) ? mod(Math.floor(o.finish / T.segLen), P.N) : 0;
  const gt = mesh(gate.geo(), V, true, true);
  gt.position.set(P.px[fin], P.py[fin], P.pz[fin]);
  gt.rotation.y = -P.th[fin];
  const line = mesh(
    new THREE.PlaneGeometry(1.6, hw * 2),
    keep(
      new THREE.MeshStandardMaterial({
        map: keep(
          canvasTex(32, 256, (q) => {
            for (let i = 0; i < 2; i++)
              for (let j = 0; j < 16; j++) {
                q.fillStyle = (i + j) % 2 ? '#fff' : '#111';
                q.fillRect(i * 16, j * 16, 16, 16);
              }
          }),
        ),
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    ),
  );
  line.rotation.set(-Math.PI / 2, 0, -P.th[fin], 'YXZ');
  line.rotation.set(0, 0, 0);
  line.quaternion
    .setFromEuler(new THREE.Euler(0, -P.th[fin], 0))
    .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)));
  line.position.set(P.px[fin], P.py[fin] + 0.03, P.pz[fin]);
  // خێراکەر و ڕامپ
  const bt = keep(
      canvasTex(
        128,
        128,
        (q) => {
          q.fillStyle = '#ff7a1a';
          q.fillRect(0, 0, 128, 128);
          q.fillStyle = '#ffe14a';
          for (let i = -1; i < 3; i++) {
            q.beginPath();
            q.moveTo(0, i * 56 + 50);
            q.lineTo(64, i * 56);
            q.lineTo(128, i * 56 + 50);
            q.lineTo(128, i * 56 + 76);
            q.lineTo(64, i * 56 + 26);
            q.lineTo(0, i * 56 + 76);
            q.fill();
          }
        },
        true,
      ),
    ),
    bm = keep(
      new THREE.MeshStandardMaterial({
        map: bt,
        emissive: '#ff9a2a',
        emissiveMap: bt,
        emissiveIntensity: 0.55,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
  mesh(
    ribbon(
      P,
      (i) =>
        T.segs[i].boost != null || T.segs[(i + P.N - 1) % P.N].boost != null
          ? [-0.2, 0, 0.2].map((k) => [((T.segs[i].boost ?? T.segs[(i + P.N - 1) % P.N].boost) + k) * hw, 0.03, '#fff'])
          : null,
      0.5,
    ),
    bm,
  );
  const rm = new Build();
  const rr = [];
  const Wd = hw * 0.6;
  for (let j = 0; j < 5; j++) {
    const h0 = P.RAMP[j],
      h1 = P.RAMP[j + 1],
      an = Math.atan2(h1 - h0, MPS);
    rm.box(Math.hypot(MPS, h1 - h0) + 0.04, 0.12, Wd, j % 2 ? '#f4f6fa' : '#2478e8', {
      x: (j + 0.5) * MPS,
      y: (h0 + h1) / 2 - 0.02,
      rz: an,
    });
  }
  rm.box(0.12, 1.3, Wd, '#1b4f9a', { x: 5 * MPS - 0.05, y: 0.66 });
  for (let i = 0; i < P.N; i++)
    if (T.segs[i].ramp != null && T.segs[i].ri === 0) {
      const [x, z] = onRoad(i, T.segs[i].ramp * hw);
      const m = mat4(x, P.py[i], z, -P.th[i]);
      m.multiply(new THREE.Matrix4().makeRotationZ(Math.atan2(P.py[(i + 5) % P.N] - P.py[i], 5 * MPS)));
      rr.push(m);
    }
  inst(keep(rm.geo()), V, rr, true);
  // دیکۆر: لە بەشی بچووکدا بۆ ئەوەی تەنها ئەوەی دەبینرێت بکێشرێت
  const r = rng(T.def.seed + 77),
    CH = 10,
    bins = new Map(),
    lampPos = [];
  const put = (k, i, x, z, y, ry, s) => {
    const key = k + ':' + Math.floor((i / P.N) * CH);
    if (!bins.has(key)) bins.set(key, []);
    bins.get(key).push(mat4(x, y, z, ry, s));
  };
  for (let i = 0; i < P.N; i++) {
    const sg = T.segs[i];
    sg.w3 = [];
    for (const [k0, off] of sg.d) {
      if (!KIND[k0] && !BUILD[k0]) continue;
      if (P.bridge[i] || P.tunnel[i] || P.tunnel[(i + 8) % P.N] || P.tunnel[mod(i - 8, P.N)]) continue;
      const k = k0 === 'pine' || !snowy ? k0 : k0,
        s = off < 0 ? -1 : 1,
        big = BUILD[k] || k === 'stand' || k === 'house' || k === 'barn',
        sign = k === 'sign' || k === 'signL',
        R = (DECOR_R[k] || 0.5) + (BUILD[k] ? 1 : 0);
      let lat = sign ? hw + 2.6 : k === 'lamp' ? hw + 2.3 : hw + 3.2 + R + (Math.abs(off) - 1.5) * (big ? 7 : 6.5);
      lat *= s;
      const [x, z] = onRoad(i, lat),
        y = P.ground(x, z, i).y;
      if (P.seaY != null && y < P.seaY + 0.6) continue;
      const ry = sign
          ? -P.th[i] + Math.PI
          : k === 'lamp'
            ? -P.th[i] + (s > 0 ? -Math.PI / 2 : Math.PI / 2) + Math.PI
            : big
              ? -P.th[i] + (s > 0 ? Math.PI : 0)
              : r() * 6.283,
        sc = big || sign || k === 'lamp' ? 1 : 0.8 + r() * 0.5;
      put(k, i, x, z, y - (big ? 0.5 : 0.05), ry, sc);
      if (k !== 'flower' && k !== 'bush' && !sign) sg.w3.push({ x, z, r: R * sc });
      if (k === 'lamp') lampPos.push([x - Math.sin(ry + Math.PI / 2) * 0 - Math.cos(ry) * 1.7, P.py[i], z + Math.sin(ry) * 1.7]);
      // دووبارەکردنەوە لە دوورتر، بۆ دارستانی چڕ
      if (!big && !sign && k !== 'lamp' && o.detail > 0)
        for (let e = 0; e < o.detail; e++) {
          const l2 = s * (hw + 20 + r() * 85),
            [x2, z2] = onRoad(i, l2),
            g = P.nearest(x2, z2, i);
          if (Math.abs(g.lat) < hw + 9) continue;
          const y2 = Math.abs(g.lat) < hw + 16 ? P.ground(x2, z2, g.i).y : P.gridY(x2, z2);
          if (P.seaY != null && y2 < P.seaY + 0.6) continue;
          put(k, i, x2, z2, y2 - 0.1, r() * 6.283, 0.85 + r() * 0.75);
        }
    }
  }
  for (const [key, list] of bins) for (const p of parts(key.split(':')[0])) inst(p.geo, p.mat, list, o.detail > 0);
  // دیمەنی دوور
  const cx = (P.box[0] + P.box[1]) / 2,
    cz = (P.box[2] + P.box[3]) / 2,
    Rf = Math.max(P.box[1] - P.box[0], P.box[3] - P.box[2]) / 2 + 420;
  const ridge = (rad, hmin, hmax, color, seed, sharp, cap) => {
    const g = new THREE.BufferGeometry(),
      p = [],
      cc = [],
      ii = [],
      n = 150,
      k = new THREE.Color(color),
      kk = new THREE.Color(shade(color, -0.22)),
      wt = new THREE.Color('#f3f7fc');
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * 6.283;
      let h = 0;
      for (const [f, m] of [
        [3, 0.4],
        [7, 0.3],
        [13, 0.2],
        [29, 0.1],
      ])
        h += (sharp ? 1 - Math.abs(Math.sin(t * f * 0.5 + seed * f)) : 0.5 + 0.5 * Math.sin(t * f + seed * f)) * m;
      h = lerp(hmin, hmax, h);
      const x = cx + Math.cos(t) * rad,
        z = cz + Math.sin(t) * rad;
      p.push(
        x,
        -30,
        z,
        cx + Math.cos(t) * (rad + h * 0.9),
        h * 0.55,
        cz + Math.sin(t) * (rad + h * 0.9),
        cx + Math.cos(t) * (rad + h * 1.7),
        h,
        cz + Math.sin(t) * (rad + h * 1.7),
      );
      const q = i % 2 ? k : kk;
      q.toArray(cc, cc.length);
      q.toArray(cc, cc.length);
      (cap && h > hmax * 0.5 ? wt : q).toArray(cc, cc.length);
      if (i < n)
        for (const j of [0, 1]) {
          const s = i * 3 + j;
          ii.push(s, s + 1, s + 3, s + 1, s + 4, s + 3);
        }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3));
    g.setIndex(ii);
    g.computeVertexNormals();
    mesh(
      g,
      keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, flatShading: !!sharp })),
      false,
    );
  };
  const B = env.back;
  if (B === 'peaks') ridge(Rf + 260, 90, 420, shade(env.far, -0.1), 1.3, true, true);
  else if (B === 'hills' || B === 'sea') ridge(Rf + 240, B === 'sea' ? -60 : 30, B === 'sea' ? 110 : 170, env.far, 2.1, false);
  else if (B === 'dunes') ridge(Rf + 200, 15, 85, env.far, 0.7, false);
  else ridge(Rf + 420, 20, 130, env.far, 1.9, false);
  if (B === 'city' || B === 'factory') {
    const l = [[], []];
    for (let i = 0; i < 90; i++) {
      const t = (i / 90) * 6.283 + r() * 0.05,
        q = Rf - 40 + r() * 190;
      l[i % 3 ? 0 : 1].push(mat4(cx + Math.cos(t) * q, -3, cz + Math.sin(t) * q, r() * 3, 1 + r() * (B === 'city' ? 1.3 : 0.2)));
    }
    for (const p of parts('block')) inst(p.geo, p.mat, l[0]);
    for (const p of parts(B === 'city' ? 'tower' : 'factory')) inst(p.geo, p.mat, l[1]);
  }
  if (B === 'citadel') {
    // گردێک بە شوورا و ماڵەوە، ئیلهام لە دیمەنی هەولێر، نەک کۆپی ڕاستەقینە
    const q = new Build(),
      n = 46;
    q.cyl(95, 135, 34, '#c79a60', { y: 17 }, 40);
    for (let i = 0; i < n; i++) {
      const t = (i / n) * 6.283,
        h = 11 + ((i * 17) % 7);
      q.box(13.5, h, 9, i % 2 ? '#d8a968' : '#c8955a', {
        x: Math.cos(t) * 93,
        y: 34 + h / 2,
        z: Math.sin(t) * 93,
        ry: -t + Math.PI / 2,
      });
      q.box(2, 3.2, 9.3, '#6f4826', { x: Math.cos(t) * 93, y: 38, z: Math.sin(t) * 93, ry: -t + Math.PI / 2 });
    }
    for (let i = 0; i < 40; i++)
      q.box(9 + r() * 6, 6 + r() * 8, 9 + r() * 6, i % 2 ? '#d2a365' : '#dcb47c', {
        x: (r() - 0.5) * 130,
        y: 38,
        z: (r() - 0.5) * 130,
      });
    q.cyl(1.6, 2, 34, '#dcb47c', { y: 55 }, 12).ball(2.2, '#3f8fa8', { y: 73 });
    const m = mesh(q.geo(), V, false);
    const t = 0.7;
    m.position.set(cx + Math.cos(t) * (Rf - 90), -4, cz + Math.sin(t) * (Rf - 90));
  }
  let sea = null;
  const water = (y, size, x, z) => {
    const wm = keep(
        new THREE.MeshStandardMaterial({
          color: '#1d7f9c',
          roughness: 0.12,
          metalness: 0.35,
          transparent: true,
          opacity: 0.93,
          envMapIntensity: 1.3,
        }),
      ),
      tx = keep(
        canvasTex(
          256,
          256,
          (q) => {
            const rr2 = rng(4);
            q.fillStyle = '#8080ff';
            q.fillRect(0, 0, 256, 256);
            for (let i = 0; i < 700; i++) {
              q.fillStyle = `rgba(${100 + rr2() * 60},${100 + rr2() * 60},255,.35)`;
              q.beginPath();
              q.ellipse(rr2() * 256, rr2() * 256, 5 + rr2() * 16, 2 + rr2() * 4, rr2() * 0.6, 0, 7);
              q.fill();
            }
          },
          true,
          false,
        ),
      );
    tx.repeat.set(size / 26, size / 26);
    wm.normalMap = tx;
    wm.normalScale.set(0.55, 0.55);
    const q = mesh(new THREE.PlaneGeometry(size, size), wm, false);
    q.rotation.x = -Math.PI / 2;
    q.position.set(x, y, z);
    return tx;
  };
  if (P.seaY != null) sea = water(P.seaY, Rf * 5, cx, cz);
  const bi = P.bridge.indexOf(1);
  if (bi >= 0 && P.seaY == null) {
    const k = (bi + 17) % P.N;
    sea = water(P.py[bi] - 5.2, 78, P.px[k], P.pz[k]);
  }
  return {
    group: grp,
    lampPos,
    road,
    sea,
    dispose() {
      for (const t of trash) t.dispose?.();
      grp.clear();
    },
  };
}

export { buildWorld, makeSky, materials, parts };
