<script lang="ts">
	// Everything a guest can do, one tap away, in a sheet from the bottom of the picture: the only place for choices
	// (spec, *The action sheet*). A choice closes the sheet, so the guest sees it happen.
	import { m } from '#lib/paraglide/messages.js';
	import { tick } from 'svelte';
	import type { Company } from '../rooms/company.svelte.js';
	import type { BoardAct } from '../games/table.js';
	import type { Sign } from '../rooms/protocol.js';
	import type { GameName } from '../rooms/tables.js';
	import ActionIcon from './ActionIcon.svelte';
	import type { ActionIconId } from './actions.js';
	import type { QualityMode } from './quality.js';
	import type { WorldPlace } from './world.js';

	interface Props {
		place: WorldPlace;
		rooms: typeof import('../rooms/lazy.js') | undefined;
		company: Company | undefined;
		cup: boolean;
		/** The seat the guest sits on, if any. */
		seat: string | null;
		places: readonly {
			readonly id: string;
			readonly name: string;
			readonly seats: readonly { readonly id: string; readonly number: number }[];
		}[];
		/** The picture's quality, or null when there is no picture. */
		quality: QualityMode | null;
		/** Where the way out of Everroom leads. */
		leave: string;
		/** Suggests a game to the table. */
		onpropose: (game: GameName) => void;
		/** Shows how the card game is played. */
		onrules: () => void;
		/** Turns the camera, or null when there is no picture. */
		onturn: ((radians: number) => void) | null;
		onorder: () => void;
		onputdown: () => void;
		onsit: (seat: string) => void;
		onstand: () => void;
		/** Through the door: out, or from the town into the café. */
		ondoor: () => void;
		/** From the town into the games hall. */
		onhall: () => void;
		/** In the games hall: takes a place at one of its games. */
		onplay: (game: 'shuffleboard' | 'airhockey') => void;
		/** Does something at the game table. */
		onact: (act: BoardAct) => void;
		/** In the town: reads the good news on the square. */
		onnews: () => void;
		onsign: (sign: Sign) => void;
		oninvite: () => void;
		onguest: (id: number) => void;
		onlook: () => void;
		onquality: (mode: QualityMode) => void;
		onclose: () => void;
	}
	let {
		place,
		rooms,
		company,
		cup,
		seat,
		places,
		quality,
		leave,
		onpropose,
		onrules,
		onturn,
		onorder,
		onputdown,
		onsit,
		onstand,
		ondoor,
		onhall,
		onplay,
		onact,
		onnews,
		onsign,
		oninvite,
		onguest,
		onlook,
		onquality,
		onclose,
	}: Props = $props();

	type View = 'home' | 'shot' | 'seats' | 'guests' | 'more';
	const TITLE: Record<View, () => string> = {
		home: m.actions_heading,
		shot: m.board_shot_heading,
		seats: m.actions_sit,
		guests: m.room_heading,
		more: m.actions_more,
	};
	const qualities: { mode: QualityMode; label: () => string }[] = [
		{ mode: 'auto', label: m.cafe_quality_auto },
		{ mode: 'low', label: m.cafe_quality_low },
		{ mode: 'medium', label: m.cafe_quality_medium },
		{ mode: 'high', label: m.cafe_quality_high },
	];

	let view: View = $state('home');
	let heading: HTMLElement | undefined = $state();
	const match = $derived(company?.match?.here ? company.match : null);
	const choices = $derived(rooms && company && match ? rooms.gameChoices(company) : []);
	const HINT = { cafe: m.cafe_hint, town: m.town_hint, hall: m.hall_hint } as const;
	const here = $derived(company?.line === 'in' || company?.line === 'back');
	const from = $derived(here && !match ? rooms?.gameFrom(place, seat) : null);
	/** The game to suggest, at a table with none under way. */
	const propose = $derived(company?.table === null ? from : null);
	const atRink = $derived(places.some((p) => p.id === 'airhockey' && p.seats.some((s) => s.id === seat)));
	const seatName = (id: string): string => places.find((p) => p.seats.some((s) => s.id === id))?.name ?? '';

	/** Turns to another page of the sheet; the reader's place moves to its heading. */
	function show(next: View): void {
		view = next;
		void tick().then(() => heading?.focus());
	}

	/** Closes the sheet and does what was chosen. */
	function act(what: () => void): void {
		onclose();
		what();
	}
</script>

