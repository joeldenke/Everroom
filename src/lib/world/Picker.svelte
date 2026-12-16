<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import type { Attachment } from 'svelte/attachments';
	import { ANIMALS, SCARVES, type Animal, type GuestLook, type Scarf } from './look.js';
	import type { Preview } from './preview.js';

	interface Props {
		/** The look to start from. */
		look: GuestLook;
		/** The confirming button's words: "Step inside" the first time, "Done" when changing. */
		confirm: string;
		/** Whether the choice can be kept in this browser (a note says so either way). */
		kept: boolean;
		onchoose: (look: GuestLook) => void;
		oncancel?: () => void;
		/** The heading's level: 2 on the page, 1 alone in a dialog. */
		level?: 1 | 2;
	}
	let { look, confirm, kept, onchoose, oncancel, level = 2 }: Props = $props();

	const animalName: Record<Animal, () => string> = {
		fox: m.animal_fox,
		badger: m.animal_badger,
		hare: m.animal_hare,
	};
	const scarfName: Record<Scarf, () => string> = {
		moss: m.scarf_moss,
		orchid: m.scarf_orchid,
		lamplight: m.scarf_lamplight,
		wood: m.scarf_wood,
		linen: m.scarf_linen,
		fjord: m.scarf_fjord,
	};

	// the picker starts from the given look and keeps its own choice until confirmed
	// svelte-ignore state_referenced_locally
	let animal: Animal = $state(look.animal);
	// svelte-ignore state_referenced_locally
	let scarf: Scarf = $state(look.scarf);
	let stage: 'loading' | 'shown' | 'failed' = $state('loading');
	let preview: Preview | undefined = $state();
	const label = $derived(
		m.picker_preview_label({ animal: animalName[animal](), scarf: scarfName[scarf]().toLocaleLowerCase() }),
	);

	$effect(() => {
		const chosen: GuestLook = { animal, scarf };
		if (!preview) return;
		stage = 'loading';
		preview
			.show(chosen)
			.then(() => {
				stage = 'shown';
			})
			.catch(() => {
				stage = 'failed';
			});
	});

	// three.js comes only with the picker, and the canvas waits for it without holding up the words
	const mount: Attachment<HTMLCanvasElement> = (canvas) => {
		let cancelled = false;
		let mounted: Preview | undefined;
		const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
		import('./preview.js')
			.then(({ mountPreview }) => {
				if (cancelled) return;
				mounted = mountPreview(canvas, { reduced });
				preview = mounted;
			})
			.catch(() => {
				stage = 'failed';
			});
		return () => {
			cancelled = true;
			mounted?.dispose();
			preview = undefined;
		};
	};
</script>

<section class="picker" aria-labelledby="picker-heading">
	<svelte:element this={`h${String(level)}`} id="picker-heading">{m.picker_heading()}</svelte:element>
	<p class="intro">{m.picker_intro()}</p>

	{#if stage !== 'failed'}
		<div class="stage" role="img" aria-label={label}>
			<canvas {@attach mount}></canvas>
			{#if stage === 'loading'}
				<p class="loading" aria-hidden="true">{m.picker_loading()}</p>
			{/if}
		</div>
	{/if}

	<form
		onsubmit={(e) => {
			e.preventDefault();
			onchoose({ animal, scarf });
		}}
	>
		<fieldset class="animals">
			<legend>{m.picker_animal()}</legend>
			{#each ANIMALS as a (a)}
				<label class="animal">
					<input type="radio" name="animal" value={a} bind:group={animal} />
					<span>{animalName[a]()}</span>
				</label>
			{/each}
		</fieldset>

		<fieldset class="scarves">
			<legend>{m.picker_scarf()}</legend>
			{#each SCARVES as s (s)}
				<label class="scarf">
					<input type="radio" name="scarf" value={s} bind:group={scarf} />
					<span class="swatch {s}" aria-hidden="true"></span>
					<span class="name">{scarfName[s]()}</span>
				</label>
			{/each}
		</fieldset>

		<p class="note">{kept ? m.picker_kept() : m.picker_not_kept()}</p>

		<div class="actions">
			{#if oncancel}
				<button type="button" class="cancel" onclick={oncancel}>{m.picker_cancel()}</button>
			{/if}
			<button type="submit" class="confirm">{confirm}</button>
		</div>
	</form>
</section>

<style>
	.picker {
		display: grid;
		gap: 0.75rem;
	}

	h1,
	h2 {
		font-size: clamp(2rem, 8vw, 3rem);
	}

	.intro,
	.note {
		margin: 0;
		color: var(--linen-soft);
	}

	.note {
		font-size: 0.95rem;
	}

	.stage {
		position: relative;
		block-size: min(42svh, 24rem);
		border-radius: 1rem;
		background: radial-gradient(ellipse at 50% 35%, #3a2a1f 0%, var(--night-deep) 70%);
		overflow: hidden;
	}

	canvas {
		display: block;
		inline-size: 100%;
		block-size: 100%;
		touch-action: pan-y;
		cursor: grab;
	}

	.loading {
		position: absolute;
		inset: auto 0 0.75rem;
		margin: 0;
		text-align: center;
		color: var(--linen-soft);
	}

	form {
		display: grid;
		gap: 1rem;
	}

	fieldset {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin: 0;
		padding: 0;
		border: 0;
	}

	legend {
		margin-block-end: 0.5rem;
		padding: 0;
		font-weight: 600;
	}

	label {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		min-block-size: 48px;
		border: 1px solid var(--linen-soft);
		border-radius: 0.75rem;
		cursor: pointer;
	}

	/* the native radio stays, invisible over its label, so keyboards and screen readers get the real thing */
	input {
		position: absolute;
		inset: 0;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}

	label:has(input:checked) {
		border-color: var(--moss-night);
		background: var(--moss);
	}

	label:has(input:focus-visible) {
		outline: 3px solid var(--orchid);
		outline-offset: 3px;
	}

	.animals {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
	}

	.animal {
		justify-content: center;
		padding: 0.5rem 1rem;
		font-size: 1.1rem;
	}

	.scarf {
		flex: 1 1 9rem;
		padding: 0.4rem 0.75rem 0.4rem 0.5rem;
	}

	.swatch {
		flex: none;
		inline-size: 2rem;
		block-size: 2rem;
		border: 2px solid rgb(239 231 216 / 0.7);
		border-radius: 50%;
	}

	/* the wool colours of look.ts (no inline styles under the CSP); Picker.svelte.spec.ts checks they match */
	.moss {
		background: #4f6b45;
	}
	.orchid {
		background: #b04a7f;
	}
	.lamplight {
		background: #f2c46d;
	}
	.wood {
		background: #8a5a3b;
	}
	.linen {
		background: #efe7d8;
	}
	.fjord {
		background: #3f5f7a;
	}

	/* the confirming button stays at the bottom of the screen, under the thumb */
	.actions {
		position: sticky;
		inset-block-end: 0;
		padding-block: 0.75rem;
		background: linear-gradient(to top, var(--night) 70%, rgb(23 34 28 / 0));
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		justify-content: flex-end;
	}

	button {
		min-block-size: 48px;
		padding: 0.5rem 1.25rem;
		border: 1px solid var(--linen-soft);
		border-radius: 0.75rem;
		background: transparent;
		color: var(--linen);
		font: inherit;
		cursor: pointer;
	}

	.confirm {
		flex: 1 1 12rem;
		border-color: var(--orchid);
		background: var(--orchid);
		color: var(--night-deep);
		font-weight: 600;
	}
</style>
