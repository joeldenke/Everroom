// The clearing itself: lawn and moss, the gravel path to the door with lanterns on posts, a dry-stone wall, and a
// ring of spruce and birch around it all.
import * as THREE from 'three';
import { M, box, cyl, petal, softBox, rnd, rr, sphere, tube, type Batch, type Vec3 } from '../cafe/kit';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { lantern } from '../cafe/decor';
import { K, outdoors, put, type ClearingRecord } from './parts';
import { DOORSTEP, HOUSE } from './house';
import { GLASSHOUSE } from './glasshouse';

/** The path from the garden gate to the porch steps, as a curve on the ground. */
export const PATH = new THREE.CatmullRomCurve3(
	(
		[
			[0.6, 0, 30],
			[0.2, 0, 22],
			[-1.6, 0, 15],
			[-2.9, 0, 9.5],
			[DOORSTEP.x, 0, DOORSTEP.z + 1.2],
			[DOORSTEP.x, 0, DOORSTEP.z - 0.2],
		] as const satisfies readonly Vec3[]
	).map(([x, y, z]) => new THREE.Vector3(x, y, z)),
	false,
	'centripetal',
);
const PATH_HALF = 0.72;
/** The stone wall's line across the garden. */
const WALL_Z = 17.5;

/** Smooth value noise in 2D, for the lawn and the hills. */
function hash(x: number, y: number): number {
	const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
	return s - Math.floor(s);
}
export function noise2(x: number, y: number): number {
	const xi = Math.floor(x);
	const yi = Math.floor(y);
	const xf = x - xi;
	const yf = y - yi;
	const u = xf * xf * (3 - 2 * xf);
	const v = yf * yf * (3 - 2 * yf);
	const a = hash(xi, yi);
	const b2 = hash(xi + 1, yi);
	const c = hash(xi, yi + 1);
	const d = hash(xi + 1, yi + 1);
	return a + (b2 - a) * u + (c - a) * v + (a - b2 - c + d) * u * v;
}

/** Height of the ground: flat in the clearing, rising gently into the forest. */
export function groundY(x: number, z: number): number {
	const r = Math.hypot(x * 0.8, (z - 2) * 1.0);
	const rise = THREE.MathUtils.smoothstep(r, 22, 60) * 6;
	return (
		rise * (0.6 + 0.8 * noise2(x * 0.05, z * 0.05)) + (noise2(x * 0.3, z * 0.3) - 0.5) * 0.08 * Math.min(1, r / 8)
	);
}

function pathDistance(x: number, z: number): number {
	let best = Infinity;
	for (let i = 0; i <= 80; i++) {
		const p = PATH.getPoint(i / 80);
		best = Math.min(best, Math.hypot(p.x - x, p.z - z));
	}
	return best;
}

function ground(b: Batch): void {
	const S = 200;
	const g = new THREE.PlaneGeometry(S, S, 160, 160);
	g.rotateX(-Math.PI / 2);
	const pos = g.getAttribute('position');
	const uv = g.getAttribute('uv');
	for (let i = 0; i < pos.count; i++) {
		const x = pos.getX(i);
		const z = pos.getZ(i);
		pos.setY(i, groundY(x, z) - 0.01);
		uv.setXY(i, x / 1.6, z / 1.6);
	}
	g.computeVertexNormals();
	const added = b.add(K.lawn, g, null, { keepUv: true, ao: 1 });
	// tint: mown lawn near the house, moss and needles under the trees, darker in hollows
	const col = added.getAttribute('color');
	const p = added.getAttribute('position');
	const lawn = new THREE.Color('#9fb27a');
	const moss = new THREE.Color('#6f8a4a');
	const needles = new THREE.Color('#6a5a3e');
	const c = new THREE.Color();
	for (let i = 0; i < p.count; i++) {
		const x = p.getX(i);
		const z = p.getZ(i);
		const r = Math.hypot(x * 0.8, z - 2);
		const n = noise2(x * 0.18, z * 0.18);
		c.copy(lawn).lerp(moss, THREE.MathUtils.smoothstep(r + n * 6, 12, 22));
		c.lerp(needles, THREE.MathUtils.smoothstep(r + n * 8, 24, 34) * 0.8);
		c.multiplyScalar(0.82 + 0.3 * noise2(x * 0.7, z * 0.7));
		col.setXYZ(i, c.r, c.g, c.b);
	}
}

