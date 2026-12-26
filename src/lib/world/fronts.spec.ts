import { describe, expect, it } from 'vitest';
import {
	around,
	DOOR_PANE,
	frontWindows,
	isRed,
	type Rect,
	roseOf,
	SHOP_WINDOWS,
	TRELLIS_HALF,
	WINDOW_HALF,
} from './fronts';
import { CAFE_HOUSE, HALL_HOUSE, HOUSES } from './townplan';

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

	it('opens the café wall at the shop windows and the door pane, and nowhere else', () => {
		const wall: Rect = { x0: -CAFE_HOUSE.w / 2, y0: 0, x1: CAFE_HOUSE.w / 2, y1: 3.3 };
		const holes = [...SHOP_WINDOWS, DOOR_PANE];
		const pieces = around(wall, holes);
		const covers = (r: Rect, x: number, y: number): boolean => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1;
		for (let x = wall.x0 + 0.013; x < wall.x1; x += 0.05)
			for (let y = 0.013; y < wall.y1; y += 0.05) {
				const open = holes.some((h) => covers(h, x, y));
				expect(pieces.filter((r) => covers(r, x, y)).length, `${String(x)},${String(y)}`).toBe(open ? 0 : 1);
			}
	});

	it("leaves room for the games hall's show windows and the sign over its door", () => {
		const windows = frontWindows(HALL_HOUSE);
		expect(windows.every((w) => w.storey > 0)).toBe(true);
		expect(windows.every((w) => Math.abs(w.x - (HALL_HOUSE.door ?? 0)) >= 1 + WINDOW_HALF)).toBe(true);
	});
});
