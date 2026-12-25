// One copy of a room: who is in it, what each guest does, and who may see whom. Pure rules without Cloudflare
// (src/rooms/room-object.ts keeps the connections and calls this): every method returns what to send to whom.
import type { Shot } from '../games/shuffleboard/board.js';
import type { ShotEvent } from '../games/shuffleboard/rules.js';
import { choose, left, OPEN, play, type BoardTable, type BoardAct } from '../games/table.js';
import {
	DOTS,
	GAME_BOARDS,
	boardOf,
	isPhrase,
	ROOMS,
	servesCoffee,
	tableOf,
	type GameBoard,
	type GuestSays,
	type GuestSeen,
	type Move,
	type Reason,
	type RoomPlace,
	type RoomSays,
	type Sign,
	type BoardSeen,
} from './protocol.js';
import type { GuestLook } from '../world/look.js';

/** How long a lost guest's place (and chair) is kept. */
export const HELD_MS = 2 * 60_000;
/** A gesture or phrase a second, five in ten seconds (the pace of talk, spec *Talking*). */
const SIGN_GAP = 1000;
const SIGN_WINDOW = 10_000;
const SIGNS_IN_WINDOW = 5;
/** A guest's latest signs go with a report. */
const SIGNS_KEPT = 10;
const REPORTS_PER_VISIT = 10;

export interface SignMade {
	readonly sign: Sign;
	readonly at: number;
}

/** Everything the room knows about a guest. Small enough for a connection's attachment (16 KB). */
export interface Member {
	readonly id: number;
	/** The fingerprint of the guest's key: recognises a guest who comes back or is blocked. Never sent around. */
	readonly tag: string;
	readonly look: GuestLook;
	readonly move: Move;
	/** When the move began. */
	readonly since: number;
	readonly cup: boolean;
	readonly blocks: readonly string[];
	readonly signs: readonly SignMade[];
	readonly reports: number;
	/** Set while the guest's connection is lost: until when its place is kept. */
	readonly heldUntil: number | null;
}

export interface Post {
	readonly to: number;
	readonly say: RoomSays;
}

/** What is stored about a report (spec, *Safety from day one*): no names and no words, there are none. */
export interface Report {
	readonly at: number;
	readonly place: RoomPlace;
	readonly copy: number;
	readonly reason: Reason;
	readonly reporter: { readonly tag: string; readonly look: GuestLook };
	readonly reported: { readonly tag: string; readonly look: GuestLook; readonly signs: readonly SignMade[] };
}

const seatOf = (m: Member): string | null => (m.move.do === 'sit' ? m.move.seat : null);
const hidden = (a: Member, b: Member): boolean => a.blocks.includes(b.tag) || b.blocks.includes(a.tag);

/** What a guest is told of besides the others: seats it finds taken, and the game tables. */
interface Told {
	readonly closed: string;
	readonly boards: ReadonlyMap<GameBoard, BoardTable>;
}
/** A shot just made, to go with the table it changed. */
interface Made {
	readonly at: GameBoard;
	readonly event: ShotEvent;
}

export class Room {
	readonly #members = new Map<number, Member>();
	/** The game tables where something is going on. */
	readonly #boards = new Map<GameBoard, BoardTable>();

	constructor(
		readonly place: RoomPlace,
		readonly copy: number,
		members: Iterable<Member> = [],
		private readonly random: () => number = Math.random,
		boards: Iterable<readonly [GameBoard, BoardTable]> = [],
	) {
		for (const m of members) this.#members.set(m.id, m);
		for (const [at, table] of boards) this.#boards.set(at, table);
	}

	/** The game tables that are not open, for keeping while the room sleeps. */
	boards(): ReadonlyMap<GameBoard, BoardTable> {
		return this.#boards;
	}

	get(id: number): Member | undefined {
		return this.#members.get(id);
	}

