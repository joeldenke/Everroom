<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { m } from '#lib/paraglide/messages.js';

	// The renderer for the café in the clearing (scripts/render-clearing.mjs): ?view=wide|tall&w=&h=.
	const params = page.url.searchParams;
	const view = params.get('view') === 'tall' ? 'tall' : 'wide';
	const size = (key: string, fallback: number): number => {
		const n = Number(params.get(key));
		return Number.isInteger(n) && n > 0 && n <= 4096 ? n : fallback;
	};
	const width = size('w', view === 'tall' ? 600 : 960);
	const height = size('h', view === 'tall' ? 800 : 540);

	let canvas: HTMLCanvasElement | undefined = $state();

	onMount(() => {
		if (!canvas) return;
		const target = canvas;
		void import('#lib/world/clearing/render.js').then(async ({ renderClearing }) => {
			await renderClearing(target, { width, height, view });
			document.body.dataset.ready = '1';
		});
	});
</script>

<svelte:head>
	<title>{m.site_title()}</title>
</svelte:head>

<canvas bind:this={canvas} {width} {height}></canvas>
