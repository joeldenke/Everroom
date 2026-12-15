// node shot.mjs "<query>" <name> [w] [h]  → shots/<name>.png and exposure stats
import { chromium } from 'playwright';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = dirname(fileURLToPath(import.meta.url));
const shots = process.argv.slice(2).length ? [process.argv.slice(2)] : [];
const list = process.env.LIST ? JSON.parse(process.env.LIST) : shots;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [q = '', name = 'shot', w = 800, h = 1000] of list) {
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
  const logs = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(m.type() + ': ' + m.text().slice(0, 400)); });
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  const t = Date.now();
  await page.goto('file://' + __dirname + '/dist/everroom-cafe.html' + q);
  try { await page.waitForSelector('body[data-ready="1"]', { timeout: 300000 }); } catch { logs.push('not ready'); }
  const stats = await page.evaluate(() => window.cafe && window.cafe.stats()).catch((e) => 'stats failed ' + e.message);
  await page.waitForTimeout(+(process.env.WAIT || 1500));
  await page.screenshot({ path: __dirname + `/shots/${name}.png` });
  console.log(name, ((Date.now() - t) / 1000).toFixed(0) + 's', JSON.stringify(stats));
  if (logs.length) console.log(logs.slice(0, 12).join('\n'));
  await page.close();
}
await browser.close();
