// The four suits as drawings in a 24 × 24 box, shared by the cards on the screen and on the 3D table.
import type { Suit } from './cards.js';

export const SUIT_PATHS: Readonly<Record<Suit, string>> = {
	hearts: 'M12 21C5 15.5 2.5 12 2.5 8.3A5 5 0 0 1 12 6.2a5 5 0 0 1 9.5 2.1C21.5 12 19 15.5 12 21Z',
	diamonds: 'M12 2 20 12 12 22 4 12Z',
	spades: 'M12 2C6 8 3 10.7 3 14a4.4 4.4 0 0 0 7.8 2.7L9 22h6l-1.8-5.3A4.4 4.4 0 0 0 21 14C21 10.7 18 8 12 2Z',
	clubs: 'M12 2a4.5 4.5 0 0 0-3.9 6.7A4.5 4.5 0 1 0 10.9 15.5L9 22h6l-1.9-6.5A4.5 4.5 0 1 0 15.9 8.7 4.5 4.5 0 0 0 12 2Z',
};
export const isRed = (suit: Suit): boolean => suit === 'hearts' || suit === 'diamonds';
