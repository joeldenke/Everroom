// Builds every mesh of Vela as plain arrays: positions, normals, skin weights (SMPL-style LBS), shape blend
// shapes (one per beta), baked ambient occlusion, a joint regressor, and the cape and its spring chains.
import { surfaceNets, adjacency } from './nets.js';
import { lowerBound } from './sdf.js';
import { buildShapes } from './body.js';
import { toDesign, toWorld, seamY, inFaceRegion, inMouthSpan, MOUTH } from './face.js';
import { SMPL, SMPL_PARENT, NS, NB, B, BETAS, jointsFor, radialFor, segmentOf, sub, norm } from './rig.js';

const TRUNK = new Set(['pelvis', 'spine1', 'spine2', 'spine3']);
const CHILDREN = SMPL.map((_, i) => SMPL_PARENT.map((p, j) => (p === i ? j : -1)).filter((j) => j >= 0));

export async function generate(progress = () => {}) {
  const S = buildShapes();
  const tick = async (msg) => { progress(msg); await new Promise((r) => setTimeout(r, 0)); };
  const meshes = [];

  // ---------------- skin weights from the body's own primitives
  const primBone = S.boneOf.map((n) => B[n]);
  const dist = new Float64Array(NS);
  const weightsAt = (x, y, z, out) => {
    dist.fill(1e9);
    let best = 1e9;
    for (let i = 0; i < S.primOf.length; i++) {
      if (lowerBound(S.primOf[i], x, y, z) > best + 0.12) continue;
      const d = S.primOf[i].d(x, y, z);
      if (d < best) best = d;
      if (d < dist[primBone[i]]) dist[primBone[i]] = d;
    }
    let o = 0;
    for (let b = 1; b < NS; b++) if (dist[b] < dist[o]) o = b;
    const cands = [o, SMPL_PARENT[o], ...CHILDREN[o]].filter((b) => b >= 0 && dist[b] < 1e8);
    out.fill(0);
    let sum = 0;
    for (const b of cands) {
      const on = SMPL[o], bn = SMPL[b];
      let sg = 0.012;
      if (TRUNK.has(on) && TRUNK.has(bn)) sg = 0.032;
      else if (on === 'pelvis' || bn === 'pelvis') sg = 0.022;
      else if (/neck|head|collar|spine3/.test(on) && /neck|head|collar|spine3|shoulder/.test(bn)) sg = 0.02;
      const t = (dist[b] - dist[o]) / sg;
      const w = Math.exp(-t * t);
      out[b] = w; sum += w;
    }
    for (const b of cands) out[b] /= sum;
  };

  const denseWeights = (pos, fn = weightsAt) => {
    const n = pos.length / 3;
    const W = new Float32Array(n * NB);
    const tmp = new Float64Array(NS);
    for (let i = 0; i < n; i++) {
      fn(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], tmp, i);
      for (let b = 0; b < NS; b++) W[i * NB + b] = tmp[b];
    }
    return W;
  };
  const smoothWeights = (W, n, indices, iters) => {
    if (!iters) return;
    const { start, nb } = adjacency(n, indices);
    const T = new Float32Array(W.length);
    for (let it = 0; it < iters; it++) {
      for (let i = 0; i < n; i++) {
        const a = start[i], e = start[i + 1];
        for (let b = 0; b < NB; b++) {
          let s = 0;
          for (let k = a; k < e; k++) s += W[nb[k] * NB + b];
          T[i * NB + b] = e > a ? 0.5 * W[i * NB + b] + 0.5 * s / (e - a) : W[i * NB + b];
        }
      }
      W.set(T);
    }
  };
  const top4 = (W, n) => {
    const idx = new Uint16Array(n * 4), wt = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const row = [];
      for (let b = 0; b < NB; b++) if (W[i * NB + b] > 1e-4) row.push([b, W[i * NB + b]]);
      row.sort((a, c) => c[1] - a[1]);
      let s = 0;
      for (let k = 0; k < 4 && k < row.length; k++) s += row[k][1];
      for (let k = 0; k < 4; k++) {
        if (k < row.length) { idx[i * 4 + k] = row[k][0]; wt[i * 4 + k] = row[k][1] / s; }
      }
      if (!row.length) { idx[i * 4] = B.spine3; wt[i * 4] = 1; }
    }
    return { skinIndex: idx, skinWeight: wt };
  };

  const compact = (m, keepTri) => {
    const I = m.indices, keep = [];
    for (let t = 0; t < I.length; t += 3) if (keepTri(I[t], I[t + 1], I[t + 2])) keep.push(I[t], I[t + 1], I[t + 2]);
    const n = m.positions.length / 3;
    const remap = new Int32Array(n).fill(-1);
    let c = 0;
    for (const i of keep) if (remap[i] < 0) remap[i] = c++;
    const P = new Float32Array(c * 3), N = new Float32Array(c * 3);
    for (let i = 0; i < n; i++) if (remap[i] >= 0) {
      const j = remap[i];
      P[j * 3] = m.positions[i * 3]; P[j * 3 + 1] = m.positions[i * 3 + 1]; P[j * 3 + 2] = m.positions[i * 3 + 2];
      N[j * 3] = m.normals[i * 3]; N[j * 3 + 1] = m.normals[i * 3 + 1]; N[j * 3 + 2] = m.normals[i * 3 + 2];
    }
    const Ix = c > 65535 ? new Uint32Array(keep.length) : new Uint16Array(keep.length);
    for (let k = 0; k < keep.length; k++) Ix[k] = remap[keep[k]];
    return { positions: P, normals: N, indices: Ix };
  };

  const add = (name, m, opts = {}) => {
    if (opts.inner) {
      const P = m.positions, n0 = P.length / 3, drop = new Uint8Array(n0);
      for (let i = 0; i < n0; i++) drop[i] = opts.inner(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) ? 1 : 0;
      m = compact(m, (a, b, c) => !(drop[a] && drop[b] && drop[c]));
    }
    const n = m.positions.length / 3;
    const W = opts.weights ? opts.weights(m) : denseWeights(m.positions);
    smoothWeights(W, n, m.indices, opts.smooth ?? 3);
    const entry = { name, ...m, dense: W, ...top4(W, n), ...opts.extra };
    meshes.push(entry);
    return entry;
  };

  const xyz = (f) => (x, y, z) => f(x, y, z);

  // ---------------- body (clipped at the neck; the fine head mesh continues above, the seam sits under the collar)
  await tick('Kropp');
  let body = surfaceNets(xyz((x, y, z) => Math.max(S.bodyD(x, y, z), y - 1.255)), [-0.57, -0.01, -0.17], [0.6, 1.27, 0.2], 0.006);
  const covered = (x, y, z) =>
    S.gloves.l(x, y, z) < -0.002 || S.gloves.r(x, y, z) < -0.002 ||
    S.boots.l.d(x, y, z) < -0.002 || S.boots.r.d(x, y, z) < -0.002 ||
    (y > 0.88 && S.tunicBase(x, y, z) < -0.003 && S.tunicCut(x, y, z) < -0.012) ||
    (S.mantleBase(x, y, z) < -0.003 && S.mantleCut(x, y, z) < -0.012);
  {
    const n = body.positions.length / 3, cov = new Uint8Array(n), P = body.positions;
    for (let i = 0; i < n; i++) cov[i] = covered(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) ? 1 : 0;
    body = compact(body, (a, b, c) => !(cov[a] && cov[b] && cov[c]));
  }
  const bodyE = add('body', body, { smooth: 5 });
  {
    // two material groups: skin and leggings
    const I = bodyE.indices, P = bodyE.positions, W = bodyE.dense;
    const legs = new Set(['l_hip', 'r_hip', 'l_knee', 'r_knee', 'l_ankle', 'r_ankle', 'l_foot', 'r_foot'].map((k) => B[k]));
    const isLeg = (i) => { let s = 0; for (const b of legs) s += W[i * NB + b]; return s > 0.5 || P[i * 3 + 1] < 0.8; };
    const a = [], b = [];
    for (let t = 0; t < I.length; t += 3) {
      const yc = (P[I[t] * 3 + 1] + P[I[t + 1] * 3 + 1] + P[I[t + 2] * 3 + 1]) / 3;
      (yc < 0.86 && isLeg(I[t]) ? b : a).push(I[t], I[t + 1], I[t + 2]);
    }
    const Ix = new (I.constructor)(a.length + b.length);
    Ix.set(a); Ix.set(b, a.length);
    bodyE.indices = Ix;
    bodyE.groups = [{ start: 0, count: a.length, materialIndex: 0 }, { start: a.length, count: b.length, materialIndex: 1 }];
    const col = new Float32Array(P.length);
    for (let i = 0; i < P.length / 3; i++) { const c = S.skinColor(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); col.set(c, i * 3); }
    bodyE.colors = col;
  }

  await tick('Ansikte');
  const head = surfaceNets(xyz((x, y, z) => Math.max(S.headD(x, y, z), 1.225 - y)), [-0.12, 1.215, -0.14], [0.12, 1.565, 0.13], 0.0023);
  const headE = add('head', head, { smooth: 4 });
  {
    const P = headE.positions, col = new Float32Array(P.length);
    for (let i = 0; i < P.length / 3; i++) col.set(S.skinColor(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), i * 3);
    headE.colors = col;
  }
  splitFace(meshes, headE);

  await tick('Kläder');
  const tunicInner = (x, y, z) => S.tunicBase(x, y, z) < -0.0025 && S.tunicCut(x, y, z) < -0.014;
  const mantleInner = (x, y, z) => {
    let b = S.mantleBase(x, y, z);
    if (y > 1.17) b = Math.min(b, S.collarD(x, y, z));
    return b < -0.003 && S.mantleCut(x, y, z) < -0.014;
  };
  add('tunic', surfaceNets(S.tunicD, [-0.36, 0.56, -0.26], [0.36, 1.26, 0.25], 0.0055), { inner: tunicInner, extra: { doubleSided: true } });
  add('tunicTrim', surfaceNets(S.trimD, [-0.36, 0.56, -0.26], [0.36, 1.26, 0.25], 0.0032));
  add('mantle', surfaceNets(S.mantleD, [-0.28, 0.98, -0.2], [0.28, 1.33, 0.2], 0.005), { inner: mantleInner, extra: { doubleSided: true } });
  add('mantleTrim', surfaceNets(S.mantleTrimD, [-0.28, 0.98, -0.2], [0.28, 1.33, 0.2], 0.0038));
  add('belt', surfaceNets(S.beltAll, [-0.17, 0.84, -0.15], [0.17, 0.98, 0.15], 0.004));
  const bp = S.buckleP;
  add('buckle', surfaceNets(S.buckle.d, [bp[0] - 0.03, bp[1] - 0.03, bp[2] - 0.02], [bp[0] + 0.03, bp[1] + 0.03, bp[2] + 0.02], 0.0016));
  await tick('Handskar och stövlar');
  for (const s of ['l', 'r']) {
    const sg = s === 'l' ? 1 : -1;
    const lo = [sg > 0 ? 0.26 : -0.6, 0.6, -0.12], hi = [sg > 0 ? 0.6 : -0.26, 1.0, 0.14];
    add(`glove_${s}`, surfaceNets(S.gloves[s], lo, hi, 0.0035));
    const blo = [0.095 * sg - 0.09, -0.005, -0.1], bhi = [0.095 * sg + 0.09, 0.42, 0.2];
    add(`boot_${s}`, surfaceNets(S.boots[s].d, blo, bhi, 0.0048));
    add(`bootCuff_${s}`, surfaceNets(S.boots[s].cuffBand, blo, bhi, 0.0035));
  }
  add('pauldron', surfaceNets(S.pauldron.d, [0.06, 1.1, -0.12], [0.3, 1.32, 0.1], 0.004));
  add('pauldronRim', surfaceNets(S.pauldron.rim, [0.06, 1.1, -0.12], [0.3, 1.32, 0.1], 0.0032));

  await tick('Hår');
  const ponyJ = [1.45, 1.34, 1.22, 1.1];
  const hairWeights = (m) => {
    const n = m.positions.length / 3, W = new Float32Array(n * NB), P = m.positions;
    const tangents = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
      const hp = S.hairParts(x, y, z);
      const lock = hp.idx >= 0 ? S.locks[hp.idx] : null;
      const yd = hp.q[1];
      if (lock && lock.kind === 'pony' && hp.q[2] < -0.13) {
        const y = yd;
        const b = [B.head, B.pony0, B.pony1, B.pony2];
        const ys = [1.5, ...ponyJ.slice(0, 3)];
        // hat functions along the chain, by height
        let placed = false;
        for (let k = 0; k < 3; k++) {
          if (y <= ys[k] && y >= ys[k + 1]) {
            const t = (ys[k] - y) / (ys[k] - ys[k + 1]);
            W[i * NB + b[k]] = 1 - t; W[i * NB + b[k + 1]] = t; placed = true; break;
          }
        }
        if (!placed) W[i * NB + (y < ys[3] ? B.pony2 : B.head)] = 1;
      } else W[i * NB + B.head] = 1;
      // strand direction: along the lock, or down from the crown on the cap
      let dir;
      if (hp.dir) dir = hp.dir;
      else dir = norm(sub([x, y, z], S.crown));
      const nx = m.normals[i * 3], ny = m.normals[i * 3 + 1], nz = m.normals[i * 3 + 2];
      // tangent across the strands (rough direction of the anisotropic lobe)
      let tx = ny * dir[2] - nz * dir[1], ty = nz * dir[0] - nx * dir[2], tz = nx * dir[1] - ny * dir[0];
      const l = Math.hypot(tx, ty, tz) || 1;
      tangents.set([tx / l, ty / l, tz / l, 1], i * 4);
    }
    m.tangents = tangents;
    return W;
  };
  const hair = surfaceNets(S.hairD, [-0.17, 1.05, -0.28], [0.17, 1.68, 0.17], 0.0034);
  const hairE = add('hair', hair, { weights: hairWeights, smooth: 2 });
  hairE.tangents = hair.tangents;
  const headOnly = () => (m) => { const n = m.positions.length / 3, W = new Float32Array(n * NB); for (let i = 0; i < n; i++) W[i * NB + B.head] = 1; return W; };
  add('lashes', surfaceNets(S.lashD, [-0.078, 1.37, 0.03], [0.078, 1.485, 0.13], 0.001), { weights: headOnly(), smooth: 0 });

  // ---------------- cape: a sheet on two spring chains
  await tick('Mantel');
  const cape = buildCape();
  meshes.push(cape);

  // ---------------- ambient occlusion baked from the union of every surface
  await tick('Ambient occlusion');
  const G = (x, y, z) => {
    let d = S.bodyD(x, y, z);
    if (y > 0.55 && y < 1.3) d = Math.min(d, S.tunicD(x, y, z), S.beltAll(x, y, z));
    if (y > 0.98 && y < 1.34) d = Math.min(d, S.mantleD(x, y, z), S.pauldron.d(x, y, z));
    if (y > 1.07) d = Math.min(d, S.hairD(x, y, z));
    if (y < 0.45) d = Math.min(d, S.boots.l.d(x, y, z), S.boots.r.d(x, y, z), y + 0.0);
    return d;
  };
  const aoGrid = sampleGrid(G, [-0.58, -0.02, -0.28], [0.58, 1.65, 0.24], 0.012);
  for (const m of meshes) m.ao = bakeAO(m, aoGrid);

  const mouthZ = S.faceZ(0, MOUTH.center[1]);
  return { meshes, eyes: S.eyes, buckleP: S.buckleP, mouth: { z: mouthZ } };
}

