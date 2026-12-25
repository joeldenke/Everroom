// The other guests in the room, drawn. Loaded only once a room has let the guest in (world.ts), so it is not part of
// what a place needs at first. Where each guest is comes from walker.ts; this file only shows it.
import * as THREE from 'three';
import type { GuestSeen, Move, RoomSays } from '../rooms/protocol.js';
import { isGesture, type Gesture } from '../rooms/signs.js';
import { loadAnimal } from './animals/load.js';
import { cupPose, sipAt } from './coffee.js';
import { createGuestFigure, GESTURE_S, overHead, type GuestFigure } from './figures.js';
import type { Ground } from './ground.js';
import { sits } from './guest.js';
import { scarfColour, type GuestLook } from './look.js';
import { catchUp, heed, meet, tick, type Walker } from './walker.js';

/** What the drawing needs to hear of the room. */
export type OthersSay = Extract<RoomSays, { t: 'came' | 'gone' | 'move' | 'look' | 'cup' | 'sign' }>;

export interface Others {
	hear(say: OthersSay): void;
	/** Moves everyone on; true when something changed. */
	frame(now: number): boolean;
	/** The guest under a ray, and how far away. */
	at(ray: THREE.Raycaster): { id: number; distance: number } | null;
	/** A point just above a guest's head, for its bubble. */
	over(id: number, out: THREE.Vector3): boolean;
	dispose(): void;
}

const FADE_IN = 0.4;
const FADE_OUT = 0.7;

interface Shown {
	look: GuestLook;
	walker: Walker;
	figure: GuestFigure | null;
	opacity: number;
	leaving: boolean;
	gesture: { name: Gesture; t: number } | null;
	/** Seconds since it got its cup, or null without one. */
	cup: number | null;
}

export function createOthers(scene: THREE.Object3D, ground: Ground, reduced: boolean): Others {
	const shown = new Map<number, Shown>();
	let last = 0;
	let disposed = false;

	const undress = (s: Shown): void => {
		if (!s.figure) return;
		scene.remove(s.figure.object);
		s.figure.dispose();
		s.figure = null;
	};
	const dress = (id: number, s: Shown): void => {
		const { look } = s;
		loadAnimal(look.animal, true)
			.then((model) => {
				if (disposed || shown.get(id) !== s || s.look !== look) return;
				undress(s);
				s.figure = createGuestFigure(model, scarfColour(look.scarf));
				s.figure.setOpacity(s.opacity);
				scene.add(s.figure.object);
			})
			.catch(() => undefined);
	};
	const come = ({ id, look, move, cup, ago }: GuestSeen): void => {
		const before = shown.get(id);
		if (before) undress(before);
		const s: Shown = {
			look,
			walker: meet(ground, move, ago, reduced),
			figure: null,
			opacity: before?.opacity ?? 0,
			leaving: false,
			gesture: null,
			// not everyone lifts the cup at once
			cup: cup ? id % 13 : null,
		};
		shown.set(id, s);
		dress(id, s);
	};
	const change = (id: number, move: Move): void => {
		const s = shown.get(id);
		if (s) s.walker = heed(s.walker, move);
	};

	return {
		hear(say) {
			switch (say.t) {
				case 'came':
					come(say.guest);
					return;
				case 'move':
					change(say.id, say.move);
					return;
				case 'gone': {
					const s = shown.get(say.id);
					if (s) s.leaving = true;
					return;
				}
				case 'look': {
					const s = shown.get(say.id);
					if (!s) return;
					const sameAnimal = s.look.animal === say.look.animal;
					s.look = say.look;
					if (sameAnimal && s.figure) s.figure.setScarf(scarfColour(say.look.scarf));
					else dress(say.id, s);
					return;
				}
				case 'cup': {
					const s = shown.get(say.id);
					if (s) s.cup = say.cup ? 0 : null;
					return;
				}
				case 'sign': {
					const s = shown.get(say.id);
					if (s && isGesture(say.sign)) s.gesture = { name: say.sign, t: 0 };
				}
			}
		},
		frame(now) {
			const elapsed = last ? (now - last) / 1000 : 0;
			last = now;
			let changed = false;
			for (const [id, s] of shown) {
				const before = s.walker;
				// a page that slept catches up at once
				s.walker = elapsed > 0.2 ? catchUp(before, elapsed, reduced) : tick(before, elapsed, reduced);
				if (!s.figure) {
					if (s.leaving) shown.delete(id);
					continue;
				}
				const goal = s.leaving ? 0 : 1;
				if (s.opacity !== goal) {
					const by = reduced ? 1 : elapsed / (s.leaving ? FADE_OUT : FADE_IN);
					s.opacity = s.leaving ? Math.max(0, s.opacity - by) : Math.min(1, s.opacity + by);
					s.figure.setOpacity(s.opacity);
					changed = true;
					if (s.leaving && s.opacity === 0) {
						undress(s);
						shown.delete(id);
						continue;
					}
				}
				if (s.gesture) {
					s.gesture.t += elapsed / GESTURE_S;
					if (s.gesture.t >= 1) s.gesture = null;
					changed = true;
				}
				const { guest, glide } = s.walker;
				const moved = guest !== before.guest;
				if (s.cup !== null) s.cup += elapsed;
				const sipping = s.cup !== null && !reduced && sipAt(s.cup).reach > 0;
				changed ||= s.walker !== before || s.figure.settling || sipping;
				s.figure.object.position.set(guest.x + glide.x, 0, guest.z + glide.z);
				s.figure.object.rotation.y = guest.facing;
				s.figure.update({
					walking: guest.mode === 'walking' || (moved && guest.mode === 'standing'),
					stride: (guest.walked / ground.pace.stride) % 1,
					sitting: sits(guest),
					seatHeight: guest.seat?.height ?? 0.46,
					reduced,
					gesture: s.gesture,
					cup: s.cup === null ? null : cupPose(guest, s.cup, moved),
				});
			}
			return changed;
		},
		at(ray) {
			let nearest: { id: number; distance: number } | null = null;
			for (const [id, s] of shown) {
				if (!s.figure || s.leaving) continue;
				const hit = ray.intersectObject(s.figure.object, true).at(0);
				if (hit && hit.distance < (nearest?.distance ?? Infinity)) nearest = { id, distance: hit.distance };
			}
			return nearest;
		},
		over(id, out) {
			const figure = shown.get(id)?.figure;
			return figure ? overHead(figure, out) : false;
		},
		dispose() {
			disposed = true;
			for (const s of shown.values()) undress(s);
			shown.clear();
		},
	};
}
