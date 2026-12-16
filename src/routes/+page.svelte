<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { opensInWorld } from '#lib/sandbox.js';
	import BuildingBanner from '#lib/BuildingBanner.svelte';
	import Clearing from '#lib/Clearing.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';

	// The sandbox's own address skips the home page and steps straight into the world (ADR 0008).
	$effect(() => {
		if (__EVERROOM_WORLD__ && opensInWorld(location.hostname))
			void goto(resolve(localizeHref('/town') as '/town'), { replace: true });
	});
</script>

<svelte:head>
	<title>{m.site_title()}</title>
	<meta name="description" content={m.site_tagline()} />
</svelte:head>

<section class="hero" aria-labelledby="title">
	<Clearing />
	<div class="words">
		<h1 id="title">{m.site_title()}</h1>
		{#if __EVERROOM_WORLD__}
			<!-- The page's one orchid accent: the way into the world, in the sandbox only for now (ADR 0008). -->
			<a class="step-inside" href={resolve(localizeHref('/town') as '/town')}>{m.home_step_inside()}</a>
		{/if}
	</div>
</section>

<p class="lede">{m.site_tagline()}</p>

<BuildingBanner />

<section class="idea" aria-labelledby="idea">
	<h2 id="idea">{m.idea_heading()}</h2>
	<p>{m.idea_body()}</p>
	<p class="status">{m.home_status()}</p>
</section>

<style>
	/* The picture runs edge to edge; the words lie over its calm sky, on a soft night shade for contrast. */
	.hero {
		position: relative;
		margin-inline: calc(-1 * var(--gutter));
	}

	.hero::after {
		position: absolute;
		inset: 0 0 auto;
		block-size: 55%;
		background: linear-gradient(rgb(15 24 19 / 0.82), rgb(15 24 19 / 0.45) 55%, rgb(15 24 19 / 0));
		content: '';
		pointer-events: none;
	}

	.words {
		position: absolute;
		inset: 0 0 auto;
		z-index: 1;
		padding: clamp(1rem, 4vw, 2.5rem) var(--gutter);
	}

	h1 {
		font-size: clamp(3.25rem, 14vw, 6rem);
		text-shadow: 0 0.1em 0.6em rgb(15 24 19 / 0.6);
		color: var(--linen);
	}

	.lede {
		margin: 1.5rem 0 0;
		max-inline-size: 30ch;
		font-size: clamp(1.125rem, 2.4vw, 1.3rem);
		line-height: 1.5;
		color: var(--linen-soft);
	}

	.step-inside {
		display: inline-flex;
		margin-inline-start: 0.1rem;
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
</style>
