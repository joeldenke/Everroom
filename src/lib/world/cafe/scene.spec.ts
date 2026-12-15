import { describe, expect, it } from 'vitest';
import { buildCafe } from './scene';
import { BAR_STOOLS, CAFE_TABLES, CLUB_CHAIRS, COFFEE_TABLES, SOFAS, type Placed } from '../layout';
import type { PlacedKind } from './kit';

const MM = 0.001;
/** Same rotation about y, whatever turn it is written in. */
const angleGap = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

describe('buildCafe', () => {
	const first = buildCafe();

	it('places the furniture where the floor plan says', () => {
		const expected: [PlacedKind, Placed][] = [
			...BAR_STOOLS.map((s): [PlacedKind, Placed] => ['stool', s]),
			...CAFE_TABLES.flatMap((t): [PlacedKind, Placed][] => [
				['table', t],
				...t.chairs.map((c): [PlacedKind, Placed] => ['chair', c]),
			]),
			...SOFAS.map((s): [PlacedKind, Placed] => ['sofa', s]),
			...CLUB_CHAIRS.map((c): [PlacedKind, Placed] => ['clubChair', c]),
			...COFFEE_TABLES.map((c): [PlacedKind, Placed] => ['coffeeTable', c]),
		];
		const placed = first.X.placed;
		expect(placed).toHaveLength(expected.length);
		for (const [kind, p] of expected) {
			const hit = placed.find(
				(q) => q.kind === kind && Math.hypot(q.x - p.x, q.z - p.z) < MM && angleGap(q.ry, p.ry) < MM,
			);
			expect(hit, `${kind} at ${String(p.x)}, ${String(p.z)}`).toBeDefined();
		}
	});

	it('builds the same café every time', () => {
		const second = buildCafe();
		expect(second.b.counts()).toEqual(first.b.counts());
		expect(second.X.lights.length).toBe(first.X.lights.length);
		expect(second.X.decals.length).toBe(first.X.decals.length);
	});
});
