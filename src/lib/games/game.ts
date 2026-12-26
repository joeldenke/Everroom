// What every game at a table implements (ADR 0011). A game is pure rules: it knows nothing of sockets, three.js or
// Svelte. Players are the guests' numbers in the room. The room alone holds the state; a guest gets only its view.

/** An even random number in [0, 1). In the room it comes from `crypto`, so nobody can work out the deck. */
export type Random = () => number;

export interface Outcome {
	/** Those who finished, first to last. */
	readonly order: readonly number[];
	/** Who was left when the others had finished; null when the game ended because too few stayed. */
	readonly last: number | null;
	/** How it stood, first to last, in games with points. */
	readonly points?: readonly number[];
}

export interface Step<State, Event> {
	readonly state: State;
	/** What happened, for everyone at the table: never anything hidden. */
	readonly events: readonly Event[];
}

export interface Game<State, Move, View, Event> {
	readonly players: { readonly min: number; readonly max: number };
	setup(players: readonly number[], random: Random): State;
	legal(state: State, player: number, move: Move): boolean;
	/** Call only with a legal move. */
	apply(state: State, player: number, move: Move, random: Random): Step<State, Event>;
	leave(state: State, player: number): Step<State, Event>;
	/** A player's connection broke and its chair is kept: for a game that cannot simply wait where it is. */
	away?(state: State, player: number): State;
	/** Whom the game waits for. */
	waiting(state: State): readonly number[];
	/** What a player, or a watcher (null), may see. */
	view(state: State, player: number | null): View;
	/** Null while the game goes on. */
	outcome(state: State): Outcome | null;
	parseMove(x: unknown): Move | null;
	parseView(x: unknown): View | null;
	parseEvent(x: unknown): Event | null;
}
