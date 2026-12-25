<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { onMount, tick } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import { ENTRANCE, PLACES, SEATS, type PlaceId, type Seat } from './layout.js';
	import { readLook, saveLook, STAND_IN, type GuestLook } from './look.js';
	import LanguageSwitch from '../LanguageSwitch.svelte';
	import Picker from './Picker.svelte';
	import type { Company } from '../rooms/company.svelte.js';
	import type { Move, Reason, Sign } from '../rooms/protocol.js';
	import type { QualityMode } from './quality.js';
	import { stickVector } from './stick.js';
	import LandmarkIcon from './LandmarkIcon.svelte';
	import { landmarkName } from './landmarks.js';
	import {
		CAFE_DOORWAY,
		CAFE_STEPS,
		LANDMARKS,
		TOWN_GROUND,
		TOWN_PLACES,
		TOWN_SEATS,
		type Landmark,
		type TownPlaceId,
	} from './townplan.js';
	import type { GuestView, World, WorldPlace } from './world.js';

	interface Props {
		/** Where the guest is: the town or the café. */
		place: WorldPlace;
		/** The guest went through the café's door (in from the town, or out of the café). */
		ondoor: () => void;
	}
	let { place, ondoor }: Props = $props();
	// in the town, a guest who has just come out of the café stands on its steps
	let fromCafe = false;

	const placeName: Record<PlaceId | TownPlaceId, () => string> = {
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
	};
	// the words that differ between the town and the café
	const TEXT = {
		cafe: {
			title: m.cafe_title,
			view: m.cafe_view_label,
			loading: m.cafe_loading,
			no3d: m.cafe_no_3d,
			hint: m.cafe_hint,
			places: m.cafe_places_heading,
			standing: m.cafe_status_standing,
			door: m.cafe_go_out,
		},
		town: {
			title: m.town_title,
			view: m.town_view_label,
			loading: m.town_loading,
			no3d: m.town_no_3d,
			hint: m.town_hint,
			places: m.town_places_heading,
			standing: m.town_status_standing,
			door: m.town_go_in,
		},
	} as const;
	// svelte-ignore state_referenced_locally
	const text = TEXT[place];
	// svelte-ignore state_referenced_locally
	const seats: readonly Seat<PlaceId | TownPlaceId>[] = place === 'cafe' ? SEATS : TOWN_SEATS;
	// svelte-ignore state_referenced_locally
	const placeIds: readonly (PlaceId | TownPlaceId)[] = place === 'cafe' ? PLACES : TOWN_PLACES;
	const qualities: { mode: QualityMode; label: () => string }[] = [
		{ mode: 'auto', label: m.cafe_quality_auto },
		{ mode: 'low', label: m.cafe_quality_low },
		{ mode: 'medium', label: m.cafe_quality_medium },
		{ mode: 'high', label: m.cafe_quality_high },
	];
	const places = placeIds.map((id) => ({
		id,
		seats: seats.filter((s) => s.place === id).map((s, i) => ({ id: s.id, number: i + 1 })),
	}));

	let view: GuestView = $state({ mode: 'standing', seat: null });
	let world: World | undefined = $state();
	/** At the café's door already: no need to show the way there. */
	let nearCafe = $state(false);
	let stage: 'loading' | 'shown' | 'failed' = $state('loading');
	let quality: QualityMode = $state('auto');

	// who the guest is: read from this browser once the page runs; the first time, the guest chooses before stepping in
	let look: GuestLook | null = $state(null);
	let phase: 'unknown' | 'choosing' | 'in' = $state('unknown');
	let kept = $state(false);
	let changing = $state(false);
	let dialog: HTMLDialogElement | undefined = $state();

	const storage = (): Storage | null => {
		try {
			return localStorage;
		} catch {
			return null;
		}
	};

	// only the browser knows: read once the page runs (the page itself is prerendered)
	onMount(() => {
		fromCafe = place === 'town' && page.state.fromCafe === true;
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
	let signsOpen = $state(false);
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
		const at = fromCafe ? CAFE_STEPS : place === 'cafe' ? ENTRANCE : TOWN_GROUND.entrance;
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
				where: () => (acted || fromCafe ? (world?.where() ?? whereInList()) : null),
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

	// the others are drawn once both the room and the 3D view are there
	$effect(() => {
		const w = world;
		const c = company;
		if (w && c)
			void w.meet().then((hear) => {
				if (company === c && world === w) c.draw(hear);
			}, nothing);
	});

	const seated = $derived(view.seat !== null && (view.mode === 'sitting' || view.mode === 'sittingDown'));
	/** The table the guest sits at, where there can be a game. */
	const atTable = $derived((rooms && seated && rooms.atTable(place, view.seat)) ?? false);
	/** In the middle of a game: the picture gives way to the cards, and nothing walks the guest off by mistake. */
	const playing = $derived(atTable && company?.table?.stage === 'playing');
	$effect(() => {
		world?.setPlaying(playing);
	});

	// ------------------------------------------------------------------ the menu: everything in words, over the picture
	/** The picture fills the screen. Without 3D the words are the page itself. */
	const full = $derived.by(() => phase !== 'choosing' && stage !== 'failed');
	let menuOpen = $state(false);
	let menu: HTMLElement | undefined = $state();
	let menuButton: HTMLButtonElement | undefined = $state();

	async function openMenu(): Promise<void> {
		signsOpen = false;
		menuOpen = true;
		await tick();
		menu?.focus();
	}

	function escape(e: KeyboardEvent): void {
		if (e.key === 'Escape' && full && !document.querySelector('dialog[open]')) void closeMenu();
	}

	/** Back to the picture, to see what was chosen happen. */
	async function closeMenu(): Promise<void> {
		if (!menuOpen) return;
		menuOpen = false;
		await tick();
		menuButton?.focus();
	}

	function mayTake(seat: string): boolean {
		if (company?.isFree(seat) ?? true) return true;
		if (company) company.news = m.room_taken();
		return false;
	}

	function sign(s: Sign): void {
		if (company?.sign(s)) world?.sign(s);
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
		world?.go(landmark);
	}

	function sit(id: string): void {
		if (!mayTake(id)) return;
		void closeMenu();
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
					fromCafe,
					onDoor: ondoor,
					reduced,
					look: look ?? STAND_IN,
					onGuest: (v) => {
						view = v;
					},
					onNearCafe: (near) => {
						nearCafe = near;
					},
					onMove: told,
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
				if (kept3d) w.place(kept3d);
				else if (chosen) w.sit(chosen);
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

<svelte:window onkeydown={escape} />

<div class="world" class:full>
	{#if phase !== 'choosing'}
		<h1 class:unseen={full}>{text.title()}</h1>
	{/if}
	{#if phase === 'choosing'}
		<Picker look={STAND_IN} confirm={m.picker_step_in()} {kept} onchoose={choose} level={1} />
	{:else if phase === 'unknown'}
		<div class="view" aria-hidden="true"></div>
	{:else if stage !== 'failed'}
		<div class="view" class:playing inert={menuOpen}>
			<div class="picture" role="img" aria-label={text.view()}>
				<canvas {@attach mount}></canvas>
			</div>
			{#if stage === 'shown' && !playing}
				<!-- Touch only: the keyboard has the arrow keys and screen readers the list of places. -->
				<div
					class="stick"
					aria-hidden="true"
					onpointerdown={stickDown}
					onpointermove={stickMove}
					onpointerup={stickUp}
					onpointercancel={stickUp}
				>
					<div class="knob" style:translate={knob}></div>
				</div>
				<button type="button" class="change" aria-label={m.cafe_change_look()} onclick={openChange}>
					<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
						<path
							d="M12 13.5c-2.6 0-5 2.3-5 4.6 0 1.4 1 2.1 2.3 2.1 1.1 0 1.7-.6 2.7-.6s1.6.6 2.7.6c1.3 0 2.3-.7 2.3-2.1 0-2.3-2.4-4.6-5-4.6Z"
						/>
						<ellipse cx="6" cy="10.5" rx="1.9" ry="2.4" />
						<ellipse cx="18" cy="10.5" rx="1.9" ry="2.4" />
						<ellipse cx="9.2" cy="6" rx="1.9" ry="2.5" />
						<ellipse cx="14.8" cy="6" rx="1.9" ry="2.5" />
					</svg>
					<span>{m.cafe_change_short()}</span>
				</button>
			{/if}
			{#if stage === 'shown' && place === 'town' && !signsOpen && !playing}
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
				<button type="button" class="change map-toggle" onclick={() => void openMap().catch(nothing)}>
					<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
						<path d="M3 5.5 9 3l6 2.5 6-2.5v15.5L15 21l-6-2.5L3 21Zm6 .1v10.8l6 2.5V8.1Z" />
					</svg>
					<span>{m.map_heading()}</span>
				</button>
			{/if}
			{#if stage === 'shown' && place === 'town' && !nearCafe && !signsOpen && !playing}
				<button type="button" class="change to-cafe" onclick={() => world?.go(CAFE_DOORWAY)}>
					<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
						<path
							d="M4 8h13v1.5h1.2a3.3 3.3 0 0 1 0 6.6h-1.6A5.5 5.5 0 0 1 12 19H9a5 5 0 0 1-5-5Zm13 3.3v2.9h1.2a1.45 1.45 0 0 0 0-2.9ZM7.5 2.5h1.6v3.6H7.5Zm4.2 0h1.6v3.6h-1.6Z"
						/>
					</svg>
					<span>{m.town_to_cafe()}</span>
				</button>
			{/if}
			{#if stage === 'shown' && rooms && company}
				<!-- Drawn over the heads for the eye; the live region below the picture says the same. -->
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
				{#if company.line === 'in' || company.line === 'back'}
					<button
						type="button"
						class="change signs-toggle"
						aria-expanded={signsOpen}
						aria-label={signsOpen ? m.sign_close() : m.sign_open()}
						onclick={() => {
							signsOpen = !signsOpen;
						}}
					>
						<rooms.SignIcon sign="wave" />
						<span>{m.sign_heading()}</span>
					</button>
					{#if signsOpen}
						<div class="signs">
							<rooms.Signs
								table={rooms.atTable(place, seated ? view.seat : null)}
								paused={company.paused}
								onsign={sign}
							/>
						</div>
					{/if}
				{/if}
			{/if}
			{#if stage === 'loading'}
				<p class="loading">{text.loading()}</p>
			{/if}
		</div>
	{:else}
		<p class="no-3d">{text.no3d()}</p>
		<p><button type="button" onclick={openChange}>{m.cafe_change_look()}</button></p>
	{/if}

	<dialog bind:this={dialog} aria-labelledby="picker-heading" onclose={closeChange}>
		{#if changing && look}
			<Picker {look} confirm={m.picker_done()} {kept} onchoose={choose} oncancel={closeChange} />
		{/if}
	</dialog>

	<dialog bind:this={mapDialog} aria-labelledby="map-heading" onclose={closeMap}>
		{#if mapOpen && TownMap}
			<TownMap where={() => world?.where().from ?? whereInList().from} ongo={goTo} onclose={closeMap} />
		{/if}
	</dialog>

	<dialog bind:this={guestDialog} aria-labelledby="guest-menu" onclose={closeGuest}>
		{#if rooms && chosenLook}
			<rooms.GuestMenu look={chosenLook} onblock={blockGuest} onreport={reportGuest} onclose={closeGuest} />
		{/if}
	</dialog>

	{#if phase !== 'choosing'}
		<div class="captions" class:playing inert={full && menuOpen}>
			{#if full}
				<button bind:this={menuButton} type="button" class="pill" onclick={() => void openMenu()}>
					<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
						<path d="M4 6h16v2H4Zm0 5h16v2H4Zm0 5h16v2H4Z" />
					</svg>
					{m.world_menu()}
				</button>
			{/if}
			<div class="now" class:unseen={full && (!seated || playing || signsOpen)}>
				<p role="status">{status}</p>
				{#if seated && !(full && playing)}
					<button type="button" class="stand" onclick={stand}>{m.cafe_stand_up()}</button>
				{/if}
			</div>
			{#if full && playing}
				<button type="button" class="pill" onclick={stand}>{m.cafe_stand_up()}</button>
			{/if}
			<div class="news" class:unseen={full && (playing || signsOpen)} role="log">
				{#key company?.news}<p>{company?.news ?? ''}</p>{/key}
			</div>
		</div>
	{/if}

	{#if rooms && company && atTable && (company.line === 'in' || company.line === 'back') && (playing || !full || !signsOpen)}
		<div class="game" class:playing inert={full && menuOpen}><rooms.GameTable {company} over={full} /></div>
	{/if}

	{#if phase !== 'choosing' && (!full || menuOpen)}
		<div
			class="words"
			bind:this={menu}
			role={full ? 'region' : undefined}
			aria-label={full ? m.world_menu() : undefined}
			tabindex="-1"
		>
			{#if full}
				<div class="menu-top">
					<button type="button" onclick={() => void closeMenu()}>{m.world_menu_close()}</button>
					<LanguageSwitch pathname={page.url.pathname} />
				</div>
			{/if}
			{#if place === 'cafe'}
				<figure class="welcome">
					<figcaption>{m.cafe_fox_says()}</figcaption>
					<blockquote><p>{m.cafe_welcome()}</p></blockquote>
				</figure>
			{:else}
				<p class="intro">{m.town_intro()}</p>
			{/if}
			<p class="hint">{text.hint()}</p>

			<p><button type="button" class="door" onclick={ondoor}>{text.door()}</button></p>

			{#if rooms && company}
				<rooms.Together
					{company}
					{place}
					seat={seated ? view.seat : null}
					seatName={(id: string) => seatOf(id)?.place ?? ''}
					onsign={sign}
					onguest={openGuest}
				/>
			{/if}

			<section aria-labelledby="places">
				<h2 id="places">{text.places()}</h2>
				{#each places as place (place.id)}
					<h3 id="place-{place.id}">{placeName[place.id]()}</h3>
					<ul class="seats" aria-labelledby="place-{place.id}">
						{#each place.seats as seat (seat.id)}
							{@const free = company?.isFree(seat.id) ?? true}
							<li>
								<button
									type="button"
									aria-disabled={!free}
									aria-pressed={view.seat === seat.id && seated}
									onclick={() => {
										if (view.seat === seat.id && seated) stand();
										else sit(seat.id);
									}}
								>
									{(free ? m.cafe_seat : m.room_seat_taken)({ number: String(seat.number) })}
								</button>
							</li>
						{/each}
					</ul>
				{/each}
			</section>

			{#if full && rooms}
				<section aria-labelledby="games">
					<h2 id="games">{m.vandtia_name()}</h2>
					<rooms.Rules />
				</section>
			{/if}

			{#if stage === 'shown'}
				<!-- For those who cannot drag the picture. -->
				<h3 id="camera">{m.world_camera()}</h3>
				<ul class="seats" aria-labelledby="camera">
					<li>
						<button
							type="button"
							onclick={() => {
								world?.turn(Math.PI / 6);
							}}
						>
							{m.world_camera_left()}
						</button>
					</li>
					<li>
						<button
							type="button"
							onclick={() => {
								world?.turn(-Math.PI / 6);
							}}
						>
							{m.world_camera_right()}
						</button>
					</li>
				</ul>
				<fieldset class="quality">
					<legend>{m.cafe_quality()}</legend>
					{#each qualities as q (q.mode)}
						<label>
							<input
								type="radio"
								name="quality"
								value={q.mode}
								checked={quality === q.mode}
								onchange={() => {
									chooseQuality(q.mode);
								}}
							/>
							{q.label()}
						</label>
					{/each}
				</fieldset>
			{/if}
			<p><a class="leave" href={resolve(localizeHref('/') as '/')}>{m.world_leave()}</a></p>
		</div>
	{/if}
</div>

<style>
	.world {
		display: grid;
		gap: 1.5rem;
	}

	.view {
		position: relative;
		block-size: 100%;
		background: var(--night-deep);
	}

	/* the picture is the whole screen; the page's own header is in the menu */
	.full {
		position: fixed;
		inset: 0;
		display: block;
		background: var(--night-deep);
	}

	:global(body:has(.world.full)) {
		overflow: hidden;
	}

	:global(body:has(.world.full) > header),
	:global(body:has(.world.full) #app > header) {
		display: none;
	}

	.unseen {
		position: absolute;
		inline-size: 1px;
		block-size: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}

	.full .captions {
		position: absolute;
		inset-block-start: 0.75rem;
		inset-inline: 0.75rem;
		display: grid;
		gap: 0.5rem;
		justify-items: start;
		pointer-events: none;
	}

	.full .captions.playing {
		display: flex;
	}

	.captions button {
		pointer-events: auto;
	}

	.pill {
		display: inline-flex;
		gap: 0.4rem;
		align-items: center;
		min-block-size: 48px;
		border-color: rgb(239 231 216 / 0.45);
		border-radius: 999px;
		background: rgb(15 24 19 / 0.7);
	}

	.pill svg {
		inline-size: 1.4rem;
		block-size: 1.4rem;
		fill: currentColor;
	}

	.full .now:not(.unseen),
	.full .news p:not(:empty) {
		padding: 0.35rem 0.75rem;
		border-radius: 1rem;
		background: rgb(15 24 19 / 0.8);
	}

	.news {
		min-block-size: 1.6em;
		color: var(--lamp);
	}

	.news p {
		margin: 0;
	}

	/* over the picture a piece of news is there for a while and then gives way */
	.full .news p {
		animation: pass 7s forwards;
	}

	@keyframes pass {
		90% {
			opacity: 1;
		}
		to {
			opacity: 0;
		}
	}

	.full .game {
		position: absolute;
		inset-inline: 0.75rem;
		/* above the stick, clear of the captions at the top */
		inset-block-end: 9.75rem;
		display: grid;
		justify-items: start;
		pointer-events: none;
	}

	.full .game.playing {
		inset-block: auto 0.75rem;
		justify-items: stretch;
		inline-size: min(100% - 1.5rem, 34rem);
		max-block-size: calc(100% - 5rem);
		margin-inline: auto;
		overflow-y: auto;
	}

	/* between the cards the picture can still be dragged */
	.full .game :global(:is(button, li, section:not(.playing))) {
		pointer-events: auto;
	}

	.full .words {
		position: absolute;
		inset: 0;
		padding: 0.75rem var(--gutter, 1rem) 2rem;
		overflow-y: auto;
		background: rgb(15 24 19 / 0.94);
	}

	.words:focus {
		outline: none;
	}

	.menu-top {
		position: sticky;
		inset-block-start: 0;
		z-index: 1;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding-block-end: 0.5rem;
	}

	.menu-top button {
		background: var(--night);
	}

	.leave {
		display: inline-flex;
		align-items: center;
		min-block-size: 44px;
		color: var(--linen);
	}

	/* the cards have the lower part of the screen */
	.playing .signs-toggle {
		inset-block: 0.75rem auto;
		inset-inline-end: 0.75rem;
	}

	/* below the menu button, over the cards */
	.full .signs {
		z-index: 1;
		inset-block-start: 4.25rem;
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

	.knob {
		inline-size: 3.25rem;
		block-size: 3.25rem;
		border-radius: 50%;
		background: rgb(239 231 216 / 0.8);
		pointer-events: none;
	}

	.change {
		position: absolute;
		inset-block-end: 1.25rem;
		inset-inline-end: 1.25rem;
		display: inline-flex;
		gap: 0.4rem;
		align-items: center;
		min-block-size: 48px;
		border-color: rgb(239 231 216 / 0.45);
		border-radius: 999px;
		background: rgb(15 24 19 / 0.7);
	}

	.signs-toggle {
		inset-block-end: calc(1.25rem + 48px + 0.6rem);
	}

	.map-toggle {
		inset-block: 0.75rem auto;
		inset-inline: auto 0.75rem;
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

	.to-cafe {
		inset-block-end: calc(1.25rem + 2 * (48px + 0.6rem));
		border-color: var(--orchid);
		background: var(--orchid);
		color: var(--night-deep);
		font-weight: 600;
	}

	.signs {
		position: absolute;
		inset: 0.75rem 0.75rem auto;
		padding: 0.6rem;
		border-radius: 1rem;
		background: rgb(15 24 19 / 0.85);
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

	.change svg {
		inline-size: 1.4rem;
		block-size: 1.4rem;
		fill: var(--linen);
	}

	.to-cafe svg {
		fill: currentColor;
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

	dialog::backdrop {
		background: rgb(8 12 10 / 0.7);
	}

	.loading {
		position: absolute;
		inset: auto 0 1rem;
		margin: 0;
		text-align: center;
		color: var(--linen-soft);
	}

	.no-3d {
		margin: 0;
		color: var(--linen-soft);
	}

	h1 {
		font-size: clamp(2.5rem, 10vw, 4rem);
		color: var(--linen);
	}

	.welcome {
		margin: 0.75rem 0 0;
	}

	figcaption {
		color: var(--linen-soft);
	}

	blockquote {
		margin: 0.25rem 0 0;
		padding-inline-start: 1rem;
		border-inline-start: 3px solid var(--moss);
		font-style: italic;
	}

	blockquote p {
		margin: 0;
	}

	.intro {
		margin: 0.75rem 0 0;
	}

	.door {
		border-color: var(--orchid);
		background: var(--orchid);
		color: var(--night-deep);
		font-weight: 600;
	}

	.hint {
		color: var(--linen-soft);
	}

	.now {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		align-items: center;
	}

	.now p {
		margin: 0;
	}

	h2 {
		font-size: clamp(1.75rem, 6vw, 2.5rem);
	}

	h3 {
		margin-block: 1.25rem 0.5rem;
		font-size: 1.15rem;
	}

	.seats {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	button {
		min-block-size: 44px;
		min-inline-size: 44px;
		padding: 0.5rem 0.9rem;
		border: 1px solid var(--linen-soft);
		border-radius: 0.5rem;
		background: transparent;
		color: var(--linen);
		font: inherit;
		cursor: pointer;
	}

	button[aria-disabled='true'] {
		border-style: dashed;
		color: var(--linen-soft);
	}

	button[aria-pressed='true'],
	.stand {
		border-color: var(--moss-night);
		background: var(--moss);
	}

	.quality {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1rem;
		margin: 1rem 0 0;
		padding: 0.75rem 1rem;
		border: 1px solid var(--linen-soft);
		border-radius: 0.5rem;
	}

	.quality label {
		display: inline-flex;
		gap: 0.4rem;
		align-items: center;
		min-block-size: 44px;
	}
</style>
