// Signed distance primitives and operators (meters). Every primitive is an object with
// d(x,y,z) so shapes can be listed per bone and evaluated one by one.

export function smin(a, b, k) {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
export function smax(a, b, k) {
  return -smin(-a, -b, k);
}

const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);

export function sphere(c, r) {
  return { d: (x, y, z) => len3(x - c[0], y - c[1], z - c[2]) - r, kind: 'sphere', c, r, bs: [c[0], c[1], c[2], r] };
}

/** Round cone (iq): from a with radius r1 to b with radius r2. Also returns the axis parameter. */
export function cone(a, b, r1, r2 = r1) {
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  const L = Math.sqrt(l2);
  const dir = [bax / L, bay / L, baz / L];
  return {
    kind: 'cone', a, b, r1, r2, dir,
    bs: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, L / 2 + Math.max(r1, r2)],
    d(x, y, z) {
      const pax = x - a[0], pay = y - a[1], paz = z - a[2];
      const yv = pax * bax + pay * bay + paz * baz;
      const zv = yv - l2;
      const cx = pax * l2 - bax * yv, cy = pay * l2 - bay * yv, cz = paz * l2 - baz * yv;
      const x2 = cx * cx + cy * cy + cz * cz;
      const y2 = yv * yv * l2;
      const z2 = zv * zv * l2;
      const k = Math.sign(rr) * rr * rr * x2;
      if (Math.sign(zv) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
      if (Math.sign(yv) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
      return (Math.sqrt(x2 * a2 * il2) + yv * rr) * il2 - r1;
    },
  };
}

/**
 * Ellipsoid with radii r, centre c and an optional orthonormal basis (three axis vectors).
 * iq's bound: k0*(k0-1)/k1.
 */
export function ellipsoid(c, r, basis) {
  const [ax, ay, az] = basis ?? [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  return {
    kind: 'ellipsoid', c, r, basis: [ax, ay, az], bs: [c[0], c[1], c[2], Math.max(r[0], r[1], r[2])],
    d(x, y, z) {
      const px = x - c[0], py = y - c[1], pz = z - c[2];
      const u = (px * ax[0] + py * ax[1] + pz * ax[2]);
      const v = (px * ay[0] + py * ay[1] + pz * ay[2]);
      const w = (px * az[0] + py * az[1] + pz * az[2]);
      const k0 = len3(u / r[0], v / r[1], w / r[2]);
      const k1 = len3(u / (r[0] * r[0]), v / (r[1] * r[1]), w / (r[2] * r[2]));
      if (k1 < 1e-9) return -Math.min(r[0], r[1], r[2]);
      return (k0 * (k0 - 1)) / k1;
    },
  };
}

/** Rounded box with half extents h, rounding rr, centre c and optional basis. */
export function box(c, h, rr, basis) {
  const [ax, ay, az] = basis ?? [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  return {
    kind: 'box', c, bs: [c[0], c[1], c[2], len3(h[0], h[1], h[2])],
    d(x, y, z) {
      const px = x - c[0], py = y - c[1], pz = z - c[2];
      const u = Math.abs(px * ax[0] + py * ax[1] + pz * ax[2]) - h[0] + rr;
      const v = Math.abs(px * ay[0] + py * ay[1] + pz * ay[2]) - h[1] + rr;
      const w = Math.abs(px * az[0] + py * az[1] + pz * az[2]) - h[2] + rr;
      const o = len3(Math.max(u, 0), Math.max(v, 0), Math.max(w, 0));
      return o + Math.min(Math.max(u, v, w), 0) - rr;
    },
  };
}

/** Torus around axis `n` through c. */
export function torus(c, n, R, r) {
  return {
    kind: 'torus', bs: [c[0], c[1], c[2], R + r],
    d(x, y, z) {
      const px = x - c[0], py = y - c[1], pz = z - c[2];
      const h = px * n[0] + py * n[1] + pz * n[2];
      const qx = px - h * n[0], qy = py - h * n[1], qz = pz - h * n[2];
      const q = len3(qx, qy, qz) - R;
      return Math.sqrt(q * q + h * h) - r;
    },
  };
}

/** A tube along a polyline of points with per-point radii (chained round cones, smooth union k). */
export function tube(points, radii, k = 0) {
  const segs = [];
  for (let i = 0; i < points.length - 1; i++) segs.push(cone(points[i], points[i + 1], radii[i], radii[i + 1]));
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  let rmax = 0;
  points.forEach((p, i) => { for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], p[j]); hi[j] = Math.max(hi[j], p[j]); } rmax = Math.max(rmax, radii[i]); });
  const bs = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2, len3(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 + rmax];
  return {
    kind: 'tube', segs, bs,
    d(x, y, z) {
      let d = 1e9;
      for (const s of segs) {
        const b = s.bs;
        if (len3(x - b[0], y - b[1], z - b[2]) - b[3] > d + k) continue;
        d = smin(d, s.d(x, y, z), k);
      }
      return d;
    },
    /** Direction of the nearest segment (for hair tangents). */
    dir(x, y, z) {
      let best = 1e9, dir = segs[0].dir;
      for (const s of segs) {
        const d = s.d(x, y, z);
        if (d < best) { best = d; dir = s.dir; }
      }
      return dir;
    },
  };
}

/** Quadratic bezier sampled to n points (for locks of hair, lash lines, brows). */
export function bezier(p0, p1, p2, n) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = 1 - t;
    pts.push([
      s * s * p0[0] + 2 * s * t * p1[0] + t * t * p2[0],
      s * s * p0[1] + 2 * s * t * p1[1] + t * t * p2[1],
      s * s * p0[2] + 2 * s * t * p1[2] + t * t * p2[2],
    ]);
  }
  return pts;
}
export function bezier3(p0, p1, p2, p3, n) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = 1 - t;
    const a = s * s * s, b = 3 * s * s * t, c = 3 * s * t * t, d = t * t * t;
    pts.push([0, 1, 2].map((j) => a * p0[j] + b * p1[j] + c * p2[j] + d * p3[j]));
  }
  return pts;
}

// vector helpers
export const v = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]),
  norm: (a) => { const l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
};

/** Orthonormal basis whose second axis (y) is `dir` and first axis is as close as possible to `hint`. */
export function basisY(dir, hint = [1, 0, 0]) {
  const y = v.norm(dir);
  let x = v.sub(hint, v.mul(y, v.dot(hint, y)));
  if (v.len(x) < 1e-4) x = v.cross(y, [0, 0, 1]);
  x = v.norm(x);
  const z = v.cross(x, y);
  return [x, y, z];
}

/** Lower bound of a primitive's distance from its bounding sphere. */
export function lowerBound(p, x, y, z) {
  const b = p.bs;
  if (!b) return -1e9;
  return len3(x - b[0], y - b[1], z - b[2]) - b[3];
}

/** Smooth union of a list of primitives (or {d, bs} objects), skipping the ones too far to matter. */
export function U(list, k) {
  return (x, y, z, start = 1e9) => {
    let d = start;
    for (const p of list) {
      if (lowerBound(p, x, y, z) > d + k) continue;
      d = smin(d, p.d(x, y, z), k);
    }
    return d;
  };
}
