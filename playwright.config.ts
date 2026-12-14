import { defineConfig } from '@playwright/test';

/** Where the GitHub Pages build is served, under its base path as on joeldenke.github.io (ADR 0002). */
export const pagesUrl = 'http://localhost:4174/Everroom/';

// A small phone first (CLAUDE.md, Accessible by default).
const phone = { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true };

export default defineConfig({
	webServer: [
		{
			// The Pages build first: both builds share .svelte-kit, and preview serves the last one.
			command:
				'BASE_PATH=/Everroom PAGES_DIR=.cache/pages/Everroom npm run build && npm run build && npm run preview',
			url: 'http://localhost:4173/',
			timeout: 180_000,
		},
		{ command: 'python3 -m http.server 4174 -d .cache/pages', url: pagesUrl, timeout: 180_000 },
	],
	projects: [
		{
			name: 'phone',
			testMatch: '**/*.e2e.ts',
			testIgnore: '**/pages.e2e.ts',
			use: { ...phone, baseURL: 'http://localhost:4173' },
		},
		{ name: 'pages', testMatch: '**/pages.e2e.ts', use: phone },
	],
});