// ------------------------------------------------------------------ helpers

function sampleGrid(f, min, max, h) {
  const nx = Math.ceil((max[0] - min[0]) / h) + 1, ny = Math.ceil((max[1] - min[1]) / h) + 1, nz = Math.ceil((max[2] - min[2]) / h) + 1;
  const g = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
    g[i + nx * (j + ny * k)] = f(min[0] + i * h, min[1] + j * h, min[2] + k * h);
  return {
    at(x, y, z) {
      const fx = Math.min(nx - 1.001, Math.max(0, (x - min[0]) / h)), fy = Math.min(ny - 1.001, Math.max(0, (y - min[1]) / h)), fz = Math.min(nz - 1.001, Math.max(0, (z - min[2]) / h));
      const i = fx | 0, j = fy | 0, k = fz | 0, u = fx - i, v = fy - j, w = fz - k;
      const s = (a, b, c) => g[(i + a) + nx * ((j + b) + ny * (k + c))];
      return (((s(0, 0, 0) * (1 - u) + s(1, 0, 0) * u) * (1 - v) + (s(0, 1, 0) * (1 - u) + s(1, 1, 0) * u) * v) * (1 - w) +
        ((s(0, 0, 1) * (1 - u) + s(1, 0, 1) * u) * (1 - v) + (s(0, 1, 1) * (1 - u) + s(1, 1, 1) * u) * v) * w);
    },
  };
}

