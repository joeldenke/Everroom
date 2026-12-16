import { describe, expect, it } from 'vitest';
import { SEATS } from './layout.js';
import { readTap } from './tap.js';

const chair = SEATS.find((s) => s.id === 'middlePair-1') ?? SEATS[0];

describe('a tap in the café', () => {
	it('on the floor means walk there', () => {
		expect(readTap({ x: 1, y: 0, z: 2 }, SEATS)).toEqual({ to: 'floor', point: { x: 1, z: 2 } });
	});

	it('on a chair means sit on it', () => {
		expect(readTap({ x: chair.x + 0.1, y: 0.5, z: chair.z - 0.05 }, SEATS)).toEqual({ to: 'seat', seat: chair });
	});

	it('on a wall or a table top means walk towards it', () => {
		expect(readTap({ x: -0.3, y: 0.745, z: 0.5 }, SEATS)).toEqual({ to: 'floor', point: { x: -0.3, z: 0.5 } });
	});

	it('outside the café means nothing', () => {
		expect(readTap(null, SEATS)).toBeNull();
	});
});
