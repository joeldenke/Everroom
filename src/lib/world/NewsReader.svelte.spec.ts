import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { edition } from './news.js';
import NewsReader from './NewsReader.svelte';

describe('the good news up close', () => {
	it('shows five stories, each marked as an example, and closes', async () => {
		const news = edition();
		const onclose = vi.fn();
		const screen = await render(NewsReader, { news, onclose });
		await expect.element(screen.getByRole('heading', { level: 3 }).nth(4)).toBeVisible();
		expect(screen.getByRole('heading', { level: 3 }).elements()).toHaveLength(5);
		expect(screen.getByText(news.mark, { exact: true }).elements()).toHaveLength(5);
		await screen.getByRole('button').click();
		expect(onclose).toHaveBeenCalledOnce();
	});
});
