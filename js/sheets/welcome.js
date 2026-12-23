/* The first thing a new person sees, and what's new for someone who used the earlier version. */
import { html, useEffect, useLayoutEffect, useRef, useState } from '../vendor/preact.js';
import { S, useStore, saveProf } from '../store.js';
import { Icon } from '../ui.js';
import { Sheet } from '../sheet.js';
import { You, Target, CAUTION, steady } from './settings.js';
import { FilePick, restoreFrom } from './data.js';

const VERSION = 2;   // raise it to show "What's new" again
const seen = () => { if (!(S.prof.seen >= VERSION)) saveProf({ seen: VERSION }); };

/* scanning a pack and working offline are only possible on the website */
const about = () => [
  ['camera', 'Log a meal your way', `Take a photo, describe it, ${S.site ? 'search over a thousand foods, or scan a pack' : 'or search over a thousand foods'}.`],
  ['chart-bar', 'See what’s in it', 'Calories, protein, carbs and fat, and 14 vitamins and minerals.'],
  ['lock-simple', 'It stays with you', S.site ? 'What you log is kept in this browser. There is no account.' : 'What you log is private to you.']
];
const news = () => [
  ['circle-half', 'A new look', 'Simpler screens, with a light and a dark mode.'],
  ['bowl-food', 'Amounts as you serve them', 'Count pieces, katoris and glasses, or use grams.'],
  ['drop', 'Water and weight', 'Log both on Today, and see how they move.'],
  ['barcode', 'Your own foods', `Add foods and recipes${S.site ? ', or scan the barcode on a pack' : ''}.`],
  ['download-simple', S.site ? 'Offline, with backups' : 'Backups', S.site ? 'Open the app without a connection, and save your data to a file.' : 'Save your data to a file in Settings.']
];
const Points = ({ list }) => html`<ul class="points">${list.map(([icon, title, text]) => html`<li key=${title}><${Icon} name=${icon} size=${34} /><div><h3 class="t-head">${title}</h3><p class="t-sub dim">${text}</p></div></li>`)}</ul>`;

export function WelcomeSheet({ upgrade, close }) {
  useStore();
  const [page, setPage] = useState('hello'), body = useRef(), moved = useRef(false);
  useEffect(() => seen, []);   // on the way out, however that happens
  useLayoutEffect(() => { if (moved.current) body.current.closest('dialog').querySelector('h2').focus(); moved.current = true; }, [page]);   // the button that was pressed is gone
  const finish = () => { seen(); close(); };

  if (page === 'you') return html`<${Sheet} title="About you" onDismiss=${seen} left=${html`<button type="button" class="text-btn" onClick=${() => setPage('hello')}>Back</button>`}
    foot=${html`<div class="stack"><button type="button" class="btn go wide" onClick=${finish}>Done</button><button type="button" class="text-btn" onClick=${finish}>Skip for now</button></div>`}>
    <div class="step" ref=${body}><p class="lead dim">This sets your daily target. You can change it later in Settings.</p><${Target} /><${You} /><p class="sec-f">${steady() || CAUTION}</p></div></${Sheet}>`;

  return html`<${Sheet} class="hello" title=${upgrade ? 'What’s new in Calorie Tracker' : 'Welcome to Calorie Tracker'} left=${null} reads onDismiss=${seen}
    foot=${html`<div class="stack"><button type="button" class="btn go wide" onClick=${() => upgrade ? finish() : setPage('you')}>Continue</button>${!upgrade && html`<${FilePick} class="text-btn" onFile=${restoreFrom}>Restore a backup</${FilePick}>`}</div>`}>
    <div ref=${body}><p class="t-large center" aria-hidden="true">${upgrade ? 'What’s new in' : 'Welcome to'}<br /><span class="link">Calorie Tracker</span></p>
      <${Points} list=${upgrade ? news() : about()} />
      ${upgrade && html`<p class="t-sub dim center">Everything you logged before is still here.</p>`}</div></${Sheet}>`;
}
