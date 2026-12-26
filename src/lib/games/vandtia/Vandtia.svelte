<script lang="ts">
	import { m } from '../../paraglide/messages.js';
	import { rankOf } from '../cards.js';
	import Card from '../Card.svelte';
	import { cardName, upperFirst, yourTurn } from '../words.js';
	import type { fits as Fits, VandtiaMove, VandtiaView } from './rules.js';

	interface Props {
		view: VandtiaView;
		/** The rule for what goes on the pile, handed in: the rules are loaded with the room already, not again with this. */
		fits: typeof Fits;
		/** Laid over the 3D picture, where the table's cards lie on the table: here they are only words. */
		over: boolean;
		/** The guest's own number; a watcher's is not among the players. */
		me: number;
		nameOf: (id: number) => string;
		/** Whether a player's connection is there. */
		isHere: (id: number) => boolean;
		onmove: (move: VandtiaMove) => void;
	}
	let { view, fits, over, me, nameOf, isHere, onmove }: Props = $props();

	const mine = $derived(view.players.find((p) => p.id === me));
	const others = $derived.by(() => {
		// from the guest's left round the table
		const at = view.players.findIndex((p) => p.id === me);
		return [...view.players.slice(at + 1), ...view.players.slice(0, Math.max(at, 0))];
	});
	const hand = $derived(view.hand ?? []);
	const up = $derived(mine?.up ?? []);
	const top = $derived(view.pile.at(-1));
	const swapping = $derived(view.phase === 'swap' && mine?.ready === false);
	const myTurn = $derived(view.phase === 'play' && view.turn === me);
	const open = $derived(hand.length > 0 ? hand : up);
	const blind = $derived(myTurn && open.length === 0);
	const stuck = $derived(myTurn && open.length > 0 && !open.some((c) => fits(c, top)));
	const isOut = (p: { hand: number; up: readonly number[]; down: number }): boolean =>
		p.hand + p.up.length + p.down === 0;

	let picked: readonly number[] = $state.raw([]);
	/** What is still there to lay: cards that have been laid or swapped away are no longer chosen. */
	const chosen = $derived(picked.filter((c) => (swapping ? [...hand, ...up] : open).includes(c)));
	const canPlay = $derived(myTurn && chosen.length > 0 && fits(chosen[0], top));

	/** Whether tapping a card does something now. */
	const usable = (card: number, from: readonly number[]): boolean =>
		swapping || (myTurn && from === open && fits(card, top));

	function pick(card: number, from: readonly number[]): void {
		if (!usable(card, from)) return;
		if (chosen.includes(card)) picked = chosen.filter((c) => c !== card);
		else if (swapping) {
			const other = chosen.find((c) => !from.includes(c));
			if (other === undefined) picked = [card];
			else {
				picked = [];
				onmove(from === hand ? { do: 'swap', hand: card, up: other } : { do: 'swap', hand: other, up: card });
			}
		} else picked = [...chosen.filter((c) => rankOf(c) === rankOf(card)), card];
	}

	function play(): void {
		if (!canPlay) return;
		onmove({ do: 'play', cards: chosen });
		picked = [];
	}

	const status = $derived.by(() => {
		if (!mine) return view.turn === null ? '' : m.vandtia_turn({ guest: nameOf(view.turn) });
		if (view.phase === 'swap') return mine.ready ? m.vandtia_ready_wait() : m.vandtia_swap();
		if (blind) return m.vandtia_your_turn_blind();
		if (stuck) return m.vandtia_your_turn_stuck();
		if (myTurn) return yourTurn();
		if (isOut(mine)) return m.vandtia_you_out();
		return view.turn === null ? '' : m.vandtia_turn({ guest: nameOf(view.turn) });
	});
</script>

