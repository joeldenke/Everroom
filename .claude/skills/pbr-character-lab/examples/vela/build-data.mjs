// Runs the SDF generator once at build time and packs every mesh into a compact gzip blob.
import { generate } from './src/gen.js';
import { gzipSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const t0 = performance.now();
const { meshes, eyes, buckleP, mouth } = await generate((m) => process.stderr.write(m + '… '));
process.stderr.write(`\n${(performance.now() - t0).toFixed(0)} ms\n`);
const parts = []; let off = 0;
const put = (ta) => { const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength); const pad = (4 - (off % 4)) % 4; if (pad) { parts.push(Buffer.alloc(pad)); off += pad; } const o = off; parts.push(b); off += b.length; return [o, ta.length]; };
const oct = (x, y, z, bits) => {
  const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let u = x / l, v = y / l;
  if (z < 0) { const ou = u; u = (1 - Math.abs(v)) * Math.sign(ou || 1); v = (1 - Math.abs(ou)) * Math.sign(v || 1); }
  const m = (1 << (bits - 1)) - 1; return [Math.round(u * m), Math.round(v * m)];
};
const manifest = [];
for (const m of meshes) {
  const n = m.positions.length / 3, P = m.positions;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], P[i * 3 + j]); hi[j] = Math.max(hi[j], P[i * 3 + j]); }
  const q = new Uint16Array(n * 3);
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) q[i * 3 + j] = Math.round(((P[i * 3 + j] - lo[j]) / (hi[j] - lo[j] || 1)) * 65535);
  const nq = new Int16Array(n * 2);
  for (let i = 0; i < n; i++) nq.set(oct(m.normals[i * 3], m.normals[i * 3 + 1], m.normals[i * 3 + 2], 16), i * 2);
  const si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4);
  for (let i = 0; i < n * 4; i++) { si[i] = m.skinIndex[i]; sw[i] = Math.round(m.skinWeight[i] * 255); }
  const ao = new Uint8Array(n); for (let i = 0; i < n; i++) ao[i] = Math.round(m.ao[i] * 255);
  const e = { name: m.name, n, lo, hi, groups: m.groups, doubleSided: !!m.doubleSided };
  for (let i = q.length - 1; i >= 3; i--) q[i] = (q[i] - q[i - 3]) & 0xffff;
  e.pos = put(q); e.nrm = put(nq); e.si = put(si); e.sw = put(sw); e.ao = put(ao);
  const di = new Int32Array(m.indices.length); for (let i = 0; i < di.length; i++) di[i] = m.indices[i] - (i ? m.indices[i - 1] : 0);
  e.idx = put(di);
  if (m.colors) { const c = new Uint8Array(n * 3); for (let i = 0; i < n * 3; i++) c[i] = Math.round(Math.min(1, m.colors[i]) * 255); e.col = put(c); }
  if (m.tangents) { const t = new Int8Array(n * 2); for (let i = 0; i < n; i++) t.set(oct(m.tangents[i * 4], m.tangents[i * 4 + 1], m.tangents[i * 4 + 2], 8), i * 2); e.tan = put(t); }
  if (m.uvs) e.uv = put(m.uvs);
  manifest.push(e);
}
const blob = gzipSync(Buffer.concat(parts), { level: 9 });
writeFileSync('data.json', JSON.stringify({ manifest, eyes, buckleP, mouth, size: off }));
writeFileSync('data.bin.gz', blob);
console.log('raw', (off / 1e6).toFixed(2), 'MB gz', (blob.length / 1e6).toFixed(2), 'MB');
