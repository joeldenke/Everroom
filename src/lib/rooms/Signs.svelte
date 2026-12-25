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

<ul aria-label={m.sign_heading()}>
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
	<ul aria-label={m.phrase_heading()}>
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
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	ul + ul {
		margin-block-start: 0.5rem;
	}

	button {
		display: inline-flex;
		gap: 0.4rem;
		align-items: center;
		min-block-size: 44px;
		min-inline-size: 44px;
		padding: 0.35rem 0.8rem;
		border: 1px solid var(--linen-soft);
		border-radius: 999px;
		background: var(--night);
		color: var(--linen);
		font: inherit;
		cursor: pointer;
	}

	button[aria-disabled='true'] {
		border-style: dashed;
		cursor: default;
	}
</style>
