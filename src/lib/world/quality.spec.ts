import { describe, expect, it } from 'vitest';
import { choose, grainOn, pixelRatio, recordFrame, startQuality, type Quality } from './quality.js';

const frames = (q: Quality, ms: number, n: number): Quality => {
	let r = q;
	for (let i = 0; i < n; i++) r = recordFrame(r, ms);
	return r;
};

describe('quality', () => {
	it('starts at 1.5x on a touch screen and 2x elsewhere, with grain', () => {
		expect(pixelRatio(startQuality(3, true))).toBe(1.5);
		expect(pixelRatio(startQuality(2, false))).toBe(2);
		expect(pixelRatio(startQuality(1, false))).toBe(1);
		expect(grainOn(startQuality(3, true))).toBe(true);
	});

	it('steps down while frames are slow, to 0.75x at the least, and grain goes off below 1.5x', () => {
		const slow = frames(startQuality(3, true), 30, 45);
		expect(pixelRatio(slow)).toBe(1.25);
		expect(grainOn(slow)).toBe(false);
		expect(pixelRatio(frames(slow, 40, 45 * 10))).toBe(0.75);
	});

	it('steps back up when there is room, never past 2x or the screen', () => {
		const back = frames(frames(startQuality(3, true), 30, 45), 15, 45);
		expect(pixelRatio(back)).toBe(1.5);
		expect(pixelRatio(frames(back, 15, 45 * 10))).toBe(2);
		expect(pixelRatio(frames(startQuality(1.5, true), 15, 45 * 10))).toBe(1.5);
	});

	it('holds a chosen level whatever the frame rate', () => {
		const low = choose(startQuality(3, true), 'low');
		expect(pixelRatio(low)).toBe(1);
		expect(pixelRatio(frames(low, 15, 200))).toBe(1);
		const high = choose(startQuality(3, true), 'high');
		expect(pixelRatio(frames(high, 40, 200))).toBe(2);
		expect(grainOn(high)).toBe(true);
		expect(pixelRatio(choose(startQuality(3, true), 'medium'))).toBe(1.5);
	});
});
