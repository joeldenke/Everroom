import { expect, it } from 'vitest';
import type { Live } from '../games/airhockey/live.js';
import { GRACE_MS } from '../games/airhockey/referee.js';
import { parseGuestSays, parseRoomSays, write, type GuestSays, type RoomSays, type TableSeen } from './protocol.js';
import { Room, type Post } from './room.js';
import type { Ask } from './tables.js';

const tag = (n: number): string => String(n).padStart(32, '0');
const hello: Extract<GuestSays, { t: 'hello' }> = {
	t: 'hello',
	key: tag(99),
	look: { animal: 'fox', scarf: 'moss' },
	blocks: [],
	move: null,
	cup: false,
};
const asks = (ask: Ask): GuestSays => ({ t: 'ask', ask });
const propose = asks({ do: 'propose', game: 'airhockey' });
const live = (extra: Partial<Live>): GuestSays => ({
	t: 'live',
	live: { rally: 1, k: 1, saw: 0, held: 0, at: [0, 250], on: 0, puck: null, goal: false, ...extra },
});

/** Two at the ends of the air hockey table, one on a stool and one walking about. Everything passes the protocol. */
function hall() {
	const room = new Room('hall', 1);
	const heard = new Map<number, RoomSays[]>();
	const hear = (posts: readonly Post[]): void => {
		for (const { to, say } of posts) {
			const read = parseRoomSays(write(say), 'hall');
			expect(read).toEqual(say);
			heard.set(to, [...(heard.get(to) ?? []), say]);
		}
	};
	const ids = [1, 2, 3, 4].map((n) => {
		const { id, posts } = room.join(hello, tag(n), 0);
		hear(posts);
		return id;
	});
	const say = (id: number, what: GuestSays, now = 0): void => {
		const read = parseGuestSays(write(what), 'hall');
		expect(read).toEqual(what);
		hear(room.hear(id, what, now).posts);
	};
	const sit = (id: number, seat: string, now = 0): void => {
		say(id, { t: 'move', move: { do: 'sit', from: [0, 1, 0], seat } }, now);
	};
	ids.slice(0, 3).forEach((id, i) => {
		sit(id, `airhockey-${String(i + 1)}`);
	});
	const table = (id: number): TableSeen | null => {
		const last = heard.get(id)?.findLast((s) => s.t === 'table');
		return last?.t === 'table' ? last.table : null;
	};
	const lives = (id: number) => (heard.get(id) ?? []).filter((s) => s.t === 'live');
	return { room, ids, say, sit, table, lives, hear };
}
function playing() {
	const h = hall();
	const [a, b] = h.ids;
	h.say(b, propose);
	h.say(a, asks({ do: 'join' }));
	h.say(b, asks({ do: 'start' }));
	const view = h.table(a)?.view;
	if (!view || !('serve' in view)) throw new Error('not started');
	return { ...h, server: view.players[view.serve], serve: view.serve };
}
const away = (serve: number) => live({ puck: serve === 0 ? [0, 520, 0, 2000] : [0, 1380, 0, -2000] });

it('is played by the two at its ends, side 0 first; whoever is on a stool watches', () => {
	const { ids, say, table } = hall();
	const [a, b, c] = ids;
	say(c, propose);
	say(a, asks({ do: 'propose', game: 'vandtia' }));
	expect(table(a)).toBeNull();
	say(b, propose);
	say(c, asks({ do: 'join' }));
	expect(table(c)?.players.map((p) => p.id)).toEqual([b]);
	say(a, asks({ do: 'join' }));
	say(b, asks({ do: 'start' }));
	expect(table(c)).toMatchObject({ game: 'airhockey', stage: 'playing', view: { players: [a, b], points: [0, 0] } });
});

it('passes a rally on to the others at the table and to nobody else, without storing it', () => {
	const { room, ids, say, server, serve, lives } = playing();
	room.unsaved();
	say(server, away(serve), 1000);
	for (const id of ids) expect(lives(id)).toHaveLength(id === server || id === ids[3] ? 0 : 1);
	expect(room.unsaved()).toEqual([]);
	// someone who only watches has no say
	say(ids[2], live({ goal: true }), 1100);
	expect(room.unsaved()).toEqual([]);
});

it('counts the goal when nobody saved it, and stores how it stands', () => {
	const { room, ids, say, server, serve, table } = playing();
	say(server, away(serve), 1000);
	room.unsaved();
	say(server, live({ k: 2 }), 2500 + GRACE_MS);
	const points = serve === 0 ? [1, 0] : [0, 1];
	for (const id of ids.slice(0, 3)) expect(table(id)?.view).toMatchObject({ points, rally: 2, serve: 1 - serve });
	expect(room.unsaved()).toHaveLength(1);
});

it('waits for a player whose line broke, and gives it the puck when it is back', () => {
	const { room, ids, say, hear, table, server, serve } = playing();
	const [a, b] = ids;
	say(server, away(serve), 1000);
	hear(room.leave(a, true, 1100));
	expect(table(b)).toMatchObject({ stage: 'playing', view: { rally: 2, serve: 0, points: [0, 0] } });
	expect(table(b)?.players.find((p) => p.id === a)?.here).toBe(false);
	say(b, live({ rally: 2 }), 9000);
	expect(table(b)?.view).toMatchObject({ points: [0, 0] });
	hear(room.join(hello, tag(1), 9500).posts);
	expect(table(a)).toMatchObject({ stage: 'playing', view: { rally: 2 } });
	expect(table(b)?.players.every((p) => p.here)).toBe(true);
});

it('is over without a winner when a player gets up, or sits down to watch', () => {
	const { ids, sit, table } = playing();
	sit(ids[0], 'airhockey-4', 500);
	expect(table(ids[1])).toMatchObject({ stage: 'over', outcome: { order: [], last: null } });
});

it('reads nothing that cannot be', () => {
	const say = (puck: number[]) =>
		JSON.stringify({ ...live({}), live: { ...(live({}) as { live: Live }).live, puck } });
	expect(parseGuestSays(say([0, 500, 0, 2000]), 'hall')).not.toBeNull();
	for (const puck of [
		[0, 500, 0, 9000],
		[900, 500, 0, 0],
		[0.5, 500, 0, 0],
		[0, 500, 0],
		[0, 500, 0, Infinity],
	])
		expect(parseGuestSays(say(puck), 'hall')).toBeNull();
});
