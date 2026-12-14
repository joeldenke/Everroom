<script lang="ts">
	import { resolve } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';
</script>

<svelte:head>
	<title>{m.error_title()} – {m.site_title()}</title>
</svelte:head>

<h1>{m.error_title()}</h1>
<p><a href={resolve('/')}>{m.error_home()}</a></p>
