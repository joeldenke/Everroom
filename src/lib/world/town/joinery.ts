// The woodwork of the town's fronts, seen up close: cover strips on the boards, windows with casings, sashes and
// curtains, panelled doors with pilasters, brass and a lantern, and the café's shop windows and awnings. Everything is
// boxes and discs in the façade's frame (z out from the wall), so it merges into the town's few draws.
import * as THREE from 'three';
import { DOOR_LAMP } from '../fronts';
import { type At, type Kit, SHAPES } from './kit';

export type Place = (a: At) => THREE.Matrix4;
/** Part of a front, along it and up it, that the boards' cover strips leave free. */
export interface Opening {
	readonly x0: number;
	readonly x1: number;
	readonly y0: number;
	readonly y1: number;
}

const BRASS = '#c79a4b';
const IRON = '#1d1c1a';
/** How far the plinth and its cap stand out from the wall (houses.ts). */
const PLINTH_OUT = 0.085;
const SHADOW = '#15120f';
const shade = (c: THREE.ColorRepresentation, k: number): THREE.Color => new THREE.Color(c).multiplyScalar(k);

/** A box on the front: its middle along x and y, its size, and how far out its back and its face are. */
function piece(
	kit: Kit,
	at: Place,
	bucket: string,
	[x, y, w, h]: readonly [number, number, number, number],
	[back, face]: readonly [number, number],
	tint: THREE.ColorRepresentation,
	uv = 1,
): void {
	kit.put(bucket, SHAPES.box, at({ p: [x, y, (back + face) / 2], s: [w, h, face - back] }), tint, uv);
}

/** Cover strips over every other joint between the boards, which give the wall relief and shadow. */
export function battens(
	kit: Kit,
	at: Place,
	w: number,
	[from, to]: readonly [number, number],
	tone: THREE.Color,
	openings: readonly Opening[],
): void {
	const n = Math.round(w / 0.32);
	const strip = 0.045;
	for (let i = 1; i < n; i++) {
		const x = -w / 2 + (i * w) / n;
		const cut = openings.filter((o) => x > o.x0 - strip && x < o.x1 + strip).sort((a, b) => a.y0 - b.y0);
		let y = from;
		for (const o of [...cut, { x0: 0, x1: 0, y0: to, y1: to }]) {
			if (o.y0 - y > 0.1) piece(kit, at, 'boards', [x, (y + o.y0) / 2, strip, o.y0 - y], [0, 0.028], tone, 2.56);
			y = Math.max(y, o.y1);
		}
	}
}

export interface WindowLook {
	readonly trim: string;
	/** The light inside, or null for a dark room. */
	readonly light: THREE.Color | null;
	/** A plant on the sill inside. */
	readonly plant: boolean;
}

