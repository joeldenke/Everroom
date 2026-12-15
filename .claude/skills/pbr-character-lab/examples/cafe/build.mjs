import { build } from 'rolldown';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const out = await build({ input: 'src/main.js', write: false, output: { format: 'esm', minify: !process.env.DEV, codeSplitting: false } });
const js = out.output[0].code;
const html = readFileSync('template.html', 'utf8').replace('__JS__', () => js.replace(/<\/script/g, '<\\/script'));
mkdirSync('dist', { recursive: true });
writeFileSync('dist/everroom-cafe.html', html);
console.log('html', (html.length / 1e3).toFixed(0), 'kB');
