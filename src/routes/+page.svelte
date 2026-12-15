<script lang="ts">
	import BuildingBanner from '#lib/BuildingBanner.svelte';
	import FoxHost from '#lib/fox/FoxHost.svelte';
	import { m } from '#lib/paraglide/messages.js';
</script>

<svelte:head>
	<title>{m.site_title()}</title>
	<meta name="description" content={m.site_tagline()} />
</svelte:head>

<BuildingBanner />

<h1>{m.site_title()}</h1>
<p>{m.site_tagline()}</p>
<p>{m.home_status()}</p>

<FoxHost />
