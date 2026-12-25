// Vändtia: get rid of all your cards. Three lie face down in front of each player, three face up on top of them and
// three are in the hand. A card must be as high as the pile's or higher; a two goes on anything, a ten goes on
// anything and turns the pile, and so do four of a kind. docs/specs/world.md (Card games) has the rules in words.
import { byRank, isCard, rankOf, shuffled } from '../cards.js';
import type { Game, Outcome, Random, Step } from '../game.js';
import { isCount, isId, isList, isRaw } from '../read.js';

const EACH = 3;
const TWO = 2;
const TEN = 10;
/** How many of the pile's top cards a view shows: enough to see four of a kind coming. */
const SHOWN = 4;

interface Player {
	readonly id: number;
	hand: number[];
	up: number[];
	down: number[];
	/** Done swapping cards before the first turn. */
	ready: boolean;
}

export interface VandtiaState {
	phase: 'swap' | 'play' | 'over';
	players: Player[];
	stock: number[];
	/** The last card is on top. */
	pile: number[];
	turn: number | null;
	order: number[];
}

export type VandtiaMove =
	/** Before the first turn: a card in the hand changes place with one that lies face up. */
	| { readonly do: 'swap'; readonly hand: number; readonly up: number }
	| { readonly do: 'ready' }
	/** One or more cards of the same rank, from the hand, or from the table once the hand is empty. */
	| { readonly do: 'play'; readonly cards: readonly number[] }
	/** One of the face-down cards, when nothing else is left. */
	| { readonly do: 'blind'; readonly at: number }
	/** Nothing fits: turn the stock's top card and hope. */
	| { readonly do: 'chance' }
	/** Nothing fits: take the pile. */
	| { readonly do: 'take' };

export type VandtiaEvent =
	| { readonly e: 'begin'; readonly id: number }
	| { readonly e: 'play'; readonly id: number; readonly cards: readonly number[] }
	| { readonly e: 'blind' | 'chance'; readonly id: number; readonly card: number; readonly fits: boolean }
	/** The pile was turned: the same player goes on. */
	| { readonly e: 'turned' | 'take' | 'out' | 'left'; readonly id: number };

export interface VandtiaSeat {
	readonly id: number;
	/** How many cards are in the hand. */
	readonly hand: number;
	readonly up: readonly number[];
	readonly down: number;
	readonly ready: boolean;
}

export interface VandtiaView {
	readonly phase: 'swap' | 'play' | 'over';
	readonly turn: number | null;
	readonly stock: number;
	/** The pile's top cards, the last one on top. */
	readonly pile: readonly number[];
	readonly piled: number;
	readonly players: readonly VandtiaSeat[];
	/** One's own hand, sorted; null for a watcher. */
	readonly hand: readonly number[] | null;
}

/** Whether a card may be laid on the pile's top card (undefined: an empty pile). */
export function fits(card: number, top: number | undefined): boolean {
	const rank = rankOf(card);
	return top === undefined || rank === TWO || rank === TEN || rank >= rankOf(top);
}

const isOut = (p: Player): boolean => p.hand.length + p.up.length + p.down.length === 0;
/** The open cards a player plays from: the hand, then those lying face up. */
const openCards = (p: Player): number[] => (p.hand.length > 0 ? p.hand : p.up);
const isStuck = (s: VandtiaState, p: Player): boolean => {
	const open = openCards(p);
	return open.length > 0 && !open.some((c) => fits(c, s.pile.at(-1)));
};

function legal(s: VandtiaState, id: number, move: VandtiaMove): boolean {
	const p = s.players.find((x) => x.id === id);
	if (!p) return false;
	if (move.do === 'swap')
		return s.phase === 'swap' && !p.ready && p.hand.includes(move.hand) && p.up.includes(move.up);
	if (move.do === 'ready') return s.phase === 'swap' && !p.ready;
	if (s.phase !== 'play' || s.turn !== id) return false;
	switch (move.do) {
		case 'play': {
			const { cards } = move;
			const open = openCards(p);
			return (
				cards.length > 0 &&
				new Set(cards).size === cards.length &&
				cards.every((c) => open.includes(c) && rankOf(c) === rankOf(cards[0])) &&
				fits(cards[0], s.pile.at(-1))
			);
		}
		case 'blind':
			return openCards(p).length === 0 && move.at < p.down.length;
		case 'chance':
			return isStuck(s, p) && s.stock.length > 0;
		case 'take':
			return isStuck(s, p);
	}
}

