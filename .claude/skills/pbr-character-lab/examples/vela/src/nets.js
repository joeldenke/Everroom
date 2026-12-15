// Narrow-band surface nets: polygonises f(x,y,z) (negative inside) in a box at cell size h.
// A coarse pass (4h) finds the cells near the surface so the fine pass only evaluates a thin shell.

export function surfaceNets(f, min, max, h, { project = 1 } = {}) {
  const nx = Math.ceil((max[0] - min[0]) / h) + 1;
  const ny = Math.ceil((max[1] - min[1]) / h) + 1;
  const nz = Math.ceil((max[2] - min[2]) / h) + 1;
  const C = 4;
  const cx = Math.ceil((nx - 1) / C), cy = Math.ceil((ny - 1) / C), cz = Math.ceil((nz - 1) / C);
  // coarse samples at coarse nodes
  const coarse = new Float32Array((cx + 1) * (cy + 1) * (cz + 1));
  for (let k = 0; k <= cz; k++)
    for (let j = 0; j <= cy; j++)
      for (let i = 0; i <= cx; i++)
        coarse[i + (cx + 1) * (j + (cy + 1) * k)] = f(min[0] + i * C * h, min[1] + j * C * h, min[2] + k * C * h);
  const band = C * h * 1.75 * 1.4;
  const activeCoarse = new Uint8Array(cx * cy * cz);
  for (let k = 0; k < cz; k++)
    for (let j = 0; j < cy; j++)
      for (let i = 0; i < cx; i++) {
        let lo = 1e9;
        for (let c = 0; c < 8; c++) {
          const v = coarse[(i + (c & 1)) + (cx + 1) * ((j + ((c >> 1) & 1)) + (cy + 1) * (k + ((c >> 2) & 1)))];
          if (Math.abs(v) < lo) lo = Math.abs(v);
        }
        if (lo < band) activeCoarse[i + cx * (j + cy * k)] = 1;
      }

  const N = nx * ny * nz;
  const grid = new Float32Array(N).fill(NaN);
  const sample = (i, j, k) => {
    const idx = i + nx * (j + ny * k);
    let v = grid[idx];
    if (v !== v) { v = f(min[0] + i * h, min[1] + j * h, min[2] + k * h); grid[idx] = v; }
    return v;
  };
  const vid = new Int32Array(N).fill(-1);
  const pos = [];
  const cells = []; // cell index per vertex
  const corner = new Float32Array(8);
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let K = 0; K < cz; K++)
    for (let J = 0; J < cy; J++)
      for (let I = 0; I < cx; I++) {
        if (!activeCoarse[I + cx * (J + cy * K)]) continue;
        for (let k = K * C; k < Math.min((K + 1) * C, nz - 1); k++)
          for (let j = J * C; j < Math.min((J + 1) * C, ny - 1); j++)
            for (let i = I * C; i < Math.min((I + 1) * C, nx - 1); i++) {
              let mask = 0;
              for (let c = 0; c < 8; c++) {
                const v = sample(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1));
                corner[c] = v;
                if (v < 0) mask |= 1 << c;
              }
              if (mask === 0 || mask === 255) continue;
              let sx = 0, sy = 0, sz = 0, n = 0;
              for (const [a, b] of EDGES) {
                const va = corner[a], vb = corner[b];
                if ((va < 0) === (vb < 0)) continue;
                const t = va / (va - vb);
                sx += (a & 1) + (((b & 1) - (a & 1)) * t);
                sy += ((a >> 1) & 1) + ((((b >> 1) & 1) - ((a >> 1) & 1)) * t);
                sz += ((a >> 2) & 1) + ((((b >> 2) & 1) - ((a >> 2) & 1)) * t);
                n++;
              }
              vid[i + nx * (j + ny * k)] = pos.length / 3;
              pos.push(min[0] + (i + sx / n) * h, min[1] + (j + sy / n) * h, min[2] + (k + sz / n) * h);
              cells.push(i + nx * (j + ny * k));
            }
      }

  // quads: for each vertex cell, its three edges from corner 0 (i,j,k) toward +x,+y,+z
  const idx = [];
  const P = pos;
  const quad = (a, b, c, d) => {
    // split along the shorter diagonal
    const d1 = dist2(P, a, c), d2 = dist2(P, b, d);
    if (d1 < d2) idx.push(a, c, b, a, d, c);
    else idx.push(a, d, b, b, d, c);
  };
  for (let n = 0; n < cells.length; n++) {
    const cell = cells[n];
    const i = cell % nx, j = Math.floor(cell / nx) % ny, k = Math.floor(cell / (nx * ny));
    const v0 = grid[cell];
    // edge +x from (i,j,k): shared by cells (i,j,k),(i,j-1,k),(i,j-1,k-1),(i,j,k-1)
    if (j > 0 && k > 0) {
      const v1 = grid[cell + 1];
      if ((v0 < 0) !== (v1 < 0)) {
        const a = vid[cell], b = vid[cell - nx], c = vid[cell - nx - nx * ny], d = vid[cell - nx * ny];
        if (a >= 0 && b >= 0 && c >= 0 && d >= 0) { if (v0 < 0) quad(a, d, c, b); else quad(a, b, c, d); }
      }
    }
    if (i > 0 && k > 0) {
      const v1 = grid[cell + nx];
      if ((v0 < 0) !== (v1 < 0)) {
        const a = vid[cell], b = vid[cell - 1], c = vid[cell - 1 - nx * ny], d = vid[cell - nx * ny];
        if (a >= 0 && b >= 0 && c >= 0 && d >= 0) { if (v0 < 0) quad(a, b, c, d); else quad(a, d, c, b); }
      }
    }
    if (i > 0 && j > 0) {
      const v1 = grid[cell + nx * ny];
      if ((v0 < 0) !== (v1 < 0)) {
        const a = vid[cell], b = vid[cell - 1], c = vid[cell - 1 - nx], d = vid[cell - nx];
        if (a >= 0 && b >= 0 && c >= 0 && d >= 0) { if (v0 < 0) quad(a, d, c, b); else quad(a, b, c, d); }
      }
    }
  }

  const positions = new Float32Array(pos);
  const normals = new Float32Array(positions.length);
  const e = h * 0.5;
  for (let p = 0; p < positions.length; p += 3) {
    let x = positions[p], y = positions[p + 1], z = positions[p + 2];
    let gx = 0, gy = 0, gz = 0;
    for (let it = 0; it <= project; it++) {
      const d = f(x, y, z);
      gx = f(x + e, y, z) - f(x - e, y, z);
      gy = f(x, y + e, z) - f(x, y - e, z);
      gz = f(x, y, z + e) - f(x, y, z - e);
      const gl = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
      gx /= gl; gy /= gl; gz /= gl;
      if (it < project) {
        const step = Math.max(-h, Math.min(h, d));
        x -= gx * step; y -= gy * step; z -= gz * step;
      }
    }
    positions[p] = x; positions[p + 1] = y; positions[p + 2] = z;
    normals[p] = gx; normals[p + 1] = gy; normals[p + 2] = gz;
  }
  const IndexArray = positions.length / 3 > 65535 ? Uint32Array : Uint16Array;
  return { positions, normals, indices: new IndexArray(idx) };
}

function dist2(P, a, b) {
  const x = P[a * 3] - P[b * 3], y = P[a * 3 + 1] - P[b * 3 + 1], z = P[a * 3 + 2] - P[b * 3 + 2];
  return x * x + y * y + z * z;
}

/** Vertex adjacency (CSR) from triangle indices. */
export function adjacency(nv, indices) {
  const deg = new Uint32Array(nv);
  for (let t = 0; t < indices.length; t += 3) {
    deg[indices[t]] += 2; deg[indices[t + 1]] += 2; deg[indices[t + 2]] += 2;
  }
  const start = new Uint32Array(nv + 1);
  for (let i = 0; i < nv; i++) start[i + 1] = start[i] + deg[i];
  const fill = start.slice(0, nv);
  const nb = new Uint32Array(start[nv]);
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t], b = indices[t + 1], c = indices[t + 2];
    nb[fill[a]++] = b; nb[fill[a]++] = c;
    nb[fill[b]++] = a; nb[fill[b]++] = c;
    nb[fill[c]++] = a; nb[fill[c]++] = b;
  }
  return { start, nb };
}
