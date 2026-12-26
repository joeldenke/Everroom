import { describe, expect, it } from 'vitest';
import type { VandtiaView } from '../games/vandtia/rules.js';
import { BACK, clutter, layCards, layTable, tableTop } from './cardplaces.js';
import { CAFE_GROUND } from './ground.js';
import { TOWN_GROUND } from './townplan.js';
import { tableOf } from '../rooms/protocol.js';

const tables = [
	...new Set(CAFE_GROUND.seats.flatMap((s) => tableOf('cafe', s.id) ?? [])),
	...new Set(TOWN_GROUND.seats.flatMap((s) => tableOf('town', s.id) ?? [])),
].map((place) => {
	const ground = CAFE_GROUND.seats.some((s) => s.place === place) ? CAFE_GROUND : TOWN_GROUND;
	return { place, ground, seats: ground.seats.filter((s) => s.place === place).map((s) => s.id) };
});

describe('cards on a table', () => {
	it.each(tables)(
		'fit on $place with every chair playing, clear of what stands there',
		({ place, ground, seats }) => {
			const places = layTable(ground, place, seats, seats[0]);
			const top = tableTop(place);
			if (!places || !top) throw new Error('no table');
			expect(places.rows.size).toBe(seats.length);
			expect(clutter(place, places)).toBeLessThan(0.03);
			for (const { x, z } of [...places.rows.values(), places.middle]) {
				expect(Math.abs(x - top.x)).toBeLessThan(top.hx);
				expect(Math.abs(z - top.z)).toBeLessThan(top.hz);
			}
		},
	);

	it('shows open cards and the pile, and only backs for what is hidden', () => {
		const [{ place, ground, seats }] = tables;
		const places = layTable(ground, place, seats, seats[0]);
		if (!places) throw new Error('no table');
		const view: VandtiaView = {
			phase: 'play',
			turn: 1,
			stock: 20,
			pile: [5, 18],
			piled: 2,
			players: [
				{ id: 1, hand: 3, up: [1, 2, 3], down: 3, ready: true },
				{ id: 2, hand: 3, up: [4], down: 3, ready: true },
			],
			hand: [40, 41, 42],
		};
		const cards = layCards(places, view, (id) => seats[id - 1]);
		expect(cards.filter((c) => c.face !== BACK).map((c) => c.face)).toEqual([1, 2, 3, 4, 5, 18]);
		expect(new Set(cards.map((c) => c.key)).size).toBe(cards.length);
		expect(cards.filter((c) => c.key.startsWith('stock'))).toHaveLength(4);
	});
});
