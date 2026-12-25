// Everroom's shuffleboard (spec, *Shuffleboard*): two or three guests each for themselves, or four as two pairs. The
// sides take turns with four pucks each; when all are shot, every puck still on the board counts. Three rounds.
import type { Rules } from '../boardgame.js';
import { isShot, shoot, worth, type Puck, type Shot } from './board.js';

export const ROUNDS = 3;
export const PUCKS_EACH = 4;

export interface State {
	/** The players of each side, by number; a side nobody is left in is empty. */
	readonly sides: readonly (readonly number[])[];
	/** Pucks each side has left this round. */
	readonly left: readonly number[];
	/** 1 to ROUNDS. */
	readonly round: number;
	/** The side whose turn it is, or null when the game is over. */
	readonly turn: number | null;
	readonly pucks: readonly Puck[];
	/** Points from the rounds that are done. */
	readonly points: readonly number[];
}

export interface ShotEvent {
	readonly player: number;
	readonly side: number;
	readonly shot: Shot;
	/** The board before the shot and after it. */
	readonly before: readonly Puck[];
	readonly rest: readonly Puck[];
	/** What each side got, when the shot ended a round. */
	readonly scored: readonly number[] | null;
}

/** What each side's pucks on the board are worth. */
export function scoreOf(pucks: readonly Puck[], sides: number): number[] {
	const points = Array.from({ length: sides }, () => 0);
	for (const p of pucks) points[p.side] += worth(p);
	return points;
}

/** The next side after `side` with pucks left, or null. */
function nextSide(left: readonly number[], side: number): number | null {
	for (let i = 1; i <= left.length; i++) {
		const s = (side + i) % left.length;
		if (left[s] > 0) return s;
	}
	return null;
}

const inPlay = (s: State): number => s.sides.filter((side) => side.length > 0).length;

/** Moves on once a shot is done or a side has left: the next side, the next round or the end. */
function onward(s: State, from: number): { state: State; scored: number[] | null } {
	if (inPlay(s) < 2) return { state: { ...s, turn: null }, scored: null };
	const turn = nextSide(s.left, from);
	if (turn !== null) return { state: { ...s, turn }, scored: null };
	const scored = scoreOf(s.pucks, s.sides.length);
	const points = s.points.map((p, i) => p + scored[i]);
	if (s.round >= ROUNDS) return { state: { ...s, points, turn: null }, scored };
	const left = s.sides.map((side) => (side.length > 0 ? PUCKS_EACH : 0));
	// another side begins each round
	const first = nextSide(left, (s.round - 1) % left.length);
	return { state: { ...s, points, left, pucks: [], round: s.round + 1, turn: first }, scored };
}

/** Whose turn it is within a side: a pair takes every other puck. */
function shooter(s: State): number | null {
	if (s.turn === null) return null;
	const side = s.sides[s.turn];
	return side[(PUCKS_EACH - s.left[s.turn]) % side.length];
}

export const SHUFFLEBOARD: Rules<State, Shot, ShotEvent> = {
	min: 2,
	max: 4,
	setup(players) {
		const sides =
			players === 4
				? [
						[0, 2],
						[1, 3],
					]
				: Array.from({ length: players }, (_, i) => [i]);
		return {
			sides,
			left: sides.map(() => PUCKS_EACH),
			round: 1,
			turn: 0,
			pucks: [],
			points: sides.map(() => 0),
		};
	},
	turn: shooter,
	plays: (s, player) => s.sides.some((side) => side.includes(player)),
	legal: (s, player, shot) => shooter(s) === player && isShot(shot),
	apply(s, player, shot) {
		const side = s.turn ?? 0;
		const rest = shoot(s.pucks, side, shot);
		const left = s.left.map((n, i) => (i === side ? n - 1 : n));
		const { state, scored } = onward({ ...s, pucks: rest, left }, side);
		return { state, event: { player, side, shot, before: s.pucks, rest, scored } };
	},
	leave(s, player) {
		const side = s.sides.findIndex((x) => x.includes(player));
		if (side < 0 || s.turn === null) return s;
		const sides = s.sides.map((x) => x.filter((p) => p !== player));
		if (sides[side].length > 0) return { ...s, sides };
		// the side is empty: its pucks leave the board with it
		const next: State = {
			...s,
			sides,
			left: s.left.map((n, i) => (i === side ? 0 : n)),
			pucks: s.pucks.filter((p) => p.side !== side),
		};
		return s.turn === side || inPlay(next) < 2 ? onward(next, side).state : next;
	},
};

/** The sides that won: more than one when they are equal, none when too few were left to finish. */
export function winners(s: State): number[] {
	if (s.turn !== null || inPlay(s) < 2) return [];
	const best = Math.max(...s.points.filter((_, i) => s.sides[i].length > 0));
	return s.points.flatMap((p, i) => (p === best && s.sides[i].length > 0 ? [i] : []));
}
