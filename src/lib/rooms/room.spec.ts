import { describe, expect, it } from 'vitest';
import { SEATS } from '../world/layout.js';
import type { GuestSays, Move, RoomSays, Sign } from './protocol.js';
import type { BoardAct } from '../games/table.js';
import { HELD_MS, Room, type Post } from './room.js';

const tag = (n: number): string => String(n).padStart(32, '0');
const hello = (extra: Partial<Extract<GuestSays, { t: 'hello' }>> = {}): Extract<GuestSays, { t: 'hello' }> => ({
	t: 'hello',
	key: tag(99),
	look: { animal: 'fox', scarf: 'moss' },
	blocks: [],
	move: null,
	cup: false,
	...extra,
});
const at = (place: string, n = 0): string => {
	const seat = SEATS.filter((s) => s.place === place).at(n);
	if (!seat) throw new Error(`no seat ${String(n)} at ${place}`);
	return seat.id;
};
const sit = (seat: string): GuestSays => ({ t: 'move', move: { do: 'sit', from: [0, 0, 0], seat } });
const sign = (s: Sign): GuestSays => ({ t: 'sign', sign: s });
const to = (posts: readonly Post[], id: number): RoomSays[] => posts.filter((p) => p.to === id).map((p) => p.say);
const kinds = (posts: readonly Post[], id: number): string[] => to(posts, id).map((s) => s.t);

function cafe(guests: number): { room: Room; ids: number[] } {
	const room = new Room('cafe', 1);
	const ids = Array.from({ length: guests }, (_, i) => room.join(hello(), tag(i + 1), 0).id);
	return { room, ids };
}

describe('coming and going', () => {
	it('tells a newcomer who is here, and the others that it came', () => {
		const { room, ids } = cafe(1);
		const { id, posts } = room.join(hello(), tag(2), 500);
		expect(to(posts, id)).toMatchObject([{ t: 'room', you: id, copy: 1, guests: [{ id: ids[0], ago: 500 }] }]);
		expect(to(posts, ids[0])).toMatchObject([{ t: 'came', guest: { id } }]);
	});

	it('shows an onlooker at the window who is here, but nobody blocked either way, lost or itself', () => {
		const { room, ids } = cafe(4);
		const blocker = room.join(hello({ blocks: [tag(50)] }), tag(5), 0).id;
		room.leave(ids[3], true, 100);
		const seen = room.seenFromOutside(tag(50), [tag(2)], 500);
		expect(seen.map((g) => g.id)).toEqual([ids[0], ids[2]]);
		expect(seen[0].ago).toBe(500);
		expect(JSON.stringify(seen)).not.toMatch(/0{20}/);
		expect(room.seenFromOutside(tag(1), [], 500).map((g) => g.id)).toEqual([ids[1], ids[2], blocker]);
	});

	it('never sends a fingerprint to anyone who has not blocked', () => {
		const { room, ids } = cafe(2);
		const { posts } = room.join(hello(), tag(3), 0);
		const more = room.hear(ids[0], sit(at('doorTable')), 1).posts;
		expect(JSON.stringify([...posts, ...more])).not.toMatch(/0{20}/);
	});

	it('is full at twelve, places kept for lost guests included, except for someone coming back', () => {
		const { room, ids } = cafe(12);
		expect(room.fits(false)).toBe(false);
		room.leave(ids[0], true, 0);
		expect(room.fits(false)).toBe(false);
		expect(room.fits(true)).toBe(true);
		room.leave(ids[1], false, 0);
		expect(room.fits(false)).toBe(true);
		expect(room.fits(false, 1)).toBe(false);
	});

	it('keeps the chair of a lost guest for two minutes and gives it back', () => {
		const { room, ids } = cafe(2);
		const [a, b] = ids;
		const seat = at('doorTable');
		room.hear(a, sit(seat), 0);
		const lost = room.leave(a, true, 1000);
		expect(to(lost, b)).toEqual([
			{ t: 'gone', id: a, lost: true },
			{ t: 'closed', seats: [seat] },
		]);
		expect(kinds(room.hear(b, sit(seat), 2000).posts, b)).toEqual(['taken']);
		const back = room.join(hello(), tag(1), 3000);
		expect(back.id).toBe(a);
		expect(back.replaced).toBeNull();
		expect(to(back.posts, a)).toMatchObject([{ t: 'room', move: { do: 'sit', seat } }]);
		expect(kinds(back.posts, b)).toEqual(['came', 'closed']);
	});

	it('lets the place go after two minutes', () => {
		const { room, ids } = cafe(2);
		const seat = at('doorTable');
		room.hear(ids[0], sit(seat), 0);
		room.leave(ids[0], true, 0);
		expect(room.expire(HELD_MS - 1).tags).toEqual([]);
		const { tags, posts } = room.expire(HELD_MS);
		expect(tags).toEqual([tag(1)]);
		expect(to(posts, ids[1])).toEqual([{ t: 'closed', seats: [] }]);
		expect(kinds(room.hear(ids[1], sit(seat), HELD_MS).posts, ids[1])).toEqual([]);
	});

	it('replaces the same guest coming in from another tab', () => {
		const { room, ids } = cafe(1);
		expect(room.join(hello(), tag(1), 0)).toMatchObject({ id: ids[0], replaced: ids[0] });
		expect(room.count()).toEqual({ here: 1, held: 0 });
	});

	it('puts a guest who comes back with a move of its own there, unless the chair was taken meanwhile', () => {
		const { room, ids } = cafe(1);
		const seat = at('doorTable');
		room.hear(ids[0], sit(seat), 0);
		const move: Move = { do: 'sit', from: [1, 1, 0], seat };
		const { id, posts } = room.join(hello({ move }), tag(2), 0);
		expect(kinds(posts, id)).toEqual(['room', 'taken']);
		expect(room.get(id)?.move).toEqual({ do: 'be', from: [1, 1, 0] });
	});
});

