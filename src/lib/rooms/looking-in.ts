// Looking in through the café's shop windows from the square: asks the café now and then who is there, without going
// in, and tells the 3D view what changed since the last look. Loaded with the rest of being together (lazy.ts).
import type { OthersSay } from '../world/others.js';
import { guestKey, readBlocked } from './identity.js';
import { parseInside, type GuestSeen } from './protocol.js';

/** Often enough to follow someone to their chair, seldom enough for the free tier (spec, *Free-tier budget*). */
const EVERY_MS = 10_000;

export interface LookingInOptions {
	readonly storage: Storage | null;
	/** How many guests are seen; null when the café cannot be asked. */
	readonly onCount: (count: number | null) => void;
	readonly ask?: (body: string) => Promise<string | null>;
}

export interface LookingIn {
	/** Lets the 3D view show them: everyone seen now, then what changes. */
	draw(hear: (say: OthersSay) => void): void;
	/** Looks away: nobody is seen any longer. */
	stop(): void;
}

async function askCafe(body: string): Promise<string | null> {
	const answer = await fetch('/rooms/cafe', { method: 'POST', body });
	return answer.ok ? answer.text() : null;
}

/** What happened between two looks through the window. */
export function changes(before: ReadonlyMap<number, GuestSeen>, now: readonly GuestSeen[]): OthersSay[] {
	const says: OthersSay[] = [];
	const here = new Set(now.map((g) => g.id));
	for (const id of before.keys()) if (!here.has(id)) says.push({ t: 'gone', id, lost: false });
	for (const guest of now) {
		const { id, look, move, cup } = guest;
		const old = before.get(id);
		if (!old) {
			says.push({ t: 'came', guest });
			continue;
		}
		if (old.look.animal !== look.animal || old.look.scarf !== look.scarf) says.push({ t: 'look', id, look });
		if (old.cup !== cup) says.push({ t: 'cup', id, cup });
		if (JSON.stringify(old.move) !== JSON.stringify(move)) says.push({ t: 'move', id, move });
	}
	return says;
}

export function lookIn({ storage, onCount, ask = askCafe }: LookingInOptions): LookingIn {
	const key = guestKey(storage);
	let seen: ReadonlyMap<number, GuestSeen> = new Map();
	let hear: ((say: OthersSay) => void) | null = null;
	let stopped = false;

	const show = (guests: readonly GuestSeen[]): void => {
		if (hear) for (const say of changes(seen, guests)) hear(say);
		seen = new Map(guests.map((g) => [g.id, g]));
	};
	const look = async (): Promise<void> => {
		if (document.hidden) return;
		// read anew each time: a block made a moment ago holds here too
		const blocks = readBlocked(storage).map((b) => b.tag);
		const text = await ask(JSON.stringify({ key, blocks })).catch(() => null);
		if (stopped) return;
		const guests = text === null ? null : parseInside(text);
		// a look that failed shows an empty room rather than people who may have left
		show(guests ?? []);
		onCount(guests?.length ?? null);
	};
	const again = (): void => void look();
	const timer = setInterval(again, EVERY_MS);
	document.addEventListener('visibilitychange', again);
	again();

	return {
		draw(next) {
			hear = next;
			for (const guest of seen.values()) next({ t: 'came', guest });
		},
		stop() {
			stopped = true;
			clearInterval(timer);
			document.removeEventListener('visibilitychange', again);
			show([]);
			onCount(null);
		},
	};
}
