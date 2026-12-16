// The clearing itself: lawn and moss, the gravel path to the door with lanterns on posts, a dry-stone wall, and a
// ring of spruce and birch around it all.
import * as THREE from 'three';
import { M, box, cyl, petal, rnd, rr, sphere, type Batch, type Vec3 } from '../cafe/kit';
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
const WALL_Z = 12.5;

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
	return rise * (0.6 + 0.8 * noise2(x * 0.05, z * 0.05)) + (noise2(x * 0.3, z * 0.3) - 0.5) * 0.08 * Math.min(1, r / 8);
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
			idx.push(a, a + A, a + 1, a + 1, a + A, a + A + 1);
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
	const ts = [0.2, 0.33, 0.46, 0.58, 0.7, 0.82, 0.92];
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
					lantern(b, C.X, { r: 0.1, h: 0.26, metal: K.iron, light: { type: 'point', cd: 32, k: 2200 } });
				});
			});
		});
	});
}

/** A dry-stone wall across the garden, open where the path goes through, with two granite gateposts. */
function stoneWall(b: Batch): void {
	let gx = 0;
	for (let i = 0; i <= 200; i++) {
		const p = PATH.getPoint(i / 200);
		if (Math.abs(p.z - WALL_Z) < 0.2) gx = p.x;
	}
	const stone = new THREE.IcosahedronGeometry(1, 1);
	for (const [x0, x1] of [
		[-24, gx - 1.25],
		[gx + 1.25, 22],
	] as const) {
		for (let row = 0; row < 3; row++) {
			let x = x0 + (row % 2) * 0.2;
			while (x < x1) {
				const l = rr(0.32, 0.6);
				const h = rr(0.18, 0.28);
				const d = rr(0.35, 0.5);
				const cx = x + l / 2;
				const z = WALL_Z + rr(-0.05, 0.05) + Math.sin(cx * 0.15) * 0.4;
				const y = groundY(cx, z) + 0.12 + row * 0.22 + rr(-0.02, 0.02);
				const mossy = row === 2 ? 0.55 : 0.15;
				const c = new THREE.Color()
					.setHSL(rr(0.06, 0.14), rr(0.04, 0.12), rr(0.32, 0.5))
					.lerp(new THREE.Color('#5a6a36'), rnd() * mossy);
				put(b, K.stone, stone, M(cx, y, z, rnd(), rnd(), rnd(), l / 2, h / 2, d / 2), { color: c });
				x += l * 0.88;
			}
		}
	}
	for (const s of [-1, 1]) {
		const x = gx + s * 1.15;
		const y = groundY(x, WALL_Z);
		put(b, K.stone, box(0.32, 1.1, 0.32), M(x, y + 0.55, WALL_Z + Math.sin(x * 0.15) * 0.4), { color: '#77736a' });
		put(b, K.stone, box(0.4, 0.08, 0.4), M(x, y + 1.14, WALL_Z + Math.sin(x * 0.15) * 0.4), { color: '#6e6a62' });
	}
}

/** A Norway spruce: a straight trunk and tiers of drooping branches whose tips turn up. */
function spruce(b: Batch, x: number, z: number, h: number, detail = 1): void {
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
				put(b, K.needles, branch, M(0, y, 0, 0, a, 0).multiply(M(0, 0, 0, -(Math.PI / 2 + droop), 0, 0, r * 0.5, r, r)), {
					color: c,
					ao: 0.55 + 0.45 * (1 - f) * rr(0.8, 1),
				});
			}
		}
		// the leader at the top
		put(b, K.needles, cyl(0.0, 0.18, 0.7, 6), M(0, h - 0.2, 0), { color: dark, ao: 1 });
	});
}

/** A silver birch: a white trunk with a gentle lean and a hanging crown of small leaves. */
function birch(b: Batch, x: number, z: number, h: number): void {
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
		const leaf = petal(0.07, 0.05, { cup: 0.2, seg: 2, cols: 1 });
		const clusters = Math.round(h * 4);
		for (let i = 0; i < clusters; i++) {
			const t = rr(0.35, 1);
			const a = rnd() * Math.PI * 2;
			const cr = h * 0.22 * Math.sin(Math.PI * Math.min(1, (t - 0.3) * 1.2)) * rr(0.5, 1.1);
			const cx = Math.cos(a) * cr + Math.sin(t * 2.4) * 0.18;
			const cz = Math.sin(a) * cr;
			const cy = h * t;
			// a thin twig from the trunk out to the cluster
			put(b, K.bark, cyl(0.008, 0.02, cr, 5), M(cx / 2, cy - 0.2, cz / 2, 0, -a, Math.PI / 2 - 0.4), { color: '#3a3430' });
			const base = new THREE.Color('#5d7a34').offsetHSL(rr(-0.02, 0.03), rr(-0.1, 0.05), rr(-0.06, 0.05));
			for (let j = 0; j < 34; j++) {
				const u = rnd();
				put(b, K.leaf, leaf, M(cx + rr(-0.45, 0.45), cy - u * 0.8, cz + rr(-0.45, 0.45), rr(0.6, 2.4), rnd() * 6, rr(-0.6, 0.6)), {
					color: base.clone().offsetHSL(0, 0, rr(-0.04, 0.05)),
					ao: 0.6 + 0.4 * (1 - u),
				});
			}
		}
	});
}

