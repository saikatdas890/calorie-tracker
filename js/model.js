/* The shape of everything that is saved, and the checks each record passes on the way in.
   Records come from this browser, from Claude's database, from older versions and from backup files, so nothing is trusted.

   meal   { id, d: 'YYYY-MM-DD', t: ms, slot, name, thumb: small JPEG data URL or '', items: [item] }
   item   { n: name, code: food code or '', g: grams, u: unit name, ug: grams in one unit, src: 'db' | 'ai' | 'me', v: [21 values per 100 g],
            q?, m?: amount and measure the person chose, such as 2 and 'katori'
            e?: the AI's own values, db?: the table's values, seen?: what the AI saw, sure?: 'high' | 'medium' | 'low' }
   day    { d, water?: ml, weight?: kg }
   food   { code: 'my-...', n, u, ug, v, kind: 'food' | 'recipe' | 'pack', bar?: barcode, brand?, parts?: [item], out?: cooked grams, serves?, t,
            label?: { per: 100 | 1, salt?: 1, has: [keys] } how its label was typed and which values it gave, see pack.js }
   combo  { id, name, items: [item], t }
   prof   { sex, age, wt, ht, act, goal, kcal, diet, goalWt, water: ml a day, glass: ml, fav: [codes], theme, accent, seen: version of the last welcome } */
import { num, isDate } from './util.js';
import { K, SLOTS } from './nutrition.js';

export const KINDS = ['meals', 'days', 'foods', 'combos'];
const text = (x, n) => typeof x === 'object' ? '' : String(x ?? '').slice(0, n);   // null, lists and objects have no place where a text belongs
const vals = v => K.map((_, i) => num(v?.[i]));
const list = x => Array.isArray(x) ? x : [];

export function cleanItem(i) {
  if (!i || typeof i !== 'object') return null;
  const o = { n: text(i.n || 'Food', 120), code: text(i.code, 60), g: num(i.g, 0, 5000), u: text(i.u, 40), ug: num(i.ug, 0, 5000) || 100, src: ['db', 'ai', 'me'].includes(i.src) ? i.src : 'db', v: vals(i.v) };
  if (i.q > 0 && i.m) { o.q = num(i.q, 0, 5000); o.m = text(i.m, 40); }
  if (Array.isArray(i.e)) o.e = vals(i.e);
  if (Array.isArray(i.db)) o.db = vals(i.db);
  if (i.seen) o.seen = text(i.seen, 60);
  if (['high', 'medium', 'low'].includes(i.sure)) o.sure = i.sure;
  return o;
}
const items = x => list(x).slice(0, 60).map(cleanItem).filter(Boolean);
const THUMB = /^data:image\/(jpeg|webp|png);base64,[\w+/=]+$/;

export const cleanMeal = (id, b = {}) => ({ id: String(id), d: isDate(b.d) ? b.d : '1970-01-01', t: num(b.t, 0, 1e14), slot: SLOTS.includes(b.slot) ? b.slot : 'Snack', name: text(b.name || 'Meal', 80), thumb: typeof b.thumb === 'string' && b.thumb.length < 6e4 && THUMB.test(b.thumb) ? b.thumb : '', items: items(b.items) });
export const cleanDay = (id, b = {}) => { const o = { d: id }; if (b.water > 0) o.water = num(b.water, 0, 2e4); if (b.weight > 0) o.weight = Math.round(num(b.weight, 20, 400) * 10) / 10; return o; };
export function cleanFood(id, b = {}) {
  const o = { code: String(id), n: text(b.n || 'My food', 120), u: text(b.u || 'serving', 40), ug: num(b.ug, 0, 5000) || 100, v: vals(b.v), kind: ['food', 'recipe', 'pack'].includes(b.kind) ? b.kind : 'food', t: num(b.t, 0, 1e14) };
  if (b.bar) o.bar = text(b.bar, 20).replace(/\D/g, '');
  if (b.brand) o.brand = text(b.brand, 80);
  if (b.label) o.label = { per: b.label.per === 100 ? 100 : 1, ...(b.label.salt ? { salt: 1 } : {}), has: list(b.label.has).filter(k => K.includes(k)) };
  if (b.kind === 'recipe') { o.parts = items(b.parts); o.out = num(b.out, 0, 1e5); o.serves = num(b.serves, 1, 100); }
  return o;
}
export const cleanCombo = (id, b = {}) => ({ id: String(id), name: text(b.name || 'Saved meal', 80), items: items(b.items), t: num(b.t, 0, 1e14) });

export function cleanProf(b) {
  b = b && typeof b === 'object' ? b : {}; const o = {};
  if (['m', 'f'].includes(b.sex)) o.sex = b.sex;
  if (b.age >= 18) o.age = Math.round(num(b.age, 18, 100));
  if (b.wt > 0) o.wt = num(b.wt, 25, 300);
  if (b.ht > 0) o.ht = num(b.ht, 100, 230);
  if (b.act !== undefined) o.act = Math.round(num(b.act, 0, 2));
  if (['keep', 'lose', 'gain'].includes(b.goal)) o.goal = b.goal;
  if (b.kcal >= 1200) o.kcal = Math.round(num(b.kcal, 1200, 6000));
  if (['egg', 'veg'].includes(b.diet)) o.diet = b.diet;
  if (b.goalWt > 0) o.goalWt = num(b.goalWt, 30, 300);
  if (b.water > 0) o.water = Math.round(num(b.water, 500, 6000));
  if (b.glass > 0) o.glass = Math.round(num(b.glass, 50, 1000));
  if (Array.isArray(b.fav)) o.fav = [...new Set(b.fav.filter(x => typeof x === 'string' && x.length <= 200))].slice(0, 300);
  if (['light', 'dark'].includes(b.theme)) o.theme = b.theme;
  if (['blue', 'teal', 'graphite'].includes(b.accent)) o.accent = b.accent;
  if (b.seen) o.seen = num(b.seen, 0, 1e4);
  return o;
}
export const CLEAN = { meals: cleanMeal, days: cleanDay, foods: cleanFood, combos: cleanCombo };
export const idOf = { meals: m => m.id, days: x => x.d, foods: f => f.code, combos: c => c.id };
/* Ids the app could have made itself. Claude's database refuses others, and a food with the code of a built-in one would take its place. */
export const goodId = (kind, id) => kind === 'days' ? isDate(id) : /^[\w.~:@+-]{1,200}$/.test(id) && (kind !== 'foods' || id.startsWith('my-'));
