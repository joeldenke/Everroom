// Geometry kit: small shape builders and a batch that merges every piece per material into one mesh, so the whole
// café draws in a few dozen calls. Every piece carries a tint (vertex colour), baked ambient occlusion (`ao`) and
// grain info (`gInfo`: fibre axis, ring seed) for the Filament materials in materials.js.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export let seed = 7;
export function rnd() {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const rr = (a, b) => a + (b - a) * rnd();

const V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3();
/** Matrix from position, Euler rotation (radians) and scale. */
export function M(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz));
}

// ------------------------------------------------------------------ shapes
/** Box, subdivided about every 0.45 m so the baked per-vertex light has points to land on. */
const sub = (v) => Math.min(40, Math.max(1, Math.ceil(v / 0.45)));
export const box = (w, h, d, sw = sub(w), sh = sub(h), sd = sub(d)) => new THREE.BoxGeometry(w, h, d, sw, sh, sd);
/** Box with a rounded edge where it shows (radius ≥ 1 cm); thinner chamfers are not worth their triangles on a phone. */
export const cbox = (w, h, d, r = 0.003, seg = 1) => (r < 0.011 ? box(w, h, d) : new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01)));
/** Round-shape detail for phones: segment counts scaled down, with floors so small parts stay round. */
const DETAIL = 0.6;
const dt = (n, min) => Math.max(min, Math.round(n * DETAIL));
export const cyl = (rt, rb, h, seg = 24, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg === 6 || seg === 4 ? seg : dt(seg, 8), 1, open);
export const sphere = (r, ws = 20, hs = 14, ps = 0, pl = Math.PI * 2, ts = 0, tl = Math.PI) => new THREE.SphereGeometry(r, dt(ws, 6), dt(hs, 4), ps, pl, ts, tl);
export const torus = (R, r, rs = 10, ts = 32, arc = Math.PI * 2) => new THREE.TorusGeometry(R, r, rs <= 4 ? rs : dt(rs, 4), ts === 6 ? 6 : dt(ts, 6), arc);
/** Lathe from [radius, height] pairs. */
export const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), dt(seg, 8));
/** Tube along a Catmull-Rom curve through points. */
export function tube(pts, r, segs = 32, rs = 8, closed = false) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p))), closed, 'centripetal');
  return new THREE.TubeGeometry(c, dt(segs, 4), r, rs, closed);
}
/** Square frustum (a raised panel's field and bevels): w × d footprint, h tall, top inset by `inset`. */
export function frustum(w, h, d, inset) {
  const g = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 1, 4, 1, false);
  g.rotateY(Math.PI / 4);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const top = p.getY(i) > 0;
    const sx = top ? w / 2 - inset : w / 2, sz = top ? d / 2 - inset : d / 2;
    p.setXYZ(i, Math.sign(p.getX(i)) * sx, p.getY(i) * h, Math.sign(p.getZ(i)) * sz);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * Soft box: a finely subdivided box mapped onto a rounded box, then pushed along its normal by `deform(p, n, h)`
 * (pillow bulge, tufting dimples). Normals are recomputed after the push.
 */
export function softBox(w, h, d, r, seg = 12, deform = null) {
  const [sx, sy, sz] = Array.isArray(seg) ? seg : [seg, seg, seg];
  const g = new THREE.BoxGeometry(w, h, d, sx, sy, sz);
  g.deleteAttribute('uv');
  const half = new THREE.Vector3(w / 2, h / 2, d / 2);
  const inner = half.clone().subScalar(r);
  const p = g.attributes.position;
  const v = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(THREE.MathUtils.clamp(v.x, -inner.x, inner.x), THREE.MathUtils.clamp(v.y, -inner.y, inner.y), THREE.MathUtils.clamp(v.z, -inner.z, inner.z));
    n.subVectors(v, c);
    if (n.lengthSq() < 1e-12) n.set(0, 1, 0);
    n.normalize();
    v.copy(c).addScaledVector(n, r);
    if (deform) v.addScaledVector(n, deform(v, n, half));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.deleteAttribute('normal');
  const m = mergeVertices(g, 1e-5);
  m.computeVertexNormals();
  return m;
}

