// The games hall's shell and furniture (spec, *The games hall*): an old fairground tent under a roof. Striped walls over a
// painted wainscot, a tent of cloth for a ceiling, rows of light bulbs, mirrors, a carousel's canopy over the board,
// a high striker and a shelf of prizes. Shapes go into a Kit (town/kit.ts) and end up as a few meshes.
import * as THREE from 'three';
import { HALL, HALL_DOOR, HALL_SEATS, HIGH_TABLE, HIGH_TABLES, PRIZES, STRIKER, TABLE, WALL_BENCH } from '../hallplan';
import { WALL_BENCHES } from '../hallplan';
import { type At, Kit, matrix, seeded, SHAPES, type Tint } from '../town/kit';

export const RED = '#9c2a24';
export const CREAM = '#efe0c2';
export const TEAL = '#1d5553';
export const BRASS = '#c79a4b';
const BULB = '#ffd9a0';
const WALNUT = '#4a2a1a';
/** Where the wainscot ends and where the cloth of the ceiling begins. */
const RAIL = 1.1;
const EAVES = 3.35;

type Place = (a: At) => THREE.Matrix4;

/** A flat two-sided triangle or quad between points. */
function sheet(points: readonly (readonly [number, number, number])[]): THREE.BufferGeometry {
	const p: number[] = [];
	for (let i = 1; i + 1 < points.length; i++) p.push(...points[0], ...points[i], ...points[i + 1]);
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
	g.computeVertexNormals();
	return g;
}

const bulb = (kit: Kit, at: Place, x: number, y: number, z: number, r = 0.035): void => {
	kit.put('iron', SHAPES.cylinder, at({ p: [x, y, z - r * 0.8], r: [Math.PI / 2, 0, 0], s: [r, r, r] }), BRASS);
	kit.put('bulb', BALL, at({ p: [x, y, z], s: [r, r, r] }), BULB);
};
const BALL = new THREE.IcosahedronGeometry(1, 1);
const IDENTITY = new THREE.Matrix4();

/** One wall seen from inside: `w` wide, its middle at the frame's origin, facing local +z. */
function wall(kit: Kit, at: Place, w: number, door: number | null): void {
	const stripes = Math.round(w / 0.5);
	const each = w / stripes;
	const open = (x: number): boolean => door !== null && Math.abs(x - door) < 0.75;
	for (let i = 0; i < stripes; i++) {
		const x = -w / 2 + (i + 0.5) * each;
		const tone = new THREE.Color(i % 2 ? RED : CREAM);
		// a little darker towards the floor and the corners, as the bulbs up under the cloth light it
		const corner = Math.min(1, 0.72 + (w / 2 - Math.abs(x)) * 0.25);
		const shade: Tint = (_x, y) => tone.clone().multiplyScalar(corner * (0.72 + 0.28 * Math.min(1, y / EAVES)));
		kit.put('cloth', SHAPES.box, at({ p: [x, (RAIL + EAVES) / 2, -0.03], s: [each, EAVES - RAIL, 0.06] }), shade);
		if (open(x)) continue;
		kit.put('paint', SHAPES.box, at({ p: [x, RAIL / 2, -0.02], s: [each, RAIL, 0.08] }), (_x, y) =>
			new THREE.Color(TEAL).multiplyScalar(corner * (y < 0.1 ? 0.55 : 1)),
		);
		if (i % 2 === 0 && i + 1 < stripes && !open(x + each)) {
			// a raised panel over two stripes, in a thin gold frame
			const mid = x + each / 2;
			kit.put('brass', SHAPES.box, at({ p: [mid, 0.58, 0.025], s: [each * 1.62, 0.66, 0.012] }), BRASS);
			kit.put('paint', SHAPES.box, at({ p: [mid, 0.58, 0.032], s: [each * 1.54, 0.6, 0.014] }), '#26706a');
		}
	}
	for (const [y, h, d, tint] of [
		[0.08, 0.16, 0.06, WALNUT],
		[RAIL, 0.07, 0.09, BRASS],
		[EAVES - 0.02, 0.16, 0.12, WALNUT],
	] as const) {
		const parts: readonly (readonly [number, number])[] =
			door !== null && y < 2
				? [
						[-w / 2, door - 0.75],
						[door + 0.75, w / 2],
					]
				: [[-w / 2, w / 2]];
		for (const [a, b] of parts)
			kit.put(
				tint === BRASS ? 'brass' : 'wood',
				SHAPES.box,
				at({ p: [(a + b) / 2, y, d / 2], s: [b - a, h, d] }),
				tint,
			);
	}
	const n = Math.round(w / 0.4);
	for (let i = 0; i < n; i++) bulb(kit, at, -w / 2 + ((i + 0.5) * w) / n, EAVES - 0.02, 0.15);
	// a scalloped valance under the cornice
	for (let i = 0; i < stripes; i++) {
		const x = -w / 2 + (i + 0.5) * each;
		const tone = i % 2 ? CREAM : RED;
		kit.put('cloth', SHAPES.box, at({ p: [x, EAVES - 0.17, 0.05], s: [each, 0.16, 0.015] }), tone);
		kit.put(
			'cloth',
			SHAPES.cylinder,
			at({ p: [x, EAVES - 0.25, 0.05], r: [Math.PI / 2, 0, 0], s: [each, 0.015, 0.3] }),
			tone,
		);
	}
}