/** The gravel path: a ribbon along PATH with ragged edges, crowned a little. */
function path(b: Batch): void {
	const N = 160;
	const A = 7;
	const pos: number[] = [];
	const uvs: number[] = [];
	const idx: number[] = [];
	const len = PATH.getLength();
	const up = new THREE.Vector3(0, 1, 0);
	for (let i = 0; i <= N; i++) {
		const t = i / N;
		const p = PATH.getPointAt(t);
		const tan = PATH.getTangentAt(t);
		const side = new THREE.Vector3().crossVectors(tan, up).normalize();
		for (let j = 0; j < A; j++) {
			const u = (j / (A - 1)) * 2 - 1;
			const edge = Math.abs(u) > 0.99 ? 1 + (noise2(i * 0.9, j) - 0.5) * 0.18 : 1;
			const w = u * PATH_HALF * edge;
			const x = p.x + side.x * w;
			const z = p.z + side.z * w;
			pos.push(x, groundY(x, z) + 0.012 + 0.025 * (1 - u * u), z);
			uvs.push(w / 1.1, (t * len) / 1.1);
		}
	}
	for (let i = 0; i < N; i++)
		for (let j = 0; j < A - 1; j++) {
			const a = i * A + j;
			idx.push(a, a + 1, a + A, a + 1, a + A + 1, a + A);
		}
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
	g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
	g.setIndex(idx);
	g.computeVertexNormals();
	b.add(K.gravel, g, null, { keepUv: true, ao: 1, color: '#d8cfbf' });
}

/** Lanterns on iron posts along both sides of the path. */
function lanterns(b: Batch, C: ClearingRecord): void {
	const ts = [0.36, 0.46, 0.56, 0.66, 0.76, 0.86];
	ts.forEach((t, i) => {
		const p = PATH.getPointAt(t);
		const tan = PATH.getTangentAt(t);
		const side = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize();
		const s = i % 2 === 0 ? 1 : -1;
		const x = p.x + side.x * s * (PATH_HALF + 0.35);
		const z = p.z + side.z * s * (PATH_HALF + 0.35);
		const y = groundY(x, z);
		const H = 1.05;
		b.at(M(x, y, z), () => {
			put(b, K.iron, cyl(0.07, 0.09, 0.06, 12), M(0, 0.03, 0), { color: '#ffffff' });
			put(b, K.iron, cyl(0.028, 0.034, H, 10), M(0, H / 2, 0), { color: '#ffffff' });
			put(b, K.iron, cyl(0.06, 0.04, 0.05, 6), M(0, H, 0), { color: '#ffffff' });
			b.at(M(0, H + 0.02, 0, 0, rnd(), 0), () => {
				outdoors(b, () => {
					lantern(b, C.X, { r: 0.1, h: 0.26, metal: K.iron, light: { type: 'point', cd: 60, k: 2200 } });
				});
			});
		});
	});
}

