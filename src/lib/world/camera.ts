// The calm camera from above and behind the guest, like looking into a dollhouse (docs/specs/world.md). Pure: the
// frame loop eases the three.js camera to the pose it returns.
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

/** Seconds for the camera to close most of the gap to its goal. */
const EASE = 0.45;

/** The same when a wall or house has come between the camera and the guest. */
const HURRY = 0.12;

/** Radians the view would rather swing round than come one metre closer to the guest. */
const SWING = 1.2;

/** Metres the camera rises for each metre a wall or house keeps it from backing away, so it never sits on the neck. */
const LIFT = 0.6;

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

function poseFrom(guest: Guest, yaw: number): CameraPose {
	const over = seatedness(guest) > 0 && guest.seat ? guest.ground.over?.[guest.seat.place] : undefined;
	if (over) return over;
	const { view } = guest.ground;
	const head = 1.05 - 0.4 * seatedness(guest);
	const back = room(guest, yaw);
	const at = view.clamp(guest.x - Math.sin(yaw) * back, guest.z - Math.cos(yaw) * back);
	return {
		x: at.x,
		y: clamp(head + view.up + (view.back - back) * LIFT, view.minY, view.maxY),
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
export function framing(guest: Guest): CameraPose {
	return poseFrom(guest, chooseYaw(guest, guest.facing));
}

/** One frame closer to the guest's framing; under reduced motion, straight there. */
export function follow(current: CameraPose, guest: Guest, dt: number, reduced: boolean): CameraPose {
	if (reduced) return framing(guest);
	// the yaw eases slower than the position, so walking round a table doesn't whip the view round
	const kYaw = 1 - Math.exp(-dt / (EASE * 2.2));
	const turned = current.yaw + turn(current.yaw, chooseYaw(guest, current.yaw)) * kYaw;
	const goal = poseFrom(guest, turned);
	// over a game's table the camera has a yaw of its own
	const yaw = goal.yaw === turned ? turned : current.yaw + turn(current.yaw, goal.yaw) * kYaw;
	const k = 1 - Math.exp(-dt / (blocked(current, guest) ? HURRY : EASE));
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
