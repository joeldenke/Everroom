// What a guest's browser and a room say to each other (ADR 0005): small JSON messages, parsed on both sides through
// the functions here, so neither trusts the other. Guests send intentions (where to walk, which chair), never a
// stream of positions. No free text anywhere: signs and reasons are names from fixed lists.
import { parseLive, type Live } from '../games/airhockey/live.js';
import type { Outcome } from '../games/game.js';
import { isCount, isId, isList, isRaw, type Raw } from '../games/read.js';
import { CAFE_GROUND, type Ground } from '../world/ground.js';
import { lookRecord, parseLook, type GuestLook } from '../world/look.js';
import { HALL_GROUND } from '../world/hallplan.js';
import { TOWN_GROUND } from '../world/townplan.js';
import { isShot, type Puck, type Shot } from '../games/shuffleboard/board.js';
import type { ShotEvent, State } from '../games/shuffleboard/rules.js';
import { BOARD_ACTS, type BoardTable, type BoardAct } from '../games/table.js';
import { isGameName, parseAsk, rulesOf, type Ask, type GameName, type Shown } from './tables.js';
import { isGesture, isPhrase, type Sign } from './signs.js';

export * from './signs.js';

export const PROTOCOL = 6;

/** The places that are rooms, how many guests one copy holds and the ground they walk on. */
export const ROOMS = {
	cafe: { holds: 12, ground: CAFE_GROUND },
	town: { holds: 24, ground: TOWN_GROUND },
	hall: { holds: 12, ground: HALL_GROUND },
} as const satisfies Record<string, { holds: number; ground: Ground }>;
export type RoomPlace = keyof typeof ROOMS;
export const isRoomPlace = (x: unknown): x is RoomPlace => typeof x === 'string' && Object.hasOwn(ROOMS, x);
/** How long the room keeps a lost guest's place. */
export const HELD_MS = 2 * 60_000;

/** Seats that share a table; benches, armchairs, the counter and the window sofa belong to none. */
const TABLES: ReadonlySet<string> = new Set([
	'doorTable',
	'sofaCorner',
	'middlePair',
	'middleFront',
	'middleBack',
	'windowNorth',
	'windowMiddle',
	'windowSouth',
	'terraceWest',
	'terraceMiddle',
	'terraceEast',
	'shuffleboard',
	'airhockey',
	'highWest',
	'highEast',
]);
/** The tables with a game of their own. */
export const GAME_BOARDS = ['shuffleboard'] as const;
export type GameBoard = (typeof GAME_BOARDS)[number];

/** The game table a seat stands at, or null. */
export function boardOf(place: RoomPlace, seatId: string | null): GameBoard | null {
	const table = tableOf(place, seatId);
	return GAME_BOARDS.find((t) => t === table) ?? null;
}

/** The table a seat stands at, or null. */
export function tableOf(place: RoomPlace, seatId: string | null): string | null {
	const at = ROOMS[place].ground.seats.find((s) => s.id === seatId)?.place;
	return at !== undefined && TABLES.has(at) ? at : null;
}

/** Tables made for one game; at the others guests play cards. */
const MADE_FOR: Readonly<Partial<Record<string, GameName>>> = { airhockey: 'airhockey' };
export const gameAt = (table: string): GameName => MADE_FOR[table] ?? 'vandtia';
/** Whether the guest in a seat can play its table's game: at a table made for one, only from the places to stand. */
export function playsFrom(place: RoomPlace, seatId: string | null): boolean {
	const seat = ROOMS[place].ground.seats.find((s) => s.id === seatId);
	return seat !== undefined && (!(seat.place in MADE_FOR) || seat.kind === 'standing');
}

/** Where coffee is served, so where a guest can have a cup (spec, *Coffee*). */
export const servesCoffee = (place: RoomPlace): boolean => place === 'cafe';
/** What the rest of the room sees of a phrase at a table: that something is said, not what. */
export const DOTS = 'dots';

export const REASONS = ['follows', 'pesters', 'signs', 'other'] as const;
export type Reason = (typeof REASONS)[number];

const isIn = <T extends string>(list: readonly T[], x: unknown): x is T =>
	typeof x === 'string' && (list as readonly string[]).includes(x);
export const isReason = (x: unknown): x is Reason => isIn(REASONS, x);

/** Where a guest was when it set off: x, z and the way it faced. */
export type Spot = readonly [x: number, z: number, facing: number];

