// The town's square at dusk, rendered once in the studio (studio.ts) so it matches the café in the clearing: an old
// Swedish wooden town from townplan.ts, low houses in board and batten with white trim, climbing roses, flower boxes
// and wrought-iron signs, the café lit from a room you can see into, damp granite setts laid in arcs, lamps, lindens
// and the fountain; the fox host waves by the door and a hare sits on a bench with room for one more. Used by scripts/render-town.mjs (ADR 0007).
import * as THREE from 'three';
import { M, box, cyl, lathe, petal, rnd, rr, softBox, tube, type Batch, type LightRec } from '../cafe/kit';
import { lantern, orchid } from '../cafe/decor';
import { bentwoodChair, bookcase, cafeTable } from '../cafe/furniture';
import { buildAnimal } from '../animals/model';
import { createGuestFigure } from '../figures';
import { scarfColour, type GuestLook } from '../look';
import { BENCH, BENCHES, CAFE_HOUSE, FOUNTAIN, HOUSES, LAMPS, TREES, type Bench, type House } from '../townplan';
import { buildFoxHost, softDot } from './fox';
import { battens, door, gableRoof, trimRect, wall, wallLantern, windowAt, type Rect } from './house';
import { spruce } from './nature';
import { K, outdoors, put, slab, type ClearingRecord } from './parts';
import { renderStill, viewCamera, type ViewSpec } from './studio';

export type SquareView = 'wide' | 'tall';

/** Where the camera stands: at a guest's eye height in the square, looking along the row past the café. */
const EYE: THREE.Vector3Tuple = [8.6, 2.05, 0.6];
const VIEWS: Readonly<Record<SquareView, ViewSpec>> = {
	wide: { pos: EYE, target: [-8, 2.9, -8.2], fov: 39, rise: 0.05, moon: [0.12, 0.1], aspect: 16 / 9 },
	tall: { pos: EYE, target: [-6, 3.0, -8.4], fov: 50, rise: 0.08, moon: [0.16, 0.1], aspect: 3 / 4 },
};

const PLINTH = 0.4;
const STOREY = 2.85;
const PITCH = (38 * Math.PI) / 180;
const LAMP_HEIGHT = 3.35;
const PAINTS = ['#2f4a3a', '#2d4a6b', '#5e2028', '#6b4428', '#3d3a36'] as const;
const WHITE = { color: '#ffffff' };

/** The houses the picture can see: the square's north side, its west corner and the start of Skogsgatan. */
const SEEN = HOUSES.filter((h) => h.z < 0 && h.x < 13);
/** Falu red, the colour that gets white pilasters, roses and a sign. */
const isRed = (h: House): boolean => new THREE.Color(h.wall).getHSL({ h: 0, s: 0, l: 0 }).h < 0.05;
const ROSE = '#c2486a';

const eaves = (h: House): number => PLINTH + h.storeys * STOREY + 0.25;
const key = (h: House) => (h.cladding === 'boards' ? K.paint : K.stone);

/** Windows in columns over the storeys from `from` up, leaving out what stands within `clear` of the door. */
function windows(w: number, storeys: number, from: number, doorX: number | null): Rect[] {
	const n = Math.max(2, Math.floor(w / 2.15));
	const out: Rect[] = [];
	for (let k = from; k < storeys; k++)
		for (let i = 0; i < n; i++) {
			const x = -w / 2 + ((i + 0.5) * w) / n;
			if (k === 0 && doorX !== null && Math.abs(x - doorX) < 1.35) continue;
			const y0 = PLINTH + k * STOREY + 0.85;
			out.push({ x0: x - 0.47, x1: x + 0.47, y0, y1: y0 + 1.4 });
		}
	return out;
}

/** One side of a house in its façade frame: wall round its openings, battens on boards, trim and windows. */
function facade(b: Batch, C: ClearingRecord, h: House, w: number, rects: readonly Rect[], open: readonly Rect[]): void {
	const E = eaves(h);
	const T = { color: h.trim };
	const holes = [...rects, ...open];
	wall(b, -w / 2, w / 2, PLINTH, E, holes, 0.22, { color: h.wall, key: key(h) });
	if (h.cladding === 'boards')
		battens(b, -w / 2 + 0.15, w / 2 - 0.15, PLINTH + 0.12, () => E - 0.1, holes.map(trimRect), h.wall);
	for (const s of [-1, 1])
		slab(b, K.trim, [(s * w) / 2 - (s > 0 ? 0.2 : 0), (s * w) / 2 + (s < 0 ? 0.2 : 0)], [PLINTH, E], [0, 0.05], T);
	slab(b, K.trim, [-w / 2, w / 2], [PLINTH + STOREY + 0.06, PLINTH + STOREY + 0.24], [0, 0.06], T);
	slab(b, K.trim, [-w / 2, w / 2], [PLINTH + STOREY + 0.24, PLINTH + STOREY + 0.28], [0, 0.1], T);
	slab(b, K.trim, [-w / 2, w / 2], [E - 0.3, E], [0, 0.07], T);
	for (const o of rects) {
		const lit = rnd() < 0.6 ? rr(0.6, 1) : rr(0.08, 0.25);
		windowAt(b, C, o, { lit, v: Math.floor(rnd() * 4) });
	}
}

