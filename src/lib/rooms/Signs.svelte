<script lang="ts">
	import { m } from '../paraglide/messages.js';
	import { GESTURES, PHRASES, type Sign } from './protocol.js';
	import SignIcon from './SignIcon.svelte';
	import { GESTURE, PHRASE } from './words.js';

	interface Props {
		/** Whether the guest sits at a table, where kind phrases can be said. */
		table: boolean;
		/** Whether the guest has a cup to raise. */
		cup: boolean;
		/** The short pause between two signs. */
		paused: boolean;
		onsign: (sign: Sign) => void;
	}
	let { table, cup, paused, onsign }: Props = $props();
</script>

<ul class="gestures" aria-label={m.sign_heading()}>
	{#each GESTURES.filter((g) => cup || g !== 'raise') as gesture (gesture)}
		<li>
			<button
				type="button"
				aria-disabled={paused}
				onclick={() => {
					onsign(gesture);
				}}
			>
				<SignIcon sign={gesture} />
				{GESTURE[gesture]()}
			</button>
		</li>
	{/each}
</ul>
{#if table}
	<ul class="phrases" aria-label={m.phrase_heading()}>
		{#each PHRASES as phrase (phrase)}
			<li>
				<button
					type="button"
					aria-disabled={paused}
					onclick={() => {
						onsign(phrase);
					}}
				>
					{PHRASE[phrase]()}
				</button>
			</li>
		{/each}
	</ul>
{/if}

<style>
	ul {
		margin: 0 0 1rem;
		padding: 0;
		list-style: none;
	}

	.gestures {
		display: grid;
		grid-auto-columns: 1fr;
		grid-auto-flow: column;
	}

	.phrases {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	button {
		min-block-size: 44px;
		border: 0;
		background: none;
		color: var(--linen);
		font: inherit;
		cursor: pointer;
	}

	.gestures button {
		display: grid;
		gap: 0.3rem;
		justify-items: center;
		inline-size: 100%;
		padding: 0;
		font-size: 0.78rem;
	}

	.gestures button :global(svg) {
		padding: 0.75rem;
		border-radius: 50%;
		background: rgb(239 231 216 / 0.1);
	}

	.gestures button:hover :global(svg) {
		background: rgb(239 231 216 / 0.17);
	}

	.phrases button {
		padding: 0.35rem 0.9rem;
		border-radius: 999px;
		background: rgb(239 231 216 / 0.1);
	}

	button[aria-disabled='true'] {
		color: var(--linen-soft);
		cursor: default;
	}
</style>