describe('moving and sitting', () => {
	it('sends a move to the others only', () => {
		const { room, ids } = cafe(3);
		const move: Move = { do: 'go', from: [0, 0, 0], to: [1, 1] };
		const { posts } = room.hear(ids[0], { t: 'move', move }, 0);
		expect(posts).toEqual([ids[1], ids[2]].map((id) => ({ to: id, say: { t: 'move', id: ids[0], move } })));
	});

	it('gives a chair to whoever asked first', () => {
		const { room, ids } = cafe(2);
		const seat = at('doorTable');
		room.hear(ids[0], sit(seat), 0);
		const { posts } = room.hear(ids[1], sit(seat), 0);
		expect(to(posts, ids[1])).toEqual([{ t: 'taken', seat }]);
		expect(to(posts, ids[0])).toMatchObject([{ t: 'move', move: { do: 'be' } }]);
		room.hear(ids[0], { t: 'move', move: { do: 'be', from: [0, 0, 0] } }, 1);
		expect(kinds(room.hear(ids[1], sit(seat), 2).posts, ids[1])).toEqual([]);
	});
});

describe('signs', () => {
	it('shows a gesture to everyone', () => {
		const { room, ids } = cafe(3);
		expect(room.hear(ids[0], sign('wave'), 0).posts).toHaveLength(2);
	});

	it('shows a kind phrase to the table, and only dots to the rest of the room', () => {
		const { room, ids } = cafe(3);
		room.hear(ids[0], sit(at('doorTable', 0)), 0);
		room.hear(ids[1], sit(at('doorTable', 1)), 0);
		const { posts } = room.hear(ids[0], sign('hi'), 0);
		expect(to(posts, ids[1])).toMatchObject([{ sign: 'hi' }]);
		expect(to(posts, ids[2])).toMatchObject([{ sign: 'dots' }]);
	});

	it('takes no phrase away from a table, nor in an armchair', () => {
		const { room, ids } = cafe(2);
		expect(room.hear(ids[0], sign('hi'), 0).posts).toEqual([]);
		room.hear(ids[0], sit(at('armchairs')), 0);
		expect(room.hear(ids[0], sign('hi'), 0).posts).toEqual([]);
	});

	it('takes one sign a second and five in ten seconds', () => {
		const { room, ids } = cafe(2);
		const sent = [0, 500, 1000, 2000, 3000, 4000, 5000, 10_000].map(
			(now) => room.hear(ids[0], sign('nod'), now).posts.length,
		);
		expect(sent).toEqual([1, 0, 1, 1, 1, 1, 0, 1]);
	});
});

