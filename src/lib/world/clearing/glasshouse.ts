// The glasshouse in the garden: a Victorian lean of white-painted glazing bars on a brick plinth, a glass gable with
// a door, iron cresting along the ridge, staging benches full of plants and two lanterns lit inside.
import * as THREE from 'three';
import { M, box, cyl, lathe, petal, rnd, rr, sphere, torus, type Batch } from '../cafe/kit';
import { fern, lantern, palm } from '../cafe/decor';
import { K, outdoors, put, slab, type ClearingRecord } from './parts';

/** Where the glasshouse stands (metres); its door gable faces +z. */
export const GLASSHOUSE = {
	x: 6.3,
	z: 0.4,
	w: 3.8,
	l: 5.6,
	plinth: 0.62,
	eave: 2.45,
	pitch: (34 * Math.PI) / 180,
} as const;
const { w: GW, l: GL, plinth: GP, eave: GE, pitch } = GLASSHOUSE;
const RIDGE = GE + (GW / 2) * Math.tan(pitch);
const WHITE = '#f1ece2';
const T = { color: WHITE };
/** Door gap in the front gable. */
const DOOR = { x0: -0.47, x1: 0.47, y1: 2.15 } as const;

const roofY = (x: number): number => GE + (GW / 2 - Math.abs(x)) * Math.tan(pitch);

function brickWall(b: Batch, x0: number, x1: number, z0: number, z1: number): void {
	slab(b, K.brick, [x0, x1], [0, GP], [z0, z1], { color: '#8a4a34' });
	// a white sill along its top
	slab(b, K.trim, [x0 - 0.03, x1 + 0.03], [GP, GP + 0.07], [z0 - 0.03, z1 + 0.03], T);
}

/** A gable end of bars and glass, in a frame where the gable lies in z = 0, x across, facing +z. */
function gableEnd(b: Batch, door: boolean): void {
	const shape = new THREE.Shape();
	shape.moveTo(-GW / 2, GP + 0.07);
	shape.lineTo(GW / 2, GP + 0.07);
	shape.lineTo(GW / 2, GE);
	shape.lineTo(0, RIDGE);
	shape.lineTo(-GW / 2, GE);
	shape.closePath();
	put(b, K.glass, new THREE.ShapeGeometry(shape), M(0, 0, 0), { color: '#ffffff', ao: 1 });
	const n = 6;
	for (let i = 1; i < n; i++) {
		const x = -GW / 2 + (GW * i) / n;
		if (door && x > DOOR.x0 - 0.05 && x < DOOR.x1 + 0.05) continue;
		const y1 = roofY(x);
		slab(b, K.trim, [x - 0.025, x + 0.025], [GP + 0.07, y1], [-0.035, 0.035], T);
	}
	// a transom bar and a collar at the eaves
	slab(b, K.trim, [-GW / 2, door ? DOOR.x0 : GW / 2], [1.62, 1.66], [-0.03, 0.03], T);
	if (door) slab(b, K.trim, [DOOR.x1, GW / 2], [1.62, 1.66], [-0.03, 0.03], T);
	slab(b, K.trim, [-GW / 2, GW / 2], [GE - 0.05, GE + 0.03], [-0.04, 0.04], T);
	// barge boards along the roof line
	const len = GW / 2 / Math.cos(pitch);
	for (const s of [-1, 1])
		put(b, K.trim, box(len + 0.12, 0.09, 0.07), M((s * GW) / 4, (GE + RIDGE) / 2 + 0.04, 0, 0, 0, -s * pitch), T);
	if (door) {
		slab(b, K.trim, [DOOR.x0 - 0.06, DOOR.x0], [0, DOOR.y1 + 0.06], [-0.05, 0.05], T);
		slab(b, K.trim, [DOOR.x1, DOOR.x1 + 0.06], [0, DOOR.y1 + 0.06], [-0.05, 0.05], T);
		slab(b, K.trim, [DOOR.x0 - 0.06, DOOR.x1 + 0.06], [DOOR.y1, DOOR.y1 + 0.08], [-0.05, 0.05], T);
		// the door: a white frame with four panes and a kick panel
		const dz = 0.02;
		slab(b, K.trim, [DOOR.x0, DOOR.x0 + 0.07], [0, DOOR.y1], [dz - 0.025, dz + 0.025], T);
		slab(b, K.trim, [DOOR.x1 - 0.07, DOOR.x1], [0, DOOR.y1], [dz - 0.025, dz + 0.025], T);
		slab(b, K.trim, [DOOR.x0, DOOR.x1], [DOOR.y1 - 0.07, DOOR.y1], [dz - 0.025, dz + 0.025], T);
		slab(b, K.trim, [DOOR.x0, DOOR.x1], [0, 0.55], [dz - 0.025, dz + 0.025], T);
		slab(b, K.trim, [DOOR.x0, DOOR.x1], [1.3, 1.34], [dz - 0.02, dz + 0.02], T);
		slab(b, K.trim, [-0.02, 0.02], [0.55, DOOR.y1], [dz - 0.02, dz + 0.02], T);
		put(b, K.brass, sphere(0.025, 10, 8), M(DOOR.x1 - 0.12, 1.0, dz + 0.05), { color: '#ffffff', ao: 1 });
		// a little pediment over the door
		const ped = new THREE.Shape();
		ped.moveTo(-0.62, 0);
		ped.lineTo(0.62, 0);
		ped.lineTo(0, 0.3);
		ped.closePath();
		put(
			b,
			K.trim,
			new THREE.ExtrudeGeometry(ped, { depth: 0.08, bevelEnabled: false }),
			M(0, DOOR.y1 + 0.08, -0.02),
			T,
		);
	}
}

