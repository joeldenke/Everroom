// Signed distance shapes in metres, after the vela lab (`.claude/skills/pbr-character-lab`): each primitive knows
// its distance and a bounding sphere, so a union can skip the ones too far away to matter.

export type Vec3 = readonly [number, number, number];

export interface Shape {
	/** Signed distance: negative inside. */
	d(x: number, y: number, z: number): number;
	/** Bounding sphere: centre and radius. */
	readonly bs: readonly [number, number, number, number];
}

const len3 = (x: number, y: number, z: number): number => Math.sqrt(x * x + y * y + z * z);

export function smin(a: number, b: number, k: number): number {
	if (k <= 0) return Math.min(a, b);
	const h = Math.max(k - Math.abs(a - b), 0) / k;
	return Math.min(a, b) - h * h * k * 0.25;
}

export function smax(a: number, b: number, k: number): number {
	return -smin(-a, -b, k);
}

export function sphere(c: Vec3, r: number): Shape {
	return { d: (x, y, z) => len3(x - c[0], y - c[1], z - c[2]) - r, bs: [c[0], c[1], c[2], r] };
}

/** Round cone (Inigo Quilez): from a with radius r1 to b with radius r2. */
export function cone(a: Vec3, b: Vec3, r1: number, r2 = r1): Shape {
	const bax = b[0] - a[0];
	const bay = b[1] - a[1];
	const baz = b[2] - a[2];
	const l2 = bax * bax + bay * bay + baz * baz;
	const rr = r1 - r2;
	const a2 = l2 - rr * rr;
	const il2 = 1 / l2;
	const L = Math.sqrt(l2);
	return {
		bs: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, L / 2 + Math.max(r1, r2)],
		d(x, y, z) {
			const pax = x - a[0];
			const pay = y - a[1];
			const paz = z - a[2];
			const yv = pax * bax + pay * bay + paz * baz;
			const zv = yv - l2;
			const cx = pax * l2 - bax * yv;
			const cy = pay * l2 - bay * yv;
			const cz = paz * l2 - baz * yv;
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

/** Ellipsoid with radii r about c, turned by `turn` (radians about x, then y, then z). Quilez's bound. */
export function ellipsoid(c: Vec3, r: Vec3, turn: Vec3 = [0, 0, 0]): Shape {
	const [ax, ay, az] = basis(turn);
	return {
		bs: [c[0], c[1], c[2], Math.max(r[0], r[1], r[2])],
		d(x, y, z) {
			const px = x - c[0];
			const py = y - c[1];
			const pz = z - c[2];
			const u = px * ax[0] + py * ax[1] + pz * ax[2];
			const v = px * ay[0] + py * ay[1] + pz * ay[2];
			const w = px * az[0] + py * az[1] + pz * az[2];
			const k0 = len3(u / r[0], v / r[1], w / r[2]);
			const k1 = len3(u / (r[0] * r[0]), v / (r[1] * r[1]), w / (r[2] * r[2]));
			if (k1 < 1e-9) return -Math.min(r[0], r[1], r[2]);
			return (k0 * (k0 - 1)) / k1;
		},
	};
}

/** The shape squeezed along its own local axes about `c` (s < 1 thins it); distances stay a safe bound. */
export function squash(shape: Shape, c: Vec3, s: Vec3, turn: Vec3 = [0, 0, 0]): Shape {
	const [ax, ay, az] = basis(turn);
	const lo = Math.min(s[0], s[1], s[2]);
	return {
		bs: shape.bs,
		d(x, y, z) {
			const px = x - c[0];
			const py = y - c[1];
			const pz = z - c[2];
			const u = (px * ax[0] + py * ax[1] + pz * ax[2]) / s[0];
			const v = (px * ay[0] + py * ay[1] + pz * ay[2]) / s[1];
			const w = (px * az[0] + py * az[1] + pz * az[2]) / s[2];
			return (
				shape.d(
					c[0] + u * ax[0] + v * ay[0] + w * az[0],
					c[1] + u * ax[1] + v * ay[1] + w * az[1],
					c[2] + u * ax[2] + v * ay[2] + w * az[2],
				) * lo
			);
		},
	};
}

/** A tube through points with a radius at each, as chained round cones blended by k. */
export function tube(points: readonly Vec3[], radii: readonly number[], k = 0): Shape {
	const segs: Shape[] = [];
	for (let i = 0; i < points.length - 1; i++) segs.push(cone(points[i], points[i + 1], radii[i], radii[i + 1]));
	return union(segs, k);
}

/** Points on a cubic Bézier, n + 1 of them. */
export function bezier(p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3, n: number): Vec3[] {
	const out: Vec3[] = [];
	for (let i = 0; i <= n; i++) {
		const t = i / n;
		const s = 1 - t;
		const a = s * s * s;
		const b = 3 * s * s * t;
		const c = 3 * s * t * t;
		const d = t * t * t;
		out.push([
			a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
			a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1],
			a * p0[2] + b * p1[2] + c * p2[2] + d * p3[2],
		]);
	}
	return out;
}

/** Smooth union with blend radius k; shapes whose bounding sphere is further than the current best are skipped. */
export function union(shapes: readonly Shape[], k: number): Shape {
	let lo: Vec3 = [Infinity, Infinity, Infinity];
	let hi: Vec3 = [-Infinity, -Infinity, -Infinity];
	for (const s of shapes) {
		const [x, y, z, r] = s.bs;
		lo = [Math.min(lo[0], x - r), Math.min(lo[1], y - r), Math.min(lo[2], z - r)];
		hi = [Math.max(hi[0], x + r), Math.max(hi[1], y + r), Math.max(hi[2], z + r)];
	}
	return {
		bs: [
			(lo[0] + hi[0]) / 2,
			(lo[1] + hi[1]) / 2,
			(lo[2] + hi[2]) / 2,
			len3(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2,
		],
		d(x, y, z) {
			let d = 1e9;
			for (const s of shapes) {
				const b = s.bs;
				if (len3(x - b[0], y - b[1], z - b[2]) - b[3] > d + k) continue;
				d = smin(d, s.d(x, y, z), k);
			}
			return d;
		},
	};
}

/** `shape` with `cut` carved out of it, the edge rounded by k. */
export function carve(shape: Shape, cut: Shape, k: number): Shape {
	return {
		bs: shape.bs,
		d(x, y, z) {
			const d = shape.d(x, y, z);
			const b = cut.bs;
			if (len3(x - b[0], y - b[1], z - b[2]) - b[3] > k) return d;
			return smax(d, -cut.d(x, y, z), k);
		},
	};
}

/** Orthonormal axes after turning by Euler angles (x, then y, then z), as three's default 'XYZ' order does. */
function basis([rx, ry, rz]: Vec3): [Vec3, Vec3, Vec3] {
	const cx = Math.cos(rx);
	const sx = Math.sin(rx);
	const cy = Math.cos(ry);
	const sy = Math.sin(ry);
	const cz = Math.cos(rz);
	const sz = Math.sin(rz);
	// columns of R = Rx · Ry · Rz (three.js 'XYZ')
	return [
		[cy * cz, cx * sz + sx * sy * cz, sx * sz - cx * sy * cz],
		[-cy * sz, cx * cz - sx * sy * sz, sx * cz + cx * sy * sz],
		[sy, -sx * cy, cx * cy],
	];
}
