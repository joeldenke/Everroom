// Lanterns, sconces, plants (ferns, a kentia palm, trailing ivy) and the orchid that always stands in the window.
import * as THREE from 'three';
import {
	M,
	box,
	cyl,
	sphere,
	torus,
	lathe,
	tube,
	petal,
	rnd,
	rr,
	type Batch,
	type CafeRecord,
	type LightSpec,
	type PieceKey,
	type Vec3,
} from './kit';

const world = (b: Batch, x: number, y: number, z: number): THREE.Vector3 =>
	new THREE.Vector3(x, y, z).applyMatrix4(b.top);

export interface LanternOptions {
	r?: number;
	h?: number;
	/** Chain up to the ceiling, in metres (0 for a table lantern). */
	chain?: number;
	metal?: PieceKey;
	light?: LightSpec | null;
	candle?: boolean;
}

/**
 * Hexagonal lantern; local origin at the centre of its base plate: hanging (with a chain up to `chain` metres) or on a
 * table (with a candle). Registers its light in X.lights.
 */
export function lantern(
	b: Batch,
	X: CafeRecord,
	{ r = 0.13, h = 0.3, chain = 0, metal = 'brass', light = null, candle = false }: LanternOptions = {},
): void {
	const bp = 0.03;
	b.add(metal, cyl(r + 0.02, r - 0.01, bp, 6), M(0, bp / 2, 0));
	b.add(metal, sphere(0.022, 12, 10), M(0, -0.012, 0));
	for (let k = 0; k < 6; k++) {
		const a = (k * Math.PI) / 3;
		b.add(metal, box(0.012, h, 0.012), M(Math.sin(a) * (r + 0.002), bp + h / 2, Math.cos(a) * (r + 0.002), 0, a));
	}
	for (const y of [bp + 0.006, bp + h - 0.006])
		b.add(metal, torus(r + 0.004, 0.008, 6, 6), M(0, y, 0, Math.PI / 2, 0, Math.PI / 6));
	b.add('glass', cyl(r, r, h - 0.01, 6, true), M(0, bp + h / 2, 0));
	// pierced crown: a hex cone, a chimney and a ring
	b.add(metal, cyl(0.03, r + 0.035, h * 0.38, 6), M(0, bp + h + h * 0.19, 0));
	b.add(metal, cyl(0.026, 0.03, h * 0.16, 12), M(0, bp + h * 1.38 + h * 0.08, 0));
	b.add(metal, torus(0.025, 0.006, 8, 20), M(0, bp + h * 1.54 + 0.03, 0));
	const lightY = bp + h * 0.45;
	if (candle) {
		b.add('ceramic', cyl(0.018, 0.018, h * 0.4, 16), M(0, bp + h * 0.2, 0), { color: '#f2e9d6' });
		b.add('glow', sphere(0.009, 10, 8), M(0, bp + h * 0.44, 0, 0, 0, 0, 1, 2.0, 1));
	} else {
		b.add(metal, cyl(0.02, 0.025, 0.05, 12), M(0, bp + 0.025, 0));
		b.add(
			'glow',
			lathe(
				[
					[0, 0],
					[0.016, 0.004],
					[0.022, 0.03],
					[0.018, 0.06],
					[0.006, 0.085],
					[0, 0.09],
				],
				14,
			),
			M(0, bp + 0.05, 0),
		);
	}
	if (chain > 0) {
		const n = Math.floor(chain / 0.042);
		const y0 = bp + h * 1.54 + 0.05;
		for (let i = 0; i < n; i++)
			b.add(
				'iron',
				torus(0.014, 0.0035, 3, 6),
				M(0, y0 + i * 0.042, 0, 0, ((i % 2) * Math.PI) / 2, Math.PI / 2, 1, 1.5, 1),
			);
		b.add(
			metal,
			lathe(
				[
					[0, 0],
					[0.012, 0],
					[0.06, 0.02],
					[0.07, 0.035],
					[0, 0.035],
				],
				24,
			),
			M(0, y0 + chain - 0.01, 0),
		);
	}
	if (light) X.lights.push({ ...light, pos: world(b, 0, lightY, 0) });
	X.glows.push({
		pos: world(b, 0, lightY + (candle ? -0.01 : 0.04), 0),
		size: candle ? 0.18 : 0.42,
		kind: candle ? 'candle' : 'lamp',
	});
}