/** The cloth ceiling: stripes from the walls up to the middle, sagging a little on the way. */
function tent(kit: Kit): void {
	const edge: [number, number][] = [];
	const steps = (from: number, to: number): number[] => {
		const n = Math.round(Math.abs(to - from) / 0.75);
		return Array.from({ length: n }, (_, i) => from + ((to - from) * i) / n);
	};
	for (const x of steps(-HALL.x, HALL.x)) edge.push([x, -HALL.z]);
	for (const z of steps(-HALL.z, HALL.z)) edge.push([HALL.x, z]);
	for (const x of steps(HALL.x, -HALL.x)) edge.push([x, HALL.z]);
	for (const z of steps(HALL.z, -HALL.z)) edge.push([-HALL.x, z]);
	const rings = [0, 0.35, 0.7, 0.97];
	const point = ([x, z]: readonly [number, number], k: number): [number, number, number] => [
		x * (1 - k),
		EAVES + (HALL.h - EAVES) * k - 0.35 * k * (1 - k),
		z * (1 - k),
	];
	edge.forEach((a, i) => {
		const b = edge[(i + 1) % edge.length];
		for (let r = 0; r + 1 < rings.length; r++) {
			const g = sheet([point(a, rings[r]), point(b, rings[r]), point(b, rings[r + 1]), point(a, rings[r + 1])]);
			const light = 0.95 - rings[r] * 0.35;
			kit.put('cloth', g, IDENTITY, new THREE.Color(i % 2 ? RED : CREAM).multiplyScalar(light));
			g.dispose();
		}
	});
}

/** A carousel's round canopy, hung over the board, its rim set with bulbs. */
function canopy(kit: Kit): void {
	const at: Place = (a) => matrix(a, matrix({ p: [TABLE.x, 3.42, TABLE.z] }));
	const n = 20;
	const R = 1.45;
	const spot = (i: number, r: number, y: number): [number, number, number] => {
		const a = (i / n) * Math.PI * 2;
		return [Math.sin(a) * r, y, Math.cos(a) * r];
	};
	for (let i = 0; i < n; i++) {
		const tone = i % 2 ? TEAL : CREAM;
		for (const g of [
			sheet([spot(i, R, 0.18), spot(i + 1, R, 0.18), spot(i + 1, 0.12, 0.72), spot(i, 0.12, 0.72)]),
			sheet([spot(i, R, -0.12), spot(i + 1, R, -0.12), spot(i + 1, R, 0.18), spot(i, R, 0.18)]),
			sheet([spot(i, R, -0.12), spot(i + 0.5, R, -0.26), spot(i + 1, R, -0.12)]),
		]) {
			kit.put('cloth', g, at({}), tone);
			g.dispose();
		}
		const [x, , z] = spot(i + 0.5, R + 0.03, 0);
		kit.put('bulb', BALL, at({ p: [x, 0.03, z], s: [0.04, 0.04, 0.04] }), BULB);
	}
	kit.put('brass', SHAPES.sphere, at({ p: [0, 0.78, 0], s: [0.12, 0.12, 0.12] }), BRASS);
	kit.put('brass', SHAPES.cylinder, at({ p: [0, 0.9, 0], s: [0.05, 0.5, 0.05] }), BRASS);
	kit.put('bulb', SHAPES.sphere, at({ p: [0, 0.02, 0], s: [0.16, 0.12, 0.16] }), BULB);
}

