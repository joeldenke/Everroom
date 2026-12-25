import type { Page } from '@playwright/test';

/**
 * Keeps an end-to-end test's guest out of the rooms, which every test running at the same time shares: another test's
 * guest could sit in its chair. together.e2e.ts is where guests meet.
 */
export async function stayAlone(page: Page): Promise<void> {
	await page.routeWebSocket(/\/rooms\//, (ws) => {
		void ws.close({ code: 4002 });
	});
}

/** Opens the menu over the 3D picture, where everything in the world is also there in words. */
export async function openMenu(page: Page): Promise<void> {
	await page.getByRole('button', { name: /^(Meny|Menu)$/ }).click({ timeout: 30_000 });
}
