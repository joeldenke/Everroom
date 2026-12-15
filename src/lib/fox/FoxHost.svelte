<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import type { Attachment } from 'svelte/attachments';
	import type { FoxScene } from './scene.js';

	let failed = $state(false);

	// three.js is loaded only here, after the page is shown, so the text never waits for it.
	const stage: Attachment<HTMLCanvasElement> = (canvas) => {
		let cancelled = false;
		let mounted: FoxScene | undefined;
		const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
		import('./scene.js')
			.then(({ mountFoxScene }) => {
				if (cancelled) return;
				mounted = mountFoxScene(canvas, calm);
			})
			.catch(() => {
				failed = true;
			});
		return () => {
			cancelled = true;
			mounted?.dispose();
		};
	};
</script>

<!-- The fox host in the café window, in real WebGL; it fills its parent, which places it. -->
{#if !failed}
	<div class="view" role="img" aria-label={m.fox_label()}>
		<canvas {@attach stage}></canvas>
	</div>
{/if}

<style>
	.view,
	canvas {
		display: block;
		inline-size: 100%;
		block-size: 100%;
	}

	canvas {
		touch-action: pan-y;
	}
</style>
