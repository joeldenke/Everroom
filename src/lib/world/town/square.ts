// What makes the square feel lived in: strings of small lamps between the lamp posts, tubs of flowers, water falling
// in the fountain, lanterns by the café's door, and the soft glow round every light in the evening.
import * as THREE from 'three';
import { DOOR_LAMPS } from '../fronts';
import { CAFE_STEPS, FOUNTAIN, LAMPS, PLANTERS } from '../townplan';
import { type At, type Kit, matrix, seeded, SHAPES, type Vec3 } from './kit';
import { LAMP_Y } from './props';

const IRON = '#1d1c1a';
/** The lamp posts the strings hang between: along the square's west and east sides, clear of the café's front. */
const STRINGS = [
	[
		[-7, -8.2],
		[-7, 8.2],
	],
	[
		[7, -8.2],
		[7, 8.2],
	],
] as const;
/** Where the façade of the café is, and its lanterns' height. */
const FACADE = CAFE_STEPS.z - 0.8;
const LANTERNS: readonly Vec3[] = [-1.02, 1.02].map((dx): Vec3 => [CAFE_STEPS.x + dx, 2.05, FACADE + 0.2]);

/** The small lamps on the strings, evenly spaced on a sagging line. */
function bulbs(): Vec3[][] {
	return STRINGS.map(([[ax, az], [bx, bz]]) => {
		const n = 26;
		return Array.from({ length: n + 1 }, (_, i): Vec3 => {
			const t = i / n;
			return [ax + (bx - ax) * t, 3.75 - Math.sin(t * Math.PI) * 0.75, az + (bz - az) * t];
		});
	});
}

export function buildSquare(kit: Kit): void {
	const bulb = new THREE.SphereGeometry(1, 6, 4);
	const up = new THREE.Vector3(0, 1, 0);
	for (const line of bulbs())
		line.forEach((p, i) => {
			kit.put('lamp', bulb, matrix({ p: [p[0], p[1] - 0.07, p[2]], s: [0.06, 0.08, 0.06] }), '#ffd59a');
			if (i === 0) return;
			const from = new THREE.Vector3(...line[i - 1]);
			const way = new THREE.Vector3(...p).sub(from);
			kit.put(
				'iron',
				SHAPES.box,
				new THREE.Matrix4().compose(
					from.clone().addScaledVector(way, 0.5),
					new THREE.Quaternion().setFromUnitVectors(up, way.clone().normalize()),
					new THREE.Vector3(0.015, way.length(), 0.015),
				),
				IRON,
			);
		});
	bulb.dispose();

	// tubs of flowers: a hooped barrel, earth, and cards of leaves and blooms in a dome
	const rnd = seeded(211);
	for (const t of PLANTERS) {
		const at = (a: At): THREE.Matrix4 => matrix(a, matrix({ p: [t.x, 0, t.z] }));
		const d = t.r * 2;
		kit.put('wood', SHAPES.cylinder, at({ p: [0, 0.24, 0], s: [d, 0.44, d] }), '#7a5233');
		for (const y of [0.1, 0.38])
			kit.put('iron', SHAPES.cylinder, at({ p: [0, y, 0], s: [d + 0.03, 0.04, d + 0.03] }), IRON);
		for (let i = 0; i < 11; i++) {
			const a = i * 2.4;
			const out = i === 0 ? 0 : t.r * (0.35 + 0.65 * (i / 11));
			const g = new THREE.PlaneGeometry(0.5, 0.5);
			g.applyMatrix4(
				at({
					p: [Math.sin(a) * out, 0.72 - out * 0.5, Math.cos(a) * out],
					r: [-0.5 + rnd() * 0.4, a, rnd() * 6],
				}),
			);
			const n = g.getAttribute('normal');
			for (let k = 0; k < n.count; k++) n.setXYZ(k, Math.sin(a) * 0.4, 0.85, Math.cos(a) * 0.4);
			kit.put('rose', g, new THREE.Matrix4(), new THREE.Color().setScalar(0.75 + rnd() * 0.25), 0);
			g.dispose();
		}
	}

	// water falling from the fountain's bowl into its basin, and lights along the rim
	const fall = new THREE.CylinderGeometry(0.62, 0.85, 1.32, 24, 1, true);
	kit.put('fall', fall, matrix({ p: [FOUNTAIN.x, 1.18, FOUNTAIN.z] }), '#cfe3ea', 0);
	fall.dispose();
	for (const p of rim()) kit.put('lamp', SHAPES.sphere, matrix({ p, s: [0.05, 0.06, 0.05] }), '#ffcf8a');

	for (const p of LANTERNS) {
		kit.put('iron', SHAPES.box, matrix({ p: [p[0], p[1] + 0.2, FACADE + 0.1], s: [0.04, 0.04, 0.24] }), IRON);
		kit.put('lamp', SHAPES.box, matrix({ p, s: [0.15, 0.24, 0.15] }), '#ffd28a');
		for (const y of [-0.14, 0.14])
			kit.put('iron', SHAPES.box, matrix({ p: [p[0], p[1] + y, p[2]], s: [0.2, 0.04, 0.2] }), IRON);
	}
}

function rim(): Vec3[] {
	return Array.from({ length: 10 }, (_, i): Vec3 => {
		const a = ((i + 0.5) / 10) * Math.PI * 2;
		return [FOUNTAIN.x + Math.sin(a) * FOUNTAIN.r, 0.63, FOUNTAIN.z + Math.cos(a) * FOUNTAIN.r];
	});
}

/** The glow in the air round every light: soft discs added to the picture, three draws for the whole town. */
export function createGlow(texture: THREE.Texture): { object: THREE.Group; dispose: () => void } {
	const object = new THREE.Group();
	object.name = 'glow';
	const made: { dispose: () => void }[] = [];
	const discs = (at: readonly Vec3[], size: number, strength: number): void => {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(at.flat(), 3));
		const m = new THREE.PointsMaterial({
			color: new THREE.Color('#ffb45e').multiplyScalar(strength),
			map: texture,
			size,
			transparent: true,
			blending: THREE.AdditiveBlending,
			depthWrite: false,
			fog: false,
		});
		object.add(new THREE.Points(g, m));
		made.push(g, m);
	};
	discs([...LAMPS.map((l): Vec3 => [l.x, LAMP_Y, l.z]), [CAFE_STEPS.x, 3, FACADE + 0.5]], 3, 0.75);
	discs(
		DOOR_LAMPS.map((l): Vec3 => [l.x, l.y, l.z]),
		1.5,
		0.45,
	);
	discs([...bulbs().flat(), ...rim(), ...LANTERNS], 0.75, 0.6);
	return {
		object,
		dispose: () => {
			for (const x of made) x.dispose();
		},
	};
}
