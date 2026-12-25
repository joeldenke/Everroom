// The guest's company: who else is in the room, as the page shows it (the list, the live region, the bubbles) and as
// the 3D view hears it. Loaded when the guest steps into a place, not with the page.
import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import { m } from '../paraglide/messages.js';
import type { GuestLook } from '../world/look.js';
import { vandtiaNews } from '../games/vandtia/words.js';
import type { OthersSay } from '../world/others.js';
import { openLine, type Line, type LineState } from './connection.js';
import { guestKey, readBlocked, saveBlocked, type Blocked } from './identity.js';
import {
	DOTS,
	isPhrase,
	tableOf,
	type GuestSeen,
	type Move,
	type Reason,
	type RoomPlace,
	type RoomSays,
	type Sign,
	type TableSeen,
} from './protocol.js';
import type { Ask } from './tables.js';
import { describe, signName, signNews, TROUBLE } from './words.js';

/** A lost guest is often back in a moment: only then do the others see it go. */
const LOST_MS = 4000;
/** The room takes one sign a second (room.ts). */
const SIGN_MS = 1050;
const GESTURE_MS = 2000;

export interface Other {
	readonly id: number;
	readonly look: GuestLook;
	/** The seat it sits on or is heading for. */
	readonly seat: string | null;
}

export interface Bubble {
	readonly key: number;
	/** 0 is the guest itself. */
	readonly id: number;
	readonly sign: Sign | typeof DOTS;
}

export interface CompanyOptions {
	readonly place: RoomPlace;
	readonly look: GuestLook;
	readonly storage: Storage | null;
	/** What the guest is doing, or null when it has only just come in and done nothing yet. */
	readonly where: () => Move | null;
	/** The room kept the guest's place from moments ago. */
	readonly onPlace: (move: Move) => void;
	/** The seat it was heading for is taken. */
	readonly onTaken: () => void;
	/** It must get up: it blocked someone at its own table. */
	readonly onUp: () => void;
	readonly open?: (url: string) => WebSocket;
}

export class Company {
	line: LineState = $state('joining');
	others: readonly Other[] = $state.raw([]);
	/** Seats that are taken although nobody is seen there. */
	closed: readonly string[] = $state.raw([]);
	bubbles: readonly Bubble[] = $state.raw([]);
	blocked: readonly Blocked[] = $state.raw([]);
	/** The latest thing that happened, for the live region. */
	news = $state('');
	/** The guest's own number in this room; 0 before the room has answered. */
	me = $state(0);
	/** The game at the guest's own table. */
	table: TableSeen | null = $state.raw(null);
	/** The latest thing that happened in it. */
	told = $state('');
	/** A second's pause between signs. */
	paused = $state(false);

	readonly #options: CompanyOptions;
	readonly #line: Line;
	readonly #seen = new SvelteMap<number, GuestSeen & { at: number }>();
	readonly #lost = new SvelteMap<number, ReturnType<typeof setTimeout>>();
	readonly #timers = new SvelteSet<ReturnType<typeof setTimeout>>();
	/** Looks of guests asked to be blocked, until the room answers. */
	readonly #blocking = new SvelteMap<number, GuestLook>();
	#look: GuestLook;
	#draw: ((say: OthersSay) => void) | null = null;
	#keys = 0;

