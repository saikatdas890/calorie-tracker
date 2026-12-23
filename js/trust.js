/* The page's security policy (in index.html) keeps the browser from ever turning text into a program or into parts of the page, whatever a file, a website or
   a mistake here puts into it. The names of this app's own background programs need an exception, and get it here. Website only: inside Claude nothing asks for it. */
const PROGRAMS = ['sw.js', 'scan-worker.js'], ROOT = new URL('../', import.meta.url).href;
const rules = { createScriptURL(url) { const at = new URL(url, ROOT).href; if (!PROGRAMS.some(p => at === ROOT + p)) throw new TypeError('Not a program of this app'); return at; } };
let own = null;
export const program = name => (own ??= globalThis.trustedTypes?.createPolicy('calorie', rules) || rules).createScriptURL(name);
