// The café in the clearing: a two-storey Swedish country house in ochre board-and-batten with white trim, six-pane
// windows, a tiled roof with two chimneys, a gabled porch with a lantern, and the orchid in a lit ground-floor window.
import * as THREE from 'three';
import { M, box, cyl, lathe, rnd, rr, sphere, softBox, type Batch, type PieceKey } from '../cafe/kit';
import { lantern, orchid } from '../cafe/decor';
import { K, outdoors, put, slab, type ClearingRecord } from './parts';

/** Where the house stands and how big it is (metres); the front faces +z. */
export const HOUSE = {
	x: -3.2,
	z: -1.5,
	w: 10.4,
	d: 7.2,
	plinth: 0.62,
	storey: 2.85,
	pitch: (38 * Math.PI) / 180,
	overhang: 0.42,
} as const;
const P = HOUSE.plinth;
const E = P + HOUSE.storey * 2 + 0.25;
const W = HOUSE.w;
const D = HOUSE.d;
const R = E + (D / 2) * Math.tan(HOUSE.pitch);
/** The foot of the porch steps, in world coordinates: where the path ends. */
export const DOORSTEP = { x: HOUSE.x, z: HOUSE.z + D / 2 + 2.5 } as const;

const OCHRE = '#d6b77a';
const WHITE = '#efe9dc';
const GREEN = '#2f4a3a';
const CLAY = '#8c4632';

export interface Rect {
	readonly x0: number;
	readonly x1: number;
	readonly y0: number;
	readonly y1: number;
}

/** Wall from boxes around rectangular openings, in a façade frame (outer surface z = 0, wall towards -z). */
export function wall(
	b: Batch,
	x0: number,
	x1: number,
	y0: number,
	y1: number,
	holes: readonly Rect[],
	t = 0.22,
	{ color = OCHRE, key = K.paint }: { color?: string; key?: PieceKey } = {},
): void {
	const xs = [...new Set([x0, x1, ...holes.flatMap((o) => [o.x0, o.x1])])]
		.filter((x) => x >= x0 && x <= x1)
		.sort((a, b2) => a - b2);
	for (let i = 0; i < xs.length - 1; i++) {
		const xa = xs[i] ?? 0;
		const xb = xs[i + 1] ?? 0;
		const cut = holes.filter((o) => o.x0 <= xa + 1e-6 && o.x1 >= xb - 1e-6).sort((a, b2) => a.y0 - b2.y0);
		let y = y0;
		for (const o of cut) {
			slab(b, key, [xa, xb], [y, Math.max(y, o.y0)], [-t, 0], { color, axis: 1 });
			y = Math.max(y, o.y1);
		}
		slab(b, key, [xa, xb], [y, y1], [-t, 0], { color, axis: 1 });
	}
}

/** Vertical battens over the boards, skipping the given rectangles; `top` gives the top at x (gables). */
export function battens(
	b: Batch,
	x0: number,
	x1: number,
	y0: number,
	top: (x: number) => number,
	skip: readonly Rect[],
	color = OCHRE,
): void {
	for (let x = x0 + 0.13; x < x1 - 0.1; x += 0.24) {
		const y1 = top(x);
		if (y1 - y0 < 0.05) continue;
		const cut = skip.filter((o) => x > o.x0 - 0.03 && x < o.x1 + 0.03).sort((a, b2) => a.y0 - b2.y0);
		let y = y0;
		const tint = new THREE.Color(color).offsetHSL(0, rr(-0.03, 0.02), rr(-0.025, 0.02));
		for (const o of cut) {
			slab(b, K.paint, [x - 0.028, x + 0.028], [y, Math.min(y1, o.y0)], [0, 0.028], { color: tint, axis: 1 });
			y = Math.max(y, o.y1);
		}
		slab(b, K.paint, [x - 0.028, x + 0.028], [y, y1], [0, 0.028], { color: tint, axis: 1 });
	}
}

interface WindowOptions {
	/** How lit the room behind is (0 dark, 1 full); the orchid's window has a real room instead. */
	lit: number;
	v: number;
	rows?: number;
	orchid?: boolean;
	/** Thrown light in cd/m² (an area light outside the glass); 0 for none. */
	nits?: number;
}

/** The skip rectangle of a window's casing, sill and crown. */
export const trimRect = (o: Rect): Rect => ({ x0: o.x0 - 0.16, x1: o.x1 + 0.16, y0: o.y0 - 0.16, y1: o.y1 + 0.4 });

