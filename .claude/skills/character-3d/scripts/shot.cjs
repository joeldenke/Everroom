// Renders a character page with software WebGL and saves two screenshots to look at.
// Usage: node shot.cjs <page.html> [selector to click before the second shot]
// Needs `npm i three` next to this script's working directory (the page's CDN imports are rewritten to it).
const { chromium } = require('playwright');
const { readFileSync, writeFileSync } = require('node:fs');
const { createServer } = require('node:http');
const { join, extname } = require('node:path');

const [page, click] = process.argv.slice(2);
const html = readFileSync(page, 'utf8')
	.replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@[\d.]+\//g, '/node_modules/three/')
	.replace(/^.*fonts\.googleapis.*$/m, '');
const types = { '.js': 'text/javascript', '.html': 'text/html' };
const server = createServer((req, res) => {
	try {
		const body = req.url === '/' ? html : readFileSync(join(process.cwd(), req.url));
		res.writeHead(200, { 'content-type': types[extname(req.url)] ?? 'text/html' }).end(body);
	} catch {
		res.writeHead(404).end();
	}
}).listen(0, async () => {
	const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
	const tab = await browser.newPage({ viewport: { width: 600, height: 760 } });
	tab.on('console', (m) => m.type() === 'error' && console.log('ERR', m.text()));
	tab.on('pageerror', (e) => console.log('PAGEERR', e.message));
	await tab.goto(`http://localhost:${server.address().port}/`);
	await tab.waitForTimeout(2500);
	await tab.screenshot({ path: 'shot-idle.png' });
	if (click) {
		await tab.click(click);
		await tab.waitForTimeout(9000);
		await tab.screenshot({ path: 'shot-action.png' });
	}
	await browser.close();
	server.close();
	console.log('wrote shot-idle.png' + (click ? ' and shot-action.png' : ''));
});
