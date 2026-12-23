/* One nutrient: how much, over time, where it came from, and which everyday foods hold most of it. */
import { html } from '../vendor/preact.js';
import { S, useStore, dayMeals, daySum, hasMeals, goals } from '../store.js';
import { Sheet, Done } from '../sheet.js';
import { Section, Row } from '../ui.js';
import { today, daysBack, gapDays, fmt, cap } from '../util.js';
import { NAME, UNIT, CAP, at } from '../nutrition.js';
import { short, portion, itemOf } from '../foods.js';
import { sources, topSources } from '../ideas.js';
import { BarCard } from '../charts.js';
import { bars, barName } from '../insights.js';
import { openFood } from './index.js';

/* what it does, in one sentence. General nutrition facts, no advice */
const ROLE = {
  p: 'Protein builds and repairs muscle and other tissue.',
  c: 'Carbohydrates are the body’s main source of energy.',
  f: 'Fat supplies energy and helps the body to absorb vitamins A, D, E and K.',
  fib: 'Fibre helps digestion and prevents constipation.',
  fe: 'Iron is needed to make red blood cells, which carry oxygen around the body.',
  ca: 'Calcium builds bones and teeth, and muscles need it to contract.',
  zn: 'Zinc is needed to make new cells and to heal wounds.',
  mg: 'Magnesium helps to turn food into energy, and muscles and nerves need it.',
  k: 'Potassium balances the fluids in the body and helps the heart muscle to work.',
  ph: 'Phosphorus builds bones and teeth and helps to release energy from food.',
  va: 'Vitamin A is needed for sight in dim light, for skin and for the immune system.',
  vc: 'Vitamin C helps wounds to heal and helps the body to absorb iron from plant foods.',
  fol: 'Folate is needed to make red blood cells, and matters most before and early in pregnancy.',
  b1: 'Thiamine helps to release energy from food and keeps nerves healthy.',
  b2: 'Riboflavin helps to release energy from food and keeps skin and eyes healthy.',
  b3: 'Niacin helps to release energy from food and keeps skin and nerves healthy.',
  b6: 'Vitamin B6 helps the body to use protein and to make haemoglobin.',
  na: 'Sodium comes mostly from salt, and a high intake raises blood pressure. 2,000 mg is about 5 g of salt.',
  sfa: 'A high intake of saturated fat raises cholesterol. Ghee, butter, cream and coconut hold a lot of it.'
};
/* vitamins needed in tiny amounts get two decimals */
const fine = (k, v) => fmt(v, goals()[k] < 5 && v < 9.95 ? 2 : undefined);
const plain = k => NAME[k].replace(/ \(.*/, '').replace(/^./, c => c.toLowerCase());

/* k: the nutrient, days: the dates its amount is averaged over */
export function NutrientSheet({ k, days = [S.date] }) {
  useStore();
  const now = today(), limit = CAP.some(c => c[0] === k), unit = UNIT[k], of = goals()[k], use = days.filter(hasMeals), n = use.length || 1, val = d => hasMeals(d) ? daySum(d)[at[k]] : null, v = use.reduce((a, d) => a + val(d), 0) / n;
  const share = x => `${fmt(x / of * 100, 0)}% of your ${fmt(of)} ${unit} ${limit ? 'limit' : 'target'}`;
  /* thirty days, or three months when the amount covers more than that. The bars it is made of are solid, the others pale */
  const far = gapDays(use[0] || now, now) > 29, span = !far ? daysBack(30) : n > 1 ? daysBack(91) : daysBack(30, use[0]), list = bars(span, val, now).map(b => ({ ...b, off: !use.some(d => d >= b.from && d <= b.to) }));
  const words = b => b.v == null ? { name: barName(b, now), unit: 'Nothing logged' } : { name: barName(b, now), big: fine(k, b.v), unit: b.from === b.to ? unit : `${unit} a day`, line: share(b.v) };
  const from = topSources(use.flatMap(d => dayMeals(d).flatMap(m => m.items)), k, n, 5), add = limit || ['c', 'f'].includes(k) ? [] : sources(k, S.prof.diet, 5);
  return html`<${Sheet} title=${NAME[k]} left=${null} right=${html`<${Done} />`}>
    <${BarCard} rest=${{ name: n > 1 ? `Average of ${n} days` : barName({ from: use[0] || days[0], to: use[0] || days[0] }, now), big: fine(k, v), unit, line: share(v) }} list=${list} words=${words} hue=${['p', 'c', 'f'].includes(k) && k}
      target=${of} goalName=${limit ? 'Limit' : 'Target'} over=${limit ? of : undefined} tick=${x => fine(k, x)} label=${`${NAME[k]} by ${list[0].from === list[0].to ? 'day' : 'week'}. ${fine(k, v)} ${unit}, ${share(v)}`} />
    <p class="sec-f">${ROLE[k]}</p>
    ${from.length > 0 && html`<${Section} title="Where it came from"><div class="list">${from.map(([name, x]) => html`<${Row} key=${name} title=${cap(name)} val=${`${fine(k, x)} ${unit}`} />`)}</div></${Section}>`}
    ${add.length > 0 && html`<${Section} title=${`Foods high in ${plain(k)}`}><div class="list">${add.map(([f, x]) => html`<${Row} key=${f.code} title=${short(f.n)} sub=${`${portion(itemOf(f))}, ${fmt(f.v[0] * f.ug / 100, 0)} kcal`} val=${`${fine(k, x)} ${unit}`} chev onClick=${() => openFood({ food: f, d: S.date })} />`)}</div></${Section}>`}
  </${Sheet}>`;
}
