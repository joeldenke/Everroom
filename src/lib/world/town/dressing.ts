// What the town's fronts have gathered over the years, as in the pictures of it (clearing/square.ts) but light enough
// for a phone: climbing roses on white trellises, flower boxes under the upper windows and the café's wrought-iron
// sign. Leaves and blooms are cards cut from one texture (textures.ts, roses).
import * as THREE from 'three';
import type { Rose } from '../fronts';
import { type At, type Kit, SHAPES, type Vec3 } from './kit';

type Place = (a: At) => THREE.Matrix4;

const IRON = '#1d1c1a';
/** The lit sign's own light, the same by day and in the evening. */
const GLOW = new THREE.Color('#ffd591').multiplyScalar(1.15);
const SIGN_DARK = '#1b2a19';
const BRASS = '#c79a4b';
const LATTICE = '#e6dfd0';
const IDENTITY = new THREE.Matrix4();

/** A round bar bent through `points`. */
function bent(kit: Kit, at: Place, bucket: string, points: readonly Vec3[], r: number, segments: number, tint: string) {
	const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
	const g = new THREE.TubeGeometry(curve, segments, r, 4);
	kit.put(bucket, g, at({}), tint);
	g.dispose();
	return curve;
}

/** A card of leaves and blooms at `p`, facing out from the wall, a little turned and lit from above. */
function spray(kit: Kit, at: Place, p: Vec3, size: number, rnd: () => number): void {
	const g = new THREE.PlaneGeometry(size, size);
	g.rotateZ(rnd() * Math.PI * 2);
	const place = at({ p, r: [(rnd() - 0.7) * 1.1, (rnd() - 0.5) * 1.3, 0] });
	g.applyMatrix4(place);
	const out = new THREE.Vector3(0, 0.5, 1).transformDirection(at({}));
	const n = g.getAttribute('normal');
	for (let i = 0; i < n.count; i++) n.setXYZ(i, out.x, out.y, out.z);
	kit.put('rose', g, IDENTITY, new THREE.Color().setScalar(0.7 + rnd() * 0.3), 0);
	g.dispose();
}

/** A climbing rose: woody stems up a trellis beside the door, arching over it at `top`. `at` is the façade. */
export function climbingRose(kit: Kit, at: Place, { x, side }: Rose, top: number, rnd: () => number): void {
	const spread = (d: number): number => (rnd() - 0.5) * 2 * d;
	for (let i = 0; i < 4; i++)
		kit.put(
			'trim',
			SHAPES.box,
			at({ p: [x - 0.24 + i * 0.16, (top + 0.3) / 2, 0.09], s: [0.025, top - 0.3, 0.02] }),
			LATTICE,
		);
	for (let y = 0.6; y < top; y += 0.4)
		kit.put('trim', SHAPES.box, at({ p: [x, y, 0.11], s: [0.56, 0.025, 0.02] }), LATTICE);
	// two stems reach over the door, one stays by the trellis
	for (const reach of [2.1, 1.4, 0.1]) {
		const stem = bent(
			kit,
			at,
			'bark',
			[
				[x + spread(0.1), 0.02, 0.24],
				[x + spread(0.2), 1.1, 0.16],
				[x + spread(0.2), top - 0.35, 0.17],
				[x - side * reach * 0.45, top + 0.12, 0.24],
				[x - side * reach, top + spread(0.08), 0.22],
			],
			0.02,
			14,
			'#4a3a2a',
		);
		for (let t = 0.1; t <= 1; t += 0.075) {
			const p = stem.getPointAt(t);
			spray(kit, at, [p.x + spread(0.12), p.y + spread(0.06), p.z + 0.05 + rnd() * 0.1], 0.42 + rnd() * 0.2, rnd);
		}
	}
	for (const dx of [-0.25, 0.05, 0.3]) spray(kit, at, [x + dx, 0.25, 0.3], 0.5, rnd);
}

