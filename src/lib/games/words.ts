// Cards in the guest's own language: "hjärter dam", "queen of hearts".
import { m } from '../paraglide/messages.js';
import { getLocale } from '../paraglide/runtime.js';
import { rankOf, suitOf, type Suit } from './cards.js';

/** Here, in a small part of its own, so that a game's drawing does not load the whole room for one line. */
export const yourTurn = (): string => m.vandtia_your_turn();

const SUIT: Record<Suit, () => string> = {
	hearts: m.card_hearts,
	spades: m.card_spades,
	diamonds: m.card_diamonds,
	clubs: m.card_clubs,
};
const NAMES = new Map([
	[11, { name: m.card_jack, index: m.card_index_jack }],
	[12, { name: m.card_queen, index: m.card_index_queen }],
	[13, { name: m.card_king, index: m.card_index_king }],
	[14, { name: m.card_ace, index: m.card_index_ace }],
]);

export const upperFirst = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

export function cardName(card: number): string {
	const rank = rankOf(card);
	return m.card_named({ suit: SUIT[suitOf(card)](), rank: NAMES.get(rank)?.name() ?? String(rank) });
}

/** What stands in the card's corner. */
export const cardIndex = (card: number): string => {
	const rank = rankOf(card);
	return NAMES.get(rank)?.index() ?? String(rank);
};

export const cardNames = (cards: readonly number[]): string =>
	new Intl.ListFormat(getLocale(), { type: 'conjunction' }).format(cards.map(cardName));
