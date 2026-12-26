import type { Locator, Page } from '@playwright/test';

/**
 * Keeps an end-to-end test's guest out of the rooms, which every test running at the same time shares: another test's
 * guest could sit in its chair. together.e2e.ts is where guests meet.
 */
export async function stayAlone(page: Page): Promise<void> {
	await page.routeWebSocket(/\/rooms\//, (ws) => {
		void ws.close({ code: 4002 });
	});
	// newsdesk.e2e.ts hangs real news in the same Worker; everyone else reads the examples
	await page.route('**/rooms/news', (route) => route.fulfill({ json: { hung: null } }));
}

/** Opens the action sheet, where every choice is. */
export async function openActions(page: Page): Promise<Locator> {
	await page.getByRole('button', { name: 'Gör något' }).click();
	return page.getByRole('dialog', { name: 'Vad vill du göra?' });
}

/** Makes a choice in the action sheet. */
export async function choose(page: Page, name: string | RegExp): Promise<void> {
	await (await openActions(page)).getByRole('button', { name, exact: true }).click();
}

/** Opens the action sheet's list of seats and finds one. */
export async function findSeat(page: Page, place: string, name: string): Promise<Locator> {
	await choose(page, /^(Sätt dig|Byt plats)$/);
	return page.getByRole('list', { name: place, exact: true }).getByRole('button', { name, exact: true });
}

/** Closes the action sheet without choosing. */
export async function closeActions(page: Page): Promise<void> {
	await page.keyboard.press('Escape');
}
