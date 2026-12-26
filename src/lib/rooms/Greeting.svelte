<script lang="ts">
	import { m } from '../paraglide/messages.js';
	import type { Greeting } from './company.svelte.js';
	import type { BoardAct } from '../games/table.js';
	import type { Sign } from './protocol.js';
	import { describe } from './words.js';

	interface Props {
		greeting: Greeting;
		/** Whether the guest has a cup to raise in return. */
		cup: boolean;
		onsign: (sign: Sign) => void;
		oninvite: () => void;
		/** Does something at the game table. */
		onact: (act: BoardAct) => void;
		/** Tries to reach the room again. */
		onretry: () => void;
	}
	let { greeting, cup, onsign, oninvite, onact, onretry }: Props = $props();

	const text = $derived.by(() => {
		switch (greeting.kind) {
			case 'alone':
				return m.greet_alone();
			case 'served':
				return m.greet_served();
			case 'note':
			case 'trouble':
			case 'offer':
				return greeting.text;
			case 'here':
				return greeting.count === 1
					? m.greet_here_one({ guest: describe(greeting.look) })
					: m.greet_here_many({ count: String(greeting.count) });
			case 'came':
				return m.news_came({ guest: describe(greeting.look) });
			case 'wave':
				return m.news_wave({ guest: describe(greeting.look) });
			case 'raise':
				return m.news_raise({ guest: describe(greeting.look) });
		}
	});
	const answer = $derived.by((): { label: string; act: () => void } | null => {
		const wave = (): void => {
			onsign('wave');
		};
		switch (greeting.kind) {
			case 'alone':
				return { label: m.invite_button(), act: oninvite };
			case 'served':
			case 'note':
				return null;
			case 'trouble':
				return { label: greeting.again, act: onretry };
			case 'offer': {
				const { label, act } = greeting;
				return {
					label,
					act: () => {
						onact(act);
					},
				};
			}
			case 'here':
			case 'came':
				return { label: m.gesture_wave(), act: wave };
			case 'wave':
				return { label: m.greet_wave_back(), act: wave };
			case 'raise':
				return cup
					? {
							label: m.greet_raise_back(),
							act: () => {
								onsign('raise');
							},
						}
					: { label: m.greet_wave_back(), act: wave };
		}
	});
</script>

<!-- For the eye and the thumb, and gone in a moment: the live region, the gestures and the invitation in the
     action sheet say and do the same for the keyboard and screen readers. -->
<div class="greeting" aria-hidden="true">
	<span>{text}</span>
	{#if answer}
		<button type="button" tabindex="-1" onclick={answer.act}>{answer.label}</button>
	{/if}
</div>

<style>
	.greeting {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem 0.75rem;
		align-items: center;
		inline-size: fit-content;
		padding: 0.5rem 0.75rem;
		border-radius: 1rem;
		background: var(--linen);
		color: var(--night-deep);
		line-height: 1.3;
	}

	button {
		min-block-size: 44px;
		padding: 0.35rem 1rem;
		border: 0;
		border-radius: 999px;
		background: var(--orchid);
		color: var(--night-deep);
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}

	@media (prefers-reduced-motion: no-preference) {
		.greeting {
			animation: arrive 0.25s ease-out;
		}
	}

	@keyframes arrive {
		from {
			transform: translateY(-0.5rem);
		}
	}
</style>
