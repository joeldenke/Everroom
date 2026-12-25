// The shuffleboard and its pucks: one deterministic simulation (ADR 0012), run by the room to decide a shot and by
// every guest to see it. Only + − × ÷ and Math.sqrt inside a step, and no clock, so it ends the same everywhere.
// The board lies along y from the players' end (0) to the far end (`l`); x is across it, 0 in the middle. Metres.

export const BOARD = {
	w: 0.62,
	l: 3.6,
	/** Where the pucks are let go. */
	start: 0.3,
	/** A puck resting before `one` is taken off; from there it is worth 1, then 2, then 3. */
	one: 1.3,
	two: 2.3,
	three: 3.05,
} as const;
/** A puck's radius. */
export const PUCK = 0.055;

export interface Puck {
	readonly side: number;
	readonly x: number;
	readonly y: number;
}

/** Whole numbers, so every browser and the room start from exactly the same shot. */
export interface Shot {
	/** Where across the board it starts, −100 (left edge) to 100. */
	readonly at: number;
	/** How far it leans per 1000 ahead: positive is to the right. */
	readonly dir: number;
	/** 1 to 1000: how far it would glide on an empty board. */
	readonly power: number;
}
export const MAX_DIR = 160;
export const MAX_POWER = 1000;

/** Steps a second, and how many of them make one picture. */
const RATE = 240;
const STEPS = 4;
export const FRAMES_PER_SECOND = RATE / STEPS;
/** Metres per second the pucks lose each second. */
const DRAG = 0.95;
/** How much of a hit is passed on. */
const BOUNCE = 0.92;
/** How far full power glides: off the far end. */
const REACH = 3.75;
/** A shot is over by then, whatever happens. */
const LONGEST = 20 * RATE;
/** The gutter round the board: how deep a puck falls. */
const GUTTER = 0.075;
const GRAVITY = 9.8;

interface Gliding {
	readonly side: number;
	x: number;
	y: number;
	vx: number;
	vy: number;
	/** Steps since it went over the edge, or null while it is on the board. */
	fell: number | null;
}

const whole = (v: unknown, lo: number, hi: number): v is number =>
	typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
export const isShot = (s: { at?: unknown; dir?: unknown; power?: unknown }): s is Shot =>
	whole(s.at, -100, 100) && whole(s.dir, -MAX_DIR, MAX_DIR) && whole(s.power, 1, MAX_POWER);

/** Where a puck stands before it is shot. */
export const startOf = (side: number, at: number): Puck => ({
	side,
	x: (at / 100) * (BOARD.w / 2 - PUCK),
	y: BOARD.start,
});

function letGo(pucks: readonly Puck[], side: number, shot: Shot): Gliding[] {
	const speed = Math.sqrt((2 * DRAG * REACH * shot.power) / MAX_POWER);
	const long = Math.sqrt(shot.dir * shot.dir + 1_000_000);
	return [
		...pucks.map((p): Gliding => ({ ...p, vx: 0, vy: 0, fell: null })),
		{ ...startOf(side, shot.at), vx: (speed * shot.dir) / long, vy: (speed * 1000) / long, fell: null },
	];
}

/** One step; false once everything rests. */
function step(pucks: readonly Gliding[]): boolean {
	const dt = 1 / RATE;
	let moving = false;
	for (const p of pucks) {
		if (p.fell !== null) {
			p.fell++;
			p.x += p.vx * dt * 0.4;
			p.y += p.vy * dt * 0.4;
			const deep = p.fell * dt;
			if (GRAVITY * deep * deep < 2 * GUTTER) moving = true;
			else {
				p.vx = 0;
				p.vy = 0;
			}
			continue;
		}
		const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
		if (speed <= DRAG * dt) {
			p.vx = 0;
			p.vy = 0;
			continue;
		}
		moving = true;
		const k = (speed - DRAG * dt) / speed;
		p.vx *= k;
		p.vy *= k;
		p.x += p.vx * dt;
		p.y += p.vy * dt;
		if (p.x < -BOARD.w / 2 || p.x > BOARD.w / 2 || p.y > BOARD.l || p.y < 0) p.fell = 0;
	}
	for (let i = 0; i < pucks.length; i++) for (let j = i + 1; j < pucks.length; j++) hit(pucks[i], pucks[j]);
	return moving;
}

/** Two pucks of the same weight meet: along the line between them they trade speed. */
function hit(a: Gliding, b: Gliding): void {
	if (a.fell !== null || b.fell !== null) return;
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const d2 = dx * dx + dy * dy;
	if (d2 >= 4 * PUCK * PUCK || d2 === 0) return;
	const d = Math.sqrt(d2);
	const nx = dx / d;
	const ny = dy / d;
	const apart = (2 * PUCK - d) / 2;
	a.x -= nx * apart;
	a.y -= ny * apart;
	b.x += nx * apart;
	b.y += ny * apart;
	const towards = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
	if (towards <= 0) return;
	const push = (towards * (1 + BOUNCE)) / 2;
	a.vx -= push * nx;
	a.vy -= push * ny;
	b.vx += push * nx;
	b.vy += push * ny;
}

/** A tenth of a millimetre: short to send, and the same number everywhere. */
const round = (v: number): number => Math.round(v * 10_000) / 10_000;
const resting = (pucks: readonly Gliding[]): Puck[] =>
	pucks
		.filter((p) => p.fell === null && p.y >= BOARD.one)
		.map((p) => ({ side: p.side, x: round(p.x), y: round(p.y) }));

/** How a shot ends: the pucks left on the board. */
export function shoot(pucks: readonly Puck[], side: number, shot: Shot): Puck[] {
	const all = letGo(pucks, side, shot);
	for (let i = 0; i < LONGEST && step(all); i++);
	return resting(all);
}

/** A puck as it is drawn: `drop` is how far under the board's top it has fallen. */
export interface DrawnPuck extends Puck {
	readonly drop: number;
}

/** The same shot as pictures, FRAMES_PER_SECOND of them a second. */
export function film(pucks: readonly Puck[], side: number, shot: Shot): DrawnPuck[][] {
	const all = letGo(pucks, side, shot);
	const frames: DrawnPuck[][] = [];
	for (let i = 0; i < LONGEST; i++) {
		const moving = step(all);
		if (i % STEPS === 0 || !moving)
			frames.push(
				all.map((p) => {
					const t = (p.fell ?? 0) / RATE;
					return { side: p.side, x: p.x, y: p.y, drop: Math.min(GUTTER, (GRAVITY * t * t) / 2) };
				}),
			);
		if (!moving) break;
	}
	return frames;
}

/** What a resting puck is worth. */
export function worth(p: Puck): number {
	return p.y >= BOARD.three ? 3 : p.y >= BOARD.two ? 2 : p.y >= BOARD.one ? 1 : 0;
}
