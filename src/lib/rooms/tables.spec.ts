import { describe, expect, it } from 'vitest';
import type { VandtiaState } from '../games/vandtia/rules.js';
import { SEATS } from '../world/layout.js';
import { parseRoomSays, write, type GuestSays, type RoomSays, type TableOf } from './protocol.js';
import { HELD_MS, Room, type Member, type Post } from './room.js';
import { QUIET_MS, type Ask, type Table } from './tables.js';

const tag = (n: number): string => String(n).padStart(32, '0');
const hello = (blocks: string[] = []): Extract<GuestSays, { t: 'hello' }> => ({
	t: 'hello',
	cup: false,
	key: tag(99),
	look: { animal: 'fox', scarf: 'moss' },
	blocks,
	move: null,
});
const TABLE = 'windowMiddle';
const chairs = SEATS.filter((s) => s.place === TABLE).map((s) => s.id);
const sit = (seat: string): GuestSays => ({ t: 'move', move: { do: 'sit', from: [0, 0, 0], seat } });
const stand: GuestSays = { t: 'move', move: { do: 'be', from: [0, 0, 0] } };
const asks = (ask: Ask): GuestSays => ({ t: 'ask', ask });
const propose = asks({ do: 'propose', game: 'vandtia' });

/** What each guest last heard about its table. */
function listener() {
	const heard = new Map<number, TableOf<'vandtia'> | null>();
	return {
		hear(posts: readonly Post[]) {
			for (const { to, say } of posts)
				if (say.t === 'table' && say.table?.game !== 'airhockey') heard.set(to, say.table);
		},
		of: (id: number) => heard.get(id),
	};
}

/** Guests 1, 2 and 3 at one table, and 4 walking about. */
function cafe(tables: (readonly [string, Table])[] = []) {
	const members = [1, 2, 3, 4].map((id, i): Member => ({
		id,
		tag: tag(id),
		look: { animal: 'fox', scarf: 'moss' },
		move: i < 3 ? { do: 'sit', from: [0, 0, 0], seat: chairs[i] } : { do: 'be', from: [0, 0, 0] },
		since: 0,
		cup: false,
		blocks: [],
		signs: [],
		reports: 0,
		heldUntil: null,
	}));
	const room = new Room('cafe', 1, members, () => 0.42, tables);
	const seen = listener();
	const say = (id: number, what: GuestSays, now = 0): Post[] => {
		const { posts } = room.hear(id, what, now);
		seen.hear(posts);
		return posts;
	};
	return { room, seen, say };
}
function playing() {
	const c = cafe();
	c.say(1, propose);
	c.say(2, asks({ do: 'join' }));
	c.say(1, asks({ do: 'start' }));
	return c;
}
const ready = asks({ do: 'move', move: { do: 'ready' } });

describe('starting a game', () => {
	it('is proposed by one, joined by others and started by the one who proposed', () => {
		const { seen, say } = cafe();
		const posts = say(1, propose);
		expect(posts.map((p) => p.to).sort()).toEqual([1, 2, 3]);
		expect(seen.of(2)).toMatchObject({ stage: 'proposed', by: 1, view: null });
		expect(say(1, asks({ do: 'start' }))).toEqual([]);
		say(2, asks({ do: 'join' }));
		expect(say(2, asks({ do: 'start' }))).toEqual([]);
		say(1, asks({ do: 'start' }));
		expect(seen.of(1)).toMatchObject({ stage: 'playing', waiting: [1, 2] });
		expect(seen.of(1)?.view?.hand).toHaveLength(3);
		// the third did not join: it watches, and sees no hand
		expect(seen.of(3)?.view?.hand).toBeNull();
	});

	it('is only for guests at a table, and one game at a time', () => {
		const { say } = playing();
		expect(say(4, propose)).toEqual([]);
		expect(say(3, propose)).toEqual([]);
		expect(say(3, asks({ do: 'join' }))).toEqual([]);
	});

	it('passes a proposal on when its guest leaves, and drops it when nobody is in', () => {
		const { seen, say } = cafe();
		say(1, propose);
		say(2, asks({ do: 'join' }));
		say(1, stand);
		expect(seen.of(1)).toBeNull();
		expect(seen.of(2)).toMatchObject({ by: 2 });
		say(2, asks({ do: 'leave' }));
		expect(seen.of(3)).toBeNull();
	});
});

