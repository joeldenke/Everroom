import { describe, expect, it } from 'vitest';
import { stickToWorld, stickVector } from './stick.js';

describe('the thumb stick', () => {
	it('reads a drag as a direction and a strength, up being forward', () => {
		expect(stickVector(0, -40, 40)).toEqual({ right: 0, forward: 1 });
		const v = stickVector(20, 0, 40);
		expect(v.right).toBeCloseTo(0.5, 5);
		expect(v.forward).toBeCloseTo(0, 5);
	});

	it('goes no further than full strength', () => {
		const v = stickVector(300, -400, 40);
		expect(Math.hypot(v.right, v.forward)).toBeCloseTo(1, 5);
	});

	it('ignores a small wobble at the centre', () => {
		expect(stickVector(3, -2, 40)).toEqual({ right: 0, forward: 0 });
	});

	it('turns the stick into a direction on the floor, as the camera sees it', () => {
		// camera looking along −z (yaw π): forward is −z, right is +x
		const ahead = stickToWorld({ right: 0, forward: 1 }, Math.PI);
		expect(ahead.x).toBeCloseTo(0, 5);
		expect(ahead.z).toBeCloseTo(-1, 5);
		const right = stickToWorld({ right: 1, forward: 0 }, Math.PI);
		expect(right.x).toBeCloseTo(1, 5);
		expect(right.z).toBeCloseTo(0, 5);
	});
});