/** The next player after `id`, in seat order, who still has cards. */
function after(s: VandtiaState, id: number): number | null {
	const at = s.players.findIndex((p) => p.id === id);
	const round = [...s.players.slice(at + 1), ...s.players.slice(0, at)];
	return round.find((p) => !isOut(p))?.id ?? null;
}

/** Ends the game when at most one player still has cards. */
function settle(s: VandtiaState): void {
	if (s.players.filter((p) => !isOut(p)).length > 1) return;
	s.phase = 'over';
	s.turn = null;
}

/** Everyone is ready: whoever holds the lowest card, twos and tens aside, goes first. */
function begin(s: VandtiaState, events: VandtiaEvent[]): void {
	if (s.phase !== 'swap' || !s.players.every((p) => p.ready)) return;
	const lowest = (p: Player): number =>
		Math.min(99, ...p.hand.map(rankOf).filter((rank) => rank !== TWO && rank !== TEN));
	const first = s.players.reduce((a, b) => (lowest(b) < lowest(a) ? b : a));
	s.phase = 'play';
	s.turn = first.id;
	events.push({ e: 'begin', id: first.id });
}

/** Cards have been laid: turns the pile, fills the hand, and passes the turn on. */
function laid(s: VandtiaState, p: Player, events: VandtiaEvent[]): void {
	const ranks = s.pile.slice(-4).map(rankOf);
	const turned = ranks.at(-1) === TEN || (ranks.length === 4 && ranks.every((rank) => rank === ranks[0]));
	if (turned) {
		s.pile = [];
		events.push({ e: 'turned', id: p.id });
	}
	while (p.hand.length < EACH) {
		const card = s.stock.pop();
		if (card === undefined) break;
		p.hand.push(card);
	}
	if (isOut(p)) {
		s.order.push(p.id);
		events.push({ e: 'out', id: p.id });
	}
	if (!turned || isOut(p)) s.turn = after(s, p.id);
	settle(s);
}

function takePile(s: VandtiaState, p: Player): void {
	p.hand.push(...s.pile);
	s.pile = [];
	s.turn = after(s, p.id);
}

function apply(state: VandtiaState, id: number, move: VandtiaMove): Step<VandtiaState, VandtiaEvent> {
	const s = structuredClone(state);
	const events: VandtiaEvent[] = [];
	const p = s.players.find((x) => x.id === id);
	if (!p) return { state, events };
	switch (move.do) {
		case 'swap':
			p.hand = p.hand.map((c) => (c === move.hand ? move.up : c));
			p.up = p.up.map((c) => (c === move.up ? move.hand : c));
			break;
		case 'ready':
			p.ready = true;
			begin(s, events);
			break;
		case 'play':
			p.hand = p.hand.filter((c) => !move.cards.includes(c));
			p.up = p.up.filter((c) => !move.cards.includes(c));
			s.pile.push(...move.cards);
			events.push({ e: 'play', id, cards: move.cards });
			laid(s, p, events);
			break;
		case 'blind':
		case 'chance': {
			const [card] = move.do === 'blind' ? p.down.splice(move.at, 1) : s.stock.splice(-1);
			const ok = fits(card, s.pile.at(-1));
			s.pile.push(card);
			events.push({ e: move.do, id, card, fits: ok });
			if (ok) laid(s, p, events);
			else takePile(s, p);
			break;
		}
		case 'take':
			takePile(s, p);
			events.push({ e: 'take', id });
	}
	return { state: s, events };
}

