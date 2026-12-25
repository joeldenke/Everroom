<script lang="ts">
	import type { DOTS, Sign } from './protocol.js';

	/** A gesture's vector icon, or the three dots of a phrase said at another table. Always beside words or hidden. */
	let { sign }: { sign: Sign | typeof DOTS } = $props();
</script>

<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
	{#if sign === 'wave'}
		<path
			d="M8 13V6.5a1.4 1.4 0 0 1 2.8 0V11m0-5.5a1.4 1.4 0 0 1 2.8 0V11m0-4a1.4 1.4 0 0 1 2.8 0v7a5.5 5.5 0 0 1-5.5 5.5c-2.6 0-3.8-1.2-5-3.2L4.2 13.400a1.4 1.4 0 0 1 2.3-1.500L8 13.5"
		/>
		<path d="M19 4.500c1 .8 1.6 1.9 1.7 3.200M4 8.500c0-1.3.4-2.3 1.2-3.2" />
	{:else if sign === 'nod'}
		<circle cx="12" cy="7.5" r="4.5" />
		<path d="M12 15v6m-3-3 3 3 3-3" />
	{:else if sign === 'raise'}
		<path
			d="M5 10h10v5.500a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4Zm10 1.500h1.500a2.300 2.300 0 0 1 0 4.600H15M10 7V3M5.800 7 4.300 4.500M14.200 7l1.500-2.500"
		/>
	{:else if sign === 'clap'}
		<path
			d="m7 12 4.5-4.500a1.3 1.3 0 0 1 1.9 1.900L11 11.800m2-2 1.8-1.800a1.3 1.3 0 0 1 1.9 1.900l-1.9 1.900m.4-.4a1.3 1.3 0 0 1 1.9 1.900l-3.9 4.500a5 5 0 0 1-7.1 0 5 5 0 0 1-.2-6.800L8 8.5"
		/>
		<path d="M9 3.500V6M4.5 5l1.6 1.900M14 3l-.8 2.2" />
	{:else if sign === 'think'}
		<path
			d="M7.5 14.500a4 4 0 0 1-.6-7.9 5 5 0 0 1 9.5-.8 4.3 4.3 0 0 1 .3 8.600c-1 1.5-3.7 1.7-4.9.4-1.3 1.2-3.5 1-4.3-.3Z"
		/>
		<circle cx="7.5" cy="18" r="1.4" />
		<circle cx="4.7" cy="21" r=".8" />
	{:else}
		<g class="dots">
			<circle cx="6" cy="12" r="1.9" /><circle cx="12" cy="12" r="1.9" /><circle cx="18" cy="12" r="1.9" />
		</g>
	{/if}
</svg>

<style>
	svg {
		display: block;
		flex: none;
		inline-size: 1.5rem;
		block-size: 1.5rem;
		fill: none;
		stroke: currentcolor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.dots {
		fill: currentcolor;
		stroke: none;
	}
</style>