/** A six-pane casement window in a white casing with a sill and a crown, set into the wall in a façade frame. */
export function windowAt(b: Batch, C: ClearingRecord, o: Rect, opt: WindowOptions): void {
	const w = o.x1 - o.x0;
	const h = o.y1 - o.y0;
	const cx = (o.x0 + o.x1) / 2;
	const cy = (o.y0 + o.y1) / 2;
	const T = { color: WHITE };
	const cw = 0.12;
	// reveals lined with white boards
	slab(b, K.trim, [o.x0, o.x0 + 0.025], [o.y0, o.y1], [-0.22, 0], T);
	slab(b, K.trim, [o.x1 - 0.025, o.x1], [o.y0, o.y1], [-0.22, 0], T);
	slab(b, K.trim, [o.x0, o.x1], [o.y1 - 0.025, o.y1], [-0.22, 0], T);
	slab(b, K.trim, [o.x0, o.x1], [o.y0, o.y0 + 0.02], [-0.22, 0], T);
	// casing, crown and sill
	slab(b, K.trim, [o.x0 - cw, o.x0], [o.y0 - 0.02, o.y1 + cw], [0, 0.045], T);
	slab(b, K.trim, [o.x1, o.x1 + cw], [o.y0 - 0.02, o.y1 + cw], [0, 0.045], T);
	slab(b, K.trim, [o.x0, o.x1], [o.y1, o.y1 + cw], [0, 0.045], T);
	slab(b, K.trim, [o.x0 - cw - 0.03, o.x1 + cw + 0.03], [o.y1 + cw, o.y1 + cw + 0.17], [0, 0.04], T);
	slab(b, K.trim, [o.x0 - cw - 0.05, o.x1 + cw + 0.05], [o.y1 + cw + 0.17, o.y1 + cw + 0.2], [0, 0.07], T);
	slab(b, K.trim, [o.x0 - cw - 0.09, o.x1 + cw + 0.09], [o.y1 + cw + 0.2, o.y1 + cw + 0.26], [0, 0.13], T);
	put(b, K.trim, box(w + 2 * cw + 0.12, 0.05, 0.17), M(cx, o.y0 - 0.03, 0.06, 0.1), T);
	slab(b, K.trim, [o.x0 - cw + 0.02, o.x1 + cw - 0.02], [o.y0 - 0.16, o.y0 - 0.05], [0, 0.035], T);
	// two casements, three panes each, set back in the opening
	const z0 = -0.12;
	const z1 = -0.065;
	const f = 0.055;
	slab(b, K.trim, [o.x0, o.x0 + f], [o.y0, o.y1], [z0, z1], T);
	slab(b, K.trim, [o.x1 - f, o.x1], [o.y0, o.y1], [z0, z1], T);
	slab(b, K.trim, [o.x0, o.x1], [o.y1 - f, o.y1], [z0, z1], T);
	slab(b, K.trim, [o.x0, o.x1], [o.y0, o.y0 + f * 1.3], [z0, z1], T);
	slab(b, K.trim, [cx - 0.045, cx + 0.045], [o.y0, o.y1], [z0, z1 + 0.01], T);
	const rows = opt.rows ?? 3;
	for (let r = 1; r < rows; r++) {
		const y = o.y0 + f * 1.3 + ((h - f * 2.3) * r) / rows;
		slab(b, K.trim, [o.x0, o.x1], [y - 0.016, y + 0.016], [z0 + 0.01, z1 - 0.005], T);
	}
	put(b, K.glass, new THREE.PlaneGeometry(w - 0.02, h - 0.02), M(cx, cy, -0.095), { color: '#ffffff', ao: 1 });
	// inner sill
	slab(b, K.trim, [o.x0 - 0.05, o.x1 + 0.05], [o.y0 - 0.03, o.y0 + 0.005], [-0.42, -0.12], T);
	if (opt.orchid) {
		orchidRoom(b, C, o);
	} else {
		C.cards.push({ m: b.top.clone().multiply(M(cx, cy, -0.62)), w: w + 1.1, h: h + 1.1, v: opt.v, lit: opt.lit });
	}
	const nits = opt.nits ?? 0;
	if (nits > 0) C.panes.push({ m: b.top.clone().multiply(M(cx, cy, 0.02)), w: w * 0.9, h: h * 0.9, nits });
}

