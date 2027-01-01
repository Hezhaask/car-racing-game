/**
 * mesh-tools.js
 * یارمەتیدەرەکانی دروستکردنی شێوەی 3D: یەکخستنی شێوەکان بە ڕەنگی خاڵ، بێ فایلی مۆدێلی دەرەکی.
 */
import * as THREE from '../libs/three/three.module.min.js';

const M4 = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  EU = new THREE.Euler(),
  V1 = new THREE.Vector3(),
  V2 = new THREE.Vector3(),
  COL = new THREE.Color();
/** کۆکەرەوەی شێوە: هەموو بەشەکان دەبنە یەک BufferGeometry */
class Build {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.i = [];
  }
  /** زیادکردنی شێوەی Three.js. o: {x,y,z,rx,ry,rz,sx,sy,sz} */
  add(geo, color, o = {}) {
    const base = this.p.length / 3,
      P = geo.attributes.position,
      N = geo.attributes.normal;
    M4.compose(
      V1.set(o.x || 0, o.y || 0, o.z || 0),
      Q.setFromEuler(EU.set(o.rx || 0, o.ry || 0, o.rz || 0)),
      V2.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1),
    );
    const nm = new THREE.Matrix3().getNormalMatrix(M4),
      v = new THREE.Vector3();
    COL.set(color);
    for (let k = 0; k < P.count; k++) {
      v.fromBufferAttribute(P, k).applyMatrix4(M4);
      this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, k).applyMatrix3(nm).normalize();
      this.n.push(v.x, v.y, v.z);
      this.c.push(COL.r, COL.g, COL.b);
    }
    if (geo.index) for (let k = 0; k < geo.index.count; k++) this.i.push(base + geo.index.getX(k));
    else for (let k = 0; k < P.count; k++) this.i.push(base + k);
    geo.dispose();
    return this;
  }
  box(w, h, d, color, o) {
    return this.add(new THREE.BoxGeometry(w, h, d), color, o);
  }
  cyl(r0, r1, h, color, o, seg = 10) {
    return this.add(new THREE.CylinderGeometry(r0, r1, h, seg), color, o);
  }
  cone(r, h, color, o, seg = 9) {
    return this.add(new THREE.ConeGeometry(r, h, seg), color, o);
  }
  ball(r, color, o, a = 10, b = 7) {
    return this.add(new THREE.SphereGeometry(r, a, b), color, o);
  }
  /** تۆی گەڕانێکی ناڕێک بۆ گەڵا و بەرد */
  blob(r, color, o, rough = 0.18, det = 1) {
    const g = new THREE.IcosahedronGeometry(r, det),
      P = g.attributes.position;
    for (let k = 0; k < P.count; k++) {
      const x = P.getX(k),
        y = P.getY(k),
        z = P.getZ(k),
        s = 1 + Math.sin(x * 9.1 + y * 7.3) * Math.cos(z * 8.7 + y * 3.1) * rough;
      P.setXYZ(k, x * s, y * s, z * s);
    }
    if (rough > 0.25) g.computeVertexNormals();
    else {
      // گەڵا: ڕووناکیی نەرم
      const N = g.attributes.normal;
      for (let k = 0; k < P.count; k++) {
        const l = Math.hypot(P.getX(k), P.getY(k), P.getZ(k));
        N.setXYZ(k, P.getX(k) / l, P.getY(k) / l, P.getZ(k) / l);
      }
    }
    return this.add(g, color, o);
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    return g;
  }
}
/** ڕووی تۆڕی (nx × ny) لە فانکشنێکەوە. f(u, v) → [x, y, z] */
function sheet(nx, ny, f, uv) {
  const p = [],
    t = [],
    i = [];
  for (let a = 0; a <= nx; a++)
    for (let b = 0; b <= ny; b++) {
      const q = f(a / nx, b / ny);
      p.push(...q);
      const k = uv ? uv(q, a / nx, b / ny) : [a / nx, b / ny];
      t.push(k[0], k[1]);
      if (a < nx && b < ny) {
        const s = a * (ny + 1) + b;
        i.push(s, s + 1, s + ny + 1, s + 1, s + ny + 2, s + ny + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
  g.setIndex(i);
  g.computeVertexNormals();
  return g;
}
const canvasTex = (w, h, draw, repeat, srgb = true) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
};

export { Build, THREE, canvasTex, sheet };
