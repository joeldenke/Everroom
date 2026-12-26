<script lang="ts">
	// The game at the guest's table: propose, join, play, one more? The same for every game (spec, *Games*); each game's
	// own cards or board load when it starts.
	import { m } from '../paraglide/messages.js';
	import { fits } from '../games/vandtia/rules.js';
	import type { Company } from './company.svelte.js';
	import type { VandtiaMove } from '../games/vandtia/rules.js';
	import { GAMES, QUIET_MS, type GameName } from './tables.js';
	import { GAME } from './words.js';

	interface Props {
		company: Company;
		/** Laid over the 3D picture: small, and only what is needed now. Proposing and the rules are in the action sheet. */
		over: boolean;
		/** Shows how the game is played. */
		onrules: () => void;
		/** What the guest may suggest from its seat; whoever only watches may not join either. */
		propose: { readonly game: GameName; readonly label: string } | null;
		/** Fetches the cards; from the page, like every game's view, so that they load apart from this. */
		loadCards: () => Promise<typeof import('../games/vandtia/Vandtia.svelte')>;
	}
	let { company, over, propose, loadCards, onrules }: Props = $props();

	const table = $derived(company.table);
	const me = $derived(company.me);
	const plays = $derived(table?.players.some((p) => p.id === me) ?? false);
	const limits = $derived(table && GAMES[table.game].players);
	const nameOf = (id: number): string => company.nameOf(id);
	const isHere = (id: number): boolean => table?.players.find((p) => p.id === id)?.here ?? false;

	let Vandtia: typeof import('../games/vandtia/Vandtia.svelte').default | undefined = $state.raw();
	$effect(() => {
		// tried again at the next move if the network fails
		if (table?.game === 'vandtia' && table.stage === 'playing' && !Vandtia)
			loadCards().then(
				(loaded) => {
					Vandtia = loaded.default;
				},
				() => undefined,
			);
	});

	/** Those who have kept the others waiting long enough to be asked to sit out. */
	let quiet: readonly number[] = $state.raw([]);
	$effect(() => {
		quiet = [];
		if (table?.stage !== 'playing' || !plays) return;
		const late = table.waiting.filter((id) => id !== me);
		const timer = setTimeout(
			() => {
				quiet = late;
			},
			Math.max(0, QUIET_MS - table.idle) + 500,
		);
		return () => {
			clearTimeout(timer);
		};
	});
</script>