/** What a guest is doing, from where: every browser walks it there with the same code (guest.ts). */
export type Move =
	| { readonly do: 'be'; readonly from: Spot }
	| { readonly do: 'go'; readonly from: Spot; readonly to: readonly [number, number] }
	| { readonly do: 'sit'; readonly from: Spot; readonly seat: string }
	/** Walking by stick or arrow keys, along `dir` (its length is the share of walking speed), until the next move. */
	| { readonly do: 'steer'; readonly from: Spot; readonly dir: readonly [number, number] };

/** A guest as the others see it: a number that means something only in this room, for this visit. */
export interface GuestSeen {
	readonly id: number;
	readonly look: GuestLook;
	readonly move: Move;
	/** Whether it has a cup of coffee. */
	readonly cup: boolean;
	/** Milliseconds since the move began. */
	readonly ago: number;
}

/** A game table as a guest is told of it: the turn's beginning as milliseconds ago, since clocks differ. */
export type BoardSeen =
	| Exclude<BoardTable, { phase: 'playing' | 'over' }>
	| (Omit<Extract<BoardTable, { phase: 'playing' | 'over' }>, 'since'> & { readonly ago: number });
/** A player at a table's game. `here` is false while its connection is lost and its chair is kept. */
export interface PlayerSeen {
	readonly id: number;
	readonly look: GuestLook;
	readonly seat: string;
	readonly here: boolean;
}

/** The game at the guest's own table, as this guest may see it. */
export type TableSeen = { readonly [G in GameName]: TableOf<G> }[GameName];
export interface TableOf<G extends GameName> {
	readonly game: G;
	readonly version: number;
	readonly stage: 'proposed' | 'playing' | 'over';
	/** Who proposed it, and may start it. */
	readonly by: number;
	readonly players: readonly PlayerSeen[];
	/** Whom the game waits for, and for how many milliseconds it has. */
	readonly waiting: readonly number[];
	readonly idle: number;
	/** Only while playing. */
	readonly view: Shown[G]['view'] | null;
	/** Only once it is over. */
	readonly outcome: Outcome | null;
	/** What the latest change was, to tell and to show. */
	readonly events: readonly Shown[G]['event'][];
}

/** From the guest's browser to the room. */
export type GuestSays =
	| {
			readonly t: 'hello';
			/** The random number kept in the guest's browser; the room keeps only its fingerprint. */
			readonly key: string;
			readonly look: GuestLook;
			/** Fingerprints of the guests this guest has blocked. */
			readonly blocks: readonly string[];
			/** Where the guest already is, when it comes back after a lost connection. */
			readonly move: Move | null;
			readonly cup: boolean;
	  }
	| { readonly t: 'move'; readonly move: Move }
	/** Took a cup at the counter, or put it down. */
	| { readonly t: 'cup'; readonly cup: boolean }
	| { readonly t: 'look'; readonly look: GuestLook }
	| { readonly t: 'sign'; readonly sign: Sign }
	/** At the game table the guest is at: proposes a game, joins, starts … or makes its move. */
	| { readonly t: 'board'; readonly act: BoardAct }
	| { readonly t: 'play'; readonly shot: Shot }
	/** Something about the game at the guest's own table. */
	| { readonly t: 'ask'; readonly ask: Ask }
	/** In the middle of a rally at the air hockey table. */
	| { readonly t: 'live'; readonly live: Live }
	| { readonly t: 'block'; readonly id: number }
	| { readonly t: 'unblock'; readonly tag: string }
	| { readonly t: 'report'; readonly id: number; readonly reason: Reason };

/** From the room to a guest's browser. */
export type RoomSays =
	| {
			readonly t: 'room';
			readonly you: number;
			/** Which copy of the room this is, so a lost connection leads back to the same one. */
			readonly copy: number;
			/** Where the room kept the guest's place, if it was here moments ago. */
			readonly move: Move | null;
			/** Whether the guest still has the cup it had moments ago. */
			readonly cup: boolean;
			readonly guests: readonly GuestSeen[];
			readonly closed: readonly string[];
	  }
	| { readonly t: 'came'; readonly guest: GuestSeen }
	/** `lost`: the connection broke, so the guest may be back in a moment. */
	| { readonly t: 'gone'; readonly id: number; readonly lost: boolean }
	| { readonly t: 'move'; readonly id: number; readonly move: Move }
	| { readonly t: 'look'; readonly id: number; readonly look: GuestLook }
	| { readonly t: 'cup'; readonly id: number; readonly cup: boolean }
	| { readonly t: 'sign'; readonly id: number; readonly sign: Sign | typeof DOTS }
	/** The game at the guest's own table; null when there is none, or none any more. */
	| { readonly t: 'table'; readonly table: TableSeen | null }
	/** What a player at the guest's own table told, and which hit is the latest the room has taken. */
	| { readonly t: 'live'; readonly by: number; readonly n: number; readonly live: Live }
	/** Seats that cannot be taken although nobody is seen in them (see *Blocking at a table* in the spec). */
	| { readonly t: 'closed'; readonly seats: readonly string[] }
	/** A game table as it is now, with the shot that led there, if one did. */
	| { readonly t: 'board'; readonly at: GameBoard; readonly table: BoardSeen; readonly event: ShotEvent | null }
	/** The seat the guest was heading for is taken: it stays where it is. */
	| { readonly t: 'taken'; readonly seat: string }
	/** The guest blocked someone at its own table, so it gets up. */
	| { readonly t: 'up' }
	| { readonly t: 'blocked'; readonly id: number; readonly tag: string }
	| { readonly t: 'reported'; readonly ok: boolean };