/** A dry-stone wall across the garden, open where the path goes through, with two granite gateposts. */
function stoneWall(b: Batch): void {
	let gx = 0;
	for (let i = 0; i <= 400; i++) {
		const p = PATH.getPoint(i / 400);
		if (Math.abs(p.z - WALL_Z) < 0.1) gx = p.x;
	}
	const wz = (x: number): number => WALL_Z + Math.sin(x * 0.13) * 0.5;
	const ico = new THREE.IcosahedronGeometry(1, 0);
	/** A split fieldstone: a coarse icosahedron with its corners pushed about, so the faces stay flat. */
	const fieldstone = (): THREE.BufferGeometry => {
		const g = mergeVertices(ico.clone().deleteAttribute('normal').deleteAttribute('uv'));
		const p = g.getAttribute('position');
		for (let i = 0; i < p.count; i++)
			p.setXYZ(i, p.getX(i) * rr(0.75, 1.15), p.getY(i) * rr(0.7, 1.1), p.getZ(i) * rr(0.8, 1.15));
		return g.toNonIndexed();
	};
	for (const [x0, x1] of [
		[-30, gx - 1.3],
		[gx + 1.3, 30],
	] as const) {
		// a dark core of rubble behind the face stones
		for (let x = x0; x < x1 - 0.05; x += 0.5) {
			const xe = Math.min(x + 0.5, x1);
			const cx = (x + xe) / 2;
			put(
				b,
				K.stone,
				box(xe - x, 0.58, 0.2),
				M(cx, groundY(cx, wz(cx)) + 0.28, wz(cx), 0, -Math.cos(cx * 0.13) * 0.065, 0),
				{
					color: '#1f1d1a',
				},
			);
		}
		for (let row = 0; row < 4; row++) {
			let x = x0 + (row % 2) * 0.17;
			const top = row === 3;
			while (x < x1) {
				const l = top ? rr(0.22, 0.4) : rr(0.28, 0.55);
				const h = top ? rr(0.16, 0.24) : rr(0.13, 0.2);
				const d = rr(0.38, 0.52) - row * 0.04;
				const cx = Math.min(x + l / 2, x1 - 0.1);
				const z = wz(cx) + rr(-0.04, 0.04);
				const y = groundY(cx, z) + 0.08 + row * 0.17 + rr(-0.015, 0.015);
				const mossy = top ? 0.7 : row === 2 ? 0.3 : 0.12;
				const c = new THREE.Color()
					.setHSL(rr(0.07, 0.13), rr(0.03, 0.08), rr(0.16, 0.3) - (top ? 0.04 : 0))
					.lerp(new THREE.Color('#3f5228'), rnd() * mossy);
				put(
					b,
					K.stone,
					fieldstone(),
					M(cx, y, z, rr(-0.15, 0.15), rr(-0.2, 0.2), rr(-0.2, 0.2), l * 0.62, h * 0.68, d / 2),
					{
						color: c,
					},
				);
				x += l * 0.72;
			}
		}
	}
	for (const s of [-1, 1]) {
		const x = gx + s * 1.18;
		const y = groundY(x, WALL_Z);
		put(
			b,
			K.stone,
			softBox(0.34, 1.05, 0.34, 0.035, [3, 6, 3], () => (rnd() - 0.5) * 0.02),
			M(x, y + 0.5, wz(x)),
			{
				color: '#6f6b63',
			},
		);
		put(b, K.stone, softBox(0.44, 0.1, 0.44, 0.03, 3), M(x, y + 1.07, wz(x)), { color: '#66625b' });
	}
}

/** A Norway spruce: a straight trunk and tiers of drooping branches whose tips turn up. */
export function spruce(b: Batch, x: number, z: number, h: number, detail = 1): void {
	const y0 = groundY(x, z);
	b.at(M(x, y0, z, 0, rnd() * 6, 0), () => {
		put(b, K.bark, cyl(0.03, h * 0.016 + 0.05, h * 0.95, 8), M(0, h * 0.47, 0), { color: '#4a3a2c' });
		const step = 0.42 / detail;
		const base = rr(0.5, 1.2);
		const branch = petal(1, 1, { cup: -0.1, bend: 0.18, seg: 3, cols: 2 });
		const dark = new THREE.Color('#1c3322').offsetHSL(rr(-0.01, 0.02), rr(-0.05, 0.05), rr(-0.03, 0.02));
		for (let y = base; y < h - 0.2; y += step * rr(0.8, 1.2)) {
			const f = (h - y) / h;
			const r = (0.35 + h * 0.27 * Math.pow(f, 1.05)) * rr(0.85, 1.12);
			const k = Math.max(4, Math.round((4 + r * 4) * Math.min(detail, 1)));
			const a0 = rnd() * 6;
			for (let j = 0; j < k; j++) {
				const a = a0 + (j / k) * Math.PI * 2 + rr(-0.25, 0.25);
				const droop = rr(0.18, 0.45) + (1 - f) * 0.1;
				const c = dark.clone().offsetHSL(0, 0, rr(-0.02, 0.04) + f * -0.02 + 0.02);
				put(
					b,
					K.needles,
					branch,
					M(0, y, 0, 0, a, 0).multiply(M(0, 0, 0, -(Math.PI / 2 + droop), 0, 0, r * 0.5, r, r)),
					{
						color: c,
						ao: 0.55 + 0.45 * (1 - f) * rr(0.8, 1),
					},
				);
			}
		}
		// the leader at the top
		put(b, K.needles, cyl(0.0, 0.18, 0.7, 6), M(0, h - 0.2, 0), { color: dark, ao: 1 });
	});
}

