import { describe, expect, it } from 'vitest';
import { atCounter, cupPose, cupRest, ORDER_SPOT, sipAt } from './coffee.js';
import { arrive, sitDown, step, walkTo, type Guest } from './guest.js';
import { CAFE_TABLES, SEATS, toWorld } from './layout.js';
import { CAFE_GROUND } from './ground.js';
import { isWalkable } from './nav.js';

const until = (guest: Guest, done: (g: Guest) => boolean): Guest => {
	let g = guest;
	for (let i = 0; i < 4000 && !done(g); i++) g = step(g, 1 / 60);
	return g;
};

describe('ordering', () => {
	it('happens at a free spot by the counter that a guest can walk to from the door', () => {
		expect(isWalkable(ORDER_SPOT, CAFE_GROUND)).toBe(true);
		expect(atCounter(arrive())).toBe(false);
		const there = until(walkTo(arrive(), ORDER_SPOT), (g) => g.mode === 'standing');
		expect(atCounter(there)).toBe(true);
	});

	it('works from a stool at the counter, not from another chair', () => {
		for (const seat of SEATS) {
			const sitting = until(sitDown(arrive(), seat), (g) => g.mode === 'sitting');
			expect(atCounter(sitting), seat.id).toBe(seat.place === 'counter');
		}
	});
});

describe('the cup', () => {
	it('stands on the table in front of every guest who sits at one, each in its own spot', () => {
		for (const table of CAFE_TABLES) {
			const spots = SEATS.filter((s) => s.place === table.id).map((seat) => {
				const rest = cupRest(seat);
				if (!rest) throw new Error(seat.id);
				expect(rest[2], `${seat.id} is in front`).toBeGreaterThan(0.2);
				return toWorld({ x: seat.x, z: seat.z, ry: seat.facing }, rest[0], rest[2]);
			});
			for (const [i, p] of spots.entries()) {
				expect(Math.hypot(p.x - table.x, p.z - table.z)).toBeCloseTo(0.22, 3);
				for (const q of spots.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(0.12);
			}
		}
	});

	it('stays in the paw in a sofa or an armchair', () => {
		for (const s of SEATS)
			if (['armchairs', 'sofaCorner', 'windowSofa'].includes(s.place)) expect(cupRest(s)).toBeNull();
	});

	it('is sipped now and then, reached for before it is lifted, and never while walking', () => {
		let sipped = 0;
		for (let t = 0; t < 60; t += 0.05) {
			const { reach, lift } = sipAt(t);
			if (lift > 0) expect(reach).toBe(1);
			if (lift > 0.99) sipped++;
		}
		expect(sipped).toBeGreaterThan(10);
		expect(sipAt(0)).toEqual({ reach: 0, lift: 0 });
		expect(cupPose(arrive(), 5.5, false).sip.lift).toBeGreaterThan(0.9);
		expect(cupPose(arrive(), 5.5, true).sip.lift).toBe(0);
	});
});
