// The guest on a ground (the café, the town square): where it stands, where it walks and where it sits. Pure state,
// stepped by the frame loop; the drawing only reads it. Facing is a rotation about y: the guest looks along
// (sin facing, cos facing).
import { CAFE_GROUND, type Ground } from './ground.js';
import type { Placed, Seat } from './layout.js';
import { findPath, isWalkable, pathToSeat, type Point } from './nav.js';

/** Radians per second the guest turns towards where it walks. */
const TURN_SPEED = 7;
/** Seconds to sit down or stand up. */
export const SIT_TIME = 0.6;

/**
 * standing and walking on the floor; sittingDown and standingUp move between the floor spot `from` and the seat
 * over SIT_TIME; sitting is on `seat`.
 */
export type GuestMode = 'standing' | 'walking' | 'sittingDown' | 'sitting' | 'standingUp';

/** Where to go once the current move is done. */
export type Errand = { readonly to: 'floor'; readonly point: Point } | { readonly to: 'seat'; readonly seat: Seat };

export interface Guest {
	/** Where the guest is walking: the café floor or the town. */
	readonly ground: Ground;
	readonly x: number;
	readonly z: number;
	readonly facing: number;
	readonly mode: GuestMode;
	/** Corners still to walk to, the next one first. */
	readonly path: readonly Point[];
	/** Metres walked, for the stride of the legs. */
	readonly walked: number;
	/** The seat the guest is walking to, sitting on or getting up from. */
	readonly seat: Seat | null;
	/** The floor spot beside the seat where sitting down starts and standing up ends. */
	readonly from: Point & { readonly facing: number };
	/** 0..1 through sitting down or standing up. */
	readonly t: number;
	/** What to do after standing up. */
	readonly then: Errand | null;
}

/** A guest arriving on a ground, at its entrance unless told where. */
export function arrive(ground: Ground = CAFE_GROUND, at: Placed = ground.entrance): Guest {
	return {
		ground,
		x: at.x,
		z: at.z,
		facing: at.ry,
		mode: 'standing',
		path: [],
		walked: 0,
		seat: null,
		from: { x: at.x, z: at.z, facing: at.ry },
		t: 0,
		then: null,
	};
}

/** How far up from the floor towards the seat the guest is: 0 standing, 1 seated. */
export function seatedness(guest: Guest): number {
	if (guest.mode === 'sitting') return 1;
	if (guest.mode === 'sittingDown') return guest.t;
	if (guest.mode === 'standingUp') return 1 - guest.t;
	return 0;
}

/** Whether the guest really sits: at a table played standing it has its place on its feet. */
export const sits = (g: Guest): boolean => seatedness(g) > 0.5 && g.seat?.kind !== 'standing';

export const isSeated = (g: Guest): boolean => g.mode === 'sitting' || g.mode === 'sittingDown';

function getUp(guest: Guest, then: Errand | null): Guest {
	const t = guest.mode === 'sittingDown' ? 1 - guest.t : 0;
	return { ...guest, mode: 'standingUp', t, then, path: [] };
}

export function walkTo(guest: Guest, target: Point): Guest {
	if (isSeated(guest)) return getUp(guest, { to: 'floor', point: target });
	if (guest.mode === 'standingUp') return { ...guest, then: { to: 'floor', point: target } };
	const path = findPath(guest, target, guest.ground).slice(1);
	if (path.length === 0) return { ...guest, mode: 'standing', path: [], seat: null };
	return { ...guest, mode: 'walking', path, seat: null };
}

export function sitDown(guest: Guest, seat: Seat): Guest {
	if (guest.seat === seat && isSeated(guest)) return guest;
	if (isSeated(guest)) return getUp(guest, { to: 'seat', seat });
	if (guest.mode === 'standingUp') return { ...guest, then: { to: 'seat', seat } };
	const path = pathToSeat(guest, seat, guest.ground).slice(1);
	return { ...guest, mode: 'walking', path, seat };
}

export function standUp(guest: Guest): Guest {
	return isSeated(guest) ? getUp(guest, null) : guest;
}

/** Radians per second the arrow keys turn the guest. */
const KEY_TURN_SPEED = 2.4;

/**
 * Arrow keys: `ahead` 1 walks forward, −1 back; `turn` 1 turns right (clockwise from above), −1 left. The guest
 * slides along furniture rather than through it, and gets up first when seated.
 */
export function steer(guest: Guest, keys: { readonly ahead: number; readonly turn: number }, dt: number): Guest {
	if (keys.ahead === 0 && keys.turn === 0) return guest;
	if (isSeated(guest)) return getUp(guest, null);
	if (guest.mode === 'standingUp') return guest;
	const facing = guest.facing - keys.turn * KEY_TURN_SPEED * dt;
	const d = keys.ahead * guest.ground.pace.speed * 0.8 * dt;
	return slide({ ...guest, facing }, Math.sin(facing) * d, Math.cos(facing) * d);
}

