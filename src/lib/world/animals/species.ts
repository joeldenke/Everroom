// The guests' animals as signed distance shapes (skill `pbr-character-lab`, proportions from `character-3d`): soft,
// blended bodies with carved ears and eye sockets, painted fur, in metres, feet on y = 0, facing +z. Every animal
// shares one rig (hips, neck and tail pivots at the same heights) so walking and sitting work the same for all.
import type { Animal } from '../look';
import { bezier, carve, cone, ellipsoid, type Shape, sphere, squash, tube, union, type Vec3 } from './sdf';

export type Rgb = readonly [number, number, number];
/** sRGB colour (0..1) of the fur at a point on the surface. */
export type Paint = (x: number, y: number, z: number) => Rgb;

export type PartName = 'body' | 'head' | 'armLeft' | 'armRight' | 'legLeft' | 'legRight' | 'tail' | 'scarf';

export interface PartSpec {
	readonly name: PartName;
	/** The joint the part turns about (figure space). */
	readonly pivot: Vec3;
	readonly shape: Shape;
	readonly paint: Paint;
	/** Mesh cell size in metres: finer for the face. */
	readonly cell: number;
	/** How much the fur's grain varies the colour (0..1). */
	readonly grain: number;
}

export interface EyeSpec {
	readonly c: Vec3;
	readonly r: Vec3;
	/** Turned outward about y, radians. */
	readonly out: number;
	readonly iris: Rgb;
}

export interface AnimalSpec {
	readonly parts: readonly PartSpec[];
	readonly eyes: readonly EyeSpec[];
	/** The glossy nose: centre and radii. */
	readonly nose: { readonly c: Vec3; readonly r: Vec3; readonly colour: Rgb };
	/** The middle of the right paw (+x) with the arm hanging; the left is its mirror. */
	readonly paw: Vec3;
}

// ------------------------------------------------------------------ the shared rig
/** Hip joints: legs swing about these. */
export const HIP: Vec3 = [0.12, 0.33, 0];
/** The neck joint: the head turns about it. */
export const NECK: Vec3 = [0, 0.8, 0];
/** Where the tail grows from. */
export const TAIL_ROOT: Vec3 = [0, 0.4, -0.2];

// ------------------------------------------------------------------ colour helpers
const hex = (n: number): Rgb => [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
const mix = (a: Rgb, b: Rgb, t: number): Rgb => {
	const u = Math.min(1, Math.max(0, t));
	return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
};
/** 0 below e0, 1 above e1, smooth between. */
const step = (e0: number, e1: number, x: number): number => {
	const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
	return t * t * (3 - 2 * t);
};
/** Distance from p to the segment a–b, and where along it (0..1). */
function toSegment(p: Vec3, a: Vec3, b: Vec3): [number, number] {
	const ab: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
	const l2 = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2];
	const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1] + (p[2] - a[2]) * ab[2]) / l2));
	const dx = p[0] - a[0] - ab[0] * t;
	const dy = p[1] - a[1] - ab[1] * t;
	const dz = p[2] - a[2] - ab[2] * t;
	return [Math.sqrt(dx * dx + dy * dy + dz * dz), t];
}
const mirror = (p: Vec3, side: number): Vec3 => [p[0] * side, p[1], p[2]];

// ------------------------------------------------------------------ shared shapes
interface Build {
	torso: Vec3;
	hips: Vec3;
	/** Forearm end above the paw. */
	paw: number;
	foot: Vec3;
}

function legShape(side: number, b: Build): Shape {
	const x = HIP[0] * side;
	return union(
		[
			cone([x, HIP[1] + 0.04, -0.01], [x, 0.09, 0.01], 0.085, 0.06),
			ellipsoid([x, b.foot[1] * 0.9, 0.05], [b.foot[0], b.foot[1], b.foot[2]]),
		],
		0.05,
	);
}

/** How far down the arm a point is (0 shoulder, 1 paw), or null if it is not on the arm. */
function onArm(b: Build, x: number, y: number, z: number): number | null {
	const side = x < 0 ? -1 : 1;
	const [d, t] = toSegment([x, y, z], shoulder(b, side), paw(b, side));
	return d < 0.075 && t > 0.25 ? t : null;
}

