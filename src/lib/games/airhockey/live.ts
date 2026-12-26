// What an air hockey player's phone tells while a rally goes on (ADR 0013), a few times a second: where its mallet is,
// and the puck as it left the mallet. Whole millimetres, so everyone goes on from exactly the same spot.
import { isCount, isRaw } from '../read.js';
import { FASTEST, RINK, type Point, type Puck } from './rink.js';

export type WirePuck = readonly [x: number, y: number, vx: number, vy: number];

export interface Live {
	/** Which rally it is about; anything about an earlier one is too late. */
	readonly rally: number;
	/** The sender's count of what it has told, the latest count it has heard from the other, and for how many
	 * milliseconds it has had it: from these each phone works out how long the way there and back is. */
	readonly k: number;
	readonly saw: number;
	readonly held: number;
	/** The mallet. */
	readonly at: readonly [x: number, y: number];
	/** The latest hit the sender has heard of. */
	readonly on: number;
	/** The puck as it left the mallet, when the sender has just hit it. */
	readonly puck: WirePuck | null;
	/** The puck went into the sender's own goal. */
	readonly goal: boolean;
}

const mm = (v: number): number => Math.round(v * 1000);
export const wirePoint = (p: Point): [number, number] => [mm(p.x), mm(p.y)];
export const wirePuck = (p: Puck): WirePuck => [mm(p.x), mm(p.y), mm(p.vx), mm(p.vy)];
export const readPoint = ([x, y]: readonly [number, number]): Point => ({ x: x / 1000, y: y / 1000 });
export const readPuck = ([x, y, vx, vy]: WirePuck): Puck => ({
	x: x / 1000,
	y: y / 1000,
	vx: vx / 1000,
	vy: vy / 1000,
});

const isWhole = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x);
const onRink = (x: unknown, y: unknown): boolean =>
	isWhole(x) && isWhole(y) && Math.abs(x) <= RINK.w * 500 && y >= 0 && y <= RINK.l * 1000;
const isPoint = (x: unknown): x is [number, number] => Array.isArray(x) && x.length === 2 && onRink(x[0], x[1]);
const isPuck = (x: unknown): x is WirePuck =>
	Array.isArray(x) &&
	x.length === 4 &&
	x.every(isWhole) &&
	onRink(x[0], x[1]) &&
	// rounding may add a little
	Math.hypot(x[2], x[3]) <= FASTEST * 1000 + 2;

export function parseLive(x: unknown): Live | null {
	if (!isRaw(x) || !isPoint(x.at) || (x.puck !== null && !isPuck(x.puck))) return null;
	const { rally, k, saw, held, on, at, puck } = x;
	if (!isCount(rally) || !isCount(k) || !isCount(saw) || !isCount(held) || !isCount(on)) return null;
	return { rally, k, saw, held, at, on, puck, goal: x.goal === true };
}