function leave(state: VandtiaState, id: number): Step<VandtiaState, VandtiaEvent> {
	const s = structuredClone(state);
	const p = s.players.find((x) => x.id === id);
	if (!p) return { state, events: [] };
	const events: VandtiaEvent[] = [{ e: 'left', id }];
	if (s.turn === id) s.turn = after(s, id);
	s.players = s.players.filter((x) => x.id !== id);
	begin(s, events);
	settle(s);
	return { state: s, events };
}

function setup(players: readonly number[], random: Random): VandtiaState {
	const stock = shuffled(random);
	const deal = (): number[] => stock.splice(-EACH);
	return {
		phase: 'swap',
		players: players.map((id) => ({ id, down: deal(), up: deal(), hand: deal(), ready: false })),
		stock,
		pile: [],
		turn: null,
		order: [],
	};
}

function outcome(s: VandtiaState): Outcome | null {
	if (s.phase !== 'over') return null;
	const left = s.players.find((p) => !isOut(p));
	// with nobody finished, the others just left: nobody lost
	return { order: s.order, last: s.order.length > 0 ? (left?.id ?? null) : null };
}

function view(s: VandtiaState, id: number | null): VandtiaView {
	const me = s.players.find((p) => p.id === id);
	return {
		phase: s.phase,
		turn: s.turn,
		stock: s.stock.length,
		pile: s.pile.slice(-SHOWN),
		piled: s.pile.length,
		players: s.players.map((p) => ({
			id: p.id,
			hand: p.hand.length,
			up: p.up,
			down: p.down.length,
			ready: p.ready,
		})),
		hand: me ? [...me.hand].sort(byRank) : null,
	};
}

function waiting(s: VandtiaState): readonly number[] {
	if (s.phase === 'swap') return s.players.filter((p) => !p.ready).map((p) => p.id);
	return s.turn === null ? [] : [s.turn];
}

function parseMove(x: unknown): VandtiaMove | null {
	if (!isRaw(x)) return null;
	switch (x.do) {
		case 'swap':
			return isCard(x.hand) && isCard(x.up) ? { do: 'swap', hand: x.hand, up: x.up } : null;
		case 'play':
			return isList(x.cards, isCard, 4) ? { do: 'play', cards: x.cards } : null;
		case 'blind':
			return isCount(x.at) ? { do: 'blind', at: x.at } : null;
		case 'ready':
		case 'chance':
		case 'take':
			return { do: x.do };
		default:
			return null;
	}
}

function parseEvent(x: unknown): VandtiaEvent | null {
	if (!isRaw(x) || !isId(x.id)) return null;
	const { id } = x;
	switch (x.e) {
		case 'play':
			return isList(x.cards, isCard, 4) ? { e: 'play', id, cards: x.cards } : null;
		case 'blind':
		case 'chance':
			return isCard(x.card) ? { e: x.e, id, card: x.card, fits: x.fits === true } : null;
		case 'begin':
		case 'turned':
		case 'take':
		case 'out':
		case 'left':
			return { e: x.e, id };
		default:
			return null;
	}
}

function isSeat(x: unknown): x is VandtiaSeat {
	return (
		isRaw(x) &&
		isId(x.id) &&
		isCount(x.hand) &&
		isList(x.up, isCard, EACH) &&
		isCount(x.down) &&
		x.down <= EACH &&
		typeof x.ready === 'boolean'
	);
}

function parseView(x: unknown): VandtiaView | null {
	if (!isRaw(x) || (x.phase !== 'swap' && x.phase !== 'play' && x.phase !== 'over')) return null;
	const { phase, turn, stock, pile, piled, players, hand } = x;
	if (turn !== null && !isId(turn)) return null;
	if (!isCount(stock) || !isList(pile, isCard, SHOWN) || !isCount(piled)) return null;
	if (!isList(players, isSeat, vandtia.players.max)) return null;
	if (hand !== null && !isList(hand, isCard, 52)) return null;
	return { phase, turn, stock, pile, piled, players, hand };
}

export const vandtia: Game<VandtiaState, VandtiaMove, VandtiaView, VandtiaEvent> = {
	players: { min: 2, max: 5 },
	setup,
	legal,
	apply,
	leave,
	waiting,
	view,
	outcome,
	parseMove,
	parseView,
	parseEvent,
};
