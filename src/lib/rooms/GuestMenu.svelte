<script lang="ts">
	import { m } from '../paraglide/messages.js';
	import type { GuestLook } from '../world/look.js';
	import { REASONS, type Reason } from './protocol.js';
	import { describe, REASON } from './words.js';

	interface Props {
		look: GuestLook;
		onblock: () => void;
		onreport: (reason: Reason) => void;
		onclose: () => void;
	}
	let { look, onblock, onreport, onclose }: Props = $props();

	let reason: Reason | null = $state(null);

	function send(e: SubmitEvent): void {
		e.preventDefault();
		if (reason) onreport(reason);
	}
</script>

<h2 id="guest-menu">{describe(look)}</h2>

<p><button type="button" onclick={onblock}>{m.guest_menu_block()}</button></p>
<p class="soft">{m.guest_menu_block_hint()}</p>

<form onsubmit={send}>
	<h3>{m.guest_menu_report()}</h3>
	<fieldset>
		<legend>{m.guest_menu_reason()}</legend>
		{#each REASONS as r (r)}
			<label><input type="radio" name="reason" value={r} required bind:group={reason} /> {REASON[r]()}</label>
		{/each}
	</fieldset>
	<p class="soft">{m.guest_menu_report_hint()}</p>
	<p><button type="submit">{m.guest_menu_send()}</button></p>
</form>

<p><button type="button" onclick={onclose}>{m.guest_menu_close()}</button></p>

<style>
	h2 {
		margin-block: 0 1rem;
		font-size: 1.75rem;
	}

	h3 {
		margin-block: 1.5rem 0.5rem;
	}

	p {
		margin-block: 0.5rem;
	}

	.soft {
		color: var(--linen-soft);
	}

	fieldset {
		margin: 0;
		padding: 0;
		border: 0;
	}

	label {
		display: flex;
		gap: 0.6rem;
		align-items: center;
		min-block-size: 44px;
	}

	button {
		min-block-size: 44px;
		padding: 0.5rem 0.9rem;
		border: 1px solid var(--linen-soft);
		border-radius: 0.5rem;
		background: transparent;
		color: var(--linen);
		font: inherit;
		cursor: pointer;
	}
</style>
