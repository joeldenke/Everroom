// The calm camera from above and behind the guest, like looking into a dollhouse (docs/specs/world.md). Pure: the
// frame loop eases the three.js camera to the pose it returns.
import type { TableTop } from './cardplaces.js';
import type { Guest } from './guest.js';
import { seatedness } from './guest.js';

export interface CameraPose {
	/** Where the camera is. */
	readonly x: number;
	readonly y: number;
	readonly z: number;
	/** The point it looks at. */
	readonly tx: number;
	readonly ty: number;
	readonly tz: number;
	/** The direction it looks from, a rotation about y, eased separately so a turn swings the view gently. */
	readonly yaw: number;
}

/** How the guest has turned the camera away from behind its animal, by dragging the picture. */
export interface Swing {
	/** Radians round the guest. */
	readonly yaw: number;
	/** Metres higher (or lower) than usual. */
	readonly lift: number;
	/** The finger is still down: the camera keeps up with it. */
	readonly held: boolean;
}
export const NO_SWING: Swing = { yaw: 0, lift: 0, held: false };

/** A drag as wide as this turns the camera once round. */
const ROUND_PX = 900;
const LIFT_PER_PX = 0.008;
const LIFT = { min: -0.9, max: 1.6 } as const;
/** Seconds to close most of the gap while dragging. */
const HELD_EASE = 0.06;

/** The picture follows the finger: dragging right turns the view to the left, dragging down looks from higher up. */
export function drag(swing: Swing, dx: number, dy: number): Swing {
	const yaw = turn(0, swing.yaw + (dx / ROUND_PX) * 2 * Math.PI);
	return { yaw, lift: clamp(swing.lift + dy * LIFT_PER_PX, LIFT.min, LIFT.max), held: true };
}

/** While the guest walks and nobody drags, the camera comes home behind it. */
export function settle(swing: Swing, walking: boolean, dt: number): Swing {
	if (swing.held || !walking || (swing.yaw === 0 && swing.lift === 0)) return swing;
	const k = Math.exp(-dt / 0.9);
	const next = { yaw: swing.yaw * k, lift: swing.lift * k, held: false };
	return Math.abs(next.yaw) + Math.abs(next.lift) < 0.002 ? NO_SWING : next;
}

/** Seconds for the camera to close most of the gap to its goal. */
const EASE = 0.45;

/** The same when a wall or house has come between the camera and the guest. */
const HURRY = 0.12;

/** Radians the view would rather swing round than come one metre closer to the guest. */
const SWING = 1.2;

/** Metres the camera rises for each metre a wall or house keeps it from backing away, so it never sits on the neck. */
const RISE = 0.6;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const turn = (a: number, b: number): number => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/** How far back from the guest the camera can go along this yaw before it meets a wall or a house. */
function room(guest: Guest, yaw: number): number {
	const { view } = guest.ground;
	return view.behind(guest.x, guest.z, -Math.sin(yaw), -Math.cos(yaw), view.back);
}

/**
 * The yaw to look from: behind the guest if there is room, otherwise swung round as little as it takes, preferring
 * the side the camera is already on so it never flips from one side to the other.
 */
function chooseYaw(guest: Guest, current: number): number {
	let best = guest.facing;
	let bestScore = Infinity;
	for (let k = 0; k <= 12; k++) {
		// turning further can only score worse than what is already found
		if (k * (Math.PI / 12) >= bestScore) break;
		for (const sign of k === 0 ? [1] : [1, -1]) {
			const yaw = guest.facing + sign * k * (Math.PI / 12);
			const short = guest.ground.view.back - room(guest, yaw);
			const score = short * SWING + Math.abs(turn(guest.facing, yaw)) + 0.5 * Math.abs(turn(current, yaw));
			if (score < bestScore) {
				best = yaw;
				bestScore = score;
			}
		}
	}
	return best;
}

function poseFrom(guest: Guest, yaw: number, lift = 0): CameraPose {
	const over = seatedness(guest) > 0 && guest.seat ? guest.ground.over?.[guest.seat.place] : undefined;
	if (over) return over;
	const { view } = guest.ground;
	const head = 1.05 - 0.4 * seatedness(guest);
	const back = room(guest, yaw);
	const at = view.clamp(guest.x - Math.sin(yaw) * back, guest.z - Math.cos(yaw) * back);
	return {
		x: at.x,
		y: clamp(head + view.up + (view.back - back) * RISE + lift, view.minY, view.maxY),
		z: at.z,
		tx: guest.x + Math.sin(yaw) * view.ahead,
		ty: head - 0.15,
		tz: guest.z + Math.cos(yaw) * view.ahead,
		yaw,
	};
}

/** Whether something stands between the guest and the camera where it is now. */
function blocked(pose: CameraPose, guest: Guest): boolean {
	const dx = pose.x - guest.x;
	const dz = pose.z - guest.z;
	const d = Math.hypot(dx, dz);
	return d > 0 && guest.ground.view.behind(guest.x, guest.z, dx / d, dz / d, d) < d - 0.25;
}

/** The pose the camera settles into for this guest. */
export function framing(guest: Guest, swing: Swing = NO_SWING): CameraPose {
	return poseFrom(guest, chooseYaw(guest, guest.facing) + swing.yaw, swing.lift);
}

/** One frame closer to the guest's framing; under reduced motion, straight there. */
export function follow(
	current: CameraPose,
	guest: Guest,
	dt: number,
	reduced: boolean,
	swing: Swing = NO_SWING,
): CameraPose {
	if (reduced) return framing(guest, swing);
	const ease = swing.held ? HELD_EASE : EASE;
	// the yaw eases slower than the position, so walking round a table doesn't whip the view round
	const kYaw = 1 - Math.exp(-dt / (swing.held ? ease : ease * 2.2));
	// the way round a wall is chosen as if nobody had turned the camera; the guest's own turn is added to it
	const goalYaw = chooseYaw(guest, current.yaw - swing.yaw) + swing.yaw;
	const turned = current.yaw + turn(current.yaw, goalYaw) * kYaw;
	const goal = poseFrom(guest, turned, swing.lift);
	// over a game's board the camera has a yaw of its own
	const yaw = goal.yaw === turned ? turned : current.yaw + turn(current.yaw, goal.yaw) * kYaw;
	const k = 1 - Math.exp(-dt / (blocked(current, guest) ? Math.min(HURRY, ease) : ease));
	return closer(current, goal, k, yaw);
}

function closer(current: CameraPose, goal: CameraPose, k: number, yaw: number): CameraPose {
	const mix = (a: number, b: number): number => a + (b - a) * k;
	return {
		x: mix(current.x, goal.x),
		y: mix(current.y, goal.y),
		z: mix(current.z, goal.z),
		tx: mix(current.tx, goal.tx),
		ty: mix(current.ty, goal.ty),
		tz: mix(current.tz, goal.tz),
		yaw,
	};
}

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
	const down = clamp(DOWN + swing.lift * 0.3, 0.7, 1.4);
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
