import { describe, expect, it } from 'vitest';
import { cafeFloorWith } from './ground.js';
import { ENTRANCE, GUEST_RADIUS, SEATS, type Footprint } from './layout.js';
import { findPath, isWalkable, pathToSeat } from './nav.js';

const length = (path: readonly { x: number; z: number }[]): number =>
	path.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - path[i].x, p.z - path[i].z), 0);

describe('findPath', () => {
	it('walks straight across open floor', () => {
		const path = findPath({ x: 1, z: 2 }, { x: 2.5, z: 2 });
		expect(path.at(-1)).toEqual({ x: 2.5, z: 2 });
		expect(length(path)).toBeCloseTo(1.5, 1);
	});

	it('goes around a table instead of through it', () => {
		const table: Footprint = { shape: 'circle', x: 0, z: 0, r: 0.4 };
		const path = findPath({ x: -1.5, z: 0 }, { x: 1.5, z: 0 }, cafeFloorWith([table]));
		expect(path.length).toBeGreaterThan(2);
		for (let i = 1; i < path.length; i++)
			for (let t = 0; t <= 1; t += 0.05) {
				const p = {
					x: path[i - 1].x + (path[i].x - path[i - 1].x) * t,
					z: path[i - 1].z + (path[i].z - path[i - 1].z) * t,
				};
				expect(Math.hypot(p.x, p.z)).toBeGreaterThanOrEqual(0.4 + GUEST_RADIUS - 0.01);
			}
		expect(path.at(-1)).toEqual({ x: 1.5, z: 0 });
	});

	it('stops at the nearest floor when the target is inside furniture', () => {
		const table: Footprint = { shape: 'circle', x: 0, z: 0, r: 0.4 };
		const end = findPath({ x: -2, z: 0 }, { x: 0.1, z: 0 }, cafeFloorWith([table])).at(-1);
		expect(end).toBeDefined();
		if (!end) return;
		expect(isWalkable(end, cafeFloorWith([table]))).toBe(true);
		expect(Math.hypot(end.x - 0.1, end.z)).toBeLessThan(0.75);
	});

	it('reaches the side of every seat in the café from the door', () => {
		for (const seat of SEATS) {
			const end = pathToSeat(ENTRANCE, seat).at(-1);
			expect(end, seat.id).toBeDefined();
			if (!end) continue;
			expect(Math.hypot(end.x - seat.x, end.z - seat.z), seat.id).toBeLessThan(0.7);
		}
	});

	it('never walks through the café furniture', () => {
		const path = findPath(ENTRANCE, { x: -5.5, z: -3.8 });
		expect(path.length).toBeGreaterThan(1);
		for (const p of path) expect(isWalkable(p)).toBe(true);
	});
});
