<script lang="ts">
	import { m } from '../paraglide/messages.js';
	import { atTable, type Company } from './company.svelte.js';
	import type { RoomPlace, Sign } from './protocol.js';
	import Signs from './Signs.svelte';
	import { describe } from './words.js';

	interface Props {
		company: Company;
		place: RoomPlace;
		/** The seat the guest sits on, if any. */
		seat: string | null;
		/** Whether the guest has a cup of coffee. */
		cup: boolean;
		seatName: (seat: string) => string;
		onsign: (sign: Sign) => void;
		/** Opens the menu with block and report for a guest. */
		onguest: (id: number) => void;
		/** Shares a link to this very room. */
		oninvite: () => void;
	}
	let { company, place, seat, cup, seatName, onsign, onguest, oninvite }: Props = $props();

	// what is wrong with the line, and what to do about it; nothing while all is well
	const TROUBLE = {
		back: m.room_back,
		full: m.room_full,
		resting: m.room_resting,
		elsewhere: m.room_elsewhere,
		away: m.room_away,
	} as const;
	const line = $derived(company.line);
</script>

<section aria-labelledby="together">
	<h2 id="together">{m.room_heading()}</h2>
	<p class="news" role="log">{company.news}</p>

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
			<h3 id="guests">{m.room_guests()}</h3>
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
		<p><button type="button" onclick={oninvite}>{m.invite_button()}</button></p>
		<p class="soft">{m.invite_hint()}</p>
		<h3>{m.sign_heading()}</h3>
		<Signs table={atTable(place, seat)} {cup} paused={company.paused} {onsign} />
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
</section>

<style>
	h2 {
		font-size: clamp(1.75rem, 6vw, 2.5rem);
	}

	h3 {
		margin-block: 1.25rem 0.5rem;
		font-size: 1.15rem;
	}

	.news {
		min-block-size: 1.6em;
		margin-block: 0.5rem;
		color: var(--lamp);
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
