// One copy of a room as a Durable Object (ADR 0005): keeps the connections and lets the pure rules in
// lib/rooms/room.ts decide. It may sleep between messages (WebSocket hibernation), so what it knows about a guest
// lives in that guest's connection. Only a lost guest's place is stored, for at most two minutes, and the game at a
// table or a board for as long as it lasts (one row each, ADR 0011).
import { DurableObject } from 'cloudflare:workers';
import type { BoardTable } from '../lib/games/table';
import {
	CLOSED,
	GAME_BOARDS,
	isRoomPlace,
	parseGuestSays,
	PING,
	PONG,
	toJson,
	write,
	type GameBoard,
	type Onlooker,
	type RoomPlace,
} from '../lib/rooms/protocol';
import { Room, type Member, type Post } from '../lib/rooms/room';
import type { Table } from '../lib/rooms/tables';
import { DESK, fingerprint, ownExports, type Env } from './env';

/** A connection silent this long (the browser pings every 25 s) is lost: a phone in a pocket never says goodbye. */
const SILENT_MS = 70_000;
const SWEEP_MS = 60_000;
/** Messages a connection may send in ten seconds: the stick sends at most four a second, an air hockey player eight. */
const BURST = 120;
const BURST_MS = 10_000;

interface Attached {
	readonly place: RoomPlace;
	readonly copy: number;
	readonly since: number;
	readonly member: Member | null;
}

const TABLE = 'table:';
/** Decks are shuffled with it, so it must not be possible to work out. */
const random = (): number => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;

const attached = (ws: WebSocket): Attached | null => ws.deserializeAttachment() as Attached | null;

export class RoomObject extends DurableObject<Env> {
	#room: Room | null = null;
	/** The game tables as they were last stored. */
	readonly #kept = new Map<GameBoard, BoardTable>();
	/** Only while awake: a room that sleeps is not being flooded. */
	readonly #pace = new WeakMap<WebSocket, { from: number; count: number }>();

	constructor(ctx: DurableObjectState, env: Env) {
		super(ctx, env);
		ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
		void ctx.blockConcurrencyWhile(async () => {
			const members: Member[] = [];
			let where: Attached | null = null;
			for (const ws of ctx.getWebSockets()) {
				const a = attached(ws);
				if (!a || ws.readyState !== WebSocket.OPEN) continue;
				where = a;
				if (a.member) members.push(a.member);
			}
			const held = await ctx.storage.list<Attached>({ prefix: 'held:' });
			for (const a of held.values()) {
				where ??= a;
				if (a.member) members.push(a.member);
			}
			for (const at of GAME_BOARDS) {
				const table = await ctx.storage.get<BoardTable>(`board:${at}`);
				if (table) this.#kept.set(at, table);
			}
			const stored = await ctx.storage.list<Table>({ prefix: TABLE });
			if (where) {
				const tables = [...stored].map(([key, table]) => [key.slice(TABLE.length), table] as const);
				this.#room = new Room(where.place, where.copy, members, random, tables, this.#kept);
				this.#send(this.#room.tidy(Date.now()));
				await this.#keepTables(this.#room);
			} else if (stored.size > 0) await ctx.storage.delete([...stored.keys()]);
		});
	}