/** The room behind the orchid's window: papered walls, a lamp, a picture, and the orchid on the sill. */
function orchidRoom(b: Batch, C: ClearingRecord, o: Rect): void {
	const cx = (o.x0 + o.x1) / 2;
	const x0 = cx - 1.7;
	const x1 = cx + 1.7;
	const y0 = P;
	const y1 = P + HOUSE.storey - 0.05;
	const zb = -2.6;
	const paper = { color: '#6f8a5c', ao: 1 };
	slab(b, K.room, [x0, x1], [y0, y1], [zb - 0.05, zb], paper);
	slab(b, K.room, [x0 - 0.05, x0], [y0, y1], [zb, -0.22], paper);
	slab(b, K.room, [x1, x1 + 0.05], [y0, y1], [zb, -0.22], paper);
	slab(b, K.room, [x0, x1], [y1, y1 + 0.05], [zb, -0.22], { color: '#e8dcc2', ao: 1 });
	slab(b, K.wood, [x0, x1], [y0 - 0.05, y0], [zb, -0.22], { color: '#7a4a2a', ao: 1, axis: 2 });
	// wainscot and a dado rail
	slab(b, K.room, [x0, x1], [y0, y0 + 0.9], [zb, zb + 0.03], { color: '#5e3c22', ao: 0.9 });
	slab(b, K.trim, [x0, x1], [y0 + 0.9, y0 + 0.94], [zb, zb + 0.05], { color: '#e8dcc2', ao: 1 });
	// a picture in a gilt frame
	slab(b, K.brass, [cx - 0.75, cx + 0.25], [y0 + 1.35, y0 + 2.05], [zb, zb + 0.04], { color: '#ffffff', ao: 1 });
	slab(b, K.room, [cx - 0.69, cx + 0.19], [y0 + 1.41, y0 + 1.99], [zb, zb + 0.045], { color: '#3f5a3a', ao: 1 });
	// a bookcase to one side
	slab(b, K.wood, [x1 - 1.0, x1 - 0.05], [y0, y0 + 2.1], [zb, zb + 0.4], { color: '#4a2a16', ao: 0.9 });
	for (let s = 0; s < 5; s++)
		for (let i = 0; i < 9; i++)
			slab(
				b,
				K.matte,
				[x1 - 0.97 + i * 0.1, x1 - 0.9 + i * 0.1],
				[y0 + 0.2 + s * 0.38, y0 + 0.2 + s * 0.38 + rr(0.22, 0.3)],
				[zb + 0.06, zb + 0.36],
				{ color: new THREE.Color().setHSL(rnd(), rr(0.3, 0.5), rr(0.2, 0.35)), ao: 0.8 },
			);
	// a standard lamp with a glowing shade
	const lx = x0 + 0.55;
	put(b, K.brass, cyl(0.012, 0.012, 1.4, 8), M(lx, y0 + 0.7, zb + 0.5), { color: '#ffffff', ao: 1 });
	put(
		b,
		K.glow,
		lathe(
			[
				[0.0, 0],
				[0.24, 0],
				[0.16, 0.3],
				[0.0, 0.3],
			],
			20,
		),
		M(lx, y0 + 1.4, zb + 0.5),
		{ color: '#ffd9a0', ao: 1 },
	);
	C.X.lights.push({
		type: 'point',
		cd: 140,
		k: 2600,
		pos: new THREE.Vector3(lx, y0 + 1.6, zb + 0.6).applyMatrix4(b.top),
	});
	// lace half curtains tied back to the sides
	for (const s of [-1, 1]) {
		const xc = s < 0 ? o.x0 + 0.12 : o.x1 - 0.12;
		for (let i = 0; i < 5; i++)
			put(
				b,
				K.linen,
				cyl(0.035, 0.05, o.y1 - o.y0 + 0.2, 8),
				M(xc + s * i * 0.02 - s * 0.05, (o.y0 + o.y1) / 2 + 0.1, -0.3 - i * 0.012, 0, 0, s * 0.05),
				{ color: '#f4ecdc', ao: 1 },
			);
	}
	// the orchid on the sill, a little larger than in the café so it reads from the garden
	b.at(M(cx - 0.2, o.y0 + 0.005, -0.3, 0, 0.3, 0, 1.6), () => {
		outdoors(b, () => {
			orchid(b);
		});
	});
	// a small lamp hidden above the window lights the blooms from the front
	C.X.lights.push({
		type: 'point',
		cd: 6,
		k: 2700,
		pos: new THREE.Vector3(cx - 0.1, o.y1 - 0.12, -0.2).applyMatrix4(b.top),
	});
	// a second, smaller pot of moss green fern beside it
	put(b, K.matte, cyl(0.07, 0.055, 0.12, 12), M(cx + 0.3, o.y0 + 0.06, -0.3), { color: '#7a4a32', ao: 1 });
	for (let i = 0; i < 9; i++)
		put(
			b,
			K.leaf,
			sphere(rr(0.05, 0.08), 8, 6),
			M(cx + 0.3 + rr(-0.08, 0.08), o.y0 + 0.17 + rr(0, 0.1), -0.3 + rr(-0.06, 0.06)),
			{ color: '#3d5a2a', ao: 0.8 },
		);
}