/** Strings of pennants from the corners in towards the canopy. */
function pennants(kit: Kit): void {
	const tones = [RED, CREAM, TEAL, '#d99a34'];
	for (const sx of [-1, 1])
		for (const sz of [-1, 1]) {
			const from = new THREE.Vector3(sx * (HALL.x - 0.2), 3.2, sz * (HALL.z - 0.2));
			const to = new THREE.Vector3(TABLE.x + sx * 1.1, 3.35, TABLE.z + sz * 0.9);
			const n = 11;
			const point = (t: number): THREE.Vector3 => {
				const p = from.clone().lerp(to, t);
				p.y -= 0.55 * 4 * t * (1 - t) * 0.6;
				return p;
			};
			for (let i = 0; i < n; i++) {
				const a = point(i / n);
				const b = point((i + 0.85) / n);
				const tip = a.clone().add(b).multiplyScalar(0.5);
				tip.y -= 0.3;
				const g = sheet([a.toArray(), b.toArray(), tip.toArray()]);
				kit.put('cloth', g, IDENTITY, tones[i % tones.length]);
				g.dispose();
			}
		}
}

/** A mirror in a gilded frame with bulbs round it, on the back wall. */
function mirror(kit: Kit, x: number, w: number): void {
	const at: Place = (a) => matrix(a, matrix({ p: [x, 1.98, -HALL.z] }));
	const h = 1.35;
	kit.put('brass', SHAPES.box, at({ p: [0, 0, 0.03], s: [w + 0.24, h + 0.24, 0.06] }), BRASS);
	kit.put('paint', SHAPES.box, at({ p: [0, 0, 0.045], s: [w + 0.16, h + 0.16, 0.06] }), RED);
	kit.put('mirror', SHAPES.box, at({ p: [0, 0, 0.06], s: [w, h, 0.05] }), '#ffffff');
	const across = Math.round(w / 0.24);
	for (let i = 0; i <= across; i++)
		for (const s of [-1, 1])
			bulb(kit, at, -w / 2 - 0.04 + (i * (w + 0.08)) / across, s * (h / 2 + 0.04), 0.1, 0.026);
	for (let i = 1; i < 6; i++)
		for (const s of [-1, 1]) bulb(kit, at, s * (w / 2 + 0.04), -h / 2 + (i * h) / 6, 0.1, 0.026);
}

function furniture(kit: Kit): void {
	for (const b of WALL_BENCHES) {
		const at: Place = (a) => matrix(a, matrix({ p: [b.x, 0, b.z], r: [0, b.ry, 0] }));
		const { width: w, depth: d, seat } = WALL_BENCH;
		kit.put('wood', SHAPES.box, at({ p: [0, 0.14, 0], s: [w, 0.2, d * 0.86] }), WALNUT);
		// buttoned velvet: three soft cushions side by side, and a rolled back
		for (const k of [-1, 0, 1])
			kit.put(
				'velvet',
				SOFT,
				at({ p: [(k * w) / 3, seat - 0.11, 0.02], s: [w / 3, 0.24, d] }),
				new THREE.Color(RED),
			);
		kit.put(
			'velvet',
			SHAPES.cylinder,
			at({ p: [0, seat + 0.3, -d / 2 + 0.08], r: [0, 0, Math.PI / 2], s: [0.22, w, 0.18] }),
			RED,
		);
		kit.put('velvet', SHAPES.box, at({ p: [0, seat + 0.1, -d / 2 + 0.06], s: [w, 0.4, 0.12] }), '#83211d');
	}
	for (const t of HIGH_TABLES) {
		const at: Place = (a) => matrix(a, matrix({ p: [t.x, 0, t.z] }));
		const { r, height } = HIGH_TABLE;
		kit.put('brass', SHAPES.cylinder, at({ p: [0, height / 2, 0], s: [0.07, height, 0.07] }), BRASS);
		kit.put('brass', ROUND, at({ p: [0, 0.02, 0], s: [0.5, 0.04, 0.5] }), BRASS);
		kit.put('brass', ROUND, at({ p: [0, height - 0.035, 0], s: [r * 2 + 0.02, 0.03, r * 2 + 0.02] }), BRASS);
		kit.put('paint', ROUND, at({ p: [0, height - 0.012, 0], s: [r * 2, 0.026, r * 2] }), CREAM);
		kit.put('paint', ROUND, at({ p: [0, height + 0.0015, 0], s: [r * 1.35, 0.003, r * 1.35] }), RED);
		// a small lamp, lit
		kit.put('brass', ROUND, at({ p: [0, height + 0.03, 0], s: [0.1, 0.05, 0.1] }), BRASS);
		kit.put('bulb', SHAPES.sphere, at({ p: [0, height + 0.1, 0], s: [0.045, 0.06, 0.045] }), BULB);
	}
	for (const s of HALL_SEATS) {
		if (s.kind !== 'stool') continue;
		const at: Place = (a) => matrix(a, matrix({ p: [s.x, 0, s.z] }));
		kit.put('brass', SHAPES.cylinder, at({ p: [0, s.height / 2, 0], s: [0.05, s.height, 0.05] }), BRASS);
		kit.put('brass', ROUND, at({ p: [0, 0.015, 0], s: [0.34, 0.03, 0.34] }), BRASS);
		kit.put('brass', ROUND, at({ p: [0, s.height - 0.07, 0], s: [0.35, 0.03, 0.35] }), BRASS);
		kit.put('velvet', SOFT_ROUND, at({ p: [0, s.height - 0.035, 0], s: [0.17, 0.045, 0.17] }), RED);
	}
}