/** What a street front gathers over the years: a gutter and its pipe, flower boxes, and on red houses pilasters. */
function dressing(b: Batch, h: House, rects: readonly Rect[]): void {
	const E = eaves(h);
	const half = h.w / 2;
	const tin = { color: isRed(h) ? '#6a2a20' : '#3a3d3c' };
	const eaveY = E - 0.42 * Math.tan(PITCH) - 0.02;
	put(b, K.door, cyl(0.065, 0.065, h.w + 0.1, 12), M(0, eaveY, 0.5, 0, 0, Math.PI / 2), tin);
	const px = half - 0.34;
	put(
		b,
		K.door,
		tube(
			[
				[px, eaveY, 0.5],
				[px, eaveY - 0.18, 0.42],
				[px, eaveY - 0.45, 0.12],
				[px, eaveY - 0.7, 0.11],
			],
			0.042,
			24,
			10,
		),
		null,
		tin,
	);
	put(b, K.door, cyl(0.042, 0.042, eaveY - 0.95, 10), M(px, (eaveY - 0.7 + 0.25) / 2, 0.11), tin);
	put(
		b,
		K.door,
		tube(
			[
				[px, 0.28, 0.11],
				[px, 0.16, 0.14],
				[px, 0.1, 0.3],
			],
			0.042,
			10,
			10,
		),
		null,
		tin,
	);
	if (isRed(h))
		for (const s of [-1, 1])
			slab(
				b,
				K.trim,
				[s * half - 0.24 * (s + 1) * 0.5 - 0.1 * s, s * half + 0.24 * (1 - s) * 0.5 - 0.1 * s],
				[PLINTH, E - 0.3],
				[0, 0.11],
				{
					color: h.trim,
				},
			);
	for (const o of rects) if (o.y0 > STOREY && rnd() < 0.75) flowerBox(b, (o.x0 + o.x1) / 2, o.y0 - 0.2, 1.0, h.wall);
}

/** Leaves and small round blooms filling a box w × h × d round a point. */
export function bunch(
	b: Batch,
	[x, y, z]: readonly [number, number, number],
	[w, h, d]: readonly [number, number, number],
	n: number,
	blooms: readonly string[],
): void {
	const leaf = petal(0.075, 0.05, { cup: 0.25, seg: 2, cols: 1 });
	const bloom = petal(0.05, 0.05, { cup: 0.5, bend: 0.35, seg: 3, cols: 2 });
	const at = () => [x + rr(-w, w) / 2, y + rr(-h, h) / 2, z + rr(-d, d) / 2] as const;
	for (let i = 0; i < n; i++) {
		const [px, py, pz] = at();
		put(b, K.leaf, leaf, M(px, py, pz, rr(-1.5, 1.5), rnd() * 6, rr(-1, 1), rr(0.8, 1.3)), {
			color: new THREE.Color('#456230').offsetHSL(rr(-0.03, 0.03), rr(-0.05, 0.05), rr(-0.06, 0.05)),
			ao: 0.75 + (0.25 * (pz - z + d / 2)) / d,
		});
	}
	for (let i = 0; i < (blooms.length > 0 ? n / 14 : 0); i++) {
		const [px, py] = at();
		const color = new THREE.Color(blooms[Math.floor(rnd() * blooms.length)]).offsetHSL(0, 0, rr(-0.05, 0.05));
		const turn = rnd() * 6;
		const s = rr(0.8, 1.35);
		for (let k = 0; k < 7; k++)
			put(
				b,
				K.bloom,
				bloom,
				M(px, py + h * 0.12, z + d * rr(0.4, 0.55), 0.35, 0, turn + (k * Math.PI * 2) / 7, s),
				{
					color,
					ao: 1,
				},
			);
	}
}

function flowerBox(b: Batch, x: number, y: number, w: number, wood: string): void {
	put(b, K.wood, softBox(w, 0.17, 0.2, 0.012, [6, 2, 2]), M(x, y - 0.04, 0.17), { color: wood, axis: 0 });
	for (const s of [-1, 1]) put(b, K.iron, box(0.02, 0.16, 0.2), M(x + s * w * 0.36, y - 0.17, 0.12, 0.5), WHITE);
	bunch(b, [x, y + 0.13, 0.19], [w * 0.96, 0.24, 0.26], 170, [ROSE, '#f0e8dc', '#d8708a']);
}

/** A climbing rose: a few woody stems up a white trellis beside a door at `x`, arching over it at `top`. */
function climber(b: Batch, x: number, side: number, top: number): void {
	const x0 = x + side * 0.98;
	for (let i = 0; i < 4; i++)
		put(b, K.trim, box(0.025, top - 0.4, 0.02), M(x0 - 0.24 + i * 0.16, (top + 0.4) / 2, 0.09), {
			color: '#e6dfd0',
		});
	for (let y = 0.7; y < top; y += 0.3) put(b, K.trim, box(0.56, 0.02, 0.02), M(x0, y, 0.11), { color: '#e6dfd0' });
	for (let i = 0; i < 6; i++) {
		const reach = i < 3 ? rr(1.2, 2.3) : rr(-0.2, 0.4);
		const pts = [
			[x0 + rr(-0.12, 0.12), 0.02, 0.24],
			[x0 + rr(-0.22, 0.22), 1.1, 0.16],
			[x0 + rr(-0.22, 0.22), top - 0.35, 0.17],
			[x0 - side * reach * 0.45, top + 0.24, 0.26],
			[x0 - side * reach, top + rr(-0.05, 0.3), 0.24],
		] as const;
		put(b, K.bark, tube(pts, 0.016, 40, 6), null, { color: '#4a3a2a' });
		const curve = new THREE.CatmullRomCurve3(pts.map(([px, py, pz]) => new THREE.Vector3(px, py, pz)));
		for (let t = 0.12; t <= 1; t += 0.05) {
			const p = curve.getPointAt(Math.min(1, t));
			bunch(b, [p.x, p.y, p.z + 0.03], [0.42, 0.34, 0.24], 46, rnd() < 0.6 ? [ROSE, '#f3e6dc'] : []);
		}
	}
	bunch(b, [x0, 0.2, 0.32], [0.8, 0.45, 0.4], 160, []);
}

