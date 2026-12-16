// What a tap means, from the point the tap hit: sit on the seat under it, or walk towards it.
import type { Seat } from './layout.js';
import type { Errand } from './guest.js';

/** How near a seat (in metres, seen from above) a tap above the floor must land to mean that seat. */
const SEAT_REACH = 0.35;

export function readTap(
	hit: { readonly x: number; readonly y: number; readonly z: number } | null,
	seats: readonly Seat[],
): Errand | null {
	if (!hit) return null;
	if (hit.y > 0.05) {
		let best: Seat | null = null;
		let bestD = SEAT_REACH;
		for (const seat of seats) {
			const d = Math.hypot(hit.x - seat.x, hit.z - seat.z);
			// a table top is lower than a chair back and sits between chairs; only hits up to a seat back count
			if (d < bestD && hit.y < seat.height + 0.6) {
				best = seat;
				bestD = d;
			}
		}
		if (best) return { to: 'seat', seat: best };
	}
	return { to: 'floor', point: { x: hit.x, z: hit.z } };
}
