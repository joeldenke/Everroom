<script lang="ts">
	import { resolve } from '$app/paths';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import Cafe from '#lib/world/Cafe.svelte';
</script>

<svelte:head>
	<title>{m.cafe_page_title()}</title>
	<meta name="description" content={m.cafe_description()} />
</svelte:head>

<Cafe />

<p class="leave"><a href={resolve(localizeHref('/') as '/')}>{m.cafe_leave()}</a></p>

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
