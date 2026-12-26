<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { resolve } from '$app/paths';
	import ActionIcon from './ActionIcon.svelte';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import { AIR, fromRink, HALL_ENTRANCE, HALL_PLACES, HALL_SEATS, type HallPlaceId } from './hallplan.js';
	import { ENTRANCE, PLACES, SEATS, type PlaceId, type Seat } from './layout.js';
	import { readLook, saveLook, STAND_IN, type GuestLook } from './look.js';
	import Picker from './Picker.svelte';
	import type { BoardAct } from '../games/table.js';
	import type { Company } from '../rooms/company.svelte.js';
	import type { GameName } from '../rooms/tables.js';
	import type { LookingIn } from '../rooms/looking-in.js';
	import type { Move, Reason } from '../rooms/protocol.js';
	import { invitedTo, type Sign } from '../rooms/signs.js';
	import type { QualityMode } from './quality.js';
	import { stickVector } from './stick.js';
	import LandmarkIcon from './LandmarkIcon.svelte';
	import { landmarkName } from './landmarks.js';
	import { examples, newsOnTheSquare, type Edition } from './news.js';
	import {
		doorwayOf,
		LANDMARKS,
		stepsOf,
		TOWN_GROUND,
		TOWN_PLACES,
		TOWN_SEATS,
		type Landmark,
		type LandmarkId,
		type OpenHouse,
		type TownPlaceId,
	} from './townplan.js';
	import type { GuestView, World, WorldPlace } from './world.js';

	interface Props {
		/** Where the guest is: the town, the café or the games hall. */
		place: WorldPlace;
		/** The guest went through a door: from the town into a house, or out of one, there perhaps on its way to a place. */
		ondoor: (to?: LandmarkId) => void;
	}
	let { place, ondoor }: Props = $props();
	/** In the town, a guest who has just come out of a house stands on its steps. */
	let cameFrom: OpenHouse | undefined;
	/** Where the map in a house sent the guest. */
	let sentTo: Landmark | undefined;

	type AnyPlaceId = PlaceId | TownPlaceId | HallPlaceId;
	const placeName: Record<AnyPlaceId, () => string> = {
		doorTable: m.place_doorTable,
		sofaCorner: m.place_sofaCorner,
		armchairs: m.place_armchairs,
		middlePair: m.place_middlePair,
		middleFront: m.place_middleFront,
		middleBack: m.place_middleBack,
		counter: m.place_counter,
		windowNorth: m.place_windowNorth,
		windowMiddle: m.place_windowMiddle,
		windowSouth: m.place_windowSouth,
		windowSofa: m.place_windowSofa,
		cafeView: m.place_cafeView,
		fountain: m.place_fountain,
		lindens: m.place_lindens,
		storgatan: m.place_storgatan,
		quay: m.place_quay,
		terraceWest: m.place_terraceWest,
		terraceMiddle: m.place_terraceMiddle,
		terraceEast: m.place_terraceEast,
		shuffleboard: m.place_shuffleboard,
		airhockey: m.place_airhockey,
		highWest: m.place_highWest,
		highEast: m.place_highEast,
		mirrors: m.place_mirrors,
	};
	// the words that differ between the places
	const TEXT = {
		cafe: {
			title: m.cafe_title,
			view: m.cafe_view_label,
			loading: m.cafe_loading,
			no3d: m.cafe_no_3d,
			standing: m.cafe_status_standing,
		},
		town: {
			title: m.town_title,
			view: m.town_view_label,
			loading: m.town_loading,
			no3d: m.town_no_3d,
			standing: m.town_status_standing,
		},
		hall: {
			title: m.hall_title,
			view: m.hall_view_label,
			loading: m.hall_loading,
			no3d: m.hall_no_3d,
			standing: m.hall_status_standing,
		},
	} as const;
	// svelte-ignore state_referenced_locally
	const text = TEXT[place];
	// svelte-ignore state_referenced_locally
	const seats: readonly Seat<AnyPlaceId>[] = { cafe: SEATS, town: TOWN_SEATS, hall: HALL_SEATS }[place];
	// svelte-ignore state_referenced_locally
	const placeIds: readonly AnyPlaceId[] = { cafe: PLACES, town: TOWN_PLACES, hall: HALL_PLACES }[place];
	const places = placeIds.map((id) => ({
		id,
		name: placeName[id](),
		seats: seats.filter((s) => s.place === id).map((s, i) => ({ id: s.id, number: i + 1 })),
	}));

	let view: GuestView = $state({ mode: 'standing', seat: null });
	let world: World | undefined = $state();
	/** The house whose door the guest is at already: no need to show the way there. */
	let near: OpenHouse | null = $state(null);
	/** Near enough the café's windows to make out who is inside. */
	let nearWindows = $state(false);
	let stage: 'loading' | 'shown' | 'failed' = $state('loading');
	let quality: QualityMode = $state('auto');

	// who the guest is: read from this browser once the page runs; the first time, the guest chooses before stepping in
	let look: GuestLook | null = $state(null);
	let phase: 'unknown' | 'choosing' | 'in' = $state('unknown');
	let kept = $state(false);
	let changing = $state(false);
	let dialog: HTMLDialogElement | undefined = $state();

	/** Null where the browser keeps nothing. */
	const storage = (): Storage | null => {
		try {
			return localStorage;
		} catch {
			return null;
		}
	};
	const tab = (): Storage | null => {
		try {
			return sessionStorage;
		} catch {
			return null;
		}
	};

	// only the browser knows: read once the page runs (the page itself is prerendered)
	onMount(() => {
		if (place === 'town') cameFrom = page.state.cameFrom;
		if (place === 'town') sentTo = LANDMARKS.find((l) => l.id === page.state.goTo);
		if (sentTo?.id === 'news') readNews();
		const store = storage();
		kept = canKeep(store);
		look = readLook(store);
		phase = look ? 'in' : 'choosing';
	});

	function canKeep(store: Storage | null): boolean {
		try {
			store?.setItem('everroom.probe', '1');
			store?.removeItem('everroom.probe');
			return store !== null;
		} catch {
			return false;
		}
	}

	function choose(next: GuestLook): void {
		kept = saveLook(storage(), next);
		look = next;
		world?.setLook(next);
		company?.setLook(next);
		phase = 'in';
		closeChange();
	}

	function openChange(): void {
		changing = true;
		world?.setPaused(true);
		// the dialog's contents are drawn first, then it opens
		queueMicrotask(() => dialog?.showModal());
	}

	function closeChange(): void {
		dialog?.close();
		changing = false;
		world?.setPaused(false);
	}

	const seatOf = (id: string | null) => {
		const seat = seats.find((s) => s.id === id);
		if (!seat) return undefined;
		const number = seats.filter((s) => s.place === seat.place).indexOf(seat) + 1;
		return { place: placeName[seat.place](), number: String(number) };
	};

	const status = $derived.by(() => {
		const seat = seatOf(view.seat);
		if (view.mode === 'sitting' && atBoard && seat) return m.hall_status_board(seat);
		if (view.mode === 'sitting' && atRink && seat) return m.hall_status_rink(seat);
		if (view.mode === 'sitting' && seat) return m.cafe_status_sitting(seat);
		if (view.mode === 'walking' && seat) return m.cafe_status_to_seat({ place: seat.place });
		if (view.mode === 'walking') return m.cafe_status_walking();
		if (view.mode === 'sittingDown' && seat) return m.cafe_status_to_seat({ place: seat.place });
		return text.standing();
	});
	// ------------------------------------------------------------------ together: the others in the room (roadmap 8)
	let rooms: typeof import('../rooms/lazy.js') | undefined = $state.raw();
	let company: Company | undefined = $state.raw();
	/** Whether the guest has done anything here yet; until then the room may give it back its place. */
	let acted = false;
	/** A place the room gave back before the 3D view was ready. */
	let kept3d: Move | null = null;
	let ActionSheet: typeof import('./ActionSheet.svelte').default | undefined = $state.raw();
	let sheetOpen = $state(false);
	let sheet: HTMLDialogElement | undefined = $state();
	let cup = $state(false);
	/** The guest whose menu (block, report) is open. */
	let chosenGuest: number | null = $state(null);
	let guestDialog: HTMLDialogElement | undefined = $state();
	const chosenLook = $derived(company?.others.find((o) => o.id === chosenGuest)?.look);

	/** A part that did not load leaves the guest walking alone, as before. */
	const nothing = (): void => undefined;

	function told(move: Move): void {
		acted = true;
		company?.move(move);
	}

	/** Where the guest is without the 3D view: at the way in, or on the seat it chose from the list. */
	function whereInList(): Move {
		const door = { cafe: ENTRANCE, hall: HALL_ENTRANCE, town: TOWN_GROUND.entrance }[place];
		const at = cameFrom ? stepsOf(cameFrom) : door;
		const from = [at.x, at.z, at.ry] as const;
		return view.seat ? { do: 'sit', from, seat: view.seat } : { do: 'be', from };
	}

	$effect(() => {
		if (phase !== 'in') return;
		let gone = false;
		let joined: Company | undefined;
		void import('../rooms/lazy.js').then((loaded) => {
			if (gone) return;
			rooms = loaded;
			joined = new loaded.Company({
				place,
				look: look ?? STAND_IN,
				storage: storage(),
				tab: tab(),
				invited: invitedTo(location.search),
				reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
				cup: () => cup,
				onCup: (has) => {
					cup = has;
					world?.setCup(has);
				},
				where: () => (acted || cameFrom ? (world?.where() ?? whereInList()) : null),
				onPlace: (move) => {
					acted = true;
					if (world) world.place(move);
					else {
						kept3d = move;
						view =
							move.do === 'sit' ? { mode: 'sitting', seat: move.seat } : { mode: 'standing', seat: null };
					}
				},
				onTaken: () => {
					if (world) world.refuse();
					else view = { mode: 'standing', seat: null };
				},
				onUp: stand,
			});
			company = joined;
		}, nothing);
		return () => {
			gone = true;
			joined?.leave();
			company = undefined;
		};
	});

	/** In the middle of a game: the picture gives way to the cards, and nothing walks the guest off by mistake. */
	const playing = $derived(company?.table?.stage === 'playing');
	$effect(() => {
		const table = company?.table;
		if (table?.game !== 'vandtia' || table.stage !== 'playing' || !table.view || view.seat === null)
			world?.showGame(null);
		else {
			const seats = new Map(table.players.map((p) => [p.id, p.seat]));
			world?.showGame({ seat: view.seat, seats, view: table.view });
		}
	});

	/** The card with the rules: asked for, or offered the first time a game begins. */
	let rulesOpen: 'no' | 'shown' | 'offered' = $state('no');
	let rulesDialog: HTMLDialogElement | undefined = $state();
	let offered = false;
	$effect(() => {
		const table = company?.table;
		if (
			offered ||
			!rooms ||
			!playing ||
			table?.game !== 'vandtia' ||
			!table.players.some((p) => p.id === company?.me)
		)
			return;
		offered = true;
		if (!rooms.hasSeenRules(storage(), table.game)) openRules('offered');
	});

	function openRules(how: 'shown' | 'offered'): void {
		rulesOpen = how;
		queueMicrotask(() => rulesDialog?.showModal());
	}
	const showRules = (): void => {
		openRules('shown');
	};

	function closeRules(): void {
		if (rulesOpen === 'no') return;
		rulesOpen = 'no';
		rulesDialog?.close();
		rooms?.saveSeenRules(storage(), 'vandtia');
	}

	// the others are drawn once both the room and the 3D view are there
	$effect(() => {
		const w = world;
		const c = company;
		if (w && c)
			void w.meet().then((hear) => {
				if (company === c && world === w) c.draw(hear);
			}, nothing);
	});

	// in the town, who is in the café is seen through its windows; without the 3D view the page says how many
	let inCafe: number | null = $state(null);
	let atWindow: LookingIn | undefined = $state.raw();
	const looking = $derived.by(() => place === 'town' && phase === 'in' && (stage === 'failed' || nearWindows));
	$effect(() => {
		if (!looking || !rooms) return;
		const looks = rooms.lookIn({
			storage: storage(),
			onCount: (count) => {
				inCafe = count;
			},
		});
		atWindow = looks;
		return () => {
			atWindow = undefined;
			looks.stop();
		};
	});
	let hearWithin: Promise<Parameters<LookingIn['draw']>[0]> | undefined;
	$effect(() => {
		const w = world;
		const looks = atWindow;
		if (!w || !looks) return;
		hearWithin ??= w.lookIn();
		void hearWithin.then((hear) => {
			if (atWindow === looks && world === w) looks.draw(hear);
		}, nothing);
	});

	function mayTake(seat: string): boolean {
		if (company?.isFree(seat) ?? true) return true;
		company?.tell(m.room_taken());
		return false;
	}

	function sign(s: Sign): void {
		if (company?.sign(s)) world?.sign(s);
	}

	function holdCup(has: boolean): void {
		cup = has;
		world?.setCup(has);
		company?.setCup(has);
	}

	function served(): void {
		holdCup(true);
		company?.greet({ kind: 'served' });
	}

	function order(): void {
		if (world) world.order();
		else served();
	}

	/** Shares a link that leads into this very room, with the phone's own sheet where there is one. */
	async function invite(): Promise<void> {
		const c = company;
		if (!c) return;
		const link = new URL(location.pathname, location.origin);
		if (c.copy !== null) link.searchParams.set('room', String(c.copy));
		const url = link.href;
		if ('share' in navigator) {
			try {
				await navigator.share({ title: m.site_title(), text: m.invite_text(), url });
				return;
			} catch (e) {
				if (e instanceof DOMException && e.name === 'AbortError') return;
			}
		}
		try {
			await navigator.clipboard.writeText(url);
			c.tell(m.invite_copied());
		} catch {
			c.tell(m.invite_failed({ url }));
		}
	}

	function openGuest(id: number): void {
		chosenGuest = id;
		queueMicrotask(() => guestDialog?.showModal());
	}

	function closeGuest(): void {
		guestDialog?.close();
		chosenGuest = null;
	}

	function blockGuest(): void {
		if (chosenGuest !== null) company?.block(chosenGuest);
		closeGuest();
	}

	function reportGuest(reason: Reason): void {
		if (chosenGuest !== null) company?.report(chosenGuest, reason);
		closeGuest();
	}

	const follow =
		(id: number): Attachment<HTMLElement> =>
		(element) =>
			world?.follow(id, element);

	// ------------------------------------------------------------------ finding the way: signs over the roofs, the map
	const signposts = LANDMARKS.flatMap((l) => (l.sign === null ? [] : [{ ...l, y: l.sign }]));
	const pin =
		(at: { x: number; y: number; z: number }): Attachment<HTMLElement> =>
		(element) =>
			world?.pin(at, element);
	let TownMap: typeof import('./TownMap.svelte').default | undefined = $state.raw();
	let mapOpen = $state(false);
	let mapDialog: HTMLDialogElement | undefined = $state();

	/** Fetched as soon as the guest is in, so that it is there at the first tap. */
	const loadSheet = async (): Promise<void> => {
		ActionSheet ??= (await import('./ActionSheet.svelte')).default;
	};
	$effect(() => {
		if (phase === 'in') loadSheet().catch(nothing);
	});

	async function openSheet(): Promise<void> {
		await loadSheet();
		sheetOpen = true;
		queueMicrotask(() => sheet?.showModal());
	}

	function closeSheet(): void {
		sheet?.close();
		sheetOpen = false;
	}

	/** Into a house the guest walks, when there is a picture to walk in and some way to go. */
	function throughDoor(house: OpenHouse = 'cafe'): void {
		if (place !== 'town') ondoor();
		else if (world && near !== house) world.go(doorwayOf(house));
		else ondoor(house);
	}

	/** Takes the first free place at a game in the hall; whoever comes to air hockey third gets a stool. */
	function toGame(game: 'shuffleboard' | 'airhockey'): void {
		const free = HALL_SEATS.find((s) => s.place === game && (company?.isFree(s.id) ?? true));
		if (free) sit(free.id);
		else company?.tell(game === 'airhockey' ? m.hall_rink_full() : m.hall_board_full());
	}

	/** A tap beside a dialog closes it. */
	function onBeside(e: MouseEvent & { currentTarget: HTMLDialogElement }): void {
		if (e.target === e.currentTarget) e.currentTarget.close();
	}

	/** Where the map shows the guest: in a house, at its door. */
	const onMap = (): readonly [number, number, number] =>
		place === 'town' ? (world?.where().from ?? whereInList().from) : [doorwayOf(place).x, doorwayOf(place).z, 0];

	async function openMap(): Promise<void> {
		TownMap = (await import('./TownMap.svelte')).default;
		mapOpen = true;
		queueMicrotask(() => mapDialog?.showModal());
	}

	function closeMap(): void {
		mapDialog?.close();
		mapOpen = false;
	}

	function goTo(landmark: Landmark): void {
		closeMap();
		if (place === 'town') {
			world?.go(landmark);
			if (landmark.id === 'news') readNews();
		} else if (landmark.id !== place) ondoor(landmark.id);
	}

	// ------------------------------------------------------------------ the good news on the square
	let news: Edition = $state.raw(examples());
	/** Settled once what really hangs there is known; the papers are blank until then. */
	let hanging: Promise<Edition> | undefined;
	const hang = (): Promise<Edition> => (hanging ??= newsOnTheSquare().then((edition) => (news = edition)));
	let NewsReader: typeof import('./NewsReader.svelte').default | undefined = $state.raw();
	let newsOpen = $state(false);
	let newsDialog: HTMLDialogElement | undefined = $state();

	function readNews(): void {
		void Promise.all([import('./NewsReader.svelte'), hang()]).then(([loaded]) => {
			NewsReader = loaded.default;
			newsOpen = true;
			queueMicrotask(() => {
				if (!newsDialog?.open) newsDialog?.showModal();
				// read from the top: the only button is at the end, and a dialog would open scrolled down to it
				newsDialog?.querySelector('h2')?.focus();
			});
		}, nothing);
	}

	function closeNews(): void {
		newsDialog?.close();
		newsOpen = false;
	}

	/** Has a place at the game table: the camera is over it, and a thumb aims instead of walking. */
	const atBoard = $derived(
		(view.mode === 'sitting' || view.mode === 'sittingDown') &&
			seats.some((s) => s.id === view.seat && s.place === 'shuffleboard'),
	);
	$effect(() => {
		company?.match?.setHere(atBoard);
	});

	/** The guest's place at the air hockey table: at an end (0 or 1), or on a stool (null); undefined elsewhere. */
	const atRink = $derived(
		(view.mode === 'sitting' || view.mode === 'sittingDown') &&
			seats.some((s) => s.id === view.seat && s.place === 'airhockey'),
	);
	const rinkSide = $derived(view.seat === 'airhockey-1' ? 0 : view.seat === 'airhockey-2' ? 1 : null);
	let AirHockey: typeof import('../games/airhockey/AirHockey.svelte').default | undefined = $state.raw();
	$effect(() => {
		if (atRink && !AirHockey)
			import('../games/airhockey/AirHockey.svelte').then((loaded) => {
				AirHockey = loaded.default;
			}, nothing);
	});
	const rinkSpot = (x: number, y: number) => {
		const at = world?.spot(x, y, AIR.top);
		return at ? fromRink(at) : null;
	};

	const seated = $derived(view.seat !== null && (view.mode === 'sitting' || view.mode === 'sittingDown'));

	function sit(id: string): void {
		if (!mayTake(id)) return;
		if (world) world.sit(id);
		else {
			view = { mode: 'sitting', seat: id };
			told(whereInList());
		}
	}

	function stand(): void {
		if (world) world.stand();
		else {
			view = { mode: 'standing', seat: null };
			told(whereInList());
		}
	}

	// the thumb stick: a drag from its centre walks the guest that way for as long as it is held
	let knob: string | undefined = $state();
	let grab: { x: number; y: number; reach: number; id: number } | null = null;

	function stickDown(e: PointerEvent & { currentTarget: HTMLElement }): void {
		const rect = e.currentTarget.getBoundingClientRect();
		e.currentTarget.setPointerCapture(e.pointerId);
		grab = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, reach: rect.width / 2, id: e.pointerId };
		stickMove(e);
	}

	function stickMove(e: PointerEvent): void {
		if (grab?.id !== e.pointerId) return;
		const dx = e.clientX - grab.x;
		const dy = e.clientY - grab.y;
		const k = Math.min(1, grab.reach / Math.max(Math.hypot(dx, dy), 1e-6));
		knob = `${String(dx * k)}px ${String(dy * k)}px`;
		world?.setStick(stickVector(dx, dy, grab.reach));
	}

	function stickUp(e: PointerEvent): void {
		if (grab?.id !== e.pointerId) return;
		grab = null;
		knob = undefined;
		world?.setStick(null);
	}

	function chooseQuality(mode: QualityMode): void {
		quality = mode;
		world?.setQuality(mode);
	}

	// three.js and the café are loaded only here, after the page is shown, so the words never wait for them.
	const mount: Attachment<HTMLCanvasElement> = (canvas) => {
		let cancelled = false;
		let mounted: World | undefined;
		const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
		// a seat chosen in the list before the world was ready: the guest goes there once it is
		let chosen: string | null = null;
		import('./world.js')
			.then(({ mountWorld }) => {
				chosen = view.mode === 'sitting' && !kept3d ? view.seat : null;
				return mountWorld(canvas, {
					place,
					from: cameFrom,
					onDoor: ondoor,
					reduced,
					look: look ?? STAND_IN,
					onGuest: (v) => {
						view = v;
					},
					onNear: (house) => {
						near = house;
					},
					onWindows: (near) => {
						nearWindows = near;
					},
					board: (now) => company?.match?.picture(now) ?? null,
					rink: (now) => company?.rink?.picture(now) ?? null,
					news: place === 'town' ? hang() : Promise.resolve(news),
					onNews: readNews,
					onMove: told,
					onServed: served,
					mayTake,
					onOther: openGuest,
				});
			})
			.then((w) => {
				if (cancelled) {
					w.dispose();
					return;
				}
				mounted = w;
				world = w;
				stage = 'shown';
				w.setCup(cup);
				if (kept3d) w.place(kept3d);
				else if (chosen) w.sit(chosen);
				if (sentTo) w.go(sentTo);
				sentTo = undefined;
			})
			.catch(() => {
				stage = 'failed';
			});
		return () => {
			cancelled = true;
			mounted?.dispose();
			world = undefined;
		};
	};
