// The room's part in a rally (ADR 0013): it takes the players' hits in the order they come, passes on those that can be
// true, and calls the goal when the puck goes in and nobody has hit it. Pure; run by lib/rooms/room.ts.
import { readPuck, type Live } from './live.js';
import { glide, halfOf, HALF, other, RATE, scoredOn, type Puck, type Side } from './rink.js';
import type { AirHockeyMove, AirHockeyState } from './rules.js';

/** The latest hit the room has taken. In memory only: a rally is not worth a stored row. */
export interface Flight {
	readonly rally: number;
	/** Counts the hits. */
	readonly n: number;
	readonly by: Side;
	/** When the room heard of it. */
	readonly at: number;
	readonly puck: Puck;
}

/** How long the room waits for a save it may not have heard of yet: the way to the other phone and back. */
export const GRACE_MS = 1500;
/** Nobody has hit the puck for this long: the other side gets it. */
export const IDLE_MS = 10_000;
/** How uneven the messages' pace may be. */
const SLACK_MS = 500;
/** How far from the puck's way a hit may be (metres). */
const NEAR = 0.15;
const LINE = 0.03;

const stepsIn = (ms: number): number => Math.floor((ms / 1000) * RATE);

export interface Ruling {
	readonly flight: Flight | null;
	/** What the others are told; null when it is about an earlier rally. */
	readonly live: Live | null;
	readonly call: AirHockeyMove | null;
}

/** Where the puck is after this long with nobody hitting it, and whose goal it is in. */
function after(flight: Flight, ms: number): { puck: Puck; goal: Side | null } {
	let { puck } = flight;
	for (let i = stepsIn(ms); i > 0 && scoredOn(puck) === null; i--) puck = glide(puck);
	return { puck, goal: scoredOn(puck) };
}

const inHalf = (side: Side, p: Puck): boolean => (side === 0 ? p.y <= HALF + LINE : p.y >= HALF - LINE);

/** Whether the puck can have been where the hit says, in the player's own half. */
function canHit(flight: Flight | null, state: AirHockeyState, side: Side, live: Live, hit: Puck, now: number): boolean {
	if (!inHalf(side, hit)) return false;
	if (!flight) return side === state.serve;
	const mine = flight.by === side;
	if (!mine && live.on !== flight.n) return false;
	const first = mine ? stepsIn(Math.max(0, now - flight.at - SLACK_MS)) : 0;
	const last = stepsIn(now - flight.at + SLACK_MS);
	let { puck } = flight;
	for (let i = 0; i <= last && scoredOn(puck) === null; i++) {
		// one's own hits come in bunches, so they are not held to the way of the last one
		if (i >= first && inHalf(side, puck) && (mine || Math.hypot(puck.x - hit.x, puck.y - hit.y) < NEAR))
			return true;
		puck = glide(puck);
	}
	return false;
}

export function referee(before: Flight | null, state: AirHockeyState, side: Side, live: Live, now: number): Ruling {
	if (live.rally !== state.rally) return { flight: before, live: null, call: null };
	const flight = before?.rally === state.rally ? before : null;
	const told = { ...live, puck: null };
	if (flight) {
		const { goal } = after(flight, now - flight.at - GRACE_MS);
		if (goal !== null) return { flight: null, live: told, call: { do: 'goal', on: goal } };
	}
	if (live.goal && flight && (flight.by === side || live.on === flight.n))
		return { flight: null, live: told, call: { do: 'goal', on: side } };
	const hit = live.puck && readPuck(live.puck);
	if (hit && canHit(flight, state, side, live, hit, now)) {
		const n = (flight?.n ?? live.on) + 1;
		return { flight: { rally: state.rally, n, by: side, at: now, puck: hit }, live, call: null };
	}
	if (flight && now - flight.at >= IDLE_MS)
		return {
			flight: null,
			live: told,
			call: { do: 'drop', to: other(halfOf(after(flight, now - flight.at).puck)) },
		};
	return { flight, live: told, call: null };
}
