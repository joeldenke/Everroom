<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { opensInWorld } from '#lib/sandbox.js';
	import BuildingBanner from '#lib/BuildingBanner.svelte';
	import Clearing from '#lib/Clearing.svelte';
	import FoxHost from '#lib/fox/FoxHost.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';

	// The sandbox's own address skips the home page and steps straight into the world (ADR 0008).
	$effect(() => {
		if (__EVERROOM_WORLD__ && opensInWorld(location.hostname))
			void goto(resolve(localizeHref('/cafe') as '/cafe'), { replace: true });
	});
</script>

<svelte:head>
	<title>{m.site_title()}</title>
	<meta name="description" content={m.site_tagline()} />
</svelte:head>

<section class="door" aria-labelledby="title">
	<div class="words">
		<h1 id="title">{m.site_title()}</h1>
		<p class="lede">{m.site_tagline()}</p>
		{#if __EVERROOM_WORLD__}
			<!-- The page's one orchid accent: the way into the world, in the sandbox only for now (ADR 0008). -->
			<a class="step-inside" href={resolve(localizeHref('/cafe') as '/cafe')}>{m.home_step_inside()}</a>
		{/if}
	</div>

	<!-- The mark, at the size of a door: a moss arch with the room inside, a wooden threshold below. -->
	<div class="arch">
		<div class="room"><FoxHost /></div>
	</div>
	<div class="threshold" aria-hidden="true"></div>
</section>

<Clearing />

<BuildingBanner />

<section class="idea" aria-labelledby="idea">
	<h2 id="idea">{m.idea_heading()}</h2>
	<p>{m.idea_body()}</p>
	<p class="status">{m.home_status()}</p>
</section>

<style>
	.door {
		display: grid;
		gap: 1.75rem;
		padding-block: 1.5rem 0;
	}

	h1 {
		font-size: clamp(3.5rem, 16vw, 6rem);
		color: var(--linen);
	}

	.lede {
		margin: 0.75rem 0 0;
		max-inline-size: 30ch;
		font-size: clamp(1.125rem, 2.4vw, 1.3rem);
		line-height: 1.5;
		color: var(--linen-soft);
	}

	.step-inside {
		display: inline-flex;
		align-items: center;
		min-block-size: 44px;
		margin-block-start: 1.25rem;
		padding: 0.6rem 1.4rem;
		border-radius: 999px;
		background: var(--orchid);
		color: var(--night-deep);
		font-weight: 600;
		text-decoration: none;
	}

	.step-inside:hover {
		background: var(--linen);
	}

	.arch {
		padding: 0.6rem 0.6rem 0;
		border-radius: 50vmin 50vmin 0 0 / 40vmin 40vmin 0 0;
		background: var(--moss);
		box-shadow: 0 2.5rem 4rem -1.5rem rgb(242 196 109 / 0.18);
	}

	.room {
		block-size: min(72svh, 40rem);
		border-radius: inherit;
		overflow: hidden;
		background: var(--night-deep);
	}

	.threshold {
		block-size: 0.75rem;
		margin-inline: -0.75rem;
		border-radius: 0.375rem;
		background: var(--wood);
	}

	.idea {
		max-inline-size: 36rem;
		padding-block: 3.5rem 5rem;
	}

	h2 {
		font-size: clamp(2.25rem, 8vw, 3.5rem);
		color: var(--lamp);
	}

	.idea p {
		margin: 1rem 0 0;
		max-inline-size: 60ch;
	}

	.status {
		font-style: italic;
		color: var(--moss-night);
	}

	@media (min-width: 52rem) {
		.door {
			grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
			grid-template-rows: 1fr auto;
			column-gap: clamp(2rem, 5vw, 4rem);
			row-gap: 0;
			align-items: center;
			padding-block-start: 3rem;
		}

		.arch {
			grid-column: 2;
			grid-row: 1;
		}

		.threshold {
			grid-column: 1 / -1;
			grid-row: 2;
			margin-inline: 0;
		}
	}
</style>