	/** Guests in the room now, and those whose place is kept. */
	count(): { here: number; held: number } {
		let held = 0;
		for (const m of this.#members.values()) if (m.heldUntil !== null) held++;
		return { here: this.#members.size - held, held };
	}

	/** Whether one more fits. Someone coming back may use the places kept for lost guests. */
	fits(back: boolean, arriving = 0): boolean {
		const { here, held } = this.count();
		return here + arriving + (back ? 0 : held) < ROOMS[this.place].holds;
	}

	/** A guest says hello. `replaced` is the same guest's earlier connection, to be closed. */
	join(
		hello: Extract<GuestSays, { t: 'hello' }>,
		tag: string,
		now: number,
	): { id: number; replaced: number | null; posts: Post[] } {
		const earlier = [...this.#members.values()].find((m) => m.tag === tag);
		const id = earlier?.id ?? this.#newId();
		const entrance = ROOMS[this.place].ground.entrance;
		const kept = earlier?.move ?? null;
		let move: Move = hello.move ?? kept ?? { do: 'be', from: [entrance.x, entrance.z, entrance.ry] };
		const since = !hello.move && earlier ? earlier.since : now;
		const member: Member = {
			id,
			tag,
			look: hello.look,
			move,
			since,
			cup: servesCoffee(this.place) && (hello.cup || earlier?.cup === true),
			blocks: hello.blocks.filter((b) => b !== tag),
			signs: earlier?.signs ?? [],
			reports: earlier?.reports ?? 0,
			heldUntil: null,
		};
		const posts: Post[] = [];
		const before = this.#toldAll();
		this.#members.set(id, member);
		const seat = seatOf(member);
		if (seat !== null && !this.#seatIsFree(member, seat)) {
			move = { do: 'be', from: move.from };
			this.#members.set(id, { ...member, move });
			posts.push({ to: id, say: { t: 'taken', seat } });
		}
		const me = this.#members.get(id) ?? member;
		posts.unshift({
			to: id,
			say: {
				t: 'room',
				you: id,
				copy: this.copy,
				move: hello.move ? null : kept && me.move,
				cup: me.cup,
				guests: this.#seenBy(me).map((m) => this.#seen(m, now)),
				closed: this.closedFor(me),
			},
		});
		for (const m of this.#seenBy(me)) posts.push({ to: m.id, say: { t: 'came', guest: this.#seen(me, now) } });
		posts.push(...this.#changes(before, now, id));
		for (const [at, table] of this.#boardsFor(me))
			posts.push({ to: id, say: { t: 'board', at, table: this.#boardSeen(table, now), event: null } });
		return { id, replaced: earlier?.heldUntil === null ? id : null, posts };
	}

	/** Anything a guest says once it is in. A report is handed back for the desk to keep. */
	hear(id: number, say: GuestSays, now: number): { posts: Post[]; report?: Report } {
		const me = this.#members.get(id);
		if (me?.heldUntil !== null) return { posts: [] };
		switch (say.t) {
			case 'move':
				return { posts: this.#move(me, say.move, now) };
			case 'look':
				this.#members.set(id, { ...me, look: say.look });
				return { posts: this.#toSeers(me, { t: 'look', id, look: say.look }) };
			case 'cup':
				if (!servesCoffee(this.place) || say.cup === me.cup) return { posts: [] };
				this.#members.set(id, { ...me, cup: say.cup });
				return { posts: this.#toSeers(me, { t: 'cup', id, cup: say.cup }) };
			case 'sign':
				return { posts: this.#sign(me, say.sign, now) };
			case 'board':
				return { posts: this.#act(me, say.act, now) };
			case 'play':
				return { posts: this.#play(me, say.shot, now) };
			case 'block':
				return { posts: this.#block(me, say.id, now) };
			case 'unblock':
				return { posts: this.#unblock(me, say.tag, now) };
			case 'report':
				return this.#report(me, say.id, say.reason, now);
			case 'hello':
				return { posts: [] };
		}
	}

	/** The guest left (nothing is kept) or lost its connection (its place is kept a while). */
	leave(id: number, lost: boolean, now: number): Post[] {
		const me = this.#members.get(id);
		if (me?.heldUntil !== null) return [];
		const posts = this.#toSeers(me, { t: 'gone', id, lost });
		const before = this.#toldAll();
		if (lost) this.#members.set(id, { ...me, heldUntil: now + HELD_MS });
		else this.#members.delete(id);
		return [...posts, ...this.#changes(before, now)];
	}

	/** Lets go of the places whose two minutes are over; returns the fingerprints that were let go. */
	expire(now: number): { tags: string[]; posts: Post[] } {
		const before = this.#toldAll();
		const tags: string[] = [];
		for (const m of [...this.#members.values()])
			if (m.heldUntil !== null && m.heldUntil <= now) {
				this.#members.delete(m.id);
				tags.push(m.tag);
			}
		return { tags, posts: this.#changes(before, now) };
	}

	/**
	 * Seats `me` finds taken although it sees nobody there: a chair kept for a lost guest, and every chair at a table
	 * with a guest who is hidden from it (blocked, either way).
	 */
	closedFor(me: Member): string[] {
		const closed = new Set<string>();
		for (const m of this.#members.values()) {
			const seat = seatOf(m);
			if (m.id === me.id || seat === null) continue;
			if (hidden(me, m)) {
				const table = tableOf(this.place, seat);
				for (const s of ROOMS[this.place].ground.seats)
					if (s.id === seat || (table !== null && s.place === table)) closed.add(s.id);
			} else if (m.heldUntil !== null) closed.add(seat);
		}
		return [...closed].sort();
	}

	#newId(): number {
		for (;;) {
			const id = 1 + Math.floor(this.random() * 999_999);
			if (!this.#members.has(id)) return id;
		}
	}

	#seen(m: Member, now: number): GuestSeen {
		return { id: m.id, look: m.look, move: m.move, cup: m.cup, ago: Math.max(0, now - m.since) };
	}

	/** The guests here that `me` sees, and who see `me`: hiding always goes both ways. */
	#seenBy(me: Member): Member[] {
		return [...this.#members.values()].filter((m) => m.id !== me.id && m.heldUntil === null && !hidden(me, m));
	}

	#toSeers(me: Member, say: RoomSays): Post[] {
		return this.#seenBy(me).map((m) => ({ to: m.id, say }));
	}

	#seatIsFree(me: Member, seat: string): boolean {
		for (const m of this.#members.values()) if (m.id !== me.id && seatOf(m) === seat) return false;
		return !this.closedFor(me).includes(seat);
	}

	#move(me: Member, move: Move, now: number): Post[] {
		if (move.do === 'sit' && !this.#seatIsFree(me, move.seat)) {
			const posts: Post[] = [{ to: me.id, say: { t: 'taken', seat: move.seat } }];
			// the others see the guest stop where it was
			return [...posts, ...this.#set(me, { do: 'be', from: move.from }, now)];
		}
		return this.#set(me, move, now);
	}

	#set(me: Member, move: Move, now: number): Post[] {
		const before = this.#toldAll();
		this.#members.set(me.id, { ...me, move, since: now });
		return [...this.#toSeers(me, { t: 'move', id: me.id, move }), ...this.#changes(before, now)];
	}

	#sign(me: Member, sign: Sign, now: number): Post[] {
		const table = tableOf(this.place, seatOf(me));
		if (isPhrase(sign) && table === null) return [];
		if (sign === 'raise' && !me.cup) return [];
		const recent = me.signs.filter((s) => now - s.at < SIGN_WINDOW);
		if (recent.length >= SIGNS_IN_WINDOW || recent.some((s) => now - s.at < SIGN_GAP)) return [];
		this.#members.set(me.id, { ...me, signs: [...me.signs, { sign, at: now }].slice(-SIGNS_KEPT) });
		return this.#seenBy(me).map((m) => ({
			to: m.id,
			say: {
				t: 'sign',
				id: me.id,
				sign: isPhrase(sign) && tableOf(this.place, seatOf(m)) !== table ? DOTS : sign,
			},
		}));
	}

	#block(me: Member, id: number, now: number): Post[] {
		const other = this.#members.get(id);
		if (!other || other.id === me.id || hidden(me, other)) return [];
		const before = this.#toldAll();
		const mine = tableOf(this.place, seatOf(me));
		const together = mine !== null && mine === tableOf(this.place, seatOf(other));
		const posts: Post[] = [
			{ to: me.id, say: { t: 'blocked', id, tag: other.tag } },
			{ to: me.id, say: { t: 'gone', id, lost: false } },
			{ to: other.id, say: { t: 'gone', id: me.id, lost: false } },
		];
		this.#members.set(me.id, { ...me, blocks: [...me.blocks, other.tag] });
		// the blocker gets up; its browser answers with the move, from beside the chair
		if (together) posts.push({ to: me.id, say: { t: 'up' } });
		return [...posts, ...this.#changes(before, now)];
	}

	#unblock(me: Member, tag: string, now: number): Post[] {
		if (!me.blocks.includes(tag)) return [];
		const before = this.#toldAll();
		const free: Member = { ...me, blocks: me.blocks.filter((b) => b !== tag) };
		this.#members.set(me.id, free);
		const other = [...this.#members.values()].find((m) => m.tag === tag);
		const posts: Post[] = [];
		if (other?.heldUntil === null && !hidden(free, other))
			posts.push(
				{ to: me.id, say: { t: 'came', guest: this.#seen(other, now) } },
				{ to: other.id, say: { t: 'came', guest: this.#seen(free, now) } },
			);
		return [...posts, ...this.#changes(before, now)];
	}

	#report(me: Member, id: number, reason: Reason, now: number): { posts: Post[]; report?: Report } {
		const other = this.#members.get(id);
		if (!other || other.id === me.id || hidden(me, other) || me.reports >= REPORTS_PER_VISIT)
			return { posts: [{ to: me.id, say: { t: 'reported', ok: false } }] };
		this.#members.set(me.id, { ...me, reports: me.reports + 1 });
		return {
			posts: [],
			report: {
				at: now,
				place: this.place,
				copy: this.copy,
				reason,
				reporter: { tag: me.tag, look: me.look },
				reported: { tag: other.tag, look: other.look, signs: other.signs },
			},
		};
	}

	/** The guests who have a chair at a game table, also those whose chair is kept. */
	#at(table: GameBoard): number[] {
		return [...this.#members.values()].filter((m) => boardOf(this.place, seatOf(m)) === table).map((m) => m.id);
	}

	#act(me: Member, act: BoardAct, now: number): Post[] {
		const at = boardOf(this.place, seatOf(me));
		const next = at && choose(this.#boards.get(at) ?? OPEN, me.id, act, this.#at(at), now);
		if (!next) return this.#asItIs(me, at, now);
		const before = this.#toldAll();
		this.#boards.set(at, next);
		return this.#changes(before, now);
	}

	#play(me: Member, shot: Shot, now: number): Post[] {
		const at = boardOf(this.place, seatOf(me));
		const done = at && play(this.#boards.get(at) ?? OPEN, me.id, shot, now);
		if (!done) return this.#asItIs(me, at, now);
		const before = this.#toldAll();
		this.#boards.set(at, done.table);
		return this.#changes(before, now, 0, { at, event: done.event });
	}

	/** What the guest chose cannot be done: its page saw an older table, so it is told how the table is. */
	#asItIs(me: Member, at: GameBoard | null, now: number): Post[] {
		if (!at) return [];
		const table = this.#boardSeen(this.#boardsFor(me).get(at) ?? OPEN, now);
		return [{ to: me.id, say: { t: 'board', at, table, event: null } }];
	}

	/** Those who no longer have a chair at a game table leave its game; a table nobody plays at is cleared. */
	#tidy(now: number): void {
		for (const [at, table] of this.#boards) {
			const there = this.#at(at);
			let next = table;
			const guests = table.phase === 'open' ? [] : table.phase === 'proposed' ? table.joined : table.players;
			for (const g of guests) if (!there.includes(g)) next = left(next, g, now);
			// how a game ended is for those who played it: not for the next guest at the table
			const here = there.filter((id) => this.#members.get(id)?.heldUntil === null);
			const stale = next.phase === 'over' && !next.players.some((g) => here.includes(g));
			if (there.length === 0 || next.phase === 'open' || stale) this.#boards.delete(at);
			else this.#boards.set(at, next);
		}
	}

	/** The game tables as `me` may see them: one with a guest hidden from it looks empty, like its chairs. */
	#boardsFor(me: Member): Map<GameBoard, BoardTable> {
		const seen = new Map<GameBoard, BoardTable>();
		for (const at of GAME_BOARDS) {
			const table = this.#boards.get(at);
			if (!table) continue;
			const there = this.#at(at).map((id) => this.#members.get(id));
			if (!there.some((m) => m && m.id !== me.id && hidden(me, m))) seen.set(at, table);
		}
		return seen;
	}

	#boardSeen(table: BoardTable, now: number): BoardSeen {
		if (table.phase === 'open' || table.phase === 'proposed') return table;
		const { phase, players, state, since } = table;
		return { phase, players, state, ago: Math.max(0, now - since) };
	}

	#toldAll(): Map<number, Told> {
		const all = new Map<number, Told>();
		for (const m of this.#members.values())
			if (m.heldUntil === null) all.set(m.id, { closed: this.closedFor(m).join(), boards: this.#boardsFor(m) });
		return all;
	}

	/** Tells each guest whose closed seats or game tables changed. `except` has just been told everything. */
	#changes(before: ReadonlyMap<number, Told>, now: number, except = 0, made: Made | null = null): Post[] {
		this.#tidy(now);
		const posts: Post[] = [];
		for (const m of this.#members.values()) {
			if (m.heldUntil !== null || m.id === except) continue;
			const seats = this.closedFor(m);
			const told = before.get(m.id);
			if (seats.join() !== told?.closed) posts.push({ to: m.id, say: { t: 'closed', seats } });
			const tables = this.#boardsFor(m);
			for (const at of GAME_BOARDS) {
				const table = tables.get(at) ?? OPEN;
				if (table === (told?.boards.get(at) ?? OPEN)) continue;
				const event = made?.at === at && tables.has(at) ? made.event : null;
				posts.push({ to: m.id, say: { t: 'board', at, table: this.#boardSeen(table, now), event } });
			}
		}
		return posts;
	}
}
