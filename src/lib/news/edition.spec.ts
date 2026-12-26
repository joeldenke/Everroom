import { describe, expect, it } from 'vitest';
import { hangUp, parseHang, parseHung, parseNewsDesk } from './edition.js';
import type { Candidate } from './sieve.js';

const url = (i: number): string => `https://kalla.se/${String(i)}`;
const picks = [0, 1, 2, 3, 4].map((i) => ({ url: url(i), headline: `Rubrik ${String(i)}`, line: '' }));
const ask = (more: object): string => JSON.stringify({ password: 'p', ...more });
const candidate = (i: number): Candidate => ({
	source: 'a',
	title: 't',
	summary: '',
	url: url(i),
	at: 1,
	score: 2,
	why: [],
});

describe('hanging the news', () => {
	it('takes five different stories, their words cleaned', () => {
		expect(parseHang(ask({}))).toEqual({ password: 'p', picks: null });
		const odd = picks.map((p, i) => (i === 0 ? { ...p, headline: '  <b>Fin</b>\n dag ' } : p));
		expect(parseHang(ask({ picks: odd }))?.picks?.[0].headline).toBe('Fin dag');
	});

	it.each([
		['four', picks.slice(1)],
		['the same twice', [...picks.slice(1), picks[1]]],
		['an empty headline', [...picks.slice(1), { ...picks[0], headline: ' ' }]],
		['too long a headline', [...picks.slice(1), { ...picks[0], headline: 'x'.repeat(91) }]],
	])('takes nothing else: %s', (_, wrong) => {
		expect(parseHang(ask({ picks: wrong }))).toBeNull();
	});

	it('is not thrown by nonsense', () => {
		for (const s of ['', '[]', 'null', '{"password":1}']) expect(parseHang(s)).toBeNull();
	});

	it('hangs only what was there to choose, with the source from there', () => {
		const all = [0, 1, 2, 3, 4].map(candidate);
		expect(hangUp(picks, all, () => 'Källan')?.[4]).toEqual({
			headline: 'Rubrik 4',
			line: '',
			source: 'Källan',
			url: url(4),
		});
		expect(hangUp(picks, all.slice(1), () => 'Källan')).toBeNull();
	});
});

describe('reading what the Worker says', () => {
	const stories = picks.map((p) => ({ ...p, source: 'Källan' }));
	it('reads five stories, or none at all', () => {
		expect(parseHung({ hung: { at: 1, stories } })?.stories).toHaveLength(5);
		expect(parseHung({ hung: null })).toBeNull();
		const bad = stories.map((s, i) => (i === 2 ? { ...s, url: 'javascript:alert(1)' } : s));
		expect(parseHung({ hung: { at: 1, stories: bad } })).toBeNull();
	});

	it('reads the choices', () => {
		expect(
			parseNewsDesk({ state: 'open', candidates: [candidate(1), {}], silent: ['A'], askedAt: 1, hungAt: null }),
		).toEqual({
			state: 'open',
			candidates: [candidate(1)],
			silent: ['A'],
			askedAt: 1,
			hungAt: null,
		});
		expect(parseNewsDesk({ state: 'odd' })).toBeNull();
	});
});
