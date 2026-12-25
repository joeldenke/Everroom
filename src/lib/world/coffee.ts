// Coffee in the café (spec, *Coffee*): where it is ordered, where the cup stands when its guest sits, and when the
// guest takes a sip. Pure, so one's own guest and the others drink the same way.
import type { Guest } from './guest.js';
import { CAFE_TABLES, COUNTER, type Placed, type Seat } from './layout.js';

/** A free spot at the counter between two stools, by the fox host. */
export const ORDER_SPOT: Placed = { x: -0.35, z: -2.3, ry: Math.PI };

const TABLE_TOP = 0.745;
/** How far from the middle of a table a guest's cup stands. */
const FROM_MIDDLE = 0.22;

/** Whether the fox host can hand the guest a cup where it is: at the counter, standing or on a stool. */
export function atCounter(guest: Guest): boolean {
	if (guest.mode === 'sitting') return guest.seat?.place === 'counter';
	return guest.mode === 'standing' && Math.hypot(guest.x - ORDER_SPOT.x, guest.z - ORDER_SPOT.z) < 0.3;
}

export type CupSpot = readonly [x: number, y: number, z: number];

/** Where the cup stands for a guest on this seat, seen from the guest (x to its side, z ahead); null: in its paw. */
export function cupRest(seat: Seat): CupSpot | null {
	if (seat.place === 'counter')
		return [-0.12, COUNTER.height, Math.abs(COUNTER.z + COUNTER.depth / 2 - seat.z) + 0.12];
	const table = CAFE_TABLES.find((t) => t.id === seat.place);
	if (!table) return null;
	const away = Math.hypot(seat.x - table.x, seat.z - table.z);
	const dx = (table.x - seat.x) * (1 - FROM_MIDDLE / away);
	const dz = (table.z - seat.z) * (1 - FROM_MIDDLE / away);
	const c = Math.cos(seat.facing);
	const s = Math.sin(seat.facing);
	return [c * dx - s * dz, TABLE_TOP, s * dx + c * dz];
}

/** A sip under way: how far the paw has reached for the cup, and how far the cup is up at the mouth (0..1). */
export interface Sip {
	readonly reach: number;
	readonly lift: number;
}
export const NO_SIP: Sip = { reach: 0, lift: 0 };
/** Seconds between sips, before the first one, and for one. */
const EVERY = 17;
const FIRST = 4;
const SIP_S = 3.4;

const ramp = (a: number, b: number, x: number): number => {
	const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};

/** The sip at `t` seconds after the guest got its cup. */
export function sipAt(t: number): Sip {
	const u = ((t % EVERY) - FIRST) / SIP_S;
	if (u <= 0 || u >= 1) return NO_SIP;
	return { reach: ramp(0, 0.2, u) - ramp(0.8, 1, u), lift: ramp(0.2, 0.42, u) - ramp(0.6, 0.8, u) };
}

/** A guest's cup as it is drawn. */
export interface CupPose {
	readonly rest: CupSpot | null;
	readonly sip: Sip;
}

/** The cup of a guest who got it `t` seconds ago: on the table when it sits at one, sipped only while it is still. */
export function cupPose(guest: Guest, t: number, moving: boolean): CupPose {
	return {
		rest: guest.mode === 'sitting' && guest.seat ? cupRest(guest.seat) : null,
		sip: moving || (guest.mode !== 'standing' && guest.mode !== 'sitting') ? NO_SIP : sipAt(t),
	};
}
