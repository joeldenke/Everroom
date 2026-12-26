import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('the home page is in Swedish by default', async ({ page }) => {
	await page.goto('/');

	await expect(page.locator('html')).toHaveAttribute('lang', 'sv');
	await expect(page.getByRole('heading', { level: 1, name: 'Everroom' })).toBeVisible();
	await expect(page.getByText('En community där människor möts')).toBeVisible();
});

test('the language switch leads to English and back', async ({ page }) => {
	await page.goto('/');

	await page.getByRole('navigation', { name: 'Språk' }).getByRole('link', { name: 'English' }).click();
	await expect(page).toHaveURL(/\/en\/?$/);
	await expect(page.locator('html')).toHaveAttribute('lang', 'en');
	await expect(page.getByText('A community where people meet')).toBeVisible();

	await page.getByRole('navigation', { name: 'Language' }).getByRole('link', { name: 'Svenska' }).click();
	await expect(page.locator('html')).toHaveAttribute('lang', 'sv');
});

for (const path of ['/', '/en']) {
	test(`${path} has no accessibility violations (WCAG 2.2 AA)`, async ({ page }) => {
		await page.goto(path);

		const results = await new AxeBuilder({ page })
			.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
			.analyze();
		expect(results.violations).toEqual([]);
	});
}

test('a page that does not exist says so and leads home', async ({ page }) => {
	await page.goto('/finns-inte/');

	await expect(page.getByRole('heading', { level: 1, name: 'Sidan finns inte' })).toBeVisible();
	await expect(page).toHaveTitle('Sidan finns inte – Everroom');
	await page.getByRole('link', { name: 'Till startsidan' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Everroom' })).toBeVisible();
});

test('pages run without errors under the content security policy', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (message) => {
		if (message.type() === 'error') errors.push(message.text());
	});
	page.on('pageerror', (error) => errors.push(error.message));

	for (const path of [
		'/',
		'/en/',
		'/town',
		'/en/town',
		'/cafe',
		'/en/cafe',
		'/reports',
		'/en/reports',
		'/newsdesk',
		'/en/newsdesk',
	]) {
		await page.goto(path);
		await page.waitForLoadState('networkidle');
	}
	expect(errors).toEqual([]);
});

test('every response carries the security headers', async ({ request }) => {
	const response = await request.get('/');

	expect(response.headers()['x-content-type-options']).toBe('nosniff');
	expect(response.headers()['referrer-policy']).toBe('strict-origin-when-cross-origin');
	expect(response.headers()['x-frame-options']).toBe('DENY');
});

for (const [path, canonical] of [
	['/', 'https://everroom.se/'],
	['/en', 'https://everroom.se/en'],
] as const) {
	test(`${path} names everroom.se as its canonical address, with both languages`, async ({ page }) => {
		await page.goto(path);

		await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', canonical);
		await expect(page.locator('link[rel="alternate"][hreflang="sv"]')).toHaveAttribute(
			'href',
			'https://everroom.se/',
		);
		await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
			'href',
			/^https:\/\/everroom\.se\/en\/?$/,
		);
		await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute(
			'href',
			'https://everroom.se/',
		);
	});
}

test('the band says Everroom is being built and can be paused', async ({ page }) => {
	await page.goto('/');

	const band = page.getByRole('complementary', { name: 'Nytt från bygget' });
	await expect(band.getByRole('listitem').filter({ hasText: 'Bygget pågår' })).toBeVisible();
	const pause = band.getByRole('button', { name: 'Pausa' });
	await pause.click();
	await expect(band.getByRole('button', { name: 'Spela' })).toHaveAttribute('aria-pressed', 'true');
});

test('the home page opens on the café in the clearing, with the title over it and no 3D', async ({ page }) => {
	await page.goto('/');

	const hero = page.locator('section.hero');
	await expect(hero.getByRole('heading', { level: 1, name: 'Everroom' })).toBeVisible();
	await expect(hero.getByRole('img', { name: /räven, Everrooms värd/ })).toBeVisible();
	await expect(page.locator('canvas')).toHaveCount(0);
});

for (const [path, alt] of [
	['/', /Kaféet i skogsgläntan i skymningen/],
	['/en/', /The café in the forest clearing at dusk/],
] as const) {
	test(`${path} shows the café in the clearing, described`, async ({ page }) => {
		await page.goto(path);
		const picture = page.getByRole('img', { name: alt });
		await picture.scrollIntoViewIfNeeded();
		await expect(picture).toBeVisible();
		await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
	});
}

test('a wide screen gets the wide picture of the clearing', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/');
	const picture = page.getByRole('img', { name: /Kaféet i skogsgläntan/ });
	await picture.scrollIntoViewIfNeeded();
	await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.currentSrc)).toMatch(/clearing-wide-/);
});