/** A sign on a wrought-iron arm with a scroll, square to the wall so it is read along the street. */
function sign(b: Batch, x: number, y: number, color: string): void {
	const scroll = Array.from({ length: 26 }, (_, i) => {
		const t = i / 25;
		const a = t * Math.PI * 3.2;
		const r = 0.17 * (1 - t * 0.8);
		return [x, y + 0.17 - Math.cos(a) * r, 0.3 + Math.sin(a) * r] as const;
	});
	put(b, K.iron, box(0.03, 0.03, 1.05), M(x, y, 0.52), WHITE);
	put(b, K.iron, tube(scroll, 0.01, 70, 6), null, WHITE);
	put(
		b,
		K.iron,
		tube(
			[
				[x, y - 0.4, 0.03],
				[x, y - 0.32, 0.2],
				[x, y - 0.03, 0.34],
			],
			0.011,
			16,
			6,
		),
		null,
		WHITE,
	);
	for (const z of [0.42, 0.92]) put(b, K.iron, cyl(0.006, 0.006, 0.14, 6), M(x, y - 0.08, z), WHITE);
	put(b, K.brass, softBox(0.035, 0.5, 0.72, 0.012, [1, 6, 8]), M(x, y - 0.4, 0.67), WHITE);
	put(b, K.door, softBox(0.05, 0.45, 0.67, 0.012, [1, 6, 8]), M(x, y - 0.4, 0.67), { color });
	// a cup in brass on both faces: this town's signs need no words
	for (const s of [-1, 1]) {
		put(b, K.brass, cyl(0.1, 0.07, 0.13, 24), M(x + s * 0.027, y - 0.39, 0.66, 0, 0, 0, 0.12, 1, 1), WHITE);
		put(b, K.brass, cyl(0.16, 0.16, 0.014, 24), M(x + s * 0.027, y - 0.47, 0.66, 0, 0, 0, 0.1, 1, 1), WHITE);
	}
}

/** The end wall's triangle under the roof. */
function gableEnd(b: Batch, h: House): void {
	const E = eaves(h);
	const shape = new THREE.Shape();
	shape.moveTo(-h.d / 2, E);
	shape.lineTo(h.d / 2, E);
	shape.lineTo(0, E + (h.d / 2) * Math.tan(PITCH));
	shape.closePath();
	put(b, key(h), new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: false }), M(0, 0, -0.22), {
		color: h.wall,
		axis: 1,
	});
}

export function house(b: Batch, C: ClearingRecord, h: House, i: number): void {
	const E = eaves(h);
	const R = E + (h.d / 2) * Math.tan(PITCH);
	const cafe = h === CAFE_HOUSE;
	b.at(M(h.x, 0, h.z, 0, h.ry, 0), () => {
		// a plinth of dressed granite
		slab(b, K.stone, [-h.w / 2, h.w / 2], [0, PLINTH], [-h.d / 2, h.d / 2 - 0.02], { color: '#4f4c48' });
		for (let x = -h.w / 2; x < h.w / 2 - 0.05; x += 0.75) {
			const l = Math.min(0.75, h.w / 2 - x) - 0.02;
			put(
				b,
				K.stone,
				softBox(l, PLINTH, 0.12, 0.02, [3, 2, 2]),
				M(x + l / 2 + 0.01, PLINTH / 2, h.d / 2 + 0.02),
				{
					color: new THREE.Color('#716c65').offsetHSL(0, 0, rr(-0.04, 0.04)),
				},
			);
		}
		b.at(M(0, 0, h.d / 2), () => {
			if (cafe) cafeFront(b, C, h);
			else {
				const x = h.door ?? 0;
				const opening: Rect = { x0: x - 0.6, x1: x + 0.6, y0: PLINTH, y1: PLINTH + 2.45 };
				const rects = windows(h.w, h.storeys, 0, h.door);
				facade(b, C, h, h.w, rects, h.door === null ? [] : [opening]);
				dressing(b, h, rects);
				if (isRed(h)) {
					climber(b, x, 1, PLINTH + 2.9);
					wallLantern(b, C, x - 1.02, 2.3);
				}
				if (h.door !== null) {
					door(b, C, opening, PAINTS[i % PAINTS.length]);
					doorstep(b, x, 1.7);
				}
			}
		});
		for (const s of [-1, 1])
			b.at(M((s * h.w) / 2, 0, 0, 0, (s * Math.PI) / 2, 0), () => {
				// only the corner houses show an end wall
				facade(b, C, h, h.d, h.x < -12 || h.ends ? windows(h.d, h.storeys, 0, null) : [], []);
				gableEnd(b, h);
			});
		b.at(M(0, 0, -h.d / 2, 0, Math.PI, 0), () => {
			wall(b, -h.w / 2, h.w / 2, PLINTH, E, [], 0.22, { color: h.wall, key: key(h) });
		});
		if (h.roof === 'tile') gableRoof(b, R, h.w / 2, h.d / 2, PITCH, 0.42, 0.06, '#a65238', '#96482f');
		else gableRoof(b, R, h.w / 2, h.d / 2, PITCH, 0.42, 0.06, '#4b5259', '#3c4247');
		// a chimney with a sheet-iron cap
		const cx = h.w * 0.26;
		slab(b, K.brick, [cx - 0.36, cx + 0.36], [R - 1.2, R + 1.0], [-0.65, -0.05], { color: '#7a3f2e', ao: 1 });
		slab(b, K.brick, [cx - 0.42, cx + 0.42], [R + 0.78, R + 0.9], [-0.71, 0.01], { color: '#6a3527', ao: 1 });
		slab(b, K.iron, [cx - 0.44, cx + 0.44], [R + 1.12, R + 1.16], [-0.73, 0.03], WHITE);
		for (const sx of [-1, 1])
			slab(b, K.iron, [cx + sx * 0.34 - 0.02, cx + sx * 0.34 + 0.02], [R + 1, R + 1.12], [-0.4, -0.3], WHITE);
	});
}

