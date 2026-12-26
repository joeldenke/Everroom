// What the air hockey table looks like at one moment, for whoever draws it (world/hall/rink.ts, AirHockey.svelte).
import type { Point } from './rink.js';

export interface RinkPicture {
	readonly puck: Point;
	/** The puck has gone into a goal. */
	readonly gone: boolean;
	/** Side 0's and side 1's. */
	readonly mallets: readonly [Point, Point];
	/** The board across the middle, for practice alone. */
	readonly wall: boolean;
}
