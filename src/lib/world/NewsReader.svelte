<script lang="ts">
	// The placard and the notice board up close: today's five, readable on a phone, and then the end.
	import { m } from '#lib/paraglide/messages.js';
	import type { Edition } from './news.js';

	interface Props {
		news: Edition;
		onclose: () => void;
	}
	let { news, onclose }: Props = $props();
</script>

<h2 id="news-heading" tabindex="-1">{news.title}</h2>
<p class="intro">{news.intro}</p>

{#each [news.lead, ...news.notes] as story (story.id)}
	<article class:lead={story === news.lead}>
		<h3 lang={news.lang}>{story.headline}</h3>
		{#if story.text}
			<p lang={news.lang}>{story.text}</p>
		{/if}
		{#if story.url}
			<p>
				<a href={story.url} target="_blank" rel="external noopener noreferrer">
					{m.news_read_at({ source: story.mark })}
				</a>
			</p>
		{:else}
			<p class="mark">{story.mark}</p>
		{/if}
	</article>
{/each}

<p class="end">{m.news_end()}</p>
<button type="button" onclick={onclose}>{m.news_close()}</button>

<style>
	h2 {
		font-size: 2rem;
	}

	/* focused only so that reading starts at the top; there is nothing to press */
	h2:focus {
		outline: none;
	}

	p {
		margin: 0.35rem 0 0;
	}

	.intro {
		margin-block-end: 1.25rem;
	}

	article {
		padding-block: 1rem;
		border-block-start: 1px solid var(--wood);
	}

	h3 {
		margin: 0;
		font-family: var(--font-display);
		font-size: 1.6rem;
		font-weight: 600;
		line-height: 1.1;
		text-wrap: balance;
	}

	.lead h3 {
		font-size: clamp(2.5rem, 11vw, 3.75rem);
		line-height: 0.98;
	}

	a {
		display: inline-block;
		padding-block: 0.6rem;
		color: inherit;
	}

	.mark {
		font-size: 0.9rem;
		font-style: italic;
	}

	.end {
		padding-block: 1rem;
		border-block-start: 1px solid var(--wood);
	}

	button {
		min-block-size: 48px;
		padding: 0.5rem 1.1rem;
		border: 0;
		border-radius: 0.5rem;
		background: var(--night);
		color: var(--linen);
		font: inherit;
		cursor: pointer;
	}
</style>
