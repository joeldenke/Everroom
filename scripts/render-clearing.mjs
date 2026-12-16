// Renders the café in the clearing (src/lib/world/clearing/) once in headless Chromium and saves the pictures the
// home page shows (static/clearing/, src/lib/Clearing.svelte), plus two PNGs for review in .cache/clearing/ (ADR 0007).
// Builds with the world on, serves the build with vite preview, opens /render/clearing for each size and saves the
// canvas as WebP from inside the page.
import { execSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const PORT = 4179;
const BASE = `http://localhost:${String(PORT)}`;
const BUDGET = 250 * 1024;
/** @type {readonly { view: 'wide' | 'tall'; w: number; h: number; png?: boolean }[]} */
const SIZES = [
	{ view: 'wide', w: 960, h: 540 },
	{ view: 'wide', w: 1600, h: 900, png: true },
	{ view: 'tall', w: 600, h: 800 },
	{ view: 'tall', w: 900, h: 1200, png: true },
];

// `node scripts/render-clearing.mjs wide-1600` renders only the named sizes; --no-build reuses the last build.
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const env = { ...process.env, EVERROOM_WORLD: '1' };
// the home page links the pictures, so prerendering needs them: a 1 × 1 stand-in for any not rendered yet
const STAND_IN = 'UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA';
mkdirSync('static/clearing', { recursive: true });
for (const { view, w } of SIZES) {
	const file = `static/clearing/clearing-${view}-${String(w)}.webp`;
	if (!existsSync(file)) writeFileSync(file, Buffer.from(STAND_IN, 'base64'));
}
if (!process.argv.includes('--no-build')) execSync('npm run build', { stdio: 'inherit', env });

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], {
	env,
	stdio: 'ignore',
	detached: true,
});
/** Stops the preview server and everything it started. */
const stop = () => {
	if (server.pid !== undefined)
		try {
			process.kill(-server.pid, 'SIGTERM');
		} catch {
			// already gone
		}
};

/** @param {number} ms */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Waits until the preview server answers. */
async function waitForServer() {
	for (let i = 0; i < 120; i++) {
		try {
			const res = await fetch(BASE);
			if (res.ok) return;
		} catch {
			// not up yet
		}
		await sleep(500);
	}
	throw new Error('render-clearing: vite preview did not start');
}

/** @param {string[]} args */
const launch = (args) => chromium.launch({ args });

/**
 * Saves a data URL to a file.
 * @param {string} path
 * @param {string} url
 */
const save = (path, url) => {
	const buf = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
	writeFileSync(path, buf);
	return buf.length;
};

try {
	await waitForServer();
	let browser = await launch([]);
	const probe = await browser.newPage();
	const webgl = await probe.evaluate(() => document.createElement('canvas').getContext('webgl2') !== null);
	if (!webgl) {
		await browser.close();
		browser = await launch(['--use-angle=swiftshader', '--enable-unsafe-swiftshader']);
	}
	mkdirSync('.cache/clearing', { recursive: true });
	for (const { view, w, h, png } of SIZES) {
		if (only.length > 0 && !only.includes(`${view}-${String(w)}`)) continue;
		const page = await browser.newPage({ viewport: { width: w, height: h } });
		page.on('pageerror', (e) => {
			console.error(`render-clearing: ${e.message}`);
		});
		const t0 = Date.now();
		await page.goto(`${BASE}/render/clearing?view=${view}&w=${String(w)}&h=${String(h)}`);
		await page.waitForSelector('body[data-ready="1"]', { timeout: 240_000 });
		const seconds = ((Date.now() - t0) / 1000).toFixed(1);
		/**
		 * The canvas as a data URL, read inside the page.
		 * @param {string} type
		 * @param {number} [q]
		 */
		const dataUrl = async (type, q = 1) => {
			/** @type {unknown} */
			const out = await page.evaluate(`document.querySelector('canvas').toDataURL('${type}', ${String(q)})`);
			if (typeof out !== 'string') throw new Error('render-clearing: no canvas');
			return out;
		};
		// the highest quality that fits the budget, from 0.85 down
		let quality = 0.85;
		let url = '';
		for (;;) {
			url = await dataUrl('image/webp', quality);
			if (url.length * 0.75 < BUDGET || quality <= 0.5) break;
			quality -= 0.05;
		}
		const name = `clearing-${view}-${String(w)}`;
		const bytes = save(`static/clearing/${name}.webp`, url);
		if (png) save(`.cache/clearing/${name}.png`, await dataUrl('image/png'));
		console.log(
			`render-clearing: ${name}.webp ${String(w)}x${String(h)} ${(bytes / 1024).toFixed(0)} KB (q ${quality.toFixed(2)}) in ${seconds} s`,
		);
		await page.close();
	}
	await browser.close();
} finally {
	stop();
}
