// Air hockey between two: first to seven (spec, *Air hockey*). The rules know only goals and who has the puck; the rally
// itself is played on the phones (duel.ts) and judged by the room (referee.ts). Guests send no moves: the calls below are
// the room's own.
import type { Game, Outcome, Step } from '../game.js';
import { isCount, isId, isRaw } from '../read.js';
import { other, type Side } from './rink.js';

export const GOALS = 7;

export interface AirHockeyState {
	/** Side 0 and side 1. */
	readonly players: readonly [number, number];
	readonly points: readonly [number, number];
	/** Who begins with the puck. */
	readonly serve: Side;
	/** Counts how often the puck has been laid out. */
	readonly rally: number;
	/** The one who got up in the middle. */
	readonly left: number | null;
}
export type AirHockeyView = Omit<AirHockeyState, 'left'>;

export type AirHockeyMove =
	/** The puck went into this side's goal. */
	| { readonly do: 'goal'; readonly on: Side }
	/** The puck is laid out for this side, without a goal. */
	| { readonly do: 'drop'; readonly to: Side };

export type AirHockeyEvent =
	| { readonly e: 'goal'; readonly id: number; readonly points: readonly [number, number] }
	/** The puck lay too long: it goes to this guest. */
	| { readonly e: 'drop' | 'left'; readonly id: number };

const over = (s: AirHockeyState): boolean => s.left !== null || s.points.some((p) => p >= GOALS);

function apply(s: AirHockeyState, _player: number, move: AirHockeyMove): Step<AirHockeyState, AirHockeyEvent> {
	const rally = s.rally + 1;
	if (move.do === 'drop')
		return { state: { ...s, rally, serve: move.to }, events: [{ e: 'drop', id: s.players[move.to] }] };
	const by = other(move.on);
	const points = [s.points[0] + (by === 0 ? 1 : 0), s.points[1] + (by === 1 ? 1 : 0)] as const;
	return { state: { ...s, rally, points, serve: move.on }, events: [{ e: 'goal', id: s.players[by], points }] };
}

function outcome(s: AirHockeyState): Outcome | null {
	if (!over(s)) return null;
	if (s.left !== null) return { order: [], last: null };
	const [a, b] = s.players;
	const [p, q] = s.points;
	return p > q ? { order: [a], last: b, points: [p, q] } : { order: [b], last: a, points: [q, p] };
}

const isSide = (x: unknown): x is Side => x === 0 || x === 1;
const isPair = (x: unknown, is: (v: unknown) => v is number): x is [number, number] =>
	Array.isArray(x) && x.length === 2 && x.every(is);

function parseView(x: unknown): AirHockeyView | null {
	if (!isRaw(x) || !isPair(x.players, isId) || !isPair(x.points, isCount)) return null;
	const { players, points, serve, rally } = x;
	return isSide(serve) && isCount(rally) ? { players, points, serve, rally } : null;
}

function parseEvent(x: unknown): AirHockeyEvent | null {
	if (!isRaw(x) || !isId(x.id)) return null;
	const { e, id, points } = x;
	if (e === 'goal') return isPair(points, isCount) ? { e, id, points } : null;
	return e === 'drop' || e === 'left' ? { e, id } : null;
}

export const airhockey: Game<AirHockeyState, AirHockeyMove, AirHockeyView, AirHockeyEvent> = {
	players: { min: 2, max: 2 },
	setup: (players, random) => ({
		players: [players[0], players[1]],
		points: [0, 0],
		serve: random() < 0.5 ? 0 : 1,
		rally: 1,
		left: null,
	}),
	legal: (state, _player, move) => !over(state) && ['goal', 'drop'].includes(move.do),
	apply,
	leave: (state, player) => ({ state: { ...state, left: player }, events: [{ e: 'left', id: player }] }),
	// whoever lost its connection finds the puck waiting when it is back
	away: (state, player) => ({ ...state, rally: state.rally + 1, serve: player === state.players[0] ? 0 : 1 }),
	waiting: () => [],
	view: ({ players, points, serve, rally }) => ({ players, points, serve, rally }),
	outcome,
	parseMove: () => null,
	parseView,
	parseEvent,
};