{#snippet choice(card: number, from: readonly number[])}
	<button
		type="button"
		class="pick"
		class:chosen={chosen.includes(card)}
		aria-pressed={chosen.includes(card)}
		aria-disabled={!usable(card, from)}
		aria-label={upperFirst(cardName(card))}
		onclick={() => {
			pick(card, from);
		}}
	>
		<Card {card} />
	</button>
{/snippet}

<div class="game" class:over>
	<ul class="others" aria-label={m.vandtia_others()}>
		{#each others as p (p.id)}
			<li class:turn={view.turn === p.id}>
				<span class="name">{nameOf(p.id)}</span>
				<span class="soft">
					{#if !isHere(p.id)}
						{m.game_away()}
					{:else if view.phase !== 'swap' && isOut(p)}
						{m.vandtia_player_out()}
					{:else if view.phase === 'swap' && p.ready}
						{m.vandtia_player_ready()}
					{:else}
						{m.vandtia_player_cards({ hand: String(p.hand), down: String(p.down) })}
					{/if}
				</span>
				{#if p.up.length > 0}
					<ul class="row" class:hidden={over} aria-label={m.vandtia_up()}>
						{#each p.up as card (card)}
							<li><Card {card} small /><span class="hidden">{cardName(card)}</span></li>
						{/each}
					</ul>
				{/if}
			</li>
		{/each}
	</ul>

	<div class="middle">
		<div>
			{#if view.stock > 0 && !over}<Card card={null} />{/if}
			<p>{m.vandtia_stock({ count: String(view.stock) })}</p>
		</div>
		<div>
			{#if top !== undefined}
				{#if !over}
					<div class="pile">
						{#each view.pile as card (card)}<Card {card} />{/each}
					</div>
				{/if}
				<p>{m.vandtia_pile({ count: String(view.piled), card: cardName(top) })}</p>
			{:else}
				{#if !over}<div class="empty"></div>{/if}
				<p>{m.vandtia_pile_empty()}</p>
			{/if}
		</div>
	</div>

	<p class="status" class:mine={myTurn || swapping}>{status}</p>

	{#if mine}
		{#if hand.length > 0}
			<!-- After a minute on the guest's turn the hand glows gently; the key starts the minute anew each turn. -->
			{#key view.turn}
				<ul class="row hand" class:waiting={myTurn} aria-label={m.vandtia_my_hand()}>
					{#each hand as card (card)}<li>{@render choice(card, hand)}</li>{/each}
				</ul>
			{/key}
		{/if}
		<div class="actions">
			{#if swapping}
				<button
					type="button"
					class="main"
					onclick={() => {
						picked = [];
						onmove({ do: 'ready' });
					}}
				>
					{m.vandtia_ready()}
				</button>
			{:else if view.phase === 'play' && !isOut(mine)}
				<button type="button" class="main" aria-disabled={!canPlay} onclick={play}>{m.vandtia_play()}</button>
				{#if stuck}
					<button
						type="button"
						onclick={() => {
							onmove({ do: 'take' });
						}}
					>
						{m.vandtia_take()}
					</button>
					{#if view.stock > 0}
						<button
							type="button"
							onclick={() => {
								onmove({ do: 'chance' });
							}}
						>
							{m.vandtia_chance()}
						</button>
					{/if}
				{/if}
			{/if}
		</div>
		{#if over && !swapping && hand.length > 0 && up.length > 0}
			<!-- they lie on the table until the hand is empty -->
			<ul class="hidden" aria-label={m.vandtia_my_up()}>
				{#each up as card (card)}<li>{cardName(card)}</li>{/each}
			</ul>
		{:else if up.length > 0}
			<h3 id="my-up">{m.vandtia_my_up()}</h3>
			<ul class="row" aria-labelledby="my-up">
				{#each up as card (card)}<li>{@render choice(card, up)}</li>{/each}
			</ul>
			<p class="soft">{m.vandtia_my_down_count({ count: String(mine.down) })}</p>
		{:else if mine.down > 0}
			<h3 id="my-down">{m.vandtia_my_down()}</h3>
			<ul class="row" aria-labelledby="my-down">
				{#each { length: mine.down }, at (at)}
					<li>
						<button
							type="button"
							class="pick"
							aria-disabled={!blind}
							aria-label={m.vandtia_down_card({ number: String(at + 1) })}
							onclick={() => {
								if (blind) onmove({ do: 'blind', at });
							}}
						>
							<Card card={null} />
						</button>
					</li>
				{/each}
			</ul>
		{/if}
	{/if}
</div>

<style>
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	p {
		margin: 0;
	}

	h3 {
		margin-block: 0.75rem 0.35rem;
		font-size: 1rem;
	}

	.others {
		display: grid;
		gap: 0.35rem;
	}

	.others > li {
		display: grid;
		grid-template-columns: 1fr auto;
		align-items: center;
		padding: 0.35rem 0.6rem;
		border-inline-start: 3px solid transparent;
		border-radius: 0.4rem;
		background: var(--night-deep);
		line-height: 1.3;
	}

	.others > .turn {
		border-color: var(--lamp);
	}

	.others .row {
		grid-area: 1 / 2 / span 2;
		gap: 0.2rem;
	}

	.soft {
		color: var(--linen-soft);
		font-size: 0.95rem;
	}

	.hidden {
		position: absolute;
		inline-size: 1px;
		block-size: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}

	.middle {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1rem;
		margin-block: 0.75rem;
		text-align: center;
		font-size: 0.95rem;
		line-height: 1.35;
	}

	.middle > div {
		display: grid;
		gap: 0.35rem;
		align-content: end;
		justify-items: center;
	}

	.pile {
		display: flex;
	}

	.pile > :global(.card + .card) {
		margin-inline-start: -1.9rem;
	}

	.empty {
		box-sizing: border-box;
		inline-size: 3rem;
		block-size: 4.25rem;
		border: 1px dashed var(--linen-soft);
		border-radius: 0.45rem;
	}

	.status {
		margin-block-end: 0.5rem;
	}

	.mine {
		color: var(--lamp);
	}

	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
	}

	.row li {
		position: relative;
	}

	.hand {
		padding-block-start: 0.5rem;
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

	.main[aria-disabled='true'] {
		border-style: dashed;
		background: transparent;
		color: var(--linen-soft);
		cursor: default;
	}

	.pick {
		display: block;
		padding: 0;
		border: 0;
		border-radius: 0.45rem;
	}

	.pick[aria-disabled='true'] {
		cursor: default;
	}

	.pick[aria-disabled='true'] > :global(.card:not(.back)) {
		background: #b9b1a1;
	}

	.chosen {
		translate: 0 -0.5rem;
		box-shadow: 0 0 0 3px var(--lamp);
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-block-start: 0.6rem;
	}

	.over .others,
	.over .middle {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
		margin-block: 0.3rem;
	}

	.over .middle > div {
		display: block;
	}

	.over .others > li {
		display: flex;
		gap: 0.4rem;
		padding-block: 0.1rem;
	}

	.over .others > li,
	.over .middle p,
	.over .status,
	.over h3,
	.over .soft {
		background: rgb(15 24 19 / 0.8);
	}

	.over .others .soft {
		background: none;
	}

	.over .middle p,
	.over .status,
	.over h3,
	.over > .soft {
		inline-size: fit-content;
		padding: 0.1rem 0.6rem;
		border-radius: 0.6rem;
	}

	.over h3 {
		margin-block: 0.4rem 0.3rem;
		font-size: 0.95rem;
		font-weight: 400;
	}

	.over > .soft {
		margin-block-start: 0.3rem;
	}

	.over .status {
		margin-block-end: 0.2rem;
	}

	.over .actions button {
		background: var(--night);
	}

	.over .actions .main:not([aria-disabled='true']) {
		background: var(--moss);
	}

	@media (prefers-reduced-motion: no-preference) {
		.pick {
			transition: translate 0.15s ease-out;
		}

		.waiting {
			animation: glow 2.4s ease-in-out 60s infinite;
		}
	}

	@keyframes glow {
		50% {
			opacity: 0.7;
		}
	}
</style>
