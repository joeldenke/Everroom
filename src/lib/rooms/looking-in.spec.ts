import { expect, it } from 'vitest';
import { changes } from './looking-in.js';
import type { GuestSeen } from './protocol.js';

const guest = (id: number, extra: Partial<GuestSeen> = {}): GuestSeen => ({
	id,
	look: { animal: 'fox', scarf: 'moss' },
	move: { do: 'be', from: [1, 2, 0] },
	cup: false,
	ago: 0,
	...extra,
});
const seen = (...guests: GuestSeen[]): Map<number, GuestSeen> => new Map(guests.map((g) => [g.id, g]));

it('tells who came, who left and what the others did between two looks', () => {
	const sat = guest(2, { move: { do: 'sit', from: [1, 2, 0], seat: 'counter-1' }, cup: true });
	const dressed = guest(3, { look: { animal: 'fox', scarf: 'fjord' } });
	expect(changes(seen(guest(1), guest(2), guest(3)), [sat, dressed, guest(4)])).toEqual([
		{ t: 'gone', id: 1, lost: false },
		{ t: 'cup', id: 2, cup: true },
		{ t: 'move', id: 2, move: sat.move },
		{ t: 'look', id: 3, look: dressed.look },
		{ t: 'came', guest: guest(4) },
	]);
});

it('says nothing about guests who only stayed longer where they were', () => {
	expect(changes(seen(guest(1)), [guest(1, { ago: 10_000 })])).toEqual([]);
});
