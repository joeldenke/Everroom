import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import LanguageSwitch from './LanguageSwitch.svelte';

describe('LanguageSwitch', () => {
	it('links to every language, each named in itself', async () => {
		await render(LanguageSwitch, { pathname: '/' });

		await expect.element(page.getByRole('link', { name: 'Svenska' })).toHaveAttribute('hreflang', 'sv');
		await expect.element(page.getByRole('link', { name: 'English' })).toHaveAttribute('hreflang', 'en');
	});

	it('leads to the same page in the other language', async () => {
		await render(LanguageSwitch, { pathname: '/' });

		await expect.element(page.getByRole('link', { name: 'English' })).toHaveAttribute('href', '/en/');
	});

	it('marks the language the page is in', async () => {
		await render(LanguageSwitch, { pathname: '/' });

		await expect.element(page.getByRole('link', { name: 'Svenska' })).toHaveAttribute('aria-current', 'true');
		await expect.element(page.getByRole('link', { name: 'English' })).not.toHaveAttribute('aria-current');
	});
});
