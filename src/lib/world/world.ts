// The walkable world, one place at a time (the town, the café, the games hall): joins a place's drawing (its stage.ts, each loaded only when the guest is there) and the figures to the pure logic (guest, camera, tap,
// quality, daylight). Loaded lazily by the page, which owns the canvas; dispose() frees everything.
import * as THREE from 'three';
import type { Move } from '../rooms/protocol.js';
import { isGesture, type Gesture, type Sign } from '../rooms/signs.js';
import type { RinkPicture } from '../games/airhockey/picture.js';
import type { BoardPicture } from '../games/shuffleboard/picture.js';
import type { CafeStage } from './cafe/stage.js';
import type { GameShown, TableCards } from './cards.js';
import { drag, follow, framing, glide, NO_SWING, settle, type CameraPose, type Swing } from './camera.js';
import { atCounter, cupPose, ORDER_SPOT, sipAt } from './coffee.js';
import { lightAt } from './daylight.js';
import { loadAnimal } from './animals/load.js';
import { createFoxHost, createGuestFigure, GESTURE_S, overHead, type GuestFigure } from './figures.js';
import { scarfColour, type GuestLook } from './look.js';
import {
	arrive,
	drive,
	isSeated,
	sits,
	sitDown,
	standUp,
	steer,
	step,
	walkTo,
	type Guest,
	type GuestMode,
} from './guest.js';
import { stickToWorld, type StickInput } from './stick.js';
import { CAFE_GROUND, overSeat, type Ground } from './ground.js';
import { atHallExit, HALL_GROUND } from './hallplan.js';
import { atCafeExit, FOX_HOST, type Placed, type Seat } from './layout.js';
import type { Point } from './nav.js';
import type { Edition } from './news.js';
import {
	atDoor,
	nearDoor,
	newsStandAt,
	readingSpot,
	seesIntoCafe,
	stepsOf,
	TOWN_GROUND,
	type OpenHouse,
} from './townplan.js';
import { choose, grainOn, pixelRatio, recordFrame, startQuality, type QualityMode } from './quality.js';
import type { Others, OthersSay } from './others.js';
import { readTap } from './tap.js';
import { createReins, meet, spotOf } from './walker.js';

/** What the page around the canvas needs to know: where the guest sits, if anywhere. */
export interface GuestView {
	readonly mode: GuestMode;
	/** The seat the guest is sitting on or heading for. */
	readonly seat: string | null;
}

/** A spot in the world with its height. */
export interface Spot3 {
	readonly x: number;
	readonly y: number;
	readonly z: number;
}

export type WorldPlace = 'cafe' | 'town' | 'hall';

/** What a place's drawing offers the glue; every place's stage is one. */
export interface Stage extends CafeStage {
	/** Shows the pucks on the hall's shuffleboard. */
	board?(picture: BoardPicture): void;
	/** Shows the hall's air hockey table; null puts everything back in its place. */
	rink?(picture: RinkPicture | null): void;
}

