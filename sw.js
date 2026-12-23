/* Keeps the app working without a connection.

   The first visit downloads every file the app needs into a cache named after the version. From then on the page and
   its files all come from that one cache, so old and new files never mix, and the app opens at once on any connection.
   (Asking the network for the page first would put a new page on top of the old files, and would make every start wait.)

   The browser downloads this file again when the app opens, and js/pwa.js asks for it now and then. If it changed, the
   new version is downloaded next to the one in use. It takes over when the person taps "Reload" or next opens the app.

   Never touched: other websites, which is where keys go; anything but plain reads; and the photo model, which
   vision-worker.js keeps in a cache of its own, "calorie-vision-...". */

const ROOT = new URL('./', location).pathname;    // the folder this file is in: the app may live in any folder
const MINE = 'calorie-app' + ROOT;                // other apps at the same address have caches too, so only touch names that start like this
const SHARED = 'calorie-shared';                  // photos sent from another app, until js/pwa.js picks them up
const EDITING = ['localhost', '127.0.0.1'].includes(location.hostname);   // while working on the code, an edit shows at the next reload

addEventListener('install', e => e.waitUntil(download()));
addEventListener('activate', e => e.waitUntil(tidy()));
addEventListener('message', e => { if (e.data === 'use-now') skipWaiting(); });
addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url);
  if (url.origin !== location.origin || !url.pathname.startsWith(ROOT)) return;
  const path = url.pathname.slice(ROOT.length) || 'index.html';
  if (request.method === 'POST' && path === 'share') e.respondWith(receive(request));
  else if (request.method === 'GET' && SUMS.has(path)) e.respondWith(file(path, e));
});

/* ---------- downloading a version: all files or none ---------- */
const link = path => path === 'index.html' ? './' : path;   // some hosts redirect index.html to its folder, and a redirected answer can't be used as a page
/* "no-cache" makes the browser check that its own copy is current, and the checksum refuses a file from any other version */
const get = path => fetch(link(path), { cache: 'no-cache', integrity: 'sha256-' + SUMS.get(path) });
const sum = async res => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', await res.arrayBuffer()))));

async function download() {
  const here = await caches.open(HERE), names = (await caches.keys()).filter(n => n.startsWith(MINE) && n !== HERE);
  const before = await Promise.all(names.map(n => caches.open(n)));
  await Promise.all([...SUMS].map(async ([path, want]) => {
    if (await here.match(link(path))) return;                // an earlier try got this far
    const had = (await Promise.all(before.map(c => c.match(link(path))))).filter(Boolean);
    if (path in LATER && !had.length) return;                // not used on this device so far
    for (const res of had) if (await sum(res.clone()) === want) return here.put(link(path), res);   // unchanged, so no need to download it again
    await here.put(link(path), await get(path));
  }));
}
async function tidy() {
  for (const name of await caches.keys()) if (name.startsWith(MINE) && name !== HERE) await caches.delete(name);
}

/* ---------- answering ---------- */
let refill = null;
async function file(path, event) {
  if (EDITING) { const res = await fetch(link(path), { cache: 'no-cache' }).catch(() => null); if (res?.ok) return res; }
  const here = await caches.open(HERE), kept = await here.match(link(path));
  if (kept) return kept;
  if (path in FILES) event.waitUntil(refill ??= download().catch(() => {}));   // another app at this address cleared our cache: fill it again
  else try { const res = await get(path); event.waitUntil(here.put(link(path), res.clone())); return res; } catch {}   // first use of this file
  return fetch(link(path), { cache: 'no-cache' });
}

/* Android's share sheet posts photos here (share_target in the manifest). They wait in a cache while the app opens.
   Any website can post a form here too, and nothing in it tells the two apart. So only a few pictures of a size that phones take are kept, and the app asks before it reads them. */
const MOST = 4, LARGEST = 3e7;   // photos of one meal, and bytes of one
async function receive(request) {
  const photos = (await request.formData()).getAll('photos').filter(f => f.size > 0 && f.size <= LARGEST && /^image\/(?!svg)/.test(f.type)).slice(0, MOST);
  await caches.delete(SHARED); const box = await caches.open(SHARED);
  for (const [i, f] of photos.entries()) await box.put(`shared/${i}`, new Response(f, { headers: { 'content-type': f.type, 'x-name': encodeURIComponent(f.name) } }));
  return Response.redirect(new URL('./#shared', location), 303);
}

