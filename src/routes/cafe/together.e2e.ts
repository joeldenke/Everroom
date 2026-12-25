import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { openMenu } from '../alone.js';

// Two guests in two browsers meet in a real room (the built Worker in workerd). They use the list instead of the 3D
// view: it holds everything the view does, and software WebGL is slow. One test at a time: they share the café.
test.describe.configure({ mode: 'serial' });
test.setTimeout(60_000);
test.use({ actionTimeout: 10_000 });

async function comeIn(browser: Browser, animal: string, scarf: string, path = '/cafe'): Promise<Page> {
	const context = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
	const page = await context.newPage();
	await page.addInitScript(
		(look) => {
			localStorage.setItem('everroom.look', JSON.stringify({ v: 1, ...look }));
			const original: unknown = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext')?.value;
			Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
				value(this: HTMLCanvasElement, id: string, ...rest: unknown[]): unknown {
					if (id.startsWith('webgl') || typeof original !== 'function') return null;
					return Reflect.apply(original, this, [id, ...rest]) as unknown;
				},
			});
		},
		{ animal, scarf },
	);
	await page.goto(path);
	await expect(page.getByRole('heading', { name: 'Tillsammans här' })).toBeVisible({ timeout: 20_000 });
	return page;
}
const seat = (page: Page, table: string, name: string) =>
	page.getByRole('list', { name: table, exact: true }).getByRole('button', { name, exact: true });
const guests = (page: Page) => page.getByRole('list', { name: 'Gäster här' });
const news = (page: Page) => page.getByRole('log');

const HARE = 'En hare med fjordblå halsduk';
const FOX = 'En räv med lampgul halsduk';
// a table each: a guest whose browser just closes keeps its chair for two minutes
const CARD_TABLE = 'Fönsterbordet närmast disken';
const OTHER_TABLE = 'Fönsterbordet närmast dörren';
const TABLE = 'Fönsterbordet i mitten, vid orkidén';

test('two guests meet, sit at the same table, wave and say hi', async ({ browser }) => {
	const hare = await comeIn(browser, 'hare', 'fjord');
	const fox = await comeIn(browser, 'fox', 'lamplight');
	await expect(news(hare)).toHaveText(`${FOX} kom in.`);
	await expect(guests(fox)).toContainText(HARE);
	// no phrases away from a table
	await expect(hare.getByRole('button', { name: 'Hej!' })).toBeHidden();

	await seat(hare, TABLE, 'Plats 1').click();
	await expect(guests(fox)).toContainText(`sitter: ${TABLE}`);
	await seat(fox, TABLE, 'Plats 1, upptagen').press('Enter');
	await expect(news(fox)).toHaveText('Den platsen är upptagen.');
	await seat(fox, TABLE, 'Plats 2').click();
	await expect(fox.getByRole('status')).toHaveText(`Du sitter: ${TABLE}, plats 2.`);

	await hare.getByRole('button', { name: 'Vinka' }).click();
	await expect(news(fox)).toHaveText(`${HARE} vinkar.`);
	await fox.getByRole('button', { name: 'Hej!' }).click();
	await expect(news(hare)).toHaveText(`${FOX}: Hej!`);

	// the chair is kept over a reload
	await hare.reload();
	await expect(hare.getByRole('status')).toHaveText(`Du sitter: ${TABLE}, plats 1.`, { timeout: 20_000 });
	await hare.getByRole('button', { name: 'Res dig' }).click();
	await expect(seat(fox, TABLE, 'Plats 1')).toBeVisible();
	await hare.context().close();
	await fox.context().close();
});

/** Plays one turn the way a guest would, and returns whether it was this guest's turn. */
async function playTurn(page: Page): Promise<boolean> {
	const game = page.getByRole('region', { name: 'Vändtia' });
	if (!(await game.getByText(/^Din tur\./).isVisible())) return false;
	const before = await news(page).innerText();
	const card = game.getByRole('list', { name: 'Din hand' }).locator('button[aria-disabled="false"]').first();
	if ((await card.count()) > 0) {
		await card.click();
		await game.getByRole('button', { name: 'Lägg', exact: true }).click();
	} else await game.getByRole('button', { name: 'Ta upp högen' }).click();
	// the room has answered
	await expect(news(page)).not.toHaveText(before);
	return true;
}