/** A flower box on iron brackets under a window: `y` is its rim, `w` its width, painted like the wall. */
export function flowerBox(kit: Kit, at: Place, x: number, y: number, w: number, wood: string, rnd: () => number): void {
	kit.put('trim', SHAPES.box, at({ p: [x, y - 0.09, 0.2], s: [w, 0.18, 0.2] }), wood);
	for (const s of [-1, 1])
		kit.put(
			'iron',
			SHAPES.box,
			at({ p: [x + s * w * 0.36, y - 0.22, 0.14], r: [0.6, 0, 0], s: [0.02, 0.02, 0.24] }),
			IRON,
		);
	const n = 5;
	for (let i = 0; i < n; i++)
		spray(
			kit,
			at,
			[x + ((i + 0.5) / n - 0.5) * w, y + 0.05 + rnd() * 0.06, 0.24 + rnd() * 0.08],
			0.32 + rnd() * 0.1,
			rnd,
		);
}

/** A sign on a wrought-iron arm with a scroll, square to the wall: a cup in brass on both faces, no words. */
export function cupSign(kit: Kit, at: Place, x: number, y: number, paint: string): void {
	const scroll = Array.from({ length: 14 }, (_, i): Vec3 => {
		const a = (i / 13) * Math.PI * 3.2;
		const r = 0.17 * (1 - (i / 13) * 0.8);
		return [x, y + 0.17 - Math.cos(a) * r, 0.3 + Math.sin(a) * r];
	});
	kit.put('iron', SHAPES.box, at({ p: [x, y, 0.52], s: [0.03, 0.03, 1.05] }), IRON);
	bent(kit, at, 'iron', scroll, 0.012, 40, IRON);
	const brace: Vec3[] = [
		[x, y - 0.4, 0.03],
		[x, y - 0.32, 0.2],
		[x, y - 0.03, 0.34],
	];
	bent(kit, at, 'iron', brace, 0.012, 8, IRON);
	for (const z of [0.42, 0.92])
		kit.put('iron', SHAPES.box, at({ p: [x, y - 0.08, z], s: [0.012, 0.16, 0.012] }), IRON);
	// a brass edge round a painted board
	kit.put('door', SHAPES.box, at({ p: [x, y - 0.4, 0.67], s: [0.035, 0.5, 0.72] }), BRASS);
	kit.put('door', SHAPES.box, at({ p: [x, y - 0.4, 0.67], s: [0.05, 0.45, 0.67] }), paint);
	// the cup, its handle and saucer stand out a little on either face
	kit.put('door', SHAPES.cylinder, at({ p: [x, y - 0.37, 0.65], s: [0.075, 0.14, 0.2] }), BRASS);
	kit.put('door', SHAPES.box, at({ p: [x, y - 0.36, 0.78], s: [0.07, 0.07, 0.07] }), BRASS);
	kit.put('door', SHAPES.box, at({ p: [x, y - 0.47, 0.65], s: [0.075, 0.018, 0.34] }), BRASS);
}

/** The lit sign flat on the wall over the café's door, seen across the square: a dark cup on a glowing board, no words. */
export function litSign(kit: Kit, at: Place, x: number, y: number): void {
	kit.put('door', SHAPES.box, at({ p: [x, y, 0.06], s: [2.1, 0.84, 0.06] }), SIGN_DARK);
	kit.put('sign', SHAPES.box, at({ p: [x, y, 0.08], s: [2.0, 0.74, 0.08] }), GLOW);
	const face = 0.14;
	// the cup narrows towards its foot, over a saucer, with a handle and two wisps of steam
	for (const [dy, w, h] of [
		[0.08, 0.5, 0.1],
		[-0.01, 0.46, 0.1],
		[-0.1, 0.36, 0.1],
		[-0.24, 0.72, 0.05],
	] as const)
		kit.put('door', SHAPES.box, at({ p: [x, y + dy, face], s: [w, h, 0.03] }), SIGN_DARK);
	for (const [dx, dy, w, h] of [
		[0.31, 0.07, 0.14, 0.04],
		[0.36, 0.01, 0.04, 0.15],
		[0.29, -0.06, 0.16, 0.04],
		[-0.09, 0.24, 0.04, 0.13],
		[0.09, 0.24, 0.04, 0.13],
	] as const)
		kit.put('door', SHAPES.box, at({ p: [x + dx, y + dy, face], s: [w, h, 0.03] }), SIGN_DARK);
}