/** Why a room closes a connection (WebSocket close codes 4000–4999 are ours). */
export const CLOSED = {
	/** The guest walked out: nothing is kept. */
	left: 4000,
	/** Every copy of the room is full. */
	full: 4001,
	/** The free tier is used up for the day. */
	resting: 4002,
	/** The same guest came in from another tab. */
	elsewhere: 4003,
	/** Messages the room does not understand, or far too many. */
	refused: 4004,
} as const;

/** The heartbeat: answered by Cloudflare without waking the room. */
export const PING = 'ping';
export const PONG = 'pong';

export const MAX_MESSAGE = 16_000;
export const MAX_BLOCKS = 200;

// ------------------------------------------------------------------ reading what the other side sent

const numbers = (x: unknown, n: number, max: number): x is number[] =>
	Array.isArray(x) &&
	x.length === n &&
	x.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= max);
/** 128 bits in hex: a guest's key and its fingerprint both look like this. */
export const isHex128 = (x: unknown): x is string => typeof x === 'string' && /^[0-9a-f]{32}$/.test(x);

function readJson(text: string): Raw | null {
	try {
		const data: unknown = JSON.parse(text);
		return isRaw(data) ? data : null;
	} catch {
		return null;
	}
}

function parseMove(x: unknown, place: RoomPlace): Move | null {
	if (!isRaw(x)) return null;
	const { seats, floor } = ROOMS[place].ground;
	const inside = (px: number, pz: number): boolean =>
		px >= floor.minX - 1 && px <= floor.maxX + 1 && pz >= floor.minZ - 1 && pz <= floor.maxZ + 1;
	if (!numbers(x.from, 3, 1000) || !inside(x.from[0], x.from[1])) return null;
	const from: Spot = [x.from[0], x.from[1], x.from[2]];
	switch (x.do) {
		case 'be':
			return { do: 'be', from };
		case 'go':
			if (!numbers(x.to, 2, 1000) || !inside(x.to[0], x.to[1])) return null;
			return { do: 'go', from, to: [x.to[0], x.to[1]] };
		case 'sit': {
			const seat = seats.find((s) => s.id === x.seat);
			return seat ? { do: 'sit', from, seat: seat.id } : null;
		}
		case 'steer':
			if (!numbers(x.dir, 2, 1)) return null;
			return { do: 'steer', from, dir: [x.dir[0], x.dir[1]] };
		default:
			return null;
	}
}

export function parseGuestSays(text: string, place: RoomPlace): GuestSays | null {
	if (text.length > MAX_MESSAGE) return null;
	const x = readJson(text);
	if (!x) return null;
	switch (x.t) {
		case 'hello': {
			const look = parseLook(x.look);
			if (x.v !== PROTOCOL || !isHex128(x.key) || !look) return null;
			if (!Array.isArray(x.blocks) || x.blocks.length > MAX_BLOCKS || !x.blocks.every(isHex128)) return null;
			return {
				t: 'hello',
				key: x.key,
				look,
				blocks: x.blocks,
				move: parseMove(x.move, place),
				cup: x.cup === true,
			};
		}
		case 'move': {
			const move = parseMove(x.move, place);
			return move && { t: 'move', move };
		}
		case 'look': {
			const look = parseLook(x.look);
			return look && { t: 'look', look };
		}
		case 'cup':
			return typeof x.cup === 'boolean' ? { t: 'cup', cup: x.cup } : null;
		case 'sign':
			return isGesture(x.sign) || isPhrase(x.sign) ? { t: 'sign', sign: x.sign } : null;
		case 'board':
			return isIn(BOARD_ACTS, x.act) ? { t: 'board', act: x.act } : null;
		case 'play': {
			if (!isRaw(x.shot) || !isShot(x.shot)) return null;
			const { at, dir, power } = x.shot;
			return { t: 'play', shot: { at, dir, power } };
		}
		case 'ask': {
			const ask = parseAsk(x.ask);
			return ask && { t: 'ask', ask };
		}
		case 'live': {
			const live = parseLive(x.live);
			return live && { t: 'live', live };
		}
		case 'block':
			return isId(x.id) ? { t: 'block', id: x.id } : null;
		case 'unblock':
			return isHex128(x.tag) ? { t: 'unblock', tag: x.tag } : null;
		case 'report':
			return isId(x.id) && isReason(x.reason) ? { t: 'report', id: x.id, reason: x.reason } : null;
		default:
			return null;
	}
}