/** A silver birch: a white trunk with a gentle lean and a hanging crown of small leaves. */
export function birch(b: Batch, x: number, z: number, h: number): void {
	const y0 = groundY(x, z);
	const lean = rr(-0.08, 0.08);
	b.at(M(x, y0, z, rr(-0.04, 0.04), rnd() * 6, lean), () => {
		const g = new THREE.CylinderGeometry(0.05, 0.16, h * 0.9, 14, 10, true);
		g.translate(0, h * 0.45, 0);
		const pos = g.getAttribute('position');
		for (let i = 0; i < pos.count; i++) {
			const y = pos.getY(i);
			pos.setX(i, pos.getX(i) + Math.sin((y / h) * 2.4) * 0.18);
		}
		g.computeVertexNormals();
		put(b, K.birch, g, null, { keepUv: true, color: '#ffffff' });
		const leaf = petal(0.16, 0.1, { cup: 0.2, seg: 2, cols: 1 });
		const clusters = Math.round(h * 6);
		for (let i = 0; i < clusters; i++) {
			const t = rr(0.38, 1);
			const a = rnd() * Math.PI * 2;
			const cr = h * 0.2 * Math.sin(Math.PI * Math.min(1, (t - 0.3) * 1.25)) * rr(0.45, 1.1) + 0.3;
			const bend = Math.sin(t * 2.4) * 0.18;
			const cx = Math.cos(a) * cr + bend;
			const cz = Math.sin(a) * cr;
			const cy = h * t * 0.95;
			// a thin branch from the trunk out to the cluster
			put(
				b,
				K.bark,
				tube(
					[
						[bend, cy - cr * 0.5, 0],
						[cx * 0.6, cy - 0.05, cz * 0.6],
						[cx, cy - 0.25, cz],
					],
					0.007,
					4,
					3,
				),
				null,
				{
					color: '#3a3430',
				},
			);
			const base = new THREE.Color('#5d7a34').offsetHSL(rr(-0.02, 0.03), rr(-0.1, 0.05), rr(-0.06, 0.05));
			for (let j = 0; j < 90; j++) {
				const v = new THREE.Vector3(rr(-1, 1), rr(-1.4, 0.6), rr(-1, 1)).multiplyScalar(0.5);
				put(b, K.leaf, leaf, M(cx + v.x, cy + v.y, cz + v.z, rr(0.8, 2.6), rnd() * 6, rr(-0.6, 0.6)), {
					color: base.clone().offsetHSL(0, 0, rr(-0.04, 0.05)),
					ao: 0.55 + 0.45 * THREE.MathUtils.clamp(t + v.y * 0.4, 0, 1),
				});
			}
		}
	});
}

