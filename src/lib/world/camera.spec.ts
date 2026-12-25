import { describe, expect, it } from 'vitest';
import { follow, framing } from './camera.js';
import { CAFE_GROUND, CAMERA_BOUNDS } from './ground.js';
import { arrive, drive, type Guest } from './guest.js';
import { HALL_GROUND } from './hallplan.js';
import { TOWN_GROUND } from './townplan.js';

const at = (x: number, z: number, facing: number): Guest => ({ ...arrive(), x, z, facing });

describe('the follow camera', () => {
	it('starts above and behind the guest, looking past it into the room', () => {
		const g = at(1.6, 1, Math.PI); // facing −z
		const c = framing(g);
		expect(c.z).toBeGreaterThan(g.z + 1);
		expect(c.y).toBeGreaterThan(1.8);
		expect(c.tz).toBeLessThan(g.z);
		expect(Math.hypot(c.tx - g.x, c.tz - g.z)).toBeLessThan(1.5);
	});

	it('stays inside the room by a wall', () => {
		const c = framing(at(1.6, 4.2, 0)); // facing the door, the wall behind is the counter side
		for (const g of [at(-5.6, 0, Math.PI / 2), at(5.6, 4.1, -Math.PI / 2), at(0, 4.2, 0)]) {
			const p = framing(g);
			expect(Math.abs(p.x)).toBeLessThanOrEqual(CAMERA_BOUNDS.x);
			expect(Math.abs(p.z)).toBeLessThanOrEqual(CAMERA_BOUNDS.z);
		}
		expect(Math.abs(c.z)).toBeLessThanOrEqual(CAMERA_BOUNDS.z);
	});

	it('keeps its distance by a wall, swinging round instead of pressing against it', () => {
		for (const g of [arrive(), at(-5.4, 0, Math.PI / 2), at(4.4, -3.6, 0), at(-5, -3.8, Math.PI * 0.75)]) {
			const c = framing(g);
			expect(Math.hypot(c.x - g.x, c.z - g.z), `${String(g.x)},${String(g.z)}`).toBeGreaterThan(1.9);
		}
	});

	it('eases after a moving guest, calmly', () => {
		const start = framing(at(1.6, 1, Math.PI));
		const g = at(1.6, -1, Math.PI);
		const goal = framing(g);
		const one = follow(start, g, 1 / 60, false);
		expect(Math.abs(one.z - goal.z)).toBeGreaterThan(1.5);
		let c = start;
		for (let i = 0; i < 240; i++) c = follow(c, g, 1 / 60, false);
		expect(c.z).toBeCloseTo(goal.z, 2);
	});

	it('jumps straight there under reduced motion', () => {
		const g = at(1.6, 1, Math.PI);
		expect(follow(framing(at(1.6, 3, Math.PI)), g, 1 / 60, true)).toEqual(framing(g));
	});

	it.each([
		['café', CAFE_GROUND, 2.2],
		['games hall', HALL_GROUND, 2.2],
		['town', TOWN_GROUND, 4],
	] as const)('never closes in on a guest walking about the %s', (_, ground, least) => {
		let seed = 7;
		const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
		let nearest = Infinity;
		for (let walk = 0; walk < 6; walk++) {
			let g = arrive(ground);
			let c = framing(g);
			let heading = g.facing;
			for (let i = 0; i < 1200; i++) {
				// a new pull on the stick every second and a half, as the camera sees it
				if (i % 90 === 0) heading = c.yaw + (random() - 0.5) * 3.5;
				g = drive(g, { x: Math.sin(heading), z: Math.cos(heading) }, 1 / 60);
				c = follow(c, g, 1 / 60, false);
				nearest = Math.min(nearest, Math.hypot(c.x - g.x, c.y - 1, c.z - g.z));
			}
		}
		expect(nearest).toBeGreaterThan(least);
	});
});
