// The café's room as seen from the square through its shop windows: every table, chair, sofa and lamp stands where it
// does inside (layout.ts, the café's own numbers), in simple shapes. Its light is worked out once per vertex from the
// hanging lamps, so the whole room is one mesh and one draw. frost.ts shows it through the panes.
import * as THREE from 'three';
import {
	BAR_STOOLS,
	CAFE_TABLES,
	CLUB_CHAIR,
	CLUB_CHAIRS,
	COFFEE_TABLES,
	COUNTER,
	type Placed,
	ROOM,
	type Sofa,
	SOFAS,
} from '../layout';
import { type At, type Kit, matrix, seeded, SHAPES, type Vec3 } from './kit';

type Place = (a: At) => THREE.Matrix4;

/** The room is drawn a little smaller than it is, so it stands inside the house's walls and under its upper floor. */
export const FIT: Vec3 = [0.965, 0.9, 0.95];

const OAK = '#a06d48';
const OAK_DARK = '#4a2a17';
const PLASTER = '#e6dac4';
const MOSS = '#38562f';
const OX = '#6d2030';
const LEATHER = '#7a3e1c';
const BRASS = '#c79a4b';
const CERAMIC = '#f4efe4';
const LEAF = '#46692f';
const BOTTLES = ['#2c5234', '#6a3f1a', '#8a5a2a', '#efe7d8', '#5e2a1c'];
const BOOKS = ['#5a2a26', '#2f4030', '#2b3346', '#7a6a4a', '#6e2f3a', '#9a7a52'];
/** Leather for the Chesterfield, then the oxblood and the moss velvet sofas (the order of SOFAS). */
const SOFA_TINTS = [LEATHER, OX, MOSS];

/** The hanging lanterns, as in the café (cafe/scene.ts): where, how high and how bright. */
const LAMPS: readonly { readonly p: Vec3; readonly k: number }[] = [
	{ p: [-2.2, 2.3, -2.9], k: 1.5 },
	{ p: [0.6, 2.3, -2.9], k: 1.2 },
	{ p: [-2.4, 2.35, 0.45], k: 1.7 },
	{ p: [4.2, 2.3, 0.35], k: 1.6 },
	{ p: [1.6, 2.55, 3], k: 1 },
	{ p: [-4.6, 2.5, -1.3], k: 1 },
];
const LAMPLIGHT = new THREE.Color('#ffd6a0');
/** Light that has bounced round the room, so nothing in it is black. */
const AMBIENT = 0.2;

