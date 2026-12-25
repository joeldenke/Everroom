// One copy of a room: who is in it, what each guest does, and who may see whom. Pure rules without Cloudflare
// (src/rooms/room-object.ts keeps the connections and calls this): every method returns what to send to whom.
import {
	DOTS,
	HELD_MS,
	isPhrase,
	ROOMS,
	servesCoffee,
	tableOf,
	type GuestSays,
	type GuestSeen,
	type Move,
	type Reason,
	type RoomPlace,
	type RoomSays,
	type Sign,
	type TableSeen,
} from './protocol.js';
import { ask, GAMES, leaveTable, waitingAt, type Ask, type Table } from './tables.js';
import type { GuestLook } from '../world/look.js';

/** How long a lost guest's place (and chair) is kept. */
export { HELD_MS };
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

export class Room {
	readonly #members = new Map<number, Member>();
	/** The tables with a game on them. */
	readonly #tables = new Map<string, Table>();
	readonly #unsaved = new Set<string>();

	constructor(
		readonly place: RoomPlace,
		readonly copy: number,
		members: Iterable<Member> = [],
		private readonly random: () => number = Math.random,
		tables: Iterable<readonly [string, Table]> = [],
	) {
		for (const m of members) this.#members.set(m.id, m);
		for (const [id, table] of tables) this.#tables.set(id, table);
	}

