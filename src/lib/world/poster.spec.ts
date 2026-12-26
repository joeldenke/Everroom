import { describe, expect, it } from 'vitest';
import { fitText, wrap } from './poster.js';

/** Every letter as wide as half its size. */
const measure = (text: string, size: number): number => (text.length * size) / 2;

describe('words on paper', () => {
	it('breaks between words, never wider than the paper', () => {
		expect(wrap('the otter is back', 9, (t) => t.length)).toEqual(['the otter', 'is back']);
	});

	it('gives a word wider than the paper a line of its own', () => {
		expect(wrap('a grandmother swims', 6, (t) => t.length)).toEqual(['a', 'grandmother', 'swims']);
	});

	it('sets a headline as large as the paper allows', () => {
		const box = { w: 200, h: 200, min: 10, max: 120, leading: 1 };
		const short = fitText('Otter', box, measure);
		const long = fitText('The otter family has moved in under the old bridge', box, measure);
		expect(short.size).toBeGreaterThan(long.size);
		for (const fit of [short, long]) {
			expect(fit.lines.length * fit.size).toBeLessThanOrEqual(200);
			for (const line of fit.lines) expect(measure(line, fit.size)).toBeLessThanOrEqual(200);
		}
	});

	it('stops at the smallest size when the words are too many', () => {
		const box = { w: 20, h: 20, min: 10, max: 40, leading: 1 };
		expect(fitText('far too many words for this', box, measure).size).toBe(10);
	});
});
