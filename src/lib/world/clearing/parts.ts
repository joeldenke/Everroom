// Shared pieces for the clearing: which of the kit's material slots holds which outdoor material, an outdoor ambient
// occlusion (the kit's default is shaped for the café's room), and the record of what the builders leave for the
// stage (lit window rooms, window light, lamps).
import * as THREE from 'three';
import {
	box,
	newRecord,
	type AddOptions,
	type Batch,
	type CafeRecord,
	type MaterialKey,
	type PieceKey,
} from '../cafe/kit';

/**
 * The kit batches by its own material keys; the clearing gives each slot its own material (render.ts). Pieces of the
 * café's decor (lanterns, ferns, the orchid) keep their keys: `leaf`, `glass`, `glow`, `ceramic`, `orchid`, matte.
 */
export const K = {
	paint: 'plaster',
	trim: 'ceiling',
	roof: 'oakDark',
	stone: 'marble',
	brick: 'leather',
	iron: 'iron',
	brass: 'brass',
	glass: 'glass',
	glow: 'glow',
	linen: 'curtain',
	lawn: 'painting',
	gravel: 'rug',
	bark: 'oak',
	birch: 'books',
	needles: 'velvetMoss',
	leaf: 'leaf',
	matte: 'matte',
	door: 'bottle',
	wood: 'oakFloor',
	room: 'velvetOx',
	moss: 'leatherOx',
	bloom: 'chrome',
} as const satisfies Record<string, MaterialKey>;

/** A lit room seen through a window: a card behind the glass, under transform m (facing +z), w × h metres. */
export interface Card {
	readonly m: THREE.Matrix4;
	readonly w: number;
	readonly h: number;
	readonly v: number;
	readonly lit: number;
}
/** A window's glow thrown outwards: an area light at the glass, under transform m (facing +z), w × h metres. */
export interface Pane {
	readonly m: THREE.Matrix4;
	readonly w: number;
	readonly h: number;
	readonly nits: number;
}
export interface ClearingRecord {
	/** Lamps and glows, in the café's own record so its lanterns and plants can be reused. */
	readonly X: CafeRecord;
	readonly cards: Card[];
	readonly panes: Pane[];
}
export function newClearingRecord(): ClearingRecord {
	return { X: newRecord(), cards: [], panes: [] };
}

/** Outdoor ambient occlusion: darker where a surface meets the ground and on faces turned down. */
export function outdoorAO(p: THREE.Vector3, n: THREE.Vector3): number {
	const ground = 0.5 + 0.5 * THREE.MathUtils.smoothstep(p.y, 0.0, 0.45);
	const down = n.y < -0.5 ? 0.72 : 1;
	return ground * down;
}

/** Adds a piece with the outdoor occlusion unless the options give one. */
export function put(
	b: Batch,
	key: PieceKey,
	geom: THREE.BufferGeometry,
	m: THREE.Matrix4 | null = null,
	opt: AddOptions = {},
): void {
	b.add(key, geom, m, { ao: outdoorAO, ...opt });
}

/** A box from its extents. */
export function slab(
	b: Batch,
	key: PieceKey,
	[x0, x1]: readonly [number, number],
	[y0, y1]: readonly [number, number],
	[z0, z1]: readonly [number, number],
	opt: AddOptions = {},
): void {
	const w = x1 - x0;
	const h = y1 - y0;
	const d = z1 - z0;
	if (w <= 1e-4 || h <= 1e-4 || d <= 1e-4) return;
	put(b, key, box(w, h, d), new THREE.Matrix4().makeTranslation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), opt);
}

/** Runs a builder from the café's decor and gives its new pieces the outdoor occlusion. */
export function outdoors(b: Batch, fn: () => void): void {
	const before = new Map<string, number>();
	for (const [k, part] of b.parts) before.set(k, part.list.length);
	fn();
	const p = new THREE.Vector3();
	const n = new THREE.Vector3();
	for (const [k, part] of b.parts)
		for (const g of part.list.slice(before.get(k) ?? 0)) {
			const pos = g.getAttribute('position');
			const nor = g.getAttribute('normal');
			const ao = g.getAttribute('ao');
			for (let i = 0; i < pos.count; i++) {
				p.fromBufferAttribute(pos, i);
				n.fromBufferAttribute(nor, i);
				ao.setX(i, outdoorAO(p, n));
			}
		}
}