	constructor(options: CompanyOptions) {
		this.#options = options;
		this.#look = options.look;
		this.blocked = readBlocked(options.storage);
		const key = guestKey(options.storage);
		this.#line = openLine({
			place: options.place,
			origin: location.origin,
			open: options.open,
			hello: () => ({
				t: 'hello',
				key,
				look: this.#look,
				blocks: this.blocked.map((b) => b.tag),
				move: options.where(),
			}),
			onSay: (say) => {
				this.#hear(say);
			},
			onState: (s) => {
				this.line = s;
				if (s !== 'in' && s !== 'joining') this.news = TROUBLE[s]();
				// alone again: nobody is left standing like a picture
				if (s !== 'in' && s !== 'back') this.#empty();
			},
		});
		document.addEventListener('visibilitychange', this.#wake);
		addEventListener('online', this.#wake);
	}

	/** Lets the 3D view show the others: everyone here now, then all that happens. */
	draw(hear: (say: OthersSay) => void): void {
		this.#draw = hear;
		const now = performance.now();
		for (const g of this.#seen.values()) hear({ t: 'came', guest: { ...g, ago: g.ago + now - g.at } });
	}

	/** Whether a seat can be taken, as far as this browser knows; the room decides. */
	isFree(seat: string): boolean {
		return !this.closed.includes(seat) && !this.others.some((o) => o.seat === seat);
	}

	move(move: Move): void {
		this.#line.say({ t: 'move', move });
	}

	setLook(look: GuestLook): void {
		this.#look = look;
		this.#line.say({ t: 'look', look });
	}

	/** Asks something of the game at the guest's table; the room answers with the table as it then is, or not at all. */
	ask(ask: Ask): void {
		this.#line.say({ t: 'ask', ask });
	}

	/** A player in words. One who has left the table is no longer known. */
	nameOf(id: number): string {
		if (id === this.me) return m.game_you();
		const look = this.table?.players.find((p) => p.id === id)?.look ?? this.#seen.get(id)?.look;
		return look ? describe(look) : m.game_someone();
	}

	/** Makes a gesture or says a kind phrase; false during the pause between two. */
	sign(sign: Sign): boolean {
		if (this.paused) return false;
		this.#line.say({ t: 'sign', sign });
		this.#bubble(0, sign);
		this.news = signNews(m.room_you(), sign);
		this.paused = true;
		this.#later(SIGN_MS, () => {
			this.paused = false;
		});
		return true;
	}

	block(id: number): void {
		const guest = this.#seen.get(id);
		if (!guest) return;
		this.#blocking.set(id, guest.look);
		this.#line.say({ t: 'block', id });
	}

	unblock(tag: string): void {
		this.#keepBlocked(this.blocked.filter((b) => b.tag !== tag));
		this.#line.say({ t: 'unblock', tag });
	}

	/** Reports a guest and blocks it: whoever reports should not have to meet it again. */
	report(id: number, reason: Reason): void {
		this.#line.say({ t: 'report', id, reason });
		this.block(id);
	}

	retry(): void {
		this.#line.retry();
	}

	leave(): void {
		document.removeEventListener('visibilitychange', this.#wake);
		removeEventListener('online', this.#wake);
		for (const t of [...this.#timers, ...this.#lost.values()]) clearTimeout(t);
		this.#line.leave();
	}

	readonly #wake = (): void => {
		// a tab that gave its place to another one waits to be asked
		if (document.visibilityState === 'visible' && this.line !== 'elsewhere') this.#line.retry();
	};

	#hear(say: RoomSays): void {
		switch (say.t) {
			case 'room': {
				const here = new SvelteSet(say.guests.map((g) => g.id));
				for (const id of [...this.#seen.keys()]) if (!here.has(id)) this.#gone(id, false);
				for (const g of say.guests) this.#came(g, false);
				this.closed = say.closed;
				this.me = say.you;
				// the table's game follows, if there is one
				this.table = null;
				if (say.move) this.#options.onPlace(say.move);
				return;
			}
			case 'came':
				this.#came(say.guest, true);
				return;
			case 'gone':
				if (!say.lost) this.#gone(say.id, !this.#blocking.has(say.id));
				else if (!this.#lost.has(say.id))
					this.#lost.set(
						say.id,
						setTimeout(() => {
							this.#gone(say.id, true);
						}, LOST_MS),
					);
				return;
			case 'move':
				this.#change(say.id, { move: say.move, ago: 0, at: performance.now() });
				this.#draw?.(say);
				return;
			case 'look':
				this.#change(say.id, { look: say.look });
				this.#draw?.(say);
				return;
			case 'sign': {
				const guest = this.#seen.get(say.id);
				if (!guest) return;
				this.#bubble(say.id, say.sign);
				if (say.sign !== DOTS) this.news = signNews(describe(guest.look), say.sign);
				this.#draw?.(say);
				return;
			}
			case 'table':
				this.#atTable(say.table);
				return;
			case 'closed':
				this.closed = say.seats;
				return;
			case 'taken':
				this.news = m.room_taken();
				this.#options.onTaken();
				return;
			case 'up':
				this.#options.onUp();
				return;
			case 'blocked': {
				const look = this.#blocking.get(say.id);
				if (look) this.#keepBlocked([...this.blocked, { tag: say.tag, look }]);
				return;
			}
			case 'reported':
				this.news = say.ok ? m.room_reported() : m.room_not_reported();
		}
	}

	#atTable(table: TableSeen | null): void {
		const before = this.table;
		this.table = table;
		// the same change again: only someone's look or connection is new
		if (!table || (before?.version === table.version && before.stage === table.stage)) return;
		const news: string[] = [];
		// someone who has just left the game is still known from the table as it was
		const nameOf = (id: number): string => {
			const look = before?.players.find((p) => p.id === id)?.look;
			return look && id !== this.me ? describe(look) : this.nameOf(id);
		};
		if (table.stage === 'proposed') {
			const joined = before?.stage === 'proposed' ? table.players.filter((p) => !isPlayer(before, p.id)) : [];
			if (before?.stage !== 'proposed')
				news.push(
					table.by === this.me ? m.game_proposed_you() : m.game_proposed({ guest: this.nameOf(table.by) }),
				);
			for (const p of joined) if (p.id !== this.me) news.push(m.game_joined({ guest: this.nameOf(p.id) }));
		} else {
			if (table.stage === 'playing' && before?.stage === 'proposed') news.push(m.game_begins());
			news.push(...table.events.map((e) => vandtiaNews(e, nameOf)));
			if (table.stage === 'over') news.push(m.game_over());
			else if (table.view?.turn === this.me) news.push(m.vandtia_your_turn());
		}
		if (news.length === 0) return;
		this.told = news.join(' ');
		this.news = this.told;
	}

	#came(guest: GuestSeen, tell: boolean): void {
		const lost = this.#lost.get(guest.id);
		clearTimeout(lost);
		this.#lost.delete(guest.id);
		const known = this.#seen.has(guest.id);
		this.#seen.set(guest.id, { ...guest, at: performance.now() });
		if (tell && !known) this.news = m.news_came({ guest: describe(guest.look) });
		this.#draw?.({ t: 'came', guest });
		this.#list();
	}

	#gone(id: number, tell: boolean): void {
		const guest = this.#seen.get(id);
		clearTimeout(this.#lost.get(id));
		this.#lost.delete(id);
		this.#blocking.delete(id);
		if (!guest) return;
		this.#seen.delete(id);
		this.bubbles = this.bubbles.filter((b) => b.id !== id);
		if (tell) this.news = m.news_gone({ guest: describe(guest.look) });
		this.#draw?.({ t: 'gone', id, lost: false });
		this.#list();
	}

	#empty(): void {
		for (const id of [...this.#seen.keys()]) this.#gone(id, false);
		this.closed = [];
		this.table = null;
	}

	#change(id: number, change: Partial<GuestSeen & { at: number }>): void {
		const guest = this.#seen.get(id);
		if (!guest) return;
		this.#seen.set(id, { ...guest, ...change });
		this.#list();
	}

	#list(): void {
		this.others = [...this.#seen.values()].map(({ id, look, move }) => ({
			id,
			look,
			seat: move.do === 'sit' ? move.seat : null,
		}));
	}

	#keepBlocked(blocked: readonly Blocked[]): void {
		this.blocked = blocked;
		saveBlocked(this.#options.storage, blocked);
	}

	/** One bubble a guest; a new one takes the old one's place. */
	#bubble(id: number, sign: Sign | typeof DOTS): void {
		const key = ++this.#keys;
		this.bubbles = [...this.bubbles.filter((b) => b.id !== id), { key, id, sign }];
		const ms = sign !== DOTS && isPhrase(sign) ? Math.min(8000, 3000 + 60 * signName(sign).length) : GESTURE_MS;
		this.#later(ms, () => {
			this.bubbles = this.bubbles.filter((b) => b.key !== key);
		});
	}

	#later(ms: number, act: () => void): void {
		const timer = setTimeout(() => {
			this.#timers.delete(timer);
			act();
		}, ms);
		this.#timers.add(timer);
	}
}

const isPlayer = (table: TableSeen, id: number): boolean => table.players.some((p) => p.id === id);

/** The table the guest sits at, where kind phrases can be said. */
export const atTable = (place: RoomPlace, seat: string | null): boolean => tableOf(place, seat) !== null;
