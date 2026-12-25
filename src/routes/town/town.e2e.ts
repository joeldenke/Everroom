import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { stayAlone } from '../alone.js';

test.beforeEach(async ({ page }) => {
	await stayAlone(page);
	// the world is drawn by software WebGL here: loading and walking take most of the default 30 s
	test.slow();
	await page.addInitScript(() => {
		localStorage.setItem('everroom.look', JSON.stringify({ v: 1, animal: 'hare', scarf: 'fjord' }));
	});
});

test('the home page leads into the town', async ({ page }) => {
	await page.goto('/');
	await page.getByRole('link', { name: 'Kliv in' }).click();
	await expect(page).toHaveURL(/\/town\/?$/, { timeout: 30_000 });
	await expect(page.getByRole('heading', { level: 1, name: 'Torget' })).toBeVisible({ timeout: 30_000 });
	await expect(page.getByText('Du har kommit till torget')).toBeVisible();
});

test('the English home page leads into the English town', async ({ page }) => {
	await page.goto('/en/');
	await page.getByRole('link', { name: 'Step inside' }).click();
	await expect(page).toHaveURL(/\/en\/town\/?$/, { timeout: 30_000 });
	await expect(page.getByRole('heading', { level: 1, name: 'The square' })).toBeVisible({ timeout: 30_000 });
});

test('the town is drawn in 3D, described for screen readers', async ({ page }) => {
	await page.goto('/town');
	await expect(page.getByRole('img', { name: /Staden i 3D/ })).toBeVisible();
	await expect(page.getByText('Tänder gatlyktorna')).toBeHidden({ timeout: 60_000 });
	await expect(page.locator('canvas')).toHaveAttribute('width', /\d+/);
	await expect(page.getByRole('button', { name: 'Byt djur eller halsduk' })).toBeVisible();
});

test('a guest steps out of the café and sits down on a bench by the fountain', async ({ page }) => {
	await page.goto('/cafe');
	await page.getByRole('button', { name: 'Gå ut på torget' }).click();
	// leaving the café's world for the town's takes a while under software WebGL
	await expect(page.getByRole('heading', { level: 1, name: 'Torget' })).toBeVisible({ timeout: 30_000 });
	await expect(page.getByText('Tänder gatlyktorna')).toBeHidden({ timeout: 60_000 });
	// the guest stands on the café's steps, a few metres from the fountain
	await page
		.getByRole('list', { name: 'Bänkarna runt fontänen', exact: true })
		.getByRole('button', { name: 'Plats 1' })
		.click();
	await expect(page.getByRole('status')).toHaveText('Du sitter: Bänkarna runt fontänen, plats 1.', {
		timeout: 60_000,
	});
	await page.getByRole('button', { name: 'Res dig' }).click();
	await expect(page.getByRole('status')).toHaveText('Du står i stan.', { timeout: 10_000 });
});

test('the button in the picture walks a guest into the café', async ({ page }) => {
	await page.goto('/town');
	await page.getByRole('button', { name: 'Till kaféet' }).click({ timeout: 60_000 });
	await expect(page).toHaveURL(/\/cafe\/?$/, { timeout: 80_000 });
});

test('the map shows the town and walks the guest to a place', async ({ page }) => {
	await page.goto('/town');
	await page.getByRole('button', { name: 'Karta' }).click({ timeout: 60_000 });
	const map = page.getByRole('dialog', { name: 'Karta' });
	await expect(map).toBeVisible();
	const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
	expect(results.violations).toEqual([]);
	await map.getByRole('button', { name: 'Fontänen' }).click();
	await expect(map).toBeHidden();
	await expect(page.getByRole('status')).toHaveText('Du går dit.', { timeout: 10_000 });
	await expect(page.getByRole('status')).toHaveText('Du står i stan.', { timeout: 60_000 });
});

test('the good news on the square can be read from the page and found on the map', async ({ page }) => {
	await page.goto('/town');
	await page.getByRole('button', { name: 'Läs dagens goda nyheter' }).click({ timeout: 60_000 });
	const news = page.getByRole('dialog', { name: 'Goda nyheter' });
	await expect(news.getByRole('heading', { name: 'Uttern är tillbaka i ån' })).toBeInViewport();
	await expect(news.getByRole('heading', { name: 'Goda nyheter' })).toBeInViewport();
	await expect(news.getByRole('article')).toHaveCount(5);
	const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
	expect(results.violations).toEqual([]);
	await news.getByRole('button', { name: 'Stäng nyheterna' }).click();
	await expect(news).toBeHidden();
	await page.getByRole('button', { name: 'Karta' }).click({ timeout: 60_000 });
	await page.getByRole('dialog', { name: 'Karta' }).getByRole('button', { name: 'Goda nyheter' }).click();
	await expect(news).toBeVisible();
});

test('without WebGL the town is still there as a list, door included', async ({ page }) => {
	await page.addInitScript(() => {
		const original: unknown = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext')?.value;
		Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
			value(this: HTMLCanvasElement, id: string, ...rest: unknown[]): unknown {
				if (id.startsWith('webgl') || typeof original !== 'function') return null;
				return Reflect.apply(original, this, [id, ...rest]) as unknown;
			},
		});
	});
	await page.goto('/town');
	await expect(page.getByText('Din webbläsare kan inte visa staden i 3D')).toBeVisible({ timeout: 30_000 });
	await page
		.getByRole('list', { name: 'Bänkarna på Storgatan', exact: true })
		.getByRole('button', { name: 'Plats 2' })
		.click();
	await expect(page.getByRole('status')).toHaveText('Du sitter: Bänkarna på Storgatan, plats 2.');
	// the terrace over the stream has tables, each its own list of chairs
	await page
		.getByRole('list', { name: 'Bordet mitt på bryggan', exact: true })
		.getByRole('button', { name: 'Plats 4' })
		.click();
	await expect(page.getByRole('status')).toHaveText('Du sitter: Bordet mitt på bryggan, plats 4.');
	await page.getByRole('button', { name: 'Gå in på kaféet' }).click();
	await expect(page).toHaveURL(/\/cafe\/?$/);
});

for (const path of ['/town', '/en/town']) {
	test(`${path} has no accessibility violations (WCAG 2.2 AA)`, async ({ page }) => {
		await page.goto(path);
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
		const results = await new AxeBuilder({ page })
			.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
			.analyze();
		expect(results.violations).toEqual([]);
	});
}
