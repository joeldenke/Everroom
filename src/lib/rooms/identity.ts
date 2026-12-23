// What this browser keeps about the guest for the rooms: a random number, so that a block still holds the next day
// (the owner's call, ADR 0005), and the guests this guest has blocked. Never shown to others; the room only ever
// keeps the number's fingerprint.
import { lookRecord, parseLook, type GuestLook } from '../world/look.js';
import { isHex128, MAX_BLOCKS } from './protocol.js';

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
