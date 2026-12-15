<script lang="ts">
	import '#lib/styles/global.css';
	import { page } from '$app/state';
	import { asset } from '$app/paths';
	import LanguageSwitch from '#lib/LanguageSwitch.svelte';
	import { baseLocale, locales, localizeHref } from '#lib/paraglide/runtime.js';
	import { canonicalUrl } from '#lib/site.js';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={asset('favicon.svg')} type="image/svg+xml" />
	<link rel="canonical" href={canonicalUrl(page.url.pathname)} />
	{#each locales as locale (locale)}
		<link rel="alternate" hreflang={locale} href={canonicalUrl(localizeHref(page.url.pathname, { locale }))} />
	{/each}
	<link
		rel="alternate"
		hreflang="x-default"
		href={canonicalUrl(localizeHref(page.url.pathname, { locale: baseLocale }))}
	/>
</svelte:head>

<header>
	<svg class="mark" viewBox="0 0 120 120" aria-hidden="true">
		<path class="arch" d="M20 112V56a40 40 0 0 1 80 0V112Z" />
		<path class="light" d="M36 112V60a24 24 0 0 1 48 0V112Z" />
		<g class="bloom" transform="translate(60 76)">
			<ellipse rx="14" ry="6" transform="rotate(-30)" />
			<ellipse rx="14" ry="6" transform="rotate(30)" />
			<ellipse rx="6" ry="12" cy="-7" />
		</g>
	</svg>
	<LanguageSwitch pathname={page.url.pathname} />
</header>

<main>
	{@render children()}
</main>

<style>
	:global(#app) {
		display: contents;
	}

	header,
	main {
		max-inline-size: 70rem;
		margin-inline: auto;
		padding-inline: 1.25rem;
	}

	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding-block: 0.75rem;
	}

	.mark {
		inline-size: 2rem;
		block-size: 2rem;
	}
	.arch {
		fill: var(--moss);
		stroke: var(--ink);
		stroke-width: 3;
	}
	.light {
		fill: var(--lamp);
	}
	.bloom {
		fill: var(--orchid);
	}
</style>
