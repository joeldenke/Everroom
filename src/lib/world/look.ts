// What a guest looks like: an animal and a scarf colour (docs/specs/world.md, Guests). Only names from fixed lists,
// never colours or free text, so the same small record can later be kept on the account (roadmap 12) and sent to
// everyone in a room (roadmap 8) without trusting what another browser sends: `parseLook` is the one gate in.

export const ANIMALS = ['fox', 'badger', 'hare'] as const;
export type Animal = (typeof ANIMALS)[number];

/** Wool colours: the brand's own (docs/brand.md) and one fjord blue for contrast with them. */
const WOOL = {
	moss: '#4f6b45',
	orchid: '#b04a7f',
	lamplight: '#f2c46d',
	wood: '#8a5a3b',
	linen: '#efe7d8',
	fjord: '#3f5f7a',
} as const;
export type Scarf = keyof typeof WOOL;
export const SCARVES = Object.keys(WOOL) as readonly Scarf[];

export interface GuestLook {
	readonly animal: Animal;
	readonly scarf: Scarf;
}

/** Shown until the guest has chosen (and where nothing can be stored). */
export const STAND_IN: GuestLook = { animal: 'badger', scarf: 'moss' };

/** The storage key. The stored value is versioned (`v`); a new shape gets a new version and a migration. */
export const LOOK_KEY = 'everroom.look';
const VERSION = 1;

export function scarfColour(scarf: Scarf): string {
	return WOOL[scarf];
}

const isAnimal = (x: unknown): x is Animal => typeof x === 'string' && (ANIMALS as readonly string[]).includes(x);
const isScarf = (x: unknown): x is Scarf => typeof x === 'string' && Object.hasOwn(WOOL, x);

/** A look from untrusted data (storage now, the room later), or null if it is not one. */
export function parseLook(data: unknown): GuestLook | null {
	if (typeof data !== 'object' || data === null) return null;
	const { v, animal, scarf } = data as Record<string, unknown>;
	if (v !== VERSION || !isAnimal(animal) || !isScarf(scarf)) return null;
	return { animal, scarf };
}

/** The record as it is stored and, later, sent. */
export function lookRecord(look: GuestLook): { v: number; animal: Animal; scarf: Scarf } {
	return { v: VERSION, animal: look.animal, scarf: look.scarf };
}

/** The guest's saved look, or null when there is none (or storage is closed to us). */
export function readLook(storage: { getItem(key: string): string | null } | null): GuestLook | null {
	try {
		const raw = storage?.getItem(LOOK_KEY);
		return raw ? parseLook(JSON.parse(raw)) : null;
	} catch {
		return null;
	}
}

/** Keeps the look in this browser; false when it could not (private mode, storage off). */
export function saveLook(storage: { setItem(key: string, value: string): void } | null, look: GuestLook): boolean {
	if (!storage) return false;
	try {
		storage.setItem(LOOK_KEY, JSON.stringify(lookRecord(look)));
		return true;
	} catch {
		return false;
	}
}
