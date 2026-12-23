/* Start here: loads the food table and saved data, then draws the current tab. */
import { html, render, useEffect, useErrorBoundary, useLayoutEffect, useRef } from './vendor/preact.js';
import { S, start, useStore, setTab, goTo, emit, retry, leaveDemo, openSlot } from './store.js';
import { loadFoods } from './foods.js';
import { today, calm, plural } from './util.js';
import { nowSlot } from './nutrition.js';
import { startPwa, takeShared } from './pwa.js';
import { Icon } from './ui.js';
import { Sheets, Toast, closeSheets, sheetOpen } from './sheet.js';
import { openAdd, openMeal, openPhoto, openWater, openWelcome, warmUp } from './sheets/index.js';
import { Today } from './views/today.js';
import { Trends } from './views/trends.js';
import { Nutrients } from './views/nutrients.js';
import { Foods } from './views/foods.js';

const TABS = [['today', 'Today', 'sun-horizon', Today], ['trends', 'Trends', 'chart-bar', Trends], ['nutrients', 'Nutrients', 'leaf', Nutrients], ['foods', 'Foods', 'bowl-food', Foods]];

/* ---------- moving around: #today, #trends, #nutrients, #foods, #add, #photo, #scan and #water for home screen shortcuts, #shared for photos sent from another app ----------
   Any website can link to these. They only open a screen: nothing is sent or saved, and no camera starts, before the person has tapped something here. */
const spot = {};   // each tab keeps its place
function route() {
  const h = location.hash.slice(1) || 'today';   // going back to where the app opened
  if (TABS.some(t => t[0] === h)) { if (h !== S.tab) { spot[S.tab] = scrollY; setTab(h); } return false; }
  const acts = { add: () => openAdd({}), photo: () => openAdd({ way: 'photo' }), scan: () => openAdd({ way: 'scan' }), water: () => openWater({ d: today() }), shared: addShared }, act = Object.hasOwn(acts, h) && acts[h];
  if (act) { history.replaceState(null, '', '#today'); setTab('today'); act(); }
  return !!act;   // true when the address opened something straight away
}
async function addShared() {
  const files = await takeShared(), r = files.length && await openPhoto({ files, ask: true });
  if (r?.items?.length) openMeal({ meal: { ...r, d: today(), slot: openSlot(today(), nowSlot()) } });
}
function Dock() {
  return html`<div class="dock"><nav aria-label="Sections">${TABS.map(([k, n, icon]) => html`<a key=${k} href=${'#' + k} aria-current=${S.tab === k ? 'page' : undefined} onClick=${e => { if (S.tab === k) { e.preventDefault(); scrollTo({ top: 0, behavior: calm() ? 'instant' : 'smooth' }); } }}><${Icon} name=${icon} w=${S.tab === k ? 'fill' : 'regular'} size=${25} />${n}</a>`)}</nav>
    <button type="button" class="add" aria-label="Add a meal" disabled=${!S.ready} onClick=${() => openAdd({ d: S.date })}><${Icon} name="plus" w="bold" size=${24} /><span aria-hidden="true">Add a meal</span></button></div>`;
}
const Loading = () => html`<main class="page" aria-busy="true"><div class="title"><div><h1 class="t-large">Today</h1></div></div><div class="stack"><div class="skel" style="height:64px"></div><div class="skel" style="height:212px"></div><div class="skel" style="height:248px"></div></div></main>`;

/* What the person has to know right now, on a strip above the tab bar: the text, and a button that helps */
function news() {
  if (S.demo) return ['Example data', 'Leave', leaveDemo];
  if (S.unsaved) return [`${plural(S.unsaved, 'change isn’t', 'changes aren’t')} saved yet.`, 'Try again', retry];
  if (S.trouble) return [S.trouble];
  if (S.where === 'memory') return [S.site ? 'This browser won’t keep what you log. Try a normal window.' : 'Claude can’t reach your saved meals, so what you log now won’t be kept. Close this page and open it again.'];
  if (S.missed) return ['Meals from the earlier version could not be brought over yet.', 'Try again', () => location.reload()];
  if (nofoods) return ['The food list could not be loaded.', 'Try again', foods];
}
let nofoods = false;
const foods = () => loadFoods('foods.json?v=2').then(() => { nofoods = false; }, e => { console.error(e); nofoods = true; }).then(emit);   // the same address as in index.html, which starts the download

function App() {
  useStore();
  const [error] = useErrorBoundary(e => console.error(e)), first = useRef(true);
  const { theme = '', accent = '' } = S.prof;
  useLayoutEffect(() => {
    if (!S.ready) return; const r = document.documentElement.dataset; theme ? r.look = theme : delete r.look; accent ? r.accent = accent : delete r.accent;
    try { localStorage.setItem('ct-look', JSON.stringify([theme, accent])); } catch {}
    document.querySelectorAll('meta[name=theme-color]').forEach(m => { m.content = theme === 'dark' || (!theme && m.media.includes('dark')) ? '#000000' : '#f2f2f7'; });
  }, [S.ready, theme, accent]);
  useLayoutEffect(() => { if (first.current) { first.current = false; return; } scrollTo(0, spot[S.tab] || 0); }, [S.tab]);
  useEffect(() => { document.title = S.tab === 'today' ? 'Calorie Tracker' : `${TABS.find(t => t[0] === S.tab)[1]} – Calorie Tracker`; }, [S.tab]);
  if (error) return html`<main class="page"><div class="empty"><h1 class="t-2">Something went wrong</h1><p class="dim">Your saved meals are safe. Reload to carry on.</p><button type="button" class="btn go" onClick=${() => location.reload()}>Reload</button></div></main>`;
  const View = TABS.find(t => t[0] === S.tab)[3], [text, label, act] = news() || [];
  return html`${S.ready ? html`<${View} />` : html`<${Loading} />`}
    ${text && html`<div class="strip"><span role=${S.demo ? undefined : 'alert'}>${text}</span>${label && html`<button type="button" onClick=${act}>${label}</button>`}</div>`}
    <${Dock} /><${Sheets} /><${Toast} />`;
}

addEventListener('hashchange', () => { if (sheetOpen()) closeSheets(); route(); });
/* A new day starts at midnight, even if the app stays open. Looks when the app comes back into view, and twice a minute, because timers stop while a phone sleeps */
let seen = today();
const newDay = () => { if (document.hidden || seen === today()) return; const was = seen; seen = today(); S.date === was ? goTo(seen) : emit(); };
document.addEventListener('visibilitychange', newDay); addEventListener('focus', newDay); setInterval(newDay, 30000);

render(html`<${App} />`, document.getElementById('app'));
startPwa();
await Promise.all([foods(), start(), globalThis.claude?.reader?.open]);
if (!route() && !S.prof.seen) openWelcome({ upgrade: S.meals.size > 0 });
(window.requestIdleCallback || setTimeout)(() => warmUp());
