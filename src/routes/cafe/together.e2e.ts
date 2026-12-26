import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { choose, closeActions, findSeat, openActions } from '../alone.js';

// Two guests in two browsers meet in a real room (the built Worker in workerd). They use the action sheet instead of the
// 3D view: it holds everything the view does, and software WebGL is slow. One test at a time: they share the café.
test.describe.configure({ mode: 'serial' });
test.setTimeout(60_000);
test.use({ actionTimeout: 10_000 });

async function comeIn(browser: Browser, animal: string, scarf: string, path = '/cafe', knows = true): Promise<Page> {
	const context = await browser.newContext({
		viewport: { width: 360, height: 740 },
		isMobile: true,
		hasTouch: true,
		// in the hall shots are shown by where they end, so that a whole match takes seconds
		reducedMotion: path === '/hall' ? 'reduce' : null,
	});
	const page = await context.newPage();
	await page.addInitScript(
		({ knows, ...look }) => {
			if (knows) localStorage.setItem('everroom.rules', 'vandtia');
			localStorage.setItem('everroom.look', JSON.stringify({ v: 1, ...look }));
			const original: unknown = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext')?.value;
			Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
				value(this: HTMLCanvasElement, id: string, ...rest: unknown[]): unknown {
					if (id.startsWith('webgl') || typeof original !== 'function') return null;
					return Reflect.apply(original, this, [id, ...rest]) as unknown;
				},
			});
		},
		{ animal, scarf, knows },
	);
	await page.goto(path);
	// the gestures are there once the room has let the guest in
	const sheet = await openActions(page);
	await expect(sheet.getByRole('button', { name: 'Vinka' })).toBeVisible({ timeout: 20_000 });
	await closeActions(page);
	return page;
}
/** Looks at who is here, and closes the sheet again. */
async function expectGuest(page: Page, text: string | RegExp, there = true): Promise<void> {
	await (await openActions(page)).getByRole('button', { name: /^Gäster/ }).click();
	const row = page.getByRole('dialog').getByRole('listitem').filter({ hasText: text, hasNotText: 'Sluta blockera' });
	await expect(row).toHaveCount(there ? 1 : 0);
	await closeActions(page);
}
async function openGuest(page: Page, name: string): Promise<void> {
	await (await openActions(page)).getByRole('button', { name: /^Gäster/ }).click();
	await page.getByRole('button', { name: `${name}: blockera eller rapportera` }).click();
}
/** The list of guests, where a block can be undone. */
async function unblock(page: Page, name: string): Promise<Locator> {
	await (await openActions(page)).getByRole('button', { name: /^Gäster/ }).click();
	return page.getByRole('button', { name: `Sluta blockera ${name}` });
}
/**
 * Walks out of the café, so the place is free at once. A guest whose browser just closes keeps its place for two minutes,
 * and enough of them fill the first copy of the room: the next two guests would then not meet.
 */
async function walkOut(page: Page): Promise<void> {
	await choose(page, 'Gå ut på torget');
	await expect(page.getByRole('heading', { level: 1, name: 'Torget' })).toBeAttached({ timeout: 20_000 });
}
const news = (page: Page) => page.getByRole('log');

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

const HARE = 'En hare med fjordblå halsduk';
const FOX = 'En räv med lampgul halsduk';
const TABLE = 'Fönsterbordet i mitten, vid orkidén';
// a table each: a guest whose browser just closes keeps its chair for two minutes
const CARD_TABLE = 'Fönsterbordet närmast disken';
const OTHER_TABLE = 'Fönsterbordet närmast dörren';

test('two guests meet, sit at the same table, wave and say hi', async ({ browser }) => {
	const hare = await comeIn(browser, 'hare', 'fjord');
	const fox = await comeIn(browser, 'fox', 'lamplight');
	await expect(news(hare)).toHaveText(`${FOX} kom in.`);
	await expectGuest(fox, HARE);
	// no phrases away from a table
	await expect((await openActions(hare)).getByRole('button', { name: 'Hej!' })).toBeHidden();
	await closeActions(hare);

	await (await findSeat(hare, TABLE, 'Plats 1')).click();
	await expectGuest(fox, `sitter: ${TABLE}`);
	await (await findSeat(fox, TABLE, 'Plats 1, upptagen')).press('Enter');
	await expect(news(fox)).toHaveText('Den platsen är upptagen.');
	await (await findSeat(fox, TABLE, 'Plats 2')).click();
	await expect(fox.getByRole('status')).toHaveText(`Du sitter: ${TABLE}, plats 2.`);

	await choose(hare, 'Vinka');
	await expect(news(fox)).toHaveText(`${HARE} vinkar.`);
	await choose(fox, 'Hej!');
	await expect(news(hare)).toHaveText(`${FOX}: Hej!`);

	// the chair is kept over a reload
	await hare.reload();
	await expect(hare.getByRole('status')).toHaveText(`Du sitter: ${TABLE}, plats 1.`, { timeout: 20_000 });
	await choose(hare, 'Res dig');
	await expect(await findSeat(fox, TABLE, 'Plats 1')).toBeVisible();
	await closeActions(fox);
	await walkOut(hare);
	await walkOut(fox);
	await hare.context().close();
	await fox.context().close();
});

