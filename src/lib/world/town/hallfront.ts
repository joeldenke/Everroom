// The games hall's front on the square: an old fairground booth. Lit show windows behind red curtains, a striped
// awning with a row of bulbs, double doors, and over them a carousel's round sign, no words.
import * as THREE from 'three';
import type { House } from '../townplan';
import { type At, Kit, SHAPES } from './kit';

type Place = (a: At) => THREE.Matrix4;
const RED = '#a52a22';
const CREAM = '#f3e4c4';
const GREEN = '#1f4a3c';
const GOLD = '#c8943a';
const WARM = '#ffc06a';
const BULB = '#ffdf9e';
const stripe = (i: number): string => (i % 2 === 0 ? RED : CREAM);

/** A bulb: few triangles, as there are a hundred. */
const bulb = (kit: Kit, at: Place, x: number, y: number, z: number): void => {
	kit.put('lamp', SHAPES.box, at({ p: [x, y, z], r: [0.6, 0.6, 0], s: [0.09, 0.09, 0.09] }), BULB);
};

/** A show window: the warm room behind it, prizes on a shelf, red curtains drawn to the sides. */
function showWindow(kit: Kit, at: Place, x: number, w: number): void {
	const y = 1.5;
	const box = (
		bucket: string,
		p: readonly [number, number, number],
		s: readonly [number, number, number],
		c: string,
	) => {
		kit.put(bucket, SHAPES.box, at({ p: [x + p[0], y + p[1], p[2]], s }), c);
	};
	box('trim', [0, 0, 0.02], [w + 0.24, 2.0, 0.04], GOLD);
	box('lit', [0, 0, 0.05], [w, 1.76, 0.02], WARM);
	box('lit', [0, -0.5, 0.064], [w * 0.62, 0.05, 0.004], '#6d3a1c');
	const prizes = Math.round(w * 2);
	for (let i = 0; i < prizes; i++) {
		const tall = 0.16 + ((i * 5) % 4) * 0.05;
		const px = ((i + 0.5) / prizes - 0.5) * w * 0.58;
		box('lit', [px, -0.47 + tall / 2, 0.066], [0.15, tall, 0.004], ['#8c2f22', '#2f5a78', '#5f6b3a'][i % 3]);
	}
	for (const s of [-1, 1])
		for (let i = 0; i < 3; i++)
			box(
				'cloth',
				[s * (w / 2 - 0.09 - i * 0.15), 0, 0.09 - i * 0.008],
				[0.14, 1.76, 0.03],
				i % 2 ? '#7d1f1a' : RED,
			);
	box('cloth', [0, 0.76, 0.11], [w, 0.24, 0.03], RED);
	box('trim', [0, -1.02, 0.1], [w + 0.3, 0.08, 0.22], CREAM);
}

/** The awning over the whole front, in broad stripes, its hem scalloped and hung with bulbs. */
function awning(kit: Kit, at: Place, w: number): void {
	const n = 27;
	const one = w / n;
	for (let i = 0; i < n; i++) {
		const x = -w / 2 + (i + 0.5) * one;
		kit.put('cloth', SHAPES.box, at({ p: [x, 3.02, 0.6], r: [0.4, 0, 0], s: [one, 0.04, 1.3] }), stripe(i));
		kit.put('cloth', SHAPES.box, at({ p: [x, 2.65, 1.2], s: [one, 0.24, 0.03] }), stripe(i));
		kit.put(
			'cloth',
			SHAPES.cylinder,
			at({ p: [x, 2.53, 1.2], r: [Math.PI / 2, 0, 0], s: [one, 0.03, one * 0.8] }),
			stripe(i),
		);
		bulb(kit, at, x, 2.79, 1.24);
	}
}

/** A carousel from above: a wheel of red and cream in a gold ring, a star in the middle and bulbs round it. */
function wheelSign(kit: Kit, at: Place, x: number, y: number): void {
	const R = 0.86;
	const disc = (r: number, z: number, bucket: string, c: string): void => {
		kit.put(bucket, SHAPES.cylinder, at({ p: [x, y, z], r: [Math.PI / 2, 0, 0], s: [r * 2, 0.08, r * 2] }), c);
	};
	disc(R + 0.14, 0.08, 'trim', GOLD);
	const slices = 12;
	for (let i = 0; i < slices; i++) {
		const slice = new THREE.CircleGeometry(R, 2, (i * 2 * Math.PI) / slices, (2 * Math.PI) / slices);
		kit.put('sign', slice, at({ p: [x, y, 0.13] }), i % 2 ? '#ffe2ab' : '#b5332a');
		slice.dispose();
	}
	disc(0.4, 0.12, 'door', GREEN);
	const star = new THREE.Shape(
		Array.from({ length: 10 }, (_, i) => {
			const a = Math.PI / 2 + (i * Math.PI) / 5;
			const r = i % 2 ? 0.14 : 0.33;
			return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
		}),
	);
	const flat = new THREE.ShapeGeometry(star);
	kit.put('sign', flat, at({ p: [x, y, 0.17] }), '#ffd27a');
	flat.dispose();
	for (let i = 0; i < 20; i++) {
		const a = (i * Math.PI) / 10;
		bulb(kit, at, x + Math.cos(a) * (R + 0.07), y + Math.sin(a) * (R + 0.07), 0.15);
	}
}

/** The sign's middle over the ground, clear of the awning; the window behind it is left out (fronts.ts). */
export const HALL_SIGN_Y = 4.35;

/** Everything on the ground floor, and the sign. `at` places on the façade: x along it, z out from it. */
export function hallFront(kit: Kit, at: Place, h: House): void {
	const door = h.door ?? 0;
	const doorHalf = 1.05;
	const edge = h.w / 2 - 0.25;
	// painted boards in green under the awning, a show window on either side of the doors
	kit.put('boards', SHAPES.box, at({ p: [0, 1.5, 0.005], s: [h.w - 0.2, 2.6, 0.01] }), GREEN, 2.56);
	for (const [from, to] of [
		[-edge, door - doorHalf],
		[door + doorHalf, edge],
	] as const)
		showWindow(kit, at, (from + to) / 2, to - from - 0.6);
	awning(kit, at, h.w - 0.2);
	wheelSign(kit, at, door, HALL_SIGN_Y);
	// double doors in red with round, lit panes, and a stone step
	kit.put('trim', SHAPES.box, at({ p: [door, 1.4, 0.02], s: [2.0, 2.65, 0.04] }), GOLD);
	for (const s of [-1, 1]) {
		const x = door + s * 0.45;
		kit.put('door', SHAPES.box, at({ p: [x, 1.32, 0.05], s: [0.86, 2.4, 0.05] }), RED);
		kit.put('door', SHAPES.box, at({ p: [x, 0.7, 0.08], s: [0.6, 0.7, 0.03] }), '#c2453a');
		kit.put(
			'trim',
			SHAPES.cylinder,
			at({ p: [x, 1.75, 0.08], r: [Math.PI / 2, 0, 0], s: [0.62, 0.03, 0.62] }),
			GOLD,
		);
		kit.put('lit', SHAPES.cylinder, at({ p: [x, 1.75, 0.09], r: [Math.PI / 2, 0, 0], s: [0.5, 0.03, 0.5] }), WARM);
		kit.put('trim', SHAPES.box, at({ p: [door + s * 0.08, 1.2, 0.1], s: [0.04, 0.4, 0.05] }), GOLD);
	}
	kit.put('stone', SHAPES.box, at({ p: [door, 0.07, 0.4], s: [2.3, 0.14, 0.8] }), '#9a968f', 2);
}
