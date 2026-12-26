// The air hockey table, its puck and mallets (ADR 0013): one simulation, run by both players' phones, by those who
// watch, and by the room to call the goals. As in ADR 0012 only exactly rounded arithmetic inside a step, and no clock.
// The rink lies along y from side 0's goal (0) to side 1's (`l`); x is across it, 0 in the middle. Metres, seconds.

export const RINK = {
	w: 1,
	l: 1.9,
	/** How wide the goals are. */
	goal: 0.36,
	/** How far from its own goal a side finds the puck when it begins. */
	spot: 0.5,
} as const;
export const HALF = RINK.l / 2;
/** Radii. */
export const PUCK = 0.042;
export const MALLET = 0.062;

export const RATE = 240;
const DT = 1 / RATE;
/** The fastest the puck goes: still possible to answer on a phone. */
export const FASTEST = 2.6;
/** The air wears off slowly: the share of its speed the puck keeps each step. */
const KEEP = 1 - 0.25 / RATE;
/** Slower than this it lies still. */
const STILL = 0.02;
const WALL = 0.9;
const SPRING = 0.85;
/** How far off the middle a puck still goes into a goal. */
const MOUTH = RINK.goal / 2 - PUCK;
const EDGE = RINK.w / 2 - PUCK;

export type Side = 0 | 1;
export const other = (side: Side): Side => (side === 0 ? 1 : 0);

export interface Point {
	readonly x: number;
	readonly y: number;
}
export interface Puck extends Point {
	readonly vx: number;
	readonly vy: number;
}

/** The same spot seen from the other end. */
export const turned = (p: Point): Point => ({ x: -p.x, y: RINK.l - p.y });
/** Whose half a spot is in. */
export const halfOf = (p: Point): Side => (p.y <= HALF ? 0 : 1);
/** The puck lying still where a side begins with it. */
export const servedTo = (side: Side): Puck => ({
	x: 0,
	y: side === 0 ? RINK.spot : RINK.l - RINK.spot,
	vx: 0,
	vy: 0,
});
/** Where a side's mallet waits. */
export const guardOf = (side: Side): Point => ({ x: 0, y: side === 0 ? 0.25 : RINK.l - 0.25 });

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** The nearest a side's mallet gets to a spot: it stays in its own half. */
export function within(side: Side, p: Point): Point {
	const x = clamp(p.x, -RINK.w / 2 + MALLET, RINK.w / 2 - MALLET);
	const y = side === 0 ? clamp(p.y, MALLET, HALF - MALLET) : clamp(p.y, HALF + MALLET, RINK.l - MALLET);
	return { x, y };
}

/** One step of the puck by itself. `walled` puts up the board across the middle, for practice in side 0's half. */
export function glide(p: Puck, walled = false): Puck {
	let { vx, vy } = p;
	if (vx * vx + vy * vy < STILL * STILL) return vx === 0 && vy === 0 ? p : { ...p, vx: 0, vy: 0 };
	let x = p.x + vx * DT;
	let y = p.y + vy * DT;
	// in a goal's mouth already, or just reaching the end of the rink
	const inside = p.y < PUCK || p.y > RINK.l - PUCK;
	const side = inside ? MOUTH : EDGE;
	if (Math.abs(x) > side) {
		x = clamp(x, -side, side);
		vx = -vx * WALL;
	}
	const [near, far] = [PUCK, walled ? HALF - PUCK : RINK.l - PUCK];
	if (!inside && (y < near || y > far) && (Math.abs(x) > MOUTH || (walled && y > far))) {
		y = clamp(y, near, far);
		vy = -vy * WALL;
	}
	return { x, y, vx: vx * KEEP, vy: vy * KEEP };
}

/** The side whose goal the puck has gone into. */
export function scoredOn(p: Point): Side | null {
	return p.y < -PUCK ? 0 : p.y > RINK.l + PUCK ? 1 : null;
}

export interface Struck {
	readonly puck: Puck;
	/** The mallet gets no further than the puck: pressed against the edge, or not fast enough out of its way. */
	readonly mallet: Point;
}

/** What a mallet that moved `from` → `to` in one step does to the puck; null when it does not touch it. */
export function strike(p: Puck, from: Point, to: Point): Struck | null {
	const reach = PUCK + MALLET;
	const dx = p.x - to.x;
	const dy = p.y - to.y;
	const d2 = dx * dx + dy * dy;
	if (d2 >= reach * reach) return null;
	const d = Math.sqrt(d2);
	const nx = d > 1e-9 ? dx / d : 0;
	const ny = d > 1e-9 ? dy / d : 1;
	const along = (p.vx - (to.x - from.x) * RATE) * nx + (p.vy - (to.y - from.y) * RATE) * ny;
	const push = along < 0 ? -(1 + SPRING) * along : 0;
	const speed = slowed(p.vx + push * nx, p.vy + push * ny);
	// pushed no further than the puck can go in one step, and a hair apart, so that one touch is one hit
	const out = Math.min(reach - d + 1e-4, Math.max(1e-4, (FASTEST - (p.vx * nx + p.vy * ny)) * DT));
	const puck = {
		x: clamp(p.x + nx * out, -EDGE, EDGE),
		y: clamp(p.y + ny * out, PUCK, RINK.l - PUCK),
		...speed,
	};
	const gx = puck.x - to.x;
	const gy = puck.y - to.y;
	const gap = Math.sqrt(gx * gx + gy * gy);
	if (gap >= reach || gap < 1e-9) return { puck, mallet: to };
	const back = reach / gap;
	return { puck, mallet: { x: puck.x - gx * back, y: puck.y - gy * back } };
}

function slowed(vx: number, vy: number): { vx: number; vy: number } {
	const v = Math.sqrt(vx * vx + vy * vy);
	const k = v > FASTEST ? FASTEST / v : 1;
	return { vx: vx * k, vy: vy * k };
}

/** How much of the way to the finger a mallet goes in one step, and at most how far. */
const FOLLOW = 0.14;
const STRIDE = 5 / RATE;
/** One step of a mallet towards where its player wants it. */
export function drawn(from: Point, to: Point): Point {
	const dx = to.x - from.x;
	const dy = to.y - from.y;
	const d = Math.sqrt(dx * dx + dy * dy);
	if (d < 1e-4) return from;
	const k = Math.min(FOLLOW, STRIDE / d);
	return { x: from.x + dx * k, y: from.y + dy * k };
}
