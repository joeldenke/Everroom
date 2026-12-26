// The good news on the square: five at a time, the first on the placard by the café's door and the rest on the notice
// board. The owner picks them at the news desk (/newsdesk, ADR 0013); until something real hangs there, made-up
// examples set in the town itself, marked as examples wherever they are shown.
import { m } from '#lib/paraglide/messages.js';
import { getLocale } from '#lib/paraglide/runtime.js';
import { parseHung, type Hung, type HungEdition } from '../news/edition.js';

export interface Story {
	readonly id: string;
	readonly headline: string;
	/** A sentence or two of our own about it, or nothing. */
	readonly text: string;
	/** Printed under it on every paper: its source, or that it is made up. */
	readonly mark: string;
	/** Where the source tells the whole story. */
	readonly url: string | null;
}

/** What hangs on the square: the words the 3D view draws and the reader shows. */
export interface Edition {
	readonly title: string;
	readonly intro: string;
	/** The language of the stories, when it is not the page's own. */
	readonly lang: 'sv' | null;
	readonly lead: Story;
	readonly notes: readonly Story[];
}

const example = (id: string, headline: string, text: string): Story => ({
	id,
	headline,
	text,
	mark: m.news_example(),
	url: null,
});

export const examples = (): Edition => ({
	title: m.news_title(),
	intro: m.news_intro(),
	lang: null,
	lead: example('otter', m.news_otter(), m.news_otter_text()),
	notes: [
		example('library', m.news_library(), m.news_library_text()),
		example('playground', m.news_playground(), m.news_playground_text()),
		example('swimmer', m.news_swimmer(), m.news_swimmer_text()),
		example('linden', m.news_linden(), m.news_linden_text()),
	],
});

export function realEdition({ at, stories }: HungEdition): Edition {
	const date = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'long', timeZone: 'Europe/Stockholm' }).format(at);
	const [lead, ...notes] = stories.map((s: Hung) => ({
		id: s.url,
		headline: s.headline,
		text: s.line,
		mark: s.source,
		url: s.url,
	}));
	return {
		title: m.news_title(),
		intro: m.news_intro_real({ date }),
		lang: getLocale() === 'sv' ? null : 'sv',
		lead,
		notes,
	};
}

/** What hangs there now; the examples when nothing does, or when it cannot be fetched. Never fails. */
export async function newsOnTheSquare(): Promise<Edition> {
	try {
		const response = await fetch('/rooms/news', { signal: AbortSignal.timeout(6000) });
		const hung = response.ok ? parseHung(await response.json()) : null;
		return hung ? realEdition(hung) : examples();
	} catch {
		return examples();
	}
}
