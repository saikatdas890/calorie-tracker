/* Nutrients: 14 vitamins and minerals against the daily allowance, lowest first, for one day or the last seven. */
import { html, useRef, useState } from '../vendor/preact.js';
import { S, useStore, dayMeals, daySum, hasMeals, goals } from '../store.js';
import { Page, Seg, Section, Empty } from '../ui.js';
import { today, daysBack, nice, plural } from '../util.js';
import { CAP, NAME, at } from '../nutrition.js';
import { openAdd, openNutrient } from '../sheets/index.js';
import { MeterRow } from '../charts.js';
import { counted, mean, lowFirst, bare, spanName } from '../insights.js';

export function Nutrients() {
  useStore();
  const [by, setBy] = useState('day'), now = today(), t = goals(), order = useRef({});
  const days = (by === 'day' ? [S.date] : daysBack(7)).filter(hasMeals).map(d => ({ d, sum: daySum(d), items: dayMeals(d).flatMap(m => m.items) })), use = counted(days, now), sum = mean(use);
  /* lowest first, but a row never moves while the list is open: adding a food must not shuffle what someone is reading */
  const key = by + (by === 'day' ? S.date : '') + !!sum; if (sum && order.current.key !== key) order.current = { key, list: lowFirst(sum, t) };
  const row = (k, cap) => html`<${MeterRow} key=${k} name=${NAME[k]} value=${sum[at[k]]} of=${t[k]} cap=${cap} onClick=${() => openNutrient({ k, days: use.map(x => x.d) })} />`;
  const blank = new Set(use.flatMap(x => x.items).filter(bare).map(i => i.code || i.n)).size, dayWord = S.date === now ? 'Today' : nice(S.date);
  return html`<${Page} title="Nutrients" sub=${by === 'week' ? spanName(daysBack(7)[0], now) : nice(S.date, { weekday: 'long', day: 'numeric', month: 'long' })}>
    <div class="period"><${Seg} label="Period" value=${by} options=${[['day', dayWord], ['week', '7 days']]} onChange=${setBy} /></div>
    ${sum ? html`<div class="cols"><div>
      <${Section} foot=${[by === 'week' && `Daily average of ${plural(use.length, 'logged day')}.`, blank && `${plural(blank, 'food')} you logged ${blank === 1 ? 'has' : 'have'} no vitamin data, so the real amounts may be higher.`].filter(Boolean).join(' ')}><div class="list">${order.current.list.map(k => row(k))}</div></${Section}></div>
      <div><${Section} title="Keep under"><div class="list">${CAP.map(m => row(m[0], true))}</div></${Section}>
      <div class="fine"><p>Vitamin B12 and vitamin D are not here, because the Indian food tables have no usable values for them. Both often run low in India, and a blood test is the reliable check.</p>
      <p>Allowances are from ICMR-NIN 2020 for adults${S.prof.sex ? '' : ', using the higher of the two values until your sex is set in Settings'}. Vitamin A from milk is undercounted.</p></div></div></div>`
    : html`<div class="card"><${Empty} icon="leaf" title=${by === 'week' ? 'Nothing logged in 7 days' : S.date === now ? 'Nothing logged today' : `Nothing logged on ${nice(S.date, { day: 'numeric', month: 'long' })}`}><p class="dim">Vitamins and minerals add up as you log meals.</p><button type="button" class="btn go" onClick=${() => openAdd({ d: by === 'day' ? S.date : now })}>Add a meal</button></${Empty}></div>`}
  </${Page}>`;
}