/** A side wall of glass between posts, in a frame where the wall lies in x = 0 facing +x, along z. */
function sideWall(b: Batch): void {
	put(b, K.glass, new THREE.PlaneGeometry(GL, GE - GP - 0.07), M(0, (GE + GP + 0.07) / 2, 0, 0, Math.PI / 2, 0), {
		color: '#ffffff',
		ao: 1,
	});
	const n = 8;
	for (let i = 0; i <= n; i++) {
		const z = -GL / 2 + (GL * i) / n;
		const corner = i === 0 || i === n;
		const r = corner ? 0.055 : 0.025;
		slab(b, K.trim, [-0.04, corner ? 0.06 : 0.04], [GP + 0.07, GE], [z - r, z + r], T);
	}
	slab(b, K.trim, [-0.03, 0.03], [1.62, 1.66], [-GL / 2, GL / 2], T);
	// the eaves beam and its gutter
	slab(b, K.trim, [-0.06, 0.08], [GE - 0.08, GE + 0.05], [-GL / 2 - 0.05, GL / 2 + 0.05], T);
	put(b, K.trim, cyl(0.055, 0.055, GL + 0.14, 12, true), M(0.14, GE - 0.02, 0, Math.PI / 2), { color: '#e8e2d6' });
}

/** The glazed roof: glass, rafters, a ridge beam, iron cresting and two finials. */
function roof(b: Batch): void {
	const len = GW / 2 / Math.cos(pitch) + 0.08;
	for (const s of [-1, 1]) {
		b.at(M(0, RIDGE, 0, 0, 0, -s * pitch), () => {
			put(b, K.glass, new THREE.PlaneGeometry(len, GL).rotateX(-Math.PI / 2), M((s * len) / 2, 0.01, 0), {
				color: '#ffffff',
				ao: 1,
			});
			const n = 8;
			for (let i = 0; i <= n; i++) {
				const z = -GL / 2 + (GL * i) / n;
				slab(b, K.trim, s > 0 ? [0, len] : [-len, 0], [-0.05, 0.03], [z - 0.025, z + 0.025], T);
			}
			slab(
				b,
				K.trim,
				s > 0 ? [len * 0.5 - 0.02, len * 0.5 + 0.02] : [-len * 0.5 - 0.02, -len * 0.5 + 0.02],
				[-0.03, 0.025],
				[-GL / 2, GL / 2],
				T,
			);
		});
	}
	slab(b, K.trim, [-0.06, 0.06], [RIDGE - 0.08, RIDGE + 0.1], [-GL / 2 - 0.08, GL / 2 + 0.08], T);
	// cresting: small iron spears with a loop between each pair
	for (let z = -GL / 2 + 0.1; z <= GL / 2 - 0.05; z += 0.2) {
		put(b, K.iron, box(0.014, 0.2, 0.014), M(0, RIDGE + 0.2, z), { color: '#ffffff', ao: 1 });
		put(b, K.iron, sphere(0.022, 8, 6), M(0, RIDGE + 0.31, z), { color: '#ffffff', ao: 1 });
		put(b, K.iron, torus(0.06, 0.007, 4, 14), M(0, RIDGE + 0.2, z + 0.1, 0, Math.PI / 2, 0), {
			color: '#ffffff',
			ao: 1,
		});
	}
	slab(b, K.iron, [-0.01, 0.01], [RIDGE + 0.1, RIDGE + 0.13], [-GL / 2, GL / 2], { color: '#ffffff', ao: 1 });
	const finial: [number, number][] = [
		[0.0, 0],
		[0.06, 0.0],
		[0.06, 0.08],
		[0.035, 0.12],
		[0.05, 0.22],
		[0.02, 0.3],
		[0.035, 0.38],
		[0.0, 0.62],
	];
	for (const s of [-1, 1]) put(b, K.trim, lathe(finial, 14), M(0, RIDGE + 0.08, s * (GL / 2 + 0.02)), T);
}

