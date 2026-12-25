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