/** A low shrub of small leaves in loose lumps (currant, lilac, a rose), with flower trusses if given. */
function shrub(b: Batch, x: number, z: number, r: number, color: string, flowers: string | null = null): void {
	const y0 = groundY(x, z);
	const leaf = petal(0.11, 0.07, { cup: 0.25, seg: 2, cols: 1 });
	const base = new THREE.Color(color);
	for (let i = 0; i < 12; i++) {
		const a = rnd() * Math.PI * 2;
		const d = Math.sqrt(rnd()) * r * 0.8;
		const s = r * rr(0.35, 0.55);
		const cx = x + Math.cos(a) * d;
		const cy = y0 + s * 0.7 + rnd() * r * 0.5;
		const cz = z + Math.sin(a) * d;
		for (let j = 0; j < 46; j++) {
			const v = new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-1, 1))
				.normalize()
				.multiplyScalar(s * Math.cbrt(rnd()));
			put(b, K.leaf, leaf, M(cx + v.x, cy + v.y * 0.8, cz + v.z, rr(-1.5, 1.5), rnd() * 6, rr(-1, 1)), {
				color: base.clone().offsetHSL(rr(-0.02, 0.02), 0, rr(-0.06, 0.05)),
				ao: 0.55 + 0.45 * THREE.MathUtils.clamp(v.y / s + 0.5, 0, 1),
			});
		}
		if (flowers)
			for (let j = 0; j < 4; j++)
				put(
					b,
					K.bloom,
					r > 1 ? cyl(0.0, r * 0.07, r * 0.24, 8) : sphere(r * 0.06, 8, 6),
					M(
						cx + rr(-s, s) * 0.8,
						cy + s * rr(0.5, 0.9),
						cz + rr(-s, s) * 0.8,
						rr(-0.3, 0.3),
						0,
						rr(-0.3, 0.3),
					),
					{ color: new THREE.Color(flowers).offsetHSL(0, 0, rr(-0.05, 0.05)) },
				);
	}
}

/** Free of trees: the house, the glasshouse, the path and the view from the gate. */
function clear(x: number, z: number): boolean {
	if (Math.abs(x - HOUSE.x) < HOUSE.w / 2 + 3 && Math.abs(z - HOUSE.z) < HOUSE.d / 2 + 3) return false;
	if (Math.abs(x - GLASSHOUSE.x) < 4 && Math.abs(z - GLASSHOUSE.z) < 5) return false;
	if (pathDistance(x, z) < 3) return false;
	return true;
}

/** The tallest a tree at (x, z) may grow, standing on ground at y0 (a picture keeps its sky clear for a title). */
export type TreeCap = (x: number, y0: number, z: number) => number;
/** Trees capped lower than this are left out rather than drawn as bushes. */
const LEAST_TREE = 5;

function forest(b: Batch, cap: TreeCap): void {
	const grow = (x: number, z: number, h: number): number => Math.min(h, cap(x, groundY(x, z), z));
	// the near ring: tall spruce behind and to the sides of the house, birches at the edges of the lawn
	let placed = 0;
	for (let i = 0; i < 400 && placed < 46; i++) {
		const a = rr(-Math.PI - 0.35, 0.35);
		const r = rr(17, 28);
		const x = Math.cos(a) * r * 1.2;
		const z = 1 + Math.sin(a) * r * 0.9;
		if (!clear(x, z)) continue;
		const h = grow(x, z, rr(9, 15));
		placed++;
		if (h < LEAST_TREE) continue;
		spruce(b, x, z, h, 1);
	}
	// the far forest, a dark wall against the sky
	for (let i = 0; i < 110; i++) {
		const a = rr(-Math.PI, 0.25);
		const r = rr(38, 80);
		const x = Math.cos(a) * r * 1.2;
		const z = Math.sin(a) * r;
		const h = grow(x, z, rr(12, 20));
		if (h >= LEAST_TREE) spruce(b, x, z, h, 0.55);
	}
	// spruces flanking the garden on both sides, nearer the viewer
	for (const [x, z, h] of [
		[-16, 8, 16],
		[-19, 13, 19],
		[-14.5, 16, 13],
		[17, 9, 17],
		[20, 14, 20],
		[15.5, 18, 12],
		[-21, 4, 18],
		[21, 3, 17],
	] as const) {
		const capped = grow(x, z, h);
		if (capped >= LEAST_TREE) spruce(b, x, z, capped, 1);
	}
	const birches: readonly (readonly [number, number, number])[] = [
		[-11.5, 6.5, 12],
		[-12.8, 9, 10.5],
		[12.5, 5.5, 11.5],
		[-9.5, -7, 13],
		[11, -5.5, 12.5],
		[1.5, -9, 13.5],
	];
	for (const [x, z, h] of birches) {
		// the crown reaches a little above the trunk's top
		const capped = grow(x, z, h + 1.5) - 1.5;
		if (capped >= LEAST_TREE) birch(b, x, z, capped);
	}
	// garden shrubs: lilac by the house, currants by the glasshouse, a rose by the steps
	shrub(b, HOUSE.x - HOUSE.w / 2 - 0.6, HOUSE.z + HOUSE.d / 2 + 0.2, 1.3, '#3f5a2c', '#a58ccc');
	shrub(b, HOUSE.x + HOUSE.w / 2 + 0.7, HOUSE.z + HOUSE.d / 2 - 0.2, 0.9, '#3a5528');
	shrub(b, GLASSHOUSE.x + 2.6, GLASSHOUSE.z + 2.2, 0.8, '#40602c');
	shrub(b, DOORSTEP.x + 2.2, DOORSTEP.z - 1.2, 0.55, '#36502a', '#c25a6a');
	shrub(b, DOORSTEP.x - 2.2, DOORSTEP.z - 1.2, 0.55, '#36502a', '#e8d8c8');
}