/** Wall sconce; local origin on the wall surface, +z into the room. */
export function sconce(b: Batch, X: CafeRecord, light: LightSpec): void {
	b.add(
		'brass',
		lathe(
			[
				[0, 0],
				[0.06, 0],
				[0.065, 0.008],
				[0.05, 0.018],
				[0, 0.02],
			],
			24,
		),
		M(0, 0, 0, Math.PI / 2),
	);
	b.add(
		'brass',
		tube(
			[
				[0, -0.02, 0.015],
				[0, -0.04, 0.09],
				[0, 0.0, 0.16],
				[0, 0.06, 0.17],
			],
			0.008,
			20,
			8,
		),
	);
	b.add(
		'brass',
		lathe(
			[
				[0, 0],
				[0.025, 0],
				[0.03, 0.02],
				[0.022, 0.035],
				[0, 0.035],
			],
			16,
		),
		M(0, 0.055, 0.17),
	);
	// a frosted tulip shade: glows faintly from the bulb inside
	b.add(
		'frost',
		lathe(
			[
				[0.03, 0.08],
				[0.045, 0.1],
				[0.075, 0.17],
				[0.09, 0.22],
				[0.088, 0.225],
			],
			28,
		),
		M(0, 0.0, 0.17),
	);
	b.add('glow', sphere(0.022, 12, 10), M(0, 0.14, 0.17));
	X.lights.push({ ...light, pos: world(b, 0, 0.16, 0.17) });
	X.glows.push({ pos: world(b, 0, 0.17, 0.17), size: 0.5, kind: 'sconce' });
}

// ------------------------------------------------------------------ plants
const frame = (dir: THREE.Vector3, normal: THREE.Vector3): THREE.Matrix4 => {
	const y = dir.clone().normalize();
	const x = new THREE.Vector3().crossVectors(y, normal).normalize();
	const z = new THREE.Vector3().crossVectors(x, y).normalize();
	return new THREE.Matrix4().makeBasis(x, y, z);
};

interface FrondSpec {
	az: number;
	elev: number;
	len: number;
	leaf: number;
	wid: number;
	droop: number;
	n: number;
	color: THREE.Color;
	rach?: number;
	tipLeaf?: boolean;
}

/** A frond: an arching rachis with paired leaflets. */
function frond(
	b: Batch,
	mat: PieceKey,
	{ az, elev, len, leaf, wid, droop, n, color, rach = 0.003, tipLeaf = true }: FrondSpec,
): void {
	const dirH = new THREE.Vector3(Math.cos(az), 0, Math.sin(az));
	const up = new THREE.Vector3(0, 1, 0);
	const P = (t: number): THREE.Vector3 =>
		dirH
			.clone()
			.multiplyScalar(len * t * Math.cos(elev))
			.add(up.clone().multiplyScalar(len * t * Math.sin(elev) - droop * len * t * t));
	const pts: THREE.Vector3[] = [];
	for (let i = 0; i <= 8; i++) pts.push(P(i / 8));
	b.add('stem', tube(pts, rach, 6, 3), null, { color });
	const leafG = petal(1, 1, { cup: 0.15, bend: -0.15, seg: 2, cols: 1 });
	for (let i = 1; i <= n; i++) {
		const t = 0.12 + (0.88 * i) / n;
		const p = P(t);
		const T = P(Math.min(t + 0.01, 1))
			.sub(P(t - 0.01))
			.normalize();
		const side = new THREE.Vector3().crossVectors(T, up).normalize();
		const nrm = new THREE.Vector3().crossVectors(side, T).normalize();
		const s = Math.sin(Math.PI * Math.min(t * 1.15, 1)) * 0.7 + 0.3;
		for (const sg of [-1, 1]) {
			const d = side.clone().multiplyScalar(sg).addScaledVector(T, 0.45).addScaledVector(nrm, -0.15).normalize();
			const m = frame(d, nrm).setPosition(p);
			m.multiply(new THREE.Matrix4().makeScale(wid * s, leaf * s, wid * s));
			b.add(mat, leafG, m, { color, ao: 0.85 });
		}
	}
	if (tipLeaf) {
		const p = P(1);
		const T = P(1).sub(P(0.97)).normalize();
		const m = frame(T, up)
			.setPosition(p)
			.multiply(new THREE.Matrix4().makeScale(wid * 0.5, leaf * 0.5, wid * 0.5));
		b.add(mat, leafG, m, { color, ao: 0.85 });
	}
}

function pot(b: Batch, r: number, h: number, color = '#9a5a3a', mat: PieceKey = 'pot'): void {
	b.add(
		mat,
		lathe(
			[
				[0, 0],
				[r * 0.72, 0],
				[r * 0.75, 0.01],
				[r * 0.95, h * 0.85],
				[r, h * 0.86],
				[r * 1.04, h * 0.9],
				[r * 1.04, h],
				[r * 0.96, h],
				[r * 0.94, h * 0.95],
				[0, h * 0.95],
			],
			14,
		),
		null,
		{ color },
	);
	b.add('soil', cyl(r * 0.93, r * 0.93, 0.01, 20), M(0, h * 0.93, 0), { color: '#2a1d14', ao: 0.6 });
}

