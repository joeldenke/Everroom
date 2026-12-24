// What stands where on a town house's street front, as plain data from townplan.ts: its windows, and the climbing
// rose by the door of every falu red house. The drawing in `town/` and the pictures in `clearing/` read it. No
// three.js here.
import { CAFE_HOUSE, HOUSES, type House } from './townplan.js';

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
/** From the door's middle to the trellis. */
const BESIDE = 0.98;
const DOOR_CLEAR = 1.35;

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

/** The windows, storey by storey, leaving out what the door or the rose covers; the café has shop windows below. */
export function frontWindows(h: House): FrontWindow[] {
	const rose = roseOf(h);
	const n = Math.max(1, Math.floor((h.w - 0.8) / 1.7));
	const out: FrontWindow[] = [];
	for (let storey = h === CAFE_HOUSE ? 1 : 0; storey < h.storeys; storey++)
		for (let i = 0; i < n; i++) {
			const x = -h.w / 2 + ((i + 0.5) * h.w) / n;
			if (storey === 0 && h.door !== null && Math.abs(x - h.door) < DOOR_CLEAR) continue;
			if (storey === 0 && rose && Math.abs(x - rose.x) < TRELLIS_HALF + WINDOW_HALF) continue;
			out.push({ x, storey });
		}
	return out;
}

/** Where a door's lantern hangs: beside the door's middle, up the wall and out from it. */
export const DOOR_LAMP = { out: 0.96, y: 2.12, z: 0.2 } as const;

/** The side of its door a house's lantern hangs on: away from the rose, else the side with more wall. */
export function lampSide(h: House): 1 | -1 {
	const rose = roseOf(h);
	if (rose) return rose.side === 1 ? -1 : 1;
	return (h.door ?? 0) > 0 ? -1 : 1;
}

/** Every door's lantern in the town (the café's own two are drawn with the square). */
export const DOOR_LAMPS: readonly {
	readonly x: number;
	readonly y: number;
	readonly z: number;
	readonly ry: number;
}[] = HOUSES.flatMap((h) => {
	if (h.door === null || h === CAFE_HOUSE) return [];
	const along = h.door + lampSide(h) * DOOR_LAMP.out;
	const out = h.d / 2 + DOOR_LAMP.z;
	const [c, s] = [Math.cos(h.ry), Math.sin(h.ry)];
	return [{ x: h.x + c * along + s * out, y: DOOR_LAMP.y, z: h.z - s * along + c * out, ry: h.ry }];
});