function doorstep(b: Batch, x: number, w: number): void {
	for (const [k, y] of [
		[0, PLINTH - 0.02],
		[1, PLINTH / 2 - 0.02],
	] as const)
		put(b, K.stone, softBox(w + k * 0.3, 0.2, 0.42, 0.025, [6, 2, 3]), M(x, y - 0.1, 0.22 + k * 0.38), {
			color: '#8a857c',
		});
}

/** The café's front: shop windows into the lit room, the green door, lanterns, awnings, a hanging sign, the orchid. */
function cafeFront(b: Batch, C: ClearingRecord, h: House): void {
	const doorX = h.door ?? 0;
	const shops: readonly Rect[] = [
		{ x0: -5.4, x1: -1.2, y0: 0.95, y1: 2.75 },
		{ x0: 3.1, x1: 5.4, y0: 0.95, y1: 2.75 },
	];
	const opening: Rect = { x0: doorX - 0.64, x1: doorX + 0.64, y0: PLINTH, y1: PLINTH + 2.45 };
	const rects = windows(h.w, h.storeys, 1, null);
	facade(b, C, h, h.w, rects, [...shops, opening]);
	dressing(b, h, rects);
	door(b, C, opening);
	doorstep(b, doorX, 2.1);
	const T = { color: h.trim };
	for (const o of shops) {
		const w = o.x1 - o.x0;
		const cx = (o.x0 + o.x1) / 2;
		for (const [xs, ys] of [
			[
				[o.x0 - 0.12, o.x0 + 0.05],
				[o.y0 - 0.1, o.y1 + 0.12],
			],
			[
				[o.x1 - 0.05, o.x1 + 0.12],
				[o.y0 - 0.1, o.y1 + 0.12],
			],
			[
				[o.x0, o.x1],
				[o.y1 - 0.05, o.y1 + 0.12],
			],
			[
				[o.x0, o.x1],
				[o.y0 - 0.1, o.y0 + 0.05],
			],
		] as const)
			slab(b, K.trim, xs, ys, [-0.14, 0.05], T);
		const n = Math.round(w / 0.8);
		for (let i = 1; i < n; i++) {
			const x = o.x0 + (w * i) / n;
			slab(b, K.trim, [x - 0.025, x + 0.025], [o.y0, o.y1], [-0.12, -0.05], T);
		}
		slab(b, K.trim, [o.x0, o.x1], [o.y1 - 0.5, o.y1 - 0.45], [-0.12, -0.05], T);
		put(b, K.trim, box(w + 0.4, 0.06, 0.24), M(cx, o.y0 - 0.12, 0.08), T);
		put(b, K.glass, new THREE.PlaneGeometry(w, o.y1 - o.y0), M(cx, (o.y0 + o.y1) / 2, -0.09), { ...WHITE, ao: 1 });
		C.panes.push({
			m: b.top.clone().multiply(M(cx, (o.y0 + o.y1) / 2, 0.04)),
			w: w * 0.9,
			h: (o.y1 - o.y0) * 0.9,
			nits: 10,
		});
		awning(b, cx, w + 0.5);
	}
	interior(b, C, h);
	// the orchid on the sill, where the big window's light falls on it
	b.at(M(-1.75, 0.96, -0.32, 0, 0.3, 0, 1.7), () => {
		outdoors(b, () => {
			orchid(b);
		});
	});
	C.X.lights.push({ type: 'point', cd: 7, k: 2700, pos: new THREE.Vector3(-1.6, 2.5, -0.25).applyMatrix4(b.top) });
	for (const s of [-1, 1]) wallLantern(b, C, doorX + s * 1.08, 2.25);
	sign(b, doorX + 1.35, 3.95, '#4f6b45');
}

/** A striped awning in moss and linen, sloping out over a shop window, with a scalloped edge. */
export function awning(b: Batch, cx: number, w: number): void {
	const n = Math.round(w / 0.3);
	const step = w / n;
	for (let i = 0; i < n; i++) {
		const color = i % 2 ? '#efe7d8' : '#4f6b45';
		const x = cx - w / 2 + (i + 0.5) * step;
		put(b, K.linen, box(step, 0.015, 1.15), M(x, 2.98, 0.55, 0.36), { color, ao: 1 });
		put(b, K.linen, cyl(step / 2, step / 2, 0.012, 20), M(x, 2.72, 1.09, Math.PI / 2, 0, 0, 1, 1, 1.1), {
			color,
			ao: 1,
		});
		slab(b, K.linen, [x - step / 2, x + step / 2], [2.7, 2.78], [1.083, 1.097], { color, ao: 1 });
	}
	for (const s of [-1, 1])
		put(b, K.iron, cyl(0.012, 0.012, 1.05, 8), M(cx + (s * w) / 2, 2.78, 0.52, Math.PI / 2), WHITE);
}

