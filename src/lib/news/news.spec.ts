import { describe, expect, it } from 'vitest';
import { ownLink, plain, readFeed } from './feed.js';
import { sameStory, sift, weigh } from './sieve.js';

const NOW = Date.UTC(2026, 11, 26, 8);
const HOUR = 60 * 60_000;

describe('reading a feed', () => {
	it('reads RSS with CDATA, entities and markup', () => {
		const xml = `<?xml version="1.0"?><rss><channel><title>Källan</title>
			<item><title><![CDATA[Uttern & bävern är <b>tillbaka</b>]]></title><link>https://www.kalla.se/a?utm_source=rss&amp;id=2#x</link>
			<description>&lt;p&gt;Fler &amp;auml;n p&#229; l&#xE4;nge&lt;/p&gt;</description><pubDate>Sat, 26 Dec 2026 07:00:00 +0100</pubDate></item></channel></rss>`;
		expect(readFeed(xml, 'kalla.se')).toEqual([
			{
				title: 'Uttern & bävern är tillbaka',
				summary: 'Fler än på länge',
				url: 'https://www.kalla.se/a?id=2',
				at: Date.UTC(2026, 11, 26, 6),
			},
		]);
	});

	it('reads Atom, and the page rather than its comments', () => {
		const xml = `<feed><entry><title type="html">Ny park</title><link rel="replies" href="https://kalla.se/kommentarer"/>
			<link rel="alternate" href="https://kalla.se/park"/><updated>2026-12-25T10:00:00Z</updated><summary>Fin.</summary></entry></feed>`;
		expect(readFeed(xml, 'kalla.se')).toMatchObject([{ title: 'Ny park', url: 'https://kalla.se/park' }]);
	});

	it('leaves out what has no headline, no date or no link to the source itself', () => {
		const item = (title: string, link: string, date = '2026-12-25T10:00:00Z') =>
			`<item><title>${title}</title><link>${link}</link><pubDate>${date}</pubDate></item>`;
		const xml = [
			item('', 'https://kalla.se/1'),
			item('Utan datum', 'https://kalla.se/2', ''),
			item('Annan sajt', 'https://kalla.se.annan.com/3'),
			item('Skript', 'javascript:alert(1)'),
			'<item><title>Avbruten',
		].join('');
		expect(readFeed(xml, 'kalla.se')).toEqual([]);
		expect(ownLink('https://kalla.se@annan.com/', 'kalla.se')).toBeNull();
		expect(ownLink('http://kalla.se/a', 'kalla.se')).toBe('https://kalla.se/a');
	});

	it('keeps marks that could turn the text round out of a headline', () => {
		expect(plain('God\u202e nyhet')).toBe('God nyhet');
	});

	it('is quick with a broken feed', () => {
		const start = performance.now();
		readFeed('<item><title>'.repeat(60_000), 'kalla.se');
		expect(performance.now() - start).toBeLessThan(2000);
	});
});

const say = (title: string, summary = '') => weigh({ title, summary, url: 'https://kalla.se/a' });

describe('the sieve', () => {
	it.each([
		'Uttern är tillbaka i Mälaren',
		'Färre dör i trafikolyckor',
		'Färre dör i cancer',
		'Ny behandling mot cancer ger bättre livskvalitet',
		'Utsläppen minskar för första gången',
		'Grannar samlade in pengar till ny lekplats',
		'Rekord för havsörnen',
		'Umeåforskare ser lovande resultat för vaccin mot magsäckscancer',
		'Här hjälper de utsatta familjer att ha råd med julen',
	])('lets good news through: %s', (title) => {
		expect(say(title)).not.toBeNull();
	});

	it.each([
		'Man död efter skottlossning',
		'Fler dör i cancer',
		'Färre brott men polisen varnar för gängen',
		'Räddad skola hotas igen – oro bland föräldrar',
		'Rekord i antal konkurser',
		'Minskat stöd till biblioteken',
		'Regeringen presenterar budget',
		'Ökar risken för demens',
		'Gadi Eisenkot möter Donald Trump för första gången',
		'Mindre rök behöver inte betyda mindre hälsorisker',
		'Stärkt samband mellan måttlig alkoholkonsumtion och lägre dödlighet',
		'De vinner På Spåret 2026',
		'Stor quiz: hur glad är du?',
	])('stops the rest: %s', (title) => {
		expect(say(title)).toBeNull();
	});

	it('gives the same answer every time it is asked', () => {
		for (let i = 0; i < 3; i++) expect(say('Stor quiz om bättre hälsa')).toBeNull();
	});

	it('leaves sport out by its address', () => {
		expect(weigh({ title: 'Rekord igen', summary: '', url: 'https://svt.se/sport/rekord' })).toBeNull();
	});

	it('knows a story told twice', () => {
		expect(sameStory('Uttern är tillbaka i Mälaren', 'Nu är uttern tillbaka i Mälaren')).toBe(true);
		expect(sameStory('Uttern är tillbaka i Mälaren', 'Rekord för havsörnen i Uppland')).toBe(false);
	});

	it('puts fresh news first, mixes the sources and tells nothing twice', () => {
		const item = (source: string, title: string, hours: number) => ({
			source,
			title,
			summary: '',
			url: `https://kalla.se/${encodeURIComponent(source + title)}`,
			at: NOW - hours * HOUR,
		});
		const out = sift(
			[
				item('a', 'Rekord för havsörnen', 1),
				item('a', 'Rekord på operan', 2),
				item('a', 'Rekord för cykling', 3),
				item('b', 'Nytt rekord för havsörnen', 4),
				item('b', 'Rekord på teatern', 5),
				item('b', 'Gammalt rekord', 24 * 8),
			],
			NOW,
		);
		expect(out.map((c) => c.title)).toEqual([
			'Rekord för havsörnen',
			'Rekord på operan',
			'Rekord på teatern',
			'Rekord för cykling',
		]);
	});
});
