// The good news on the square (ADR 0013): asks the sources once a day, keeps what there is to choose from and the five
// that hang. Nothing about any guest is kept.
import { DurableObject } from 'cloudflare:workers';
import { hangUp, type HungEdition, type NewsDeskAnswer, type Pick } from '../lib/news/edition';
import { MAX_FEED, readFeed, type FeedItem } from '../lib/news/feed';
import { sift, type Candidate } from '../lib/news/sieve';
import { SOURCES, sourceName, type Source } from '../lib/news/sources';
import type { Env } from './env';

const HOUR_MS = 60 * 60_000;
const DAY_MS = 24 * HOUR_MS;
/** The daily asking stops when the owner has not opened the news desk for this long. */
const FORGOTTEN_MS = 14 * DAY_MS;
/** Forskning.se alone takes four seconds or more. */
const PATIENCE_MS = 20_000;

interface Choices {
	readonly at: number;
	readonly candidates: readonly Candidate[];
	readonly silent: readonly string[];
}

/** The start of a response, and nothing past `max` bytes. */
async function readSome(response: Response, max: number): Promise<string> {
	const decoder = new TextDecoder(/charset=["']?([\w-]+)/i.exec(response.headers.get('content-type') ?? '')?.[1]);
	let text = '';
	let size = 0;
	const body: AsyncIterable<Uint8Array> | null = response.body;
	for await (const chunk of body ?? []) {
		text += decoder.decode(chunk, { stream: true });
		size += chunk.byteLength;
		if (size > max) break;
	}
	return text;
}

export class NewsObject extends DurableObject<Env> {
	async hung(): Promise<HungEdition | null> {
		return (await this.ctx.storage.get<HungEdition>('hung')) ?? null;
	}

	async choices(): Promise<NewsDeskAnswer> {
		const now = Date.now();
		await this.ctx.storage.put('opened', now);
		// the first look, or the first after a long time away: ask now, and every day from here
		const { candidates, silent, at } =
			(await this.ctx.storage.getAlarm()) === null ? await this.#ask(now) : await this.#kept();
		return { state: 'open', candidates, silent, askedAt: at, hungAt: (await this.hung())?.at ?? null };
	}

	async hang(picks: readonly Pick[]): Promise<NewsDeskAnswer> {
		const stories = hangUp(picks, (await this.#kept()).candidates, sourceName);
		if (!stories) return { state: 'stale' };
		await this.ctx.storage.put('hung', { at: Date.now(), stories } satisfies HungEdition);
		return { state: 'hung' };
	}

	/** Once a day, for as long as the owner looks in; the sources are not asked for nobody. */
	override async alarm(): Promise<void> {
		const now = Date.now();
		const opened = (await this.ctx.storage.get<number>('opened')) ?? 0;
		if (now - opened < FORGOTTEN_MS) await this.#ask(now);
	}

	async #kept(): Promise<Choices> {
		return (await this.ctx.storage.get<Choices>('choices')) ?? { at: 0, candidates: [], silent: [] };
	}

	/** Asks every source, and sets the next time first, so that nothing that goes wrong asks them more often. */
	async #ask(now: number): Promise<Choices> {
		await this.ctx.storage.setAlarm(now + DAY_MS);
		const answers = await Promise.all(SOURCES.map(async (s) => ({ s, items: await this.#read(s) })));
		const silent = answers.filter(({ items }) => items.length === 0).map(({ s }) => s.name);
		// when nobody answers the trouble is likely ours, and a day is long to wait
		if (silent.length === SOURCES.length) await this.ctx.storage.setAlarm(now + HOUR_MS);
		const fresh = answers.flatMap(({ s, items }) => items.map((i) => ({ ...i, source: s.id })));
		// a feed holds only its latest, so yesterday's suggestions stay until they are a week old or have hung
		const before = (await this.#kept()).candidates;
		const hung = new Set((await this.hung())?.stories.map((s) => s.url));
		const candidates = sift(
			[...fresh, ...before].filter((i) => !hung.has(i.url)),
			now,
		);
		const choices = { at: now, candidates, silent };
		await this.ctx.storage.put('choices', choices);
		return choices;
	}

	/** A source that does not answer in time, or not with a feed, has nothing today; the others still do. */
	async #read(source: Source): Promise<FeedItem[]> {
		const test = this.env.EVERROOM_E2E_FEED;
		if (test) return readFeed(test, source.host);
		try {
			const response = await fetch(source.feed, {
				headers: { accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' },
				signal: AbortSignal.timeout(PATIENCE_MS),
			});
			return response.ok ? readFeed(await readSome(response, MAX_FEED), source.host) : [];
		} catch {
			return [];
		}
	}
}