export function fern(b: Batch, X: CafeRecord, scale = 1, potColor = '#9a5a3a'): void {
	pot(b, 0.15 * scale, 0.2 * scale, potColor);
	b.push(M(0, 0.19 * scale, 0));
	const N = 14;
	for (let i = 0; i < N; i++) {
		const g = new THREE.Color().setHSL(0.27 + rr(-0.02, 0.02), rr(0.45, 0.6), rr(0.2, 0.3));
		frond(b, 'leaf', {
			az: (i / N) * Math.PI * 2 + rr(-0.2, 0.2),
			elev: rr(0.5, 1.2),
			len: rr(0.4, 0.6) * scale,
			leaf: 0.05 * scale,
			wid: 0.016 * scale,
			droop: rr(0.9, 1.4),
			n: 12,
			color: g,
			rach: 0.0025,
		});
	}
	b.pop();
	X.decals.push({ m: b.top.clone(), w: 0.5 * scale, d: 0.5 * scale, a: 0.45, round: true });
}

export function palm(b: Batch, X: CafeRecord): void {
	pot(b, 0.26, 0.42, '#6d4b33');
	b.push(M(0, 0.4, 0));
	for (let i = 0; i < 7; i++) {
		const az = (i / 7) * Math.PI * 2 + rr(-0.3, 0.3);
		const h = rr(0.5, 1.1);
		b.add(
			'stem',
			tube(
				[
					[0, 0, 0],
					[Math.cos(az) * 0.05, h * 0.5, Math.sin(az) * 0.05],
					[Math.cos(az) * 0.12, h, Math.sin(az) * 0.12],
				],
				0.012,
				10,
				6,
			),
			null,
			{ color: '#4f5a2e' },
		);
		b.push(M(Math.cos(az) * 0.12, h, Math.sin(az) * 0.12));
		frond(b, 'leaf', {
			az,
			elev: rr(0.5, 0.9),
			len: rr(0.9, 1.25),
			leaf: 0.32,
			wid: 0.03,
			droop: rr(0.6, 0.9),
			n: 12,
			color: new THREE.Color().setHSL(0.25, 0.45, rr(0.18, 0.24)),
			rach: 0.006,
			tipLeaf: false,
		});
		b.pop();
	}
	b.pop();
	X.decals.push({ m: b.top.clone(), w: 0.8, d: 0.8, a: 0.5, round: true });
}

let ivyLeaf: THREE.BufferGeometry | null = null;
function ivyGeom(): THREE.BufferGeometry {
	if (ivyLeaf) return ivyLeaf;
	const s = new THREE.Shape();
	// five-lobed ivy leaf, 1 unit long, stem at the origin
	const pts: readonly (readonly [number, number])[] = [
		[0, 0],
		[0.25, 0.05],
		[0.5, 0.2],
		[0.38, 0.38],
		[0.42, 0.6],
		[0.2, 0.62],
		[0, 1],
		[-0.2, 0.62],
		[-0.42, 0.6],
		[-0.38, 0.38],
		[-0.5, 0.2],
		[-0.25, 0.05],
	];
	s.moveTo(0, 0);
	for (const [px, py] of pts.slice(1)) s.quadraticCurveTo(px, py, px, py);
	const g = new THREE.ShapeGeometry(s, 1);
	const p = g.getAttribute('position');
	for (let i = 0; i < p.count; i++) p.setZ(i, -0.12 * p.getX(i) * p.getX(i) + 0.05 * p.getY(i));
	g.computeVertexNormals();
	ivyLeaf = g;
	return g;
}
/** Ivy trailing from a ledge at local origin, falling along -y in front of +z. */
export function ivy(b: Batch, strands = 5, maxLen = 0.9): void {
	const g = ivyGeom();
	for (let k = 0; k < strands; k++) {
		const x0 = rr(-0.25, 0.25);
		const L = rr(0.35, maxLen);
		const pts: Vec3[] = [
			[x0, 0.02, -0.04],
			[x0 + rr(-0.05, 0.05), 0, 0.05],
			[x0 + rr(-0.08, 0.08), -L * 0.4, 0.07],
			[x0 + rr(-0.1, 0.1), -L, 0.06],
		];
		b.add('stem', tube(pts, 0.002, 12, 3), null, { color: '#4a3a24' });
		const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
		const n = Math.floor(L / 0.05);
		for (let i = 1; i <= n; i++) {
			const t = i / (n + 1);
			const p = curve.getPoint(t);
			const s = rr(0.035, 0.055) * (1 - t * 0.4);
			const sg = i % 2 ? 1 : -1;
			const m = M(p.x + sg * 0.012, p.y, p.z + 0.008, rr(-0.5, 0.1), rr(-0.4, 0.4), sg * rr(1.6, 2.4), s);
			b.add('leaf', g, m, { color: new THREE.Color().setHSL(0.26, rr(0.4, 0.55), rr(0.17, 0.27)), ao: 0.85 });
		}
	}
}

