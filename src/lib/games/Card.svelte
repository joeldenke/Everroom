<script lang="ts">
	// A card in Everroom's own deck, drawn in code. Only the look: whoever shows it says its name.
	import { suitOf } from './cards.js';
	import { isRed, SUIT_PATHS } from './suits.js';
	import { cardIndex } from './words.js';

	interface Props {
		/** Null shows the back. */
		card: number | null;
		small?: boolean;
	}
	let { card, small = false }: Props = $props();

	const suit = $derived(card === null ? null : suitOf(card));
</script>

<span class="card" class:small class:back={card === null} class:red={suit !== null && isRed(suit)} aria-hidden="true">
	{#if card !== null && suit}
		<span>{cardIndex(card)}</span>
		<svg viewBox="0 0 24 24" focusable="false"><path d={SUIT_PATHS[suit]} /></svg>
	{/if}
</span>

<style>
	.card {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: space-evenly;
		box-sizing: border-box;
		inline-size: 3rem;
		block-size: 4.25rem;
		border: 1px solid var(--wood);
		border-radius: 0.45rem;
		background: var(--linen);
		color: var(--night-deep);
		font-size: 1.4rem;
		font-weight: 700;
		font-variant-numeric: lining-nums;
		line-height: 1;
	}

	.red {
		color: #9a2a4d;
	}

	svg {
		inline-size: 1.4rem;
		block-size: 1.4rem;
		fill: currentColor;
	}

	.small {
		inline-size: 1.9rem;
		block-size: 2.6rem;
		border-radius: 0.3rem;
		font-size: 0.95rem;
	}

	.small svg {
		inline-size: 0.85rem;
		block-size: 0.85rem;
	}

	/* the back: moss green with an inner linen frame */
	.back {
		border-color: var(--linen-soft);
		background: var(--moss);
		box-shadow:
			inset 0 0 0 0.2rem var(--moss),
			inset 0 0 0 calc(0.2rem + 1px) var(--linen-soft);
	}
</style>