/** One tuft of grass: a few thin, arching blades from one root. */
function tuftGeometry(): THREE.BufferGeometry {
	const pos: number[] = [];
	for (let k = 0; k < 10; k++) {
		const a = (k / 10) * Math.PI * 2 + rr(-0.4, 0.4);
		const lean = rr(0.08, 0.3);
		const h = rr(0.6, 1);
		const w = 0.03;
		const dx = Math.cos(a);
		const dz = Math.sin(a);
		const px = -dz * w;
		const pz = dx * w;
		const mx = dx * lean * 0.4;
		const mz = dz * lean * 0.4;
		const tx = dx * lean;
		const tz = dz * lean;
		// two triangles: a wide base quad up to the middle, a tip
		pos.push(-px, 0, -pz, px, 0, pz, mx + px * 0.6, h * 0.55, mz + pz * 0.6);
		pos.push(-px, 0, -pz, mx + px * 0.6, h * 0.55, mz + pz * 0.6, mx - px * 0.6, h * 0.55, mz - pz * 0.6);
		pos.push(mx - px * 0.6, h * 0.55, mz - pz * 0.6, mx + px * 0.6, h * 0.55, mz + pz * 0.6, tx, h * 0.9, tz);
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
	g.computeVertexNormals();
	return g;
}

/** Grass tufts and a few wild flowers over the lawn in front: short near the house, longer by the wall and edges. */
function grass(b: Batch): void {
	const tufts = [tuftGeometry(), tuftGeometry(), tuftGeometry()];
	const flower = sphere(0.018, 6, 4);
	for (let i = 0; i < 16000; i++) {
		const x = rr(-16, 16);
		const z = rr(3.5, 27);
		if (Math.abs(x - GLASSHOUSE.x) < 2.3 && Math.abs(z - GLASSHOUSE.z) < 3.2) continue;
		const pd = pathDistance(x, z);
		if (pd < PATH_HALF + 0.02) continue;
		const nearWall = Math.exp(-Math.abs(z - WALL_Z) / 1.2);
		const edge = Math.exp(-(pd - PATH_HALF) / 0.35);
		if (rnd() > 0.12 + 0.75 * Math.max(nearWall, edge)) continue;
		const y = groundY(x, z);
		const tall = 0.08 + 0.2 * Math.max(nearWall, THREE.MathUtils.smoothstep(Math.abs(x), 9, 15)) + rr(0, 0.06);
		const c = new THREE.Color('#3a4f26').offsetHSL(rr(-0.03, 0.04), rr(-0.15, 0.05), rr(-0.07, 0.05));
		put(b, K.leaf, tufts[i % 3] ?? flower, M(x, y, z, 0, rnd() * 6, 0, tall * 1.4, tall, tall * 1.4), { color: c });
		if (rnd() < 0.08 * (0.3 + nearWall))
			put(b, K.bloom, flower, M(x + rr(-0.1, 0.1), y + tall * 0.95, z + rr(-0.1, 0.1)), {
				color: rnd() < 0.6 ? '#f2eee2' : '#e8c84a',
			});
	}
}

export function buildNature(b: Batch, C: ClearingRecord, cap: TreeCap = () => Infinity): void {
	ground(b);
	path(b);
	lanterns(b, C);
	stoneWall(b);
	grass(b);
	forest(b, cap);
}