describe('while it is played', () => {
	it('never sends a hand to anyone else', () => {
		const { room, seen } = playing();
		const [[, table]] = room.unsaved();
		if (table?.stage.at !== 'playing') throw new Error('not playing');
		for (const p of (table.stage.state as VandtiaState).players)
			for (const id of [1, 2, 3])
				if (id !== p.id) {
					const text = JSON.stringify(seen.of(id));
					expect(text).not.toContain(JSON.stringify([...p.hand].sort((a, b) => a - b)));
					expect(text).not.toContain(JSON.stringify(p.down));
				}
	});

	it('ignores a move that is not allowed', () => {
		const { say } = playing();
		expect(say(1, asks({ do: 'move', move: { do: 'take' } }))).toEqual([]);
		expect(say(3, ready)).toEqual([]);
	});

	it('shows someone who sits down the game as a watcher, and nothing to those elsewhere', () => {
		const { say, seen } = playing();
		say(3, stand);
		const posts = say(4, sit(chairs[2]));
		expect(posts.filter((p) => p.say.t === 'table').map((p) => p.to)).toEqual([4]);
		expect(seen.of(4)?.view?.hand).toBeNull();
	});

	it('holds a lost player its hand for two minutes and gives it back', () => {
		const { room, seen } = playing();
		const hand = seen.of(1)?.view?.hand;
		seen.hear(room.leave(1, true, 1000));
		expect(seen.of(2)?.players).toMatchObject([{ id: 1, here: false }, { here: true }]);
		seen.hear(room.join(hello(), tag(1), 2000).posts);
		expect(seen.of(1)?.view?.hand).toEqual(hand);
		expect(seen.of(2)?.players[0].here).toBe(true);
		room.leave(1, true, 3000);
		seen.hear(room.expire(3000 + HELD_MS).posts);
		expect(seen.of(2)).toMatchObject({ stage: 'over', outcome: { order: [], last: null } });
	});

	it('lets the others ask a quiet player to sit out, but not before three minutes', () => {
		const { say, seen } = playing();
		say(2, ready, 1000);
		const out = asks({ do: 'sitOut', id: 1 });
		expect(say(2, out, 1000 + QUIET_MS - 1)).toEqual([]);
		expect(say(3, out, 1000 + QUIET_MS)).toEqual([]);
		say(2, out, 1000 + QUIET_MS);
		expect(seen.of(1)).toMatchObject({ stage: 'over', players: [{ id: 2 }] });
	});

	it('takes a guest who blocks another out of the game once it gets up', () => {
		const { say, seen } = playing();
		expect(say(1, { t: 'block', id: 2 }).some((p) => p.to === 1 && p.say.t === 'up')).toBe(true);
		say(1, stand);
		expect(seen.of(2)).toMatchObject({ stage: 'over', players: [{ id: 2 }] });
	});
});

describe('afterwards', () => {
	it('forgets the cards, and one more starts as a proposal with the same players', () => {
		const { room, say, seen } = playing();
		say(1, asks({ do: 'leave' }));
		expect(JSON.stringify(room.unsaved())).not.toContain('"hand"');
		expect(say(1, asks({ do: 'again' }))).toEqual([]);
		say(2, asks({ do: 'again' }));
		say(3, asks({ do: 'join' }));
		say(2, asks({ do: 'start' }));
		expect(seen.of(1)).toMatchObject({ stage: 'playing', players: [{ id: 2 }, { id: 3 }] });
	});
});

describe('storing', () => {
	it('hands out each changed table once, and null when the table empties', () => {
		const { room, say } = playing();
		expect(room.unsaved()).toMatchObject([[TABLE, { stage: { at: 'playing' } }]]);
		expect(room.unsaved()).toEqual([]);
		for (const id of [1, 2, 3]) say(id, stand);
		expect(room.unsaved()).toEqual([[TABLE, null]]);
	});

	it('goes on after the room has slept, without players who are gone', () => {
		const { room } = playing();
		const [[id, table]] = room.unsaved();
		if (!table) throw new Error('nothing stored');
		const woken = cafe([[id, JSON.parse(JSON.stringify(table)) as Table]]);
		expect(woken.room.tidy(0)).toEqual([]);
		woken.say(1, ready);
		expect(woken.seen.of(2)).toMatchObject({ waiting: [2] });
		const alone = new Room('cafe', 1, [], () => 0, [[id, table]]);
		alone.tidy(0);
		expect(alone.unsaved()).toEqual([[TABLE, null]]);
	});
});

it('is read back by the browser as the room wrote it, in under 2 KB', () => {
	const { seen } = playing();
	for (const id of [1, 2, 3]) {
		const say: RoomSays = { t: 'table', table: seen.of(id) ?? null };
		expect(say.table).not.toBeNull();
		expect(parseRoomSays(write(say), 'cafe')).toEqual(say);
		expect(write(say).length).toBeLessThan(2048);
	}
	expect(parseRoomSays('{"t":"table","table":{"game":"poker"}}', 'cafe')).toEqual({ t: 'table', table: null });
});
