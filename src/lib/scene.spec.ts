import { describe, expect, it } from 'vitest';
import { fern, spruce } from './scene';

const numbers = (d: string): number[] => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

describe('spruce', () => {
	it('draws one closed shape per tier plus a trunk, inside its box', () => {
		const d = spruce(100, 300, 120, 50, 6);

		expect(d.match(/Z/g)).toHaveLength(7);
		const values = numbers(d);
		expect(values.every(Number.isFinite)).toBe(true);
		expect(Math.min(...values)).toBeGreaterThanOrEqual(75);
		expect(Math.max(...values)).toBeLessThanOrEqual(300);
	});
});

describe('fern', () => {
	it('grows two leaflets per step from the stem towards its tip', () => {
		const { stem, leaves } = fern(10, 400, 80, 30, 9);

		expect(stem.startsWith('M10.0 400.0')).toBe(true);
		expect(stem.endsWith('40.0 320.0')).toBe(true);
		expect(leaves.match(/Z/g)).toHaveLength(18);
		expect(numbers(leaves).every(Number.isFinite)).toBe(true);
	});
});
