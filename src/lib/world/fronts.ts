// What stands where on a town house's street front, as plain data from townplan.ts: its windows, and the climbing
// rose by the door of every falu red house. The drawing in `town/` and the pictures in `clearing/` read it. No
// three.js here.
import { CAFE_HOUSE, HALL_HOUSE, type House } from './townplan.js';

export interface FrontWindow {
	/** Along the façade from its centre. */
	readonly x: number;
	readonly storey: number;
}

/** A climbing rose on its trellis: `x` along the façade, arching from there over the door on its `side`. */
export interface Rose {
	readonly x: number;
	readonly door: number;
	/** Which side of the door the trellis stands on. */
	readonly side: 1 | -1;
}

/** Half a trellis with its leaves, and half a window with its frame and sill. */
export const TRELLIS_HALF = 0.4;
export const WINDOW_HALF = 0.6;
/** Half the games hall's round sign. */
const HALL_SIGN_HALF = 1;
/** From the door's middle to the trellis. */
const BESIDE = 0.98;
const DOOR_CLEAR = 0.95;

/** Falu red, the colour that gets the roses. */
export function isRed(h: House): boolean {
	const [r, g] = [1, 3].map((i) => Number.parseInt(h.wall.slice(i, i + 2), 16));
	return r > 2 * g;
}

/** The rose of a red house with a door, on the side with more wall; null for every other house. */
export function roseOf(h: House): Rose | null {
	if (!isRed(h) || h.door === null) return null;
	const side = h.door > 0 ? -1 : 1;
	return { x: h.door + side * BESIDE, door: h.door, side };
}

/** The windows, storey by storey, leaving out what the door or the rose covers; the café and the games hall have
 * shop windows below, and the hall a sign over its door. */
export function frontWindows(h: House): FrontWindow[] {
	const rose = roseOf(h);
	const n = Math.max(1, Math.floor((h.w - 0.8) / 1.7));
	const out: FrontWindow[] = [];
	for (let storey = h === CAFE_HOUSE || h === HALL_HOUSE ? 1 : 0; storey < h.storeys; storey++)
		for (let i = 0; i < n; i++) {
			const x = -h.w / 2 + ((i + 0.5) * h.w) / n;
			if (storey === 0 && h.door !== null && Math.abs(x - h.door) < DOOR_CLEAR) continue;
			if (storey === 0 && rose && Math.abs(x - rose.x) < TRELLIS_HALF + WINDOW_HALF) continue;
			if (h === HALL_HOUSE && storey === 1 && Math.abs(x - (h.door ?? 0)) < HALL_SIGN_HALF + WINDOW_HALF)
				continue;
			out.push({ x, storey });
		}
	return out;
}

/** A rectangle on a façade: from (x0, y0) to (x1, y1), x along the façade from its centre, y above the ground. */
export interface Rect {
	readonly x0: number;
	readonly y0: number;
	readonly x1: number;
	readonly y1: number;
}

/** The café's shop windows, either side of its door: openings through the wall into the room (`town/inside.ts`). */
export const SHOP_WINDOWS: readonly Rect[] = [
	{ x0: -5.4, y0: 0.6, x1: -1.2, y1: 2.5 },
	{ x0: 3, y0: 0.6, x1: 5.4, y1: 2.5 },
];

const CAFE_DOOR_X = CAFE_HOUSE.door ?? 0;
/** The pane in the café's door. */
export const DOOR_PANE: Rect = { x0: CAFE_DOOR_X - 0.375, y0: 1, x1: CAFE_DOOR_X + 0.375, y1: 2.2 };

/** `area` cut into rectangles that cover all of it but the `holes`, which stand side by side along x. */
export function around(area: Rect, holes: readonly Rect[]): Rect[] {
	const out: Rect[] = [];
	let x = area.x0;
	for (const h of [...holes].sort((a, b) => a.x0 - b.x0)) {
		out.push(
			{ x0: x, y0: area.y0, x1: h.x0, y1: area.y1 },
			{ x0: h.x0, y0: area.y0, x1: h.x1, y1: h.y0 },
			{ x0: h.x0, y0: h.y1, x1: h.x1, y1: area.y1 },
		);
		x = h.x1;
	}
	out.push({ x0: x, y0: area.y0, x1: area.x1, y1: area.y1 });
	return out.filter((r) => r.x1 - r.x0 > 1e-6 && r.y1 - r.y0 > 1e-6);
}