/** The shoulder joint: the arm turns about it. */
const shoulder = (b: Build, side: number): Vec3 => [b.torso[0] * 0.85 * side, 0.75, 0.03];
const paw = (b: Build, side: number): Vec3 => [b.torso[0] * 1.2 * side, 0.47, 0.11];

function armShape(side: number, b: Build): Shape {
	const x = b.torso[0] * side;
	return union([cone(shoulder(b, side), [x * 1.18, 0.51, 0.1], 0.068, 0.055), sphere(paw(b, side), b.paw)], 0.03);
}

function torsoShape(b: Build): Shape {
	return union(
		[
			ellipsoid([0, 0.57, 0], b.torso),
			ellipsoid([0, 0.42, -0.01], b.hips),
			// a little chest forward, so the profile is not an egg
			ellipsoid([0, 0.63, 0.06], [b.torso[0] * 0.72, b.torso[1] * 0.6, b.torso[2] * 0.75]),
		],
		0.07,
	);
}

/** The scarf: a thick knitted ring round the neck and one end hanging down the chest. */
function scarfShape(ringR: number): Shape {
	const ring: Shape = {
		bs: [0, 0.8, 0.01, ringR + 0.07],
		d(x, y, z) {
			const q = Math.hypot(x, (z - 0.01) * 0.92) - ringR;
			const h = (y - 0.8 - z * 0.12) / 0.75;
			return Math.hypot(q, h) * 0.75 - 0.055;
		},
	};
	const end = squash(
		cone([0.08, 0.79, ringR + 0.03], [0.12, 0.56, ringR + 0.09], 0.055, 0.05),
		[0.1, 0.68, 0.2],
		[1, 1, 0.45],
		[0.25, 0, -0.18],
	);
	return union([ring, end], 0.03);
}
/** Knit ribs across the scarf: white, shaded by AO; the wool colour comes from the material. */
const scarfPaint: Paint = (x, y, z) => {
	const rib = 0.5 + 0.5 * Math.sin(Math.atan2(x, z) * 28 + y * 90);
	const v = 0.86 + 0.14 * rib;
	return [v, v, v];
};

/** Eye placement: on the head's surface at (x, y), sunk into it by a share of its depth. */
function eyeAt(head: Shape, x: number, y: number, r: Vec3, sink: number): Vec3 {
	let z = 0.5;
	while (z > -0.2 && head.d(x, y, z) > 0) z -= 0.002;
	return [x, y, z - r[2] * sink];
}

/** The head with sockets for its eyes, and the eyes themselves. */
function withEyes(
	head: Shape,
	at: { x: number; y: number; r: Vec3; sink: number; out: number; iris: Rgb },
): { head: Shape; eyes: EyeSpec[] } {
	const eyes: EyeSpec[] = [];
	let socketed = head;
	for (const side of [-1, 1]) {
		const c = eyeAt(head, at.x * side, at.y, at.r, at.sink);
		eyes.push({ c, r: at.r, out: at.out * side, iris: at.iris });
		socketed = carve(socketed, ellipsoid(c, [at.r[0] * 1.08, at.r[1] * 1.08, at.r[2] * 1.2]), 0.012);
	}
	return { head: socketed, eyes };
}

/** A tall ear: a round cone flattened front to back, turned to face forward and out, hollowed at the front. */
interface Ear {
	readonly base: Vec3;
	readonly tip: Vec3;
	readonly r1: number;
	readonly r2: number;
	readonly flat: number;
	/** How wide the hollow is, as a share of the ear. */
	readonly hollow: number;
	/** Turned about y: + faces out to the right. */
	readonly face: number;
}

const earFront = (e: Ear): Vec3 => [Math.sin(e.face), 0, Math.cos(e.face)];

function earShape(e: Ear): Shape {
	const solid = squash(cone(e.base, e.tip, e.r1, e.r2), e.base, [1, 1, e.flat], [0, e.face, 0]);
	const f = earFront(e);
	const near = (r: number, along: number): Vec3 => {
		const q = lerp3(e.base, e.tip, along);
		const out = r * e.flat * 0.85;
		return [q[0] + f[0] * out, q[1] + f[1] * out, q[2] + f[2] * out];
	};
	const a = near(e.r1, 0.12);
	const b = near(e.r2, 0.86);
	const hollow = squash(cone(a, b, e.r1 * e.hollow, e.r2 * e.hollow), a, [1, 1, e.flat * 0.75], [0, e.face, 0]);
	return carve(solid, hollow, 0.012);
}