function bakeAO(m, grid) {
  const n = m.positions.length / 3, ao = new Float32Array(n), P = m.positions, N = m.normals;
  for (let i = 0; i < n; i++) {
    let occ = 0, sca = 1;
    const d0 = grid.at(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
    for (let s = 1; s <= 5; s++) {
      const h = 0.008 + 0.014 * s;
      const d = grid.at(P[i * 3] + N[i * 3] * h, P[i * 3 + 1] + N[i * 3 + 1] * h, P[i * 3 + 2] + N[i * 3 + 2] * h) - d0;
      occ += Math.max(0, h - d) * sca;
      sca *= 0.8;
    }
    ao[i] = Math.min(1, Math.max(0.15, 1 - 3.2 * occ));
  }
  return ao;
}

function rotTo(a, b) {
  // rotation matrix taking unit a to unit b (Rodrigues)
  const c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const k = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const s = Math.hypot(k[0], k[1], k[2]);
  if (s < 1e-9) return (p) => p;
  const kx = k[0] / s, ky = k[1] / s, kz = k[2] / s;
  return (p) => {
    const d = kx * p[0] + ky * p[1] + kz * p[2];
    const cx = ky * p[2] - kz * p[1], cy = kz * p[0] - kx * p[2], cz = kx * p[1] - ky * p[0];
    return [p[0] * c + cx * s + kx * d * (1 - c), p[1] * c + cy * s + ky * d * (1 - c), p[2] * c + cz * s + kz * d * (1 - c)];
  };
}

/** The per-vertex displacement for one unit of a beta: each vertex rides its bones' segments from J0 to J1. */
function shapeDelta(m, J0, J1, beta) {
  const n = m.positions.length / 3, P = m.positions, out = new Float32Array(n * 3);
  const segs = SMPL.map((name) => {
    const [A0, E0] = segmentOf(J0, name), [A1, E1] = segmentOf(J1, name);
    const u0 = sub(E0, A0), u1 = sub(E1, A1);
    const L0 = Math.hypot(...u0), L1 = Math.hypot(...u1);
    return { name, A0, A1, u0, u1, L0, L1, R: rotTo(norm(u0), norm(u1)), rad: radialFor(name, beta), trunk: TRUNK.has(name) };
  });
  const shapeBone = (b) => (b < NS ? b : b <= B.capeR2 ? B.spine3 : B.head);
  for (let i = 0; i < n; i++) {
    const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
    let qx = 0, qy = 0, qz = 0;
    for (let k = 0; k < 4; k++) {
      const w = m.skinWeight[i * 4 + k];
      if (!w) continue;
      const sgm = segs[shapeBone(m.skinIndex[i * 4 + k])];
      let q;
      const rel = sub(p, sgm.A0);
      if (sgm.name === 'head') {
        const r = sgm.R(rel);
        q = [sgm.A1[0] + r[0] * sgm.rad[0], sgm.A1[1] + r[1] * sgm.rad[0], sgm.A1[2] + r[2] * sgm.rad[0]];
      } else {
        const t = (rel[0] * sgm.u0[0] + rel[1] * sgm.u0[1] + rel[2] * sgm.u0[2]) / (sgm.L0 * sgm.L0);
        let r = sgm.R([rel[0] - sgm.u0[0] * t, rel[1] - sgm.u0[1] * t, rel[2] - sgm.u0[2] * t]);
        r = sgm.trunk ? [r[0] * sgm.rad[0], r[1], r[2] * sgm.rad[1]] : [r[0] * sgm.rad[0], r[1] * sgm.rad[0], r[2] * sgm.rad[0]];
        q = [sgm.A1[0] + sgm.u1[0] * t + r[0], sgm.A1[1] + sgm.u1[1] * t + r[1], sgm.A1[2] + sgm.u1[2] * t + r[2]];
      }
      qx += w * q[0]; qy += w * q[1]; qz += w * q[2];
    }
    out[i * 3] = qx - p[0]; out[i * 3 + 1] = qy - p[1]; out[i * 3 + 2] = qz - p[2];
  }
  return out;
}

/** SMPL's J = J_reg · V: each joint is the mean of a ring of nearby vertices owned by the joint's bones. */
function buildRegressor(ms, J0) {
  return SMPL.map((name, j) => {
    const near = new Set([j, SMPL_PARENT[j], ...CHILDREN[j]].filter((b) => b >= 0));
    const c = J0[name];
    const R = TRUNK.has(name) ? 0.12 : name === 'head' ? 0.07 : 0.06;
    const rows = [];
    ms.forEach((m, mi) => {
      const P = m.positions, n = P.length / 3;
      for (let i = 0; i < n; i++) {
        const d = Math.hypot(P[i * 3] - c[0], P[i * 3 + 1] - c[1], P[i * 3 + 2] - c[2]);
        if (d < R && near.has(m.skinIndex[i * 4])) rows.push([mi, i]);
      }
    });
    return rows;
  });
}
function regress(rows, ms, k) {
  if (!rows.length) return [0, 0, 0];
  let x = 0, y = 0, z = 0;
  for (const [mi, i] of rows) { const D = ms[mi].morphs[k]; x += D[i * 3]; y += D[i * 3 + 1]; z += D[i * 3 + 2]; }
  return [x / rows.length, y / rows.length, z / rows.length];
}

function buildCape() {
  const NU = 16, NV = 30;
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= NV; j++) {
    const vv = j / NV;
    for (let i = 0; i <= NU; i++) {
      const u = i / NU, s = 2 * u - 1;
      const half = 0.12 + 0.2 * Math.pow(vv, 0.9);
      const x = s * half;
      const tip = 0.09 * (1 - Math.abs(s)) * vv;
      const y = 1.215 - 0.9 * vv - tip;
      const z = -0.128 + 0.05 * s * s * (1 - 0.6 * vv) - 0.17 * vv - 0.014 * Math.sin(u * Math.PI * 5) * vv;
      pos.push(x, y, z);
      uv.push(u, 1 - vv);
    }
  }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
    const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const n = pos.length / 3;
  const skinIndex = new Uint16Array(n * 4), skinWeight = new Float32Array(n * 4);
  const chainY = [1.2, 0.9, 0.6, 0.3];
  for (let k = 0; k < n; k++) {
    const u = uv[k * 2], y = pos[k * 3 + 1];
    const wl = 1 - u, wr = u;
    let seg = 0;
    while (seg < 2 && y < chainY[seg + 1]) seg++;
    const t = Math.min(1, Math.max(0, (chainY[seg] - y) / (chainY[seg] - chainY[seg + 1])));
    const L = [B.capeL0 + seg, B.capeL0 + Math.min(seg + 1, 2)], R = [B.capeR0 + seg, B.capeR0 + Math.min(seg + 1, 2)];
    const tt = seg === 2 ? 0 : t;
    skinIndex.set([L[0], L[1], R[0], R[1]], k * 4);
    skinWeight.set([wl * (1 - tt), wl * tt, wr * (1 - tt), wr * tt], k * 4);
  }
  const positions = new Float32Array(pos);
  // normals from the grid (facing back, away from the body)
  const normals = new Float32Array(n * 3);
  const I = idx;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    const ux = positions[b] - positions[a], uy = positions[b + 1] - positions[a + 1], uz = positions[b + 2] - positions[a + 2];
    const vx = positions[c] - positions[a], vy = positions[c + 1] - positions[a + 1], vz = positions[c + 2] - positions[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const q of [a, b, c]) { normals[q] += nx; normals[q + 1] += ny; normals[q + 2] += nz; }
  }
  for (let k = 0; k < n; k++) {
    const l = Math.hypot(normals[k * 3], normals[k * 3 + 1], normals[k * 3 + 2]) || 1;
    normals[k * 3] /= l; normals[k * 3 + 1] /= l; normals[k * 3 + 2] /= l;
  }
  return { name: 'cape', positions, normals, indices: new Uint16Array(idx), uvs: new Float32Array(uv), skinIndex, skinWeight };
}

