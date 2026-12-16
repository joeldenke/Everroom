<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import World from '#lib/world/World.svelte';

	// out through the door: onto the square, on the café's steps
	const out = (): void => {
		void goto(resolve(localizeHref('/town') as '/town'), { state: { fromCafe: true } });
	};
</script>

<svelte:head>
	<title>{m.cafe_page_title()}</title>
	<meta name="description" content={m.cafe_description()} />
</svelte:head>

<World place="cafe" ondoor={out} />

<p class="leave"><a href={resolve(localizeHref('/') as '/')}>{m.world_leave()}</a></p>

<style>
	.leave {
		padding-block: 2rem 4rem;
	}

	a {
		display: inline-flex;
		align-items: center;
		min-block-size: 44px;
		color: var(--linen);
	}
</style>
