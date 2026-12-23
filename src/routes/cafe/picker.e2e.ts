import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stayAlone } from '../alone.js';

test.beforeEach(({ page }) => stayAlone(page));

// the world is drawn by software WebGL here: loading it takes most of the default 30 s
test.beforeEach(() => {
	test.slow();
});

const stored = (page: Page) => page.evaluate(() => localStorage.getItem('everroom.look'));
const axe = (page: Page) =>
	new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();

test('the first time, the guest chooses an animal and a scarf before stepping in, and it is kept', async ({ page }) => {
	await page.goto('/cafe');
	await expect(page.getByRole('heading', { name: 'Vem är du i dag?' })).toBeVisible();
	await expect(page.getByRole('radio', { name: 'Grävling' })).toBeChecked();
	await expect(page.getByText('Ditt val sparas i den här webbläsaren')).toBeVisible();
	// the preview names what it shows
	await expect(page.getByRole('img', { name: /Grävling med halsduk, färg: mossgrön/ })).toBeVisible();

	await page.getByRole('radio', { name: 'Hare', exact: true }).check();
	await page.getByRole('radio', { name: 'Fjordblå' }).check();
	await expect(page.getByRole('img', { name: /Hare med halsduk, färg: fjordblå/ })).toBeVisible();
	await page.getByRole('button', { name: 'Kliv in' }).click();

	await expect(page.getByRole('img', { name: /Kaféet i 3D/ })).toBeVisible();
	expect(JSON.parse((await stored(page)) ?? 'null')).toEqual({ v: 1, animal: 'hare', scarf: 'fjord' });

	await page.reload();
	await expect(page.getByRole('img', { name: /Kaféet i 3D/ })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Vem är du i dag?' })).toBeHidden();
});

test('the guest changes animal from inside the café, or thinks better of it', async ({ page }) => {
	await page.addInitScript(() => {
		if (!sessionStorage.getItem('seeded')) {
			localStorage.setItem('everroom.look', JSON.stringify({ v: 1, animal: 'fox', scarf: 'orchid' }));
			sessionStorage.setItem('seeded', '1');
		}
	});
	await page.goto('/cafe');
	await expect(page.getByText('Tänder lampan')).toBeHidden({ timeout: 30_000 });

	await page.getByRole('button', { name: 'Byt djur eller halsduk' }).click();
	const dialog = page.getByRole('dialog', { name: 'Vem är du i dag?' });
	await expect(dialog).toBeVisible();
	await expect(dialog.getByRole('radio', { name: 'Räv', exact: true })).toBeChecked();
	await expect(dialog.getByRole('radio', { name: 'Orkidé' })).toBeChecked();
	await dialog.getByRole('radio', { name: 'Grävling' }).check();
	await page.keyboard.press('Escape');
	await expect(dialog).toBeHidden();
	expect(JSON.parse((await stored(page)) ?? 'null')).toMatchObject({ animal: 'fox', scarf: 'orchid' });

	await page.getByRole('button', { name: 'Byt djur eller halsduk' }).click();
	await dialog.getByRole('radio', { name: 'Grävling' }).check();
	await dialog.getByRole('radio', { name: 'Lampgul' }).check();
	await dialog.getByRole('button', { name: 'Klar' }).click();
	await expect(dialog).toBeHidden();
	expect(JSON.parse((await stored(page)) ?? 'null')).toEqual({ v: 1, animal: 'badger', scarf: 'lamplight' });
});

test('the picker works with the keyboard alone', async ({ page }) => {
	await page.goto('/cafe');
	const fox = page.getByRole('radio', { name: 'Räv', exact: true });
	await page.getByRole('radio', { name: 'Grävling' }).focus();
	await page.keyboard.press('ArrowLeft');
	await expect(fox).toBeChecked();
	await expect(fox).toBeFocused();
	await page.keyboard.press('Tab');
	await expect(page.getByRole('radio', { name: 'Mossgrön' })).toBeFocused();
	await page.keyboard.press('ArrowRight');
	await expect(page.getByRole('radio', { name: 'Orkidé' })).toBeChecked();
	await page.keyboard.press('Tab');
	await expect(page.getByRole('button', { name: 'Kliv in' })).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('img', { name: /Kaféet i 3D/ })).toBeVisible();
	expect(JSON.parse((await stored(page)) ?? 'null')).toEqual({ v: 1, animal: 'fox', scarf: 'orchid' });
});

test('the English picker speaks English', async ({ page }) => {
	await page.goto('/en/cafe');
	await expect(page.getByRole('heading', { name: 'Who are you today?' })).toBeVisible();
	await page.getByRole('radio', { name: 'Fox' }).check();
	await page.getByRole('button', { name: 'Step inside' }).click();
	await expect(page.getByRole('button', { name: 'Change animal or scarf' })).toBeVisible({ timeout: 30_000 });
});

test('a browser that keeps nothing still lets the guest choose, and says so', async ({ page }) => {
	await page.addInitScript(() => {
		Storage.prototype.setItem = () => {
			throw new Error('QuotaExceededError');
		};
	});
	await page.goto('/cafe');
	await expect(page.getByText('Den här webbläsaren sparar inte ditt val')).toBeVisible();
	await page.getByRole('button', { name: 'Kliv in' }).click();
	await expect(page.getByRole('img', { name: /Kaféet i 3D/ })).toBeVisible();
});

test('the picker has no accessibility violations, on the page or in its dialog (WCAG 2.2 AA)', async ({ page }) => {
	await page.goto('/cafe');
	await expect(page.getByRole('heading', { name: 'Vem är du i dag?' })).toBeVisible();
	expect((await axe(page)).violations).toEqual([]);

	await page.getByRole('button', { name: 'Kliv in' }).click();
	await expect(page.getByText('Tänder lampan')).toBeHidden({ timeout: 30_000 });
	await page.getByRole('button', { name: 'Byt djur eller halsduk' }).click();
	await expect(page.getByRole('dialog')).toBeVisible();
	expect((await axe(page)).violations).toEqual([]);
});