/** The high striker: a tall painted board with its bell, against the right wall. For the eye only. */
function striker(kit: Kit): void {
	const at: Place = (a) => matrix(a, matrix({ p: [STRIKER.x, 0, STRIKER.z], r: [0, STRIKER.ry, 0] }));
	kit.put('wood', SHAPES.box, at({ p: [0, 0.12, 0.05], s: [0.85, 0.24, 0.6] }), RED);
	kit.put('brass', ROUND, at({ p: [0, 0.27, 0.18], s: [0.3, 0.07, 0.3] }), BRASS);
	kit.put('wood', SHAPES.box, at({ p: [0, 1.55, -0.18], s: [0.5, 2.7, 0.07] }), WALNUT);
	const n = 9;
	for (let i = 0; i < n; i++) {
		const y = 0.42 + (i * 2.3) / n;
		const tone = new THREE.Color(TEAL).lerp(new THREE.Color(i > 5 ? RED : '#d99a34'), i / n);
		kit.put('paint', SHAPES.box, at({ p: [0, y + 0.12, -0.135], s: [0.42, 2.2 / n, 0.03] }), tone);
		for (const s of [-1, 1]) bulb(kit, at, s * 0.23, y + 0.12, -0.1, 0.024);
	}
	kit.put('brass', SHAPES.box, at({ p: [0, 1.5, -0.105], s: [0.035, 2.35, 0.03] }), BRASS);
	kit.put('brass', SHAPES.sphere, at({ p: [0, 2.86, -0.06], s: [0.15, 0.15, 0.09] }), '#e0b45c');
	kit.put('paint', SHAPES.sphere, at({ p: [0, 0.52, -0.08], s: [0.05, 0.05, 0.04] }), RED);
}

/** Shelves of balls, boxes and spinning tops against the left wall. For the eye only. */
function prizes(kit: Kit): void {
	const at: Place = (a) => matrix(a, matrix({ p: [PRIZES.x, 0, PRIZES.z], r: [0, PRIZES.ry, 0] }));
	const rnd = seeded(23);
	const { w, d } = PRIZES;
	const tones = [RED, CREAM, '#2f7f78', '#d99a34', '#2b6ca8', '#e08ab5'];
	kit.put('wood', SHAPES.box, at({ p: [0, 0.45, 0], s: [w, 0.9, d] }), WALNUT);
	for (let i = 0; i < 10; i++)
		kit.put(
			'cloth',
			SHAPES.box,
			at({ p: [-w / 2 + ((i + 0.5) * w) / 10, 0.47, d / 2 + 0.008], s: [w / 10, 0.8, 0.015] }),
			i % 2 ? CREAM : RED,
		);
	kit.put('wood', SHAPES.box, at({ p: [0, 1.5, -d / 2 + 0.03], s: [w, 1.3, 0.04] }), '#2a4a46');
	for (const s of [-1, 1])
		kit.put('wood', SHAPES.box, at({ p: [(s * w) / 2, 1.5, -0.04], s: [0.06, 1.35, d - 0.08] }), WALNUT);
	for (const y of [0.92, 1.36, 1.8]) {
		kit.put('wood', SHAPES.box, at({ p: [0, y, -0.02], s: [w, 0.035, d - 0.04] }), '#6b3d24');
		let x = -w / 2 + 0.16;
		while (x < w / 2 - 0.14) {
			const tone = tones[Math.floor(rnd() * tones.length)];
			const r = 0.075 + rnd() * 0.045;
			const kind = rnd();
			const top = y + 0.018;
			if (kind < 0.45) {
				kit.put('paint', SHAPES.sphere, at({ p: [x, top + r, 0], s: [r, r, r] }), tone);
				const band = tones[Math.floor(rnd() * tones.length)];
				kit.put('paint', SHAPES.cylinder, at({ p: [x, top + r, 0], s: [r * 2.03, r * 0.45, r * 2.03] }), band);
			} else if (kind < 0.75) {
				kit.put('paint', SHAPES.box, at({ p: [x, top + r, 0], s: [r * 1.9, r * 2, r * 1.9] }), tone);
				kit.put('brass', SHAPES.box, at({ p: [x, top + r, 0], s: [r * 0.35, r * 2.02, r * 1.94] }), BRASS);
			} else {
				kit.put('paint', TOP, at({ p: [x, top + r, 0], s: [r, r, r] }), tone);
				kit.put('brass', SHAPES.cylinder, at({ p: [x, top + r * 2, 0], s: [0.02, r, 0.02] }), BRASS);
			}
			x += r * 2 + 0.07 + rnd() * 0.05;
		}
	}
	kit.put('paint', SHAPES.box, at({ p: [0, 2.24, 0], s: [w + 0.1, 0.16, d] }), RED);
	for (let i = 0; i < 9; i++) bulb(kit, at, -w / 2 + ((i + 0.5) * w) / 9, 2.24, d / 2 + 0.04, 0.03);
}

