import { describe, expect, it } from 'vitest';
import { DOOR_LAMP, DOOR_LAMPS, frontWindows, isRed, roseOf, TRELLIS_HALF, WINDOW_HALF } from './fronts';
import { CAFE_HOUSE, HOUSES } from './townplan';

const name = (h: { x: number; z: number }): string => `${String(h.x)},${String(h.z)}`;

describe('the house fronts', () => {
	it('knows falu red from ochre, pale yellow and green', () => {
		const red = new Set(HOUSES.filter(isRed).map((h) => h.wall));
		expect(red).toEqual(new Set(['#8c2f22', '#9b3a2c', '#93372a']));
	});

	it('grows a rose by the door of every red house, on its own wall, and nowhere else', () => {
		for (const h of HOUSES) {
			const rose = roseOf(h);
			expect(rose !== null, name(h)).toBe(isRed(h) && h.door !== null);
			if (rose) expect(Math.abs(rose.x) + TRELLIS_HALF, name(h)).toBeLessThan(h.w / 2);
		}
	});

	it('covers no window with a rose, and leaves every house some', () => {
		for (const h of HOUSES) {
			const rose = roseOf(h);
			const windows = frontWindows(h);
			for (const w of windows)
				if (rose && w.storey === 0)
					expect(Math.abs(w.x - rose.x), name(h)).toBeGreaterThanOrEqual(TRELLIS_HALF + WINDOW_HALF);
			expect(windows.filter((w) => w.storey === 1).length, name(h)).toBeGreaterThan(0);
		}
	});

	it('leaves the café ground floor to its shop windows', () => {
		expect(frontWindows(CAFE_HOUSE).every((w) => w.storey > 0)).toBe(true);
	});

	it('hangs a lantern by every door but the café, just out from the wall and clear of the rose', () => {
		const doors = HOUSES.filter((h) => h.door !== null && h !== CAFE_HOUSE);
		expect(DOOR_LAMPS).toHaveLength(doors.length);
		doors.forEach((h, i) => {
			const l = DOOR_LAMPS[i];
			// back into the house's own frame
			const [c, s] = [Math.cos(h.ry), Math.sin(h.ry)];
			const [dx, dz] = [l.x - h.x, l.z - h.z];
			expect(s * dx + c * dz).toBeCloseTo(h.d / 2 + DOOR_LAMP.z, 5);
			const along = c * dx - s * dz;
			expect(Math.abs(along)).toBeLessThan(h.w / 2);
			const rose = roseOf(h);
			if (rose) expect(Math.abs(along - rose.x)).toBeGreaterThan(TRELLIS_HALF);
		});
	});
});
