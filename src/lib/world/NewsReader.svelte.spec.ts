import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { m } from '#lib/paraglide/messages.js';
import { examples, realEdition } from './news.js';
import NewsReader from './NewsReader.svelte';

describe('the good news up close', () => {
	it('shows five examples, each marked as one, and closes', async () => {
		const onclose = vi.fn();
		const screen = await render(NewsReader, { news: examples(), onclose });
		await expect.element(screen.getByRole('heading', { level: 3 }).nth(4)).toBeVisible();
		expect(screen.getByRole('heading', { level: 3 }).elements()).toHaveLength(5);
		expect(screen.getByText(m.news_example(), { exact: true }).elements()).toHaveLength(5);
		expect(screen.getByRole('link').elements()).toHaveLength(0);
		await screen.getByRole('button').click();
		expect(onclose).toHaveBeenCalledOnce();
	});

	it('names the source of real news and links to it, and marks nothing as made up', async () => {
		const stories = [1, 2, 3, 4, 5].map((i) => ({
			headline: `Rubrik ${String(i)}`,
			line: '',
			source: 'Källan',
			url: `https://kalla.se/${String(i)}`,
		}));
		const screen = await render(NewsReader, { news: realEdition({ at: Date.now(), stories }), onclose: vi.fn() });
		const links = screen.getByRole('link', { name: /Källan/ });
		await expect.element(links.nth(4)).toHaveAttribute('href', 'https://kalla.se/5');
		expect(screen.getByText(m.news_example(), { exact: true }).elements()).toHaveLength(0);
	});
});
