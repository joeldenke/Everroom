// A deck of 52 as plain numbers 0–51: thirteen of each suit, the two first and the ace (14) last.
import type { Random } from './game.js';

export const SUITS = ['hearts', 'spades', 'diamonds', 'clubs'] as const;
export type Suit = (typeof SUITS)[number];

export const isCard = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x < 52;
/** 2–10, then 11 jack, 12 queen, 13 king, 14 ace. */
export const rankOf = (card: number): number => 2 + (card % 13);
export const suitOf = (card: number): Suit => SUITS[Math.floor(card / 13)] ?? 'clubs';
export const cardOf = (suit: Suit, rank: number): number => SUITS.indexOf(suit) * 13 + rank - 2;
export const byRank = (a: number, b: number): number => rankOf(a) - rankOf(b) || a - b;

export function shuffled(random: Random): number[] {
	const deck = Array.from({ length: 52 }, (_, i) => i);
	for (let left = deck.length; left > 0; left--) {
		const [card] = deck.splice(Math.floor(random() * left), 1);
		deck.push(card);
	}
	return deck;
}