/** Where a point lies on the ear: along it (0 base, 1 tip) and how far to the front (−1 back, 1 front); null off it. */
function onEar(e: Ear, x: number, y: number, z: number): { t: number; front: number; across: number } | null {
	const [d, t] = toSegment([x, y, z], e.base, e.tip);
	const r = e.r1 + (e.r2 - e.r1) * t;
	if (t < 0.08 || d > r + 0.015) return null;
	const q = lerp3(e.base, e.tip, t);
	const f = earFront(e);
	const px = x - q[0];
	const py = y - q[1];
	const pz = z - q[2];
	const front = (px * f[0] + py * f[1] + pz * f[2]) / Math.max(r * e.flat, 1e-6);
	const across = Math.sqrt(Math.max(0, d * d - front * front * r * e.flat * r * e.flat)) / r;
	return { t, front, across };
}

const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [
	a[0] + (b[0] - a[0]) * t,
	a[1] + (b[1] - a[1]) * t,
	a[2] + (b[2] - a[2]) * t,
];

// ------------------------------------------------------------------ fox
const FOX = {
	coat: hex(0xb45a2a),
	coatDeep: hex(0x8e3f1c),
	cream: hex(0xeadfcd),
	sock: hex(0x2a1d17),
	earBack: hex(0x3a2419),
	iris: hex(0xc98a2c),
};

function fox(): AnimalSpec {
	const b: Build = { torso: [0.26, 0.3, 0.23], hips: [0.24, 0.16, 0.22], paw: 0.058, foot: [0.068, 0.05, 0.12] };
	const earDefs: Ear[] = [-1, 1].map((s) => ({
		base: mirror([0.12, 1.1, -0.02], s),
		tip: mirror([0.215, 1.39, -0.05], s),
		r1: 0.095,
		r2: 0.03,
		flat: 0.5,
		hollow: 0.62,
		face: 0.3 * s,
	}));
	const ears = earDefs.map(earShape);
	const skull = union(
		[
			ellipsoid([0, 1.0, 0], [0.245, 0.215, 0.215]),
			// cheek tufts that point out and down, the fox's ruff
			cone([0.17, 0.92, 0.05], [0.27, 0.86, 0.02], 0.06, 0.018),
			cone([-0.17, 0.92, 0.05], [-0.27, 0.86, 0.02], 0.06, 0.018),
			// the ruff: soft cheeks that flare out under the eyes
			ellipsoid([0.15, 0.92, 0.04], [0.12, 0.09, 0.11], [0, 0, 0.35]),
			ellipsoid([-0.15, 0.92, 0.04], [0.12, 0.09, 0.11], [0, 0, -0.35]),
			cone([0, 0.96, 0.1], [0, 0.915, 0.33], 0.085, 0.03),
			ellipsoid([0, 0.885, 0.16], [0.07, 0.042, 0.1]),
			...ears,
		],
		0.055,
	);
	const { head, eyes } = withEyes(skull, {
		x: 0.1,
		y: 1.0,
		r: [0.034, 0.04, 0.03],
		sink: 0.45,
		out: 0.28,
		iris: FOX.iris,
	});
	const headPaint: Paint = (x, y, z) => {
		const ax = Math.abs(x);
		const on = onEar(earDefs[x < 0 ? 0 : 1], x, y, z);
		if (on) {
			// ears: dark backs, cream fur in the hollow, the rim rust, a black tip
			const inner = step(0.0, 0.35, on.front) * step(0.75, 0.5, on.across);
			const back = mix(FOX.coat, FOX.earBack, step(0.3, 0.6, on.t));
			return mix(mix(back, FOX.cream, inner), FOX.sock, step(0.78, 0.9, on.t) * (1 - inner));
		}
		// cream cheeks and jaw below a line that rises toward the ears; rust on the top of the snout
		const line = 0.925 - z * 0.12 + ax * 0.18;
		const cheek = step(line + 0.01, line - 0.02, y) * step(-0.02, 0.06, z);
		const base = mix(FOX.coat, FOX.coatDeep, step(1.0, 1.15, y) * 0.5);
		return mix(base, FOX.cream, cheek);
	};
	const bodyPaint: Paint = (x, y, z) => {
		const ax = Math.abs(x);
		const arm = onArm(b, x, y, z);
		if (arm !== null) return mix(FOX.coat, FOX.sock, step(0.45, 0.7, arm));
		const bib = step(0.14, 0.08, ax) * step(0.04, 0.12, z) * step(0.42, 0.52, y);
		return mix(mix(FOX.coat, FOX.coatDeep, step(0.0, -0.2, z) * 0.4), FOX.cream, bib);
	};
	const legPaint: Paint = (_x, y) => mix(FOX.sock, FOX.coat, step(0.2, 0.3, y));
	const tailPts = bezier([0, 0.4, -0.19], [0, 0.26, -0.4], [0.04, 0.24, -0.62], [0.1, 0.42, -0.74], 8);
	const tailRadii = tailPts.map((_, i) => {
		const t = i / (tailPts.length - 1);
		return 0.045 + 0.085 * Math.sin(Math.PI * Math.pow(t, 0.75)) + (t === 1 ? 0.0 : 0);
	});
	const tailEnd = tailPts[tailPts.length - 1];
	const tailPaint: Paint = (x, y, z) => {
		const tip = Math.hypot(x - tailEnd[0], y - tailEnd[1], z - tailEnd[2]);
		return mix(FOX.cream, mix(FOX.coat, FOX.coatDeep, 0.3), step(0.1, 0.16, tip));
	};
	return {
		parts: [
			...legs(b, legPaint, 0.35),
			...arms(b, bodyPaint, 0.35),
			{ name: 'body', pivot: [0, 0, 0], shape: torsoShape(b), paint: bodyPaint, cell: 0.018, grain: 0.35 },
			{ name: 'head', pivot: NECK, shape: head, paint: headPaint, cell: 0.012, grain: 0.3 },
			{
				name: 'tail',
				pivot: TAIL_ROOT,
				shape: fluff(tube(tailPts, tailRadii, 0.03), 0.008, 34),
				paint: tailPaint,
				cell: 0.018,
				grain: 0.45,
			},
			{ name: 'scarf', pivot: [0, 0, 0], shape: scarfShape(0.165), paint: scarfPaint, cell: 0.018, grain: 0 },
		],
		eyes,
		nose: { c: [0, 0.918, 0.355], r: [0.032, 0.026, 0.024], colour: hex(0x1c1412) },
		paw: paw(b, 1),
	};
}

