<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import World from '#lib/world/World.svelte';

	// in through the café's door
	const enter = (): void => {
		void goto(resolve(localizeHref('/cafe') as '/cafe'));
	};
</script>

<svelte:head>
	<title>{m.town_page_title()}</title>
	<meta name="description" content={m.town_description()} />
</svelte:head>

<World place="town" ondoor={enter} />
