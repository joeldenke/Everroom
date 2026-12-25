<script lang="ts">
	// How the game stands, over the picture of the board: words only, nothing to press.
	import { ROUNDS } from '../games/shuffleboard/rules.js';
	import { m } from '../paraglide/messages.js';
	import type { Company } from './company.svelte.js';
	import type { Match } from './match.svelte.js';
	import { SIDE } from './words.js';

	interface Props {
		company: Company;
		match: Match;
		/** Whether the board is in view, to shoot in with a drag; otherwise the action sheet has sliders. */
		pictured?: boolean;
	}
	let { company, match, pictured = false }: Props = $props();

	const table = $derived(match.table);
	const mine = $derived(
		'players' in table ? table.state.sides.findIndex((s) => s.includes(table.players.indexOf(match.you))) : -1,
	);
	const says = $derived.by(() => {
		switch (table.phase) {
			case 'open':
				return pictured ? m.board_practice() : m.board_practice_sliders();
			case 'proposed': {
				const count = String(table.joined.length);
				return table.joined.length < 2 ? m.board_waiting({ count }) : m.board_ready({ count });
			}
			case 'playing':
				if (match.gliding || match.turn === null) return m.board_round(round);
				return match.turn === match.you
					? pictured
						? m.board_your_turn_how()
						: m.board_your_turn()
					: m.board_turn({ guest: company.who(match.turn) });
			case 'over':
				return company.result(table);
		}
	});
	const round = $derived({
		round: String('state' in table ? table.state.round : 1),
		rounds: String(ROUNDS),
	});
</script>

<!-- The live region and the action sheet say the same to screen readers. -->
<div class="score" aria-hidden="true">
	{#if 'state' in table}
		<ul>
			{#each table.state.points as points, i (i)}
				{#if table.state.sides[i].length > 0}
					<li class:mine={i === mine} class:turn={table.state.turn === i}>
						<span class="puck side-{i}"></span>{SIDE[i]()} <b>{points}</b>
					</li>
				{/if}
			{/each}
			{#if table.phase === 'playing'}
				<li class="round">{m.board_round(round)}</li>
			{/if}
		</ul>
	{/if}
	<p>{says}</p>
</div>

<style>
	.score {
		inline-size: fit-content;
		padding: 0.5rem 0.9rem;
		border-radius: 1rem;
		background: rgb(15 24 19 / 0.82);
		color: var(--linen);
		line-height: 1.35;
		pointer-events: none;
	}

	p {
		margin: 0;
	}

	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.1rem 1rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		display: inline-flex;
		gap: 0.4rem;
		align-items: center;
	}

	b {
		font-variant-numeric: lining-nums tabular-nums;
	}

	.mine {
		text-decoration: underline;
		text-decoration-color: var(--lamplight);
		text-decoration-thickness: 2px;
		text-underline-offset: 0.25em;
	}

	.round {
		color: var(--linen-soft);
	}

	.puck {
		inline-size: 0.9rem;
		block-size: 0.9rem;
		border: 2px solid var(--linen);
		border-radius: 50%;
		box-sizing: border-box;
	}

	/* the pucks' own colours, as in the hall (world/hall/board.ts) */
	.side-0 {
		background: #b3261e;
	}

	.side-1 {
		background: #f3ead6;
		border-color: #b98a66;
	}

	.side-2 {
		background: #2b6ca8;
	}
</style>
