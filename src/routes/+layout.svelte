<script lang="ts">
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
	<LanguageSwitch pathname={page.url.pathname} />
</header>

<main>
	{@render children()}
</main>

<style>
	:global(#app) {
		display: contents;
	}

	:global(body) {
		margin: 0;
		font-family: system-ui, sans-serif;
		line-height: 1.5;
	}

	header,
	main {
		max-inline-size: 40rem;
		margin-inline: auto;
		padding-inline: 1rem;
	}
</style>
