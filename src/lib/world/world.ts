// The walkable world, one place at a time (the town, the café): joins a place's drawing (town/stage.ts or
// cafe/stage.ts, each loaded only when the guest is there) and the figures to the pure logic (guest, camera, tap,
// quality, daylight). Loaded lazily by the page, which owns the canvas; dispose() frees everything.
import type { CafeStage } from './cafe/stage.js';
import { follow, framing, type CameraPose } from './camera.js';
import { lightAt } from './daylight.js';
import { loadAnimal } from './animals/load.js';
import { createFoxHost, createGuestFigure, type GuestFigure } from './figures.js';
import { scarfColour, type GuestLook } from './look.js';
import {
	arrive,
	drive,
	seatedness,
	sitDown,
	standUp,
	steer,
	step,
	walkTo,
	type Guest,
	type GuestMode,
} from './guest.js';
import { stickToWorld, type StickInput } from './stick.js';
import { CAFE_GROUND, type Ground } from './ground.js';
import { atCafeExit, FOX_HOST, type Placed } from './layout.js';
import { atCafeDoor, CAFE_STEPS, TOWN_GROUND } from './townplan.js';
import { choose, grainOn, pixelRatio, recordFrame, startQuality, type QualityMode } from './quality.js';
import { readTap } from './tap.js';

/** What the page around the canvas needs to know: where the guest sits, if anywhere. */
export interface GuestView {
	readonly mode: GuestMode;
	/** The seat the guest is sitting on or heading for. */
	readonly seat: string | null;
}

export type WorldPlace = 'cafe' | 'town';

/** What a place's drawing offers the glue; the café's stage and the town's stage both are one. */
export type Stage = CafeStage;

export interface World {
	sit(seatId: string): void;
	/** The thumb stick's position, or null when it is let go. */
	setStick(stick: StickInput | null): void;
	stand(): void;
	setQuality(mode: QualityMode): void;
	/** Dresses the guest as another animal or in another scarf, where it stands. */
	setLook(look: GuestLook): void;
	/** Stops drawing while something covers the café (the picker's dialog), so one 3D view runs at a time. */
	setPaused(paused: boolean): void;
	dispose(): void;
}

export interface WorldOptions {
	readonly place: WorldPlace;
	/** In the town: arrive on the café's steps (coming out of it) rather than out of the forest. */
	readonly fromCafe?: boolean;
	/** The guest walked through the door: into the café from the town, or out of it. */
	readonly onDoor?: () => void;
	readonly reduced: boolean;
	/** The guest's animal and scarf. */
	readonly look: GuestLook;
	readonly onGuest: (view: GuestView) => void;
}

/** A press that moves less than this many CSS pixels is a tap, not a drag. */
const TAP_SLOP = 10;
/** Metres per stride, for the legs. */
const STRIDE = 0.7;
const ARROWS: Record<string, { ahead: number; turn: number }> = {
	ArrowUp: { ahead: 1, turn: 0 },
	ArrowDown: { ahead: -1, turn: 0 },
	ArrowLeft: { ahead: 0, turn: -1 },
	ArrowRight: { ahead: 0, turn: 1 },
};

const GROUNDS: Readonly<Record<WorldPlace, Ground>> = { cafe: CAFE_GROUND, town: TOWN_GROUND };

/** Loads the place's drawing (its own chunk) and mounts the world in the canvas. */
export async function mountWorld(canvas: HTMLCanvasElement, options: WorldOptions): Promise<World> {
	const { reduced, place } = options;
	const preset = lightAt(new Date());
	const stage: Stage =
		place === 'cafe'
			? (await import('./cafe/stage.js')).createCafeStage(canvas, { reduced, preset })
			: (await import('./town/stage.js')).createTownStage(canvas, { reduced, preset });
	return start(canvas, stage, options);
}

