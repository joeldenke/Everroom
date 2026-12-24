import { describe, expect, it } from 'vitest';
import { cafeFloorWith } from './ground.js';
import { ENTRANCE, FOOTPRINTS, SEATS } from './layout.js';
import { CAFE_GROUND } from './ground.js';
import { arrive, drive, steer, sitDown, standUp, step, walkTo, type Guest } from './guest.js';
import { isWalkable } from './nav.js';

const run = (guest: Guest, seconds: number, reduced = false): Guest => {
	let g = guest;
	for (let t = 0; t < seconds; t += 1 / 60) g = step(g, 1 / 60, reduced);
	return g;
};

describe('a guest', () => {
	it('arrives inside the door, standing and facing into the room', () => {
		const g = arrive();
		expect(g).toMatchObject({ x: ENTRANCE.x, z: ENTRANCE.z, facing: ENTRANCE.ry, mode: 'standing', seat: null });
	});

	it('walks to a tapped spot at walking pace and stops there, facing the way it went', () => {
		const g = walkTo(arrive(), { x: 1.6, z: 1.7 });
		expect(g.mode).toBe('walking');
		const after1s = run(g, 1);
		expect(ENTRANCE.z - after1s.z).toBeCloseTo(CAFE_GROUND.pace.speed, 1);
		const there = run(g, 5);
		expect(there).toMatchObject({ mode: 'standing', x: 1.6, z: 1.7 });
		expect(Math.cos(there.facing)).toBeCloseTo(-1, 3);
	});

	const seat = SEATS.find((s) => s.id === 'middlePair-1') ?? SEATS[0];

	it('walks to a chair it is sent to and sits down on it, facing the table', () => {
		const g = run(sitDown(arrive(), seat), 10);
		expect(g).toMatchObject({ mode: 'sitting', x: seat.x, z: seat.z, facing: seat.facing });
		expect(g.seat).toBe(seat);
	});

	it('stands up beside the chair, on free floor', () => {
		const g = run(standUp(run(sitDown(arrive(), seat), 10)), 2);
		expect(g.mode).toBe('standing');
		expect(g.seat).toBeNull();
		// clear of everything but the chair it just left
		expect(isWalkable(g, cafeFloorWith(FOOTPRINTS.filter((f) => f.shape !== 'circle' || f.seat !== seat.id)))).toBe(
			true,
		);
		expect(Math.hypot(g.x - seat.x, g.z - seat.z)).toBeLessThan(0.7);
	});

	it('stands up first when sent somewhere else while sitting', () => {
		const seated = run(sitDown(arrive(), seat), 10);
		const g = walkTo(seated, { x: 1.6, z: 2 });
		expect(g.mode).toBe('standingUp');
		expect(run(g, 8)).toMatchObject({ mode: 'standing', x: 1.6, z: 2, seat: null });
	});

	it('moves to another seat from a seat', () => {
		const other = SEATS.find((s) => s.id === 'doorTable-1') ?? SEATS[1];
		const g = run(sitDown(run(sitDown(arrive(), seat), 10), other), 15);
		expect(g).toMatchObject({ mode: 'sitting', x: other.x, z: other.z });
	});

	it('sits down at once under reduced motion', () => {
		let g = sitDown(arrive(), seat);
		while (g.mode === 'walking') g = step(g, 1 / 60, true);
		g = step(g, 1 / 60, true);
		expect(g.mode).toBe('sitting');
	});

	describe('with the arrow keys', () => {
		const hold = (guest: Guest, keys: { ahead: number; turn: number }, seconds: number): Guest => {
			let g = guest;
			for (let t = 0; t < seconds; t += 1 / 60) g = step(steer(g, keys, 1 / 60), 1 / 60);
			return g;
		};

		it('walks ahead and turns', () => {
			const g = hold(arrive(), { ahead: 1, turn: 0 }, 1);
			expect(ENTRANCE.z - g.z).toBeCloseTo(CAFE_GROUND.pace.speed * 0.8, 1);
			expect(g.x).toBeCloseTo(ENTRANCE.x, 5);
			const turned = hold(arrive(), { ahead: 0, turn: 1 }, 0.5);
			expect(Math.abs(turned.facing - ENTRANCE.ry)).toBeGreaterThan(0.5);
		});

		it('stops at furniture instead of walking through it', () => {
			// from the door straight towards the counter: the pair table at x −0.3 is not in the way at x 1.6
			const g = hold(arrive(), { ahead: 1, turn: 0 }, 12);
			expect(isWalkable(g)).toBe(true);
			expect(g.z).toBeGreaterThan(-2.6);
		});

		it('can walk away after standing up from a chair tucked under its table', () => {
			const up = run(standUp(run(sitDown(arrive(), seat), 10)), 2);
			const g = hold({ ...up, facing: seat.facing + Math.PI }, { ahead: 1, turn: 0 }, 0.5);
			expect(Math.hypot(g.x - up.x, g.z - up.z)).toBeGreaterThan(0.2);
		});

		it('stands up first when seated', () => {
			const seated = run(sitDown(arrive(), seat), 10);
			expect(steer(seated, { ahead: 1, turn: 0 }, 1 / 60).mode).toBe('standingUp');
		});
	});

	describe('with the thumb stick', () => {
		const push = (guest: Guest, dir: { x: number; z: number }, seconds: number): Guest => {
			let g = guest;
			for (let t = 0; t < seconds; t += 1 / 60) g = step(drive(g, dir, 1 / 60), 1 / 60);
			return g;
		};

		it('walks the way the stick points, as fast as it is pushed, and turns to face it', () => {
			const full = push(arrive(), { x: 0, z: -1 }, 1);
			expect(ENTRANCE.z - full.z).toBeCloseTo(CAFE_GROUND.pace.speed, 1);
			const half = push(arrive(), { x: 0, z: -0.5 }, 1);
			expect(ENTRANCE.z - half.z).toBeCloseTo(CAFE_GROUND.pace.speed / 2, 1);
			const side = push(arrive(), { x: -1, z: 0 }, 1);
			expect(Math.sin(side.facing)).toBeCloseTo(-1, 2);
		});

		it('keeps a straight line while held the same way', () => {
			const g = push(arrive(), { x: -1, z: 0 }, 1.5);
			expect(g.z).toBeCloseTo(ENTRANCE.z, 5);
		});

		it('slides along furniture instead of walking through it', () => {
			const g = push(arrive(), { x: 0, z: -1 }, 12);
			expect(isWalkable(g)).toBe(true);
		});

		it('stands up first when seated, and does nothing at rest', () => {
			const seated = run(sitDown(arrive(), seat), 10);
			expect(drive(seated, { x: 0, z: -1 }, 1 / 60).mode).toBe('standingUp');
			const g = arrive();
			expect(drive(g, { x: 0, z: 0 }, 1 / 60)).toBe(g);
		});
	});
});
