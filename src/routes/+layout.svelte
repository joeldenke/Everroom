<script lang="ts">
	import { page } from '$app/state';
	import { asset } from '$app/paths';
	import LanguageSwitch from '#lib/LanguageSwitch.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={asset('favicon.svg')} type="image/svg+xml" />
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
