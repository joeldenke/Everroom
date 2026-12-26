import { describe, expect, it } from 'vitest';
import type { Live, WirePuck } from './live.js';
import { GRACE_MS, IDLE_MS, referee, type Flight } from './referee.js';
import { airhockey, GOALS, type AirHockeyState } from './rules.js';

const state: AirHockeyState = { ...airhockey.setup([7, 8], () => 0), rally: 3 };
const live = (extra: Partial<Live> = {}): Live => ({
	rally: 3,
	k: 1,
	saw: 0,
	held: 0,
	at: [0, 250],
	on: 0,
	puck: null,
	goal: false,
	...extra,
});
const hit = (puck: WirePuck, on = 0): Live => live({ puck, on });
/** Side 0 has shot the puck straight at side 1's goal, at 1000 ms. */
const shot = (): Flight => {
	const { flight } = referee(null, state, 0, hit([0, 520, 0, 2000]), 1000);
	if (!flight) throw new Error('not taken');
	return flight;
};

describe('the referee', () => {
	it('takes the first hit from the side that has the puck, and passes it on', () => {
		const said = hit([0, 520, 0, 2000]);
		expect(referee(null, state, 0, said, 0)).toMatchObject({ flight: { by: 0, n: 1 }, live: said, call: null });
		expect(referee(null, state, 1, hit([0, 1400, 0, -2000]), 0)).toMatchObject({
			flight: null,
			live: { puck: null },
		});
	});

	it('takes a save on the puck’s way, but not one beside it, too early or to an older hit', () => {
		const f = shot();
		const save: WirePuck = [10, 1500, 0, -1500];
		expect(referee(f, state, 1, hit(save, 1), 1600).flight).toMatchObject({ by: 1, n: 2 });
		expect(referee(f, state, 1, hit([400, 1500, 0, -1500], 1), 1600).flight).toBe(f);
		expect(referee(f, state, 1, hit(save, 0), 1600).flight).toBe(f);
		const slow = { ...f, puck: { ...f.puck, vy: 0.3 } };
		expect(referee(slow, state, 1, hit(save, 1), 1100).flight).toBe(slow);
	});

	it('takes no hit in the other half, nor a second one once the puck has gone', () => {
		const f = shot();
		expect(referee(f, state, 0, hit([0, 1500, 0, -2000]), 1600).flight).toBe(f);
		expect(referee(f, state, 0, hit([0, 530, 0, -2000]), 1100).flight).toMatchObject({ by: 0, n: 2 });
		expect(referee(f, state, 0, hit([0, 530, 0, -2000]), 1900).flight).toBe(f);
	});

	it('calls a goal nobody saved, whoever speaks next, once a save would have been heard of', () => {
		const f = shot();
		expect(referee(f, state, 0, live(), 1000 + GRACE_MS).call).toBeNull();
		for (const side of [0, 1] as const)
			expect(referee(f, state, side, live(), 2200 + GRACE_MS)).toMatchObject({
				flight: null,
				call: { do: 'goal', on: 1 },
			});
	});

	it('believes a guest who says the puck went into its own goal, unless it has missed a hit', () => {
		const f = shot();
		expect(referee(f, state, 1, live({ goal: true, on: 1 }), 1700).call).toEqual({ do: 'goal', on: 1 });
		expect(referee(f, state, 1, live({ goal: true, on: 0 }), 1700).call).toBeNull();
	});

	it('gives the puck to the other side when it has lain too long', () => {
		const f = { ...shot(), puck: { x: 0, y: 0.6, vx: 0.1, vy: 0 } };
		expect(referee(f, state, 1, live(), 1000 + IDLE_MS - 1).call).toBeNull();
		expect(referee(f, state, 1, live(), 1000 + IDLE_MS).call).toEqual({ do: 'drop', to: 1 });
	});

	it('hears nothing about an earlier rally', () => {
		expect(referee(null, state, 0, live({ rally: 2, goal: true }), 0)).toEqual({
			flight: null,
			live: null,
			call: null,
		});
	});
});

describe('air hockey', () => {
	const goal = (s: AirHockeyState, on: 0 | 1) => airhockey.apply(s, 7, { do: 'goal', on }, () => 0).state;
	it('gives the puck to the side that let it in, and ends at seven', () => {
		let s = goal(state, 1);
		expect(s).toMatchObject({ points: [1, 0], serve: 1, rally: 4 });
		s = goal(s, 0);
		for (let i = 1; i < GOALS; i++) s = goal(s, 1);
		expect(airhockey.outcome(s)).toEqual({ order: [7], last: 8, points: [7, 1] });
		expect(airhockey.legal(s, 7, { do: 'goal', on: 1 })).toBe(false);
	});
	it('ends without a winner when someone leaves', () => {
		expect(airhockey.outcome(airhockey.leave(goal(state, 1), 8).state)).toEqual({ order: [], last: null });
	});
	it('takes no moves from guests', () => {
		expect(airhockey.parseMove({ do: 'goal', on: 1 })).toBeNull();
	});
});