function start(canvas: HTMLCanvasElement, stage: Stage, options: WorldOptions): World {
	const { reduced, place } = options;
	const ground = GROUNDS[place];
	// the fox host keeps the café's counter
	const fox = place === 'cafe' ? createFoxHost() : null;
	if (fox) {
		fox.object.position.set(FOX_HOST.x, 0, FOX_HOST.z);
		fox.object.rotation.y = FOX_HOST.ry;
		stage.scene.add(fox.object);
	}
	const atDoor = place === 'cafe' ? atCafeExit : atCafeDoor;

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

	const at: Placed | undefined = place === 'town' && options.fromCafe ? CAFE_STEPS : undefined;
	let guest: Guest = arrive(ground, at);
	let through = false;
	let stick: StickInput | null = null;
	/** The camera's yaw when the stick was grabbed: the stick's directions hold still for the whole drag. */
	let stickYaw = 0;
	let pose: CameraPose = framing(guest);
	let quality = startQuality(devicePixelRatio, matchMedia('(pointer: coarse)').matches);
	const applyQuality = (): void => {
		stage.setQuality(pixelRatio(quality), grainOn(quality));
	};
	applyQuality();

	let lastView = '';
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

	// ------------------------------------------------------------------ input: taps and arrow keys
	let down: { x: number; y: number; id: number } | null = null;
	const onDown = (e: PointerEvent): void => {
		if (e.isPrimary) down = { x: e.clientX, y: e.clientY, id: e.pointerId };
	};
	const onUp = (e: PointerEvent): void => {
		if (down?.id !== e.pointerId) return;
		const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
		down = null;
		if (moved > TAP_SLOP) return;
		const rect = canvas.getBoundingClientRect();
		const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
		const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
		const errand = readTap(stage.pick(ndcX, ndcY), ground.seats);
		if (!errand) return;
		guest = errand.to === 'seat' ? sitDown(guest, errand.seat) : walkTo(guest, errand.point);
		report();
	};
	const held = new Set<string>();
	const typing = (t: EventTarget | null): boolean =>
		t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(t.tagName));
	const onKeyDown = (e: KeyboardEvent): void => {
		if (!(e.key in ARROWS) || typing(e.target) || e.altKey || e.ctrlKey || e.metaKey) return;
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
	canvas.addEventListener('pointerup', onUp);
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
		const driven = stick ? drive(guest, stickToWorld(stick, stickYaw), dt) : guest;
		guest = step(steer(driven, keys, dt), dt, reduced);
		const guestMoved = guest !== before;
		if (guestMoved) report();
		// walking into the door is going through it, once
		if (guestMoved && !through && atDoor(guest)) {
			through = true;
			options.onDoor?.();
		}

		const next = follow(pose, guest, dt, reduced);
		// less than a millimetre is not worth drawing again for (the camera eases in ever smaller steps)
		const cameraMoved =
			Math.abs(next.x - pose.x) + Math.abs(next.y - pose.y) + Math.abs(next.z - pose.z) > 1e-3 ||
			Math.abs(next.tx - pose.tx) + Math.abs(next.tz - pose.tz) > 1e-3;
		pose = next;

		if (guestFigure) {
			const g = guestFigure.object;
			g.position.set(guest.x, 0, guest.z);
			g.rotation.y = guest.facing;
			guestFigure.update({
				walking: guest.mode === 'walking' || (guestMoved && guest.mode === 'standing'),
				stride: (guest.walked / STRIDE) % 1,
				sitting: seatedness(guest) > 0.5,
				seatHeight: guest.seat?.height ?? 0.46,
				reduced,
			});
		}
		// the fox host only turns its head now and then; none with reduced motion
		if (!reduced) foxPhase = (foxPhase + dt * 0.05) % 1;
		fox?.update({ walking: false, stride: foxPhase, sitting: false, seatHeight: 0, reduced });

		const moving = guestMoved || cameraMoved;
		stage.camera.position.set(pose.x, pose.y, pose.z);
		stage.camera.lookAt(pose.tx, pose.ty, pose.tz);
		if (moving) stage.invalidate();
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

	report();
	return {
		sit(seatId) {
			const seat = ground.seats.find((s) => s.id === seatId);
			if (seat) guest = sitDown(guest, seat);
			report();
		},
		setStick(next) {
			if (next && !stick) stickYaw = pose.yaw;
			stick = next;
		},
		stand() {
			guest = standUp(guest);
			report();
		},
		setQuality(mode) {
			quality = choose(quality, mode);
			applyQuality();
		},
		setLook(next) {
			dress(next);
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
			canvas.removeEventListener('pointerup', onUp);
			removeEventListener('keydown', onKeyDown);
			removeEventListener('keyup', onKeyUp);
			removeEventListener('blur', onBlur);
			guestFigure?.dispose();
			fox?.dispose();
			stage.dispose();
		},
	};
}