	/** Tables whose game changed since last asked, to be stored; null means there is no game there any more. */
	unsaved(): (readonly [string, Table | null])[] {
		const all = [...this.#unsaved].map((id) => [id, this.#tables.get(id) ?? null] as const);
		this.#unsaved.clear();
		return all;
	}

	/** Lets players go who are no longer at their table, as after a restart. */
	tidy(now: number): Post[] {
		return this.#atTables(now, () => ({ posts: [] })).posts;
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

	/** The guests someone looking in from the square sees: never one it has blocked, or who has blocked it. */
	seenFromOutside(tag: string, blocks: readonly string[], now: number): GuestSeen[] {
		return [...this.#members.values()]
			.filter((m) => m.heldUntil === null && m.tag !== tag && !m.blocks.includes(tag) && !blocks.includes(m.tag))
			.map((m) => this.#seen(m, now));
	}

	/** A guest says hello. `replaced` is the same guest's earlier connection, to be closed. */
	join(
		hello: Extract<GuestSays, { t: 'hello' }>,
		tag: string,
		now: number,
	): { id: number; replaced: number | null; posts: Post[] } {
		return this.#atTables(now, () => this.#join(hello, tag, now), tag);
	}

	#join(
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
		const before = this.#closedForAll();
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
		posts.push(...this.#closedChanges(before, id));
		return { id, replaced: earlier?.heldUntil === null ? id : null, posts };
	}

	/** Anything a guest says once it is in. A report is handed back for the desk to keep. */
	hear(id: number, say: GuestSays, now: number): { posts: Post[]; report?: Report } {
		return this.#atTables(now, () => this.#hear(id, say, now));
	}

	#hear(id: number, say: GuestSays, now: number): { posts: Post[]; report?: Report } {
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
			case 'ask':
				this.#ask(me, say.ask, now);
				return { posts: [] };
			case 'block':
				return { posts: this.#block(me, say.id) };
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
		return this.#atTables(now, () => ({ posts: this.#leave(id, lost, now) })).posts;
	}

	#leave(id: number, lost: boolean, now: number): Post[] {
		const me = this.#members.get(id);
		if (me?.heldUntil !== null) return [];
		const posts = this.#toSeers(me, { t: 'gone', id, lost });
		const before = this.#closedForAll();
		if (lost) this.#members.set(id, { ...me, heldUntil: now + HELD_MS });
		else this.#members.delete(id);
		return [...posts, ...this.#closedChanges(before)];
	}

	/** Lets go of the places whose two minutes are over; returns the fingerprints that were let go. */
	expire(now: number): { tags: string[]; posts: Post[] } {
		return this.#atTables(now, () => this.#expire(now));
	}

	#expire(now: number): { tags: string[]; posts: Post[] } {
		const before = this.#closedForAll();
		const tags: string[] = [];
		for (const m of [...this.#members.values()])
			if (m.heldUntil !== null && m.heldUntil <= now) {
				this.#members.delete(m.id);
				tags.push(m.tag);
			}
		return { tags, posts: this.#closedChanges(before) };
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

	// ------------------------------------------------------------------ games at the tables (tables.ts)

	/** The guests at a table in the order they sit, those whose chair is kept included. */
	#seated(table: string): Member[] {
		const seats = ROOMS[this.place].ground.seats;
		const order = (m: Member): number => seats.findIndex((s) => s.id === seatOf(m));
		return [...this.#members.values()]
			.filter((m) => tableOf(this.place, seatOf(m)) === table)
			.sort((a, b) => order(a) - order(b));
	}

	#ask(me: Member, what: Ask, now: number): void {
		const at = tableOf(this.place, seatOf(me));
		if (at === null) return;
		const present = this.#seated(at).flatMap((m) => (m.heldUntil === null ? [m.id] : []));
		this.#setTable(at, ask(this.#tables.get(at), me.id, what, present, now, this.random));
	}

	#setTable(id: string, table: Table | undefined): void {
		if (this.#tables.get(id) === table) return;
		if (table) this.#tables.set(id, table);
		else this.#tables.delete(id);
		this.#unsaved.add(id);
	}

	/**
	 * Does something that may move guests or change a game: afterwards players who left their table leave its game, and
	 * every guest whose table looks different is told. `fresh` has just said hello and knows of no table yet.
	 */
	#atTables<T extends { posts: Post[] }>(now: number, act: () => T, fresh?: string): T {
		const before = new Map<number, string>();
		for (const m of this.#members.values()) if (m.tag !== fresh) before.set(m.id, this.#tableMark(m));
		const done = act();
		for (const [id, table] of [...this.#tables]) {
			const seated = this.#seated(id).map((m) => m.id);
			let next: Table | undefined = seated.length > 0 ? table : undefined;
			for (const p of table.players) if (next && !seated.includes(p)) next = leaveTable(next, p, now);
			this.#setTable(id, next);
		}
		const posts = [...done.posts];
		for (const m of this.#members.values())
			if (m.heldUntil === null && this.#tableMark(m) !== (before.get(m.id) ?? ''))
				posts.push({ to: m.id, say: { t: 'table', table: this.#tableFor(m, now) } });
		return { ...done, posts };
	}

	/** Differs whenever the guest's table would look different; empty without a game. */
	#tableMark(me: Member): string {
		const at = tableOf(this.place, seatOf(me));
		const table = at === null ? undefined : this.#tables.get(at);
		if (at === null || !table) return '';
		return JSON.stringify([at, table.version, this.#playersOf(table)]);
	}

	#playersOf(table: Table): TableSeen['players'] {
		return table.players.flatMap((id) => {
			const m = this.#members.get(id);
			return m ? [{ id, look: m.look, here: m.heldUntil === null }] : [];
		});
	}

	#tableFor(me: Member, now: number): TableSeen | null {
		const table = this.#tables.get(tableOf(this.place, seatOf(me)) ?? '');
		if (!table) return null;
		const { game, version, by, stage, events } = table;
		const player = table.players.includes(me.id) ? me.id : null;
		return {
			game,
			version,
			stage: stage.at,
			by,
			players: this.#playersOf(table),
			waiting: waitingAt(table),
			idle: Math.max(0, now - table.since),
			view: stage.at === 'playing' ? GAMES[game].view(stage.state, player) : null,
			outcome: stage.at === 'over' ? stage.outcome : null,
			events,
		};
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
		const before = this.#closedForAll();
		this.#members.set(me.id, { ...me, move, since: now });
		return [...this.#toSeers(me, { t: 'move', id: me.id, move }), ...this.#closedChanges(before)];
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

	#block(me: Member, id: number): Post[] {
		const other = this.#members.get(id);
		if (!other || other.id === me.id || hidden(me, other)) return [];
		const before = this.#closedForAll();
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
		return [...posts, ...this.#closedChanges(before)];
	}

	#unblock(me: Member, tag: string, now: number): Post[] {
		if (!me.blocks.includes(tag)) return [];
		const before = this.#closedForAll();
		const free: Member = { ...me, blocks: me.blocks.filter((b) => b !== tag) };
		this.#members.set(me.id, free);
		const other = [...this.#members.values()].find((m) => m.tag === tag);
		const posts: Post[] = [];
		if (other?.heldUntil === null && !hidden(free, other))
			posts.push(
				{ to: me.id, say: { t: 'came', guest: this.#seen(other, now) } },
				{ to: other.id, say: { t: 'came', guest: this.#seen(free, now) } },
			);
		return [...posts, ...this.#closedChanges(before)];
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

	#closedForAll(): Map<number, string> {
		const all = new Map<number, string>();
		for (const m of this.#members.values()) if (m.heldUntil === null) all.set(m.id, this.closedFor(m).join());
		return all;
	}

	/** Tells each guest whose closed seats changed. `except` has just been told everything. */
	#closedChanges(before: ReadonlyMap<number, string>, except = 0): Post[] {
		const posts: Post[] = [];
		for (const m of this.#members.values()) {
			if (m.heldUntil !== null || m.id === except) continue;
			const seats = this.closedFor(m);
			if (seats.join() !== before.get(m.id)) posts.push({ to: m.id, say: { t: 'closed', seats } });
		}
		return posts;
	}
}