test('two guests play vändtia while a third watches, and one more', async ({ browser }) => {
	const hare = await comeIn(browser, 'hare', 'wood');
	const fox = await comeIn(browser, 'fox', 'moss');
	const badger = await comeIn(browser, 'badger', 'fjord');
	const [hareName, foxName] = ['En hare med träbrun halsduk', 'En räv med mossgrön halsduk'];
	await expect(hare.getByRole('button', { name: 'Föreslå vändtia' })).toBeHidden();
	await seat(hare, CARD_TABLE, 'Plats 1').click();
	await seat(fox, CARD_TABLE, 'Plats 2').click();
	await seat(badger, CARD_TABLE, 'Plats 3').click();
	await hare.getByRole('button', { name: 'Föreslå vändtia' }).click();
	await expect(news(fox)).toHaveText(`${hareName} föreslår vändtia.`);
	await fox.getByRole('button', { name: 'Var med', exact: true }).click();
	await expect(news(hare)).toHaveText(`${foxName} är med.`);
	await hare.getByRole('button', { name: 'Börja spela' }).click();

	const hand = (page: Page) => page.getByRole('list', { name: 'Din hand' }).getByRole('button');
	const open = (page: Page) => page.getByRole('list', { name: 'Dina öppna kort' }).getByRole('button');
	await expect(hand(hare)).toHaveCount(3);
	await expect(badger.getByText('Du tittar på.')).toBeVisible();
	await expect(hand(badger)).toHaveCount(0);

	// a card in the hand changes place with one on the table
	const mine = (await hand(hare).first().getAttribute('aria-label')) ?? '';
	await hand(hare).first().click();
	await open(hare).first().click();
	await expect(open(hare).and(hare.getByRole('button', { name: mine, exact: true }))).toBeVisible();
	const axe = await new AxeBuilder({ page: hare }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
	expect(axe.violations).toEqual([]);
	await hare.getByRole('button', { name: 'Jag är klar' }).click();
	await fox.getByRole('button', { name: 'Jag är klar' }).click();
	await expect(news(badger)).toContainText('har lägst kort och börjar.');

	for (let turns = 0; turns < 8; turns++)
		await expect(async () => {
			expect((await playTurn(hare)) || (await playTurn(fox))).toBe(true);
		}).toPass({ timeout: 10_000 });
	await expect(news(badger)).toContainText(/(hare|räv) med/);

	// the hand is there again after a reload
	const cards = await hand(hare).evaluateAll((all) => all.map((b) => b.getAttribute('aria-label')));
	await hare.reload();
	await expect(hand(hare)).toHaveCount(cards.length, { timeout: 20_000 });
	expect(await hand(hare).evaluateAll((all) => all.map((b) => b.getAttribute('aria-label')))).toEqual(cards);

	await fox.getByRole('button', { name: 'Res dig' }).click();
	await expect(hare.getByRole('heading', { name: 'Spelet är slut' })).toBeVisible();
	await hare.getByRole('button', { name: 'En gång till?' }).first().click();
	await badger.getByRole('button', { name: 'Var med', exact: true }).click();
	await hare.getByRole('button', { name: 'Börja spela' }).click();
	await expect(hand(badger)).toHaveCount(3);
	for (const page of [hare, fox, badger]) await page.context().close();
});

test('a block hides both, holds the next time and can be undone', async ({ browser }) => {
	const hare = await comeIn(browser, 'hare', 'orchid');
	const fox = await comeIn(browser, 'fox', 'wood');
	const hareName = 'En hare med orkidérosa halsduk';
	const foxName = 'En räv med träbrun halsduk';
	await guests(hare).getByRole('button', { name: foxName }).click();
	await hare.getByRole('button', { name: 'Blockera', exact: true }).click();
	await expect(hare.getByRole('button', { name: `Sluta blockera ${foxName}` })).toBeVisible();
	await expect(hare.getByRole('button', { name: `${foxName}: blockera eller rapportera` })).toBeHidden();
	await expect(fox.getByRole('button', { name: `${hareName}: blockera eller rapportera` })).toBeHidden();

	await hare.reload();
	await expect(hare.getByRole('button', { name: `Sluta blockera ${foxName}` })).toBeVisible({ timeout: 20_000 });
	await expect(hare.getByRole('button', { name: 'Vinka' })).toBeVisible();
	await expect(hare.getByRole('button', { name: `${foxName}: blockera eller rapportera` })).toBeHidden();
	await hare.getByRole('button', { name: `Sluta blockera ${foxName}` }).click();
	await expect(guests(hare)).toContainText(foxName);
	await expect(guests(fox)).toContainText(hareName);
	await hare.context().close();
	await fox.context().close();
});

test('a report reaches the owner, behind a password, and blocks the guest', async ({ browser }) => {
	const badger = await comeIn(browser, 'badger', 'linen');
	const fox = await comeIn(browser, 'fox', 'orchid');
	await expect(guests(badger)).toContainText('En räv med orkidérosa halsduk');
	await fox.getByRole('button', { name: 'Applådera' }).click();
	await expect(news(badger)).toContainText('applåderar');
	await guests(badger).getByRole('button', { name: 'En räv med orkidérosa halsduk' }).click();
	const axe = await new AxeBuilder({ page: badger })
		.withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
		.analyze();
	expect(axe.violations).toEqual([]);
	await badger.getByRole('radio', { name: 'Stör eller är i vägen' }).check();
	await badger.getByRole('button', { name: 'Skicka rapporten' }).click();
	await expect(news(badger)).toHaveText('Tack. Rapporten är mottagen.');
	await expect(badger.getByRole('button', { name: /Sluta blockera/ })).toBeVisible();

	await badger.goto('/reports');
	await badger.getByLabel('Lösenord').fill('gissning');
	await badger.getByRole('button', { name: 'Visa rapporter' }).click();
	await expect(badger.getByRole('status')).toHaveText('Fel lösenord.');
	await badger.getByLabel('Lösenord').fill('e2e-desk');
	await badger.getByRole('button', { name: 'Visa rapporter' }).click();
	const report = badger.getByRole('listitem').filter({ hasText: 'En räv med orkidérosa halsduk' }).first();
	await expect(report).toContainText('Stör eller är i vägen');
	await expect(report).toContainText('Applådera');
	const desk = await new AxeBuilder({ page: badger })
		.withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
		.analyze();
	expect(desk.violations).toEqual([]);
	await badger.context().close();
	await fox.context().close();
});

test('a lost connection is said plainly, and the guest comes back by itself', async ({ browser }) => {
	const hare = await comeIn(browser, 'hare', 'moss');
	await expect(hare.getByRole('button', { name: 'Vinka' })).toBeVisible();
	let down = true;
	await hare.routeWebSocket(/\/rooms\//, (ws) => {
		if (down) void ws.close({ code: 4002 });
		else ws.connectToServer();
	});
	await hare.reload();
	await expect(hare.getByRole('log')).toContainText('Rummen vilar i dag.', { timeout: 20_000 });
	// the café still works alone
	await seat(hare, 'Fåtöljerna', 'Plats 1').click();
	await expect(hare.getByRole('status')).toHaveText('Du sitter: Fåtöljerna, plats 1.');
	down = false;
	await hare.getByRole('button', { name: 'Försök igen' }).click();
	await expect(hare.getByRole('button', { name: 'Vinka' })).toBeVisible();
	await expect(hare.getByRole('status')).toHaveText('Du sitter: Fåtöljerna, plats 1.');
	await hare.context().close();
});

