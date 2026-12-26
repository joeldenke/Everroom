// What passes between the news desk, the Worker and the square, and the checks at each door.
import type { Locked } from '../rooms/desk.js';
import { plain } from './feed.js';
import type { Candidate } from './sieve.js';

export const FIVE = 5;
export const MAX_HEADLINE = 90;
export const MAX_LINE = 200;

/** One real story on the square: a headline, the owner's own line if there is one, the source and the way there. */
export interface Hung {
	readonly headline: string;
	readonly line: string;
	readonly source: string;
	readonly url: string;
}
/** Five stories, the placard's first. */
export interface HungEdition {
	readonly at: number;
	readonly stories: readonly Hung[];
}

/** The owner's choice of one candidate. */
export interface Pick {
	readonly url: string;
	readonly headline: string;
	readonly line: string;
}

export type NewsDeskAnswer =
	| {
			readonly state: 'open';
			readonly candidates: readonly Candidate[];
			/** When the sources were last asked. */
			readonly askedAt: number;
			/** The names of the sources that did not answer. */
			readonly silent: readonly string[];
			/** When the news that hangs now was hung. */
			readonly hungAt: number | null;
	  }
	| { readonly state: 'hung' }
	/** The choices had changed since the owner opened the page. */
	| { readonly state: 'stale' }
	| Locked;

type Raw = Record<string, unknown>;
const isRaw = (x: unknown): x is Raw => typeof x === 'object' && x !== null;
const texts = <K extends string>(x: unknown, ...keys: readonly K[]): x is Record<K, string> =>
	isRaw(x) && keys.every((k) => typeof x[k] === 'string');
const isLink = (text: string): boolean => URL.canParse(text) && new URL(text).protocol === 'https:';

function read(json: string): unknown {
	try {
		return JSON.parse(json) as unknown;
	} catch {
		return null;
	}
}

/** What the news desk sends: the password, and the five picks when they are to be hung. */
export function parseHang(json: string): { password: string; picks: Pick[] | null } | null {
	const x = read(json);
	if (!texts(x, 'password')) return null;
	const { password, picks } = x as { password: string; picks?: unknown };
	if (picks === undefined) return { password, picks: null };
	if (!Array.isArray(picks) || picks.length !== FIVE) return null;
	const five = picks.flatMap((p: unknown): Pick[] => {
		if (!texts(p, 'url', 'headline', 'line')) return [];
		const headline = plain(p.headline);
		const line = plain(p.line);
		return headline && headline.length <= MAX_HEADLINE && line.length <= MAX_LINE
			? [{ url: p.url, headline, line }]
			: [];
	});
	return new Set(five.map((p) => p.url)).size === FIVE ? { password, picks: five } : null;
}

/** The five as they hang, their source and link taken from the candidates; null when one of them is not there. */
export function hangUp(
	picks: readonly Pick[],
	from: readonly Candidate[],
	name: (id: string) => string,
): Hung[] | null {
	const hung = picks.flatMap(({ url, headline, line }): Hung[] => {
		const c = from.find((x) => x.url === url);
		return c ? [{ headline, line, source: name(c.source), url }] : [];
	});
	return hung.length === picks.length ? hung : null;
}

/** What hangs on the square as the page reads it; null when nothing real hangs there. */
export function parseHung(x: unknown): HungEdition | null {
	if (!isRaw(x) || !isRaw(x.hung) || typeof x.hung.at !== 'number' || !Array.isArray(x.hung.stories)) return null;
	const stories = x.hung.stories.filter(
		(s: unknown): s is Hung => texts(s, 'headline', 'line', 'source', 'url') && isLink(s.url),
	);
	return stories.length === FIVE ? { at: x.hung.at, stories } : null;
}

export function parseNewsDesk(x: unknown): NewsDeskAnswer | null {
	if (!isRaw(x)) return null;
	const { state } = x;
	if (state === 'closed' || state === 'wrong' || state === 'wait' || state === 'hung' || state === 'stale')
		return { state };
	if (state !== 'open' || !Array.isArray(x.candidates) || !Array.isArray(x.silent) || typeof x.askedAt !== 'number')
		return null;
	const candidates = x.candidates.filter(
		(c: unknown): c is Candidate =>
			texts(c, 'title', 'summary', 'url', 'source') &&
			isLink(c.url) &&
			typeof (c as Raw).at === 'number' &&
			Array.isArray((c as Raw).why),
	);
	const silent = x.silent.filter((s: unknown): s is string => typeof s === 'string');
	return { state, candidates, silent, askedAt: x.askedAt, hungAt: typeof x.hungAt === 'number' ? x.hungAt : null };
}