	/** Opens a connection, or answers 409 when the room is full (the Worker then tries the next copy). */
	async fetch(request: Request): Promise<Response> {
		const url = new URL(request.url);
		const place = url.searchParams.get('place');
		const copy = Number(url.searchParams.get('copy'));
		if (!isRoomPlace(place)) return new Response(null, { status: 404 });
		this.#room ??= new Room(place, copy, [], random);
		// those who have connected but not yet said hello count too
		const arriving = this.#sockets().filter((ws) => !attached(ws)?.member).length;
		if (!this.#room.fits(url.searchParams.has('back'), arriving)) return new Response(null, { status: 409 });
		const { 0: client, 1: server } = new WebSocketPair();
		this.ctx.acceptWebSocket(server);
		const a: Attached = { place, copy, since: Date.now(), member: null };
		server.serializeAttachment(a);
		await this.#wakeIn(SWEEP_MS);
		return new Response(null, { status: 101, webSocket: client });
	}

	/** Who is seen through the windows, as JSON, and whether a newcomer would get in here. Wakes and stores nothing. */
	async lookIn({ key, blocks }: Onlooker): Promise<{ fits: boolean; json: string }> {
		const tag = await fingerprint(key);
		const guests = this.#room?.seenFromOutside(tag, blocks, Date.now()) ?? [];
		return { fits: this.#room?.fits(false) ?? true, json: toJson({ guests }) };
	}

	async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
		const room = this.#room;
		const a = attached(ws);
		if (!room || !a) return;
		const now = Date.now();
		const say = typeof message === 'string' ? parseGuestSays(message, room.place) : null;
		if (!say || this.#tooMany(ws, now)) {
			ws.close(CLOSED.refused);
			await this.#gone(ws, false);
			return;
		}
		if (!a.member) {
			if (say.t !== 'hello') return;
			const tag = await fingerprint(say.key);
			// two hellos on one connection, or a connection that closed while the fingerprint was made
			if (attached(ws)?.member || ws.readyState !== WebSocket.OPEN) return;
			await this.#letGo(room, now);
			const { id, replaced, posts } = room.join(say, tag, now);
			if (replaced !== null) {
				const old = this.#socketOf(replaced);
				old?.serializeAttachment(null);
				old?.close(CLOSED.elsewhere);
			}
			this.#attach(ws, a, room.get(id) ?? null);
			await this.#keepTables(room);
			this.#send(posts);
			await this.ctx.storage.delete(`held:${tag}`);
			await this.#keepBoards(room);
			return;
		}
		const { posts, report } = room.hear(a.member.id, say, now);
		this.#attach(ws, a, room.get(a.member.id) ?? null);
		await this.#keepTables(room);
		this.#send(posts);
		await this.#keepBoards(room);
		if (report) {
			const ok = await ownExports(this.ctx)
				.DeskObject.getByName(DESK)
				.keep(report)
				.catch(() => false);
			this.#send([{ to: a.member.id, say: { t: 'reported', ok } }]);
		}
	}

	async webSocketClose(ws: WebSocket, code: number): Promise<void> {
		await this.#gone(ws, code !== CLOSED.left);
	}

	async webSocketError(ws: WebSocket): Promise<void> {
		await this.#gone(ws, true);
	}

	/** Once a minute while someone is here: lets go of silent connections and places kept long enough. */
	async alarm(): Promise<void> {
		const now = Date.now();
		for (const ws of this.#sockets()) {
			const heard = this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0;
			const a = attached(ws);
			const last = Math.max(heard, a?.since ?? 0);
			if (now - last < (a?.member ? SILENT_MS : SWEEP_MS / 2)) continue;
			ws.close(CLOSED.refused);
			await this.#gone(ws, true);
		}
		if (!this.#room) return;
		await this.#letGo(this.#room, now);
		const { here, held } = this.#room.count();
		if (here + held > 0 || this.#sockets().length > 0) await this.#wakeIn(SWEEP_MS);
	}

	/** Lets go of places kept long enough, also when the alarm is late. */
	async #letGo(room: Room, now: number): Promise<void> {
		const { tags, posts } = room.expire(now);
		await this.#keepTables(room);
		this.#send(posts);
		if (tags.length > 0) await this.ctx.storage.delete(tags.map((t) => `held:${t}`));
		await this.#keepBoards(room);
	}

	/** Stores the game tables that changed, so a game survives the room's sleep. */
	async #keepBoards(room: Room): Promise<void> {
		const tables = room.boards();
		for (const at of GAME_BOARDS) {
			const table = tables.get(at);
			if (table === this.#kept.get(at)) continue;
			if (table) {
				this.#kept.set(at, table);
				await this.ctx.storage.put(`board:${at}`, table);
			} else {
				this.#kept.delete(at);
				await this.ctx.storage.delete(`board:${at}`);
			}
		}
	}

	/** Stores the games that changed, one row a table, and deletes those that ended. */
	async #keepTables(room: Room): Promise<void> {
		for (const [id, table] of room.unsaved())
			await (table ? this.ctx.storage.put(TABLE + id, table) : this.ctx.storage.delete(TABLE + id));
	}

	async #gone(ws: WebSocket, lost: boolean): Promise<void> {
		const a = attached(ws);
		// a guest leaves once, however many ways its connection ends
		ws.serializeAttachment(null);
		if (!a?.member || !this.#room) return;
		const posts = this.#room.leave(a.member.id, lost, Date.now());
		await this.#keepTables(this.#room);
		this.#send(posts);
		await this.#keepBoards(this.#room);
		const member = this.#room.get(a.member.id);
		if (!member) return;
		const held: Attached = { ...a, member };
		await this.ctx.storage.put(`held:${member.tag}`, held);
		await this.#wakeIn(SWEEP_MS);
	}

	#sockets(): WebSocket[] {
		return this.ctx.getWebSockets().filter((ws) => ws.readyState === WebSocket.OPEN && attached(ws) !== null);
	}

	#socketOf(id: number): WebSocket | undefined {
		return this.#sockets().find((ws) => attached(ws)?.member?.id === id);
	}

	#attach(ws: WebSocket, a: Attached, member: Member | null): void {
		const next: Attached = { ...a, member };
		ws.serializeAttachment(next);
	}

	#send(posts: readonly Post[]): void {
		if (posts.length === 0) return;
		const sockets = new Map(this.#sockets().map((ws) => [attached(ws)?.member?.id, ws]));
		for (const { to, say } of posts) sockets.get(to)?.send(write(say));
	}

	#tooMany(ws: WebSocket, now: number): boolean {
		const p = this.#pace.get(ws);
		if (!p || now - p.from > BURST_MS) {
			this.#pace.set(ws, { from: now, count: 1 });
			return false;
		}
		p.count++;
		return p.count > BURST;
	}

	/** An alarm costs a stored row, so one that is already set is left alone. */
	async #wakeIn(ms: number): Promise<void> {
		if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + ms);
	}
}