/** The room behind the shop windows: moss paper over oak panels, books, tables with chairs, lanterns from the ceiling. */
function interior(b: Batch, C: ClearingRecord, h: House): void {
	const [x0, x1, y0, y1, zb] = [-h.w / 2 + 0.25, h.w / 2 - 0.25, PLINTH, PLINTH + STOREY - 0.12, -5.2];
	const paper = { color: '#6f8a5c', ao: 1 };
	slab(b, K.room, [x0, x1], [y0, y1], [zb - 0.05, zb], paper);
	slab(b, K.room, [x0 - 0.02, x0], [y0, y1], [zb, -0.22], paper);
	slab(b, K.room, [x1, x1 + 0.02], [y0, y1], [zb, -0.22], paper);
	slab(b, K.room, [x0, x1], [y1, y1 + 0.05], [zb, -0.22], { color: '#e8dcc2', ao: 1 });
	for (let x = x0; x < x1; x += 0.18)
		slab(b, K.wood, [x, Math.min(x1, x + 0.177)], [y0 - 0.03, y0 + 0.005], [zb, -0.22], {
			color: new THREE.Color('#7a4a2a').offsetHSL(0, 0, rr(-0.03, 0.03)),
			ao: 1,
			axis: 2,
		});
	// oak panels with a rail
	for (let x = x0; x < x1 - 0.1; x += 0.75) {
		slab(b, K.wood, [x, x + 0.75], [y0, y0 + 1.0], [zb, zb + 0.03], { color: '#5e3c22', ao: 1 });
		slab(b, K.wood, [x + 0.1, x + 0.65], [y0 + 0.16, y0 + 0.86], [zb + 0.03, zb + 0.05], {
			color: '#6d4727',
			ao: 1,
		});
	}
	slab(b, K.wood, [x0, x1], [y0 + 1.0, y0 + 1.06], [zb, zb + 0.07], { color: '#7a5230', ao: 1, axis: 0 });
	for (const [x, w, tone] of [
		[-0.4, 0.9, '#3f5a3a'],
		[4.6, 0.8, '#7a4a32'],
	] as const) {
		slab(b, K.brass, [x - w / 2 - 0.05, x + w / 2 + 0.05], [y0 + 1.3, y0 + 2.0], [zb, zb + 0.04], {
			...WHITE,
			ao: 1,
		});
		slab(b, K.room, [x - w / 2, x + w / 2], [y0 + 1.35, y0 + 1.95], [zb, zb + 0.05], { color: tone, ao: 1 });
	}
	b.at(M(-3.4, y0, zb + 0.25), () => {
		outdoors(b, () => {
			bookcase(b, C.X, 2.6, 2.25, 0.36);
		});
		for (const y of C.X.shelves)
			for (let x = -1.2; x < 1.15;) {
				const t = rr(0.025, 0.05);
				const tall = rr(0.22, 0.34);
				if (rnd() < 0.93)
					put(b, 'books', box(t - 0.003, tall, 0.2), M(x + t / 2, y + tall / 2, 0.04), {
						color: new THREE.Color().setHSL(rr(0, 0.45), rr(0.25, 0.5), rr(0.16, 0.36)),
						ao: 1,
					});
				x += t;
			}
	});
	const chairs: readonly (readonly [number, number, number])[] = [
		[-4.5, -1.35, 0],
		[-2.5, -1.6, 1.1],
		[4.2, -1.5, 0.4],
	];
	for (const [x, z, turn] of chairs) {
		b.at(M(x, y0, z, 0, turn, 0), () => {
			outdoors(b, () => {
				cafeTable(b, C.X);
				for (const s of [-1, 1])
					b.at(M(s * 0.62, 0, 0, 0, (-s * Math.PI) / 2, 0), () => {
						bentwoodChair(b, C.X, 'bottle');
					});
			});
			for (const s of [-1, 1])
				put(b, 'ceramic', cyl(0.04, 0.028, 0.075, 16), M(s * 0.17, 0.785, 0.06), { color: '#efe7d8', ao: 1 });
		});
		b.at(M(x, y1 - 0.85, z), () => {
			outdoors(b, () => {
				lantern(b, C.X, {
					r: 0.12,
					h: 0.28,
					chain: 0.45,
					light: { type: 'point', cd: 85, k: 2500, shadow: x === -2.5 },
				});
			});
		});
	}
}

// ---------------------------------------------------------------- the square
export function streetLamp(b: Batch, C: ClearingRecord, x: number, z: number): void {
	b.at(M(x, 0, z), () => {
		put(
			b,
			K.iron,
			lathe(
				[
					[0.17, 0],
					[0.17, 0.08],
					[0.12, 0.14],
					[0.1, 0.5],
					[0.13, 0.56],
					[0.06, 0.66],
					[0.045, 1.2],
					[0.04, 2.9],
					[0.07, 2.95],
					[0.04, 3.02],
					[0.05, LAMP_HEIGHT - 0.1],
					[0.12, LAMP_HEIGHT],
					[0, LAMP_HEIGHT],
				],
				20,
			),
			null,
			WHITE,
		);
		put(b, K.iron, cyl(0.014, 0.014, 0.6, 8), M(0, 2.98, 0, 0, 0, Math.PI / 2), WHITE);
		b.at(M(0, LAMP_HEIGHT, 0), () => {
			outdoors(b, () => {
				lantern(b, C.X, { r: 0.17, h: 0.42, metal: K.iron, light: { type: 'point', cd: 80, k: 2300 } });
			});
		});
	});
}