/** A pair of casements in a moulded casing, with a cornice over it and a sill on an apron below. */
export function casement(kit: Kit, at: Place, x: number, y: number, w: number, h: number, look: WindowLook): void {
	const { trim, light } = look;
	const [top, bottom] = [y + h / 2, y - h / 2];
	const pane = light ? 'lit' : 'glass';
	piece(kit, at, pane, [x, y, w, h], [0, 0.012], light ?? '#ffffff');
	// curtains drawn aside under a pelmet, lit from inside or pale behind dark glass
	const cloth = light ? 'lit' : 'cloth';
	const veil = light ? shade(light, 0.66) : '#6f7276';
	const fold = light ? shade(light, 0.5) : '#54575c';
	for (const s of [-1, 1]) {
		piece(kit, at, cloth, [x + s * w * 0.42, y, w * 0.13, h], [0.012, 0.016], veil);
		piece(kit, at, cloth, [x + s * w * 0.33, y, w * 0.05, h], [0.012, 0.015], fold);
	}
	piece(kit, at, cloth, [x, top - h * 0.07, w, h * 0.14], [0.012, 0.018], veil);
	if (look.plant && light) {
		piece(kit, at, 'lit', [x + w * 0.12, bottom + 0.09, 0.13, 0.14], [0.012, 0.02], shade(light, 0.2));
		for (const [dx, dy] of [
			[-0.07, 0.22],
			[0.02, 0.3],
			[0.09, 0.2],
		] as const)
			kit.put(
				'lit',
				SHAPES.sphere,
				at({ p: [x + w * 0.12 + dx, bottom + dy, 0.016], s: [0.07, 0.1, 0.004] }),
				shade(light, 0.16),
			);
	}
	// the shadow the casing throws on the glass
	piece(kit, at, 'door', [x, top - 0.02, w, 0.04], [0.01, 0.022], SHADOW);
	piece(kit, at, 'door', [x - w / 2 + 0.012, y, 0.024, h], [0.01, 0.022], SHADOW);

	// two sashes, each with a bar across
	const half = w / 2;
	for (const s of [-1, 1]) {
		const cx = x + (s * half) / 2;
		for (const e of [-1, 1])
			piece(kit, at, 'trim', [cx + e * (half / 2 - 0.022), y, 0.044, h], [0.012, 0.05], trim);
		for (const e of [-1, 1])
			piece(kit, at, 'trim', [cx, y + e * (h / 2 - 0.025), half, 0.05], [0.012, 0.046], trim);
		piece(kit, at, 'trim', [cx, y + h * 0.17, half, 0.032], [0.012, 0.04], trim);
	}
	// the casing with a raised outer edge
	const c = 0.12;
	for (const s of [-1, 1]) {
		piece(kit, at, 'trim', [x + s * (half + c / 2), y, c, h + 0.02], [0, 0.065], trim);
		piece(kit, at, 'trim', [x + s * (half + c - 0.015), y, 0.03, h + 0.02], [0, 0.088], trim);
	}
	// frieze and cornice, stepping out
	piece(kit, at, 'trim', [x, top + 0.075, w + c * 2, 0.15], [0, 0.07], trim);
	piece(kit, at, 'trim', [x, top + 0.17, w + c * 2 + 0.08, 0.045], [0, 0.12], trim);
	piece(kit, at, 'trim', [x, top + 0.21, w + c * 2 + 0.18, 0.04], [0, 0.18], trim);
	// sill and apron
	piece(kit, at, 'trim', [x, bottom - 0.035, w + c * 2 + 0.1, 0.055], [0, 0.17], trim);
	piece(kit, at, 'trim', [x, bottom - 0.12, w + c * 2 - 0.02, 0.12], [0, 0.045], trim);
}
/** What a window of this size takes of the wall, casing and cornice included. */
export const windowOpening = (x: number, y: number, w: number, h: number): Opening => ({
	x0: x - w / 2 - 0.12,
	x1: x + w / 2 + 0.12,
	y0: y - h / 2 - 0.18,
	y1: y + h / 2 + 0.23,
});

/** A raised panel: a moulding round a field that stands proud of it. */
function panel(kit: Kit, at: Place, x: number, y: number, w: number, h: number, z: number, paint: string): void {
	piece(kit, at, 'door', [x, y, w, h], [z, z + 0.012], shade(paint, 0.55));
	piece(kit, at, 'door', [x, y, w - 0.05, h - 0.05], [z, z + 0.03], shade(paint, 1.25));
	piece(kit, at, 'door', [x, y, w - 0.13, h - 0.13], [z, z + 0.042], shade(paint, 1.05));
}

export interface DoorLook {
	readonly paint: string;
	readonly trim: string;
	/** The light in its panes. */
	readonly light: THREE.Color;
	/** Glazed most of the way down: the café's. */
	readonly shop?: boolean;
	/** A little roof on brackets; not where a rose climbs over the door. */
	readonly roof: boolean;
	/** The side its lantern hangs on; null for none of its own. */
	readonly lantern: 1 | -1 | null;
}