</script>

<div class="world">
	{#if phase === 'choosing'}
		<Picker look={STAND_IN} confirm={m.picker_step_in()} {kept} onchoose={choose} level={1} />
	{:else}
		{#if phase === 'unknown'}
			<div class="view" aria-hidden="true"></div>
		{:else}
			<div class="view" class:flat={stage === 'failed'} class:playing={playing || atRink} class:rink={atRink}>
				{#if stage !== 'failed'}
					<div class="picture" role="img" aria-label={text.view()}>
						<canvas {@attach mount}></canvas>
					</div>
				{/if}
				{#if stage === 'shown' && atBoard && rooms && company?.match}
					<rooms.Aimer match={company.match} spot={(x: number, y: number) => world?.spot(x, y) ?? null} />
				{/if}
				{#if stage === 'shown' && atRink && AirHockey && company}
					{#key view.seat}<AirHockey {company} side={rinkSide} spot={rinkSpot} />{/key}
				{/if}
				{#if stage === 'shown' && !playing}
					<!-- Touch only: the keyboard has the arrow keys and screen readers the action sheet. -->
					<div
						hidden={atBoard || atRink}
						class="stick"
						aria-hidden="true"
						onpointerdown={stickDown}
						onpointermove={stickMove}
						onpointerup={stickUp}
						onpointercancel={stickUp}
					>
						<div class="knob" style:translate={knob}></div>
					</div>
					{#if place === 'town'}
						<!-- For the eye and the thumb; the map's list has the same places for the keyboard and screen readers. -->
						<div class="bubbles" aria-hidden="true">
							{#each signposts as l (l.id)}
								<button
									type="button"
									tabindex="-1"
									class="pin"
									class:pin-cafe={l.id === 'cafe'}
									onclick={() => {
										goTo(l);
									}}
									{@attach pin(l)}
								>
									<LandmarkIcon id={l.id} />
									{landmarkName(l.id)}
								</button>
							{/each}
						</div>
					{/if}
				{/if}
				{#if stage === 'shown'}
					{#if rooms && company}
						<!-- Drawn over the heads for the eye; the live region says the same. -->
						<div class="bubbles" aria-hidden="true">
							{#each company.bubbles as bubble (bubble.key)}
								<div class="bubble" {@attach follow(bubble.id)}>
									{#if bubble.sign !== 'dots' && rooms.isPhrase(bubble.sign)}
										{rooms.signName(bubble.sign)}
									{:else}
										<rooms.SignIcon sign={bubble.sign} />
									{/if}
								</div>
							{/each}
						</div>
						<div class="greetings">
							{#if company.match && atBoard}
								<rooms.Score {company} match={company.match} pictured />
							{/if}
							{#if company.greeting}
								{#key company.greeting.key}
									<rooms.Greeting
										greeting={company.greeting}
										{cup}
										onsign={sign}
										oninvite={() => void invite()}
										onact={(act: BoardAct) => company?.match?.act(act)}
										onretry={() => company?.retry()}
									/>
								{/key}
							{/if}
						</div>
					{/if}
				{/if}
				{#if stage === 'loading'}
					<p class="loading">{text.loading()}</p>
				{/if}

				<!-- What happens, in words: read out, and shown when there is no picture to see it in. -->
				<div class:unseen={stage !== 'failed'}>
					<h1>{text.title()}</h1>
					{#if stage === 'failed'}
						<p>{text.no3d()}</p>
					{/if}
					<p role="status">{status}</p>
					{#if inCafe !== null}
						<p>{m.town_inside_cafe({ count: String(inCafe) })}</p>
					{/if}
					<p role="log">{company?.news ?? ''}</p>
					{#if stage === 'failed' && atBoard && rooms && company?.match}
						<rooms.Score {company} match={company.match} />
					{/if}
					<p aria-live="polite">{cup ? m.coffee_have() : ''}</p>
				</div>

				{#if stage === 'failed' && atRink && AirHockey && company}
					{#key view.seat}<AirHockey {company} side={rinkSide} spot={null} />{/key}
				{/if}
				{#if rooms && company?.table && !(company.table.game === 'airhockey' && playing)}
					<div class="game">
						<rooms.GameTable
							{company}
							over={stage !== 'failed'}
							propose={rooms.gameFrom(place, view.seat)}
							onrules={showRules}
							loadCards={() => import('../games/vandtia/Vandtia.svelte')}
						/>
					</div>
				{/if}

				<div class="controls">
					<button type="button" class="map-button" onclick={() => void openMap().catch(nothing)}>
						<ActionIcon id="map" />
						{m.map_heading()}
					</button>
					<button
						type="button"
						class="act"
						aria-haspopup="dialog"
						onclick={() => void openSheet().catch(nothing)}
					>
						<ActionIcon id="animal" />
						{m.actions_open()}
					</button>
				</div>
			</div>
		{/if}
	{/if}

	<dialog class="sheet" bind:this={sheet} aria-labelledby="actions-heading" onclose={closeSheet} onclick={onBeside}>
		{#if sheetOpen && ActionSheet}
			<div class="inside">
				<ActionSheet
					{place}
					{rooms}
					{company}
					{cup}
					seat={seated ? view.seat : null}
					{places}
					quality={stage === 'shown' ? quality : null}
					leave={resolve(localizeHref('/') as '/')}
					onrules={showRules}
					onpropose={(game: GameName) => company?.ask({ do: 'propose', game })}
					onturn={world ? (radians: number) => world?.turn(radians) : null}
					onorder={order}
					onputdown={() => {
						holdCup(false);
					}}
					onsit={sit}
					onstand={stand}
					ondoor={() => {
						throughDoor();
					}}
					onhall={() => {
						throughDoor('hall');
					}}
					onplay={toGame}
					onact={(act: BoardAct) => company?.match?.act(act)}
					onnews={readNews}
					onsign={sign}
					oninvite={() => void invite()}
					onguest={openGuest}
					onlook={openChange}
					onquality={chooseQuality}
					onclose={closeSheet}
				/>
			</div>
		{/if}
	</dialog>

	<dialog bind:this={dialog} aria-labelledby="picker-heading" onclose={closeChange}>
		{#if changing && look}
			<Picker {look} confirm={m.picker_done()} {kept} onchoose={choose} oncancel={closeChange} />
		{/if}
	</dialog>

	<dialog bind:this={mapDialog} aria-labelledby="map-heading" onclose={closeMap}>
		{#if mapOpen && TownMap}
			<TownMap where={onMap} ongo={goTo} onclose={closeMap} />
		{/if}
	</dialog>

	<dialog bind:this={rulesDialog} aria-labelledby="rules-card" onclose={closeRules}>
		{#if rooms && rulesOpen !== 'no'}
			<rooms.RulesCard asks={rulesOpen === 'offered'} onclose={closeRules} />
		{/if}
	</dialog>

	<dialog bind:this={newsDialog} class="paper" aria-labelledby="news-heading" onclose={closeNews}>
		{#if newsOpen && NewsReader}
			<NewsReader {news} onclose={closeNews} />
		{/if}
	</dialog>

	<dialog bind:this={guestDialog} aria-labelledby="guest-menu" onclose={closeGuest}>
		{#if rooms && chosenLook}
			<rooms.GuestMenu look={chosenLook} onblock={blockGuest} onreport={reportGuest} onclose={closeGuest} />
		{/if}
	</dialog>
</div>

<style>
	/* the picture fills what the language switch leaves of the screen: nothing below it */
	.view {
		position: relative;
		block-size: calc(100svh - 4rem);
		min-block-size: 24rem;
		margin-inline: calc(-1 * var(--gutter, 1rem));
		background: var(--night-deep);
	}

	/* no picture: the words take its place */
	.flat {
		display: grid;
		align-content: space-between;
		block-size: auto;
		min-block-size: calc(100svh - 4rem);
		padding: 1rem var(--gutter, 1rem);
		box-sizing: border-box;
	}

	/* a game at the table, over the picture: above the stick and the buttons while it is proposed */
	.view:not(.flat) .game {
		position: absolute;
		inset-inline: 0.75rem;
		inset-block-end: 10rem;
		display: grid;
		justify-items: start;
		pointer-events: none;
	}

	.playing:not(.flat) .game {
		inset-block: auto 0.75rem;
		justify-items: stretch;
		inline-size: min(100% - 1.5rem, 34rem);
		max-block-size: calc(100% - 5rem);
		margin-inline: auto;
		overflow-y: auto;
	}

	/* the own half of the air hockey table stays free: what is asked lies over the far one */
	.rink:not(.flat) .game {
		inset-block: 9rem auto;
		justify-items: start;
	}

	/* between the cards the picture can still be dragged */
	.game :global(:is(button, li, section:not(.playing))) {
		pointer-events: auto;
	}

	.unseen {
		position: absolute;
		inline-size: 1px;
		block-size: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	.picture {
		block-size: 100%;
	}

	canvas {
		display: block;
		inline-size: 100%;
		block-size: 100%;
		touch-action: none;
	}

	.stick {
		position: absolute;
		inset-block-end: 1.25rem;
		inset-inline-start: 1.25rem;
		display: grid;
		place-items: center;
		inline-size: 7.5rem;
		block-size: 7.5rem;
		border: 2px solid rgb(239 231 216 / 0.45);
		border-radius: 50%;
		background: rgb(15 24 19 / 0.35);
		touch-action: none;
	}

	.stick[hidden] {
		display: none;
	}

	.knob {
		inline-size: 3.25rem;
		block-size: 3.25rem;
		border-radius: 50%;
		background: rgb(239 231 216 / 0.8);
		pointer-events: none;
	}

	/* a sign over the roofs, its tip where the place is */
	.pin {
		position: absolute;
		inset-block-start: 0;
		inset-inline-start: 0;
		display: inline-flex;
		gap: 0.35rem;
		align-items: center;
		padding: 0.25rem 0.75rem;
		border: 0;
		border-radius: 999px;
		background: var(--linen);
		color: var(--night-deep);
		font-weight: 600;
		white-space: nowrap;
		pointer-events: auto;
	}

	.pin::after {
		position: absolute;
		inset-block-start: calc(100% - 1px);
		inset-inline-start: calc(50% - 0.5rem);
		border: 0.5rem solid transparent;
		border-block-start-color: var(--linen);
		border-block-end-width: 0;
		content: '';
	}

	.pin-cafe {
		background: var(--orchid);
	}

	.pin-cafe::after {
		border-block-start-color: var(--orchid);
	}

	.greetings {
		position: absolute;
		inset: 0.75rem 0.75rem auto;
		display: grid;
		gap: 0.5rem;
		pointer-events: none;
	}

	.playing .greetings {
		inset-block-start: 4.5rem;
	}

	.rink .greetings {
		inset-block-start: 9rem;
	}

	.greetings > :global(.greeting) {
		pointer-events: auto;
	}

	.bubbles {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
	}

	.bubble {
		position: absolute;
		inset-block-start: 0;
		inset-inline-start: 0;
		max-inline-size: 12rem;
		padding: 0.3rem 0.7rem;
		border-radius: 1rem;
		background: var(--linen);
		color: var(--night);
		line-height: 1.3;
	}

	.controls {
		position: absolute;
		inset-block-end: 1.25rem;
		inset-inline-end: 1.25rem;
		display: grid;
		gap: 0.75rem;
		justify-items: end;
	}

	.controls button {
		display: inline-flex;
		gap: 0.5rem;
		align-items: center;
		min-block-size: 48px;
		padding: 0.5rem 1.1rem;
		border: 0;
		border-radius: 999px;
		background: rgb(15 24 19 / 0.8);
		color: var(--linen);
		font: inherit;
		cursor: pointer;
	}

	.controls .act {
		min-block-size: 60px;
		padding-inline: 1.4rem;
		background: var(--orchid);
		color: var(--night-deep);
		font-weight: 600;
		box-shadow: 0 0.3rem 1rem rgb(8 12 10 / 0.45);
	}

	/* the cards have the lower part: the way to every choice moves to the top */
	.playing:not(.flat) .controls {
		inset-block: 0.75rem auto;
		inset-inline-end: 0.75rem;
	}

	.playing:not(.flat) .controls .act {
		min-block-size: 48px;
	}

	.playing .map-button {
		display: none;
	}

	.flat .game {
		margin-block: 1rem;
	}

	.flat .controls {
		position: static;
		justify-self: end;
	}

	@media (prefers-reduced-motion: no-preference) {
		.bubble {
			animation: rise 0.2s ease-out;
		}
	}

	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(0.4rem);
		}
	}

	dialog {
		inline-size: min(100% - 1rem, 40rem);
		max-block-size: calc(100dvh - 1rem);
		padding: 1rem var(--gutter, 1rem) 1.5rem;
		border: 1px solid var(--linen-soft);
		border-radius: 1rem;
		background: var(--night);
		color: var(--linen);
	}

	.paper {
		border-color: transparent;
		background: var(--linen);
		color: var(--night-deep);
	}

	dialog::backdrop {
		background: rgb(8 12 10 / 0.7);
	}

	/* from the bottom, within the thumb's reach, with the place still in sight above */
	.sheet {
		box-sizing: border-box;
		inline-size: min(100%, 32rem);
		max-inline-size: none;
		max-block-size: 85dvh;
		margin-block-end: 0;
		padding: 0;
		border-block-end: 0;
		border-end-start-radius: 0;
		border-end-end-radius: 0;
	}

	.sheet::backdrop {
		background: rgb(8 12 10 / 0.35);
	}

	.inside {
		padding: 1rem 1rem calc(1rem + env(safe-area-inset-bottom));
	}

	@media (prefers-reduced-motion: no-preference) {
		.sheet[open] {
			animation: slide 0.22s ease-out;
		}
	}

	@keyframes slide {
		from {
			transform: translateY(2rem);
		}
	}

	.loading {
		position: absolute;
		inset: auto 0 1rem;
		margin: 0;
		text-align: center;
		color: var(--linen-soft);
	}

	h1 {
		font-size: clamp(2.5rem, 10vw, 4rem);
		color: var(--linen);
	}
</style>
