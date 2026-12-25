import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { openMenu, stayAlone } from '../alone.js';

// these guests have chosen before (picker.e2e.ts covers the first visit)
test.beforeEach(async ({ page }) => {
	await stayAlone(page);
	// the world is drawn by software WebGL here: loading and walking take most of the default 30 s
	test.slow();
	await page.addInitScript(() => {
		localStorage.setItem('everroom.look', JSON.stringify({ v: 1, animal: 'badger', scarf: 'moss' }));
	});
});

test('the café is a door on the square, and its door leads back out onto the square', async ({ page }) => {
	await page.goto('/town');
	await openMenu(page);
	await page.getByRole('button', { name: 'Gå in på kaféet' }).click();
	await expect(page).toHaveURL(/\/cafe\/?$/);
	await expect(page.getByRole('heading', { level: 1, name: 'Kaféet' })).toBeVisible();
	await openMenu(page);
	await expect(page.getByText('Välkommen in!')).toBeVisible();
	await page.getByRole('button', { name: 'Gå ut på torget' }).click();
	await expect(page).toHaveURL(/\/town\/?$/, { timeout: 30_000 });
	await expect(page.getByRole('heading', { level: 1, name: 'Torget' })).toBeVisible({ timeout: 30_000 });
});

test('the English café opens onto the English square', async ({ page }) => {
	await page.goto('/en/cafe');
	await expect(page.getByRole('heading', { level: 1, name: 'The café' })).toBeVisible();
	await openMenu(page);
	await page.getByRole('button', { name: 'Step out onto the square' }).click();
	await expect(page).toHaveURL(/\/en\/town\/?$/, { timeout: 30_000 });
	await expect(page.getByRole('heading', { level: 1, name: 'The square' })).toBeVisible({ timeout: 30_000 });
});

test('the café is drawn in 3D, described for screen readers', async ({ page }) => {
	await page.goto('/cafe');
	await expect(page.getByRole('img', { name: /Kaféet i 3D/ })).toBeVisible();
	await expect(page.getByText('Tänder lampan')).toBeHidden({ timeout: 30_000 });
	await expect(page.locator('canvas')).toHaveAttribute('width', /\d+/);
});

test('a guest sits down from the list of places and stands up again', async ({ page }) => {
	await page.goto('/cafe');
	await openMenu(page);
	const doorTable = page.getByRole('heading', { level: 3, name: 'Bordet vid dörren' });
	await expect(doorTable).toBeVisible();
	const seat = page
		.getByRole('list', { name: 'Bordet vid dörren', exact: true })
		.getByRole('button', { name: 'Plats 1' });
	await seat.click();
	// the guest walks there first, then sits
	await expect(page.getByRole('status')).toHaveText('Du sitter: Bordet vid dörren, plats 1.', { timeout: 30_000 });
	// the menu gave way, so that the guest is seen walking
	await expect(seat).toBeHidden();
	await openMenu(page);
	await expect(seat).toHaveAttribute('aria-pressed', 'true');
	await page.keyboard.press('Escape');
	await expect(page.getByRole('button', { name: 'Meny', exact: true })).toBeFocused();
	await page.getByRole('button', { name: 'Res dig' }).click();
	await expect(page.getByRole('status')).toHaveText('Du står i kaféet.', { timeout: 10_000 });
	await openMenu(page);
	await expect(seat).toHaveAttribute('aria-pressed', 'false');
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
	await expect(page.getByText('Din webbläsare kan inte visa kaféet i 3D')).toBeVisible({ timeout: 30_000 });
	const seat = page
		.getByRole('list', { name: 'Fönstersoffan', exact: true })
		.getByRole('button', { name: 'Plats 2' });
	await seat.click();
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
		await openMenu(page);
		const menu = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
		expect(menu.violations).toEqual([]);
	});
}

test('the thumb stick gets a seated guest up and walking', async ({ page }) => {
	await page.goto('/cafe');
	await expect(page.getByText('Tänder lampan')).toBeHidden({ timeout: 30_000 });
	await openMenu(page);
	await page
		.getByRole('list', { name: 'Bordet vid dörren', exact: true })
		.getByRole('button', { name: 'Plats 2' })
		.click();
	await expect(page.getByRole('status')).toHaveText(/Du sitter/, { timeout: 30_000 });
	const stick = page.locator('.stick');
	const box = await stick.boundingBox();
	expect(box).not.toBeNull();
	if (!box) return;
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width / 2, box.y, { steps: 5 });
	await expect(page.getByRole('status')).toHaveText('Du står i kaféet.', { timeout: 10_000 });
	await page.mouse.up();
});

test('the picture fills the screen, and dragging it turns the camera without walking', async ({ page }) => {
	await page.goto('/cafe');
	await expect(page.getByText('Tänder lampan')).toBeHidden({ timeout: 30_000 });
	expect(await page.locator('canvas').boundingBox()).toEqual({ x: 0, y: 0, width: 360, height: 740 });
	expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(740);
	await page.mouse.move(100, 330);
	await page.mouse.down();
	await page.mouse.move(280, 330, { steps: 5 });
	await page.mouse.up();
	await expect(page.getByRole('status')).toHaveText('Du står i kaféet.');
});