/** A pair of panelled doors under a fanlight, between pilasters, on two stone steps. */
export function frontDoor(kit: Kit, wall: Place, x: number, look: DoorLook): void {
	// the doorway stands proud of the plinth, which runs on behind it
	const at: Place = (a) => wall({ ...a, p: [a.p?.[0] ?? 0, a.p?.[1] ?? 0, (a.p?.[2] ?? 0) + PLINTH_OUT] });
	const { paint, trim, light } = look;
	const [w, foot, head] = [1.06, 0.2, 2.34];
	const mid = (foot + head) / 2;
	piece(kit, at, 'trim', [x, 1.5, w + 0.1, 2.62], [0, 0.02], shade(trim, 0.8));
	for (const s of [-1, 1]) {
		const cx = x + (s * w) / 4;
		piece(kit, at, 'door', [cx, mid, w / 2 - 0.008, head - foot], [0.02, 0.05], paint);
		// a glazed upper panel, one or two below
		const glassFoot = look.shop ? 0.95 : 1.5;
		const [gy, gh] = [(glassFoot + 2.22) / 2, 2.22 - glassFoot];
		piece(kit, at, 'door', [cx, gy, 0.4, gh + 0.06], [0.05, 0.066], shade(paint, 1.25));
		piece(kit, at, 'lit', [cx, gy, 0.32, gh - 0.02], [0.05, 0.07], light);
		piece(kit, at, 'door', [cx, gy, 0.022, gh], [0.05, 0.08], paint);
		for (let k = 1; k < (look.shop ? 4 : 2); k++)
			piece(kit, at, 'door', [cx, glassFoot + (gh * k) / (look.shop ? 4 : 2), 0.34, 0.022], [0.05, 0.08], paint);
		if (look.shop) panel(kit, at, cx, 0.6, 0.4, 0.56, 0.05, paint);
		else {
			panel(kit, at, cx, 0.5, 0.4, 0.42, 0.05, paint);
			panel(kit, at, cx, 1.09, 0.4, 0.62, 0.05, paint);
		}
	}
	// the strip where the leaves meet, handles, a letter box and a kick plate in brass
	piece(kit, at, 'door', [x, mid, 0.05, head - foot], [0.05, 0.075], shade(paint, 1.2));
	for (const s of [-1, 1]) {
		piece(kit, at, 'door', [x + s * 0.055, 1.2, 0.035, 0.22], [0.05, 0.085], BRASS);
		piece(kit, at, 'door', [x + s * 0.09, 1.22, 0.11, 0.025], [0.1, 0.125], BRASS);
		piece(kit, at, 'door', [x + (s * w) / 4, 0.26, w / 2 - 0.06, 0.08], [0.05, 0.058], BRASS);
	}
	if (!look.shop) piece(kit, at, 'door', [x + w / 4, 1.44, 0.24, 0.05], [0.05, 0.1], BRASS);
	// the fanlight, its bars spreading like a hand
	piece(kit, at, 'lit', [x, 2.58, w - 0.06, 0.34], [0.02, 0.035], light);
	for (const t of [-0.75, -0.25, 0.25, 0.75])
		kit.put(
			'trim',
			SHAPES.box,
			at({ p: [x + t * 0.36, 2.58, 0.04], r: [0, 0, -t * 0.5], s: [0.022, 0.38, 0.025] }),
			trim,
		);
	piece(kit, at, 'trim', [x, 2.385, w + 0.06, 0.07], [0.02, 0.09], trim);
	// pilasters with foot and capital, frieze and cornice
	for (const s of [-1, 1]) {
		const px = x + s * (w / 2 + 0.1);
		piece(kit, at, 'trim', [px, 1.5, 0.17, 2.6], [0, 0.09], trim);
		piece(kit, at, 'trim', [px, 1.55, 0.08, 2], [0.09, 0.104], shade(trim, 0.86));
		piece(kit, at, 'trim', [px, 0.36, 0.22, 0.32], [0, 0.12], trim);
		piece(kit, at, 'trim', [px, 2.72, 0.22, 0.09], [0, 0.125], trim);
	}
	piece(kit, at, 'trim', [x, 2.86, w + 0.42, 0.17], [0, 0.1], trim);
	piece(kit, at, 'trim', [x, 2.96, w + 0.54, 0.05], [0, 0.17], trim);
	piece(kit, at, 'trim', [x, 3.01, w + 0.64, 0.05], [0, 0.23], trim);
	if (look.roof) {
		kit.put(
			'slate',
			SHAPES.box,
			at({ p: [x, 3.13, 0.3], r: [0.32, 0, 0], s: [w + 0.86, 0.05, 0.66] }),
			'#3d4247',
			1,
		);
		for (const s of [-1, 1]) {
			kit.put(
				'trim',
				SHAPES.box,
				at({ p: [x + s * (w / 2 + 0.24), 2.86, 0.2], r: [-0.8, 0, 0], s: [0.06, 0.5, 0.06] }),
				trim,
			);
			piece(kit, at, 'trim', [x + s * (w / 2 + 0.24), 3.03, 0.06, 0.06], [0, 0.44], trim);
		}
	}
	// two worn steps
	piece(kit, at, 'stone', [x, 0.05, 1.9, 0.1], [0, 0.85], '#8f8b84', 2);
	piece(kit, at, 'stone', [x, 0.14, 1.6, 0.1], [0, 0.5], '#a5a098', 2);

	if (look.lantern) lantern(kit, wall, x + look.lantern * DOOR_LAMP.out, DOOR_LAMP.y, DOOR_LAMP.z);
}
export const doorOpening = (x: number): Opening => ({ x0: x - 0.74, x1: x + 0.74, y0: 0, y1: 3.04 });