/** A corrugated strip of clay tiles in a slope frame (y up out of the roof, z down the slope). */
function tileCourse(b: Batch, x0: number, x1: number, z: number, depth: number, clay: string): void {
	const tile = 0.26;
	const seg = tile * 2;
	// short runs of tiles in slightly different clays, staggered from course to course
	for (let a = x0 - rnd() * seg; a < x1; a += seg) {
		const s0 = Math.max(a, x0);
		const s1 = Math.min(a + seg, x1);
		const len = s1 - s0;
		if (len < 0.02) continue;
		const g = new THREE.PlaneGeometry(len, depth, Math.max(2, Math.round((len / tile) * 6)), 1);
		g.rotateX(-Math.PI / 2);
		const p = g.getAttribute('position');
		for (let i = 0; i < p.count; i++) {
			const u = (p.getX(i) + len / 2 + s0 - x0) / tile;
			p.setY(i, 0.045 * Math.pow(Math.abs(Math.sin(Math.PI * u)), 0.7));
		}
		g.computeVertexNormals();
		const c = new THREE.Color(clay).offsetHSL(rr(-0.01, 0.012), rr(-0.05, 0.04), rr(-0.035, 0.03));
		if (rnd() < 0.08) c.lerp(new THREE.Color('#5a5a3a'), 0.25);
		// each course tips up at its lower edge so it laps over the next one
		put(b, K.roof, g, M((s0 + s1) / 2, 0.02, z + depth / 2, -0.07), { color: c, ao: 1 });
	}
}

/** One slope of a roof in a slope frame: boards under, tile courses on top, white barge boards and a fascia. */
function slope(b: Batch, half: number, length: number, clay: string, fasciaColor = WHITE): void {
	slab(b, K.trim, [-half, half], [-0.16, 0], [0, length], { color: '#d9d1c2', ao: 0.8 });
	const course = 0.3;
	for (let z = length - course; z > -course; z -= course)
		tileCourse(b, -half + 0.03, half - 0.03, Math.max(0, z), course + 0.05, clay);
	for (const s of [-1, 1])
		slab(b, K.trim, [s * half - 0.025, s * half + 0.025], [-0.24, 0.08], [0, length], { color: fasciaColor });
	slab(b, K.trim, [-half - 0.03, half + 0.03], [-0.26, 0.02], [length - 0.03, length + 0.02], { color: fasciaColor });
}

/** A gable roof with its ridge along x: ridge height `ridge`, half span `hs` (at the walls), pitch, overhangs. */
export function gableRoof(
	b: Batch,
	ridge: number,
	hw: number,
	hs: number,
	pitch: number,
	ov: number,
	ovg: number,
	clay = CLAY,
	ridgeClay = '#7e3e2c',
): void {
	const length = (hs + ov) / Math.cos(pitch);
	for (const s of [1, -1])
		b.at(M(0, ridge, 0, 0, s > 0 ? 0 : Math.PI, 0), () => {
			b.at(M(0, 0, 0, pitch), () => {
				slope(b, hw + ovg, length, clay);
			});
		});
	// ridge tiles
	for (let x = -hw - ovg; x < hw + ovg - 0.05; x += 0.4)
		put(b, K.roof, cyl(0.12, 0.13, 0.42, 14), M(x + 0.2, ridge + 0.05, 0, 0, 0, Math.PI / 2), {
			color: new THREE.Color(ridgeClay).offsetHSL(0, 0, rr(-0.04, 0.03)),
			ao: 1,
		});
}

function chimney(b: Batch, x: number, z: number): void {
	const y0 = E - 0.5;
	const y1 = R + 1.15;
	slab(b, K.trim, [x - 0.34, x + 0.34], [y0, y1], [z - 0.28, z + 0.28], { color: '#dcd3c4', ao: 1 });
	slab(b, K.trim, [x - 0.4, x + 0.4], [y1 - 0.32, y1 - 0.22], [z - 0.34, z + 0.34], { color: '#dcd3c4', ao: 1 });
	slab(b, K.brick, [x - 0.37, x + 0.37], [y1 - 0.22, y1 - 0.06], [z - 0.31, z + 0.31], { color: '#7a3a28', ao: 1 });
	slab(b, K.iron, [x - 0.42, x + 0.42], [y1 + 0.12, y1 + 0.16], [z - 0.36, z + 0.36], { color: '#ffffff', ao: 1 });
	for (const sx of [-1, 1])
		for (const sz of [-1, 1])
			slab(
				b,
				K.iron,
				[x + sx * 0.36 - 0.02, x + sx * 0.36 + 0.02],
				[y1 - 0.06, y1 + 0.12],
				[z + sz * 0.3 - 0.02, z + sz * 0.3 + 0.02],
				{
					color: '#ffffff',
					ao: 1,
				},
			);
}

