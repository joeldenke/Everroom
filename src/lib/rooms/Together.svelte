<script lang="ts">
	import { m } from '../paraglide/messages.js';
	import type { Company } from './company.svelte.js';
	import { describe, TROUBLE } from './words.js';

	interface Props {
		company: Company;
		seatName: (seat: string) => string;
		/** Opens the menu with block and report for a guest. */
		onguest: (id: number) => void;
	}
	let { company, seatName, onguest }: Props = $props();

	const line = $derived(company.line);
</script>

<div>
	{#if line === 'joining'}
		<p>{m.room_joining()}</p>
	{:else if line !== 'in'}
		<p>{TROUBLE[line]()}</p>
		{#if line !== 'back'}
			<p>
				<button
					type="button"
					onclick={() => {
						company.retry();
					}}
				>
					{line === 'elsewhere' ? m.room_here_instead() : m.room_retry()}
				</button>
			</p>
		{/if}
	{/if}

	{#if line === 'in' || line === 'back'}
		{#if company.others.length > 0}
			<h3 id="guests" class="first">{m.room_guests()}</h3>
			<ul class="guests" aria-labelledby="guests">
				{#each company.others as other (other.id)}
					<li>
						<button
							type="button"
							aria-label={m.room_guest_open({ guest: describe(other.look) })}
							onclick={() => {
								onguest(other.id);
							}}
						>
							{describe(other.look)}
						</button>
						<span>
							{other.seat ? m.room_guest_sits({ place: seatName(other.seat) }) : m.room_guest_about()}
						</span>
					</li>
				{/each}
			</ul>
		{:else if line === 'in'}
			<p>{m.room_alone()}</p>
		{/if}
		<p class="soft">{m.invite_hint()}</p>
	{/if}

	{#if company.blocked.length > 0}
		<h3 id="blocked">{m.room_blocked()}</h3>
		<ul class="guests" aria-labelledby="blocked">
			{#each company.blocked as guest (guest.tag)}
				<li>
					<button
						type="button"
						onclick={() => {
							company.unblock(guest.tag);
						}}
					>
						{m.room_unblock({ guest: describe(guest.look) })}
					</button>
				</li>
			{/each}
		</ul>
	{/if}

	<p class="soft">{m.room_privacy()}</p>
</div>

<style>
	h3 {
		margin-block: 1.25rem 0.5rem;
		font-size: 1.15rem;
	}

	.first {
		margin-block-start: 0;
	}

	.soft {
		color: var(--linen-soft);
		font-size: 0.95rem;
	}

	.guests {
		display: grid;
		gap: 0.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.guests li {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 0.75rem;
		align-items: center;
	}

	.guests span {
		color: var(--linen-soft);
	}

	button {
		min-block-size: 44px;
		padding: 0.5rem 0.9rem;
		border: 1px solid var(--linen-soft);
		border-radius: 0.5rem;
		background: transparent;
		color: var(--linen);
		font: inherit;
		text-align: start;
		cursor: pointer;
	}
</style>