/** A wall lantern on an iron arm. */
function lantern(kit: Kit, at: Place, x: number, y: number, z: number): void {
	piece(kit, at, 'iron', [x, y + 0.2, 0.07, 0.2], [0, 0.03], IRON);
	piece(kit, at, 'iron', [x, y + 0.24, 0.03, 0.03], [0, z], IRON);
	kit.put('lamp', SHAPES.box, at({ p: [x, y, z], s: [0.13, 0.21, 0.13] }), '#ffd28a');
	for (const dx of [-1, 1])
		for (const dz of [-1, 1])
			kit.put('iron', SHAPES.box, at({ p: [x + dx * 0.07, y, z + dz * 0.07], s: [0.016, 0.24, 0.016] }), IRON);
	for (const [dy, s] of [
		[-0.12, 0.17],
		[0.12, 0.2],
		[0.16, 0.11],
	] as const)
		kit.put('iron', SHAPES.box, at({ p: [x, y + dy, z], s: [s, 0.035, s] }), IRON);
}

/** The frame round a shop window: pilasters, a row of small top panes, a deep sill over panels, and a cornice. */
export function shopFront(kit: Kit, at: Place, x: number, w: number, trim: string, dark: string): void {
	for (const s of [-1, 1]) {
		const px = x + s * (w / 2 + 0.09);
		piece(kit, at, 'trim', [px, 1.62, 0.18, 2.4], [0, 0.12], trim);
		piece(kit, at, 'trim', [px, 1.75, 0.08, 1.7], [0.12, 0.135], shade(trim, 0.86));
		piece(kit, at, 'trim', [px, 0.56, 0.23, 0.3], [0, 0.15], trim);
		piece(kit, at, 'trim', [px, 2.62, 0.23, 0.09], [0, 0.155], trim);
	}
	const bays = Math.round(w / 1.05);
	for (let i = 1; i < bays; i++)
		piece(kit, at, 'trim', [x - w / 2 + (i * w) / bays, 1.6, 0.05, 2], [0.06, 0.12], trim);
	piece(kit, at, 'trim', [x, 2.12, w, 0.05], [0.06, 0.115], trim);
	for (let i = 0; i < bays * 2; i++)
		piece(kit, at, 'trim', [x - w / 2 + ((i + 0.5) * w) / bays / 2, 2.32, 0.022, 0.38], [0.06, 0.1], trim);
	piece(kit, at, 'door', [x, 2.49, w, 0.05], [0.06, 0.09], SHADOW);
	piece(kit, at, 'trim', [x, 0.58, w + 0.42, 0.07], [0, 0.26], trim);
	piece(kit, at, 'door', [x, 0.42, w, 0.26], [0, 0.1], dark);
	for (let i = 0; i < bays; i++)
		panel(kit, at, x - w / 2 + ((i + 0.5) * w) / bays, 0.42, w / bays - 0.14, 0.2, 0.1, dark);
	piece(kit, at, 'trim', [x, 2.72, w + 0.44, 0.13], [0, 0.13], trim);
	piece(kit, at, 'trim', [x, 2.81, w + 0.56, 0.05], [0, 0.2], trim);
}