test('two guests see each other in the 3D café', async ({ browser }) => {
	test.slow();
	// software WebGL keeps the page busy, above all on CI: a click can take long to land
	test.setTimeout(180_000);
	const fox = await comeIn(browser, 'fox', 'fjord');
	const context = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
	const page = await context.newPage();
	page.setDefaultTimeout(40_000);
	const errors: string[] = [];
	page.on('console', (msg) => {
		if (msg.type() === 'error') errors.push(msg.text());
	});
	page.on('pageerror', (e) => errors.push(e.message));
	await page.addInitScript(() => {
		localStorage.setItem('everroom.look', JSON.stringify({ v: 1, animal: 'badger', scarf: 'moss' }));
	});
	await page.goto('/cafe');
	await expect(page.getByText('Tänder lampan')).toBeHidden({ timeout: 40_000 });
	await openMenu(page);
	await expect(guests(page)).toContainText('En räv med fjordblå halsduk');
	await page.getByRole('button', { name: 'Stäng menyn' }).click();
	await page.getByRole('button', { name: 'Gester' }).first().click();
	await page.getByRole('button', { name: 'Vinka' }).first().click();
	await expect(news(fox)).toContainText('vinkar');
	await expect(page.locator('.bubble')).toHaveCount(1);
	// a game over the 3D view: the picture gives way to the cards
	await openMenu(page);
	await page.getByRole('list', { name: OTHER_TABLE }).getByRole('button', { name: 'Plats 1', exact: true }).click();
	await seat(fox, OTHER_TABLE, 'Plats 2').click();
	await fox.getByRole('button', { name: 'Föreslå vändtia' }).click();
	await page.getByRole('button', { name: 'Var med', exact: true }).click();
	await fox.getByRole('button', { name: 'Börja spela' }).click();
	await expect(page.getByRole('list', { name: 'Din hand' }).getByRole('button')).toHaveCount(3);
	await expect(page.locator('.stick')).toBeHidden();
	expect(errors).toEqual([]);
	await context.close();
	await fox.context().close();
});
