<script lang="ts">
	// The rules on a card of their own. When a game begins it first asks whether the guest wants to see them.
	import { m } from '../paraglide/messages.js';
	import Rules from './Rules.svelte';

	interface Props {
		/** Asks first instead of showing them at once. */
		asks: boolean;
		onclose: () => void;
	}
	let { asks, onclose }: Props = $props();
	let wanted = $state(false);
	const shown = $derived(wanted || !asks);
</script>

<h2 id="rules-card">{shown ? m.vandtia_rules() : m.vandtia_ask()}</h2>
{#if shown}
	<Rules />
	<button type="button" class="main" onclick={onclose}>{asks ? m.vandtia_to_game() : m.guest_menu_close()}</button>
{:else}
	<p>{m.vandtia_ask_hint()}</p>
	<div>
		<button
			type="button"
			class="main"
			onclick={() => {
				wanted = true;
			}}
		>
			{m.vandtia_ask_yes()}
		</button>
		<button type="button" onclick={onclose}>{m.vandtia_ask_no()}</button>
	</div>
{/if}

<style>
	h2 {
		font-size: clamp(1.75rem, 6vw, 2.5rem);
	}

	div {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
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