export function bench(b: Batch, { x, z, ry }: Bench): void {
	b.at(M(x, 0, z, 0, ry, 0), () => {
		const w = BENCH.width;
		const plank = () => ({ color: new THREE.Color('#8a5a3b').offsetHSL(0, 0, rr(-0.03, 0.03)), axis: 0 as const });
		for (const dz of [-0.15, 0.0, 0.15])
			put(b, K.wood, softBox(w, 0.04, 0.135, 0.012, [8, 2, 2]), M(0, BENCH.seat - 0.02, dz + 0.05), plank());
		for (const y of [0.64, 0.8, 0.96])
			put(
				b,
				K.wood,
				softBox(w, 0.12, 0.035, 0.012, [8, 2, 2]),
				M(0, y, -0.18 - (y - 0.45) * 0.2, -0.18),
				plank(),
			);
		for (const s of [-1, 1]) {
			const e = s * (w / 2 - 0.14);
			put(
				b,
				K.iron,
				tube(
					[
						[e, 0, 0.24],
						[e, 0.25, 0.17],
						[e, 0.42, 0.2],
						[e, 0.42, -0.12],
						[e, 0.7, -0.25],
						[e, 1.03, -0.32],
					],
					0.02,
					30,
					8,
				),
				null,
				WHITE,
			);
			put(
				b,
				K.iron,
				tube(
					[
						[e, 0, -0.32],
						[e, 0.22, -0.2],
						[e, 0.42, -0.12],
					],
					0.02,
					14,
					8,
				),
				null,
				WHITE,
			);
			put(
				b,
				K.iron,
				tube(
					[
						[e, 0.7, -0.25],
						[e, 0.72, 0.05],
						[e, 0.66, 0.22],
						[e, 0.42, 0.2],
					],
					0.017,
					20,
					8,
				),
				null,
				WHITE,
			);
		}
	});
}

function fountain(b: Batch): void {
	const { x, z, r } = FOUNTAIN;
	b.at(M(x, 0, z), () => {
		const stone = { color: '#98928a' };
		put(
			b,
			K.stone,
			lathe(
				[
					[r + 0.12, 0],
					[r + 0.12, 0.08],
					[r, 0.14],
					[r - 0.03, 0.42],
					[r + 0.08, 0.48],
					[r + 0.08, 0.56],
					[r + 0.04, 0.6],
					[r - 0.2, 0.6],
					[r - 0.24, 0.55],
					[r - 0.24, 0.2],
				],
				90,
			),
			null,
			stone,
		);
		put(
			b,
			K.stone,
			lathe(
				[
					[0.36, 0.2],
					[0.36, 0.6],
					[0.2, 0.7],
					[0.13, 1.0],
					[0.17, 1.25],
					[0.12, 1.36],
					[0.3, 1.44],
					[0.72, 1.62],
					[0.78, 1.7],
					[0.74, 1.72],
					[0.66, 1.66],
					[0.1, 1.6],
					[0.07, 1.9],
					[0.12, 2.0],
					[0.05, 2.14],
					[0, 2.16],
				],
				60,
			),
			null,
			stone,
		);
		put(b, 'mirror', cyl(r - 0.22, r - 0.22, 0.02, 60), M(0, 0.5, 0), { ...WHITE, ao: 1 });
		put(b, 'mirror', cyl(0.68, 0.68, 0.02, 40), M(0, 1.68, 0), { ...WHITE, ao: 1 });
		// thin threads of water from the upper bowl
		for (let i = 0; i < 12; i++) {
			const a = (i / 12) * Math.PI * 2 + rr(-0.08, 0.08);
			const at = (d: number, y: number) => [Math.cos(a) * d, y, Math.sin(a) * d] as const;
			put(b, 'frost', tube([at(0.74, 1.71), at(0.84, 1.6), at(0.92, 1.1), at(0.96, 0.51)], 0.009, 20, 6), null, {
				...WHITE,
				ao: 1,
			});
		}
	});
}

/** A linden: a sturdy trunk that forks, under a round crown of small leaves. */
function linden(b: Batch, x: number, z: number, h: number): void {
	const leaf = petal(0.15, 0.13, { cup: 0.2, seg: 2, cols: 2 });
	const base = new THREE.Color('#5a7436');
	b.at(M(x, 0, z, 0, rnd() * 6, 0), () => {
		put(b, K.bark, cyl(0.12, 0.2, h * 0.48, 16), M(0, h * 0.24, 0), { color: '#4b3f34' });
		for (let i = 0; i < 95; i++) {
			const a = rnd() * Math.PI * 2;
			const up = rr(-1, 1);
			const d = Math.sqrt(1 - up * up) * Math.cbrt(rr(0.35, 1));
			const c = new THREE.Vector3(Math.cos(a) * d * 1.75, h * 0.66 + up * h * 0.25, Math.sin(a) * d * 1.75);
			if (i % 4 === 0)
				put(
					b,
					K.bark,
					tube(
						[
							[0, h * 0.42, 0],
							[c.x * 0.4, h * 0.5 + (c.y - h * 0.5) * 0.45, c.z * 0.4],
							[c.x, c.y, c.z],
						],
						0.02,
						8,
						5,
					),
					null,
					{ color: '#3f352c', ao: 1 },
				);
			const tone = base.clone().offsetHSL(rr(-0.03, 0.02), rr(-0.08, 0.05), rr(-0.05, 0.05));
			for (let j = 0; j < 75; j++) {
				const v = new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-1, 1))
					.normalize()
					.multiplyScalar(0.52 * Math.cbrt(rnd()));
				put(b, K.leaf, leaf, M(c.x + v.x, c.y + v.y, c.z + v.z, rr(-1.6, 1.6), rnd() * 6, rr(-1, 1)), {
					color: tone,
					ao: 0.6 + 0.4 * d,
				});
			}
		}
	});
	// a bed round its foot, edged with fieldstones
	for (let i = 0; i < 17; i++) {
		const a = (i / 17) * Math.PI * 2;
		fieldstone(b, x + Math.cos(a) * 1.0, z + Math.sin(a) * 1.0, rr(0.16, 0.22), 0.06);
	}
	put(b, K.moss, cyl(0.98, 1.0, 0.1, 30), M(x, 0.05, z), { color: '#2a2018', ao: 1 });
	for (let i = 0; i < 12; i++) {
		const a = rnd() * 6.28;
		const d = rr(0.35, 0.8);
		bunch(b, [x + Math.cos(a) * d, 0.28, z + Math.sin(a) * d], [0.5, 0.36, 0.5], 80, [ROSE, '#7a6bb0', '#f3ecdf']);
	}
}

