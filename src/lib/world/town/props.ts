// Everything in the town that is not a house: cobbled streets and stone pavements, the forest floor, street lamps,
// benches, the fountain and the trees (lindens, birches, the spruces of the forest), all from townplan.ts.
import * as THREE from 'three';
import { BENCH, BENCHES, FOUNTAIN, HOUSES, LAMPS, STREAM, TREES, type Tree } from '../townplan';
import { type At, Kit, matrix, seeded, SHAPES } from './kit';
import { SETTS } from './textures';

/** Lamp-head height, for the lights. */
export const LAMP_Y = 3.55;

const taper = new THREE.CylinderGeometry(0.6, 1, 1, 10);
const cone = new THREE.ConeGeometry(1, 1, 9);

/** The ground north and south of the stream (from z, to z). */
const BANKS = [
	[-50, STREAM.minZ],
	[STREAM.maxZ, 50],
] as const;

export function buildGround(kit: Kit): void {
	// the streets either side of the stream, open where the water runs
	for (const [z0, z1] of BANKS)
		kit.put(
			'cobble',
			new THREE.PlaneGeometry(110, z1 - z0),
			matrix({ p: [0, 0, (z0 + z1) / 2], r: [-Math.PI / 2, 0, 0] }),
			(x, _y, z) => {
				const v = 0.62 + 0.04 * Math.sin(x * 0.7) * Math.cos(z * 0.5);
				return new THREE.Color(v * 1.05, v, v * 0.92);
			},
			SETTS,
		);
	// the forest floor where Skogsgatan ends: moss and needles, fading in over a few metres
	for (const [z0, z1] of BANKS)
		kit.put(
			'grass',
			new THREE.PlaneGeometry(60, z1 - z0, 30, 1),
			matrix({ p: [-58, 0.01, (z0 + z1) / 2], r: [-Math.PI / 2, 0, 0] }),
			(x) => {
				const k = Math.min(1, Math.max(0, (-28 - x) / 5));
				return new THREE.Color('#7d7a6e').lerp(new THREE.Color('#56603f'), k);
			},
			3,
		);
	// grassy banks where the quays end
	for (const s of [-1, 1])
		for (const [z0, z1] of [
			[23, STREAM.minZ - 0.4],
			[STREAM.maxZ + 0.4, 50],
		] as const)
			kit.put(
				'grass',
				new THREE.PlaneGeometry(37, z1 - z0),
				matrix({ p: [s * 36.7, 0.02, (z0 + z1) / 2], r: [-Math.PI / 2, 0, 0] }),
				'#5a6442',
				3,
			);
	// pavements of pale slabs along every house front, with a granite kerb
	for (const h of HOUSES) {
		const frame = matrix({ p: [h.x, 0, h.z], r: [0, h.ry, 0] });
		const at = (a: At): THREE.Matrix4 => matrix(a, frame);
		kit.put('slab', SHAPES.box, at({ p: [0, 0.02, h.d / 2 + 0.7], s: [h.w, 0.04, 1.4] }), '#d9d4ca', 2.4);
		kit.put('stone', SHAPES.box, at({ p: [0, 0.04, h.d / 2 + 1.45], s: [h.w, 0.08, 0.14] }), '#8f8c86', 2);
	}
	// a ring of slabs round the fountain
	kit.put('slab', SHAPES.cylinder, matrix({ p: [FOUNTAIN.x, 0.015, FOUNTAIN.z], s: [7, 0.03, 7] }), '#d6d0c4', 2.4);
}

export function buildLamps(kit: Kit): void {
	for (const l of LAMPS) {
		const at = (a: At): THREE.Matrix4 =>
			matrix({ ...a, p: [l.x + (a.p?.[0] ?? 0), a.p?.[1] ?? 0, l.z + (a.p?.[2] ?? 0)] });
		kit.put('iron', taper, at({ p: [0, 0.3, 0], s: [0.16, 0.6, 0.16] }), '#1d1c1a');
		kit.put('iron', SHAPES.cylinder, at({ p: [0, 1.9, 0], s: [0.1, 3.2, 0.1] }), '#1d1c1a');
		kit.put('iron', SHAPES.cylinder, at({ p: [0, 3.3, 0], s: [0.24, 0.06, 0.24] }), '#1d1c1a');
		kit.put('lamp', SHAPES.box, at({ p: [0, LAMP_Y, 0], s: [0.3, 0.42, 0.3] }), '#ffd59a');
		for (const [dx, dz] of [
			[-1, -1],
			[1, -1],
			[-1, 1],
			[1, 1],
		] as const)
			kit.put('iron', SHAPES.box, at({ p: [dx * 0.15, LAMP_Y, dz * 0.15], s: [0.03, 0.44, 0.03] }), '#1d1c1a');
		kit.put('iron', cone, at({ p: [0, LAMP_Y + 0.33, 0], r: [0, Math.PI / 4, 0], s: [0.3, 0.24, 0.3] }), '#1d1c1a');
		kit.put('iron', SHAPES.sphere, at({ p: [0, LAMP_Y + 0.5, 0], s: [0.04, 0.04, 0.04] }), '#1d1c1a');
	}
}

