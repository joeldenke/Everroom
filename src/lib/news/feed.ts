// Reads a news feed (RSS 2.0, RSS 1.0 or Atom) into plain items. The Worker has no XML parser and a feed is a flat list,
// so its items and their few tags are cut out by hand; whatever is not a whole item with a safe link is left out.

export interface FeedItem {
	readonly title: string;
	/** The source's own summary: read by the sieve, never shown. */
	readonly summary: string;
	readonly url: string;
	/** When it was published, in milliseconds. */
	readonly at: number;
}

/** Longer than this and the rest of a feed is not read. */
export const MAX_FEED = 1_500_000;
const MAX_ITEMS = 100;

const NAMED: Readonly<Record<string, string>> = {
	amp: '&',
	lt: '<',
	gt: '>',
	quot: '"',
	apos: "'",
	nbsp: ' ',
	aring: 'å',
	auml: 'ä',
	ouml: 'ö',
	Aring: 'Å',
	Auml: 'Ä',
	Ouml: 'Ö',
	eacute: 'é',
	ndash: '–',
	mdash: '—',
	hellip: '…',
	laquo: '«',
	raquo: '»',
	ldquo: '“',
	rdquo: '”',
	lsquo: '‘',
	rsquo: '’',
};

function decode(text: string): string {
	return text.replace(/&(?:#(\d{1,7})|#[xX]([\da-fA-F]{1,6})|([a-zA-Z]{2,8}));/g, (whole, dec, hex, name) => {
		if (typeof name === 'string') return NAMED[name] ?? whole;
		const code = typeof dec === 'string' ? Number(dec) : parseInt(String(hex), 16);
		return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
	});
}

/** A tag's words: CDATA opened, markup and entities (also twice encoded ones) gone, on one line. */
export function plain(raw: string): string {
	const open = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, inner: string) => inner.replaceAll('&', '&amp;'));
	const once = decode(open.includes('<') ? open.replace(/<[^>]*>/g, ' ') : open);
	return (
		decode(once.replace(/<\/?[a-zA-Z][^>]*>/g, ' '))
			// control characters and marks that turn the reading direction never belong in a headline
			.replace(/[\p{Cc}\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, ' ')
			.replace(/\s+/g, ' ')
			.trim()
	);
}

/** What stands in the first of these tags. */
function inside(item: string, ...tags: readonly string[]): string {
	for (const tag of tags) {
		const found = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i').exec(item);
		if (found) return found[1];
	}
	return '';
}

function linkOf(item: string): string {
	const written = plain(inside(item, 'link'));
	if (written) return written;
	// Atom: <link href="…"/>, the page itself rather than its comments or edit address
	const links = [...item.matchAll(/<link\s([^>]*)>/gi)].map((m) => m[1]);
	const page = links.find((l) => !/\brel\s*=/.test(l) || /\brel\s*=\s*["']alternate["']/.test(l));
	return decode(/\bhref\s*=\s*["']([^"']+)["']/.exec(page ?? '')?.[1] ?? '');
}

/** The address, if it is a page on the source's own site; anything else a feed might carry is not a link. */
export function ownLink(text: string, host: string): string | null {
	if (!URL.canParse(text)) return null;
	const url = new URL(text);
	if (url.protocol === 'http:') url.protocol = 'https:';
	const own = url.hostname === host || url.hostname.endsWith(`.${host}`);
	if (url.protocol !== 'https:' || !own || url.username || url.password || url.port) return null;
	for (const key of [...url.searchParams.keys()]) if (key.startsWith('utm_')) url.searchParams.delete(key);
	url.hash = '';
	return url.href;
}

/** Every whole item in the feed that links to `host`. */
export function readFeed(xml: string, host: string): FeedItem[] {
	const items: FeedItem[] = [];
	// cut at each opening tag, so that a broken feed costs no more than a whole one
	for (const part of xml
		.slice(0, MAX_FEED)
		.split(/<(?:item|entry)(?=[\s>])/i)
		.slice(1)) {
		const end = part.search(/<\/(?:item|entry)>/i);
		if (end < 0) continue;
		const item = part.slice(part.indexOf('>') + 1, end);
		const title = plain(inside(item, 'title'));
		const url = ownLink(linkOf(item), host);
		const at = Date.parse(plain(inside(item, 'pubDate', 'published', 'dc:date', 'updated')));
		if (!title || !url || Number.isNaN(at)) continue;
		items.push({ title, summary: plain(inside(item, 'description', 'summary')).slice(0, 600), url, at });
		if (items.length === MAX_ITEMS) break;
	}
	return items;
}