/** Granite plinth: two courses of rough stones around the footprint. */
function plinth(b: Batch): void {
	slab(b, K.stone, [-W / 2 + 0.05, W / 2 - 0.05], [0, P], [-D / 2 + 0.05, D / 2 - 0.05], { color: '#4a4844' });
	const sides: readonly [number, number, number, number][] = [
		[-W / 2, D / 2, W, 0],
		[W / 2, -D / 2, W, Math.PI],
		[W / 2, D / 2, D, Math.PI / 2],
		[-W / 2, -D / 2, D, -Math.PI / 2],
	];
	for (const [sx, sz, len, ry] of sides) {
		const dir = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
		for (let row = 0; row < 2; row++) {
			let t = row * 0.25;
			while (t < len) {
				const l = Math.min(rr(0.45, 0.85), len - t + 0.05);
				const h = P / 2 + rr(-0.03, 0.02);
				const g = softBox(l - 0.03, h - 0.025, 0.3, 0.05, [3, 2, 2], () => (rnd() - 0.5) * 0.012);
				const c = new THREE.Color().setHSL(rr(0.05, 0.12), rr(0.03, 0.1), rr(0.36, 0.52));
				put(
					b,
					K.stone,
					g,
					M(sx + dir.x * (t + l / 2), row * (P / 2) + h / 2, sz + dir.z * (t + l / 2), 0, ry, 0).multiply(
						M(0, 0, -0.1),
					),
					{ color: c },
				);
				t += l;
			}
		}
	}
}

/** The porch (farstukvist): a platform with railings, turned posts, a small gable with a sunburst, and a lantern. */
function porch(b: Batch, C: ClearingRecord): void {
	const hw = 1.35;
	const dz = 1.7;
	const top = P;
	const eave = P + 2.45;
	const pitch = (36 * Math.PI) / 180;
	const ridge = eave + hw * Math.tan(pitch);
	slab(b, K.stone, [-hw - 0.05, hw + 0.05], [0, top - 0.1], [0, dz], { color: '#5b5852' });
	for (let i = 0; i < 12; i++)
		slab(b, K.wood, [-hw, hw], [top - 0.1, top], [i * (dz / 12) + 0.004, (i + 1) * (dz / 12) - 0.004], {
			color: new THREE.Color('#8f8373').offsetHSL(0, 0, rr(-0.03, 0.03)),
			axis: 0,
		});
	// granite steps
	const steps: readonly [number, number, number][] = [
		[top - 0.2, dz, dz + 0.36],
		[top - 0.4, dz + 0.36, dz + 0.72],
	];
	for (const [y, z0, z1] of steps)
		put(
			b,
			K.stone,
			softBox(2.1, 0.2, z1 - z0 + 0.05, 0.03, [6, 2, 3], () => (rnd() - 0.5) * 0.004),
			M(0, y - 0.1 + 0.0, (z0 + z1) / 2),
			{
				color: new THREE.Color('#77736b').offsetHSL(0, 0, rr(-0.04, 0.04)),
			},
		);
	// turned posts and half posts against the wall
	const postProfile: [number, number][] = [
		[0.09, 0],
		[0.09, 0.16],
		[0.06, 0.2],
		[0.05, 0.5],
		[0.065, 0.62],
		[0.045, 0.72],
		[0.04, 1.9],
		[0.06, 2.0],
		[0.045, 2.08],
		[0.05, 2.25],
		[0.085, 2.35],
		[0.085, eave - top],
	];
	for (const s of [-1, 1]) {
		put(b, K.trim, lathe(postProfile, 16), M(s * (hw - 0.12), top, dz - 0.14), { color: WHITE });
		slab(b, K.trim, [s * (hw - 0.12) - 0.05, s * (hw - 0.12) + 0.05], [top, eave], [0.02, 0.1], { color: WHITE });
		// railing with balusters
		const x = s * (hw - 0.12);
		slab(b, K.trim, [x - 0.04, x + 0.04], [top + 0.86, top + 0.92], [0.05, dz - 0.14], { color: WHITE });
		slab(b, K.trim, [x - 0.03, x + 0.03], [top + 0.05, top + 0.1], [0.05, dz - 0.14], { color: WHITE });
		for (let z = 0.16; z < dz - 0.2; z += 0.13)
			put(
				b,
				K.trim,
				lathe(
					[
						[0.02, 0],
						[0.025, 0.1],
						[0.015, 0.4],
						[0.025, 0.7],
						[0.02, 0.76],
					],
					8,
				),
				M(x, top + 0.1, z),
				{ color: WHITE },
			);
	}
	// lintel beams, ceiling
	slab(b, K.trim, [-hw, hw], [eave - 0.22, eave], [dz - 0.22, dz - 0.06], { color: WHITE });
	for (const s of [-1, 1])
		slab(b, K.trim, [s * (hw - 0.12) - 0.06, s * (hw - 0.12) + 0.06], [eave - 0.22, eave], [0, dz], {
			color: WHITE,
		});
	slab(b, K.trim, [-hw, hw], [eave - 0.02, eave], [0, dz], { color: '#e6dfd0', ao: 0.85 });
	// gable: ochre boards with a white sunburst
	b.at(M(0, 0, dz - 0.08), () => {
		const shape = new THREE.Shape();
		shape.moveTo(-hw, eave);
		shape.lineTo(hw, eave);
		shape.lineTo(0, ridge);
		shape.closePath();
		const tri = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false });
		put(b, K.paint, tri, M(0, 0, -0.06), { color: OCHRE, axis: 1 });
		for (let i = 0; i < 9; i++) {
			const a = (i / 8) * Math.PI;
			const tp = Math.tan(pitch);
			const len = ((hw * tp) / (Math.sin(a) + Math.abs(Math.cos(a)) * tp)) * 0.82;
			put(
				b,
				K.trim,
				box(0.045, len, 0.02),
				M(Math.cos(a) * len * 0.5, eave + 0.05 + Math.sin(a) * len * 0.5, 0.01, 0, 0, a - Math.PI / 2),
				{ color: WHITE },
			);
		}
		put(b, K.trim, cyl(0.16, 0.16, 0.03, 20, false), M(0, eave + 0.05, 0.02, Math.PI / 2), { color: WHITE });
		// a pendant finial at the apex
		put(
			b,
			K.trim,
			lathe(
				[
					[0.0, 0],
					[0.04, 0.05],
					[0.05, 0.15],
					[0.02, 0.3],
					[0.03, 0.42],
					[0.0, 0.62],
				],
				12,
			),
			M(0, ridge - 0.55, 0.07),
			{ color: WHITE },
		);
	});
	// the porch roof, ridge along z
	b.at(M(0, 0, 0, 0, Math.PI / 2, 0), () => {
		b.at(M(-(dz + 0.12) / 2, 0, 0), () => {
			gableRoof(b, ridge + 0.02, (dz + 0.12) / 2, hw, pitch, 0.18, 0);
		});
	});
	// the lantern under the porch, the one lamp that is always lit
	b.at(M(0, eave - 0.85, dz * 0.55), () => {
		outdoors(b, () => {
			lantern(b, C.X, {
				r: 0.14,
				h: 0.34,
				chain: 0.32,
				metal: K.iron,
				light: { type: 'point', cd: 90, k: 2300, shadow: true },
			});
		});
	});
}

