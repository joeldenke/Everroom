import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { choose, closeActions, findSeat, openActions, stayAlone } from '../alone.js';

// these guests have chosen before (picker.e2e.ts covers the first visit)
test.beforeEach(async ({ page }) => {
	await stayAlone(page);
	// the world is drawn by software WebGL here, a screenful of it, and GitHub's runners need several times what a
	// cloud session does: loading two places and walking between them took more than 90 s there
	test.setTimeout(400_000);
	await page.addInitScript(() => {
		localStorage.setItem('everroom.look', JSON.stringify({ v: 1, animal: 'badger', scarf: 'moss' }));
	});
});

test('the café is a door on the square, and its door leads back out onto the square', async ({ page }) => {
	await page.goto('/town');
	await choose(page, 'Gå in på kaféet');
	await expect(page).toHaveURL(/\/cafe\/?$/, { timeout: 120_000 });
	await expect(page.getByRole('heading', { level: 1, name: 'Kaféet' })).toBeVisible();
	await choose(page, 'Gå ut på torget');
	await expect(page).toHaveURL(/\/town\/?$/, { timeout: 120_000 });
	await expect(page.getByRole('heading', { level: 1, name: 'Torget' })).toBeVisible({ timeout: 120_000 });
});

test('the English café opens onto the English square', async ({ page }) => {
	await page.goto('/en/cafe');
	await expect(page.getByRole('heading', { level: 1, name: 'The café' })).toBeVisible();
	await page.getByRole('button', { name: 'Do something' }).click();
	await page.getByRole('button', { name: 'Step out onto the square' }).click();
	await expect(page).toHaveURL(/\/en\/town\/?$/, { timeout: 120_000 });
	await expect(page.getByRole('heading', { level: 1, name: 'The square' })).toBeVisible({ timeout: 120_000 });
});

test('the café is drawn in 3D, described for screen readers', async ({ page }) => {
	await page.goto('/cafe');
	await expect(page.getByRole('img', { name: /Kaféet i 3D/ })).toBeVisible();
	await expect(page.getByText('Tänder lampan')).toBeHidden({ timeout: 120_000 });
	await expect(page.locator('canvas')).toHaveAttribute('width', /\d+/);
});

test('a guest sits down from the list of places and stands up again', async ({ page }) => {
	await page.goto('/cafe');
	await (await findSeat(page, 'Bordet vid dörren', 'Plats 1')).click();
	// the guest walks there first, then sits
	await expect(page.getByRole('status')).toHaveText('Du sitter: Bordet vid dörren, plats 1.', { timeout: 120_000 });
	await choose(page, 'Res dig');
	await expect(page.getByRole('status')).toHaveText('Du står i kaféet.', { timeout: 120_000 });
});

test('a guest orders coffee, walks to the counter for it and puts the cup down', async ({ page }) => {
	await page.goto('/cafe');
	await expect(page.getByText('Tänder lampan')).toBeHidden({ timeout: 120_000 });
	await choose(page, 'Ta en kaffe');
	await expect(page.getByText('Du har en kopp kaffe.', { exact: true })).toBeVisible({ timeout: 120_000 });
	await choose(page, 'Ställ ifrån dig koppen');
	await expect(page.getByText('Du har en kopp kaffe.', { exact: true })).toBeHidden();
});

test('without WebGL the café is still there as a list', async ({ page }) => {
	await page.addInitScript(() => {
		const original: unknown = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext')?.value;
		Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
			value(this: HTMLCanvasElement, id: string, ...rest: unknown[]): unknown {
				if (id.startsWith('webgl') || typeof original !== 'function') return null;
				return Reflect.apply(original, this, [id, ...rest]) as unknown;
			},
		});
	});
	await page.goto('/cafe');
	await expect(page.getByText('Din webbläsare kan inte visa kaféet i 3D')).toBeVisible({ timeout: 120_000 });
	await (await findSeat(page, 'Fönstersoffan', 'Plats 2')).click();
	await expect(page.getByRole('status')).toHaveText('Du sitter: Fönstersoffan, plats 2.');
});

for (const path of ['/cafe', '/en/cafe']) {
	test(`${path} has no accessibility violations (WCAG 2.2 AA)`, async ({ page }) => {
		await page.goto(path);
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
		const results = await new AxeBuilder({ page })
			.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
			.analyze();
		expect(results.violations).toEqual([]);
	});
}

test('the thumb stick gets a seated guest up and walking', async ({ page }) => {
	await page.goto('/cafe');
	await expect(page.getByText('Tänder lampan')).toBeHidden({ timeout: 120_000 });
	await (await findSeat(page, 'Bordet vid dörren', 'Plats 2')).click();
	await expect(page.getByRole('status')).toHaveText(/Du sitter/, { timeout: 120_000 });
	const stick = page.locator('.stick');
	const box = await stick.boundingBox();
	expect(box).not.toBeNull();
	if (!box) return;
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width / 2, box.y, { steps: 5 });
	await expect(page.getByRole('status')).toHaveText('Du står i kaféet.', { timeout: 120_000 });
	await page.mouse.up();
});

test('the picture has one button for every choice, with nothing below it', async ({ page }) => {
	await page.goto('/cafe');
	await expect(page.getByText('Tänder lampan')).toBeHidden({ timeout: 120_000 });
	expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
	await expect(page.locator('main button:visible:not([tabindex="-1"])')).toHaveCount(2);

	const sheet = await openActions(page);
	// all of it is in sight on a small phone, and big enough for a thumb
	expect(await sheet.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0);
	for (const button of await sheet.getByRole('button').all()) {
		const box = await button.boundingBox();
		expect(box?.height).toBeGreaterThanOrEqual(44);
		expect(box?.width).toBeGreaterThanOrEqual(44);
	}
	await closeActions(page);
	await expect(page.getByRole('dialog')).toBeHidden();
	await openActions(page);
	await page.mouse.click(180, 40);
	await expect(page.getByRole('dialog')).toBeHidden();
});

test('the pages of the action sheet have no accessibility violations (WCAG 2.2 AA)', async ({ page }) => {
	await page.goto('/cafe');
	await expect(page.getByText('Tänder lampan')).toBeHidden({ timeout: 120_000 });
	const sheet = await openActions(page);
	for (const view of ['Sätt dig', 'Mer']) {
		await sheet.getByRole('button', { name: view }).click();
		const results = await new AxeBuilder({ page })
			.withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
			.analyze();
		expect(results.violations).toEqual([]);
		await page.getByRole('button', { name: 'Tillbaka' }).click();
	}
});

test('the map in the café leads out to a place in town', async ({ page }) => {
	await page.goto('/cafe');
	await page.getByRole('button', { name: 'Karta' }).click();
	await page.getByRole('dialog', { name: 'Karta' }).getByRole('button', { name: 'Fontänen' }).click();
	await expect(page).toHaveURL(/\/town\/?$/, { timeout: 120_000 });
	await expect(page.getByRole('status')).toHaveText('Du går dit.', { timeout: 120_000 });
});

test('dragging the picture turns the camera without walking', async ({ page }) => {
	await page.goto('/cafe');
	await expect(page.getByText('Tänder lampan')).toBeHidden({ timeout: 30_000 });
	await page.mouse.move(100, 330);
	await page.mouse.down();
	await page.mouse.move(280, 330, { steps: 5 });
	await page.mouse.up();
	await expect(page.getByRole('status')).toHaveText('Du står i kaféet.');
});