export interface World {
	sit(seatId: string): void;
	/** The thumb stick's position, or null when it is let go. */
	setStick(stick: StickInput | null): void;
	stand(): void;
	/** Walks the guest to a point on the floor, as a tap there does. */
	go(to: Point): void;
	/** Turns the camera round the guest, for those who cannot drag the picture. */
	turn(radians: number): void;
	/** In the café: walks to the counter for a cup of coffee, unless the guest sits at it already. */
	order(): void;
	/** Gives the guest a cup in its paw, or takes it away. */
	setCup(cup: boolean): void;
	setQuality(mode: QualityMode): void;
	/** Dresses the guest as another animal or in another scarf, where it stands. */
	setLook(look: GuestLook): void;
	/** What the guest is doing now, as the room is told. */
	where(): Move;
	/** Puts the guest where the room kept its place. */
	place(move: Move): void;
	/** The seat it was heading for is taken: it stops, or gets up again. */
	refuse(): void;
	/** Shows the other guests in the room; `say` everything about them from then on. */
	meet(): Promise<(say: OthersSay) => void>;
	/** In the town: shows the guests seen through the café's windows; `say` what changes from then on. */
	lookIn(): Promise<(say: OthersSay) => void>;
	/** What lies under a point of the screen: the first thing in the way, or the spot at this height. */
	spot(clientX: number, clientY: number, height?: number): Point | null;
	/** The guest's own gesture. */
	sign(sign: Sign): void;
	/** Keeps an element over a spot in the world, seen past houses, until the returned function is called. */
	pin(at: Spot3, element: HTMLElement): () => void;
	/** Keeps an element over a guest's head (0 is one's own), until the returned function is called. */
	follow(id: number, element: HTMLElement): () => void;
	/**
	 * The game at the guest's table, or null: its cards lie on the table, the camera looks down on them, and taps on
	 * the floor and the arrow keys no longer walk the guest away from it.
	 */
	showGame(game: GameShown | null): void;
	/** Stops drawing while something covers the café (the picker's dialog), so one 3D view runs at a time. */
	setPaused(paused: boolean): void;
	dispose(): void;
}

export interface WorldOptions {
	readonly place: WorldPlace;
	/** In the town: arrive on this house's steps (coming out of it) rather than at the square's edge. */
	readonly from?: OpenHouse | undefined;
	/** The guest walked through a door: into this house from the town, or out of the one it is in. */
	readonly onDoor?: (into?: OpenHouse) => void;
	/** The guest is at the counter for the coffee it ordered. */
	readonly onServed?: () => void;
	readonly reduced: boolean;
	/** The guest's animal and scarf. */
	readonly look: GuestLook;
	readonly onGuest: (view: GuestView) => void;
	/** In the town: the guest came near a house's door, or left it. */
	readonly onNear?: (house: OpenHouse | null) => void;
	/** The shuffleboard as it looks now; the same object while nothing changes. */
	readonly board?: (now: number) => BoardPicture | null;
	/** The air hockey table as it looks now; the same object while nothing changes, null while the guest is elsewhere. */
	readonly rink?: (now: number) => RinkPicture | null;
	/** In the town: the guest came near enough to see who is in the café, or went out of sight of it. */
	readonly onWindows?: (near: boolean) => void;
	/** In the town: what hangs on the placard and the notice board. */
	readonly news: Promise<Edition>;
	/** The placard or the notice board was tapped: the guest walks up to it, and the page shows the words. */
	readonly onNews?: () => void;
	/** The guest set off somewhere: the room is told. */
	readonly onMove?: (move: Move) => void;
	/** Whether a tapped seat may be taken; the page says why when not. */
	readonly mayTake?: (seatId: string) => boolean;
	/** Another guest was tapped. */
	readonly onOther?: (id: number) => void;
}

/** A pin this near its spot (metres on the ground) has done its work and hides. */
const PIN_NEAR = 5;
/** A drawing that did not load leaves the cards on the screen, which say the same. */
const nothingShown = (): void => undefined;
/** Room for a pin's tip under the picture's top (CSS pixels). */
const PIN_TOP = 12;

/** A press that moves less than this many CSS pixels is a tap, not a drag. */
const TAP_SLOP = 10;
const ARROWS: Record<string, { ahead: number; turn: number }> = {
	ArrowUp: { ahead: 1, turn: 0 },
	ArrowDown: { ahead: -1, turn: 0 },
	ArrowLeft: { ahead: 0, turn: -1 },
	ArrowRight: { ahead: 0, turn: 1 },
};

const GROUNDS: Readonly<Record<WorldPlace, Ground>> = {
	cafe: CAFE_GROUND,
	town: TOWN_GROUND,
	hall: HALL_GROUND,
};

