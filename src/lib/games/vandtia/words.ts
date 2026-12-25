// What happened in vändtia, for the live region and the line above the cards.
import { m } from '../../paraglide/messages.js';
import { cardName, cardNames } from '../words.js';
import type { VandtiaEvent } from './rules.js';

export function vandtiaNews(event: VandtiaEvent, nameOf: (id: number) => string): string {
	const guest = nameOf(event.id);
	switch (event.e) {
		case 'begin':
			return m.vandtia_news_begin({ guest });
		case 'play':
			return m.vandtia_news_play({ guest, cards: cardNames(event.cards) });
		case 'blind':
		case 'chance': {
			const tell = event.e === 'blind' ? m.vandtia_news_blind : m.vandtia_news_chance;
			const text = tell({ guest, card: cardName(event.card) });
			return event.fits ? text : `${text} ${m.vandtia_news_miss()}`;
		}
		case 'turned':
			return m.vandtia_news_turned();
		case 'take':
			return m.vandtia_news_take({ guest });
		case 'out':
			return m.vandtia_news_out({ guest });
		case 'left':
			return m.vandtia_news_left({ guest });
	}
}