function parseSeen(x: unknown, place: RoomPlace): GuestSeen | null {
	if (!isRaw(x) || !isId(x.id) || typeof x.ago !== 'number' || !Number.isFinite(x.ago)) return null;
	const look = parseLook(x.look);
	const move = parseMove(x.move, place);
	return look && move && { id: x.id, look, move, cup: x.cup === true, ago: Math.max(0, x.ago) };
}

const small = (x: unknown): x is number => isCount(x) && x < 1000;
const counts = (x: unknown): x is number[] => Array.isArray(x) && x.length <= 12 && x.every(small);
const ids = (x: unknown): x is number[] => Array.isArray(x) && x.length <= 12 && x.every(isId);

function parsePucks(x: unknown, sides: number): Puck[] | null {
	if (!Array.isArray(x) || x.length > 12) return null;
	const pucks: Puck[] = [];
	for (const p of x as unknown[]) {
		if (!isRaw(p) || !small(p.side) || p.side >= sides) return null;
		if (typeof p.x !== 'number' || typeof p.y !== 'number') return null;
		pucks.push({ side: p.side, x: p.x, y: p.y });
	}
	return pucks;
}

function parseState(x: unknown): State | null {
	if (!isRaw(x) || !Array.isArray(x.sides) || !x.sides.every(counts)) return null;
	const { sides, left, points, round, turn } = x;
	const pucks = parsePucks(x.pucks, sides.length);
	if (!pucks || !counts(left) || !counts(points) || !small(round)) return null;
	if (left.length !== sides.length || points.length !== sides.length) return null;
	if (turn !== null && !(small(turn) && turn < sides.length)) return null;
	return { sides, left, points, round, turn, pucks };
}

function parseBoard(x: unknown): BoardSeen | null {
	if (!isRaw(x)) return null;
	switch (x.phase) {
		case 'open':
			return { phase: 'open' };
		case 'proposed':
			return ids(x.joined) ? { phase: 'proposed', joined: x.joined } : null;
		case 'playing':
		case 'over': {
			const state = parseState(x.state);
			if (!state || !ids(x.players) || typeof x.ago !== 'number') return null;
			return { phase: x.phase, players: x.players, state, ago: x.ago };
		}
		default:
			return null;
	}
}

function parseShot(x: unknown): ShotEvent | null {
	if (!isRaw(x) || !small(x.player) || !small(x.side) || !isRaw(x.shot) || !isShot(x.shot)) return null;
	const before = parsePucks(x.before, 12);
	const rest = parsePucks(x.rest, 12);
	if (!before || !rest) return null;
	const { at, dir, power } = x.shot;
	const scored = counts(x.scored) ? x.scored : null;
	return { player: x.player, side: x.side, shot: { at, dir, power }, before, rest, scored };
}

function parseOutcome(x: unknown): Outcome | null {
	if (!isRaw(x) || !isList(x.order, isId, 10) || (x.last !== null && !isId(x.last))) return null;
	return isList(x.points, isCount, 10)
		? { order: x.order, last: x.last, points: x.points }
		: { order: x.order, last: x.last };
}