test('an invitation leads to the same room, and guests with coffee raise their cups', async ({ browser }) => {
	const hare = await comeIn(browser, 'hare', 'linen');
	await hare.evaluate(() => {
		Object.defineProperty(navigator, 'share', {
			value: (data: ShareData) => {
				document.body.dataset.shared = data.url;
				return Promise.resolve();
			},
		});
	});
	await choose(hare, 'Bjud in');
	await expect(hare.locator('body')).toHaveAttribute('data-shared', /\/cafe\?room=1$/);
	const link = await hare.locator('body').getAttribute('data-shared');

	const fox = await comeIn(browser, 'fox', 'moss', link ?? '');
	await expectGuest(fox, 'En hare med linnevit halsduk');
	await expect((await openActions(hare)).getByRole('button', { name: 'Skåla' })).toBeHidden();
	await closeActions(hare);
	await choose(hare, 'Ta en kaffe');
	await expect(hare.getByText('Du har en kopp kaffe.', { exact: true })).toBeVisible();
	await choose(hare, 'Skåla');
	await expect(news(fox)).toHaveText('En hare med linnevit halsduk skålar.');

	// the cup is still there after a reload
	await hare.reload();
	await expect(hare.getByText('Du har en kopp kaffe.', { exact: true })).toBeVisible({ timeout: 20_000 });
	await choose(hare, 'Ställ ifrån dig koppen');
	await expect((await openActions(hare)).getByRole('button', { name: 'Skåla' })).toBeHidden();
	await closeActions(hare);
	await walkOut(hare);
	await walkOut(fox);
	await hare.context().close();
	await fox.context().close();
});

test('a block hides both, holds the next time and can be undone', async ({ browser }) => {
	const hare = await comeIn(browser, 'hare', 'orchid');
	const fox = await comeIn(browser, 'fox', 'wood');
	const hareName = 'En hare med orkidérosa halsduk';
	const foxName = 'En räv med träbrun halsduk';
	await openGuest(hare, foxName);
	await hare.getByRole('button', { name: 'Blockera', exact: true }).click();
	await expect(await unblock(hare, foxName)).toBeVisible();
	await closeActions(hare);
	await expectGuest(hare, foxName, false);
	await expectGuest(fox, hareName, false);

	await hare.reload();
	await expect(await unblock(hare, foxName)).toBeVisible();
	await closeActions(hare);
	await expect((await openActions(hare)).getByRole('button', { name: 'Vinka' })).toBeVisible();
	await closeActions(hare);
	await expectGuest(hare, foxName, false);
	await (await unblock(hare, foxName)).click();
	await closeActions(hare);
	await expectGuest(hare, foxName);
	await expectGuest(fox, hareName);
	await hare.context().close();
	await fox.context().close();
});