// ------------------------------------------------------------------ badger
const BADGER = {
	coat: hex(0x8f8a82),
	coatDark: hex(0x6a655f),
	black: hex(0x221e1b),
	white: hex(0xe6e0d4),
	iris: hex(0x3a2a20),
};

function badger(): AnimalSpec {
	const b: Build = { torso: [0.29, 0.3, 0.25], hips: [0.28, 0.17, 0.24], paw: 0.062, foot: [0.075, 0.05, 0.12] };
	const ears = [-1, 1].map((s) =>
		squash(
			ellipsoid(mirror([0.19, 1.1, -0.07], s), [0.055, 0.05, 0.05]),
			mirror([0.19, 1.1, -0.07], s),
			[1, 1, 0.5],
			[0, 0.5 * s, 0],
		),
	);
	const skull = union(
		[
			ellipsoid([0, 0.99, -0.01], [0.245, 0.2, 0.23]),
			ellipsoid([0.12, 0.9, 0.04], [0.12, 0.09, 0.12]),
			ellipsoid([-0.12, 0.9, 0.04], [0.12, 0.09, 0.12]),
			// a long, broad wedge of a snout
			cone([0, 0.96, 0.08], [0, 0.9, 0.33], 0.11, 0.04),
			...ears,
		],
		0.06,
	);
	const { head, eyes } = withEyes(skull, {
		x: 0.092,
		y: 0.985,
		r: [0.028, 0.032, 0.025],
		sink: 0.45,
		out: 0.22,
		iris: BADGER.iris,
	});
	const nose: Vec3 = [0.035, 0.93, 0.33];
	const earPt: Vec3 = [0.18, 1.1, -0.05];
	const headPaint: Paint = (x, y, z) => {
		const ax = Math.abs(x);
		const p: Vec3 = [ax, y, z];
		if (Math.hypot(ax - 0.19, y - 1.1, z + 0.07) < 0.075)
			return mix(BADGER.black, BADGER.white, step(1.11, 1.135, y));
		// a black stripe from the nose through each eye to the ear, white between and below, grey behind
		const [d, t] = toSegment(p, nose, earPt);
		const width = 0.035 + 0.075 * t;
		const stripe = step(width + 0.006, width - 0.006, d);
		const lineX = nose[0] + (earPt[0] - nose[0]) * t;
		const lineY = nose[1] + (earPt[1] - nose[1]) * t;
		const around = ax < lineX || y < lineY ? BADGER.white : BADGER.coat;
		const back = step(-0.02, -0.1, z);
		return mix(mix(around, BADGER.black, stripe), BADGER.coat, back * step(0.1, 0.16, ax) * (1 - stripe));
	};
	const bodyPaint: Paint = (x, y, z) => {
		const arm = onArm(b, x, y, z);
		if (arm !== null) return mix(BADGER.coat, BADGER.black, step(0.3, 0.55, arm));
		const belly = step(0.04, 0.12, z) * step(0.62, 0.52, y);
		const back = step(0.0, -0.2, z);
		return mix(mix(BADGER.coat, BADGER.coatDark, back * 0.5), BADGER.black, belly * 0.85);
	};
	const legPaint: Paint = () => BADGER.black;
	return {
		parts: [
			...legs(b, legPaint, 0.25),
			...arms(b, bodyPaint, 0.5),
			{ name: 'body', pivot: [0, 0, 0], shape: torsoShape(b), paint: bodyPaint, cell: 0.018, grain: 0.5 },
			{ name: 'head', pivot: NECK, shape: head, paint: headPaint, cell: 0.012, grain: 0.3 },
			{
				name: 'tail',
				pivot: TAIL_ROOT,
				shape: fluff(cone([0, 0.4, -0.2], [0, 0.36, -0.36], 0.055, 0.03), 0.006, 40),
				paint: () => mix(BADGER.coat, BADGER.white, 0.25),
				cell: 0.013,
				grain: 0.5,
			},
			{ name: 'scarf', pivot: [0, 0, 0], shape: scarfShape(0.185), paint: scarfPaint, cell: 0.018, grain: 0 },
		],
		eyes,
		nose: { c: [0, 0.905, 0.365], r: [0.04, 0.03, 0.026], colour: hex(0x161211) },
		paw: paw(b, 1),
	};
}