function parseTable(x: unknown, place: RoomPlace): TableSeen | null {
	if (!isRaw(x) || !isGameName(x.game) || !isCount(x.version) || !isId(x.by) || !isCount(x.idle)) return null;
	const { game, version, stage, by, idle, waiting } = x;
	if (stage !== 'proposed' && stage !== 'playing' && stage !== 'over') return null;
	if (!Array.isArray(x.players) || !Array.isArray(x.events) || !isList(waiting, isId, 10)) return null;
	const players = x.players.flatMap((p: unknown) => {
		const look = isRaw(p) ? parseLook(p.look) : null;
		const seat = isRaw(p) ? ROOMS[place].ground.seats.find((s) => s.id === p.seat)?.id : undefined;
		return isRaw(p) && isId(p.id) && look && seat ? [{ id: p.id, look, seat, here: p.here === true }] : [];
	});
	const rules = rulesOf(game);
	const view = rules.parseView(x.view);
	const outcome = parseOutcome(x.outcome);
	if ((stage === 'playing' && !view) || (stage === 'over' && !outcome)) return null;
	const events = x.events.map((e) => rules.parseEvent(e)).filter((e) => e !== null);
	// the game's own rules have just read the view and the events
	return { game, version, stage, by, players, waiting, idle, view, outcome, events } as TableSeen;
}

const strings = (x: unknown): string[] => (Array.isArray(x) ? x.filter((s) => typeof s === 'string') : []);

export function parseRoomSays(text: string, place: RoomPlace): RoomSays | null {
	const x = readJson(text);
	if (!x) return null;
	switch (x.t) {
		case 'room':
			if (!isId(x.you) || !isId(x.copy) || !Array.isArray(x.guests)) return null;
			return {
				t: 'room',
				you: x.you,
				copy: x.copy,
				move: parseMove(x.move, place),
				cup: x.cup === true,
				guests: x.guests.map((g) => parseSeen(g, place)).filter((g) => g !== null),
				closed: strings(x.closed),
			};
		case 'came': {
			const guest = parseSeen(x.guest, place);
			return guest && { t: 'came', guest };
		}
		case 'gone':
			return isId(x.id) ? { t: 'gone', id: x.id, lost: x.lost === true } : null;
		case 'move': {
			const move = parseMove(x.move, place);
			return isId(x.id) && move ? { t: 'move', id: x.id, move } : null;
		}
		case 'look': {
			const look = parseLook(x.look);
			return isId(x.id) && look ? { t: 'look', id: x.id, look } : null;
		}
		case 'cup':
			return isId(x.id) && typeof x.cup === 'boolean' ? { t: 'cup', id: x.id, cup: x.cup } : null;
		case 'sign':
			if (!isId(x.id) || !(isGesture(x.sign) || isPhrase(x.sign) || x.sign === DOTS)) return null;
			return { t: 'sign', id: x.id, sign: x.sign };
		case 'table':
			return { t: 'table', table: parseTable(x.table, place) };
		case 'live': {
			const live = parseLive(x.live);
			return live && isId(x.by) && isCount(x.n) ? { t: 'live', by: x.by, n: x.n, live } : null;
		}
		case 'closed':
			return { t: 'closed', seats: strings(x.seats) };
		case 'board': {
			const table = parseBoard(x.table);
			return table && isIn(GAME_BOARDS, x.at) ? { t: 'board', at: x.at, table, event: parseShot(x.event) } : null;
		}
		case 'taken':
			return typeof x.seat === 'string' ? { t: 'taken', seat: x.seat } : null;
		case 'up':
			return { t: 'up' };
		case 'blocked':
			return isId(x.id) && isHex128(x.tag) ? { t: 'blocked', id: x.id, tag: x.tag } : null;
		case 'reported':
			return { t: 'reported', ok: x.ok === true };
		default:
			return null;
	}
}

/** Someone looking in through the café's windows: only so that blocks hold through the glass too. */
export interface Onlooker {
	readonly key: string;
	readonly blocks: readonly string[];
}

export function parseOnlooker(text: string): Onlooker | null {
	const x = text.length > MAX_MESSAGE ? null : readJson(text);
	if (!x || !isHex128(x.key)) return null;
	if (!Array.isArray(x.blocks) || x.blocks.length > MAX_BLOCKS || !x.blocks.every(isHex128)) return null;
	return { key: x.key, blocks: x.blocks };
}

/** The guests seen through the café's windows. */
export function parseInside(text: string): GuestSeen[] | null {
	const x = readJson(text);
	return x && Array.isArray(x.guests) ? x.guests.map((g) => parseSeen(g, 'cafe')).filter((g) => g !== null) : null;
}

/** Looks travel as the same versioned record that is stored, so `parseLook` is the one gate on both sides. */
export function toJson(data: object): string {
	return JSON.stringify(data, (key, value: unknown) => (key === 'look' ? lookRecord(value as GuestLook) : value));
}

export function write(say: GuestSays | RoomSays): string {
	return toJson(say.t === 'hello' ? { v: PROTOCOL, ...say } : say);
}
