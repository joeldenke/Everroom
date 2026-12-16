import { describe, expect, it } from 'vitest';
import { ANIMALS, LOOK_KEY, parseLook, readLook, SCARVES, saveLook, scarfColour, STAND_IN } from './look';

/** A Storage stand-in: a map, optionally failing like Safari's private mode or a full quota. */
function memory(fail = false): Pick<Storage, 'getItem' | 'setItem'> & { data: Map<string, string> } {
	const data = new Map<string, string>();
	return {
		data,
		getItem: (k) => {
			if (fail) throw new Error('denied');
			return data.get(k) ?? null;
		},
		setItem: (k, v) => {
			if (fail) throw new Error('denied');
			data.set(k, v);
		},
	};
}

describe('parseLook', () => {
	it('accepts every animal with every scarf', () => {
		for (const animal of ANIMALS)
			for (const scarf of SCARVES) expect(parseLook({ v: 1, animal, scarf })).toEqual({ animal, scarf });
	});

	it('refuses what is not a look: unknown names, wrong types, other versions', () => {
		for (const bad of [
			null,
			undefined,
			'fox',
			42,
			[],
			{},
			{ v: 1, animal: 'dragon', scarf: 'moss' },
			{ v: 1, animal: 'fox', scarf: '#ff0000' },
			{ v: 1, animal: 'fox' },
			{ v: 2, animal: 'fox', scarf: 'moss' },
			{ animal: 'fox', scarf: 'moss' },
			{ v: 1, animal: 'toString', scarf: 'moss' },
		])
			expect(parseLook(bad), JSON.stringify(bad)).toBeNull();
	});

	it('ignores fields it does not know, so a newer sender does not break an older reader', () => {
		expect(parseLook({ v: 1, animal: 'hare', scarf: 'orchid', hat: 'beret' })).toEqual({
			animal: 'hare',
			scarf: 'orchid',
		});
	});
});

describe('saving and reading the look', () => {
	it('reads back what was saved, under one versioned key', () => {
		const storage = memory();
		expect(readLook(storage)).toBeNull();
		expect(saveLook(storage, { animal: 'fox', scarf: 'lamplight' })).toBe(true);
		expect(JSON.parse(storage.data.get(LOOK_KEY) ?? '')).toEqual({ v: 1, animal: 'fox', scarf: 'lamplight' });
		expect(readLook(storage)).toEqual({ animal: 'fox', scarf: 'lamplight' });
	});

	it('treats broken or foreign data as no choice yet', () => {
		const storage = memory();
		storage.data.set(LOOK_KEY, '{not json');
		expect(readLook(storage)).toBeNull();
		storage.data.set(LOOK_KEY, JSON.stringify({ v: 1, animal: 'unicorn', scarf: 'moss' }));
		expect(readLook(storage)).toBeNull();
	});

	it('works without storage: nothing is read, saving says it did not keep it', () => {
		expect(readLook(null)).toBeNull();
		expect(readLook(memory(true))).toBeNull();
		expect(saveLook(null, STAND_IN)).toBe(false);
		expect(saveLook(memory(true), STAND_IN)).toBe(false);
	});
});

describe('scarves', () => {
	it('each has a colour as hex, and the stand-in is a badger in moss', () => {
		for (const s of SCARVES) expect(scarfColour(s)).toMatch(/^#[0-9a-f]{6}$/);
		expect(STAND_IN).toEqual({ animal: 'badger', scarf: 'moss' });
	});
});
