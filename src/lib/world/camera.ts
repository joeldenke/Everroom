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

const BACK = 2.4;
const UP = 0.85;
/** How far ahead of the guest the camera looks, so the room shows past it. */
const AHEAD = 1.4;
/** Seconds for the camera to close most of the gap to its goal. */
const EASE = 0.45;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const turn = (a: number, b: number): number => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/** How far back from the guest the camera can go along this yaw before it meets a wall. */
function room(guest: Guest, yaw: number): number {
	const dx = -Math.sin(yaw);
	const dz = -Math.cos(yaw);
	const tx = dx > 0 ? (CAMERA_BOUNDS.x - guest.x) / dx : dx < 0 ? (-CAMERA_BOUNDS.x - guest.x) / dx : Infinity;
	const tz = dz > 0 ? (CAMERA_BOUNDS.z - guest.z) / dz : dz < 0 ? (-CAMERA_BOUNDS.z - guest.z) / dz : Infinity;
	return Math.max(0, Math.min(tx, tz, BACK));
}

/**
 * The yaw to look from: behind the guest if there is room, otherwise swung round as little as it takes, preferring
 * the side the camera is already on so it never flips from one side to the other.
 */
function chooseYaw(guest: Guest, current: number): number {
	let best = guest.facing;
	let bestScore = Infinity;
	for (let k = 0; k <= 12; k++)
		for (const sign of k === 0 ? [1] : [1, -1]) {
			const yaw = guest.facing + sign * k * (Math.PI / 12);
			const short = BACK - room(guest, yaw);
			const score = short * 4 + Math.abs(turn(guest.facing, yaw)) + 0.5 * Math.abs(turn(current, yaw));
			if (score < bestScore) {
				best = yaw;
				bestScore = score;
			}
		}
	return best;
}

function poseFrom(guest: Guest, yaw: number): CameraPose {
	const head = 1.05 - 0.4 * seatedness(guest);
	const back = room(guest, yaw);
	return {
		x: clamp(guest.x - Math.sin(yaw) * back, -CAMERA_BOUNDS.x, CAMERA_BOUNDS.x),
		y: clamp(head + UP, CAMERA_BOUNDS.minY, CAMERA_BOUNDS.maxY),
		z: clamp(guest.z - Math.cos(yaw) * back, -CAMERA_BOUNDS.z, CAMERA_BOUNDS.z),
		tx: guest.x + Math.sin(yaw) * AHEAD,
		ty: head - 0.15,
		tz: guest.z + Math.cos(yaw) * AHEAD,
		yaw,
	};
}

/** The pose the camera settles into for this guest. */
export function framing(guest: Guest): CameraPose {
	return poseFrom(guest, chooseYaw(guest, guest.facing));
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
