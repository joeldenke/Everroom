// node bench.mjs <file> [query] → median ms per frame over 60 rAF frames at 800×1000, plus page info
import { chromium } from 'playwright';
import { statSync } from 'node:fs';
const file = process.argv[2], q = process.argv[3] || '';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 800, height: 1000 }, deviceScaleFactor: 1 });
const errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
page.on('pageerror', (e) => errs.push(e.message));
const t0 = Date.now();
await page.goto('file://' + process.cwd() + '/' + file + '?hud=0' + q);
await page.waitForSelector('body[data-ready="1"]', { timeout: 300000 });
const load = Date.now() - t0;
await page.waitForTimeout(1500);
const r = await page.evaluate(() => new Promise((res) => {
  const d = []; let last = performance.now();
  const f = (t) => { d.push(t - last); last = t; if (d.length < 62) requestAnimationFrame(f); else res(d.slice(2)); };
  requestAnimationFrame(f);
}));
r.sort((a, b) => a - b);
const info = await page.evaluate(() => window.cafe.info());
console.log(JSON.stringify({ file, medianMs: +r[30].toFixed(1), p90: +r[54].toFixed(1), loadMs: load, ...info, kB: Math.round(statSync(file).size / 1000), errors: errs }));
await browser.close();
