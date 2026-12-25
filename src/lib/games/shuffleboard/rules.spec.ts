import { describe, expect, it } from 'vitest';
import type { Shot } from './board';
import { PUCKS_EACH, ROUNDS, scoreOf, SHUFFLEBOARD as G, winners, type State } from './rules';

const shot: Shot = { at: 0, dir: 0, power: 500 };
const short: Shot = { at: 0, dir: 0, power: 50 };
const next = (s: State, by: Shot = shot): State => G.apply(s, G.turn(s) ?? -1, by).state;

describe('turns', () => {
	it('goes round the sides, four pucks each', () => {
		let s = G.setup(3);
		const order: (number | null)[] = [];
		for (let i = 0; i < 6; i++) {
			order.push(G.turn(s));
			s = next(s, short);
		}
		expect(order).toEqual([0, 1, 2, 0, 1, 2]);
		expect(s.left).toEqual([2, 2, 2]);
	});

	it('lets four play as two pairs, every other puck each', () => {
		let s = G.setup(4);
		const order: (number | null)[] = [];
		for (let i = 0; i < 8; i++) {
			order.push(G.turn(s));
			s = next(s, short);
		}
		expect(order).toEqual([0, 1, 2, 3, 0, 1, 2, 3]);
	});

	it('refuses a shot out of turn', () => {
		const s = G.setup(2);
		expect(G.legal(s, 1, shot)).toBe(false);
		expect(G.legal(s, 0, shot)).toBe(true);
		expect(G.legal(s, 0, { ...shot, power: 0 })).toBe(false);
	});
});

describe('points', () => {
	it('counts what is left on the board when every puck is shot, and clears it', () => {
		let s = G.setup(2);
		for (let i = 0; i < 2 * PUCKS_EACH - 1; i++) s = next(s, i % 2 ? short : { ...shot, at: i * 25 - 75 });
		const before = scoreOf(s.pucks, 2);
		expect(before[0]).toBeGreaterThan(0);
		const { state, event } = G.apply(s, 1, short);
		expect(event.scored).toEqual(before);
		expect(state).toMatchObject({ round: 2, points: before, pucks: [], left: [4, 4] });
	});

	it('lets another side begin the next round', () => {
		let s = G.setup(2);
		for (let i = 0; i < 2 * PUCKS_EACH; i++) s = next(s, short);
		expect(G.turn(s)).toBe(1);
	});

	it('is over after three rounds, and the most points win', () => {
		let s = G.setup(2);
		for (let i = 0; i < 2 * PUCKS_EACH * ROUNDS; i++) s = next(s, s.turn === 0 ? shot : short);
		expect(G.turn(s)).toBeNull();
		expect(winners(s)).toEqual([0]);
	});

	it('shares an even game', () => {
		let s = G.setup(2);
		for (let i = 0; i < 2 * PUCKS_EACH * ROUNDS; i++) s = next(s, short);
		expect(winners(s)).toEqual([0, 1]);
	});
});

describe('leaving', () => {
	it('ends a game of two, with nobody winning', () => {
		const s = G.leave(next(G.setup(2)), 1);
		expect(G.turn(s)).toBeNull();
		expect(winners(s)).toEqual([]);
	});

	it('goes on with two of three, without the pucks of the one who left', () => {
		let s = next(next(G.setup(3)), { ...shot, at: 80 });
		expect(G.turn(s)).toBe(2);
		s = G.leave(s, 0);
		expect(s.pucks.every((p) => p.side === 1)).toBe(true);
		expect(G.turn(s)).toBe(2);
		expect(G.turn(next(s, short))).toBe(1);
		expect(G.plays(s, 0)).toBe(false);
	});

	it('passes the turn on when the one whose turn it is leaves', () => {
		expect(G.turn(G.leave(G.setup(3), 0))).toBe(1);
	});

	it('lets the partner play on in a pair', () => {
		const s = G.leave(G.setup(4), 0);
		expect(G.turn(s)).toBe(2);
		expect(s.left).toEqual([4, 4]);
	});
});
