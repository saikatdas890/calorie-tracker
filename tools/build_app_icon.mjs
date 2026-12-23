/* Draws the app icon in every size it is needed in: the day's calorie ring around a bowl, white on the app's green.
   Usage: node tools/build_app_icon.mjs      needs rsvg-convert (librsvg). Run tools/build_sw.mjs afterwards. */
import { writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { ICONS } from '../js/icons.js';

const GREEN = '<linearGradient id="g" x2="0" y2="1"><stop stop-color="#33b653"/><stop offset="1" stop-color="#239a3e"/></linearGradient>';   // #2aa948, a little lighter at the top
const MARK = `<g fill="none" stroke="#fff" stroke-width="48" stroke-linecap="round"><circle cx="256" cy="256" r="146" opacity=".3"/><path d="M256 110a146 146 0 1 1-146 146"/></g>
<path fill="#fff" d="M187 212h138a10 10 0 0 1 10 10.6c-2 44-31 75.4-79 75.4s-77-31.4-79-75.4a10 10 0 0 1 10-10.6zM225 288h62v13a9 9 0 0 1-9 9h-44a9 9 0 0 1-9-9z"/>`;
const svg = body => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${body}</svg>\n`;
const tile = corner => svg(`${GREEN}<rect width="512" height="512"${corner ? ` rx="${corner}"` : ''} fill="url(#g)"/>${MARK}`);
const smaller = (body, by) => `<g transform="translate(${256 - 256 * by} ${256 - 256 * by}) scale(${by})">${body}</g>`;
const png = (name, size, source, ...more) => execFileSync('rsvg-convert', ['-w', size, '-h', size, ...more, '-o', name], { input: source });

const round = tile(114);                                     // the corner iPhones use
writeFileSync('icon.svg', round);
png('icon-192.png', 192, round);
png('icon-512.png', 512, round);
png('icon-180.png', 180, tile(0), '-b', '#2aa948');          // iPhones cut the corners themselves, and show see-through ones as black
png('icon-maskable-512.png', 512, svg(`${GREEN}<rect width="512" height="512" fill="url(#g)"/>${smaller(MARK, .92)}`));   // Android cuts this into its own shape
png('icon-mono-512.png', 512, svg(smaller(MARK, .92)));      // only the shape counts: Android fills it with the theme's colour

/* what the home screen icon offers on a long press */
const glyph = (name, weight) => svg(`<circle cx="256" cy="256" r="256" fill="#f2f2f7"/><path transform="translate(120 120) scale(1.0625)" fill="#19873c" d="${ICONS[name][weight]}"/>`);
for (const [name, icon, weight] of [['add', 'plus', 2], ['photo', 'camera', 1], ['scan', 'barcode', 2], ['water', 'drop', 1]]) png(`icon-${name}-192.png`, 192, glyph(icon, weight));
