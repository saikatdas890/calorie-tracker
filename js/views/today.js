/* Today: how the day stands, what was eaten, and the next thing to log. */
import { html, useLayoutEffect, useMemo, useRef } from '../vendor/preact.js';
import { S, dayMeals, daySum, goals, goTo, openSlot, water, weights, lastWeight, addWater, copyDay, removeMeal } from '../store.js';
import { Page, IconBtn, Section, Row, Swipe, Ring, Macros, Meter, Icon, SLOT_ICON, focusTitle, useMedia, useCount } from '../ui.js';
import { today, shift, day, nice, dayName, daysBack, gapDays, fmt, cx, plural, clamp } from '../util.js';
import { SLOTS, sumItems, nowSlot } from '../nutrition.js';
import { short, portion, itemOf } from '../foods.js';
import { suggest } from '../ideas.js';
import { openAdd, openMeal, openFood, openWater, openWeight, openCalendar, openSettings, openNutrient } from '../sheets/index.js';
import { Spark } from '../charts.js';

/* the last few weeks, a week to a page; swipe back for earlier days */
function Week({ t }) {
  const box = useRef(), pages = Math.min(52, Math.max(6, Math.ceil((gapDays(S.date, today()) + 1) / 7))), page = Math.floor(gapDays(S.date, today()) / 7);
  const weeks = useMemo(() => Array.from({ length: pages }, (_, i) => daysBack(7, shift(today(), -7 * (pages - 1 - i)))), [pages, today()]);
  useLayoutEffect(() => {
    const b = box.current, line = () => { b.scrollLeft = b.clientWidth * (pages - 1 - Math.min(page, pages - 1)); };
    line(); const ro = new ResizeObserver(line); ro.observe(b); return () => ro.disconnect();   // stay on the chosen week when the screen turns
  }, [page, pages]);
  /* Tab reaches the chosen day; the arrow keys go to the days beside it */
  const keys = e => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!by) return; e.preventDefault(); goTo(shift(S.date, by)); requestAnimationFrame(() => box.current?.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true })); };
  return html`<div class="week" ref=${box} role="group" aria-label="Days" onKeyDown=${keys}>${weeks.map(ds => html`<ol key=${ds[0]}>${ds.map(d => { const k = daySum(d)[0]; return html`<li key=${d}><button type="button" class=${d === today() && 'now'} tabindex=${d === S.date ? 0 : -1} aria-pressed=${d === S.date} aria-label=${`${nice(d, { weekday: 'long', day: 'numeric', month: 'long' })}, ${k ? fmt(k) + ' kcal' : 'nothing logged'}`} onClick=${() => goTo(d)}><span>${nice(d, { weekday: 'narrow' })}</span><b>${day(d).getDate()}</b><i class=${cx(!k && 'none', k > t.kcal * 1.1 && 'over')}></i></button></li>`; })}</ol>`)}</div>`;
}

function Calories({ d, sum, t }) {
  const left = Math.round(t.kcal) - Math.round(sum[0]), past = d < today(), shown = useCount(past ? Math.round(sum[0]) : Math.abs(left));   // nothing is left of a day that is over
  return html`<section class="card kcal" aria-label="Calories and macros"><div class="top"><div><div class="big">${fmt(shown, 0)}</div><div class="t-head">${past ? 'kcal eaten' : left < 0 ? 'kcal over' : 'kcal left'}</div><p class="t-sub dim num">${past ? '' : `${fmt(sum[0], 0)} eaten `}of ${fmt(t.kcal, 0)}</p></div>
    <${Ring} value=${sum[0]} of=${t.kcal} label=${`${Math.round(sum[0] / t.kcal * 100)} percent of the day's calories`} /></div><${Macros} sum=${sum} t=${t} onPick=${k => openNutrient({ k, days: [d] })} /></section>`;
}

function Meals({ d, meals }) {
  const before = meals.length ? [] : dayMeals(shift(d, -1));
  const rows = SLOTS.flatMap(slot => { const l = meals.filter(m => m.slot === slot); return l.length ? l : [{ slot, empty: true }]; });
  const pics = meals.some(m => m.thumb), icon = slot => pics ? SLOT_ICON[slot] : undefined;   // an icon only stands in for a photo when there are others
  return html`<div class=${cx('list', pics && 'photos')}>${rows.map(m => m.empty
    ? html`<${Row} key=${m.slot} icon=${icon(m.slot)} title=${html`<span class="t-head">${m.slot}</span>`} aria-label=${`Add ${m.slot.toLowerCase()}`} onClick=${() => openAdd({ slot: m.slot, d })}><span class="disc tint-disc"><${Icon} name="plus" w="bold" size=${15} /></span></${Row}>`
    : html`<${Swipe} key=${m.id} onDo=${() => { removeMeal(m); focusTitle(); }}><${Row} icon=${icon(m.slot)} img=${m.thumb} title=${html`<span class="t-head">${m.slot}</span>`} sub=${m.name} val=${html`<b>${fmt(sumItems(m.items)[0], 0)}</b> <small>kcal</small>`} onClick=${() => openMeal({ meal: m })} /></${Swipe}>`)}
    ${before.length > 1 && html`<${Row} class="tint" title=${d === today() ? 'Same as yesterday' : 'Same as the day before'} val=${html`<b>${fmt(daySum(shift(d, -1))[0], 0)}</b> <small>kcal</small>`} onClick=${() => copyDay(shift(d, -1), d)} />`}</div>`;
}