/** A low shrub of round leaves (currant, lilac). */
function shrub(b: Batch, x: number, z: number, r: number, color: string, flowers: string | null = null): void {
	const y0 = groundY(x, z);
	for (let i = 0; i < 14; i++) {
		const a = rnd() * Math.PI * 2;
		const d = Math.sqrt(rnd()) * r;
		const s = r * rr(0.35, 0.55);
		put(b, K.leaf, sphere(s, 10, 8), M(x + Math.cos(a) * d, y0 + s * 0.8 + rnd() * r * 0.6, z + Math.sin(a) * d, 0, 0, 0, 1, 0.85, 1), {
			color: new THREE.Color(color).offsetHSL(0, 0, rr(-0.05, 0.04)),
		});
	}
	if (flowers)
		for (let i = 0; i < 10; i++) {
			const a = rnd() * Math.PI * 2;
			put(b, K.bloom, sphere(r * 0.14, 8, 6), M(x + Math.cos(a) * r * 0.8, y0 + r * rr(0.7, 1.3), z + Math.sin(a) * r * 0.8, 0, 0, 0, 1, 1.6, 1), {
				color: new THREE.Color(flowers).offsetHSL(0, 0, rr(-0.05, 0.05)),
			});
		}
}

/** Free of trees: the house, the glasshouse, the path and the view from the gate. */
function clear(x: number, z: number): boolean {
	if (Math.abs(x - HOUSE.x) < HOUSE.w / 2 + 3 && Math.abs(z - HOUSE.z) < HOUSE.d / 2 + 3) return false;
	if (Math.abs(x - GLASSHOUSE.x) < 4 && Math.abs(z - GLASSHOUSE.z) < 5) return false;
	if (pathDistance(x, z) < 3) return false;
	return true;
}

function forest(b: Batch): void {
	// the near ring: tall spruce behind and to the sides of the house, birches at the edges of the lawn
	let placed = 0;
	for (let i = 0; i < 400 && placed < 46; i++) {
		const a = rr(-Math.PI - 0.35, 0.35);
		const r = rr(15, 26);
		const x = Math.cos(a) * r * 1.2;
		const z = 1 + Math.sin(a) * r * 0.9;
		if (!clear(x, z)) continue;
		spruce(b, x, z, rr(11, 19), 1);
		placed++;
	}
	// the far forest, a dark wall against the sky
	for (let i = 0; i < 110; i++) {
		const a = rr(-Math.PI, 0.25);
		const r = rr(30, 60);
		const x = Math.cos(a) * r * 1.2;
		const z = Math.sin(a) * r;
		spruce(b, x, z, rr(14, 24), 0.55);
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
	] as const)
		spruce(b, x, z, h, 1);
	const birches: readonly (readonly [number, number, number])[] = [
		[-11.5, 6.5, 12],
		[-12.8, 9, 10.5],
		[12.5, 5.5, 11.5],
		[-9.5, -7, 13],
		[11, -5.5, 12.5],
		[1.5, -9, 13.5],
	];
	for (const [x, z, h] of birches) birch(b, x, z, h);
	// garden shrubs: lilac by the house, currants by the glasshouse, a rose by the steps
	shrub(b, HOUSE.x - HOUSE.w / 2 - 0.6, HOUSE.z + HOUSE.d / 2 + 0.2, 1.3, '#3f5a2c', '#9a7ab8');
	shrub(b, HOUSE.x + HOUSE.w / 2 + 0.7, HOUSE.z + HOUSE.d / 2 - 0.2, 0.9, '#3a5528');
	shrub(b, GLASSHOUSE.x + 2.6, GLASSHOUSE.z + 2.2, 0.8, '#40602c');
	shrub(b, DOORSTEP.x + 2.2, DOORSTEP.z - 1.2, 0.55, '#36502a', '#c25a6a');
	shrub(b, DOORSTEP.x - 2.2, DOORSTEP.z - 1.2, 0.55, '#36502a', '#e8d8c8');
}

export function buildNature(b: Batch, C: ClearingRecord): void {
	ground(b);
	path(b);
	lanterns(b, C);
	stoneWall(b);
	forest(b);
}