/** The front door: two green leaves with raised panels and glazed tops, a lit fanlight, brass handles. */
export function door(b: Batch, C: ClearingRecord, o: Rect, color = GREEN): void {
	const w = o.x1 - o.x0;
	const cx = (o.x0 + o.x1) / 2;
	const fan = o.y1 - 0.45;
	const T = { color: WHITE };
	slab(b, K.trim, [o.x0, o.x0 + 0.03], [o.y0, o.y1], [-0.22, 0], T);
	slab(b, K.trim, [o.x1 - 0.03, o.x1], [o.y0, o.y1], [-0.22, 0], T);
	slab(b, K.trim, [o.x0, o.x1], [o.y1 - 0.03, o.y1], [-0.22, 0], T);
	const cw = 0.15;
	slab(b, K.trim, [o.x0 - cw, o.x0], [o.y0, o.y1 + cw], [0, 0.05], T);
	slab(b, K.trim, [o.x1, o.x1 + cw], [o.y0, o.y1 + cw], [0, 0.05], T);
	slab(b, K.trim, [o.x0, o.x1], [o.y1, o.y1 + cw], [0, 0.05], T);
	// a pediment over the door
	const shape = new THREE.Shape();
	shape.moveTo(-w / 2 - cw - 0.12, 0);
	shape.lineTo(w / 2 + cw + 0.12, 0);
	shape.lineTo(0, 0.38);
	shape.closePath();
	put(
		b,
		K.trim,
		new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false }),
		M(cx, o.y1 + cw + 0.04, 0),
		T,
	);
	slab(b, K.trim, [o.x0 - cw - 0.1, o.x1 + cw + 0.1], [o.y1 + cw, o.y1 + cw + 0.05], [0, 0.14], T);
	// fanlight: three panes
	slab(b, K.trim, [o.x0, o.x1], [fan - 0.06, fan], [-0.14, -0.06], T);
	for (const t of [1 / 3, 2 / 3])
		slab(b, K.trim, [o.x0 + w * t - 0.025, o.x0 + w * t + 0.025], [fan, o.y1], [-0.14, -0.06], T);
	put(b, K.glass, new THREE.PlaneGeometry(w, o.y1 - fan), M(cx, (fan + o.y1) / 2, -0.1), { color: '#ffffff', ao: 1 });
	C.cards.push({ m: b.top.clone().multiply(M(cx, (fan + o.y1) / 2, -0.6)), w: w + 1, h: 1.2, v: 1, lit: 1 });
	// the leaves
	const lw = w / 2 - 0.01;
	for (const s of [-1, 1]) {
		const x = cx + (s * w) / 4;
		const G = { color };
		const gy0 = o.y0 + 1.24;
		const gy1 = fan - 0.2;
		// stiles and rails around the glazed pane, solid below
		slab(b, K.door, [x - lw / 2, x + lw / 2], [o.y0, gy0], [-0.12, -0.07], G);
		slab(b, K.door, [x - lw / 2, x + lw / 2], [gy1, fan - 0.06], [-0.12, -0.07], G);
		slab(b, K.door, [x - lw / 2, x - lw / 2 + 0.1], [gy0, gy1], [-0.12, -0.07], G);
		slab(b, K.door, [x + lw / 2 - 0.1, x + lw / 2], [gy0, gy1], [-0.12, -0.07], G);
		// raised panels below, a glazed pane above
		for (const [y0, y1] of [
			[o.y0 + 0.14, o.y0 + 0.62],
			[o.y0 + 0.74, o.y0 + 1.12],
		] as const)
			slab(b, K.door, [x - lw / 2 + 0.1, x + lw / 2 - 0.1], [y0, y1], [-0.07, -0.045], G);
		put(b, K.glass, new THREE.PlaneGeometry(lw - 0.2, gy1 - gy0), M(x, (gy0 + gy1) / 2, -0.065), {
			color: '#ffffff',
			ao: 1,
		});
		slab(b, K.door, [x - lw / 2, x + lw / 2], [gy0 - 0.02, gy0], [-0.075, -0.06], G);
		slab(b, K.door, [x - lw / 2, x + lw / 2], [gy1, gy1 + 0.02], [-0.075, -0.06], G);
		put(b, K.brass, sphere(0.03, 12, 8), M(cx + s * 0.07, o.y0 + 1.05, -0.03), { color: '#ffffff', ao: 1 });
		C.cards.push({
			m: b.top.clone().multiply(M(x, (gy0 + gy1) / 2, -0.4)),
			w: lw + 0.3,
			h: gy1 - gy0 + 0.6,
			v: 2,
			lit: 0.9,
		});
	}
	// the fanlight throws its light onto the porch
	C.panes.push({ m: b.top.clone().multiply(M(cx, (fan + o.y1) / 2, 0.06)), w: w * 0.9, h: o.y1 - fan, nits: 25 });
}

