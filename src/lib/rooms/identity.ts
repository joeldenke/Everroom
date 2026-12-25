// What this browser keeps about the guest for the rooms: a random number, so that a block still holds the next day
// (the owner's call, ADR 0005), and the guests this guest has blocked. Never shown to others; the room only ever
// keeps the number's fingerprint.
import { lookRecord, parseLook, type GuestLook } from '../world/look.js';
import { COPIES, HELD_MS, isHex128, MAX_BLOCKS, type RoomPlace } from './protocol.js';

export const KEY_KEY = 'everroom.key';
export const BLOCKED_KEY = 'everroom.blocked';
const VERSION = 1;

type Shelf = Pick<Storage, 'getItem' | 'setItem'> | null;

export interface Blocked {
	/** The blocked guest's fingerprint, told by the room when the guest was blocked. */
	readonly tag: string;
	/** How it looked then, so the guest can tell whom to unblock. */
	readonly look: GuestLook;
}

function newKey(): string {
	return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** The guest's random number; a new one for this visit only where nothing can be stored. */
export function guestKey(shelf: Shelf): string {
	try {
		const kept = shelf?.getItem(KEY_KEY);
		if (isHex128(kept)) return kept;
		const key = newKey();
		shelf?.setItem(KEY_KEY, key);
		return key;
	} catch {
		return newKey();
	}
}

const RULES_KEY = 'everroom.rules';

/** Whether this browser has been asked about the game's rules before; without storage it asks each visit. */
export function hasSeenRules(shelf: Shelf, game: string): boolean {
	try {
		return shelf?.getItem(RULES_KEY)?.split(',').includes(game) ?? false;
	} catch {
		return false;
	}
}

export function saveSeenRules(shelf: Shelf, game: string): void {
	if (hasSeenRules(shelf, game)) return;
	try {
		const before = shelf?.getItem(RULES_KEY);
		shelf?.setItem(RULES_KEY, before ? `${before},${game}` : game);
	} catch {
		// private mode: asked again next time
	}
}

const LEFT_KEY = 'everroom.left';

/**
 * The copy of the room this tab was in when its page went away: a reload within the time the place is held goes back
 * to it, also when it is otherwise full. Kept in the tab only.
 */
export function saveLeft(tab: Shelf, place: RoomPlace, copy: number, invited: number | null, now: number): void {
	try {
		tab?.setItem(LEFT_KEY, JSON.stringify({ v: VERSION, place, copy, invited, at: now }));
	} catch {
		// private mode: the guest comes in as anyone else
	}
}

export function readLeft(tab: Shelf, place: RoomPlace, invited: number | null, now: number): number | null {
	try {
		const data: unknown = JSON.parse(tab?.getItem(LEFT_KEY) ?? 'null');
		if (typeof data !== 'object' || data === null) return null;
		const { v, place: was, copy, invited: before, at } = data as Record<string, unknown>;
		// a new invitation leads elsewhere
		if (v !== VERSION || was !== place || before !== invited) return null;
		if (typeof at !== 'number' || now - at >= HELD_MS || now < at) return null;
		return typeof copy === 'number' && Number.isInteger(copy) && copy >= 1 && copy <= COPIES ? copy : null;
	} catch {
		return null;
	}
}

export function readBlocked(shelf: Shelf): Blocked[] {
	try {
		const data: unknown = JSON.parse(shelf?.getItem(BLOCKED_KEY) ?? 'null');
		if (typeof data !== 'object' || data === null) return [];
		const { v, guests } = data as Record<string, unknown>;
		if (v !== VERSION || !Array.isArray(guests)) return [];
		return guests.flatMap((g: unknown): Blocked[] => {
			const { tag, look } = (g ?? {}) as Record<string, unknown>;
			const parsed = parseLook(look);
			return isHex128(tag) && parsed ? [{ tag, look: parsed }] : [];
		});
	} catch {
		return [];
	}
}

/** Keeps the latest blocks, as many as a room takes. */
export function saveBlocked(shelf: Shelf, blocked: readonly Blocked[]): void {
	const guests = blocked.slice(-MAX_BLOCKS).map((b) => ({ tag: b.tag, look: lookRecord(b.look) }));
	try {
		shelf?.setItem(BLOCKED_KEY, JSON.stringify({ v: VERSION, guests }));
	} catch {
		// private mode: the block holds for this visit
	}
}
