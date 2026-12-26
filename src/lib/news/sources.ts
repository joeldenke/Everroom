// Where the good news comes from: open Swedish sites with a feed, asked once a day (ADR 0014, with what each of them
// says about it). Only a headline, the source's name and a link are ever shown; a source that says no is taken out here.

export interface Source {
	readonly id: string;
	/** As printed under each story. */
	readonly name: string;
	readonly feed: string;
	/** Links must lead here. */
	readonly host: string;
}

export const SOURCES: readonly Source[] = [
	{ id: 'svt', name: 'SVT Nyheter', feed: 'https://www.svt.se/rss.xml', host: 'svt.se' },
	{ id: 'forskning', name: 'Forskning.se', feed: 'https://forskning.se/feed/', host: 'forskning.se' },
	{ id: 'extrakt', name: 'Extrakt', feed: 'https://www.extrakt.se/feed/', host: 'extrakt.se' },
	{ id: 'natur', name: 'Sveriges Natur', feed: 'https://www.sverigesnatur.org/feed/', host: 'sverigesnatur.org' },
	{ id: 'lund', name: 'Lunds universitet', feed: 'https://www.lu.se/nyheter-och-press/rss', host: 'lu.se' },
];
export const sourceName = (id: string): string => SOURCES.find((s) => s.id === id)?.name ?? id;