describe('coffee', () => {
	const cup = (has: boolean): GuestSays => ({ t: 'cup', cup: has });

	it('shows a cup to the others, and to whoever comes in later', () => {
		const { room, ids } = cafe(2);
		expect(room.hear(ids[0], cup(true), 0).posts).toEqual([
			{ to: ids[1], say: { t: 'cup', id: ids[0], cup: true } },
		]);
		expect(room.hear(ids[0], cup(true), 0).posts).toEqual([]);
		const { id, posts } = room.join(hello(), tag(3), 0);
		expect(to(posts, id)).toMatchObject([{ cup: false, guests: [{ cup: true }, { cup: false }] }]);
	});

	it('is still there after a lost connection', () => {
		const { room, ids } = cafe(1);
		room.hear(ids[0], cup(true), 0);
		room.leave(ids[0], true, 0);
		const { id, posts } = room.join(hello(), tag(1), 1000);
		expect(to(posts, id)).toMatchObject([{ t: 'room', cup: true }]);
	});

	it('can be raised only by a guest who has one', () => {
		const { room, ids } = cafe(2);
		expect(room.hear(ids[0], sign('raise'), 0).posts).toEqual([]);
		room.hear(ids[0], cup(true), 0);
		expect(to(room.hear(ids[0], sign('raise'), 0).posts, ids[1])).toMatchObject([{ sign: 'raise' }]);
	});

	it('is not served on the square', () => {
		const room = new Room('town', 1);
		const { id } = room.join(hello({ cup: true }), tag(1), 0);
		room.hear(id, cup(true), 0);
		expect(room.get(id)?.cup).toBe(false);
	});
});

describe('blocking', () => {
	it('hides both from each other, tells only the blocker, and hides everything after', () => {
		const { room, ids } = cafe(3);
		const [a, b, c] = ids;
		const { posts } = room.hear(a, { t: 'block', id: b }, 0);
		expect(to(posts, a)).toEqual([
			{ t: 'blocked', id: b, tag: tag(2) },
			{ t: 'gone', id: b, lost: false },
		]);
		expect(to(posts, b)).toEqual([{ t: 'gone', id: a, lost: false }]);
		expect(to(posts, c)).toEqual([]);
		for (const [from, other] of [
			[a, b],
			[b, a],
		]) {
			expect(to(room.hear(from, sign('wave'), 0).posts, other)).toEqual([]);
			expect(to(room.hear(from, { t: 'move', move: { do: 'be', from: [1, 0, 0] } }, 0).posts, other)).toEqual([]);
			expect(to(room.leave(from, true, 0), other)).toEqual([]);
			room.join(hello({ blocks: from === a ? [tag(2)] : [] }), tag(from === a ? 1 : 2), 0);
		}
	});

	it('still holds when either comes back another day', () => {
		for (const [first, second] of [
			[hello({ blocks: [tag(2)] }), hello()],
			[hello(), hello({ blocks: [tag(1)] })],
		]) {
			const room = new Room('cafe', 1);
			const a = room.join(first, tag(1), 0);
			const b = room.join(second, tag(2), 0);
			expect(to(b.posts, b.id)).toMatchObject([{ t: 'room', guests: [] }]);
			expect(to(b.posts, a.id)).toEqual([]);
		}
	});

	it('shows the whole table as taken when someone hidden sits there', () => {
		const { room, ids } = cafe(2);
		const [a, b] = ids;
		room.hear(a, { t: 'block', id: b }, 0);
		const table = SEATS.filter((s) => s.place === 'doorTable').map((s) => s.id);
		const { posts } = room.hear(b, sit(table[0]), 0);
		expect(to(posts, a)).toEqual([{ t: 'closed', seats: [...table].sort() }]);
		expect(kinds(room.hear(a, sit(table[1]), 0).posts, a)).toEqual(['taken']);
	});

	it('asks the blocker to get up from a shared table', () => {
		const { room, ids } = cafe(2);
		room.hear(ids[0], sit(at('doorTable', 0)), 0);
		room.hear(ids[1], sit(at('doorTable', 1)), 0);
		const { posts } = room.hear(ids[0], { t: 'block', id: ids[1] }, 0);
		expect(kinds(posts, ids[0])).toContain('up');
		expect(kinds(posts, ids[1])).not.toContain('up');
	});

	it('can be undone', () => {
		const { room, ids } = cafe(2);
		room.hear(ids[0], { t: 'block', id: ids[1] }, 0);
		const { posts } = room.hear(ids[0], { t: 'unblock', tag: tag(2) }, 0);
		expect(kinds(posts, ids[0])).toEqual(['came']);
		expect(kinds(posts, ids[1])).toEqual(['came']);
	});
});