/** A striped awning on iron arms, with a scalloped edge. */
export function awning(kit: Kit, at: Place, x: number, w: number, colours: readonly [string, string]): void {
	const n = Math.round(w / 0.3);
	const stripe = w / n;
	const [tilt, deep] = [0.42, 1.25];
	const edge = { y: 3.04 - (Math.sin(tilt) * deep) / 2, z: 0.57 + (Math.cos(tilt) * deep) / 2 };
	for (let i = 0; i < n; i++) {
		const cx = x - w / 2 + (i + 0.5) * stripe;
		const tint = colours[i % 2 ? 1 : 0];
		kit.put('cloth', SHAPES.box, at({ p: [cx, 3.04, 0.57], r: [tilt, 0, 0], s: [stripe, 0.025, deep] }), tint);
		kit.put('cloth', SHAPES.box, at({ p: [cx, edge.y - 0.05, edge.z], s: [stripe, 0.12, 0.016] }), tint);
		kit.put(
			'cloth',
			SHAPES.cylinder,
			at({ p: [cx, edge.y - 0.11, edge.z], r: [Math.PI / 2, 0, 0], s: [stripe, 0.016, stripe * 0.75] }),
			tint,
		);
	}
	for (const s of [-1, 1])
		kit.put(
			'iron',
			SHAPES.box,
			at({ p: [x + s * (w / 2 - 0.06), edge.y - 0.12, edge.z / 2], r: [-0.13, 0, 0], s: [0.025, 0.025, edge.z] }),
			IRON,
		);
}

/** Zinc gutter under the eaves and a downpipe at the front's left corner. */
export function gutter(kit: Kit, at: Place, w: number, y: number, out: number): void {
	const zinc = '#737a7d';
	kit.put('trim', SHAPES.box, at({ p: [0, y, out], s: [w + 0.5, 0.1, 0.12] }), zinc);
	const x = -w / 2 + 0.2;
	const pipe = (p: readonly [number, number, number], length: number, tilt: number): void => {
		kit.put('trim', SHAPES.cylinder, at({ p, r: [tilt, 0, 0], s: [0.085, length, 0.085] }), zinc);
	};
	const reach = out - 0.09;
	pipe([x, y - 0.2, 0.09 + reach / 2], Math.hypot(reach, 0.3), Math.atan2(reach, 0.3));
	pipe([x, (y - 0.35 + 0.25) / 2, 0.09], y - 0.6, 0);
	pipe([x, 0.2, 0.15], 0.2, -0.9);
	for (const k of [0.25, 0.6]) kit.put('trim', SHAPES.box, at({ p: [x, y * k, 0.07], s: [0.13, 0.04, 0.14] }), zinc);
}
