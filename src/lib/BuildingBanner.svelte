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
	.band {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		background: #4f6b45;
		color: #efe7d8;
		padding-inline-end: 0.5rem;
	}

	.track {
		flex: 1;
		display: flex;
		overflow: hidden;
		mask-image: linear-gradient(to right, transparent, #000 1.5rem, #000 calc(100% - 1.5rem), transparent);
	}

	ul {
		display: flex;
		flex-shrink: 0;
		margin: 0;
		padding: 0;
		list-style: none;
		animation: drift 40s linear infinite;
	}

	li {
		padding: 0.6rem 1.25rem;
		white-space: nowrap;
	}

	li::after {
		content: '';
		display: inline-block;
		inline-size: 0.4rem;
		block-size: 0.4rem;
		margin-inline-start: 2.5rem;
		vertical-align: middle;
		border-radius: 50%;
		background: #f2c46d;
	}

	.paused ul {
		animation-play-state: paused;
	}

	button {
		font: inherit;
		font-size: 0.875rem;
		min-block-size: 44px;
		min-inline-size: 44px;
		padding: 0.25rem 0.75rem;
		border-radius: 999px;
		border: 1px solid #efe7d8;
		background: transparent;
		color: inherit;
		cursor: pointer;
	}

	button:focus-visible {
		outline: 3px solid #f2c46d;
		outline-offset: 2px;
	}

	@keyframes drift {
		to {
			transform: translateX(-100%);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		ul {
			animation: none;
		}

		ul[aria-hidden='true'],
		button {
			display: none;
		}

		.track {
			flex-wrap: wrap;
		}
	}
</style>
