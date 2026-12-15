<script lang="ts">
	import { page } from '$app/state';
	import { asset } from '$app/paths';
	import LanguageSwitch from '#lib/LanguageSwitch.svelte';
	import { baseLocale, locales, localizeHref } from '#lib/paraglide/runtime.js';
	import { canonicalUrl } from '#lib/site.js';
	import '@fontsource/cormorant-garamond/latin-600.css';
	import '@fontsource-variable/literata/opsz.css';
	import '@fontsource-variable/literata/opsz-italic.css';
	import '#lib/theme.css';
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

	header {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 1rem;
		max-inline-size: var(--measure-wide);
		margin-inline: auto;
		padding-inline: var(--gutter);
	}

	main {
		max-inline-size: var(--measure-wide);
		margin-inline: auto;
		padding-inline: var(--gutter);
	}
</style>
