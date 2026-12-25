import { expect, it } from 'vitest';
import { BLOCKED_KEY, guestKey, readBlocked, readLeft, saveBlocked, saveLeft } from './identity.js';
import { HELD_MS, isHex128 } from './protocol.js';

const shelf = () => {
	const kept = new Map<string, string>();
	return {
		getItem: (k: string) => kept.get(k) ?? null,
		setItem: (k: string, v: string) => void kept.set(k, v),
	};
};
const closed = {
	getItem: (): string | null => {
		throw new Error('closed');
	},
	setItem: (): void => {
		throw new Error('closed');
	},
};

it('keeps one random number for the browser, and makes one for the visit when nothing can be stored', () => {
	const s = shelf();
	const key = guestKey(s);
	expect(isHex128(key)).toBe(true);
	expect(guestKey(s)).toBe(key);
	expect(guestKey(shelf())).not.toBe(key);
	expect(isHex128(guestKey(closed))).toBe(true);
	expect(isHex128(guestKey(null))).toBe(true);
});

it('remembers who is blocked and drops what it cannot read', () => {
	const s = shelf();
	const one = { tag: 'a'.repeat(32), look: { animal: 'hare', scarf: 'wood' } } as const;
	saveBlocked(s, [one]);
	expect(readBlocked(s)).toEqual([one]);
	s.setItem(BLOCKED_KEY, '{"v":1,"guests":[{"tag":"nope"},null]}');
	expect(readBlocked(s)).toEqual([]);
	expect(readBlocked(closed)).toEqual([]);
	saveBlocked(closed, [one]);
});

it('goes back to the copy the tab has just left, while its place there is held', () => {
	const tab = shelf();
	expect(readLeft(tab, 'cafe', null, 0)).toBeNull();
	saveLeft(tab, 'cafe', 3, 2, 1000);
	expect(readLeft(tab, 'cafe', 2, 1000 + HELD_MS - 1)).toBe(3);
	expect(readLeft(tab, 'cafe', 2, 1000 + HELD_MS)).toBeNull();
	expect(readLeft(tab, 'town', 2, 1001)).toBeNull();
	// a new invitation wins
	expect(readLeft(tab, 'cafe', 4, 1001)).toBeNull();
	saveLeft(closed, 'cafe', 3, null, 0);
	expect(readLeft(closed, 'cafe', null, 0)).toBeNull();
	tab.setItem('everroom.left', '{"v":1,"place":"cafe","copy":99,"invited":null,"at":0}');
	expect(readLeft(tab, 'cafe', null, 1)).toBeNull();
});
