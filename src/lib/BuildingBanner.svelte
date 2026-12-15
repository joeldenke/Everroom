<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';

	let paused = $state(false);
	const lines = $derived([m.banner_building(), m.banner_lamp(), m.banner_chair(), m.banner_soon()]);
</script>

<!-- A slow band that says Everroom is being built; it can be paused (WCAG 2.2.2) and stands still under reduced motion. -->
<aside class="band" class:paused aria-label={m.banner_label()}>
	<div class="track">
		<ul>
			{#each lines as line (line)}
				<li>{line}</li>
			{/each}
		</ul>
		<ul aria-hidden="true">
			{#each lines as line (line)}
				<li>{line}</li>
			{/each}
		</ul>
	</div>
	<button type="button" aria-pressed={paused} onclick={() => (paused = !paused)}>
		{paused ? m.banner_play() : m.banner_pause()}
	</button>
</aside>

<style>
	/* A painted sign across the café wall: full width, between the door and the words. */
	.band {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		margin-inline: calc(50% - 50vw);
		padding-inline-end: var(--gutter);
		border-block: 1px solid rgb(185 138 102 / 0.45);
		background: var(--night-deep);
		color: var(--linen);
	}

	.track {
		flex: 1;
		display: flex;
		overflow: hidden;
		mask-image: linear-gradient(to right, transparent, #000 2rem, #000 calc(100% - 2rem), transparent);
	}

	ul {
		display: flex;
		flex-shrink: 0;
		margin: 0;
		padding: 0;
		list-style: none;
		animation: drift 48s linear infinite;
	}

	li {
		display: flex;
		align-items: center;
		padding: 0.85rem 0 0.85rem 2.25rem;
		font-family: var(--font-display);
		font-size: 1.375rem;
		font-style: italic;
		white-space: nowrap;
	}

	li::after {
		content: '';
		inline-size: 0.35rem;
		block-size: 0.35rem;
		margin-inline-start: 2.25rem;
		border-radius: 50%;
		background: var(--lamp);
		box-shadow: 0 0 0.6rem 0.1rem rgb(242 196 109 / 0.5);
	}

	.paused ul {
		animation-play-state: paused;
	}

	button {
		flex-shrink: 0;
		font: inherit;
		font-size: 0.875rem;
		min-block-size: 44px;
		min-inline-size: 44px;
		padding: 0.25rem 1rem;
		border-radius: 999px;
		border: 1px solid rgb(239 231 216 / 0.5);
		background: transparent;
		color: var(--linen);
		cursor: pointer;
		transition:
			border-color 160ms ease-out,
			background-color 160ms ease-out;
	}

	button:hover {
		border-color: var(--lamp);
	}

	button:active {
		background: rgb(242 196 109 / 0.12);
	}

	@keyframes drift {
		to {
			transform: translateX(-100%);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		ul {
			animation: none;
			flex-wrap: wrap;
			flex-shrink: 1;
		}

		ul[aria-hidden='true'],
		button {
			display: none;
		}
	}
</style>