// ------------------------------------------------------------------ hare
const HARE = {
	coat: hex(0x9c7b5a),
	coatDark: hex(0x6e5238),
	white: hex(0xebe4d6),
	inner: hex(0xd6b3a0),
	tip: hex(0x231b16),
	nose: hex(0x8a5a52),
	iris: hex(0xb8792a),
};

function hare(): AnimalSpec {
	const b: Build = { torso: [0.235, 0.3, 0.22], hips: [0.25, 0.18, 0.24], paw: 0.05, foot: [0.07, 0.048, 0.17] };
	const earDefs: Ear[] = [-1, 1].map((s) => ({
		base: mirror([0.075, 1.12, -0.04], s),
		tip: mirror([0.15, 1.6, -0.11], s),
		r1: 0.06,
		r2: 0.05,
		flat: 0.62,
		hollow: 0.6,
		face: 0.22 * s,
	}));
	const ears = earDefs.map(earShape);
	const skull = union(
		[
			ellipsoid([0, 1.0, 0.01], [0.22, 0.215, 0.215]),
			ellipsoid([0.1, 0.93, 0.07], [0.1, 0.085, 0.1]),
			ellipsoid([-0.1, 0.93, 0.07], [0.1, 0.085, 0.1]),
			// a short, soft muzzle: two whisker pads and a chin
			ellipsoid([0.038, 0.915, 0.19], [0.055, 0.045, 0.055]),
			ellipsoid([-0.038, 0.915, 0.19], [0.055, 0.045, 0.055]),
			ellipsoid([0, 0.875, 0.16], [0.05, 0.035, 0.05]),
			...ears,
		],
		0.05,
	);
	const { head, eyes } = withEyes(skull, {
		x: 0.112,
		y: 1.0,
		r: [0.036, 0.042, 0.032],
		sink: 0.45,
		out: 0.4,
		iris: HARE.iris,
	});
	const headPaint: Paint = (x, y, z) => {
		const ax = Math.abs(x);
		const on = onEar(earDefs[x < 0 ? 0 : 1], x, y, z);
		if (on) {
			const hollow = step(0.0, 0.35, on.front) * step(0.75, 0.5, on.across);
			return mix(mix(HARE.coat, HARE.inner, hollow), HARE.tip, step(0.82, 0.92, on.t));
		}
		const muzzle = step(0.15, 0.19, z) * step(0.95, 0.92, y);
		const eyeRing = step(0.06, 0.045, Math.hypot(ax - 0.112, y - 1.0)) * step(0.05, 0.1, z) * 0.6;
		return mix(mix(HARE.coat, HARE.white, Math.max(muzzle, eyeRing)), HARE.coatDark, step(1.08, 1.2, y) * 0.4);
	};
	const bodyPaint: Paint = (x, y, z) => {
		const belly = step(0.05, 0.14, z) * step(0.68, 0.55, y) * step(0.16, 0.08, Math.abs(x));
		return mix(mix(HARE.coat, HARE.coatDark, step(0.0, -0.2, z) * 0.5), HARE.white, belly);
	};
	const legPaint: Paint = (_x, y, z) => mix(HARE.coat, HARE.white, step(0.06, 0.02, y) * step(0.05, 0.12, z) * 0.6);
	return {
		parts: [
			...legs(b, legPaint, 0.4),
			...arms(b, bodyPaint, 0.55),
			{ name: 'body', pivot: [0, 0, 0], shape: torsoShape(b), paint: bodyPaint, cell: 0.018, grain: 0.55 },
			{ name: 'head', pivot: NECK, shape: head, paint: headPaint, cell: 0.012, grain: 0.4 },
			{
				name: 'tail',
				pivot: TAIL_ROOT,
				shape: fluff(sphere([0, 0.42, -0.26], 0.07), 0.01, 30),
				paint: () => HARE.white,
				cell: 0.012,
				grain: 0.2,
			},
			{ name: 'scarf', pivot: [0, 0, 0], shape: scarfShape(0.16), paint: scarfPaint, cell: 0.018, grain: 0 },
		],
		eyes,
		nose: { c: [0, 0.942, 0.228], r: [0.022, 0.016, 0.014], colour: HARE.nose },
		paw: paw(b, 1),
	};
}