{#snippet tile(icon: ActionIconId, label: string, onclick: () => void, primary = false)}
	<li>
		<button type="button" class="tile" class:primary {onclick}>
			<ActionIcon id={icon} />
			<span>{label}</span>
		</button>
	</li>
{/snippet}

<header>
	{#if view !== 'home'}
		<button
			type="button"
			class="round"
			aria-label={m.actions_back()}
			onclick={() => {
				show('home');
			}}
		>
			<ActionIcon id="back" />
		</button>
	{/if}
	<h2 id="actions-heading" tabindex="-1" bind:this={heading}>{TITLE[view]()}</h2>
	<button type="button" class="round close" aria-label={m.actions_close()} onclick={onclose}>
		<ActionIcon id="close" />
	</button>
</header>

{#if view === 'home'}
	{#if rooms && company && here}
		<rooms.Signs
			table={rooms.atTable(place, seat)}
			{cup}
			paused={company.paused}
			onsign={(sign: Sign) => {
				act(() => {
					onsign(sign);
				});
			}}
		/>
	{/if}
	<ul class="tiles" aria-label={m.actions_heading()}>
		{#if place === 'cafe'}
			{@render tile(
				'coffee',
				cup ? m.coffee_put_down() : m.coffee_order(),
				() => {
					act(cup ? onputdown : onorder);
				},
				true,
			)}
		{:else if place === 'town'}
			{@render tile(
				'door',
				m.town_go_in(),
				() => {
					act(ondoor);
				},
				true,
			)}
			{@render tile('game', m.hall_go_in(), () => {
				act(onhall);
			})}
			{@render tile('news', m.news_title(), () => {
				act(onnews);
			})}
		{:else if match}
			{#each choices as choice, i (choice.act)}
				{@render tile(
					'game',
					choice.label,
					() => {
						act(() => {
							onact(choice.act);
						});
					},
					i === 0,
				)}
			{/each}
			{@render tile('aim', m.board_shot_open(), () => {
				show('shot');
			})}
		{:else}
			{#if propose?.game === 'airhockey'}
				{@render tile(
					'puck',
					propose.label,
					() => {
						act(() => {
							onpropose('airhockey');
						});
					},
					true,
				)}
			{:else if !atRink}
				{@render tile(
					'puck',
					m.hall_go_rink(),
					() => {
						act(() => {
							onplay('airhockey');
						});
					},
					true,
				)}
			{/if}
			{@render tile('game', m.hall_go_play(), () => {
				act(() => {
					onplay('shuffleboard');
				});
			})}
		{/if}
		{#if propose?.game === 'vandtia'}
			{@render tile('cards', propose.label, () => {
				act(() => {
					onpropose('vandtia');
				});
			})}
		{/if}
		{#if from?.game === 'vandtia'}
			{@render tile('rules', m.vandtia_rules(), () => {
				act(onrules);
			})}
		{/if}
		{#if seat}
			{@render tile('stand', match || atRink ? m.board_leave() : m.cafe_stand_up(), () => {
				act(onstand);
			})}
		{/if}
		{@render tile('sit', seat ? m.actions_other_seat() : m.actions_sit(), () => {
			show('seats');
		})}
		{#if company && here}
			{@render tile('invite', m.invite_button(), () => {
				act(oninvite);
			})}
		{/if}
		{#if company}
			{@render tile('guests', m.actions_guests({ count: String(company.others.length) }), () => {
				show('guests');
			})}
		{/if}
		{#if place !== 'town'}
			{@render tile('door', (place === 'cafe' ? m.cafe_go_out : m.hall_go_out)(), () => {
				act(ondoor);
			})}
		{/if}
		{@render tile('animal', m.cafe_change_short(), () => {
			act(onlook);
		})}
		{@render tile('more', m.actions_more(), () => {
			show('more');
		})}
	</ul>
{:else if view === 'shot' && rooms && match}
	<rooms.ShotForm
		{match}
		onshoot={() => {
			act(() => {
				match.shoot();
			});
		}}
	/>
{:else if view === 'seats'}
	<ul class="places">
		{#each places as p (p.id)}
			<li>
				<h3 id="place-{p.id}">{p.name}</h3>
				<ul class="seats" aria-labelledby="place-{p.id}">
					{#each p.seats as s (s.id)}
						{@const free = company?.isFree(s.id) ?? true}
						<li>
							<button
								type="button"
								class="seat"
								aria-disabled={!free}
								aria-label={(free ? m.cafe_seat : m.room_seat_taken)({ number: String(s.number) })}
								onclick={() => {
									act(() => {
										onsit(s.id);
									});
								}}
							>
								{s.number}
							</button>
						</li>
					{/each}
				</ul>
			</li>
		{/each}
	</ul>
{:else if view === 'guests' && rooms && company}
	<rooms.Together
		{company}
		{seatName}
		onguest={(id: number) => {
			act(() => {
				onguest(id);
			});
		}}
	/>
{:else if view === 'more'}
	<p>{HINT[place]()}</p>
	{#if onturn && !match && !atRink}
		<!-- For those who cannot drag the picture. -->
		<div class="turns" role="group" aria-label={m.world_camera()}>
			<button
				type="button"
				class="seat"
				onclick={() => {
					onturn(Math.PI / 6);
				}}
			>
				{m.world_camera_left()}
			</button>
			<button
				type="button"
				class="seat"
				onclick={() => {
					onturn(-Math.PI / 6);
				}}
			>
				{m.world_camera_right()}
			</button>
		</div>
	{/if}
	{#if quality}
		<fieldset>
			<legend>{m.cafe_quality()}</legend>
			{#each qualities as q (q.mode)}
				<label>
					<input
						type="radio"
						name="quality"
						value={q.mode}
						checked={quality === q.mode}
						onchange={() => {
							onquality(q.mode);
						}}
					/>
					{q.label()}
				</label>
			{/each}
		</fieldset>
	{/if}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved by World.svelte -->
	<p><a href={leave}>{m.world_leave()}</a></p>
{/if}

<style>
	header {
		display: flex;
		gap: 0.75rem;
		align-items: center;
		margin-block-end: 1rem;
	}

	h2 {
		flex: 1;
		font-size: 1.75rem;
	}

	h2:focus-visible {
		outline: none;
	}

	h3 {
		margin: 0;
		font-size: 1rem;
		font-weight: 500;
		line-height: 1.3;
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	button {
		border: 0;
		background: rgb(239 231 216 / 0.1);
		color: var(--linen);
		font: inherit;
		cursor: pointer;
	}

	button:hover {
		background: rgb(239 231 216 / 0.17);
	}

	button:active {
		scale: 0.98;
	}

	.turns {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-block: 0.75rem;
	}

	.turns .seat {
		inline-size: auto;
		padding-inline: 1rem;
	}

	.round {
		display: grid;
		flex: none;
		place-items: center;
		inline-size: 44px;
		block-size: 44px;
		border-radius: 50%;
	}

	.tiles {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.6rem;
	}

	/* the main choice, and a last one left alone on its row, take the whole width */
	.tiles li:first-child,
	.tiles li:last-child:nth-child(even) {
		grid-column: 1 / -1;
	}

	.tile {
		display: flex;
		gap: 0.7rem;
		align-items: center;
		inline-size: 100%;
		block-size: 100%;
		min-block-size: 3.75rem;
		padding: 0.6rem 0.9rem;
		border-radius: 1rem;
		line-height: 1.25;
		text-align: start;
	}

	.primary,
	.primary:hover {
		justify-content: center;
		background: var(--orchid);
		color: var(--night-deep);
		font-weight: 600;
	}

	.places > li {
		display: flex;
		gap: 1rem;
		align-items: center;
		justify-content: space-between;
		padding-block: 0.6rem;
		border-block-start: 1px solid rgb(239 231 216 / 0.14);
	}

	.seats {
		display: flex;
		flex: none;
		flex-wrap: wrap;
		gap: 0.4rem;
		justify-content: flex-end;
		max-inline-size: 11rem;
	}

	.seat {
		min-inline-size: 44px;
		min-block-size: 44px;
		border-radius: 0.8rem;
		font-variant-numeric: lining-nums;
	}

	.seat[aria-disabled='true'] {
		border: 1px dashed var(--linen-soft);
		background: none;
		color: var(--linen-soft);
		cursor: default;
	}

	fieldset {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1.25rem;
		margin: 0;
		padding: 0.5rem 1rem;
		border: 1px solid rgb(239 231 216 / 0.25);
		border-radius: 1rem;
	}

	label,
	a {
		display: inline-flex;
		gap: 0.4rem;
		align-items: center;
		min-block-size: 44px;
	}

	p {
		margin-block: 0 1rem;
	}

	p:last-child {
		margin-block: 1rem 0;
	}
</style>
