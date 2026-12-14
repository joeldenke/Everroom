import { expect, test } from '@playwright/test';
import { pagesUrl } from '../../playwright.config';

// GitHub Pages serves the site under /Everroom/: locales and links must work after the base path, also once the
// page has hydrated (the default Paraglide patterns put the locale first and broke this).
test('under the base path, each language page stays in its language and links within the site', async ({ page }) => {
	for (const [path, lang, text] of [
		['', 'sv', 'En community där människor möts'],
		['en/', 'en', 'A community where people meet'],
	] as const) {
		await page.goto(pagesUrl + path);
		await page.waitForLoadState('networkidle');

		await expect(page.locator('html')).toHaveAttribute('lang', lang);
		await expect(page.getByText(text)).toBeVisible();
		const links = page.getByRole('navigation').getByRole('link');
		await expect(links.nth(0)).toHaveAttribute('href', '/Everroom/');
		await expect(links.nth(1)).toHaveAttribute('href', '/Everroom/en/');
	}
});

test('under the base path, the language switch leads to English', async ({ page }) => {
	await page.goto(pagesUrl);
	await page.waitForLoadState('networkidle');

	await page.getByRole('link', { name: 'English' }).click();
	await expect(page).toHaveURL(`${pagesUrl}en/`);
	await expect(page.getByText('A community where people meet')).toBeVisible();
});
