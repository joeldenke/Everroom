import { describe, expect, it } from 'vitest';
import { cardOf, rankOf, type Suit } from '../cards.js';
import { fits, vandtia, type VandtiaMove, type VandtiaState } from './rules.js';

const c = (rank: number, suit: Suit = 'hearts'): number => cardOf(suit, rank);
type Cards = Partial<Record<'hand' | 'up' | 'down', number[]>>;
/** A game in play where the first player is on turn. */
const game = (players: Cards[], rest: Partial<VandtiaState> = {}): VandtiaState => ({
	phase: 'play',
	players: players.map((p, i) => ({ id: i + 1, hand: [], up: [], down: [], ready: true, ...p })),
	stock: [],
	pile: [],
	turn: 1,
	order: [],
	...rest,
});
/** A small seeded generator, so every run deals the same. */
function seeded(seed: number): () => number {
	let a = seed;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
const never = (): number => 0;
const act = (s: VandtiaState, id: number, move: VandtiaMove) => {
	expect(vandtia.legal(s, id, move)).toBe(true);
	return vandtia.apply(s, id, move, never);
};
const all = (s: VandtiaState): number[] => [
	...s.stock,
	...s.pile,
	...s.players.flatMap((p) => [...p.hand, ...p.up, ...p.down]),
];

describe('dealing and swapping', () => {
	it('deals three hidden, three open and three in the hand from one deck', () => {
		const s = vandtia.setup([4, 7], seeded(1));
		expect(s.players.map((p) => [p.id, p.hand.length, p.up.length, p.down.length])).toEqual([
			[4, 3, 3, 3],
			[7, 3, 3, 3],
		]);
		expect(new Set(all(s)).size).toBe(52);
	});

	it('lets a player swap until it is ready, and the lowest card begins, twos and tens aside', () => {
		let s = game(
			[
				{ hand: [c(9), c(2), c(10)], up: [c(4)] },
				{ hand: [c(5), c(14), c(13)], up: [c(3)] },
			],
			{ phase: 'swap', turn: null },
		);
		for (const p of s.players) p.ready = false;
		expect(vandtia.waiting(s)).toEqual([1, 2]);
		expect(vandtia.legal(s, 1, { do: 'play', cards: [c(9)] })).toBe(false);
		s = act(s, 1, { do: 'swap', hand: c(9), up: c(4) }).state;
		expect(s.players[0]).toMatchObject({ hand: [c(4), c(2), c(10)], up: [c(9)] });
		s = act(s, 1, { do: 'ready' }).state;
		expect(vandtia.legal(s, 1, { do: 'swap', hand: c(4), up: c(9) })).toBe(false);
		const { state, events } = act(s, 2, { do: 'ready' });
		expect(state).toMatchObject({ phase: 'play', turn: 1 });
		expect(events).toEqual([{ e: 'begin', id: 1 }]);
	});
});

describe('laying cards', () => {
	it('takes the same rank or higher, and twos and tens on anything', () => {
		expect(fits(c(3), undefined)).toBe(true);
		expect(fits(c(7), c(7, 'clubs'))).toBe(true);
		expect(fits(c(6), c(7))).toBe(false);
		expect(fits(c(2), c(14))).toBe(true);
		expect(fits(c(10), c(14))).toBe(true);
		expect(fits(c(3), c(2))).toBe(true);
	});

	it('takes several of one rank, fills the hand and passes the turn', () => {
		const pair = [c(5), c(5, 'clubs')];
		const s = game([{ hand: [...pair, c(8)] }, { hand: [c(9)] }], { stock: [c(3), c(4), c(6)] });
		expect(vandtia.legal(s, 1, { do: 'play', cards: [c(5), c(8)] })).toBe(false);
		expect(vandtia.legal(s, 1, { do: 'play', cards: [c(5), c(5)] })).toBe(false);
		expect(vandtia.legal(s, 1, { do: 'play', cards: [] })).toBe(false);
		expect(vandtia.legal(s, 2, { do: 'play', cards: [c(9)] })).toBe(false);
		const { state } = act(s, 1, { do: 'play', cards: pair });
		expect(state).toMatchObject({ pile: pair, turn: 2, stock: [c(3)] });
		expect(state.players[0].hand).toEqual([c(8), c(6), c(4)]);
	});

	it('turns the pile with a ten, and the same player goes on', () => {
		const s = game([{ hand: [c(10), c(3)] }, { hand: [c(9)] }], { pile: [c(14)] });
		const { state, events } = act(s, 1, { do: 'play', cards: [c(10)] });
		expect(state).toMatchObject({ pile: [], turn: 1 });
		expect(events.map((e) => e.e)).toEqual(['play', 'turned']);
	});

	it('turns the pile with four of a kind, whoever laid them', () => {
		const pile = [c(7), c(7, 'clubs'), c(7, 'spades')];
		const s = game([{ hand: [c(7, 'diamonds'), c(3)] }, { hand: [c(9)] }], { pile });
		expect(act(s, 1, { do: 'play', cards: [c(7, 'diamonds')] }).state).toMatchObject({ pile: [], turn: 1 });
	});
});

describe('when nothing fits', () => {
	const stuck = game([{ hand: [c(4)] }, { hand: [c(9)] }], { pile: [c(13)], stock: [c(5), c(14)] });

	it('takes the pile, but only then', () => {
		expect(act(stuck, 1, { do: 'take' }).state).toMatchObject({ pile: [], turn: 2 });
		expect(act(stuck, 1, { do: 'take' }).state.players[0].hand).toEqual([c(4), c(13)]);
		const free = game([{ hand: [c(14)] }, { hand: [c(9)] }], { pile: [c(13)], stock: [c(5)] });
		expect(vandtia.legal(free, 1, { do: 'take' })).toBe(false);
		expect(vandtia.legal(free, 1, { do: 'chance' })).toBe(false);
	});

	it('may chance the top card of the stock', () => {
		const lucky = act(stuck, 1, { do: 'chance' });
		expect(lucky.events[0]).toEqual({ e: 'chance', id: 1, card: c(14), fits: true });
		expect(lucky.state).toMatchObject({ pile: [c(13), c(14)], turn: 2 });
		const unlucky = act({ ...stuck, stock: [c(5)] }, 1, { do: 'chance' }).state;
		expect(unlucky).toMatchObject({ pile: [], turn: 2, stock: [] });
		expect(unlucky.players[0].hand).toEqual([c(4), c(13), c(5)]);
		expect(vandtia.legal({ ...stuck, stock: [] }, 1, { do: 'chance' })).toBe(false);
	});
});

describe('the end', () => {
	it('plays the open cards once the hand is empty, and the hidden ones last and blind', () => {
		const s = game([{ up: [c(8)], down: [c(4), c(9)] }, { hand: [c(9)] }], { pile: [c(5)] });
		expect(vandtia.legal(s, 1, { do: 'blind', at: 0 })).toBe(false);
		const next = { ...act(s, 1, { do: 'play', cards: [c(8)] }).state, turn: 1 };
		expect(vandtia.legal(next, 1, { do: 'blind', at: 2 })).toBe(false);
		const miss = act(next, 1, { do: 'blind', at: 0 }).state;
		expect(miss.players[0]).toMatchObject({ hand: [c(5), c(8), c(4)], down: [c(9)] });
		expect(act(next, 1, { do: 'blind', at: 1 }).state).toMatchObject({ pile: [c(5), c(8), c(9)], turn: 2 });
	});

	it('goes on until one is left, passing over those who are out, even after a ten', () => {
		const s = game([{ hand: [c(10)] }, { hand: [c(9)] }, { hand: [c(3), c(4)] }]);
		const first = act(s, 1, { do: 'play', cards: [c(10)] });
		expect(first.events.map((e) => e.e)).toEqual(['play', 'turned', 'out']);
		expect(first.state.turn).toBe(2);
		const { state } = act(first.state, 2, { do: 'play', cards: [c(9)] });
		expect(vandtia.outcome(first.state)).toBeNull();
		expect(vandtia.outcome(state)).toEqual({ order: [1, 2], last: 3 });
		expect(vandtia.waiting(state)).toEqual([]);
	});

	it('goes on without a player who leaves, and ends with no loser when too few stay', () => {
		const s = game([{ hand: [c(4)] }, { hand: [c(9)] }, { hand: [c(3)] }]);
		const two = vandtia.leave(s, 1).state;
		expect(two).toMatchObject({ turn: 2, phase: 'play' });
		expect(vandtia.outcome(vandtia.leave(two, 2).state)).toEqual({ order: [], last: null });
	});

	it('begins when the only one not ready leaves', () => {
		const s = game([{ hand: [c(4)] }, { hand: [c(9)] }, { hand: [c(3)] }], { phase: 'swap', turn: null });
		s.players[2].ready = false;
		expect(vandtia.leave(s, 3).state).toMatchObject({ phase: 'play', turn: 1 });
	});
});

describe('what is seen and sent', () => {
	const s = vandtia.setup([1, 2, 3], seeded(5));

	it('shows a hand only to its player and hidden cards to nobody', () => {
		expect(vandtia.view(s, null).hand).toBeNull();
		for (const id of [null, 1, 2, 3]) {
			const text = JSON.stringify(vandtia.view(s, id));
			const v = vandtia.view(s, id);
			const seen = new Set([...(v.hand ?? []), ...v.pile, ...v.players.flatMap((p) => p.up)]);
			const mine = s.players.find((p) => p.id === id)?.hand ?? [];
			expect(seen).toEqual(new Set([...mine, ...s.players.flatMap((p) => p.up)]));
			expect(text).not.toContain('"stock":[');
		}
	});

	it('reads back its own views, moves and events, and nothing else', () => {
		for (const id of [null, 2]) {
			const v = vandtia.view(s, id);
			expect(vandtia.parseView(JSON.parse(JSON.stringify(v)))).toEqual(v);
		}
		const moves: VandtiaMove[] = [
			{ do: 'swap', hand: 1, up: 2 },
			{ do: 'ready' },
			{ do: 'play', cards: [1, 14] },
			{ do: 'blind', at: 2 },
			{ do: 'chance' },
			{ do: 'take' },
		];
		for (const m of moves) expect(vandtia.parseMove(m)).toEqual(m);
		for (const bad of [
			null,
			{},
			{ do: 'play', cards: [52] },
			{ do: 'play', cards: [1, 2, 3, 4, 5] },
			{ do: 'blind', at: -1 },
		])
			expect(vandtia.parseMove(bad)).toBeNull();
		expect(vandtia.parseEvent({ e: 'chance', id: 1, card: 99, fits: true })).toBeNull();
		expect(vandtia.parseView({ ...vandtia.view(s, 1), hand: ['x'] })).toBeNull();
	});
});

it('plays whole games to an end, never losing or doubling a card', () => {
	for (let seed = 1; seed <= 60; seed++) {
		const random = seeded(seed);
		const ids = Array.from({ length: 2 + (seed % 4) }, (_, i) => i + 1);
		let s = vandtia.setup(ids, random);
		for (const id of ids) s = act(s, id, { do: 'ready' }).state;
		let turned = 0;
		let moves = 0;
		while (!vandtia.outcome(s)) {
			expect(++moves).toBeLessThan(5000);
			const [id] = vandtia.waiting(s);
			const v = vandtia.view(s, id);
			const open = v.hand?.length ? v.hand : (v.players.find((p) => p.id === id)?.up ?? []);
			const options: VandtiaMove[] = [
				...open.map((card) => ({ do: 'play', cards: open.filter((o) => rankOf(o) === rankOf(card)) }) as const),
				{ do: 'blind', at: 0 },
				{ do: 'chance' },
				{ do: 'take' },
			];
			const move = options.find((o) => vandtia.legal(s, id, o));
			if (!move) throw new Error(`nobody can move, seed ${String(seed)}`);
			const before = all(s).length;
			const { state, events } = vandtia.apply(s, id, move, random);
			if (events.some((e) => e.e === 'turned')) turned++;
			else expect(all(state).length).toBe(before);
			expect(new Set(all(state)).size).toBe(all(state).length);
			s = state;
		}
		expect(turned).toBeGreaterThan(0);
		expect(vandtia.outcome(s)?.order).toHaveLength(ids.length - 1);
	}
});