/** Loads the place's drawing (its own chunk) and mounts the world in the canvas. */
export async function mountWorld(canvas: HTMLCanvasElement, options: WorldOptions): Promise<World> {
	const { reduced, place } = options;
	const preset = lightAt(new Date());
	const draw = async (): Promise<Stage> => {
		switch (place) {
			case 'cafe':
				return (await import('./cafe/stage.js')).createCafeStage(canvas, { reduced, preset });
			case 'town':
				return (await import('./town/stage.js')).createTownStage(canvas, {
					reduced,
					preset,
					news: options.news,
				});
			case 'hall':
				return (await import('./hall/stage.js')).createHallStage(canvas, { reduced, preset });
		}
	};
	return start(canvas, await draw(), options);
}

function start(canvas: HTMLCanvasElement, stage: Stage, options: WorldOptions): World {
	const { reduced, place } = options;
	const ground = GROUNDS[place];
	// the fox host keeps the café's counter, seen from the square too
	const cafeRoom = place === 'cafe' ? stage.scene : stage.inside;
	const fox = cafeRoom ? createFoxHost() : null;
	if (fox) {
		fox.object.position.set(FOX_HOST.x, 0, FOX_HOST.z);
		fox.object.rotation.y = FOX_HOST.ry;
		cafeRoom?.add(fox.object);
	}
	const leaves = place === 'cafe' ? atCafeExit : atHallExit;

	// the guest's animal is meshed in a worker; it steps in as soon as it is ready
	let guestFigure: GuestFigure | null = null;
	let look = options.look;
	let disposed = false;
	const dress = (next: GuestLook): void => {
		const animalChanged = next.animal !== look.animal || !guestFigure;
		look = next;
		if (!animalChanged) {
			guestFigure?.setScarf(scarfColour(next.scarf));
			stage.invalidate();
			return;
		}
		loadAnimal(next.animal)
			.then((model) => {
				if (disposed || look !== next) return;
				if (guestFigure) {
					stage.scene.remove(guestFigure.object);
					guestFigure.dispose();
				}
				guestFigure = createGuestFigure(model, scarfColour(next.scarf));
				stage.scene.add(guestFigure.object);
				stage.invalidate();
			})
			.catch(() => undefined);
	};
	dress(look);

	const at: Placed | undefined = place === 'town' && options.from ? stepsOf(options.from) : undefined;
	let guest: Guest = arrive(ground, at);
	let through = false;
	let stick: StickInput | null = null;
	/** The camera's yaw when the stick was grabbed: the stick's directions hold still for the whole drag. */
	let stickYaw = 0;
	let pose: CameraPose = framing(guest);
	let swing: Swing = NO_SWING;
	let quality = startQuality(devicePixelRatio, matchMedia('(pointer: coarse)').matches);
	const applyQuality = (): void => {
		stage.setQuality(pixelRatio(quality), grainOn(quality));
	};
	applyQuality();

	let lastView = '';
	const reins = createReins();
	const where = (): Move => {
		const from = spotOf(guest);
		const { seat } = guest;
		if (seat && guest.mode !== 'standingUp') return { do: 'sit', from, seat: seat.id };
		const to = guest.mode === 'walking' ? guest.path.at(-1) : undefined;
		return to ? { do: 'go', from, to: [to.x, to.z] } : { do: 'be', from };
	};
	/** On its way to the counter for a cup; going anywhere else forgets it. */
	let ordering = false;
	/** Seconds since the guest got its cup, or null without one. */
	let cup: number | null = null;
	/** Does something and tells the room, from where the guest was when it set off. */
	const set = (next: Guest, move: Move): void => {
		guest = next;
		ordering = false;
		options.onMove?.(move);
		report();
	};
	const takeSeat = (seat: Seat): void => {
		set(sitDown(guest, seat), { do: 'sit', from: spotOf(guest), seat: seat.id });
	};
	const go = (to: Point): void => {
		set(walkTo(guest, to), { do: 'go', from: spotOf(guest), to: [to.x, to.z] });
	};
	let nearWindows = false;
	let near: OpenHouse | null = null;
	const reportNear = (): void => {
		const windows = place === 'town' && seesIntoCafe(guest);
		if (windows !== nearWindows) {
			nearWindows = windows;
			options.onWindows?.(windows);
		}
		const next = place === 'town' ? nearDoor(guest) : null;
		if (next === near) return;
		near = next;
		options.onNear?.(next);
	};
	/** At a game's table the arrow keys and drags aim (rooms/Aimer.svelte), so they do not walk. */
	const atGame = (): boolean => guest.seat !== null && overSeat(ground, guest.seat) !== undefined && isSeated(guest);
	let board: BoardPicture | null = null;
	let rink: RinkPicture | null = null;
	let others: Others | null = null;
	let game: GameShown | null = null;
	let cards: TableCards | null = null;
	/** The guests in the café, seen from the square. */
	let within: Others | null = null;
	let gesture: { name: Gesture; t: number } | null = null;
	/** Elements over the picture: over a guest's head (its id) or over a spot in the world. */
	const followers = new Map<HTMLElement, number | Spot3>();
	const over = new THREE.Vector3();
	const ray = new THREE.Raycaster();
	const ndc = new THREE.Vector2();
	const report = (): void => {
		const view: GuestView = { mode: guest.mode, seat: guest.seat?.id ?? null };
		const key = `${view.mode}|${view.seat ?? ''}`;
		if (key !== lastView) {
			lastView = key;
			options.onGuest(view);
		}
	};

	const resize = (): void => {
		stage.resize(canvas.clientWidth, canvas.clientHeight);
	};
	const observer = new ResizeObserver(resize);
	observer.observe(canvas);
	resize();

	// ------------------------------------------------------------------ input: taps, drags and arrow keys
	/** The finger on the picture: where it came down, where it is, and whether it has gone far enough to be a drag. */
	let down: { x: number; y: number; id: number; atX: number; atY: number; drags: boolean } | null = null;
	const onDown = (e: PointerEvent): void => {
		// one finger here at a time; another may hold the stick
		if (down) return;
		down = { x: e.clientX, y: e.clientY, id: e.pointerId, atX: e.clientX, atY: e.clientY, drags: false };
		canvas.setPointerCapture(e.pointerId);
	};
	const onDrag = (e: PointerEvent): void => {
		if (down?.id !== e.pointerId) return;
		down.drags ||= Math.hypot(e.clientX - down.x, e.clientY - down.y) > TAP_SLOP;
		if (!down.drags) return;
		swing = drag(swing, e.clientX - down.atX, e.clientY - down.atY);
		down.atX = e.clientX;
		down.atY = e.clientY;
	};
	const letGo = (): void => {
		down = null;
		swing = { ...swing, held: false };
	};
	const onCancel = (e: PointerEvent): void => {
		if (down?.id === e.pointerId) letGo();
	};
	const pick = (clientX: number, clientY: number): { x: number; y: number; hit: Spot3 | null } => {
		const rect = canvas.getBoundingClientRect();
		const x = ((clientX - rect.left) / rect.width) * 2 - 1;
		const y = -((clientY - rect.top) / rect.height) * 2 + 1;
		return { x, y, hit: stage.pick(x, y) };
	};
	const onUp = (e: PointerEvent): void => {
		if (down?.id !== e.pointerId) return;
		const { drags } = down;
		letGo();
		if (drags) return;
		const { x: ndcX, y: ndcY, hit: point } = pick(e.clientX, e.clientY);
		if (others) {
			ray.setFromCamera(new THREE.Vector2(ndcX, ndcY), stage.camera);
			const other = others.at(ray);
			const behind = point ? stage.camera.position.distanceTo(over.set(point.x, point.y, point.z)) : Infinity;
			if (other && other.distance < behind + 0.3) {
				options.onOther?.(other.id);
				return;
			}
		}
		if (game) return;
		const stand = place === 'town' && point ? newsStandAt(point) : null;
		if (stand) {
			go(readingSpot(stand));
			options.onNews?.();
			return;
		}
		const errand = readTap(point, ground.seats);
		if (!errand) return;
		if (errand.to === 'seat') {
			if (options.mayTake?.(errand.seat.id) ?? true) takeSeat(errand.seat);
		} else {
			go(errand.point);
		}
	};
	const held = new Set<string>();
	const typing = (t: EventTarget | null): boolean =>
		t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(t.tagName));
	const onKeyDown = (e: KeyboardEvent): void => {
		if (game || atGame() || !(e.key in ARROWS) || typing(e.target) || e.altKey || e.ctrlKey || e.metaKey) return;
		e.preventDefault();
		held.add(e.key);
	};
	const onKeyUp = (e: KeyboardEvent): void => {
		held.delete(e.key);
	};
	const onBlur = (): void => {
		held.clear();
	};
	canvas.addEventListener('pointerdown', onDown);
	canvas.addEventListener('pointermove', onDrag);
	canvas.addEventListener('pointerup', onUp);
	canvas.addEventListener('pointercancel', onCancel);
	addEventListener('keydown', onKeyDown);
	addEventListener('keyup', onKeyUp);
	addEventListener('blur', onBlur);

	// ------------------------------------------------------------------ the frame loop
	let raf = 0;
	let last = 0;
	let paused = false;
	let lastDrawn = 0;
	let foxPhase = 0;
	const frame = (now: number): void => {
		raf = requestAnimationFrame(frame);
		if (paused) {
			last = 0;
			return;
		}
		const dt = last ? Math.min((now - last) / 1000, 0.1) : 1 / 60;
		last = now;

		const keys = { ahead: 0, turn: 0 };
		for (const k of held) {
			keys.ahead += ARROWS[k].ahead;
			keys.turn += ARROWS[k].turn;
		}
		const before = guest;
		// one thumb walks, the other looks round: ahead is where the camera looks
		if (swing.held) stickYaw = pose.yaw;
		const pull = stick ? stickToWorld(stick, stickYaw) : null;
		const driven = pull ? drive(guest, pull, dt) : guest;
		guest = step(steer(driven, keys, dt), dt, reduced);
		const stride = keys.ahead * 0.8;
		const heading = { x: Math.sin(guest.facing) * stride, z: Math.cos(guest.facing) * stride };
		const steered = reins(guest, pull ?? (held.size > 0 ? heading : null), now);
		if (steered) options.onMove?.(steered);
		const guestMoved = guest !== before;
		if (steered) ordering = false;
		if (ordering && (guest.mode === 'standing' || guest.mode === 'sitting')) {
			ordering = false;
			if (atCounter(guest)) options.onServed?.();
		}
		if (cup !== null) cup += dt;
		if (guestMoved) report();
		reportNear();
		// walking into the door is going through it, once
		if (guestMoved && !through) {
			const into = place === 'town' ? atDoor(guest) : null;
			through = into !== null || (place !== 'town' && leaves(guest));
			if (through) options.onDoor?.(into ?? undefined);
		}

		const walks = guest.x !== before.x || guest.z !== before.z;
		swing = settle(swing, walks, dt);
		const { fov, aspect } = stage.camera;
		const fromAbove = game && cards && guest.mode === 'sitting' ? cards.look(guest, { fov, aspect }, swing) : null;
		// from above, the guest's own head would hide its own cards
		if (guestFigure) guestFigure.object.visible = !fromAbove;
		const next = fromAbove
			? glide(pose, fromAbove, dt, reduced, swing.held)
			: follow(pose, guest, dt, reduced, swing);
		// less than a millimetre is not worth drawing again for (the camera eases in ever smaller steps)
		const cameraMoved =
			Math.abs(next.x - pose.x) + Math.abs(next.y - pose.y) + Math.abs(next.z - pose.z) > 1e-3 ||
			Math.abs(next.tx - pose.tx) + Math.abs(next.tz - pose.tz) > 1e-3;
		pose = next;

		if (guestFigure) {
			const g = guestFigure.object;
			g.position.set(guest.x, 0, guest.z);
			g.rotation.y = guest.facing;
			if (gesture) {
				gesture.t += dt / GESTURE_S;
				if (gesture.t >= 1) gesture = null;
			}
			guestFigure.update({
				gesture,
				cup: cup === null ? null : cupPose(guest, cup, guestMoved),
				walking: guest.mode === 'walking' || (guestMoved && guest.mode === 'standing'),
				stride: (guest.walked / ground.pace.stride) % 1,
				sitting: sits(guest),
				seatHeight: guest.seat?.height ?? 0.46,
				reduced,
			});
		}
		// the fox host only turns its head now and then; none with reduced motion
		if (!reduced) foxPhase = (foxPhase + dt * 0.05) % 1;
		fox?.update({ walking: false, stride: foxPhase, sitting: false, seatHeight: 0, reduced });

		const onTable = options.board?.(now) ?? null;
		const boardMoved = onTable !== null && onTable !== board;
		if (boardMoved) stage.board?.(onTable);
		board = onTable;
		const onRink = options.rink?.(now) ?? null;
		const rinkMoved = onRink !== rink;
		if (rinkMoved) stage.rink?.(onRink);
		rink = onRink;
		const othersMoved = others?.frame(now) ?? false;
		const cardsMoved = cards?.frame(dt) ?? false;
		const withinMoved = within?.frame(now) ?? false;
		const drinking = guestFigure?.settling === true || (cup !== null && !reduced && sipAt(cup).reach > 0);
		const moving =
			guestMoved ||
			cameraMoved ||
			othersMoved ||
			withinMoved ||
			boardMoved ||
			cardsMoved ||
			rinkMoved ||
			gesture !== null ||
			drinking;
		stage.camera.position.set(pose.x, pose.y, pose.z);
		stage.camera.lookAt(pose.tx, pose.ty, pose.tz);
		if (moving) stage.invalidate();
		for (const [element, to] of followers) {
			let seen: boolean | null | undefined;
			if (typeof to === 'object') {
				over.set(to.x, to.y, to.z);
				seen = Math.hypot(to.x - guest.x, to.z - guest.z) > PIN_NEAR;
			} else seen = to === 0 ? guestFigure && overHead(guestFigure, over) : others?.over(to, over);
			if (seen) over.project(stage.camera);
			const visible =
				seen === true &&
				over.z < 1 &&
				Math.abs(over.x) < 1.1 &&
				(typeof to === 'object' || Math.abs(over.y) < 1.1);
			element.style.visibility = visible ? 'visible' : 'hidden';
			if (!visible) continue;
			// kept inside the picture: a bubble is never cut off at the edge
			const half = element.offsetWidth / 2 + 4;
			const x = Math.min(canvas.clientWidth - half, Math.max(half, ((over.x + 1) / 2) * canvas.clientWidth));
			const y = Math.max(
				element.offsetHeight + (typeof to === 'object' ? PIN_TOP : 4),
				((1 - over.y) / 2) * canvas.clientHeight,
			);
			element.style.translate = `calc(${x.toFixed(1)}px - 50%) calc(${y.toFixed(1)}px - 100%)`;
		}
		if (stage.render(now)) {
			// judge the pixel ratio only on frames drawn back to back while something moves
			if (moving && lastDrawn && now - lastDrawn < 200) {
				const q = recordFrame(quality, now - lastDrawn);
				if (pixelRatio(q) !== pixelRatio(quality)) {
					quality = q;
					applyQuality();
				} else quality = q;
			}
			lastDrawn = moving ? now : 0;
		}
	};
	raf = requestAnimationFrame(frame);

	// the light follows the guest's clock; look again every minute
	let preset = lightAt(new Date());
	const clock = setInterval(() => {
		const p = lightAt(new Date());
		if (p !== preset) {
			preset = p;
			stage.setPreset(p);
		}
	}, 60_000);

	/** Loads the drawing of other guests and shows some in `home`, walking on `on`. */
	const show = async (home: THREE.Object3D, on: Ground, keep: (o: Others) => void) => {
		const drawing = await import('./others.js');
		const met = drawing.createOthers(home, on, reduced);
		if (disposed) met.dispose();
		else keep(met);
		return (say: OthersSay): void => {
			met.hear(say);
			stage.invalidate();
		};
	};

	report();
	return {
		sit(seatId) {
			const seat = ground.seats.find((s) => s.id === seatId);
			if (seat) takeSeat(seat);
		},
		setStick(next) {
			if (next && !stick) stickYaw = pose.yaw;
			stick = next;
		},
		stand() {
			set(standUp(guest), { do: 'be', from: spotOf(guest) });
		},
		go,
		order() {
			if (guest.mode !== 'sitting' || !atCounter(guest)) go(ORDER_SPOT);
			ordering = true;
		},
		setCup(has) {
			cup = has ? (cup ?? 0) : null;
			stage.invalidate();
		},
		where,
		place(move) {
			// someone who was steering when the line broke stands where it was last heard of
			const kept: Move = move.do === 'steer' ? { do: 'be', from: move.from } : move;
			guest = meet(ground, kept, 120_000, reduced).guest;
			pose = framing(guest);
			report();
		},
		refuse() {
			if (guest.mode === 'walking') guest = { ...guest, mode: 'standing', path: [], seat: null };
			set(standUp(guest), { do: 'be', from: spotOf(guest) });
		},
		meet: () =>
			show(stage.scene, ground, (met) => {
				others = met;
			}),
		lookIn: () =>
			show(stage.inside ?? stage.scene, CAFE_GROUND, (met) => {
				within?.dispose();
				within = met;
			}),
		spot(clientX, clientY, height) {
			if (height === undefined) return pick(clientX, clientY).hit;
			const rect = canvas.getBoundingClientRect();
			ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, 1 - ((clientY - rect.top) / rect.height) * 2);
			ray.setFromCamera(ndc, stage.camera);
			const { origin, direction } = ray.ray;
			const far = (height - origin.y) / direction.y;
			return far > 0 ? { x: origin.x + direction.x * far, z: origin.z + direction.z * far } : null;
		},
		sign(sign) {
			if (isGesture(sign)) gesture = { name: sign, t: 0 };
		},
		follow(id, element) {
			followers.set(element, id);
			element.style.visibility = 'hidden';
			return () => followers.delete(element);
		},
		pin(at, element) {
			followers.set(element, at);
			element.style.visibility = 'hidden';
			return () => followers.delete(element);
		},
		turn(radians) {
			swing = { ...swing, yaw: swing.yaw + radians };
		},
		setQuality(mode) {
			quality = choose(quality, mode);
			applyQuality();
		},
		setLook(next) {
			dress(next);
		},
		showGame(next) {
			if (!next !== !game) swing = NO_SWING;
			game = next;
			if (!next) {
				cards?.dispose();
				cards = null;
				stage.invalidate();
				return;
			}
			held.clear();
			if (cards) cards.show(next);
			else
				void import('./cards.js').then((drawing) => {
					if (disposed || !game || cards) return;
					cards = drawing.createTableCards(stage.scene, ground, reduced);
					cards.show(game);
				}, nothingShown);
		},
		setPaused(next) {
			paused = next;
			if (!next) stage.invalidate();
		},
		dispose() {
			disposed = true;
			cancelAnimationFrame(raf);
			clearInterval(clock);
			observer.disconnect();
			canvas.removeEventListener('pointerdown', onDown);
			canvas.removeEventListener('pointermove', onDrag);
			canvas.removeEventListener('pointerup', onUp);
			canvas.removeEventListener('pointercancel', onCancel);
			removeEventListener('keydown', onKeyDown);
			removeEventListener('keyup', onKeyUp);
			removeEventListener('blur', onBlur);
			others?.dispose();
			cards?.dispose();
			within?.dispose();
			guestFigure?.dispose();
			fox?.dispose();
			stage.dispose();
		},
	};
}