test('a report reaches the owner, behind a password, and blocks the guest', async ({ browser }) => {
	const badger = await comeIn(browser, 'badger', 'linen');
	const fox = await comeIn(browser, 'fox', 'orchid');
	await expectGuest(badger, 'En räv med orkidérosa halsduk');
	await choose(fox, 'Applådera');
	await expect(news(badger)).toContainText('applåderar');
	await openGuest(badger, 'En räv med orkidérosa halsduk');
	const axe = await new AxeBuilder({ page: badger })
		.withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
		.analyze();
	expect(axe.violations).toEqual([]);
	await badger.getByRole('radio', { name: 'Stör eller är i vägen' }).check();
	await badger.getByRole('button', { name: 'Skicka rapporten' }).click();
	await expect(news(badger)).toHaveText('Tack. Rapporten är mottagen.');
	await expect(await unblock(badger, 'En räv med orkidérosa halsduk')).toBeVisible();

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

test('someone on the square sees who is in the café, but never a guest it has blocked', async ({ browser }) => {
	const hare = await comeIn(browser, 'hare', 'lamplight');
	const fox = await comeIn(browser, 'fox', 'linen', '/town');
	await expect(fox.getByText('Gäster inne på kaféet just nu: 1')).toBeVisible({ timeout: 15_000 });

	// they meet inside, the hare blocks the fox, and the fox goes back out
	const foxName = 'En räv med linnevit halsduk';
	await fox.goto('/cafe');
	await expect(news(hare)).toHaveText(`${foxName} kom in.`, { timeout: 20_000 });
	await openGuest(hare, foxName);
	await hare.getByRole('button', { name: 'Blockera', exact: true }).click();
	await expect(await unblock(hare, foxName)).toBeVisible();
	await closeActions(hare);
	await walkOut(fox);
	await expect(fox.getByText('Gäster inne på kaféet just nu: 0')).toBeVisible({ timeout: 20_000 });
	await walkOut(hare);
	await hare.context().close();
	await fox.context().close();
});

test('a lost connection is said plainly, and the guest comes back by itself', async ({ browser }) => {
	const hare = await comeIn(browser, 'hare', 'moss');
	await expect((await openActions(hare)).getByRole('button', { name: 'Vinka' })).toBeVisible();
	await closeActions(hare);
	let down = true;
	await hare.routeWebSocket(/\/rooms\//, (ws) => {
		if (down) void ws.close({ code: 4002 });
		else ws.connectToServer();
	});
	await hare.reload();
	await expect(news(hare)).toContainText('Rummen vilar i dag.', { timeout: 20_000 });
	// the café still works alone
	await (await findSeat(hare, 'Fåtöljerna', 'Plats 1')).click();
	await expect(hare.getByRole('status')).toHaveText('Du sitter: Fåtöljerna, plats 1.');
	down = false;
	await (await openActions(hare)).getByRole('button', { name: /^Gäster/ }).click();
	await hare.getByRole('button', { name: 'Försök igen' }).click();
	await closeActions(hare);
	await expect((await openActions(hare)).getByRole('button', { name: 'Vinka' })).toBeVisible();
	await closeActions(hare);
	await expect(hare.getByRole('status')).toHaveText('Du sitter: Fåtöljerna, plats 1.');
	await hare.context().close();
});

test('two guests play vändtia while a third watches, and one more', async ({ browser }) => {
	const hare = await comeIn(browser, 'hare', 'wood');
	const fox = await comeIn(browser, 'fox', 'moss', '/cafe', false);
	const badger = await comeIn(browser, 'badger', 'fjord');
	const [hareName, foxName] = ['En hare med träbrun halsduk', 'En räv med mossgrön halsduk'];
	await expect((await openActions(hare)).getByRole('button', { name: 'Föreslå vändtia' })).toBeHidden();
	await closeActions(hare);
	await (await findSeat(hare, CARD_TABLE, 'Plats 1')).click();
	await (await findSeat(fox, CARD_TABLE, 'Plats 2')).click();
	await (await findSeat(badger, CARD_TABLE, 'Plats 3')).click();
	await choose(hare, 'Föreslå vändtia');
	await expect(news(fox)).toHaveText(`${hareName} föreslår vändtia.`);
	await fox.getByRole('button', { name: 'Var med', exact: true }).click();
	await expect(news(hare)).toHaveText(`${foxName} är med.`);
	await hare.getByRole('button', { name: 'Börja spela' }).click();

	// whoever has not played here before is asked about the rules, once
	const rules = fox.getByRole('dialog', { name: 'Vändtia börjar' });
	await rules.getByRole('button', { name: 'Visa reglerna' }).click();
	await expect(fox.getByRole('dialog', { name: 'Så spelar man' })).toContainText('En tvåa går på allt.');
	const card = await new AxeBuilder({ page: fox }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
	expect(card.violations).toEqual([]);
	await fox.getByRole('button', { name: 'Till spelet' }).click();
	await expect(hare.getByRole('dialog')).toBeHidden();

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

	await choose(fox, 'Res dig');
	await expect(hare.getByRole('heading', { name: 'Spelet är slut' })).toBeVisible();
	await hare.getByRole('button', { name: 'En gång till?' }).first().click();
	await badger.getByRole('button', { name: 'Var med', exact: true }).click();
	await hare.getByRole('button', { name: 'Börja spela' }).click();
	await expect(hand(badger)).toHaveCount(3);
	for (const page of [hare, fox, badger]) await page.context().close();
});

test('two guests see each other in the 3D café', async ({ browser }) => {
	// software WebGL keeps the page busy, above all on CI: a click can take long to land
	test.setTimeout(400_000);
	const fox = await comeIn(browser, 'fox', 'fjord');
	const context = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
	// software WebGL can hold a click up for longer than the ten seconds the list tests allow; the test's own limit holds
	context.setDefaultTimeout(0);
	const page = await context.newPage();
	// what is drawn may take many seconds there too; what is checked is the same
	const patient = expect.configure({ timeout: 60_000 });
	const errors: string[] = [];
	page.on('console', (msg) => {
		if (msg.type() === 'error') errors.push(msg.text());
	});
	page.on('pageerror', (e) => errors.push(e.message));
	await page.addInitScript(() => {
		localStorage.setItem('everroom.look', JSON.stringify({ v: 1, animal: 'badger', scarf: 'moss' }));
		localStorage.setItem('everroom.rules', 'vandtia');
	});
	await page.goto('/cafe');
	await expect(page.getByText('Tänder lampan')).toBeHidden({ timeout: 120_000 });
	await expectGuest(page, 'En räv med fjordblå halsduk');
	// a wave shows in the picture, with one tap to wave back
	await choose(fox, 'Vinka');
	const greeting = page.locator('.greeting');
	await expect(greeting).toContainText('vinkar');
	await greeting.getByText('Vinka tillbaka').click();
	await expect(news(fox)).toContainText('vinkar');
	await expect(greeting).toBeHidden();
	// the bubble lives two seconds: count it as it appears, or a slow machine looks when it is already gone
	await page.evaluate(() => {
		document.body.dataset.bubbles = '0';
		new MutationObserver((changes) => {
			const added = changes
				.flatMap((change) => [...change.addedNodes])
				.filter((node) => node instanceof Element && node.matches('.bubble'));
			document.body.dataset.bubbles = String(Number(document.body.dataset.bubbles) + added.length);
		}).observe(document.body, { childList: true, subtree: true });
	});
	await choose(page, 'Vinka');
	await expect(news(fox)).toContainText('vinkar');
	await expect(page.locator('body')).toHaveAttribute('data-bubbles', '1');
	// a game over the 3D view: the picture gives way to the cards
	await (await findSeat(page, OTHER_TABLE, 'Plats 1')).click();
	await (await findSeat(fox, OTHER_TABLE, 'Plats 2')).click();
	await choose(fox, 'Föreslå vändtia');
	await page.getByRole('button', { name: 'Var med', exact: true }).click();
	await fox.getByRole('button', { name: 'Börja spela' }).click();
	await patient(page.getByRole('list', { name: 'Din hand' }).getByRole('button')).toHaveCount(3);
	await patient(page.locator('.stick')).toBeHidden();
	// every other choice is still one tap away
	await choose(page, 'Res dig');
	await patient(page.locator('.stick')).toBeVisible();
	expect(errors).toEqual([]);
	await context.close();
	await fox.context().close();
});

/** Shoots when it is this guest's turn, with the sliders in the action sheet. */
async function shootOnTurn(page: Page, power: string): Promise<void> {
	await expect(page.locator('.score')).toContainText('Din tur', { timeout: 15_000 });
	await choose(page, 'Skjut med reglage');
	const sheet = page.getByRole('dialog');
	await sheet.getByRole('slider', { name: /^Kraft/ }).fill(power);
	await sheet.getByRole('button', { name: 'Skjut', exact: true }).click();
	await expect(sheet).toBeHidden();
}

test('two guests play a match of shuffleboard in the games hall', async ({ browser }) => {
	test.setTimeout(120_000);
	const hare = await comeIn(browser, 'hare', 'fjord', '/hall');
	const fox = await comeIn(browser, 'fox', 'lamplight', '/hall');
	await choose(hare, 'Spela shuffleboard');
	await choose(fox, 'Spela shuffleboard');
	await expect(hare.getByRole('status')).toHaveText('Du är vid shuffleboarden, plats 1.');
	await expect(fox.getByRole('status')).toHaveText('Du är vid shuffleboarden, plats 2.');

	// one proposes, the other joins, the first starts
	await choose(hare, 'Föreslå en match');
	await expect(hare.locator('.score')).toHaveText('Väntar på fler: 1 med.');
	await expect(news(fox)).toContainText('En hare med fjordblå halsduk vill spela shuffleboard.');
	await choose(fox, 'Var med');
	await expect(news(hare)).toContainText(`${FOX} är med.`);
	await choose(hare, 'Starta matchen');
	await expect(fox.locator('.score')).toContainText('En hare med fjordblå halsduk skjuter.');

	// three rounds of four pucks each, the second round started by the other
	const guests = [hare, fox];
	for (let round = 0; round < 3; round++)
		for (let shot = 0; shot < 8; shot++) await shootOnTurn(guests[(shot + round) % 2], shot % 2 ? '520' : '560');
	for (const page of guests) await expect(page.locator('.score')).toContainText(/vann!|lika!/, { timeout: 15_000 });
	expect(await hare.locator('.score p').textContent()).toBe(await fox.locator('.score p').textContent());

	// one more, and a game ends when someone leaves the board
	await choose(fox, 'En gång till');
	await expect(hare.locator('.score')).toContainText('Omgång 1 av 3');
	await choose(hare, 'Lämna bordet');
	await expect(fox.locator('.score')).toContainText('Matchen är slut. Någon gick från bordet.');
	await hare.context().close();
	await fox.context().close();
});

/** Draws the mallet in the flat picture of the air hockey table: across −1…1, up from one's own goal 0…1 of the half. */
async function mallet(page: Page, across: number, up: number, steps = 1): Promise<void> {
	const box = await page.getByRole('img', { name: /^Airhockeybordet uppifrån/ }).boundingBox();
	if (!box) throw new Error('no table');
	const x = box.x + box.width * (0.5 + across * 0.45);
	await page.mouse.move(x, box.y + box.height * (0.975 - up * 0.475), { steps });
}

test('two guests play air hockey while a third watches, and the match ends when one leaves', async ({ browser }) => {
	const hare = await comeIn(browser, 'hare', 'orchid', '/hall');
	const fox = await comeIn(browser, 'fox', 'wood', '/hall');
	const badger = await comeIn(browser, 'badger', 'moss', '/hall');
	const names = new Map([
		[hare, 'En hare med orkidérosa halsduk'],
		[fox, 'En räv med träbrun halsduk'],
	]);
	for (const page of [hare, fox, badger]) await choose(page, 'Spela airhockey');
	await expect(hare.getByRole('status')).toHaveText('Du är vid airhockeybordet, plats 1.');
	await expect(badger.getByRole('status')).toHaveText('Du är vid airhockeybordet, plats 3.');
	await expect(hare.locator('.bar')).toHaveText('Öva så länge: dra klubban med fingret.');

	// whoever watches can neither suggest nor join
	await expect((await openActions(badger)).getByRole('button', { name: 'Föreslå airhockey' })).toBeHidden();
	await closeActions(badger);
	await choose(hare, 'Föreslå airhockey');
	await expect(news(fox)).toHaveText('En hare med orkidérosa halsduk föreslår airhockey.');
	await expect(badger.getByRole('button', { name: 'Var med', exact: true })).toBeHidden();
	const axe = await new AxeBuilder({ page: fox }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
	expect(axe.violations).toEqual([]);
	await fox.getByRole('button', { name: 'Var med', exact: true }).click();
	await hare.getByRole('button', { name: 'Börja spela' }).click();
	await expect(news(badger)).toContainText('Matchen börjar.');
	for (const page of [hare, fox]) await expect(page.locator('.points')).toHaveText('0–0');

	// one steps aside, the other shoots straight ahead
	const begins = (await news(hare).innerText()).includes('Du har pucken.') ? hare : fox;
	const lets = begins === hare ? fox : hare;
	await mallet(lets, 0.8, 0.1);
	await mallet(begins, 0, 0.1);
	await lets.waitForTimeout(500);
	await mallet(begins, 0, 0.75, 3);
	await expect(news(lets)).toContainText(`${names.get(begins) ?? ''} gjorde mål! 0–1. Du har pucken.`, {
		timeout: 15_000,
	});
	await expect(begins.locator('.points')).toHaveText('1–0');
	await expect(news(badger)).toContainText('gjorde mål!');

	// a player's page is loaded again: the match waits, and goes on
	await lets.reload();
	await expect(lets.locator('.points')).toHaveText('0–1', { timeout: 20_000 });
	await choose(begins, 'Lämna bordet');
	await expect(lets.getByRole('heading', { name: 'Spelet är slut' })).toBeVisible();
	await expect(lets.getByText('Ingen vann och ingen förlorade.')).toBeVisible();
	for (const page of [hare, fox, badger]) {
		await walkOut(page);
		await page.context().close();
	}
});