// ------------------------------------------------------------------ shared parts
function legs(b: Build, paint: Paint, grain: number): PartSpec[] {
	return [
		{ name: 'legLeft', pivot: [-HIP[0], HIP[1], HIP[2]], shape: legShape(-1, b), paint, cell: 0.016, grain },
		{ name: 'legRight', pivot: HIP, shape: legShape(1, b), paint, cell: 0.016, grain },
	];
}

/** Both arms, painted like the body they belong to. */
function arms(b: Build, paint: Paint, grain: number): PartSpec[] {
	return [
		{ name: 'armLeft', pivot: shoulder(b, -1), shape: armShape(-1, b), paint, cell: 0.019, grain },
		{ name: 'armRight', pivot: shoulder(b, 1), shape: armShape(1, b), paint, cell: 0.019, grain },
	];
}

/** Soft lumps on the surface, so a tail or ruff reads as fur rather than plastic. */
function fluff(shape: Shape, depth: number, freq: number): Shape {
	return {
		bs: [shape.bs[0], shape.bs[1], shape.bs[2], shape.bs[3] + depth],
		d(x, y, z) {
			const n = Math.sin(x * freq) * Math.sin(y * freq * 1.3 + 1.7) * Math.sin(z * freq * 0.9 + 0.6);
			return shape.d(x, y, z) - depth * n;
		},
	};
}

/** The whole figure as one field (for baked occlusion): every part in its rest pose. */
export function wholeField(spec: AnimalSpec): Shape {
	return union(
		spec.parts.map((p) => p.shape),
		0,
	);
}

export const SPECIES: Readonly<Record<Animal, () => AnimalSpec>> = { fox, badger, hare };
