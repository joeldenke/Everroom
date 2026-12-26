// The camera above a card game (docs/specs/world.md). Pure, and apart from camera.ts, because it loads with the cards
// (cards.ts) when a game starts and not with the first step into the café.
import { closer, EASE, HELD_EASE, NO_SWING, type CameraPose, type Swing } from './camera.js';
import type { TableTop } from './cardplaces.js';
import type { Guest } from './guest.js';

/** What the camera's glass and the picture's shape let it see. */
export interface Lens {
	/** Vertical, in degrees. */
	readonly fov: number;
	/** Width over height. */
	readonly aspect: number;
}
/** The table and a little round it, across, for each metre from its middle to its farthest edge. */
const ROUND_IT = 2.6;
/** How steeply it looks down: enough to read the cards, little enough to see the others round the table. */
const DOWN = 1.08;
/** The table lies this far up in the picture (0 the middle, 1 the top): one's own cards cover the lower part. */
const HIGH = 0.45;

/** Above the table while a game is played, from the guest's own side. */
export function overTable(
	guest: Guest,
	table: Pick<TableTop, 'x' | 'y' | 'z' | 'hx' | 'hz'>,
	lens: Lens,
	swing: Swing = NO_SWING,
): CameraPose {
	const { view } = guest.ground;
	const half = Math.tan((lens.fov * Math.PI) / 360);
	// on a wide screen it is the height that decides, of which the cards leave about half
	const away = (Math.max(table.hx, table.hz) * ROUND_IT) / 2 / (half * Math.min(lens.aspect, 0.5));
	const down = Math.min(1.4, Math.max(0.7, DOWN + swing.lift * 0.3));
	const yaw = Math.atan2(table.x - guest.x, table.z - guest.z) + swing.yaw;
	const back = away * Math.cos(down);
	const at = view.clamp(table.x - Math.sin(yaw) * back, table.z - Math.cos(yaw) * back);
	const y = Math.min(table.y + away * Math.sin(down), view.maxY);
	// looking a little below the table lifts it in the picture
	const ahead = (y - table.y) / Math.tan(Math.min(down + Math.atan(HIGH * half), 1.5));
	return {
		x: at.x,
		y,
		z: at.z,
		tx: at.x + Math.sin(yaw) * ahead,
		ty: table.y,
		tz: at.z + Math.cos(yaw) * ahead,
		yaw,
	};
}

/** One frame closer to a pose that is not behind the guest; under reduced motion, straight there. */
export function glide(current: CameraPose, goal: CameraPose, dt: number, reduced: boolean, held: boolean): CameraPose {
	return reduced ? goal : closer(current, goal, 1 - Math.exp(-dt / (held ? HELD_EASE : EASE)), goal.yaw);
}
