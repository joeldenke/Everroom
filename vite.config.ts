import process from 'node:process';
import { paraglideVitePlugin } from '@inlang/paraglide-js';
import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';

// The Pages deploy sets BASE_PATH (/Everroom); dev, preview and tests serve from the root.
const base = process.argv.includes('dev') ? '' : (process.env.BASE_PATH ?? '');
const origin = ':protocol://:domain(.*)::port?';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true),
			},
			// GitHub Pages: every page is prerendered, 404.html replaces Pages' own 404 page (ADR 0002).
			adapter: adapter({ pages: process.env.PAGES_DIR ?? 'build', fallback: '404.html' }),
			// Absolute paths: the language switch strips the base from Paraglide's hrefs (routeOf).
			paths: { base: base as '' | `/${string}`, relative: false },
		}),

		paraglideVitePlugin({
			project: './project.inlang',
			outdir: './src/lib/paraglide',
			strategy: ['url', 'cookie', 'baseLocale'],
			// Locales sit after the base path: /Everroom/en/... (the default patterns expect them first).
			urlPatterns: [
				{
					pattern: `${origin}${base}/:path(.*)?`,
					localized: [
						['en', `${origin}${base}/en/:path(.*)?`],
						['sv', `${origin}${base}/:path(.*)?`],
					],
				},
			],
			trailingSlash: 'always',
			emitTsDeclarations: true,
		}),
	],
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'client',
					browser: {
						enabled: true,
						provider: playwright(),
						instances: [{ browser: 'chromium', headless: true }],
					},
					include: ['src/**/*.svelte.{test,spec}.{js,ts}'],
					exclude: ['src/lib/server/**'],
				},
			},

			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}'],
				},
			},
		],
	},
});
