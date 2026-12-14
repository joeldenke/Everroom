import { defineConfig } from '@playwright/test';

export default defineConfig({
	// vite preview runs the built Worker in Cloudflare's local runtime (workerd).
	webServer: { command: 'npm run build && npm run preview', port: 4173, timeout: 180_000 },
	testMatch: '**/*.e2e.ts',
	use: { baseURL: 'http://localhost:4173' },
	// A small phone first (CLAUDE.md, Accessible by default).
	projects: [{ name: 'phone', use: { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true } }],
});
