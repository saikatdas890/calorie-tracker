/* Builds the version of the app that runs as a page inside Claude: the same code in fewer files, without what only the
   website can use (service worker, install, own keys, on-device photo reader, barcode scanner).
   Usage: node tools/build_artifact.mjs <folder to write> [path to esbuild]
   The folder then holds index.html, app.js, app.css, boot.js, foods.json and fonts/inter.woff2. */
import { copyFileSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url)), [to, esbuild = 'esbuild'] = process.argv.slice(2);
if (!to) { console.error('usage: node tools/build_artifact.mjs <folder to write> [path to esbuild]'); process.exit(1); }
const out = resolve(to), read = path => readFileSync(join(root, path), 'utf8'), write = (path, text) => writeFileSync(join(out, path), text);
for (const f of ['index.html', 'app.js', 'app.css', 'boot.js', 'foods.json', 'fonts']) rmSync(join(out, f), { recursive: true, force: true });
mkdirSync(join(out, 'fonts'), { recursive: true });

/* "foods.json?v=2" gets round the website's old files in browser caches; here a plain name is safer */
const plain = text => text.replace(/([\w/-]+\.(?:json|js|css))\?v=\d+/g, '$1');

/* what people find the page by inside Claude */
const ABOUT = 'A food diary for Indian meals. Log a meal from a photo, a description or a search of over a thousand foods and dishes, and see calories, protein, carbs, fat and 14 vitamins and minerals against daily targets. Also keeps water, weight, own foods and recipes, with trends over time. Looks like an iPhone app, in light and dark; similar to MyFitnessPal or a calorie counter.';

const page = read('index.html'), sheets = [...page.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(m => m[1]);
const DROP = [/<!--[\s\S]*?-->\n/g, /<meta http-equiv="Content-Security-Policy"[^>]*>\n/, /<meta name="description"[^>]*>\n/, /<link rel="(?:manifest|icon|apple-touch-icon)"[^>]*>\n/g, /<meta name="(?:apple-)?mobile-web-app-[^>]*>\n/g, /<script src="standalone\.js[^>]*><\/script>\n/, /<link rel="stylesheet"[^>]*>\n/g];
let html = page; for (const part of DROP) { if (!html.match(part)) throw new Error(`index.html no longer has ${part}`); html = html.replace(part, ''); }
html = plain(html).replace('</title>\n', `</title>\n<meta name="claude:search" content="${ABOUT}">\n<link rel="stylesheet" href="app.css">\n`).replace('js/boot.js', 'boot.js').replace('js/app.js', 'app.js');
write('index.html', html);

write('app.css', sheets.map(read).join('\n').replaceAll('../fonts/', 'fonts/'));
copyFileSync(join(root, 'js/boot.js'), join(out, 'boot.js'));
copyFileSync(join(root, 'foods.json'), join(out, 'foods.json'));
copyFileSync(join(root, 'fonts/inter.woff2'), join(out, 'fonts/inter.woff2'));
execFileSync(esbuild, [join(root, 'js/app.js'), '--bundle', '--format=esm', '--target=es2022', '--charset=utf8', '--log-level=warning', `--outfile=${join(out, 'app.js')}`], { stdio: 'inherit' });
write('app.js', plain(readFileSync(join(out, 'app.js'), 'utf8')));

const all = ['index.html', 'app.js', 'app.css', 'boot.js', 'foods.json', 'fonts/inter.woff2'];
for (const f of all.slice(0, 3)) if (/\?v=\d/.test(readFileSync(join(out, f), 'utf8'))) throw new Error(`${f} still has an address with ?v=`);
console.log(all.map(f => `${f} ${Math.round(statSync(join(out, f)).size / 1024)} KB`).join('\n'));