/** Draws the room; `at` places things in the café house's frame. */
export function buildInside(kit: Kit, at: Place): void {
	const room: Place = (a) => matrix(a, at({ s: FIT }));
	const lamps = LAMPS.map(({ p, k }) => ({ p: new THREE.Vector3().setFromMatrixPosition(room({ p })), k }));
	const lit = new THREE.Color();
	const to = new THREE.Vector3();
	const put = (geo: THREE.BufferGeometry, m: THREE.Matrix4, tint: string): void => {
		const own = new THREE.Color(tint);
		kit.put('inside', geo, m, (x, y, z, nx, ny, nz) => {
			let light = 0;
			for (const { p, k } of lamps) {
				to.set(p.x - x, p.y - y, p.z - z);
				const d2 = to.lengthSq();
				// wrapped round the shape a little, as light from a room full of pale walls is
				const facing = Math.max(0, (to.x * nx + to.y * ny + to.z * nz) / Math.sqrt(d2 + 1e-6) + 0.3) / 1.3;
				light += (k * facing) / (1 + d2 * 0.55);
			}
			return lit.copy(LAMPLIGHT).multiplyScalar(light).addScalar(AMBIENT).multiply(own);
		});
	};
	const box = (f: Place, p: Vec3, s: Vec3, tint: string): void => {
		put(SHAPES.box, f({ p, s }), tint);
	};
	/** A round piece: `d` across, `h` high, its middle at `p`. */
	const round = (f: Place, p: Vec3, d: number, h: number, tint: string): void => {
		put(SHAPES.cylinder, f({ p, s: [d, h, d] }), tint);
	};
	const ball = (f: Place, p: Vec3, s: Vec3, tint: string): void => {
		put(SHAPES.sphere, f({ p, s }), tint);
	};
	const glow = (f: Place, p: Vec3, s: Vec3, k: number): void => {
		kit.put('inside', SHAPES.box, f({ p, s }), new THREE.Color('#ffdca6').multiplyScalar(k));
	};
	const standing =
		({ x, z, ry }: Placed): Place =>
		(a) =>
			matrix(a, room({ p: [x, 0, z], r: [0, ry, 0] }));
	const rnd = seeded(43);

	// ---------------------------------------------------------------- the shell, fine enough to show the lamps' light
	const surface = (w: number, h: number, a: At, tint: string): void => {
		const g = new THREE.PlaneGeometry(w, h, Math.ceil(w), Math.ceil(h));
		put(g, room(a), tint);
		g.dispose();
	};
	const PLANK = 0.3;
	for (let i = 0; i < (ROOM.z * 2) / PLANK; i++) {
		const tint = `#${new THREE.Color(OAK).multiplyScalar(0.62 + rnd() * 0.2).getHexString()}`;
		const z = -ROOM.z + (i + 0.5) * PLANK;
		surface(ROOM.x * 2, PLANK, { p: [0, 0.03, z], r: [-Math.PI / 2, 0, 0] }, tint);
	}
	surface(ROOM.x * 2, ROOM.z * 2, { p: [0, ROOM.h, 0], r: [Math.PI / 2, 0, 0] }, PLASTER);
	for (let i = 0; i < 5; i++) box(room, [0, ROOM.h - 0.09, -3.6 + i * 1.8], [ROOM.x * 2, 0.18, 0.2], OAK_DARK);
	const WALLS = [
		{ w: ROOM.x * 2, x: 0, z: -ROOM.z, ry: 0 },
		{ w: ROOM.z * 2, x: -ROOM.x, z: 0, ry: Math.PI / 2 },
		{ w: ROOM.z * 2, x: ROOM.x, z: 0, ry: -Math.PI / 2 },
	];
	for (const { w, x, z, ry } of WALLS) {
		const wall = standing({ x, z, ry });
		surface(w, ROOM.h, { p: [x, ROOM.h / 2, z], r: [0, ry, 0] }, PLASTER);
		// oak wainscot in panels under a rail
		box(wall, [0, 0.5, 0.02], [w, 1, 0.03], OAK_DARK);
		box(wall, [0, 1.02, 0.04], [w, 0.06, 0.08], OAK);
		const n = Math.round(w / 0.75);
		for (let i = 0; i < n; i++) box(wall, [((i + 0.5) / n - 0.5) * w, 0.55, 0.045], [0.55, 0.7, 0.02], OAK);
	}
	// framed landscapes over the Chesterfield
	const east = standing({ x: ROOM.x, z: 0.3, ry: -Math.PI / 2 });
	for (const [x, tint] of [
		[-0.45, '#6f8a5a'],
		[0.45, '#7f93a0'],
	] as const) {
		box(east, [x, 2, 0.03], [0.72, 0.56, 0.04], BRASS);
		box(east, [x, 2, 0.05], [0.6, 0.44, 0.02], tint);
	}

	// ---------------------------------------------------------------- the bar
	const bar = standing({ x: COUNTER.x, z: COUNTER.z, ry: 0 });
	const { length: L, depth: D, height: BH } = COUNTER;
	box(bar, [0, BH / 2, 0], [L, BH, D], OAK_DARK);
	for (let i = 0; i < 7; i++) box(bar, [((i + 0.5) / 7 - 0.5) * L, 0.58, D / 2], [0.58, 0.68, 0.04], OAK);
	box(bar, [0, BH, 0.03], [L + 0.1, 0.05, D + 0.12], '#ece7de');
	box(bar, [0, 0.18, D / 2 + 0.12], [L, 0.04, 0.04], BRASS);
	// a cake dome and cups on the counter
	round(bar, [1.5, BH + 0.1, 0], 0.3, 0.12, CERAMIC);
	round(bar, [1.5, BH + 0.2, 0], 0.22, 0.1, '#7a4326');
	for (const x of [-1.6, -0.3, 0.4]) round(bar, [x, BH + 0.06, 0.12], 0.08, 0.07, CERAMIC);
	// the back bar: a cupboard with the espresso machine, a mirror's brass and shelves of bottles and jars
	const back = standing({ x: COUNTER.x, z: -ROOM.z, ry: 0 });
	box(back, [0, 0.46, 0.27], [L, 0.92, 0.5], OAK_DARK);
	box(back, [0, 1.95, 0.02], [L, 1.7, 0.03], '#6b4a30');
	box(back, [-0.7, 1.17, 0.32], [0.75, 0.42, 0.42], BRASS);
	box(back, [-0.7, 1.42, 0.32], [0.82, 0.05, 0.46], '#c9c6c0');
	for (const y of [1.55, 1.95, 2.35]) {
		box(back, [0, y, 0.14], [L, 0.04, 0.26], OAK);
		for (let x = -L / 2 + 0.12; x < L / 2 - 0.1; x += 0.12 + rnd() * 0.09) {
			const tall = 0.13 + rnd() * 0.17;
			const tint = BOTTLES[Math.floor(rnd() * BOTTLES.length)];
			round(back, [x, y + 0.02 + tall / 2, 0.14], 0.08, tall, tint);
			if (tall > 0.22) round(back, [x, y + tall + 0.05, 0.14], 0.03, 0.08, tint);
		}
	}
	for (const s of BAR_STOOLS) {
		const f = standing(s);
		round(f, [0, 0.74, 0], 0.36, 0.06, LEATHER);
		round(f, [0, 0.37, 0], 0.06, 0.7, OAK_DARK);
		round(f, [0, 0.03, 0], 0.36, 0.05, OAK_DARK);
	}

	// ---------------------------------------------------------------- tables, bentwood chairs and candle lanterns
	const lantern = (f: Place, p: Vec3): void => {
		box(f, [p[0], p[1] + 0.01, p[2]], [0.13, 0.02, 0.13], '#1a1714');
		glow(f, [p[0], p[1] + 0.09, p[2]], [0.09, 0.14, 0.09], 1.5);
		box(f, [p[0], p[1] + 0.17, p[2]], [0.13, 0.03, 0.13], '#1a1714');
	};
	for (const t of CAFE_TABLES) {
		const f = standing(t);
		round(f, [0, 0.725, 0], 0.76, 0.035, '#d9cfc0');
		round(f, [0, 0.36, 0], 0.07, 0.7, '#1a1714');
		round(f, [0, 0.03, 0], 0.44, 0.04, '#1a1714');
		round(f, [-0.18, 0.78, 0.1], 0.08, 0.07, CERAMIC);
		if (t.lantern) lantern(f, [0.08, 0.745, -0.06]);
		for (const c of t.chairs) chair(standing(c));
	}
	function chair(f: Place): void {
		round(f, [0, 0.45, 0], 0.4, 0.04, OAK);
		for (const [x, z] of [
			[-0.15, 0.14],
			[0.15, 0.14],
			[-0.15, -0.15],
			[0.15, -0.15],
		])
			box(f, [x, 0.22, z], [0.03, 0.44, 0.03], OAK_DARK);
		for (const x of [-0.17, 0, 0.17]) box(f, [x, 0.68, -0.18], [0.025, 0.44, 0.025], OAK_DARK);
		box(f, [0, 0.9, -0.18], [0.38, 0.05, 0.035], OAK_DARK);
	}

	// ---------------------------------------------------------------- sofas, armchairs, coffee tables, the rug
	const sofa = (f: Place, s: Pick<Sofa, 'width' | 'depth' | 'seats' | 'arm' | 'back'>, tint: string): void => {
		const { width: w, depth: d, arm } = s;
		box(f, [0, 0.2, 0], [w, 0.24, d], tint);
		box(f, [0, 0.5, -d / 2 + s.back / 2], [w, 0.62, s.back], tint);
		put(SHAPES.cylinder, f({ p: [0, 0.8, -d / 2 + s.back / 2], r: [0, 0, Math.PI / 2], s: [0.2, w, 0.2] }), tint);
		for (const side of [-1, 1]) {
			box(f, [side * (w / 2 - arm / 2), 0.36, 0], [arm, 0.5, d], tint);
			put(
				SHAPES.cylinder,
				f({ p: [side * (w / 2 - arm / 2), 0.6, 0], r: [Math.PI / 2, 0, 0], s: [arm, d, arm] }),
				tint,
			);
		}
		const cw = (w - arm * 2) / s.seats;
		for (let i = 0; i < s.seats; i++)
			box(f, [-w / 2 + arm + cw * (i + 0.5), 0.38, s.back / 2], [cw - 0.02, 0.14, d - s.back], tint);
	};
	box(room, [4.2, 0.04, 0.3], [3, 0.02, 2.4], '#6b2a2a');
	box(room, [4.2, 0.052, 0.3], [2.6, 0.01, 2], '#8d6a44');
	box(room, [4.2, 0.06, 0.3], [2.3, 0.01, 1.7], '#5c2530');
	SOFAS.forEach((s, i) => {
		sofa(standing(s), s, SOFA_TINTS[i % SOFA_TINTS.length]);
	});
	CLUB_CHAIRS.forEach((c, i) => {
		sofa(standing(c), { ...CLUB_CHAIR, seats: 1, arm: 0.17, back: 0.18 }, i === 2 ? LEATHER : MOSS);
	});
	COFFEE_TABLES.forEach((t) => {
		const f = standing(t);
		box(f, [0, 0.43, 0], [t.width, 0.04, t.depth], OAK);
		for (const x of [-1, 1])
			for (const z of [-1, 1])
				box(f, [x * (t.width / 2 - 0.05), 0.21, z * (t.depth / 2 - 0.05)], [0.05, 0.42, 0.05], OAK_DARK);
		box(f, [-0.2, 0.48, 0], [0.24, 0.06, 0.17], BOOKS[0]);
		round(f, [0.2, 0.49, 0.05], 0.08, 0.07, CERAMIC);
	});

	// ---------------------------------------------------------------- the bookcase, plants and the orchid in the window
	const books = standing({ x: 4.4, z: -ROOM.z, ry: 0 });
	box(books, [0, 1.18, 0.04], [2.2, 2.35, 0.04], OAK_DARK);
	for (const x of [-1.08, 0, 1.08]) box(books, [x, 1.18, 0.18], [0.05, 2.35, 0.34], OAK);
	for (const y of [0.05, 0.5, 0.95, 1.4, 1.85, 2.33]) {
		box(books, [0, y, 0.18], [2.2, 0.04, 0.34], OAK);
		if (y > 2) continue;
		for (let x = -1.0; x < 1.0; x += 0.07) {
			const tall = 0.24 + rnd() * 0.1;
			const tint = BOOKS[Math.floor(rnd() * BOOKS.length)];
			if (Math.abs(x) > 0.05 && rnd() < 0.88) box(books, [x, y + 0.02 + tall / 2, 0.2], [0.055, tall, 0.2], tint);
		}
	}
	const plant = (x: number, z: number, foot: number, size: number, pot: string): void => {
		const f = standing({ x, z, ry: 0 });
		if (foot > 0) round(f, [0, foot / 2, 0], 0.1, foot, OAK);
		round(f, [0, foot + 0.12, 0], 0.26, 0.24, pot);
		for (let i = 0; i < 11; i++) {
			const turn = i * 2.4;
			const lean = 0.35 + (i % 4) * 0.22;
			const leaf = matrix({ p: [0, foot + 0.24, 0], r: [0, turn, 0] }).multiply(
				matrix({ r: [lean, 0, 0] }).multiply(
					matrix({ p: [0, size / 2, 0], s: [size * 0.09, size / 2, 0.012] }),
				),
			);
			put(SHAPES.sphere, f({}).multiply(leaf), LEAF);
		}
	};
	plant(0.35, 3.95, 0, 1.4, '#9a5a3a');
	plant(3, 4.15, 0.66, 0.6, '#efe7d8');
	// the orchid stands on the shop window's ledge, close behind the pane
	const ledge = (a: At): THREE.Matrix4 => matrix(a, at({ p: [-4.85, 0.6, 4.2] }));
	box(ledge, [0, 0, 0], [0.95, 0.05, 0.22], OAK);
	round(ledge, [0, 0.12, 0], 0.2, 0.2, '#2b2b2b');
	for (const s of [-1, 1]) {
		ball(ledge, [s * 0.12, 0.25, 0], [0.14, 0.025, 0.05], LEAF);
		put(SHAPES.cylinder, ledge({ p: [s * 0.06, 0.45, 0], r: [0, 0, -s * 0.22], s: [0.014, 0.5, 0.014] }), LEAF);
		for (let i = 0; i < 4; i++)
			for (let k = 0; k < 5; k++) {
				const a = (k * Math.PI * 2) / 5;
				const x = s * (0.1 + i * 0.045) + Math.cos(a) * 0.04;
				ball(ledge, [x, 0.52 + i * 0.075 + Math.sin(a) * 0.04, 0.02], [0.034, 0.034, 0.012], '#f29ac4');
			}
	}

	// ---------------------------------------------------------------- the hanging lanterns
	for (const { p } of LAMPS) {
		const [x, y, z] = p;
		box(room, [x, (y + 0.2 + ROOM.h) / 2, z], [0.02, ROOM.h - y - 0.2, 0.02], BRASS);
		box(room, [x, y + 0.2, z], [0.26, 0.05, 0.26], BRASS);
		glow(room, [x, y, z], [0.19, 0.34, 0.19], 1.7);
		box(room, [x, y - 0.19, z], [0.24, 0.04, 0.24], BRASS);
	}
}
