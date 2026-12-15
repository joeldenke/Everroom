import { describe, expect, it } from 'vitest';
import { lightAt } from './daylight.js';

describe("the café's light follows the guest's clock", () => {
	it('is day in the morning and afternoon', () => {
		expect(lightAt(new Date(2026, 11, 15, 7, 0))).toBe('day');
		expect(lightAt(new Date(2026, 11, 15, 13, 30))).toBe('day');
	});

	it('is evening from six until morning', () => {
		expect(lightAt(new Date(2026, 11, 15, 18, 0))).toBe('evening');
		expect(lightAt(new Date(2026, 11, 15, 23, 59))).toBe('evening');
		expect(lightAt(new Date(2026, 11, 16, 6, 59))).toBe('evening');
	});
});