/** A rounded fieldstone half sunk in the ground. */
export function fieldstone(b: Batch, x: number, z: number, r: number, y = 0): void {
	const lump = rnd() * 9;
	const g = softBox(
		r * 2,
		r * 1.3,
		r * 1.6,
		r * 0.6,
		5,
		(v) => Math.sin(v.x * 21 + lump) * Math.cos(v.z * 17 + lump) * r * 0.09,
	);
	put(b, K.stone, g, M(x, y - r * 0.18, z, rr(-0.12, 0.12), rnd() * 6, rr(-0.12, 0.12)), {
		color: new THREE.Color().setHSL(rr(0.03, 0.11), rr(0.04, 0.14), rr(0.2, 0.38)),
		ao: 1,
	});
}

/** How far the fieldstones reach out from a house's foot; the setts start there. */
const VERGE = 0.55;

/** The café's tables outdoors, along its front either side of the door, a candle lantern on each. */
function terrace(b: Batch, C: ClearingRecord): void {
	for (const [x, z, turn] of [
		[-8.75, -7.25, 0.3],
		[-6.35, -7.0, -0.5],
		[-0.75, -7.35, 0.9],
	] as const)
		b.at(M(x, 0.02, z, 0, turn, 0), () => {
			outdoors(b, () => {
				cafeTable(b, C.X);
				for (const a of [0.2, 2.3, 4.3])
					b.at(M(Math.sin(a) * 0.66, 0, Math.cos(a) * 0.66, 0, a + Math.PI, 0), () => {
						bentwoodChair(b, C.X, 'bottle');
					});
				b.at(M(0.05, 0.75, -0.04), () => {
					lantern(b, C.X, {
						r: 0.06,
						h: 0.15,
						metal: K.iron,
						candle: true,
						light: { type: 'point', cd: 5, k: 2000 },
					});
				});
			});
			put(b, 'ceramic', cyl(0.04, 0.028, 0.075, 16), M(0.2, 0.785, 0.12), { color: '#efe7d8', ao: 1 });
		});
}

/** The street's bed, dark between the stones, and a verge of fieldstones and weeds along the houses. */
function streets(b: Batch): void {
	const g = new THREE.PlaneGeometry(90, 70);
	g.rotateX(-Math.PI / 2);
	put(b, K.moss, g, null, { color: '#1d1915', ao: 1 });
	verges(b, SEEN);
}

/** Fieldstones and weeds along the foot of each house. */
export function verges(b: Batch, houses: readonly House[]): void {
	for (const h of houses) {
		const [c, s] = [Math.cos(h.ry), Math.sin(h.ry)];
		const at = (u: number, o: number) =>
			[h.x + c * u + s * (h.d / 2 + o), h.z - s * u + c * (h.d / 2 + o)] as const;
		for (let u = -h.w / 2 + 0.08; u < h.w / 2; u += 0.15)
			for (let o = 0.12; o < VERGE; o += 0.15)
				fieldstone(b, ...at(u + rr(-0.03, 0.03), o + rr(-0.03, 0.03)), rr(0.07, 0.095));
		for (let i = 0; i < h.w * 1.2; i++) {
			const [x, z] = at(rr(-h.w / 2, h.w / 2), rr(0.08, 0.3));
			if (h.door !== null && Math.abs((x - h.x) * c - (z - h.z) * s - h.door) < 1.1) continue;
			bunch(b, [x, 0.12, z], [0.35, rr(0.15, 0.32), 0.25], 36, rnd() < 0.3 ? ['#f3ecdf', '#7a6bb0'] : []);
		}
	}
}

/** Whether (x, z) is under one of the houses or on its verge. */
export const built = (houses: readonly House[], x: number, z: number): boolean =>
	houses.some((h) => {
		const [dx, dz] = [x - h.x, z - h.z];
		const out = dx * Math.sin(h.ry) + dz * Math.cos(h.ry);
		const along = dx * Math.cos(h.ry) - dz * Math.sin(h.ry);
		return Math.abs(along) < h.w / 2 && out < h.d / 2 + VERGE;
	});
const bedded = (x: number, z: number): boolean =>
	TREES.some((t) => t.kind === 'linden' && Math.hypot(x - t.x, z - t.z) < 1.12);

/** A stretch of ground, by its edges. */
export interface Patch {
	readonly minX: number;
	readonly maxX: number;
	readonly minZ: number;
	readonly maxZ: number;
}

/**
 * Granite setts laid in arcs side by side, each its own stone; damp, so the lamps glint along them. `bare` says
 * where none lie.
 */
