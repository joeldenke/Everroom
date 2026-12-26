// What happens at a table with a game (ADR 0011, spec *Games*): someone proposes, others join, it is played, it is
// over, one more? The same for every game. Pure: `room.ts` says who sits where, and every change is a new record.
import {
	airhockey,
	type AirHockeyEvent,
	type AirHockeyMove,
	type AirHockeyState,
	type AirHockeyView,
} from '../games/airhockey/rules.js';
import type { Game, Outcome, Random } from '../games/game.js';
import {
	vandtia,
	type VandtiaEvent,
	type VandtiaMove,
	type VandtiaState,
	type VandtiaView,
} from '../games/vandtia/rules.js';
import { isId, isRaw } from '../games/read.js';

export const GAMES = { vandtia, airhockey } as const;
export type GameName = keyof typeof GAMES;
export const isGameName = (x: unknown): x is GameName => typeof x === 'string' && Object.hasOwn(GAMES, x);
export type GameState = VandtiaState | AirHockeyState;
export type GameMove = VandtiaMove | AirHockeyMove;
/** What each game shows and tells. */
export interface Shown {
	readonly vandtia: { readonly view: VandtiaView; readonly event: VandtiaEvent };
	readonly airhockey: { readonly view: AirHockeyView; readonly event: AirHockeyEvent };
}
export type GameView = Shown[GameName]['view'];
export type GameEvent = Shown[GameName]['event'];

/** A game's rules for the code here, which never looks inside: a table's state is always its own game's. */
export const rulesOf = (name: GameName): Game<GameState, GameMove, GameView, GameEvent> => GAMES[name];

/** A player who keeps the others waiting this long may be asked to sit out. */
export const QUIET_MS = 3 * 60_000;

/** What a seated guest asks of its table. */
export type Ask =
	| { readonly do: 'propose'; readonly game: GameName }
	| { readonly do: 'join' }
	/** Out of the proposal, or out of the game: a watcher from now on. */
	| { readonly do: 'leave' }
	| { readonly do: 'start' }
	| { readonly do: 'move'; readonly move: GameMove }
	| { readonly do: 'sitOut'; readonly id: number }
	| { readonly do: 'again' };

export type Stage =
	| { readonly at: 'proposed' }
	| { readonly at: 'playing'; readonly state: GameState }
	/** The cards are forgotten at once; only who went out is kept, until the table empties. */
	| { readonly at: 'over'; readonly outcome: Outcome };

/** A table with a game on it. Stored while it lasts, so that a sleeping room keeps the game. */
export interface Table {
	readonly game: GameName;
	/** Counts changes, so a browser that gets the same view twice tells its events once. */
	readonly version: number;
	/** Who may start it. */
	readonly by: number;
	readonly players: readonly number[];
	/** When the latest change was made: how long the others have waited. */
	readonly since: number;
	readonly stage: Stage;
	readonly events: readonly GameEvent[];
}

const changed = (t: Table, now: number, change: Partial<Table>): Table => ({
	...t,
	events: [],
	...change,
	version: t.version + 1,
	since: now,
});

function step(t: Table, now: number, next: { state: GameState; events: readonly GameEvent[] }): Table {
	const outcome = rulesOf(t.game).outcome(next.state);
	return changed(t, now, {
		stage: outcome ? { at: 'over', outcome } : { at: 'playing', state: next.state },
		events: next.events,
	});
}

/** Answers a guest at the table. `present` are the guests there now. The same table back means: not allowed. */
export function ask(
	table: Table | undefined,
	id: number,
	what: Ask,
	present: readonly number[],
	now: number,
	random: Random,
): Table | undefined {
	if (what.do === 'propose') {
		if (table && table.stage.at !== 'over') return table;
		return {
			game: what.game,
			version: (table?.version ?? 0) + 1,
			by: id,
			players: [id],
			since: now,
			stage: { at: 'proposed' },
			events: [],
		};
	}
	if (!table) return undefined;
	const { stage } = table;
	const game = rulesOf(table.game);
	const plays = table.players.includes(id);
	switch (what.do) {
		case 'join':
			if (stage.at !== 'proposed' || plays || table.players.length >= game.players.max) return table;
			return changed(table, now, { players: [...table.players, id] });
		case 'leave':
			return leaveTable(table, id, now);
		case 'start': {
			// those who are seated and connected, in the order they sit
			const players = present.filter((p) => table.players.includes(p));
			if (stage.at !== 'proposed' || table.by !== id || players.length < game.players.min) return table;
			return changed(table, now, { players, stage: { at: 'playing', state: game.setup(players, random) } });
		}
		case 'move':
			return played(table, id, what.move, now, random);
		case 'sitOut':
			if (stage.at !== 'playing' || !plays || what.id === id || now - table.since < QUIET_MS) return table;
			return game.waiting(stage.state).includes(what.id) ? leaveTable(table, what.id, now) : table;
		case 'again':
			if (stage.at !== 'over' || !plays) return table;
			return changed(table, now, { by: id, stage: { at: 'proposed' } });
	}
}

/** A move is made, by a guest or by the room itself (air hockey's referee). The same table back means: not allowed. */
export function played(table: Table, id: number, move: GameMove, now: number, random: Random): Table {
	const { stage } = table;
	const game = rulesOf(table.game);
	if (stage.at !== 'playing' || !game.legal(stage.state, id, move)) return table;
	return step(table, now, game.apply(stage.state, id, move, random));
}

/** A player's connection broke; its chair is kept for a while. */
export function awayFrom(table: Table, id: number, now: number): Table {
	const { stage } = table;
	const game = rulesOf(table.game);
	if (stage.at !== 'playing' || !table.players.includes(id) || !game.away) return table;
	return changed(table, now, { stage: { at: 'playing', state: game.away(stage.state, id) } });
}

/** A player gets up, is gone too long or wants out. Nothing is left of a proposal without anyone in it. */
export function leaveTable(table: Table, id: number, now: number): Table | undefined {
	if (!table.players.includes(id)) return table;
	const players = table.players.filter((p) => p !== id);
	if (table.stage.at === 'playing') {
		const left = rulesOf(table.game).leave(table.stage.state, id);
		return { ...step(table, now, left), players };
	}
	if (table.stage.at === 'over') return changed(table, now, { players });
	if (players.length === 0) return undefined;
	return changed(table, now, { players, by: table.by === id ? players[0] : table.by });
}

export const waitingAt = (t: Table): readonly number[] =>
	t.stage.at === 'playing' ? rulesOf(t.game).waiting(t.stage.state) : [];

const ALONE = ['join', 'leave', 'start', 'again'] as const;

export function parseAsk(x: unknown): Ask | null {
	if (!isRaw(x)) return null;
	const alone = ALONE.find((a) => a === x.do);
	if (alone) return { do: alone };
	switch (x.do) {
		case 'propose':
			return isGameName(x.game) ? { do: 'propose', game: x.game } : null;
		case 'sitOut':
			return isId(x.id) ? { do: 'sitOut', id: x.id } : null;
		case 'move': {
			// the one game whose moves guests send this way; with more, the move says which game it is for
			const move = vandtia.parseMove(x.move);
			return move && { do: 'move', move };
		}
		default:
			return null;
	}
}