/** An iron lantern on a bracket, in a façade frame: x along the wall, y the lantern's foot. */
export function wallLantern(b: Batch, C: ClearingRecord, x: number, y: number): void {
	const I = { color: '#ffffff' };
	slab(b, K.iron, [x - 0.06, x + 0.06], [y - 0.25, y + 0.15], [0.03, 0.06], I);
	put(b, K.iron, box(0.025, 0.025, 0.3), M(x, y - 0.02, 0.2), I);
	put(b, K.iron, box(0.02, 0.02, 0.3), M(x, y - 0.13, 0.15, 0.6), I);
	b.at(M(x, y, 0.34), () => {
		outdoors(b, () => {
			lantern(b, C.X, { r: 0.1, h: 0.26, metal: K.iron, light: { type: 'point', cd: 22, k: 2300 } });
		});
	});
}

/** The front façade, in its façade frame. */
function front(b: Batch, C: ClearingRecord): void {
	const g0 = P + 0.88;
	const g1 = g0 + 1.5;
	const u0 = P + HOUSE.storey + 0.82;
	const u1 = u0 + 1.35;
	const xs = [-3.85, -1.95, 1.95, 3.85];
	const door0: Rect = { x0: -0.64, x1: 0.64, y0: P, y1: P + 2.65 };
	const ground: Rect[] = xs.map((x) => ({ x0: x - 0.5, x1: x + 0.5, y0: g0, y1: g1 }));
	const upper: Rect[] = [...xs, 0].map((x) => ({ x0: x - 0.47, x1: x + 0.47, y0: u0, y1: u1 }));
	const holes = [...ground, ...upper, door0];
	wall(b, -W / 2, W / 2, P, E, holes);
	battens(b, -W / 2 + 0.15, W / 2 - 0.15, P + 0.12, () => E - 0.1, [
		...holes.map(trimRect),
		{ x0: -1.0, x1: 1.0, y0: P, y1: P + 3.4 },
	]);
	// corner boards, a belt between the storeys, a water table at the foot
	for (const s of [-1, 1])
		slab(b, K.trim, [(s * W) / 2 - (s > 0 ? 0.2 : 0), (s * W) / 2 + (s < 0 ? 0.2 : 0)], [P, E], [0, 0.05], {
			color: WHITE,
		});
	slab(b, K.trim, [-W / 2, W / 2], [P + HOUSE.storey + 0.02, P + HOUSE.storey + 0.24], [0, 0.05], { color: WHITE });
	slab(b, K.trim, [-W / 2, W / 2], [P + HOUSE.storey + 0.24, P + HOUSE.storey + 0.28], [0, 0.09], { color: WHITE });
	slab(b, K.trim, [-W / 2, W / 2], [P, P + 0.14], [0, 0.06], { color: WHITE });
	slab(b, K.trim, [-W / 2, W / 2], [E - 0.3, E], [0, 0.05], { color: WHITE });
	const lit = [0.95, 1, 0.9, 0.75];
	ground.forEach((o, i) => {
		windowAt(b, C, o, { lit: lit[i] ?? 1, v: i, orchid: i === 2, nits: 18 });
	});
	const ulit = [0.25, 0.75, 0.12, 0.6, 0.5];
	upper.forEach((o, i) => {
		windowAt(b, C, o, { lit: ulit[i] ?? 0.3, v: i + 1, nits: (ulit[i] ?? 0) > 0.5 ? 6 : 0 });
	});
	door(b, C, door0);
	porch(b, C);
	// wall lanterns between the ground-floor windows, throwing warm light along the boards
	for (const x of [-2.9, 2.9]) wallLantern(b, C, x, g1 - 0.05);
}