/** A pot of pelargoniums: a mound of round leaves with flower heads. */
function pelargonium(b: Batch, color: string): void {
	put(b, K.matte, cyl(0.1, 0.075, 0.16, 12), M(0, 0.08, 0), { color: '#a35a3a' });
	for (let i = 0; i < 10; i++)
		put(
			b,
			K.leaf,
			sphere(rr(0.06, 0.09), 8, 6),
			M(rr(-0.1, 0.1), 0.2 + rr(0, 0.12), rr(-0.1, 0.1), 0, 0, 0, 1, 0.6, 1),
			{
				color: new THREE.Color('#3f6a2c').offsetHSL(rr(-0.02, 0.02), 0, rr(-0.05, 0.04)),
			},
		);
	for (let i = 0; i < 4; i++)
		put(b, K.bloom, sphere(rr(0.045, 0.06), 10, 8), M(rr(-0.1, 0.1), 0.36 + rr(0, 0.08), rr(-0.1, 0.1)), {
			color: new THREE.Color(color).offsetHSL(0, 0, rr(-0.05, 0.05)),
		});
}

/** A potted lemon tree. */
function lemonTree(b: Batch): void {
	put(
		b,
		K.matte,
		lathe(
			[
				[0, 0],
				[0.24, 0],
				[0.3, 0.42],
				[0.33, 0.45],
				[0, 0.44],
			],
			16,
		),
		null,
		{ color: '#9a5636' },
	);
	put(b, K.bark, cyl(0.025, 0.035, 0.9, 8), M(0, 0.85, 0), { color: '#6a5a44' });
	const leaf = petal(0.1, 0.05, { cup: 0.2, seg: 2, cols: 1 });
	for (let i = 0; i < 420; i++) {
		const v = new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-1, 1))
			.normalize()
			.multiplyScalar(0.45 * Math.cbrt(rnd()));
		put(b, K.leaf, leaf, M(v.x, 1.45 + v.y * 0.8, v.z, rr(-1.5, 1.5), rnd() * 6, rr(-1, 1)), {
			color: new THREE.Color('#2e5224').offsetHSL(0, 0, rr(-0.04, 0.05)),
		});
	}
	for (let i = 0; i < 9; i++) {
		const a = rnd() * Math.PI * 2;
		put(
			b,
			K.bloom,
			sphere(0.04, 10, 8),
			M(Math.cos(a) * 0.42, 1.35 + rr(-0.2, 0.3), Math.sin(a) * 0.42, 0, 0, 0, 1, 1.25, 1),
			{
				color: '#e8c23a',
			},
		);
	}
}

