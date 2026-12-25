// The good news on the square: five a day, the first on the placard by the café's door and the rest on the notice
// board. For now made-up examples set in the town itself, marked as examples wherever they are shown; real news
// takes their place in the same shape (roadmap 7g).
import { m } from '#lib/paraglide/messages.js';

export interface Story {
	readonly id: string;
	readonly headline: string;
	/** A sentence or two of our own about it. */
	readonly text: string;
}

/** What hangs on the square: the words the 3D view draws and the reader shows. */
export interface Edition {
	readonly title: string;
	/** Printed on every paper, so nobody takes an example for news. */
	readonly mark: string;
	readonly lead: Story;
	readonly notes: readonly [Story, Story, Story, Story];
}

export const edition = (): Edition => ({
	title: m.news_title(),
	mark: m.news_example(),
	lead: { id: 'otter', headline: m.news_otter(), text: m.news_otter_text() },
	notes: [
		{ id: 'library', headline: m.news_library(), text: m.news_library_text() },
		{ id: 'playground', headline: m.news_playground(), text: m.news_playground_text() },
		{ id: 'swimmer', headline: m.news_swimmer(), text: m.news_swimmer_text() },
		{ id: 'linden', headline: m.news_linden(), text: m.news_linden_text() },
	],
});
