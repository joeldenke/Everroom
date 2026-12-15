<script lang="ts">
	import CafeScene from '#lib/CafeScene.svelte';
	import { m } from '#lib/paraglide/messages.js';
</script>

<svelte:head>
	<title>{m.site_title()}</title>
	<meta name="description" content={m.site_tagline()} />
</svelte:head>

<div class="home">
	<div class="window">
		<CafeScene label={m.home_scene_label()} />
	</div>

	<div class="words">
		<h1>{m.site_title()}</h1>
		<p class="line">{m.home_line()}</p>
		<p class="lead">{m.home_lead()}</p>
		<p>{m.site_tagline()}</p>
		<p class="status">
			<svg class="lamp" viewBox="0 0 16 20" aria-hidden="true">
				<path d="M8 0V5" />
				<path d="M3 11a5 5 0 0 1 10 0Z" />
				<circle cx="8" cy="14" r="3" />
			</svg>
			{m.home_status()}
		</p>
	</div>
</div>

<style>
	.home {
		display: grid;
		gap: 2rem;
		padding-block: 0.5rem 4rem;
	}

	/* The scene sits in an arched window: a round top, worn corners below and a thin wood frame. */
	.window {
		aspect-ratio: 400 / 460;
		inline-size: min(100%, 26rem);
		margin-inline: auto;
		overflow: hidden;
		border: 1.5px solid var(--ink);
		border-radius: 50% 50% var(--radius-worn) var(--radius-worn) / 43.5% 43.5% var(--radius-worn) var(--radius-worn);
		outline: 6px solid var(--wood);
		outline-offset: 4px;
		box-shadow: var(--shadow-lifted);
	}

	.words {
		max-inline-size: var(--measure);
		margin-inline: auto;
		text-align: center;
	}

	h1 {
		margin: 0;
		font-size: clamp(3.25rem, 12vw, 5.5rem);
		letter-spacing: -0.01em;
	}

	.line {
		margin: 0.25rem 0 1.5rem;
		font-family: var(--font-display);
		font-size: clamp(1.4rem, 5vw, 1.9rem);
		font-style: italic;
		font-weight: 500;
		color: var(--moss);
	}

	.lead {
		font-size: 1.125rem;
	}

	p {
		margin-block: 0 1rem;
	}

	.status {
		display: inline-flex;
		align-items: center;
		gap: 0.6rem;
		margin-block-start: 1rem;
		padding: 0.5rem 1rem;
		border: 1px solid var(--rule);
		border-radius: var(--radius-worn);
		color: var(--ink-soft);
		font-size: 0.95rem;
	}

	.lamp {
		inline-size: 0.8rem;
		block-size: 1rem;
		flex: none;
	}
	.lamp path {
		fill: var(--wood);
		stroke: var(--ink);
		stroke-width: 1;
	}
	.lamp circle {
		fill: var(--lamp);
		stroke: var(--ink);
		stroke-width: 1;
	}

	@media (min-width: 56rem) {
		.home {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
			align-items: center;
			gap: 4rem;
			padding-block: 2rem 5rem;
		}

		.window {
			inline-size: min(100%, 28rem);
		}

		.words {
			text-align: start;
			margin-inline: 0;
		}
	}
</style>
