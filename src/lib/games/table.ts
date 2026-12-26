// The life of a game at a table, the same for every game (ADR 0011): open, proposed, playing, over. Pure; guests are
// the room's numbers for them. A table's state is one stored row while it is not open (src/rooms/room-object.ts).
import { SHUFFLEBOARD, type ShotEvent, type State } from './shuffleboard/rules.js';
import type { Shot } from './shuffleboard/board.js';

export type BoardTable =
	| { readonly phase: 'open' }
	/** Someone wants to play; the others at the table can join. */
	| { readonly phase: 'proposed'; readonly joined: readonly number[] }
	| {
			readonly phase: 'playing' | 'over';
			/** The guest behind each player's number. */
			readonly players: readonly number[];
			readonly state: State;
			/** When the turn began. */
			readonly since: number;
	  };
export const OPEN: BoardTable = { phase: 'open' };

export const BOARD_ACTS = ['propose', 'join', 'quit', 'start', 'again', 'sitOut'] as const;
export type BoardAct = (typeof BOARD_ACTS)[number];

/** After this long on someone's turn the others may let it sit out. */
export const QUIET_MS = 3 * 60_000;
const rules = SHUFFLEBOARD;
export const MIN_PLAYERS = rules.min;
export const MAX_PLAYERS = rules.max;

const begin = (players: readonly number[], now: number): BoardTable => ({
	phase: 'playing',
	players,
	state: rules.setup(players.length),
	since: now,
});

/** After a change to a running game: a new turn starts its clock, and a game nobody can go on with is over. */
function settle(table: Extract<BoardTable, { phase: 'playing' | 'over' }>, state: State, now: number): BoardTable {
	const turn = rules.turn(state);
	const same = turn === rules.turn(table.state);
	return { ...table, state, phase: turn === null ? 'over' : 'playing', since: same ? table.since : now };
}

/** The guest whose turn it is. */
export function onTurn(table: BoardTable): number | null {
	if (table.phase !== 'playing') return null;
	const turn = rules.turn(table.state);
	return turn === null ? null : table.players[turn];
}

/** Whether the guest is in the running game, or has joined the one proposed. */
export function isIn(table: BoardTable, guest: number): boolean {
	if (table.phase === 'open') return false;
	if (table.phase === 'proposed') return table.joined.includes(guest);
	const player = table.players.indexOf(guest);
	return player >= 0 && rules.plays(table.state, player);
}

/** A guest at the table chooses something; null when it cannot be done now. `there` are the guests at the table. */
export function choose(
	table: BoardTable,
	guest: number,
	act: BoardAct,
	there: readonly number[],
	now: number,
): BoardTable | null {
	switch (act) {
		case 'propose':
			return table.phase === 'open' || table.phase === 'over' ? { phase: 'proposed', joined: [guest] } : null;
		case 'join':
			if (table.phase !== 'proposed' || table.joined.includes(guest) || table.joined.length >= rules.max)
				return null;
			return { ...table, joined: [...table.joined, guest] };
		case 'quit':
			return table.phase === 'proposed' && table.joined.includes(guest) ? left(table, guest, now) : null;
		case 'start':
			// the one who proposed it, or the next in line if that one has gone
			if (table.phase !== 'proposed' || table.joined[0] !== guest || table.joined.length < rules.min) return null;
			return begin(table.joined, now);
		case 'again': {
			if (table.phase !== 'over' || !table.players.includes(guest)) return null;
			const still = table.players.filter((p) => there.includes(p));
			// whoever began last time begins last
			return still.length >= rules.min
				? begin([...still.slice(1), still[0]], now)
				: { phase: 'proposed', joined: [guest] };
		}
		case 'sitOut': {
			const quiet = onTurn(table);
			if (table.phase !== 'playing' || quiet === null || quiet === guest || !isIn(table, guest)) return null;
			return now - table.since >= QUIET_MS ? left(table, quiet, now) : null;
		}
	}
}

/** A player makes its move; null when it is not its turn or the move is not allowed. */
export function play(
	table: BoardTable,
	guest: number,
	move: Shot,
	now: number,
): { table: BoardTable; event: ShotEvent } | null {
	if (table.phase !== 'playing') return null;
	const player = table.players.indexOf(guest);
	if (!rules.legal(table.state, player, move)) return null;
	const { state, event } = rules.apply(table.state, player, move);
	return { table: { ...table, state, phase: rules.turn(state) === null ? 'over' : 'playing', since: now }, event };
}

/** A guest got up from the table, or its place was let go. */
export function left(table: BoardTable, guest: number, now: number): BoardTable {
	if (table.phase === 'proposed') {
		const joined = table.joined.filter((g) => g !== guest);
		return joined.length === table.joined.length ? table : joined.length > 0 ? { ...table, joined } : OPEN;
	}
	if (table.phase !== 'playing' || !isIn(table, guest)) return table;
	return settle(table, rules.leave(table.state, table.players.indexOf(guest)), now);
}
