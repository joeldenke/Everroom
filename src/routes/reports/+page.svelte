<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { parseDesk, type DeskAnswer, type ReportRead } from '#lib/rooms/desk.js';
	import { describe, REASON, signName } from '#lib/rooms/words.js';

	const PLACE = { cafe: m.cafe_title, town: m.town_title, hall: m.hall_title } as const;
	const SAYS = { closed: m.desk_closed, wrong: m.desk_wrong, wait: m.desk_wait, failed: m.desk_failed } as const;

	let password = $state('');
	let answer: DeskAnswer | { state: 'failed' } | null = $state.raw(null);
	const when = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeStyle: 'short' });
	const who = (guest: ReportRead['reporter']): string =>
		m.desk_mark({ guest: describe(guest.look), mark: guest.mark });

	async function open(e: SubmitEvent): Promise<void> {
		e.preventDefault();
		try {
			const response = await fetch('/rooms/desk', { method: 'POST', body: password });
			answer = parseDesk(await response.json()) ?? { state: 'failed' };
		} catch {
			answer = { state: 'failed' };
		}
	}
</script>

<svelte:head>
	<title>{m.desk_page_title()}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<h1>{m.desk_title()}</h1>

<form onsubmit={open}>
	<label for="password">{m.desk_password()}</label>
	<input
		id="password"
		type="password"
		autocomplete="current-password"
		maxlength="200"
		required
		bind:value={password}
	/>
	<button type="submit">{m.desk_open()}</button>
</form>

<p role="status">
	{#if answer?.state === 'open'}
		{answer.reports.length > 0 ? m.desk_count({ count: String(answer.reports.length) }) : m.desk_none()}
	{:else if answer}
		{SAYS[answer.state]()}
	{/if}
</p>

{#if answer?.state === 'open'}
	<ol>
		{#each answer.reports as report, i (i)}
			<li>
				<h2>{REASON[report.reason]()}</h2>
				<p><time datetime={new Date(report.at).toISOString()}>{when.format(report.at)}</time></p>
				<dl>
					<dt>{m.desk_where()}</dt>
					<dd>{m.desk_room({ place: PLACE[report.place](), copy: String(report.copy) })}</dd>
					<dt>{m.desk_reported()}</dt>
					<dd>{who(report.reported)}</dd>
					<dt>{m.desk_signs()}</dt>
					<dd>{report.reported.signs.map(signName).join(', ') || m.desk_no_signs()}</dd>
					<dt>{m.desk_reporter()}</dt>
					<dd>{who(report.reporter)}</dd>
				</dl>
			</li>
		{/each}
	</ol>
{/if}

<style>
	h1 {
		font-size: clamp(2.5rem, 10vw, 4rem);
	}

	form {
		display: grid;
		gap: 0.5rem;
		max-inline-size: 22rem;
	}

	input,
	button {
		box-sizing: border-box;
		min-block-size: 44px;
		padding: 0.5rem 0.9rem;
		border: 1px solid var(--linen-soft);
		border-radius: 0.5rem;
		background: transparent;
		color: var(--linen);
		font: inherit;
	}

	button {
		border-color: var(--orchid);
		background: var(--orchid);
		color: var(--night-deep);
		font-weight: 600;
		cursor: pointer;
	}

	ol {
		display: grid;
		gap: 1.5rem;
		margin: 0;
		padding: 0 0 4rem;
		list-style: none;
	}

	li {
		padding: 1rem;
		border: 1px solid var(--linen-soft);
		border-radius: 0.75rem;
	}

	h2 {
		margin-block: 0;
		font-size: 1.6rem;
	}

	dl {
		margin: 0;
	}

	dt {
		color: var(--linen-soft);
	}

	dd {
		margin: 0 0 0.5rem;
	}
</style>