/** The way out: a glazed door between two drawn curtains. */
function doorway(kit: Kit): void {
	const at: Place = (a) => matrix(a, matrix({ p: [HALL_DOOR, 0, HALL.z], r: [0, Math.PI, 0] }));
	kit.put('wood', SHAPES.box, at({ p: [0, 1.2, 0.02], s: [1.3, 2.4, 0.08] }), WALNUT);
	kit.put('wood', SHAPES.box, at({ p: [0, 1.12, 0.07], s: [1.05, 2.2, 0.05] }), '#6b3d24');
	kit.put('dusk', SHAPES.box, at({ p: [0, 1.45, 0.09], s: [0.75, 1.2, 0.03] }), '#ffffff');
	kit.put('wood', SHAPES.box, at({ p: [0, 1.45, 0.1], s: [0.04, 1.2, 0.03] }), WALNUT);
	kit.put('brass', SHAPES.sphere, at({ p: [0.44, 1.02, 0.14], s: [0.04, 0.04, 0.04] }), BRASS);
	for (const s of [-1, 1])
		for (let i = 0; i < 5; i++)
			kit.put(
				'velvet',
				SHAPES.cylinder,
				at({ p: [s * (0.62 + i * 0.075), 1.28, 0.14 + (i % 2) * 0.035], s: [0.12, 2.55, 0.12] }),
				i % 2 ? '#83211d' : RED,
			);
	kit.put('brass', SHAPES.cylinder, at({ p: [0, 2.6, 0.15], r: [0, 0, Math.PI / 2], s: [0.05, 2.2, 0.05] }), BRASS);
}

const ROUND = new THREE.CylinderGeometry(0.5, 0.5, 1, 32);
const SOFT = new THREE.SphereGeometry(0.62, 18, 12);
const SOFT_ROUND = new THREE.SphereGeometry(1, 24, 10);
const TOP = new THREE.ConeGeometry(1, 2, 16).rotateX(Math.PI);
// a cushion: a ball squeezed towards a box
{
	const p = SOFT.getAttribute('position');
	const soft = (v: number): number => Math.sign(v) * Math.pow(Math.min(1, Math.abs(v) / 0.62), 0.45) * 0.5;
	for (let i = 0; i < p.count; i++) p.setXYZ(i, soft(p.getX(i)), soft(p.getY(i)), soft(p.getZ(i)));
	SOFT.computeVertexNormals();
}

export function buildRoom(kit: Kit): void {
	const frame = (x: number, z: number, ry: number): Place => {
		const f = matrix({ p: [x, 0, z], r: [0, ry, 0] });
		return (a) => matrix(a, f);
	};
	wall(kit, frame(0, -HALL.z, 0), HALL.x * 2, null);
	// seen from inside, the front wall runs the other way
	wall(kit, frame(0, HALL.z, Math.PI), HALL.x * 2, -HALL_DOOR);
	wall(kit, frame(-HALL.x, 0, Math.PI / 2), HALL.z * 2, null);
	wall(kit, frame(HALL.x, 0, -Math.PI / 2), HALL.z * 2, null);
	tent(kit);
	canopy(kit);
	pennants(kit);
	mirror(kit, -2.9, 1.7);
	mirror(kit, 2.9, 1.7);
	mirror(kit, 0, 1.2);
	furniture(kit);
	striker(kit);
	prizes(kit);
	doorway(kit);
}

export function disposeRoom(): void {
	for (const g of [BALL, ROUND, SOFT, SOFT_ROUND, TOP]) g.dispose();
}