export function buildBenches(kit: Kit): void {
	for (const b of BENCHES) {
		const frame = matrix({ p: [b.x, 0, b.z], r: [0, b.ry, 0] });
		const at = (a: At): THREE.Matrix4 => matrix(a, frame);
		const w = BENCH.width;
		for (const z of [-0.17, 0, 0.17])
			kit.put('wood', SHAPES.box, at({ p: [0, BENCH.seat, z + 0.05], s: [w, 0.045, 0.13] }), '#8a5a3b');
		for (const y of [0.66, 0.84])
			kit.put('wood', SHAPES.box, at({ p: [0, y, -0.25], r: [-0.18, 0, 0], s: [w, 0.11, 0.04] }), '#8a5a3b');
		for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) {
			kit.put('iron', SHAPES.box, at({ p: [x, BENCH.seat / 2, 0.15], s: [0.05, BENCH.seat, 0.05] }), '#1d1c1a');
			kit.put('iron', SHAPES.box, at({ p: [x, 0.45, -0.2], r: [-0.18, 0, 0], s: [0.05, 0.9, 0.05] }), '#1d1c1a');
			kit.put('iron', SHAPES.box, at({ p: [x, 0.63, 0.02], s: [0.06, 0.04, 0.5] }), '#1d1c1a');
		}
	}
}

export function buildFountain(kit: Kit): void {
	const { x, z, r } = FOUNTAIN;
	const at = (a: At): THREE.Matrix4 => matrix({ ...a, p: [x + (a.p?.[0] ?? 0), a.p?.[1] ?? 0, z + (a.p?.[2] ?? 0)] });
	kit.put('stone', SHAPES.cylinder, at({ p: [0, 0.25, 0], s: [r * 2, 0.5, r * 2] }), '#a7a299', 2);
	kit.put('stone', SHAPES.cylinder, at({ p: [0, 0.53, 0], s: [r * 2 + 0.16, 0.1, r * 2 + 0.16] }), '#bdb7ac', 2);
	kit.put('water', SHAPES.cylinder, at({ p: [0, 0.5, 0], s: [r * 2 - 0.3, 0.04, r * 2 - 0.3] }), '#ffffff');
	kit.put('stone', taper, at({ p: [0, 1.0, 0], s: [0.32, 1.2, 0.32] }), '#a7a299', 2);
	kit.put('stone', taper, at({ p: [0, 1.72, 0], r: [Math.PI, 0, 0], s: [1.2, 0.3, 1.2] }), '#bdb7ac', 2);
	kit.put('water', SHAPES.cylinder, at({ p: [0, 1.86, 0], s: [1.05, 0.03, 1.05] }), '#ffffff');
	kit.put('stone', SHAPES.sphere, at({ p: [0, 2.05, 0], s: [0.14, 0.2, 0.14] }), '#bdb7ac', 2);
}

/** A lumpy ball of leaves (or needles): a sphere pushed in and out, smooth shaded. */
function lumpy(rnd: () => number): THREE.BufferGeometry {
	const g = new THREE.SphereGeometry(1, 12, 9);
	const pos = g.getAttribute('position');
	const a = rnd() * 6;
	const b = rnd() * 6;
	for (let i = 0; i < pos.count; i++) {
		const v = new THREE.Vector3().fromBufferAttribute(pos, i);
		const k = 1 + 0.16 * Math.sin(v.x * 5 + a) * Math.sin(v.y * 6 + b) + 0.1 * Math.sin(v.z * 9 + a + b);
		pos.setXYZ(i, v.x * k, v.y * k, v.z * k);
	}
	g.computeVertexNormals();
	return g;
}

export function buildTrees(kit: Kit): void {
	const rnd = seeded(71);
	const leaf = new THREE.Color();
	for (const t of TREES) {
		const at = (a: At): THREE.Matrix4 =>
			matrix({ ...a, p: [t.x + (a.p?.[0] ?? 0), a.p?.[1] ?? 0, t.z + (a.p?.[2] ?? 0)] });
		if (t.kind === 'spruce') spruce(kit, at, t, rnd, leaf);
		else broadleaf(kit, at, t, rnd, leaf);
	}
}

