<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { FIVE, MAX_HEADLINE, MAX_LINE, parseNewsDesk, type NewsDeskAnswer, type Pick } from '#lib/news/edition.js';
	import { sourceName } from '#lib/news/sources.js';
	import type { Candidate } from '#lib/news/sieve.js';

	/** One suggestion, with what the owner has done to it. */
	interface Row {
		readonly candidate: Candidate;
		chosen: boolean;
		headline: string;
		line: string;
	}

	let password = $state('');
	let rows: Row[] = $state([]);
	/** The address of the story for the placard. */
	let lead = $state('');
	let silent: readonly string[] = $state.raw([]);
	let askedAt: number | null = $state(null);
	let hungAt: number | null = $state(null);
	let says = $state('');
	let busy = $state(false);

	const when = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeStyle: 'short' });
	const chosen = $derived(rows.filter((r) => r.chosen));
	const ready = $derived(chosen.length === FIVE && chosen.every((r) => r.headline.trim()));

	async function ask(picks?: readonly Pick[]): Promise<NewsDeskAnswer | null> {
		busy = true;
		try {
			const response = await fetch('/rooms/news', { method: 'POST', body: JSON.stringify({ password, picks }) });
			return response.ok ? parseNewsDesk(await response.json()) : null;
		} catch {
			return null;
		} finally {
			busy = false;
		}
	}

	function tell(answer: NewsDeskAnswer | null): void {
		switch (answer?.state) {
			case 'open':
				rows = answer.candidates.map((candidate) => ({
					candidate,
					chosen: false,
					headline: candidate.title.slice(0, MAX_HEADLINE),
					line: '',
				}));
				lead = '';
				({ silent, askedAt, hungAt } = answer);
				says = rows.length > 0 ? m.newsdesk_found({ count: String(rows.length) }) : m.newsdesk_none();
				break;
			case 'hung':
				hungAt = Date.now();
				says = m.newsdesk_hung();
				// so that the owner's own browser does not show the old ones for another while
				void fetch('/rooms/news', { cache: 'reload' }).catch(() => undefined);
				break;
			case 'stale':
				says = m.newsdesk_stale();
				break;
			case 'closed':
				says = m.newsdesk_closed();
				break;
			case 'wrong':
				says = m.desk_wrong();
				break;
			case 'wait':
				says = m.desk_wait();
				break;
			default:
				says = m.newsdesk_failed();
		}
	}

	/** The first one chosen goes on the placard until the owner says otherwise. */
	function settleLead(): void {
		if (!chosen.some((r) => r.candidate.url === lead)) lead = chosen.at(0)?.candidate.url ?? '';
	}

	async function open(e: SubmitEvent): Promise<void> {
		e.preventDefault();
		says = m.newsdesk_fetching();
		tell(await ask());
	}

	async function hang(): Promise<void> {
		if (busy) return;
		if (!ready) {
			says = m.newsdesk_need_five();
			return;
		}
		// the placard's story first; when the one marked for it is no longer chosen, the first that is
		const inOrder = [...chosen].sort((a, b) => Number(b.candidate.url === lead) - Number(a.candidate.url === lead));
		tell(await ask(inOrder.map((r) => ({ url: r.candidate.url, headline: r.headline, line: r.line }))));
	}
</script>

<svelte:head>
	<title>{m.newsdesk_page_title()}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<h1>{m.newsdesk_title()}</h1>
<p>{m.newsdesk_intro()}</p>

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
	<button type="submit" disabled={busy}>{m.newsdesk_open()}</button>
</form>

{#if hungAt !== null}
	<p>{m.newsdesk_hung_at({ date: when.format(hungAt) })}</p>
{/if}
{#if askedAt !== null}
	<p>{m.newsdesk_asked_at({ date: when.format(askedAt) })}</p>
{/if}
{#if silent.length > 0}
	<p>{m.newsdesk_silent({ sources: silent.join(', ') })}</p>
{/if}

{#if rows.length > 0}
	<p>{m.newsdesk_own_words()}</p>
{/if}

<ol>
	{#each rows as row, i (row.candidate.url)}
		{@const c = row.candidate}
		<li class:chosen={row.chosen}>
			<label class="pick" lang="sv">
				<input
					type="checkbox"
					aria-label={m.newsdesk_choose({ title: c.title })}
					bind:checked={row.chosen}
					onchange={settleLead}
				/>
				<span>{c.title}</span>
			</label>
			<p class="small">
				{when.format(c.at)}. {m.newsdesk_why({ words: c.why.join(', ') })}
			</p>
			<p class="small">
				<a href={c.url} target="_blank" rel="external noopener noreferrer">
					{m.newsdesk_source({ source: sourceName(c.source) })}
				</a>
			</p>
			{#if row.chosen}
				<label class="pick">
					<input type="radio" name="lead" value={c.url} bind:group={lead} />
					<span>{m.newsdesk_lead()}</span>
				</label>
				<label for="headline-{i}">{m.newsdesk_headline()}</label>
				<input id="headline-{i}" type="text" maxlength={MAX_HEADLINE} bind:value={row.headline} />
				<label for="line-{i}">{m.newsdesk_line()}</label>
				<textarea id="line-{i}" rows="2" maxlength={MAX_LINE} bind:value={row.line}></textarea>
			{/if}
		</li>
	{/each}
</ol>

<div class="hang">
	<p role="status">{says}</p>
	{#if rows.length > 0}
		<p>{m.newsdesk_chosen({ count: String(chosen.length) })}</p>
		<button type="button" aria-disabled={!ready || busy} onclick={hang}>{m.newsdesk_hang()}</button>
	{/if}
</div>

<style>
	h1 {
		font-size: clamp(2.5rem, 10vw, 4rem);
	}

	form {
		display: grid;
		gap: 0.5rem;
		max-inline-size: 22rem;
	}

	input:not([type='checkbox'], [type='radio']),
	textarea,
	button {
		box-sizing: border-box;
		inline-size: 100%;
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

	button[aria-disabled='true'],
	button:disabled {
		border-style: dashed;
		border-color: var(--linen-soft);
		background: transparent;
		color: var(--linen-soft);
	}

	ol {
		display: grid;
		gap: 1rem;
		max-inline-size: 40rem;
		margin: 1rem 0;
		padding: 0;
		list-style: none;
	}

	li {
		padding: 0.75rem 1rem 1rem;
		border: 1px solid var(--linen-soft);
		border-radius: 0.75rem;
	}

	.chosen {
		border-color: var(--orchid);
	}

	.pick {
		display: flex;
		gap: 0.75rem;
		align-items: center;
		min-block-size: 44px;
	}

	.pick input {
		flex: none;
		inline-size: 1.4rem;
		block-size: 1.4rem;
		accent-color: var(--orchid);
	}

	.small {
		margin: 0;
		color: var(--linen-soft);
		font-size: 0.95rem;
	}

	.small a {
		display: inline-block;
		padding-block: 0.6rem;
	}

	/* always in reach on a phone, however long the list */
	.hang {
		position: sticky;
		inset-block-end: 0;
		max-inline-size: 40rem;
		padding-block: 0.75rem 1rem;
		background: var(--night);
	}

	.hang p {
		margin: 0 0 0.5rem;
	}
</style>