describe('reporting', () => {
	it('hands over the reason, both fingerprints and what the reported guest last signed', () => {
		const { room, ids } = cafe(2);
		room.hear(ids[1], sign('clap'), 5);
		const { report, posts } = room.hear(ids[0], { t: 'report', id: ids[1], reason: 'pesters' }, 10);
		expect(posts).toEqual([]);
		expect(report).toMatchObject({
			at: 10,
			place: 'cafe',
			reason: 'pesters',
			reporter: { tag: tag(1) },
			reported: { tag: tag(2), signs: [{ sign: 'clap', at: 5 }] },
		});
	});

	it('reaches a guest who just lost its connection, but not oneself, nobody, or more than ten times', () => {
		const { room, ids } = cafe(2);
		room.leave(ids[1], true, 0);
		const report = (id: number) => room.hear(ids[0], { t: 'report', id, reason: 'other' }, 0).report;
		expect(report(ids[0])).toBeUndefined();
		expect(report(1234567)).toBeUndefined();
		for (let i = 0; i < 10; i++) expect(report(ids[1])).toBeDefined();
		expect(report(ids[1])).toBeUndefined();
	});
});

describe('a game table', () => {
	const place = (n: number): GuestSays => ({
		t: 'move',
		move: { do: 'sit', from: [0, 2, 0], seat: `shuffleboard-${String(n)}` },
	});
	const act = (a: BoardAct): GuestSays => ({ t: 'board', act: a });
	const shot: GuestSays = { t: 'play', shot: { at: 0, dir: 0, power: 500 } };
	const up: GuestSays = { t: 'move', move: { do: 'be', from: [0, 2, 0] } };
	const table = (posts: readonly Post[], id: number) =>
		to(posts, id)
			.filter((s) => s.t === 'board')
			.at(-1);

	function hall(guests: number, atTable = guests): { room: Room; ids: number[] } {
		const room = new Room('hall', 1);
		const ids = Array.from({ length: guests }, (_, i) => room.join(hello(), tag(i + 1), 0).id);
		for (const id of ids.slice(0, atTable)) room.hear(id, place(ids.indexOf(id) + 1), 0);
		return { room, ids };
	}
	function playing(guests = 2, others = 0): { room: Room; ids: number[] } {
		const { room, ids } = hall(guests + others, guests);
		room.hear(ids[0], act('propose'), 1);
		for (const id of ids.slice(1, guests)) room.hear(id, act('join'), 2);
		room.hear(ids[0], act('start'), 3);
		return { room, ids };
	}

	it('has no card game at the board, but one at a high table in the same room', () => {
		const { room, ids } = hall(1);
		const propose: GuestSays = { t: 'ask', ask: { do: 'propose', game: 'vandtia' } };
		expect(room.hear(ids[0], propose, 0).posts).toEqual([]);
		expect(room.unsaved()).toEqual([]);
		room.hear(ids[0], { t: 'move', move: { do: 'sit', from: [0, 2, 0], seat: 'highEast-1' } }, 0);
		expect(room.hear(ids[0], propose, 0).posts).toMatchObject([
			{ say: { t: 'table', table: { stage: 'proposed' } } },
		]);
		expect(room.boards().size).toBe(0);
	});

	it('is played by those who have a place at it, and seen by everyone in the room', () => {
		const { room, ids } = hall(3, 2);
		const [a, b, c] = ids;
		expect(room.hear(c, act('propose'), 1).posts).toEqual([]);
		const proposed = room.hear(a, act('propose'), 1).posts;
		for (const id of ids) expect(table(proposed, id)).toMatchObject({ table: { phase: 'proposed', joined: [a] } });
		room.hear(b, act('join'), 2);
		room.hear(a, act('start'), 3);
		const { posts } = room.hear(a, shot, 10);
		for (const id of ids)
			expect(table(posts, id)).toMatchObject({
				table: { phase: 'playing', players: [a, b], ago: 0 },
				event: { player: 0, side: 0, scored: null },
			});
	});

	it('answers a shot out of turn with the table as it is, to that guest alone', () => {
		const { room, ids } = playing();
		const { posts } = room.hear(ids[1], shot, 10);
		expect(posts.map((p) => p.to)).toEqual([ids[1]]);
		expect(table(posts, ids[1])).toMatchObject({ table: { phase: 'playing' }, event: null });
	});

	it('shows a newcomer the game that is going on', () => {
		const { room } = playing();
		const { id, posts } = room.join(hello(), tag(9), 50);
		expect(table(posts, id)).toMatchObject({ table: { phase: 'playing', ago: 47 }, event: null });
	});

	it('ends the game when a player gets up, and forgets it when the table is empty', () => {
		const { room, ids } = playing();
		expect(table(room.hear(ids[1], up, 20).posts, ids[0])).toMatchObject({ table: { phase: 'over' } });
		expect(table(room.hear(ids[0], up, 21).posts, ids[1])).toMatchObject({ table: { phase: 'open' } });
		expect(room.boards().size).toBe(0);
	});

	it('forgets a game that is over once none of its players is there to see it', () => {
		const { room, ids } = playing(2, 1);
		room.hear(ids[2], place(5), 10);
		room.hear(ids[1], up, 20);
		expect(table(room.leave(ids[0], true, 21), ids[2])).toMatchObject({ table: { phase: 'open' } });
		expect(room.boards().size).toBe(0);
	});

	it('waits two minutes for a player who lost the connection', () => {
		const { room, ids } = playing();
		expect(table(room.leave(ids[0], true, 20), ids[1])).toBeUndefined();
		const back = room.join(hello(), tag(1), 5000);
		expect(table(back.posts, ids[0])).toMatchObject({ table: { phase: 'playing', players: ids } });
		room.leave(ids[0], true, 6000);
		expect(table(room.expire(6000 + HELD_MS).posts, ids[1])).toMatchObject({ table: { phase: 'over' } });
	});

	it('goes on after the room has slept', () => {
		const { room, ids } = playing();
		room.hear(ids[0], shot, 10);
		const members = ids.map((id) => room.get(id)).filter((m) => m !== undefined);
		const tables = structuredClone([...room.boards()]);
		const woken = new Room('hall', 1, structuredClone(members), Math.random, [], tables);
		expect(table(woken.hear(ids[1], shot, 20).posts, ids[0])).toMatchObject({ event: { player: 1 } });
	});

	it('looks empty to a guest who has blocked someone at it', () => {
		const { room, ids } = playing(2, 1);
		const watcher = ids[2];
		const { posts } = room.hear(watcher, { t: 'block', id: ids[0] }, 10);
		expect(table(posts, watcher)).toMatchObject({ table: { phase: 'open' } });
		const after = room.hear(ids[0], shot, 20).posts;
		expect(to(after, watcher)).toEqual([]);
		expect(table(after, ids[1])).toMatchObject({ event: { player: 0 } });
	});
});
