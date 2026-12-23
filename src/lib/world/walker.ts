// Another guest in the room, walked here by the same code as one's own (guest.ts) from the intentions the room passes
// on. Pure: others.ts draws it.
import type { Move, Spot } from '../rooms/protocol.js';
import type { Ground } from './ground.js';
import { arrive, drive, isSeated, sitDown, standUp, step, walkTo, type Guest } from './guest.js';

export interface Walker {
	readonly guest: Guest;
	/** Walking by stick or arrow keys along this, until told otherwise. */
	readonly dir: { readonly x: number; readonly z: number } | null;
	/** From where the guest really is to where it is still drawn, so a correction glides instead of jumping. */
	readonly glide: { readonly x: number; readonly z: number };
}

/** Seconds of simulation at a time when catching up. */
const TICK = 0.05;
/** Nobody walks longer than this in one go here; enough to catch up after a phone has slept. */
const LONGEST = 90;
/** Corrections longer than this are not glided: the guest was somewhere else altogether. */
const FAR = 3;
const GLIDE_RATE = 6;

/** Where a guest set off, as the room is told: when it sits, the spot where it began to sit down. */
export function spotOf(guest: Guest): Spot {
	const at = guest.seat && guest.mode !== 'walking' ? guest.from : guest;
	const round = (v: number): number => Math.round(v * 1000) / 1000;
	return [round(at.x), round(at.z), round(at.facing)];
}

function act(guest: Guest, move: Move): Guest {
	switch (move.do) {
		case 'go':
			return walkTo(guest, { x: move.to[0], z: move.to[1] });
		case 'sit': {
			const seat = guest.ground.seats.find((s) => s.id === move.seat);
			return seat ? sitDown(guest, seat) : guest;
		}
		case 'be':
			return standUp(guest);
		case 'steer':
			return guest;
	}
}

const dirOf = (move: Move): Walker['dir'] => (move.do === 'steer' ? { x: move.dir[0], z: move.dir[1] } : null);

/** A guest who was already here, or just came: where it is now, `ago` milliseconds into its move. */
export function meet(ground: Ground, move: Move, ago: number, reduced = false): Walker {
	const [x, z, ry] = move.from;
	const guest = act(arrive(ground, { x, z, ry }), move);
	return catchUp({ guest, dir: dirOf(move), glide: { x: 0, z: 0 } }, ago / 1000, reduced);
}

/** The guest does something new. */
export function heed(walker: Walker, move: Move): Walker {
	const { guest } = walker;
	const dir = dirOf(move);
	// getting up is always from the chair it is seen in
	if (isSeated(guest) || guest.mode === 'standingUp') return { ...walker, dir, guest: act(guest, move) };
	const [x, z, facing] = move.from;
	const gx = guest.x + walker.glide.x - x;
	const gz = guest.z + walker.glide.z - z;
	const glide = Math.hypot(gx, gz) > FAR ? { x: 0, z: 0 } : { x: gx, z: gz };
	const there: Guest = {
		...guest,
		x,
		z,
		facing: move.do === 'steer' ? guest.facing : facing,
		mode: 'standing',
		path: [],
		seat: null,
	};
	return { guest: act(there, move), dir, glide };
}

export function tick(walker: Walker, dt: number, reduced = false): Walker {
	const { guest, dir, glide } = walker;
	const next = step(dir ? drive(guest, dir, dt) : guest, dt, reduced);
	const k = reduced ? 0 : Math.exp(-GLIDE_RATE * dt);
	const still = Math.abs(glide.x) + Math.abs(glide.z) < 1e-3;
	if (next === guest && glide.x === 0 && glide.z === 0) return walker;
	return { guest: next, dir, glide: still ? { x: 0, z: 0 } : { x: glide.x * k, z: glide.z * k } };
}

/** Lets `seconds` pass at once, for a page that was asleep. */
export function catchUp(walker: Walker, seconds: number, reduced = false): Walker {
	let w = walker;
	for (let left = Math.min(seconds, LONGEST); left > 0; left -= TICK) {
		const next = tick(w, Math.min(TICK, left), reduced);
		if (next === w) break;
		w = next;
	}
	return w;
}

/** At most this often the room hears of a new direction. */
const STEER_GAP_MS = 250;
/** Smaller changes than this (of a stick's full reach) are not worth telling. */
const STEER_STEP = 0.08;

/** Turns the stick and the arrow keys, read every frame, into the few moves the room needs to hear of. */
export function createReins(): (guest: Guest, dir: { x: number; z: number } | null, now: number) => Move | null {
	let told: { x: number; z: number } | null = null;
	let at = -Infinity;
	const round = (v: number): number => Math.round(Math.min(1, Math.max(-1, v)) * 100) / 100;
	return (guest, dir, now) => {
		if (!dir) {
			if (!told) return null;
			told = null;
			at = -Infinity;
			return { do: 'be', from: spotOf(guest) };
		}
		if (now - at < STEER_GAP_MS) return null;
		if (told && Math.hypot(dir.x - told.x, dir.z - told.z) < STEER_STEP) return null;
		told = { ...dir };
		at = now;
		return { do: 'steer', from: spotOf(guest), dir: [round(dir.x), round(dir.z)] };
	};
}