/* written by tools/build_sw.mjs, do not edit */
const VERSION = 'e14c1cd19d';
const FILES = {
  'css/add.css': 'WtYesciz7PRfvRhhrpAfS86F9tnQ5tD5T9fTN4FpPF0=',
  'css/app.css': 'RuqR+5uXMvnGbi+Ltq/DsiSamBUtKgWAJxtyX8rtYuA=',
  'css/body.css': 'c1xpfcwwUV93zo+swgYw8AUO+J4c1uUva0pkdmRSQXg=',
  'css/foods.css': 'xcFteMzOYG0HxQhaxcfOsgZm9ndEyE/bhLROPHc4uaM=',
  'css/photo.css': 'leATCD5kO6fVa2iCQvVTVh8+Ld2kUhEFlsTbeK8V+jw=',
  'css/trends.css': 'e/zzJpYLDvV81Aw2buyyFTwhRxJI0DtV83OcOHCMbwg=',
  'fonts/inter.woff2': 'LCldmeJtzzV9TQG88nD9aSS2AMmhPdjDY+8RT0xpdvo=',
  'foods.json': 'x+O2Zb0Mtm5OMl6uFHkAvgzyVH0xvAu7vCcEoKM3wBU=',
  'icon-180.png': 'cPoTA+Tf9jODmeGv08UpBU1wrJ8eRXtBIOzqctu3M5U=',
  'icon-192.png': 'n5Lt0tkBKhLK0LfAq+E41meVhPw/69iRO7mB6PqFPEQ=',
  'icon-512.png': 'nDQHqyNz2zigkAfbQcyWjWokVcDb4VNdFaIgKKXMNX4=',
  'icon-add-192.png': 'VsJWtXC9jb2UJtLdxkzV1+RPzlZPFAfQaeXY55LH1Co=',
  'icon-maskable-512.png': 'LMHg9CqCCvAQ3jjpCdt/3s8KDYSLGvbQOyuQsTv+Z5E=',
  'icon-mono-512.png': '3yVsj5LBED7bMzjV941x9phpkX/Cfp5UEud/RPkyXpE=',
  'icon-photo-192.png': 'KQ+Lx/A2+W+TvK5XyOtiif8h6q4+52iki8j2KQQnsQM=',
  'icon-scan-192.png': 'joIPRbd+DN94kM6sU1Qup4fLw8s5hfxcgz0khV0iS4Q=',
  'icon-water-192.png': 't65hBginUgBSaMxo/0RTsHAxbIB80n3cLR6j3C5iKZk=',
  'icon.svg': 'l7qioNPMypF3NkVwwwf7xfvpRlWMmAxVa4CZ/tRjOcM=',
  'index.html': 'hY5ogVwBe3phiy485Hh9++Q3+suXj3/UU4Rvc+8W9qw=',
  'js/app.js': '3LIE8xXZeEJQjN4TwJMNTBy069QU8KHFWb27R72/4GA=',
  'js/barcode.js': '7fBXmTrTH0CYLTV09S7ftdbybUr8SsaY/nvHD5kc75M=',
  'js/boot.js': 'lFFBryrawcUw3YGlX4HUtNixyWusBNwiUGRvXI40AQI=',
  'js/charts.js': 'eMuidVVoGjvdbSn7oYXKpS83oH4s0Nd5FzUwdea257I=',
  'js/demo.js': 'dmPvKMziDi4aOinOzS3EXNi4T9GTKx6yOnH2rVhgRCg=',
  'js/disk.js': 'GZGHf/rut9X/b6CerIuzwj7WrOdEQqdVSBlxurdqwsw=',
  'js/files.js': 'td9zMqVW5U/rcAlGZW2LOQleFrETGA8bcQph4F+xWUk=',
  'js/foods.js': 'U5Aim41WlJ9OqNjJQ7Ftw4FY1HSc/2uAfj3n+KCU/ps=',
  'js/icons.js': 'ay9YJthYN2MXCF4VjXiJFyQpTiGSdhP8qD8w/dKbs/o=',
  'js/ideas.js': 'YfVvpUhJQO5XeEnyUPLN/58shz7b9ykiDpqG16jYF8E=',
  'js/insights.js': '5kdDf8iWuKY1VtDQbS3aaw2Z2SlKmSNy9RDDXZG1cRY=',
  'js/lens.js': 'avNfl2/+p2XlzV4mQRemwCfaJNuUM7dtmflklzTp77E=',
  'js/model.js': '/HTdTNsLkxFkNmVGjUGG3YGHU6rbfYhkTNqFiFeMRbY=',
  'js/notify.js': 'XKP0iq0boFIlPIRSf4XdURinMcR11eOgnwD7y4ZKHEE=',
  'js/nutrition.js': 'YzRoKjZOYv6qeC1vZuFw1fB9+D7cOXD9PHl/wtxIdN4=',
  'js/pack.js': 'dU3RS+GFDSvVu004kR8UfnqMGLQXaxDjPhM7Rdl+nhc=',
  'js/plate.js': 'hhDCdgHC0Wz1GgOg4iCwNiITRHk9YE01TeHVMGJ/75E=',
  'js/pwa.js': 'Xg2YdY8/MTyb0rITUg+7mDXBhkKcGfKqp1sAhQLYkrw=',
  'js/reader.js': 'hGTLotuy6urgZt4pXIGfUJpa1ORPXsEeDJfVsEj6XAI=',
  'js/sheet.js': 'ut4UAQP3YaZa0JrJd9Clav1ASSCBZbqrbcaRb6jva1M=',
  'js/sheets/add.js': 'L7Y154k5i5eF/mPlqwXEr+Czxb0HJzO3qxLIl+RFqWQ=',
  'js/sheets/body.js': 'XRM5yTLjw8pJisqEwXOFpQQA0+NlBWqU0lUbFnGgn1w=',
  'js/sheets/calendar.js': 'U7kHGnSAxiRjNIKBj6EZjUsiZyvPZUKRm5J2qmFybZc=',
  'js/sheets/data.js': 'gO078mC5Dt7Gc3e0vPpi6TG4RFHbRmW001I+loWQhBI=',
  'js/sheets/food.js': 'hZz40XgFFQ/4nnk9Fn54cdEF2JenBZww5k+pyS2/34g=',
  'js/sheets/index.js': 'v81MBzB+5BNQWEPsnGtXVsgErqw8a+e6ePKJ4pSGRPI=',
  'js/sheets/meal.js': 'z1MfiGeBH2GbmpujSKQn2l4Eli23RwTa4M4zZFJqcq8=',
  'js/sheets/myfood.js': 'x79rdZD2rjfrY6rO7sa0EJio/A7XJJ50r/fBPa3NHWw=',
  'js/sheets/nutrient.js': '6OREAFpwkrSDG3YtzMMi5ZeuC1v1n3H+ASSgHGv0D0c=',
  'js/sheets/parts.js': 'GAVxIgln+EI4xswOYaqzwAjcyjnsspyNicXYE/ZAJoE=',
  'js/sheets/photo.js': 'rIR02nfcNgKtFWL8REOcJR3L/6g4IsHb7t3hYr668v8=',
  'js/sheets/quick.js': 'sl/DHSoF6BfDSsBxXzCJGe19NpwE4gsQqEBhY6eMtbI=',
  'js/sheets/reading.js': 'ru2FNdVoA/m6v/rY/BROxSOkk1/2KYQABf5XuQH2tEA=',
  'js/sheets/recipe.js': 'aGc3gVeTbxGeXl7fKqHIq3Yv1FSDVGCDTiJX3t8Ldnc=',
  'js/sheets/scan.js': 'nSDZUxmNJ0S8mz1dsQ3eH1/ETHRdRrFfJwChQ9HgSck=',
  'js/sheets/settings.js': 'hxv81Rp/fYRdPai+WFVr/beJPTLWFZGYxBrvV5iPMjs=',
  'js/sheets/welcome.js': 'SHn2M7wtyzea86BQUoEZVOkI9e+DBi4Ig82K+XdsdYw=',
  'js/store.js': '9fGQyAM0YT+5ltUzHkzeD6k7S+F+f0SRx571lffei2o=',
  'js/trust.js': 'oBKkHVJRc6Gi3iNwED5B0bpPa9Adi+veAaazOz608CQ=',
  'js/typed.js': 'tSl7QPz4C25QhXg2K9jtdeBmaPHzu3g068uBFC29YNs=',
  'js/ui.js': '+SM8p3MK3w3BpY7qLWqOABWtVQSSiOiXNaxsfUvDZ0E=',
  'js/util.js': 'uGVc/ZBAkwgT7V4BD0X+KG7IlfbXouTlUAKc/t7Wr10=',
  'js/vendor/preact.js': 'vJq4CWKeEHETKQ83LODKWdDsDfD6fzPNB6/s64Yw13c=',
  'js/views/foods.js': 'kUmv1asBq/azXQTRZ5eyphBSwouDei3oQpygizsovB8=',
  'js/views/nutrients.js': 'iZzw7O81K3KW+Jqo05C+GAwELip8ygr5eEUbB2a/E48=',
  'js/views/today.js': 'EsT0FqR1ReWSha/+LLG+pcgaa3tFvc8QMT7+oNQ8TZ4=',
  'js/views/trends.js': 'Eg6TVSleFGTj4GY6ruviRoqIs/ph6W5NpJvxWQy6Fw0=',
  'manifest.webmanifest': 'Pb8FsBeeS83agLV1VN+XWJWVRWKbIuNIPJXLET3gAZo=',
  'scan-worker.js': 'w0ahStmnpz1VpUClV3UZ7VPAbnkMuicitVVLNTwdbsk=',
  'standalone.js': 'OH3KPJV9YLD3avrmoLKjE8q7NYY6Di9XHIYFAino7go=',
  'vision-worker.js': '77hopJ0yC+8eFmfSX32vUzby2OK3A52eCoSYo5ABBpE=',
  'vision/ort.mjs': 'JEqN+ooY2jnw9UXFrA/EKx4l2narhS3Ig5d7D7M6dII='
};
const LATER = {
  'vendor/zxing.js': 'ywm8X65IHn/dcZCG39ov/EXoVYJTHD2NqjIYf3sIi6k=',
  'vendor/zxing.wasm': 'mDVM1lPKRd2HVnPDSrSw6ZVnLz7adY1qt5oe2Ld4EfE='
};
/* end of the written part */
const HERE = MINE + VERSION, SUMS = new Map(Object.entries({ ...FILES, ...LATER }));
