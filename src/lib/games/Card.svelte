<script lang="ts">
	// A card in Everroom's own deck, drawn in code. Only the look: whoever shows it says its name.
	import { suitOf } from './cards.js';
	import { cardIndex } from './words.js';

	interface Props {
		/** Null shows the back. */
		card: number | null;
		small?: boolean;
	}
	let { card, small = false }: Props = $props();

	const PATHS = {
		hearts: 'M12 21C5 15.5 2.5 12 2.5 8.3A5 5 0 0 1 12 6.2a5 5 0 0 1 9.5 2.1C21.5 12 19 15.5 12 21Z',
		diamonds: 'M12 2 20 12 12 22 4 12Z',
		spades: 'M12 2C6 8 3 10.7 3 14a4.4 4.4 0 0 0 7.8 2.700L9 22h6l-1.8-5.300A4.4 4.4 0 0 0 21 14C21 10.7 18 8 12 2Z',
		clubs: 'M12 2a4.5 4.5 0 0 0-3.9 6.700A4.5 4.5 0 1 0 10.9 15.500L9 22h6l-1.9-6.500A4.5 4.5 0 1 0 15.9 8.7 4.5 4.5 0 0 0 12 2Z',
	} as const;
	const suit = $derived(card === null ? null : suitOf(card));
</script>

<span
	class="card"
	class:small
	class:back={card === null}
	class:red={suit === 'hearts' || suit === 'diamonds'}
	aria-hidden="true"
>
	{#if card !== null && suit}
		<span>{cardIndex(card)}</span>
		<svg viewBox="0 0 24 24" focusable="false"><path d={PATHS[suit]} /></svg>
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