/** Moves the guest by (dx, dz) on the floor, sliding along furniture rather than through it. */
function slide(guest: Guest, dx: number, dz: number): Guest {
	let { x, z } = guest;
	// a guest who stood up half inside its chair's clearance may always step out
	const stuck = !isWalkable(guest, guest.ground);
	const free = (p: Point): boolean => stuck || isWalkable(p, guest.ground);
	if (free({ x: x + dx, z: z + dz })) {
		x += dx;
		z += dz;
	} else if (free({ x: x + dx, z })) x += dx;
	else if (free({ x, z: z + dz })) z += dz;
	const moved = Math.hypot(x - guest.x, z - guest.z);
	return { ...guest, x, z, mode: 'standing', path: [], seat: null, walked: guest.walked + moved };
}

/**
 * The thumb stick: walks along `dir` on the floor (its length, up to 1, is the share of walking speed) and turns
 * to face it. Gets up first when seated.
 */
export function drive(guest: Guest, dir: { readonly x: number; readonly z: number }, dt: number): Guest {
	const strength = Math.min(1, Math.hypot(dir.x, dir.z));
	if (strength === 0) return guest;
	if (isSeated(guest)) return getUp(guest, null);
	if (guest.mode === 'standingUp') return guest;
	const heading = Math.atan2(dir.x, dir.z);
	const d = (guest.ground.pace.speed * strength * dt) / Math.hypot(dir.x, dir.z);
	const moved = slide(guest, dir.x * d, dir.z * d);
	return { ...moved, facing: turnTowards(guest.facing, heading, TURN_SPEED * dt) };
}

/** The angle from a to b, wrapped to −π..π. */
export function angleBetween(a: number, b: number): number {
	return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}

function turnTowards(facing: number, target: number, maxTurn: number): number {
	const d = angleBetween(facing, target);
	return Math.abs(d) <= maxTurn ? target : facing + Math.sign(d) * maxTurn;
}

const ease = (t: number): number => t * t * (3 - 2 * t);

function lerpAngle(a: number, b: number, t: number): number {
	return a + angleBetween(a, b) * t;
}

/** Position and facing between the floor spot and the seat, k = 0 on the floor, 1 on the seat. */
function between(guest: Guest, seat: Seat, k: number): Guest {
	const e = ease(k);
	return {
		...guest,
		x: guest.from.x + (seat.x - guest.from.x) * e,
		z: guest.from.z + (seat.z - guest.from.z) * e,
		facing: lerpAngle(guest.from.facing, seat.facing, Math.min(1, e * 1.5)),
	};
}

function walk(guest: Guest, dt: number, reduced: boolean): Guest {
	let { x, z, facing } = guest;
	let left = guest.ground.pace.speed * dt;
	const path = [...guest.path];
	let heading = facing;
	while (left > 0 && path.length > 0) {
		const next = path[0];
		const dx = next.x - x;
		const dz = next.z - z;
		const d = Math.hypot(dx, dz);
		if (d > 1e-6) heading = Math.atan2(dx, dz);
		if (d <= left) {
			x = next.x;
			z = next.z;
			left -= d;
			path.shift();
		} else {
			x += (dx / d) * left;
			z += (dz / d) * left;
			left = 0;
		}
	}
	facing = reduced ? heading : turnTowards(facing, heading, TURN_SPEED * dt);
	const walked = guest.walked + guest.ground.pace.speed * dt - left;
	if (path.length > 0) return { ...guest, x, z, facing, path, walked };
	const arrived = { ...guest, x, z, facing: heading, path, walked };
	if (!guest.seat) return { ...arrived, mode: 'standing' };
	return { ...arrived, mode: 'sittingDown', t: 0, from: { x, z, facing: heading } };
}

export function step(guest: Guest, dt: number, reduced = false): Guest {
	switch (guest.mode) {
		case 'walking':
			return walk(guest, dt, reduced);
		case 'sittingDown': {
			if (!guest.seat) return { ...guest, mode: 'standing' };
			const t = reduced ? 1 : Math.min(1, guest.t + dt / SIT_TIME);
			const g = between({ ...guest, t }, guest.seat, t);
			return t >= 1 ? { ...g, mode: 'sitting', facing: guest.seat.facing } : g;
		}
		case 'standingUp': {
			if (!guest.seat) return { ...guest, mode: 'standing' };
			const t = reduced ? 1 : Math.min(1, guest.t + dt / SIT_TIME);
			const g = between({ ...guest, t }, guest.seat, 1 - t);
			if (t < 1) return g;
			const up: Guest = { ...g, mode: 'standing', seat: null, then: null, x: guest.from.x, z: guest.from.z };
			if (!guest.then) return up;
			return guest.then.to === 'seat' ? sitDown(up, guest.then.seat) : walkTo(up, guest.then.point);
		}
		default:
			return guest;
	}
}