/** A thin flat leaf or petal: an ellipse disc, cupped by `cup` and bent along its length by `bend`. */
export function petal(len, wid, { cup = 0, bend = 0, tip = 1, seg = 10, cols = 6 } = {}) {
  const g = new THREE.PlaneGeometry(1, 1, cols, seg);
  g.deleteAttribute('uv');
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, t = p.getY(i) + 0.5; // u across -1..1, t along 0..1
    const half = Math.sin(Math.PI * Math.pow(t, 0.75 * tip)) * 0.5 * wid;
    const x = u * half, y = t * len;
    const z = cup * (u * u) * half * 2 + bend * t * t * len;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------------ batch
function prep(src) {
  let g = src.index ? src : src.setIndex([...Array(src.attributes.position.count).keys()]);
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}

/** Material keys that share one material (vertex colour carries the difference). */
const ALIAS = { cork: 'matte', cake: 'matte', fill: 'matte', beans: 'matte', soil: 'matte', stem: 'matte', pot: 'matte', paint: 'matte', rugPlain: 'matte', cord: 'matte', coffee: 'bottle', wood: 'bottle' };

/** Collects pieces per material key under a transform stack. */
export class Batch {
  constructor() {
    this.parts = new Map();
    this.stack = [new THREE.Matrix4()];
  }
  get top() { return this.stack[this.stack.length - 1]; }
  push(m) { this.stack.push(this.top.clone().multiply(m)); return this; }
  pop() { this.stack.pop(); return this; }
  /** Runs fn under transform m. */
  at(m, fn) { this.push(m); try { fn(); } finally { this.pop(); } }
  /**
   * opt: { color, ao: number | (worldPos, worldNormal) => number, axis: 0|1|2 (fibre axis), seed, keepUv }
   */
  add(key, geom, m = null, opt = {}) {
    key = ALIAS[key] ?? key;
    const g = prep(geom.clone ? geom.clone() : geom);
    const mat = m ? this.top.clone().multiply(m) : this.top;
    g.applyMatrix4(mat);
    if (!opt.keepUv && g.attributes.uv) g.deleteAttribute('uv');
    const n = g.attributes.position.count;
    const col = new THREE.Color(opt.color ?? '#ffffff');
    const cArr = new Float32Array(n * 3), aoArr = new Float32Array(n), gArr = new Float32Array(n * 2);
    const pos = g.attributes.position, nor = g.attributes.normal;
    const p = new THREE.Vector3(), q = new THREE.Vector3();
    const s = opt.seed ?? rnd() * 40;
    for (let i = 0; i < n; i++) {
      cArr[i * 3] = col.r; cArr[i * 3 + 1] = col.g; cArr[i * 3 + 2] = col.b;
      p.fromBufferAttribute(pos, i); q.fromBufferAttribute(nor, i);
      let a = typeof opt.ao === 'function' ? opt.ao(p, q) : opt.ao ?? defaultAO(p, q);
      aoArr[i] = a;
      gArr[i * 2] = opt.axis ?? 1; gArr[i * 2 + 1] = s;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cArr, 3));
    g.setAttribute('ao', new THREE.BufferAttribute(aoArr, 1));
    g.setAttribute('gInfo', new THREE.BufferAttribute(gArr, 2));
    // two zones, so the sofa corner (east, behind the start view) is frustum-culled as a whole
    g.computeBoundingBox();
    const c = g.boundingBox.getCenter(new THREE.Vector3());
    const zone = c.x > 2.3 && c.z < 2.4 && c.y < 3.3 ? 'E' : 'W';
    const pk = key + '|' + zone;
    if (!this.parts.has(pk)) this.parts.set(pk, []);
    this.parts.get(pk).push(g);
    return g;
  }
  build(materials, group) {
    const meshes = {};
    for (const [pk, list] of this.parts) {
      const [key, zone] = pk.split('|');
      const withUv = list.some((g) => g.attributes.uv);
      if (withUv) for (const g of list) if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      const geo = mergeGeometries(list, false);
      if (!geo) throw new Error('merge failed: ' + key);
      geo.computeBoundingSphere();
      const mat = materials[key];
      if (!mat) throw new Error('no material ' + key);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = pk;
      mesh.castShadow = !mat.userData.noShadow;
      mesh.receiveShadow = !mat.userData.noReceive;
      if (mat.userData.order) mesh.renderOrder = mat.userData.order;
      group.add(mesh);
      meshes[pk] = mesh;
    }
    return meshes;
  }
}

/** Cheap ambient occlusion: darker low down near the floor, into room corners and on faces pointing down. */
export const ROOM = { x: 6, z: 4.5, h: 3.6 };
export function defaultAO(p, n) {
  const floor = 0.62 + 0.38 * THREE.MathUtils.smoothstep(p.y, 0.0, 0.35);
  const dx = ROOM.x - Math.abs(p.x), dz = ROOM.z - Math.abs(p.z);
  const wall = 1 - 0.22 * Math.exp(-Math.min(dx, dz) / 0.3);
  const down = n.y < -0.5 ? 0.7 : 1;
  return floor * wall * down;
}
/** AO for room surfaces (walls, floor, ceiling): corners and edges darken. */
export function roomAO(p) {
  const dx = ROOM.x - Math.abs(p.x), dz = ROOM.z - Math.abs(p.z);
  const dy = Math.min(p.y, ROOM.h - p.y);
  const e = (d) => Math.exp(-Math.max(d, 0) / 0.35);
  return 1 - 0.3 * Math.max(e(dx) * e(dy) * 1.0, e(dz) * e(dy), e(dx) * e(dz), 0.5 * e(dy), 0.5 * e(dx), 0.5 * e(dz));
}

/** Occluders for the light bake: boxes in local space under a transform. */
export function occluder(X, b, min, max) {
  X.occluders.push({ inv: b.top.clone().invert(), m: b.top.clone(), min: new THREE.Vector3(...min), max: new THREE.Vector3(...max) });
}
