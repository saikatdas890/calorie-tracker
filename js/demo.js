/* A made-up fortnight and a month of weights, so the charts can be explored before anything is logged. Never saved. */
import { F, itemOf, short } from './foods.js';
import { cleanMeal } from './model.js';
import { daysBack, day } from './util.js';

/* [food, how many of its own measure], or [food, amount, measure] */
const B = [[['Idli', 2], ['Sambar', 1], ['Coconut chutney', 2]], [['Vegetable poha', 1], ['Banana', 1]], [['Masala dosa', 1], ['Coconut chutney', 2]], [['Potato parantha', 2], ['Curd, plain', 1]], [['Vegetable upma', 1], ['Papaya', 1]]];
const L = [[['Boiled rice', 1, 'bowl'], ['Mixed dal', 1], ['Potato cauliflower', 1], ['Curd, plain', 1]], [['Chapati/Roti', 3], ['Kidney bean curry', 1.5], ['Tomato onion raita', 1]], [['Vegetable biryani', 1], ['Tomato onion raita', 1]], [['Boiled rice', 2], ['Fish curry', 1.5]], [['Chapati/Roti', 3], ['Spinach paneer (', 1.5]]];
const N = [[['Almonds', 15]], [['Potato samosa', 2]], [['Guava', 1]], [['Peanuts', 1]], [['Orange', 1]]];
const D = [[['Chapati/Roti', 3], ['Chicken curry', 1.5]], [['Chapati/Roti', 3], ['Whole moong', 1.5], ['Paneer, plain', 3]], [['Boiled rice', 2], ['Sambar', 1.5], ['Boiled egg (', 2]], [['Chapati/Roti', 4], ['Pea paneer curry', 1.5]], [['Boiled rice', 2], ['Dal makhani', 1.5]]];

export function demoData(n = 30) {
  const meals = new Map(), days = new Map(), find = name => F.find(f => f.n.toLowerCase().startsWith(name.toLowerCase()));
  const add = (d, slot, list, h) => { const items = list.map(([name, n, m]) => { const f = find(name); return f && itemOf(f, n, m); }).filter(Boolean), id = `demo-${d}-${slot}`; meals.set(id, cleanMeal(id, { d, t: +day(d) + h * 36e5, slot, name: items.map(i => short(i.n)).slice(0, 3).join(', '), items })); };
  daysBack(n).forEach((d, i) => {
    const e = (i * 7) % 5, now = i === n - 1;
    add(d, 'Breakfast', B[(i + 1) % 5], 8.5); add(d, 'Lunch', L[(i + e) % 5], 13);
    if (!now) { if (i % 6 !== 4) add(d, 'Snack', N[(i * 3) % 5], 17); if (i % 11 !== 7) add(d, 'Dinner', D[(i * 2 + 1) % 5], 20.5); }
    days.set(d, { d, water: now ? 1250 : 1500 + (i * 5 % 4) * 250, ...(i % 3 === 0 || now ? { weight: Math.round((73.6 - i * .045 + ((i * 7) % 5 - 2) * .12) * 10) / 10 } : {}) });
  });
  return { meals, days };
}
