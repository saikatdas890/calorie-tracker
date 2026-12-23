/* Where records are kept. Two drivers with the same methods:
     browserDisk  IndexedDB in this browser (the website)
     claudeDisk   the artifact's private database (inside Claude)
   load(onData, onError) calls onData({ meals, days, foods, combos: [[id, data]], prof, whole, missed }) as soon as there is something to show, and again
   when another tab or device changes something. missed: what the first version had saved could not be brought over. */
import { KINDS } from './model.js';
import { shift, today } from './util.js';

const OLD = 'thali-v1';   // everything the first version saved, kept as it was in case of a problem
const readOld = () => { try { return JSON.parse(localStorage.getItem(OLD)) || null; } catch { return null; } };
const wait = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const done = tx => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error || new Error('aborted')); });
const sleep = ms => new Promise(ok => setTimeout(ok, ms));

export async function browserDisk() {
  let db = null, talk = null;
  const connect = async () => {
    const open = indexedDB.open('calorie-tracker', 1);
    open.onupgradeneeded = () => { for (const k of [...KINDS, 'kv']) if (!open.result.objectStoreNames.contains(k)) open.result.createObjectStore(k); };
    db = await wait(open); db.onversionchange = () => db.close();
  };
  try { await connect(); } catch { return memoryDisk(); }   // only when the browser refuses. A slow one is waited for, or meals would go into thin air
  /* Browsers may close the connection while the app is open, for instance when an iPhone puts it to sleep: open it again and try once more */
  const sure = async job => { try { return await job(); } catch (e) { if (/quota/i.test(e?.name)) throw e; await Promise.race([connect(), sleep(8000).then(() => { throw e; })]); return job(); } };
  try { talk = new BroadcastChannel('calorie-tracker'); } catch {}
  const said = m => talk?.postMessage(m);

  const all = async kind => { const s = db.transaction(kind).objectStore(kind), [keys, rows] = await Promise.all([wait(s.getAllKeys()), wait(s.getAll())]); return keys.map((k, i) => [k, rows[i]]); };
  const kv = k => wait(db.transaction('kv').objectStore('kv').get(k));
  const read = async () => { const [meals, days, foods, combos, prof] = await Promise.all([...KINDS.map(all), kv('prof')]); return { meals, days, foods, combos, prof: prof || {}, whole: true }; };

  /* Bring over what the first version kept in localStorage, and later whatever was still logged in an open window of it.
     The ids that were taken are remembered, so a meal deleted here doesn't come back. */
  async function adopt() {
    const old = readOld(), had = await kv('adopted'), taken = new Set(had?.ids), fresh = (Array.isArray(old?.meals) ? old.meals : []).filter(m => m?.id && !taken.has(String(m.id)));
    if (had && !fresh.length) return; const tx = db.transaction(['meals', 'kv'], 'readwrite');
    for (const { id, old: _, ...body } of fresh) tx.objectStore('meals').put(body, String(id));
    if (!had && old?.prof && Object.keys(old.prof).length) tx.objectStore('kv').put(old.prof, 'prof');
    tx.objectStore('kv').put({ at: Date.now(), ids: [...taken, ...fresh.map(m => String(m.id))] }, 'adopted'); await done(tx);
  }
  const write = (stores, job) => sure(async () => { const tx = db.transaction(stores, 'readwrite'); job(tx); await done(tx); });

  return {
    kind: 'browser',
    async load(onData) {
      let missed = false; try { await sure(adopt); } catch (e) { console.error(e); missed = true; }
      onData({ ...await sure(read), missed }); if (talk) talk.onmessage = async () => onData(await sure(read));
    },
    async put(kind, id, data) { await write(kind, tx => tx.objectStore(kind).put(data, id)); said(kind); },
    async del(kind, id) { await write(kind, tx => tx.objectStore(kind).delete(id)); said(kind); },
    async setProf(p) { await write('kv', tx => tx.objectStore('kv').put(p, 'prof')); said('prof'); },
    /* Restore a backup in one step, so a failure leaves the old data in place. fresh: empty everything first */
    async restore(data, prof, fresh) {
      await write([...KINDS, 'kv'], tx => {
        for (const k of KINDS) { const s = tx.objectStore(k); if (fresh) s.clear(); for (const [id, row] of data[k]) s.put(row, id); }
        tx.objectStore('kv').put(prof, 'prof');
      }); said('all');
    },
    everyMeal: () => sure(() => all('meals')),
    async between() { return []; }   // all of it is in memory already
  };
}

/* some private windows refuse IndexedDB: keep working, and say that nothing will be saved */
export function memoryDisk() {
  const old = readOld();
  return { kind: 'memory', async load(onData) { onData({ meals: (old?.meals || []).filter(m => m?.id).map(m => [m.id, m]), days: [], foods: [], combos: [], prof: old?.prof || {}, whole: true }); }, async put() {}, async del() {}, async setProf() {}, async restore() {}, async everyMeal() { return null; }, async between() { return []; } };
}

/* Claude's database: one private document per record, under data/users/<id>/ */
export const WINDOW = 95;   // days of meals kept in memory; older days load when they are opened
export async function claudeDisk(claude) {
  let db, user; for (const ms of [0, 1500, 4000]) { await sleep(ms); [db, user] = await Promise.all([db || claude.use('db'), user || claude.use('user')]); if (db && user) break; }   // null can mean that it only failed to load this time
  const uid = user ? await user.id() : null; if (!db || !uid) return null;
  const base = `data/users/${uid}`, col = k => db.collection(`${base}/lists/${k}`), prof = db.doc(`${base}/profile`), from = () => shift(today(), -WINDOW), plain = x => JSON.parse(JSON.stringify(x));
  const rows = q => q.docs.map(x => [x.id, x.data()]);
  return {
    kind: 'claude',
    async load(onData, onError) {
      const got = {}, tell = () => { if (['meals', 'days', 'foods', 'combos', 'prof'].every(k => got[k])) onData({ ...got, whole: false }); };
      const hear = (k, q, pick) => q.onSnapshot(s => { if (s.metadata.fromCache && (k === 'prof' ? !s.exists : s.empty)) return; got[k] = pick(s); tell(); }, onError);
      hear('prof', prof, s => s.exists ? { ...s.data() } : {});
      hear('meals', col('meals').where('d', '>=', from()).orderBy('d', 'desc').limit(1000), rows);
      hear('days', col('days').orderBy('d', 'desc').limit(1000), rows);
      hear('foods', col('foods').limit(1000), rows);
      hear('combos', col('combos').limit(300), rows);
    },
    put: (kind, id, data) => col(kind).doc(id).set(plain(data)),
    del: (kind, id) => col(kind).doc(id).delete(),
    setProf: p => prof.set(plain(p)),
    /* one record at a time, so only what the file brings is written */
    async restore(data, p) { for (const k of KINDS) for (const [id, row] of data[k]) await col(k).doc(id).set(plain(row)); await prof.set(plain(p)); },
    /* meals from before the window, for a day or a month that is opened */
    async between(a, b) { return a >= from() ? [] : rows(await col('meals').where('d', '>=', a).where('d', '<=', b).orderBy('d', 'desc').limit(1000).get()); },
    async everyMeal() {
      const all = new Map(); let end = '9999-12-31';
      for (let i = 0; i < 40; i++) { const q = await col('meals').where('d', '<=', end).orderBy('d', 'desc').limit(1000).get(), n = all.size; rows(q).forEach(([id, r]) => all.set(id, r)); if (q.docs.length < 1000 || all.size === n) break; end = q.docs.at(-1).data().d; }
      return [...all];
    }
  };
}
