import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { choose, closeActions, findSeat, openActions, stayAlone } from '../alone.js';

test.beforeEach(async ({ page }) => {
	await stayAlone(page);
	// the world is drawn by software WebGL here, which GitHub's runners do several times slower than a cloud session
	test.setTimeout(400_000);
	await page.addInitScript(() => {
		localStorage.setItem('everroom.look', JSON.stringify({ v: 1, animal: 'fox', scarf: 'lamplight' }));
	});
});

const lit = (page: Page) => expect(page.getByText('Tänder glödlamporna')).toBeHidden({ timeout: 120_000 });
const axe = (page: Page) =>
	new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();

test('the games hall is a door on the square, and its door leads back out', async ({ page }) => {
	await page.goto('/town');
	await expect(page.getByText('Tänder gatlyktorna')).toBeHidden({ timeout: 120_000 });
	await choose(page, 'Gå in i spelhallen');
	await expect(page).toHaveURL(/\/hall\/?$/, { timeout: 120_000 });
	await expect(page.getByRole('heading', { level: 1, name: 'Spelhallen' })).toBeVisible({ timeout: 120_000 });
	await lit(page);
	await choose(page, 'Gå ut på torget');
	await expect(page.getByRole('heading', { level: 1, name: 'Torget' })).toBeVisible({ timeout: 120_000 });
});

test('a guest practises alone in the picture: draws back, lets go, and the puck glides up the board', async ({
	page,
}) => {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await page.goto('/hall');
	await lit(page);
	await choose(page, 'Spela shuffleboard');
	await expect(page.getByRole('status')).toHaveText(/^Du är vid shuffleboarden, plats \d\.$/, { timeout: 120_000 });
	const score = page.locator('.score');
	await expect(score).toHaveText('Öva så länge: dra bakåt och släpp.');
	await page.mouse.move(180, 480);
	await page.mouse.down();
	await page.mouse.move(180, 560, { steps: 4 });
	await page.mouse.move(180, 615, { steps: 4 });
	await page.mouse.up();
	await choose(page, 'Skjut med reglage');
	const sheet = page.getByRole('dialog');
	await expect(sheet.getByRole('listitem')).toHaveCount(1, { timeout: 120_000 });
	await expect(sheet.getByRole('listitem')).toHaveText(/^Röd puck, värd \d, \d+ cm från bortre kanten$/);
	expect((await axe(page)).violations).toEqual([]);
	await closeActions(page);
	await choose(page, 'Lämna bordet');
	await expect(page.getByRole('status')).toHaveText('Du står i spelhallen.', { timeout: 120_000 });
	expect(errors).toEqual([]);
});

test('a guest practises air hockey alone in the picture, with a finger and with the arrow keys', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await page.goto('/hall');
	await lit(page);
	await choose(page, 'Spela airhockey');
	await expect(page.getByRole('status')).toHaveText('Du är vid airhockeybordet, plats 1.', { timeout: 120_000 });
	await expect(page.locator('.bar')).toHaveText('Öva så länge: dra klubban med fingret.', { timeout: 120_000 });
	await expect(page.locator('.stick')).toBeHidden();
	await page.mouse.move(180, 600);
	await page.mouse.down();
	await page.mouse.move(180, 420, { steps: 4 });
	await page.mouse.up();
	await page.keyboard.press('ArrowLeft', { delay: 200 });
	expect((await axe(page)).violations).toEqual([]);
	// the arrow keys did not walk the guest away
	await expect(page.getByRole('status')).toHaveText('Du är vid airhockeybordet, plats 1.');
	await choose(page, 'Lämna bordet');
	await expect(page.getByRole('status')).toHaveText('Du står i spelhallen.', { timeout: 120_000 });
	expect(errors).toEqual([]);
});

test('without WebGL the games hall is still there, and the board is played with sliders', async ({ page }) => {
	await page.addInitScript(() => {
		const original: unknown = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext')?.value;
		Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
			value(this: HTMLCanvasElement, id: string, ...rest: unknown[]): unknown {
				if (id.startsWith('webgl') || typeof original !== 'function') return null;
				return Reflect.apply(original, this, [id, ...rest]) as unknown;
			},
		});
	});
	await page.goto('/hall');
	await expect(page.getByText('Din webbläsare kan inte visa spelhallen i 3D')).toBeVisible({ timeout: 120_000 });
	await (await findSeat(page, 'Shuffleboarden', 'Plats 2')).click();
	await expect(page.getByRole('status')).toHaveText('Du är vid shuffleboarden, plats 2.');
	await choose(page, 'Skjut med reglage');
	const sheet = page.getByRole('dialog');
	await expect(sheet).toContainText('Banan är tom.');
	await sheet.getByRole('slider', { name: /^Kraft/ }).fill('600');
	await expect(sheet.getByRole('slider', { name: 'Kraft: 60 procent' })).toBeVisible();
	await sheet.getByRole('button', { name: 'Skjut', exact: true }).click();
	await openActions(page);
	await page.getByRole('dialog').getByRole('button', { name: 'Skjut med reglage' }).click();
	await expect(sheet.getByRole('listitem')).toHaveCount(1, { timeout: 120_000 });
});

for (const path of ['/hall', '/en/hall']) {
	test(`${path} has no accessibility violations (WCAG 2.2 AA)`, async ({ page }) => {
		await page.goto(path);
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
		expect((await axe(page)).violations).toEqual([]);
	});
}