function WaterTile({ d, t }) {
  const ml = water(d), glass = S.prof.glass || 250, n = Math.round(ml / glass * 10) / 10, goal = Math.round(t.water / glass);
  return html`<div class="card tile c-water"><button type="button" class="hd" onClick=${() => openWater({ d })}><${Icon} name="drop" w="fill" size=${17} />Water</button>
    <div class="v"><b>${fmt(n)}</b> of ${plural(goal, 'glass', 'glasses')}</div>
    <div class="fill-up">${goal > 12 ? html`<div class="cups"><${Meter} value=${ml} of=${t.water} /></div>` : html`<div class="cups" aria-hidden="true">${Array.from({ length: goal }, (_, i) => html`<i key=${i}><u style=${`width:${clamp(ml / glass - i, 0, 1) * 100}%`}></u></i>`)}</div>`}
      <${IconBtn} class="fill" icon="plus" size=${16} label="Add a glass" onClick=${() => addWater(d, glass)} /></div></div>`;
}
function WeightTile({ d }) {
  const w = weights().filter(x => x[0] <= d), last = w.at(-1)?.[1] ?? (d === today() ? lastWeight() : null);   // as it was on that day
  return html`<button type="button" class="card tile c-weight" onClick=${() => openWeight({ d })}><span class="hd"><${Icon} name="scales" w="fill" size=${17} />Weight</span>
    ${last ? html`<span class="v"><b>${fmt(last, 1)}</b> kg</span>${w.length > 1 ? html`<${Spark} points=${w.slice(-14).map(x => x[1])} />` : html`<span class=${cx('t-sub', w[0]?.[0] === d ? 'dim' : 'link')}>${w[0]?.[0] === d ? 'First one logged' : 'Log weight'}</span>`}` : html`<span class="t-sub dim">See how it moves over time</span><span class="t-sub link">Log weight</span>`}</button>`;
}

function Ideas({ slot, sum, t, meals, d }) {
  const { list } = suggest(slot, sum, t, meals, S.prof.diet); if (!list.length) return null;
  return html`<${Section} title=${`Ideas for ${slot.toLowerCase()}`} foot="Chosen for what today is low in."><div class="list">${list.map(({ f, g }) => html`<${Row} key=${f.code} title=${short(f.n)} sub=${`${portion(itemOf(f))}, ${fmt(f.v[0] * f.ug / 100, 0)} kcal`} val=${`+${fmt(g.v / t[g.k] * 100, 0)}% ${g.n}`} chev onClick=${() => openFood({ food: f, slot, d })} />`)}</div></${Section}>`;
}

export function Today() {
  const wide = useMedia('(min-width: 1000px)'), d = S.date, isT = d === today(), t = goals(), sum = daySum(d), meals = dayMeals(d), next = openSlot(d, nowSlot());
  const plate = html`<${Calories} d=${d} sum=${sum} t=${t} />`, tiles = html`<div class="two tiles"><${WaterTile} d=${d} t=${t} /><${WeightTile} d=${d} /></div>`, list = html`<${Section} title="Meals"><${Meals} d=${d} meals=${meals} /></${Section}>`;
  const more = isT && html`<${Ideas} slot=${next} sum=${sum} t=${t} meals=${meals} d=${d} />`;
  return html`<${Page} title=${dayName(d)} sub=${nice(d, { weekday: isT || dayName(d) === 'Yesterday' ? 'long' : undefined, day: 'numeric', month: 'long', year: d.slice(0, 4) === today().slice(0, 4) ? undefined : 'numeric' })}
    end=${html`${!isT && html`<button type="button" class="btn small now-btn" onClick=${() => goTo(today())}>Today</button>`}<${IconBtn} icon="calendar-blank" label="Calendar" onClick=${() => openCalendar()} /><${IconBtn} icon="gear-six" w="fill" size=${20} label="Settings" onClick=${() => openSettings()} />`}>
    <${Week} t=${t} />
    ${wide ? html`<div class="cols"><div>${plate}${tiles}</div><div>${list}${more}</div></div>` : html`${plate}${list}${tiles}${more}`}
  </${Page}>`;
}
