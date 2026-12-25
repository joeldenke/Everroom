<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { LandmarkId } from '#lib/world/townplan.js';
	import World from '#lib/world/World.svelte';

	// out through the door: onto the square, on the café's steps
	const out = (goTo?: LandmarkId): void => {
		void goto(resolve(localizeHref('/town') as '/town'), { state: { cameFrom: 'cafe', goTo } });
	};
</script>

<svelte:head>
	<title>{m.cafe_page_title()}</title>
	<meta name="description" content={m.cafe_description()} />
</svelte:head>

<World place="cafe" ondoor={out} />