function spruce(kit: Kit, at: (a: At) => THREE.Matrix4, t: Tree, rnd: () => number, leaf: THREE.Color): void {
	kit.put('bark', taper, at({ p: [0, t.h * 0.15, 0], s: [0.3, t.h * 0.3, 0.3] }), '#3a2c22');
	const tiers = 6;
	for (let i = 0; i < tiers; i++) {
		const k = i / tiers;
		const r = t.h * 0.26 * (1 - k * 0.8);
		leaf.setHSL(0.33 + rnd() * 0.04, 0.35, 0.16 + rnd() * 0.05 + k * 0.03);
		kit.put(
			'leaf',
			cone,
			at({ p: [0, t.h * (0.22 + k * 0.7), 0], r: [0, rnd() * 3, 0], s: [r, t.h * 0.3, r] }),
			leaf.clone(),
		);
	}
}

function broadleaf(kit: Kit, at: (a: At) => THREE.Matrix4, t: Tree, rnd: () => number, leaf: THREE.Color): void {
	const birch = t.kind === 'birch';
	const trunkH = t.h * (birch ? 0.75 : 0.5);
	kit.put(
		'bark',
		taper,
		at({ p: [0, trunkH / 2, 0], s: [birch ? 0.15 : 0.4, trunkH, birch ? 0.15 : 0.4] }),
		birch
			? (_x, y) => new THREE.Color(Math.sin(y * 9.1) * Math.sin(y * 3.3 + 1) > 0.35 ? '#2d2a26' : '#cfcac0')
			: '#4a3b2e',
	);
	const crown = birch
		? { y: t.h * 0.68, rx: 1.6, ry: 2.6, cards: 70, size: 1.1, core: 2 }
		: { y: t.h * 0.66, rx: 2.7, ry: 2.4, cards: 110, size: 1.5, core: 4 };
	const base = new THREE.Vector3(t.x, crown.y, t.z);
	// a few dark masses inside, so the crown is not see-through
	for (let i = 0; i < crown.core; i++) {
		const g = lumpy(rnd);
		const s = crown.rx * 0.55;
		leaf.setHSL(0.26, 0.4, birch ? 0.12 : 0.08);
		kit.put(
			'leaf',
			g,
			at({
				p: [
					(rnd() - 0.5) * crown.rx * 0.6,
					crown.y + (rnd() - 0.5) * crown.ry * 0.6,
					(rnd() - 0.5) * crown.rx * 0.6,
				],
				s: [s, s * 0.85, s],
			}),
			leaf.clone(),
		);
		g.dispose();
	}
	// leaf cards: clusters of leaves cut out of a texture, lit as one round crown
	for (let i = 0; i < crown.cards; i++) {
		const u = rnd() * Math.PI * 2;
		const v = Math.acos(2 * rnd() - 1);
		const r = Math.cbrt(0.35 + rnd() * 0.65);
		const c = new THREE.Vector3(
			Math.sin(v) * Math.cos(u) * crown.rx * r,
			Math.cos(v) * crown.ry * r * 0.8,
			Math.sin(v) * Math.sin(u) * crown.rx * r,
		).add(base);
		const out = c.clone().sub(base).normalize();
		const lift = Math.min(1, Math.max(0, (c.y - base.y + crown.ry) / (2 * crown.ry)));
		leaf.setHSL(
			(birch ? 0.19 : 0.23) + rnd() * 0.05,
			birch ? 0.55 : 0.5,
			((birch ? 0.3 : 0.2) + rnd() * 0.08) * (0.65 + 0.35 * lift),
		);
		const g = card(c, out, crown.size * (0.7 + rnd() * 0.6), rnd);
		kit.put('foliage', g, IDENTITY, leaf.clone(), 0);
		g.dispose();
	}
}

const IDENTITY = new THREE.Matrix4();

/** One square leaf card at `c`, turned at random, its normals pointing out of the crown so it shades as a whole. */
function card(c: THREE.Vector3, out: THREE.Vector3, size: number, rnd: () => number): THREE.BufferGeometry {
	const g = new THREE.PlaneGeometry(size, size);
	g.rotateX(rnd() * Math.PI);
	g.rotateY(rnd() * Math.PI * 2);
	g.rotateZ(rnd() * Math.PI);
	g.translate(c.x, c.y, c.z);
	const n = g.getAttribute('normal');
	for (let i = 0; i < n.count; i++) n.setXYZ(i, out.x, out.y, out.z);
	return g;
}

export function disposeProps(): void {
	taper.dispose();
	cone.dispose();
}