/** Staging bench along z, top at 0.82 m, x0..x1 deep. */
function bench(b: Batch, x0: number, x1: number, z0: number, z1: number): void {
	for (let x = x0; x < x1 - 0.02; x += 0.12)
		slab(b, K.wood, [x + 0.01, x + 0.11], [0.79, 0.82], [z0, z1], {
			color: new THREE.Color('#8a6a4a').offsetHSL(0, 0, rr(-0.05, 0.03)),
			axis: 2,
		});
	for (let z = z0 + 0.1; z < z1; z += 1.2)
		for (const x of [x0 + 0.05, x1 - 0.05])
			slab(b, K.wood, [x - 0.03, x + 0.03], [0, 0.79], [z - 0.03, z + 0.03], { color: '#6a4e34' });
}

function interior(b: Batch, C: ClearingRecord): void {
	// a brick floor and a gravel walk
	slab(b, K.brick, [-GW / 2 + 0.2, GW / 2 - 0.2], [0, 0.02], [-GL / 2 + 0.2, GL / 2 - 0.2], { color: '#7a4434' });
	const bx = GW / 2 - 0.24;
	for (const s of [-1, 1]) {
		const [x0, x1] = s > 0 ? [bx - 0.8, bx] : [-bx, -bx + 0.8];
		bench(b, x0, x1, -GL / 2 + 0.3, GL / 2 - 0.3);
		const cx = (x0 + x1) / 2;
		for (let z = -GL / 2 + 0.55; z < GL / 2 - 0.4; z += rr(0.42, 0.6)) {
			const pick = rnd();
			b.at(M(cx + rr(-0.18, 0.18), 0.82, z, 0, rnd() * 6, 0), () => {
				if (pick < 0.4)
					outdoors(b, () => {
						fern(b, C.X, rr(0.7, 0.95), '#a35a3a');
					});
				else pelargonium(b, ['#c8323c', '#e46a8a', '#f2eee6', '#b04a7f'][Math.floor(rnd() * 4)] ?? '#c8323c');
			});
		}
		// pots under the bench
		for (let z = -GL / 2 + 0.5; z < GL / 2 - 0.5; z += 0.7)
			put(b, K.matte, cyl(0.1, 0.08, 0.18, 12), M(cx + rr(-0.15, 0.15), 0.11, z), { color: '#9a5636' });
	}
	b.at(M(0.2, 0.02, -GL / 2 + 0.7), () => {
		lemonTree(b);
	});
	b.at(M(-0.6, 0.02, -GL / 2 + 0.6), () => {
		outdoors(b, () => {
			palm(b, C.X);
		});
	});
	// two lanterns hung from the ridge
	for (const [z, shadow] of [
		[GL / 4, true],
		[-GL / 4, false],
	] as const)
		b.at(M(0, RIDGE - 0.95, z), () => {
			outdoors(b, () => {
				lantern(b, C.X, {
					r: 0.1,
					h: 0.24,
					chain: 0.5,
					metal: K.iron,
					light: { type: 'point', cd: 70, k: 2300, shadow },
				});
			});
		});
}

export function buildGlasshouse(b: Batch, C: ClearingRecord): void {
	b.at(M(GLASSHOUSE.x, 0, GLASSHOUSE.z, 0, -0.12, 0), () => {
		brickWall(b, -GW / 2, GW / 2, -GL / 2, -GL / 2 + 0.24);
		brickWall(b, -GW / 2, DOOR.x0 - 0.06, GL / 2 - 0.24, GL / 2);
		brickWall(b, DOOR.x1 + 0.06, GW / 2, GL / 2 - 0.24, GL / 2);
		brickWall(b, -GW / 2, -GW / 2 + 0.24, -GL / 2, GL / 2);
		brickWall(b, GW / 2 - 0.24, GW / 2, -GL / 2, GL / 2);
		b.at(M(0, 0, GL / 2 - 0.12), () => {
			gableEnd(b, true);
		});
		b.at(M(0, 0, -GL / 2 + 0.12, 0, Math.PI, 0), () => {
			gableEnd(b, false);
		});
		b.at(M(GW / 2 - 0.12, 0, 0), () => {
			sideWall(b);
		});
		b.at(M(-GW / 2 + 0.12, 0, 0, 0, Math.PI, 0), () => {
			sideWall(b);
		});
		roof(b);
		interior(b, C);
		// a stone step at the door
		slab(b, K.stone, [-0.6, 0.6], [0, 0.1], [GL / 2, GL / 2 + 0.4], { color: '#706c64' });
	});
}