<section aria-labelledby="game" class:over class:playing={table?.stage === 'playing'}>
	<h2 id="game">{table && GAME[table.game].name()}</h2>
	{#if company.line === 'back'}
		<p>{m.room_back()}</p>
	{/if}

	{#if table?.stage === 'proposed'}
		<p>
			{table.by === me ? GAME[table.game].proposedYou() : GAME[table.game].proposed({ guest: nameOf(table.by) })}
		</p>
		<h3 id="game-who">{m.game_who()}</h3>
		<ul aria-labelledby="game-who">
			{#each table.players as p (p.id)}<li>{nameOf(p.id)}</li>{/each}
		</ul>
		{#if limits && table.players.filter((p) => p.here).length < limits.min}
			<p class="soft">{m.game_needs()}</p>
		{:else if table.by !== me}
			<p class="soft">{m.game_wait_start({ guest: nameOf(table.by) })}</p>
		{/if}
		<div class="actions">
			{#if table.by === me && limits && table.players.filter((p) => p.here).length >= limits.min}
				<button
					type="button"
					class="main"
					onclick={() => {
						company.ask({ do: 'start' });
					}}
				>
					{m.game_start()}
				</button>
			{/if}
			{#if plays}
				<button
					type="button"
					onclick={() => {
						company.ask({ do: 'leave' });
					}}
				>
					{m.game_unjoin()}
				</button>
			{:else if propose && limits && table.players.length < limits.max}
				<button
					type="button"
					class="main"
					onclick={() => {
						company.ask({ do: 'join' });
					}}
				>
					{m.game_join()}
				</button>
			{:else if propose}
				<p class="soft">{m.game_full()}</p>
			{/if}
			{#if table.game === 'vandtia'}
				<button type="button" onclick={onrules}>{m.vandtia_rules_short()}</button>
			{/if}
		</div>
	{:else if table?.game === 'vandtia' && table.stage === 'playing' && table.view}
		{@const view = table.view}
		{#if !plays}<p class="soft">{m.game_watching()}</p>{/if}
		<!-- For the eye, next to the cards; the live region (Together) says the same. -->
		<p class="told" aria-hidden="true">{company.told}</p>
		{#if Vandtia}
			<Vandtia
				{view}
				{fits}
				{over}
				{me}
				{nameOf}
				{isHere}
				onmove={(move: VandtiaMove) => {
					company.ask({ do: 'move', move });
				}}
			/>
		{/if}
		{#if quiet.length > 0}
			<div class="actions">
				{#each quiet as id (id)}
					<button
						type="button"
						onclick={() => {
							company.ask({ do: 'sitOut', id });
						}}
					>
						{m.game_sit_out({ guest: nameOf(id) })}
					</button>
				{/each}
			</div>
		{/if}
	{:else if table?.outcome}
		{@const { order, last, points } = table.outcome}
		<h3>{m.game_over()}</h3>
		{#if last === null}
			<p>{m.game_over_left()}</p>
		{:else if points}
			<p>
				{m.airhockey_won({
					guest: nameOf(order[0]),
					score: m.airhockey_score({ a: String(points[0]), b: String(points[1]) }),
				})}
			</p>
		{:else}
			<p>{m.game_over_first({ guest: nameOf(order[0]) })}</p>
			<p>{last === me ? m.game_over_last_you() : m.game_over_last({ guest: nameOf(last) })}</p>
		{/if}
		{#if plays}
			<button
				type="button"
				class="main"
				onclick={() => {
					company.ask({ do: 'again' });
				}}
			>
				{m.game_again()}
			</button>
		{:else if propose}
			<button
				type="button"
				class="main"
				onclick={() => {
					company.ask({ do: 'propose', game: propose.game });
				}}
			>
				{propose.label}
			</button>
		{/if}
	{/if}
</section>

<style>
	h2 {
		margin-block-end: 0.5rem;
		font-size: clamp(1.75rem, 6vw, 2.5rem);
	}

	h3 {
		margin-block: 0.75rem 0.35rem;
		font-size: 1.15rem;
	}

	p {
		margin-block: 0 0.6rem;
	}

	ul {
		margin: 0 0 0.6rem;
		padding-inline-start: 1.2rem;
	}

	/* over the picture: a small card, or while playing just the cards themselves, with the world seen between them */
	.over:not(.playing) {
		padding: 0.6rem 0.75rem;
		border-radius: 1rem;
		background: rgb(15 24 19 / 0.85);
	}

	.over h2 {
		position: absolute;
		inline-size: 1px;
		block-size: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}

	.over h3:first-of-type {
		margin-block-start: 0;
	}

	.over .told {
		inline-size: fit-content;
		min-block-size: 0;
		margin-block-end: 0.4rem;
		padding: 0.2rem 0.6rem;
		border-radius: 0.6rem;
		background: rgb(15 24 19 / 0.8);
		color: var(--linen);
	}

	.over .told:empty {
		display: none;
	}

	.over.playing button {
		background: var(--night);
	}

	.soft {
		color: var(--linen-soft);
	}

	/* two lines kept free, so the cards do not jump when something is told */
	.told {
		min-block-size: 2.8em;
		color: var(--linen-soft);
		font-size: 0.95rem;
		line-height: 1.4;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-block-start: 0.6rem;
	}

	button {
		min-block-size: 44px;
		padding: 0.5rem 1rem;
		border: 1px solid var(--linen-soft);
		border-radius: 0.5rem;
		background: transparent;
		color: var(--linen);
		font: inherit;
		cursor: pointer;
	}

	.main {
		border-color: var(--moss-night);
		background: var(--moss);
	}
</style>
