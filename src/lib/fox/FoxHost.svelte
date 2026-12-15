<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import type { Attachment } from 'svelte/attachments';
	import type { FoxScene } from './scene.js';

	let fox: FoxScene | undefined = $state();
	let failed = $state(false);
	let near = $state(false);

	// three.js is loaded only here, after the page is shown, so the text never waits for it.
	const stage: Attachment<HTMLCanvasElement> = (canvas) => {
		let cancelled = false;
		let mounted: FoxScene | undefined;
		const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
		import('./scene.js')
			.then(({ mountFoxScene }) => {
				if (cancelled) return;
				mounted = mountFoxScene(canvas, calm);
				fox = mounted;
			})
			.catch(() => {
				failed = true;
			});
		return () => {
			cancelled = true;
			mounted?.dispose();
			fox = undefined;
		};
	};
</script>

<div class="stage">
	{#if failed}
		<p class="fallback">{m.fox_fallback()}</p>
	{:else}
		<div class="view" role="img" aria-label={m.fox_label()}>
			<canvas {@attach stage}></canvas>
		</div>
	{/if}
	<p class="caption">{m.fox_caption()}</p>
	<div class="actions">
		<button type="button" disabled={!fox} onclick={() => fox?.wave()}>{m.fox_wave()}</button>
		<button type="button" disabled={!fox} aria-pressed={near} onclick={() => (near = fox?.toggleOrchid() ?? near)}>
			{m.fox_orchid()}
		</button>
	</div>
</div>

<style>
	.stage {
		margin: 1.5rem 0;
		padding: 0;
		border-radius: 1.25rem 1.25rem 0.75rem 0.75rem;
		overflow: hidden;
		background: #17221c;
		color: #efe7d8;
	}

	canvas,
	.fallback {
		display: block;
		inline-size: 100%;
		aspect-ratio: 4 / 5;
		touch-action: pan-y;
	}

	.fallback {
		margin: 0;
		display: grid;
		place-items: center;
		padding: 1rem;
		box-sizing: border-box;
	}

	.caption {
		margin: 0;
		padding: 0.75rem 1rem 0;
		font-family: Georgia, serif;
		font-style: italic;
		color: #d8b597;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.75rem;
		padding: 0.75rem 1rem 1rem;
	}

	button {
		font: inherit;
		min-block-size: 48px;
		padding: 0.5rem 1.5rem;
		border-radius: 999px;
		border: 1.5px solid #f2c46d;
		background: transparent;
		color: #f2c46d;
		cursor: pointer;
	}

	button[aria-pressed='true'],
	button:active:not(:disabled) {
		background: #f2c46d;
		color: #17221c;
	}

	button:disabled {
		opacity: 0.6;
		cursor: default;
	}

	button:focus-visible {
		outline: 3px solid #e08ab5;
		outline-offset: 3px;
	}

	@media (min-aspect-ratio: 1 / 1) {
		canvas,
		.fallback {
			aspect-ratio: 4 / 3;
		}
	}
</style>
