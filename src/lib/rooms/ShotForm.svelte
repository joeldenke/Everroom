<script lang="ts">
	// The same shot as in the picture, with sliders and words: for the keyboard, screen readers and a browser without 3D.
	import { BOARD, MAX_DIR, MAX_POWER, worth } from '../games/shuffleboard/board.js';
	import { m } from '../paraglide/messages.js';
	import type { Match } from './match.svelte.js';
	import { SIDE } from './words.js';

	let { match, onshoot }: { match: Match; onshoot: () => void } = $props();

	const pucks = $derived.by(() => {
		const { table } = match;
		const all = 'state' in table && match.practice.length === 0 ? table.state.pucks : match.practice;
		return [...all].sort((a, b) => b.y - a.y);
	});
	const across = (n: number, zero: () => string): string =>
		n === 0 ? zero() : (n < 0 ? m.board_left : m.board_right)({ n: String(Math.abs(n)) });
	const texts = $derived({
		at: across(match.aim.at, m.board_middle),
		dir: across(match.aim.dir, m.board_straight),
		power: m.board_power({ n: String(Math.round(match.aim.power / 10)) }),
	});
</script>

{#snippet slider(id: 'at' | 'dir' | 'power', label: string, min: number, max: number, step: number)}
	<label>
		<span>{label}: {texts[id]}</span>
		<input
			type="range"
			{min}
			{max}
			{step}
			value={match.aim[id]}
			aria-valuetext={texts[id]}
			oninput={(e) => {
				match.take({ [id]: e.currentTarget.valueAsNumber });
			}}
		/>
	</label>
{/snippet}

{#if pucks.length > 0}
	<ul>
		{#each pucks as p, i (i)}
			<li>
				{m.board_puck({
					side: SIDE[p.side](),
					points: String(worth(p)),
					n: String(Math.round((BOARD.l - p.y) * 100)),
				})}
			</li>
		{/each}
	</ul>
{:else}
	<p>{m.board_empty()}</p>
{/if}
{@render slider('at', m.board_shot_at(), -100, 100, 5)}
{@render slider('dir', m.board_shot_dir(), -MAX_DIR, MAX_DIR, 2)}
{@render slider('power', m.board_shot_power(), 10, MAX_POWER, 10)}
{#if !match.ready}
	<p>{m.board_not_now()}</p>
{/if}
<button type="button" disabled={!match.ready} onclick={onshoot}>{m.board_shot_go()}</button>

<style>
	label {
		display: grid;
		gap: 0.25rem;
		margin-block-end: 0.75rem;
	}

	input {
		inline-size: 100%;
		min-block-size: 44px;
		margin: 0;
		accent-color: var(--orchid);
	}

	ul {
		margin: 0 0 1rem;
		padding-inline-start: 1.25rem;
	}

	p {
		margin-block: 0 1rem;
	}

	button {
		inline-size: 100%;
		min-block-size: 3.75rem;
		border: 0;
		border-radius: 1rem;
		background: var(--orchid);
		color: var(--night-deep);
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}

	button:disabled {
		background: rgb(239 231 216 / 0.1);
		color: var(--linen-soft);
		cursor: default;
	}
</style>