/**
 * Splits the head into 'head' and 'face' (the part expressions move, so only it carries their morph targets) and cuts
 * the lips apart along the mouth seam: triangles that cross it between the corners go, and the vertices on the cut are
 * snapped onto the seam, a hair above or below it, so the lips meet in a clean line.
 */
function splitFace(meshes, headE) {
  const P = headE.positions, n = P.length / 3, I = headE.indices;
  const D = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) D.set(toDesign(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), i * 3);
  const inF = new Uint8Array(n), up = new Uint8Array(n), cut = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    inF[i] = inFaceRegion(D[i * 3], D[i * 3 + 1], D[i * 3 + 2]) ? 1 : 0;
    up[i] = D[i * 3 + 1] >= seamY(D[i * 3]) ? 1 : 0;
  }
  const faceT = [], headT = [];
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], c = I[t + 2];
    const cx = (D[a * 3] + D[b * 3] + D[c * 3]) / 3, cz = (D[a * 3 + 2] + D[b * 3 + 2] + D[c * 3 + 2]) / 3;
    if (inMouthSpan(cx, cz) && !(up[a] === up[b] && up[b] === up[c])) { cut[a] = cut[b] = cut[c] = 1; continue; }
    (inF[a] || inF[b] || inF[c] ? faceT : headT).push(a, b, c);
  }
  for (let i = 0; i < n; i++) {
    if (!cut[i] || Math.abs(D[i * 3]) > MOUTH.w) continue;
    const y = seamY(D[i * 3]) + (up[i] ? 0.0002 : -0.0002);
    P.set(toWorld([D[i * 3], y, D[i * 3 + 2]]), i * 3);
  }
  const pick = (name, tris) => {
    const map = new Int32Array(n).fill(-1), order = [];
    for (const v of tris) if (map[v] < 0) { map[v] = order.length; order.push(v); }
    const m = order.length, take = (A, k) => { const out = new A.constructor(m * k); order.forEach((v, j) => { for (let q = 0; q < k; q++) out[j * k + q] = A[v * k + q]; }); return out; };
    return {
      name, positions: take(headE.positions, 3), normals: take(headE.normals, 3), colors: take(headE.colors, 3),
      dense: take(headE.dense, NB), skinIndex: take(headE.skinIndex, 4), skinWeight: take(headE.skinWeight, 4),
      indices: m > 65535 ? Uint32Array.from(tris, (v) => map[v]) : Uint16Array.from(tris, (v) => map[v]),
    };
  };
  meshes.splice(meshes.indexOf(headE), 1, pick('head', headT), pick('face', faceT));
}

