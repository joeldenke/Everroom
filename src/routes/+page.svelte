<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
</script>

<svelte:head>
	<title>{m.site_title()}</title>
	<meta name="description" content={m.site_tagline()} />
</svelte:head>

<h1>{m.site_title()}</h1>
<p>{m.site_tagline()}</p>
<p>{m.home_status()}</p>