/** Phalaenopsis orchid in a glazed pot; blooms face +z. */
export function orchid(b: Batch): void {
	b.add(
		'ceramic',
		lathe(
			[
				[0, 0],
				[0.05, 0],
				[0.055, 0.006],
				[0.07, 0.11],
				[0.074, 0.125],
				[0.068, 0.128],
				[0, 0.12],
			],
			18,
		),
		null,
		{ color: '#4f6b45' },
	);
	for (let i = 0; i < 14; i++) {
		const g = sphere(rr(0.008, 0.014), 6, 5);
		b.add('soil', g, M(rr(-0.045, 0.045), 0.122, rr(-0.045, 0.045), rnd(), rnd(), rnd(), 1, 0.6, 1), {
			color: '#5a3a22',
			ao: 0.7,
		});
	}
	// broad, glossy leaves fanning from the crown
	for (let i = 0; i < 5; i++) {
		const az = i * 2.4 + 0.3;
		const g = petal(rr(0.17, 0.22), rr(0.065, 0.08), { cup: 0.25, bend: -0.3, seg: 5, cols: 4 });
		b.add('leaf', g, M(0, 0.125, 0, 0, az, 0).multiply(M(0, 0, 0, -1.15 + i * 0.05)), { color: '#2c4320' });
	}
	// a bamboo stake and the arching flower spike
	b.add('stem', cyl(0.0025, 0.0025, 0.4, 6), M(0.01, 0.32, -0.01), { color: '#b39a6a' });
	const spikePts: Vec3[] = [
		[0.0, 0.12, 0],
		[0.01, 0.3, -0.005],
		[0.012, 0.42, 0.0],
		[0.06, 0.5, 0.02],
		[0.14, 0.52, 0.04],
		[0.21, 0.47, 0.05],
	];
	const spike = new THREE.CatmullRomCurve3(spikePts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
	b.add('stem', new THREE.TubeGeometry(spike, 40, 0.0028, 5), null, { color: '#4a5a2a' });
	const n = 7;
	for (let i = 0; i < n; i++) {
		const t = 0.5 + (i * 0.5) / n;
		const p = spike.getPoint(t);
		const bud = i >= n - 2;
		if (bud) {
			b.add(
				'orchid',
				sphere(0.011 - (i - n + 2) * 0.003, 10, 8),
				M(p.x, p.y - 0.015, p.z + 0.01, 0, 0, 0, 1, 1.3, 1),
				{
					color: '#e9b8cf',
				},
			);
			continue;
		}
		b.push(M(p.x, p.y - 0.025, p.z + 0.018, 0.15, rr(-0.35, 0.35) + 0.1, rr(-0.2, 0.2)));
		const S = 1 - i * 0.04;
		b.add('stem', cyl(0.0015, 0.0015, 0.03, 4), M(0, 0.015, -0.01, 0.6));
		// dorsal sepal, two lateral sepals, two broad petals, the lip and the column
		b.add('orchid', petal(0.036 * S, 0.02 * S, { cup: 0.25, bend: 0.12 }), M(0, 0, 0, 0, 0, 0));
		for (const s of [-1, 1])
			b.add('orchid', petal(0.036 * S, 0.019 * S, { cup: 0.25, bend: 0.12 }), M(0, 0, 0, 0, 0, s * 2.35));
		for (const s of [-1, 1])
			b.add(
				'orchid',
				petal(0.04 * S, 0.046 * S, { cup: 0.18, bend: 0.1, tip: 0.8 }),
				M(0, 0, 0.002, 0, 0, s * 1.35),
			);
		b.add('orchidLip', petal(0.022 * S, 0.02 * S, { cup: 0.7, bend: 0.4 }), M(0, -0.002, 0.006, 0.2, 0, Math.PI));
		b.add('ceramic', sphere(0.004, 8, 6), M(0, 0.006, 0.007), { color: '#f2e6b0' });
		b.pop();
	}
}
