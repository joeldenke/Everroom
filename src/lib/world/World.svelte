<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import { PLACES, SEATS, type PlaceId, type Seat } from './layout.js';
	import { readLook, saveLook, STAND_IN, type GuestLook } from './look.js';
	import Picker from './Picker.svelte';
	import type { QualityMode } from './quality.js';
	import { stickVector } from './stick.js';
	import { TOWN_PLACES, TOWN_SEATS, type TownPlaceId } from './townplan.js';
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
	const seated = $derived(view.seat !== null && (view.mode === 'sitting' || view.mode === 'sittingDown'));

	function sit(id: string): void {
		if (world) world.sit(id);
		else view = { mode: 'sitting', seat: id };
	}

	function stand(): void {
		if (world) world.stand();
		else view = { mode: 'standing', seat: null };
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
				chosen = view.mode === 'sitting' ? view.seat : null;
				return mountWorld(canvas, {
					place,
					fromCafe,
					onDoor: ondoor,
					reduced,
					look: look ?? STAND_IN,
					onGuest: (v) => {
						view = v;
					},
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
				if (chosen) w.sit(chosen);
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
	{:else if phase === 'unknown'}
		<div class="view" aria-hidden="true"></div>
	{:else if stage !== 'failed'}
		<div class="view">
			<div class="picture" role="img" aria-label={text.view()}>
				<canvas {@attach mount}></canvas>
			</div>
			{#if stage === 'shown'}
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

	{#if phase !== 'choosing'}
		<div class="words">
			<h1>{text.title()}</h1>
			{#if place === 'cafe'}
				<figure class="welcome">
					<figcaption>{m.cafe_fox_says()}</figcaption>
					<blockquote><p>{m.cafe_welcome()}</p></blockquote>
				</figure>
			{:else}
				<p class="intro">{m.town_intro()}</p>
			{/if}
			<p class="hint">{text.hint()}</p>

			<div class="now">
				<p role="status">{status}</p>
				{#if seated}
					<button type="button" class="stand" onclick={stand}>{m.cafe_stand_up()}</button>
				{/if}
			</div>

			<p><button type="button" class="door" onclick={ondoor}>{text.door()}</button></p>

			<section aria-labelledby="places">
				<h2 id="places">{text.places()}</h2>
				{#each places as place (place.id)}
					<h3 id="place-{place.id}">{placeName[place.id]()}</h3>
					<ul class="seats" aria-labelledby="place-{place.id}">
						{#each place.seats as seat (seat.id)}
							<li>
								<button
									type="button"
									aria-pressed={view.seat === seat.id && seated}
									onclick={() => {
										if (view.seat === seat.id && seated) stand();
										else sit(seat.id);
									}}
								>
									{m.cafe_seat({ number: String(seat.number) })}
								</button>
							</li>
						{/each}
					</ul>
				{/each}
			</section>

			{#if stage === 'shown'}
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
		block-size: min(70svh, 44rem);
		margin-inline: calc(-1 * var(--gutter, 1rem));
		background: var(--night-deep);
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

	.change svg {
		inline-size: 1.4rem;
		block-size: 1.4rem;
		fill: var(--linen);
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
