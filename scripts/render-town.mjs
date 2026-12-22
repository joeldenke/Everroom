// Renders the town's pictures (src/lib/world/clearing/square.ts and stream.ts) once in headless Chromium, in the same studio as the
// café in the clearing, and saves the pictures (docs/art/, WebP) plus PNGs for review in .cache/town/ (ADR 0007).
// Bundles only the drawing, not the site, so it needs no texts and no server.
//
//   node scripts/render-town.mjs [wide-1600 stream-wide-960 ...]     # only the named; the small are drafts, in .cache/town/
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { build } from 'vite';

const BUDGET = 250 * 1024;
/** @type {readonly { view: 'wide' | 'tall'; w: number; h: number; png?: boolean; draft?: boolean }[]} */
const SIZES = [
	{ view: 'wide', w: 960, h: 540, draft: true },
	{ view: 'wide', w: 1600, h: 900, png: true },
	{ view: 'tall', w: 600, h: 800, draft: true },
	{ view: 'tall', w: 900, h: 1200, png: true },
];
const STILLS = ['square', 'stream'];
const only = process.argv.slice(2);
const OUT = '.cache/still-page';
await build({
	configFile: false,
	publicDir: false,
	logLevel: 'warn',
	build: {
		outDir: OUT,
		emptyOutDir: true,
		lib: {
			entry: 'src/lib/world/clearing/still-page.ts',
			formats: ['iife'],
			name: 'still',
			fileName: () => 'page.js',
		},
	},
});
const script = readFileSync(`${OUT}/page.js`, 'utf8');
const ORIGIN = 'http://still.localhost';

mkdirSync('.cache/town', { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
	for (const { still, view, w, h, png, draft } of STILLS.flatMap((still) => SIZES.map((s) => ({ still, ...s })))) {
		const name = `${still === 'square' ? '' : `${still}-`}${view}-${String(w)}`;
		if (only.length > 0 ? !only.includes(name) : draft) continue;
		const page = await browser.newPage({ viewport: { width: w, height: h } });
		page.on('pageerror', (e) => {
			console.error(`render-town: ${e.message}`);
		});
		page.on('console', (m) => {
			if (m.type() === 'error') console.error(`render-town: ${m.text().slice(0, 600)}`);
		});
		await page.route(`${ORIGIN}/**`, (route) =>
			route.request().url().endsWith('.js')
				? route.fulfill({ contentType: 'text/javascript', body: script })
				: route.fulfill({
						contentType: 'text/html',
						body: '<!doctype html><body><script src="/page.js"></script></body>',
					}),
		);
		const t0 = Date.now();
		// the page builds the whole scene before it counts as loaded, so only its start is waited for here
		await page.goto(`${ORIGIN}/?still=${still}&view=${view}&w=${String(w)}&h=${String(h)}`, {
			waitUntil: 'commit',
		});
		await page.waitForSelector('body[data-ready="1"]', { timeout: 400_000 });
		/**
		 * The canvas's bytes in a format, read inside the page.
		 * @param {string} type
		 * @param {number} [q]
		 */
		const bytes = async (type, q = 1) => {
			/** @type {unknown} */
			const url = await page.evaluate(`document.querySelector('canvas').toDataURL('${type}', ${String(q)})`);
			if (typeof url !== 'string') throw new Error('render-town: no canvas');
			return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
		};
		// the highest quality that fits the budget, from 0.85 down
		let quality = 0.85;
		let webp = await bytes('image/webp', quality);
		while (webp.length > BUDGET && quality > 0.5) {
			quality -= 0.05;
			webp = await bytes('image/webp', quality);
		}
		writeFileSync(`${draft ? '.cache/town' : 'docs/art'}/town-${name}.webp`, webp);
		if (png) writeFileSync(`.cache/town/town-${name}.png`, await bytes('image/png'));
		const seconds = ((Date.now() - t0) / 1000).toFixed(1);
		console.log(
			`render-town: ${name} ${(webp.length / 1024).toFixed(0)} KB (q ${quality.toFixed(2)}) in ${seconds} s`,
		);
		await page.close();
	}
} finally {
	await browser.close();
}
