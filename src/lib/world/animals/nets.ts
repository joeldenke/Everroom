// Narrow-band surface nets (after the vela lab): turns a distance function (negative inside) into a smooth
// triangle mesh in a box at cell size h. A coarse pass (4h) finds the cells near the surface, so the fine pass
// only evaluates a thin shell; each vertex is then pulled onto the surface and given the field's gradient as normal.

export type Field = (x: number, y: number, z: number) => number;

export interface NetMesh {
	readonly positions: Float32Array;
	readonly normals: Float32Array;
	readonly indices: Uint32Array;
}

type Box = readonly [number, number, number];

const EDGES: readonly (readonly [number, number])[] = [
	[0, 1],
	[2, 3],
	[4, 5],
	[6, 7],
	[0, 2],
	[1, 3],
	[4, 6],
	[5, 7],
	[0, 4],
	[1, 5],
	[2, 6],
	[3, 7],
];
const C = 4;

export function surfaceNets(f: Field, min: Box, max: Box, h: number): NetMesh {
	const nx = Math.ceil((max[0] - min[0]) / h) + 1;
	const ny = Math.ceil((max[1] - min[1]) / h) + 1;
	const nz = Math.ceil((max[2] - min[2]) / h) + 1;
	const cx = Math.ceil((nx - 1) / C);
	const cy = Math.ceil((ny - 1) / C);
	const cz = Math.ceil((nz - 1) / C);

	const coarse = new Float32Array((cx + 1) * (cy + 1) * (cz + 1));
	for (let k = 0; k <= cz; k++)
		for (let j = 0; j <= cy; j++)
			for (let i = 0; i <= cx; i++)
				coarse[i + (cx + 1) * (j + (cy + 1) * k)] = f(
					min[0] + i * C * h,
					min[1] + j * C * h,
					min[2] + k * C * h,
				);
	const band = C * h * 1.75 * 1.4;
	const active = new Uint8Array(cx * cy * cz);
	for (let k = 0; k < cz; k++)
		for (let j = 0; j < cy; j++)
			for (let i = 0; i < cx; i++) {
				let lo = Infinity;
				for (let c = 0; c < 8; c++) {
					const v = coarse[i + (c & 1) + (cx + 1) * (j + ((c >> 1) & 1) + (cy + 1) * (k + ((c >> 2) & 1)))];
					lo = Math.min(lo, Math.abs(v));
				}
				if (lo < band) active[i + cx * (j + cy * k)] = 1;
			}

	const N = nx * ny * nz;
	const grid = new Float32Array(N).fill(NaN);
	const sample = (i: number, j: number, k: number): number => {
		const at = i + nx * (j + ny * k);
		let v = grid[at];
		if (Number.isNaN(v)) {
			v = f(min[0] + i * h, min[1] + j * h, min[2] + k * h);
			grid[at] = v;
		}
		return v;
	};
	const vid = new Int32Array(N).fill(-1);
	const pos: number[] = [];
	const cells: number[] = [];
	const corner = new Float32Array(8);
	for (let K = 0; K < cz; K++)
		for (let J = 0; J < cy; J++)
			for (let I = 0; I < cx; I++) {
				if (!active[I + cx * (J + cy * K)]) continue;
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
							let sx = 0;
							let sy = 0;
							let sz = 0;
							let n = 0;
							for (const [a, b] of EDGES) {
								const va = corner[a];
								const vb = corner[b];
								if (va < 0 === vb < 0) continue;
								const t = va / (va - vb);
								sx += (a & 1) + ((b & 1) - (a & 1)) * t;
								sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
								sz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t;
								n++;
							}
							const cell = i + nx * (j + ny * k);
							vid[cell] = pos.length / 3;
							pos.push(min[0] + (i + sx / n) * h, min[1] + (j + sy / n) * h, min[2] + (k + sz / n) * h);
							cells.push(cell);
						}
			}

	// quads: each vertex cell's three edges from its corner (i, j, k) towards +x, +y and +z
	const idx: number[] = [];
	const quad = (a: number, b: number, c: number, d: number): void => {
		if (dist2(pos, a, c) < dist2(pos, b, d)) idx.push(a, c, b, a, d, c);
		else idx.push(a, d, b, b, d, c);
	};
	const sxy = nx * ny;
	for (const cell of cells) {
		const i = cell % nx;
		const j = Math.floor(cell / nx) % ny;
		const k = Math.floor(cell / sxy);
		const inside = grid[cell] < 0;
		const face = (other: number, a: number, b: number, c: number, d: number, flip: boolean): void => {
			if (inside === grid[other] < 0 || Number.isNaN(grid[other])) return;
			if (a < 0 || b < 0 || c < 0 || d < 0) return;
			if (inside !== flip) quad(a, d, c, b);
			else quad(a, b, c, d);
		};
		if (j > 0 && k > 0) face(cell + 1, vid[cell], vid[cell - nx], vid[cell - nx - sxy], vid[cell - sxy], false);
		if (i > 0 && k > 0) face(cell + nx, vid[cell], vid[cell - 1], vid[cell - 1 - sxy], vid[cell - sxy], true);
		if (i > 0 && j > 0) face(cell + sxy, vid[cell], vid[cell - 1], vid[cell - 1 - nx], vid[cell - nx], false);
	}

	const positions = new Float32Array(pos);
	const normals = new Float32Array(positions.length);
	const e = h * 0.5;
	for (let p = 0; p < positions.length; p += 3) {
		let x = positions[p];
		let y = positions[p + 1];
		let z = positions[p + 2];
		const g = (): [number, number, number] => {
			const gx = f(x + e, y, z) - f(x - e, y, z);
			const gy = f(x, y + e, z) - f(x, y - e, z);
			const gz = f(x, y, z + e) - f(x, y, z - e);
			const l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
			return [gx / l, gy / l, gz / l];
		};
		// one step onto the surface along the gradient, which then serves as the normal (one gradient per vertex)
		const [gx, gy, gz] = g();
		const step = Math.max(-h, Math.min(h, f(x, y, z)));
		x -= gx * step;
		y -= gy * step;
		z -= gz * step;
		positions.set([x, y, z], p);
		normals.set([gx, gy, gz], p);
	}
	return { positions, normals, indices: new Uint32Array(idx) };
}

function dist2(P: readonly number[], a: number, b: number): number {
	const x = P[a * 3] - P[b * 3];
	const y = P[a * 3 + 1] - P[b * 3 + 1];
	const z = P[a * 3 + 2] - P[b * 3 + 2];
	return x * x + y * y + z * z;
}
