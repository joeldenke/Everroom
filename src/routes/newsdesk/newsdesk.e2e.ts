import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { choose } from '../alone.js';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

// the checks' own feed (cloudflare.config.ts) stands in for the sources
test('the owner picks five real stories, and they hang on the square', async ({ page }) => {
	test.setTimeout(240_000);
	await page.routeWebSocket(/\/rooms\//, (ws) => {
		void ws.close({ code: 4002 });
	});
	await page.addInitScript(() => {
		localStorage.setItem('everroom.look', JSON.stringify({ v: 1, animal: 'hare', scarf: 'fjord' }));
	});
	await page.goto('/newsdesk');
	const status = page.getByRole('status');
	const fetchNews = page.getByRole('button', { name: 'Hämta nyheter' });
	await page.getByLabel('Lösenord').fill('gissning');
	await fetchNews.click();
	await expect(status).toHaveText('Fel lösenord.');
	await page.getByLabel('Lösenord').fill('e2e-desk');
	await fetchNews.click();
	await expect(status).toHaveText('Hittade 6 förslag. Välj fem.');
	await expect(page.getByText('Man död efter skottlossning')).toHaveCount(0);
	await expect(page.getByText('Källorna läses en gång om dagen')).toBeVisible();
	expect((await new AxeBuilder({ page }).withTags(TAGS).analyze()).violations).toEqual([]);

	// all but the first, the last of them given its own words and put on the placard
	const boxes = page.getByRole('checkbox');
	for (const i of [1, 2, 3, 4]) await boxes.nth(i).check();
	await expect(page.getByRole('radio', { name: 'På löpsedeln' }).first()).toBeChecked();
	await page.getByRole('button', { name: 'Häng upp på torget' }).click({ force: true });
	await expect(status).toHaveText('Välj precis fem, alla med rubrik.');
	await boxes.last().check();
	const last = page.getByRole('listitem').last();
	await last.getByRole('radio', { name: 'På löpsedeln' }).check();
	await last.getByLabel('Rubrik på torget').fill('En fin dag i Kiruna');
	await last.getByLabel('Din egen rad').fill('Alla är bjudna.');
	await page.getByRole('button', { name: 'Häng upp på torget' }).click();
	await expect(status).toHaveText('Klart! Nu hänger de på torget.');

	await page.goto('/town');
	await expect(page.getByText('Tänder gatlyktorna')).toBeHidden({ timeout: 60_000 });
	await choose(page, 'Goda nyheter');
	const news = page.getByRole('dialog', { name: 'Goda nyheter' });
	await expect(news.getByRole('article').first()).toContainText('En fin dag i Kiruna');
	await expect(news.getByRole('article').first()).toContainText('Alla är bjudna.');
	await expect(news.getByRole('link', { name: 'Läs hela hos' })).toHaveCount(5);
	await expect(news.getByText('Påhittat exempel')).toHaveCount(0);
	expect((await new AxeBuilder({ page }).withTags(TAGS).analyze()).violations).toEqual([]);
});

test('nobody else can hang news, or ask from another site', async ({ request, baseURL }) => {
	const data = JSON.stringify({ password: 'fel', picks: [] });
	expect((await request.post('/rooms/news', { data })).status()).toBe(403);
	expect((await request.post('/rooms/news', { data, headers: { origin: baseURL ?? '' } })).status()).toBe(400);
});
