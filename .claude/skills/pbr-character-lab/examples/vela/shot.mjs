import { chromium } from 'playwright';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = dirname(fileURLToPath(import.meta.url));
(async () => {
  const q = process.argv[2] || '', name = process.argv[3] || 'shot', w = +(process.argv[4]||420), h = +(process.argv[5]||860);
  const browser = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const logs = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(m.type() + ': ' + m.text().slice(0, 300)); });
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  const t = Date.now();
  await page.goto('file://' + __dirname + '/dist/vela.html' + q);
  try { await page.waitForSelector('body[data-ready="1"]', { timeout: 120000 }); } catch { logs.push('not ready'); }
  console.log('ready in', Date.now() - t, 'ms');
  await page.waitForTimeout(+(process.env.WAIT || 4000));
  await page.screenshot({ path: __dirname + `/shots/${name}.png` });
  console.log(logs.slice(0, 15).join('\n'));
  await browser.close();
})();