/** A gable end, in its façade frame (x along the wall, ±D/2). */
function gable(b: Batch, C: ClearingRecord, windows: boolean): void {
	const slopeTop = (x: number): number => E + (D / 2 - Math.abs(x)) * Math.tan(HOUSE.pitch);
	const g0 = P + 0.88;
	const u0 = P + HOUSE.storey + 0.82;
	const holes: Rect[] = windows
		? [
				{ x0: -1.85, x1: -0.85, y0: g0, y1: g0 + 1.5 },
				{ x0: 0.85, x1: 1.85, y0: g0, y1: g0 + 1.5 },
				{ x0: -1.82, x1: -0.88, y0: u0, y1: u0 + 1.35 },
				{ x0: 0.88, x1: 1.82, y0: u0, y1: u0 + 1.35 },
				{ x0: -0.4, x1: 0.4, y0: E + 0.6, y1: E + 1.5 },
			]
		: [];
	wall(
		b,
		-D / 2,
		D / 2,
		P,
		E,
		holes.filter((o) => o.y1 <= E),
	);
	const shape = new THREE.Shape();
	shape.moveTo(-D / 2, E);
	shape.lineTo(D / 2, E);
	shape.lineTo(0, R);
	shape.closePath();
	const attic = holes.find((o) => o.y0 >= E);
	if (attic) {
		const hole = new THREE.Path();
		hole.moveTo(attic.x0, attic.y0);
		hole.lineTo(attic.x0, attic.y1);
		hole.lineTo(attic.x1, attic.y1);
		hole.lineTo(attic.x1, attic.y0);
		hole.closePath();
		shape.holes.push(hole);
	}
	put(b, K.paint, new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: false }), M(0, 0, -0.22), {
		color: OCHRE,
		axis: 1,
	});
	battens(b, -D / 2 + 0.15, D / 2 - 0.15, P + 0.12, (x) => slopeTop(x) - 0.12, holes.map(trimRect));
	for (const s of [-1, 1])
		slab(b, K.trim, [(s * D) / 2 - (s > 0 ? 0.2 : 0), (s * D) / 2 + (s < 0 ? 0.2 : 0)], [P, E], [0, 0.05], {
			color: WHITE,
		});
	slab(b, K.trim, [-D / 2, D / 2], [P + HOUSE.storey + 0.02, P + HOUSE.storey + 0.24], [0, 0.05], { color: WHITE });
	slab(b, K.trim, [-D / 2, D / 2], [P, P + 0.14], [0, 0.06], { color: WHITE });
	slab(b, K.trim, [-D / 2, D / 2], [E - 0.05, E + 0.05], [0, 0.06], { color: WHITE });
	const lit = [0.85, 0.3, 0.55, 0.15, 0.4];
	holes.forEach((o, i) => {
		windowAt(b, C, o, { lit: lit[i] ?? 0.3, v: i + 2, rows: i === 4 ? 2 : 3, nits: i === 0 ? 14 : 0 });
	});
}

export function buildHouse(b: Batch, C: ClearingRecord): void {
	b.at(M(HOUSE.x, 0, HOUSE.z), () => {
		plinth(b);
		b.at(M(0, 0, D / 2), () => {
			front(b, C);
		});
		b.at(M(W / 2, 0, 0, 0, Math.PI / 2, 0), () => {
			gable(b, C, true);
		});
		b.at(M(-W / 2, 0, 0, 0, -Math.PI / 2, 0), () => {
			gable(b, C, false);
		});
		b.at(M(0, 0, -D / 2, 0, Math.PI, 0), () => {
			wall(b, -W / 2, W / 2, P, E, []);
		});
		gableRoof(b, R, W / 2, D / 2, HOUSE.pitch, HOUSE.overhang, 0.35);
		chimney(b, -2.4, -0.35);
		chimney(b, 2.6, -0.35);
	});
}