export function setts(patch: Patch, bare: (x: number, z: number) => boolean): THREE.InstancedMesh {
	const stone = softBox(0.112, 0.09, 0.1, 0.024, [4, 2, 4]);
	const places: THREE.Matrix4[] = [];
	const colours: THREE.Color[] = [];
	const [step, course] = [0.119, 0.109];
	/** Half an arc's width, and how far its middle bows out. */
	const [half, bow] = [0.77, 0.25];
	for (let z0 = patch.minZ; z0 < patch.maxZ; z0 += course)
		for (let x0 = patch.minX; x0 < patch.maxX; x0 += step) {
			const u = ((((x0 / half + 1) % 2) + 2) % 2) - 1;
			const slope = (-2 * bow * u) / half;
			const x = x0 + rr(-0.006, 0.006);
			const z = z0 + bow * (1 - u * u) + rr(-0.005, 0.005);
			if (bare(x, z)) continue;
			const lean = Math.cos(Math.atan(slope));
			places.push(
				M(x, rr(-0.034, -0.02), z, rr(-0.05, 0.05), -Math.atan(slope), rr(-0.05, 0.05), 1 / lean, 1, lean),
			);
			const tone = rnd();
			colours.push(
				new THREE.Color().setHSL(
					tone < 0.2 ? 0.03 : tone < 0.5 ? 0.09 : 0.58,
					tone < 0.2 ? 0.14 : 0.05,
					rr(0.2, 0.36),
				),
			);
		}
	const mesh = new THREE.InstancedMesh(
		stone,
		new THREE.MeshPhysicalMaterial({ roughness: 0.68, clearcoat: 0.3, clearcoatRoughness: 0.3 }),
		places.length,
	);
	places.forEach((m, i) => {
		mesh.setMatrixAt(i, m);
		mesh.setColorAt(i, colours[i] ?? new THREE.Color('#5a5650'));
	});
	mesh.receiveShadow = true;
	mesh.frustumCulled = false;
	return mesh;
}

/** A soft round glow over each lamp outdoors. */
export function halos(scene: THREE.Scene, lights: readonly LightRec[], warm: THREE.Color, e: number): void {
	const map = softDot(128, 2.2);
	for (const L of lights) {
		if (L.pos.z < CAFE_HOUSE.z + CAFE_HOUSE.d / 2) continue;
		const strong = L.cd > 50;
		const sprite = new THREE.Sprite(
			new THREE.SpriteMaterial({
				map,
				color: warm.clone().multiplyScalar((strong ? 2.6 : 2) * e),
				blending: THREE.AdditiveBlending,
				transparent: true,
				depthWrite: false,
			}),
		);
		sprite.position.copy(L.pos);
		sprite.scale.setScalar(strong ? 1.5 : 0.6);
		sprite.renderOrder = 3;
		scene.add(sprite);
	}
}

/** A guest standing at (x, z), or sitting when `seat` gives the seat's height. */
export function guest(look: GuestLook, x: number, z: number, ry: number, seat?: number): THREE.Group {
	const figure = createGuestFigure(buildAnimal(look.animal), scarfColour(look.scarf));
	figure.update({ walking: false, stride: 0, sitting: seat !== undefined, seatHeight: seat ?? 0, reduced: true });
	figure.object.position.set(x, seat === undefined ? 0.02 : 0, z);
	figure.object.rotation.y = ry;
	return figure.object;
}

function build(b: Batch, C: ClearingRecord): void {
	streets(b);
	SEEN.forEach((h, i) => {
		house(b, C, h, i);
	});
	fountain(b);
	terrace(b, C);
	for (const l of LAMPS) if (Math.abs(l.x) < 12 && l.z < 9) streetLamp(b, C, l.x, l.z);
	for (const s of BENCHES) if (Math.abs(s.x) < 12 && s.z < 9) bench(b, s);
	for (const t of TREES) if (t.kind === 'linden' && t.z < 0) linden(b, t.x, t.z, t.h * 0.85);
	// the forest over the roofs
	for (let i = 0; i < 95; i++) {
		const a = rr(0.35, 1.85);
		const d = rr(44, 78);
		spruce(b, EYE[0] - Math.sin(a) * d, EYE[2] - Math.cos(a) * d, rr(10, 17), 0.55);
	}
}

/** Builds the square, renders it once into `canvas` at width × height (pixel ratio 1) and resolves. */
export function renderSquare(
	canvas: HTMLCanvasElement,
	{ width, height, view }: { width: number; height: number; view: SquareView },
): Promise<void> {
	const V = VIEWS[view];
	const camera = viewCamera(V, width / height);
	return renderStill(
		canvas,
		{ width, height },
		{
			seed: 29,
			camera,
			moon: V.moon,
			build,
			materials: (fil) => ({
				// indoors the café's own oak and books
				books: fil({ roughness: 0.7 }),
				mirror: fil({ baseColor: '#0e1a1e', roughness: 0.05, reflectance: 0.55 }),
				frost: new THREE.MeshPhysicalMaterial({
					color: '#dfeaf0',
					roughness: 0.1,
					transparent: true,
					opacity: 0.45,
					depthWrite: false,
				}),
			}),
			people(scene, lights, warm, e) {
				scene.add(
					setts(
						{ minX: -27, maxX: 11, minZ: -9, maxZ: 8 },
						(x, z) =>
							built(SEEN, x, z) ||
							bedded(x, z) ||
							Math.hypot(x - FOUNTAIN.x, z - FOUNTAIN.z) < FOUNTAIN.r + 0.16,
					),
				);
				const doorX = CAFE_HOUSE.x + (CAFE_HOUSE.door ?? 0);
				scene.add(buildFoxHost(new THREE.Vector3(doorX + 1.9, 0, -7.1), camera.position, 0.02));
				// on the fountain's bench towards the café, at one end: the other half is free
				const free = BENCHES.find((s) => s.place === 'fountain' && s.z < -1);
				if (free)
					scene.add(
						guest({ animal: 'hare', scarf: 'lamplight' }, free.x - 0.42, free.z, free.ry, BENCH.seat),
					);
				scene.add(guest({ animal: 'badger', scarf: 'orchid' }, -7.2, -3.9, 1.2));
				halos(scene, lights, warm, e);
			},
		},
	);
}