/** Shape blend shapes (one per beta, SMPL's B_S) and the joint offsets the regressor reads from them. */
export function deriveShape(meshes) {
  const J0 = jointsFor([0, 0, 0, 0, 0, 0]);
  const Jk = BETAS.map((_, k) => jointsFor(BETAS.map((__, j) => (j === k ? 1 : 0))));
  for (const m of meshes) m.morphs = Jk.map((J1, k) => shapeDelta(m, J0, J1, BETAS.map((__, j) => (j === k ? 1 : 0))));
  const bodyE = meshes.find((m) => m.name === 'body'), headE = meshes.find((m) => m.name === 'head');
  const regressor = buildRegressor([bodyE, headE], J0);
  const dJ = Jk.map((_, k) => SMPL.map((name, j) => regress(regressor[j], [bodyE, headE], k)));
  const extraNames = ['capeL0', 'capeL1', 'capeL2', 'capeL3', 'capeR0', 'capeR1', 'capeR2', 'capeR3', 'pony0', 'pony1', 'pony2', 'pony3'];
  const dExtra = Jk.map((J1) => Object.fromEntries(extraNames.map((n) => [n, sub(J1[n], J0[n])])));
  const regressorSize = regressor.map((r) => r.length);
  return { J0, dJ, dExtra, regressorSize };
}
