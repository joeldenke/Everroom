// What every game at a table is to the room (ADR 0011): pure rules that know nothing of sockets, three.js or Svelte.
// Players are numbered from 0 in the order they joined, and keep their number for the whole game.

export interface Rules<State, Move, Event> {
	readonly min: number;
	readonly max: number;
	setup(players: number): State;
	/** Whose turn it is, or null when the game is over. */
	turn(state: State): number | null;
	/** Whether the player is still in the game. */
	plays(state: State, player: number): boolean;
	legal(state: State, player: number, move: Move): boolean;
	/** The next state, and what happened, for everyone to see. Only for legal moves. */
	apply(state: State, player: number, move: Move): { readonly state: State; readonly event: Event };
	/** A player got up, or was let out. */
	leave(state: State, player: number): State;
}
