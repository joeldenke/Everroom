<script lang="ts">
	import { asset } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';

	// The café in the clearing, drawn in code with the world's light and rendered once to images
	// (npm run render:clearing, ADR 0007): a tall framing for phones, a wide one from 700 px.
	// asset() only takes files that exist in static/, so a missing render is a type error.
	const wide960 = asset('clearing/clearing-wide-960.webp');
	const wide1600 = asset('clearing/clearing-wide-1600.webp');
	const tall600 = asset('clearing/clearing-tall-600.webp');
	const tall900 = asset('clearing/clearing-tall-900.webp');
</script>

<figure class="clearing">
	<picture>
		<source
			media="(min-width: 700px)"
			type="image/webp"
			srcset="{wide960} 960w, {wide1600} 1600w"
			sizes="min(100vw, 68rem)"
			width="1600"
			height="900"
		/>
		<img
			src={tall600}
			srcset="{tall600} 600w, {tall900} 900w"
			sizes="100vw"
			width="900"
			height="1200"
			alt={m.clearing_alt()}
			loading="lazy"
			decoding="async"
		/>
	</picture>
	<figcaption>{m.clearing_caption()}</figcaption>
</figure>

<style>
	.clearing {
		margin: 2.5rem calc(-1 * var(--gutter)) 0;
	}

	img {
		display: block;
		inline-size: 100%;
		block-size: auto;
		background: var(--night-deep);
	}

	figcaption {
		padding: 0.75rem var(--gutter) 0;
		color: var(--linen-soft);
		font-style: italic;
	}
</style>
