// The calm camera from above and behind the guest, like looking into a dollhouse (docs/specs/world.md). Pure: the
// frame loop eases the three.js camera to the pose it returns.
import { ROOM } from './layout.js';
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

/** How far the camera may go: inside the walls and under the ceiling beams. */
export const CAMERA_BOUNDS = { x: ROOM.x - 0.28, z: ROOM.z - 0.28, minY: 0.3, maxY: ROOM.h - 0.25 } as const;

const BACK = 2.5;
const UP = 1.55;
/** Seconds for the camera to close most of the gap to its goal. */
const EASE = 0.45;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

function poseFrom(guest: Guest, yaw: number): CameraPose {
	const head = 1.05 - 0.4 * seatedness(guest);
	const x = guest.x - Math.sin(yaw) * BACK;
	const z = guest.z - Math.cos(yaw) * BACK;
	return {
		x: clamp(x, -CAMERA_BOUNDS.x, CAMERA_BOUNDS.x),
		y: clamp(head + UP, CAMERA_BOUNDS.minY, CAMERA_BOUNDS.maxY),
		z: clamp(z, -CAMERA_BOUNDS.z, CAMERA_BOUNDS.z),
		tx: guest.x + Math.sin(yaw) * 0.3,
		ty: head - 0.15,
		tz: guest.z + Math.cos(yaw) * 0.3,
		yaw,
	};
}

/** The pose the camera settles into for this guest. */
export function framing(guest: Guest): CameraPose {
	return poseFrom(guest, guest.facing);
}

/** One frame closer to the guest's framing; under reduced motion, straight there. */
export function follow(current: CameraPose, guest: Guest, dt: number, reduced: boolean): CameraPose {
	if (reduced) return framing(guest);
	const k = 1 - Math.exp(-dt / EASE);
	// the yaw eases slower than the position, so walking round a table doesn't whip the view round
	const kYaw = 1 - Math.exp(-dt / (EASE * 2.2));
	const yaw =
		current.yaw + Math.atan2(Math.sin(guest.facing - current.yaw), Math.cos(guest.facing - current.yaw)) * kYaw;
	const goal = poseFrom(guest, yaw);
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
