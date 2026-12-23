# Calorie Tracker

A food diary for Indian meals: calories, protein, carbs, fat, and 14 vitamins and minerals. It opens at <https://saikatdas890.github.io/calorie-tracker/>.

<p><img src="screenshots/today-light.png" width="210" alt="Today: calories left, macros, water, weight and meals"> <img src="screenshots/add-light.png" width="210" alt="Adding a meal by photo, description, barcode or search"> <img src="screenshots/trends-light.png" width="210" alt="Trends over a week"> <img src="screenshots/today-dark.png" width="210" alt="Today in dark mode"></p>

It is a static site: no server, no account, no build step.

## What it does

- Logs a meal from up to four photos, a description, a search, or the barcode on a pack
- Counts more than 1,200 foods and dishes in pieces, katoris, glasses or grams
- Keeps your own foods and recipes, favourites, and meals you eat often
- Copies a meal or a whole day to another day
- Compares the day with your targets, and with the ICMR-NIN 2020 allowances for vitamins and minerals
- Suggests dishes that fit the calories left and add what the day is short of, for vegetarians too
- Logs water and weight
- Shows how a week, a month or three months went
- Works without a connection, in light and dark, on phones and computers

The same code also runs as a page inside Claude. There, Claude reads the photos and what you log is kept in your private storage. Barcodes and offline use are only on the website.

## Put it on your phone

- **Android:** open the site in Chrome, then **Settings > Install the app** in the app, or **Add to Home screen** in Chrome's menu. A long press on the icon offers shortcuts, and photos can be sent to the app from the share menu.
- **iPhone:** open the site in Safari, tap **Share**, then **Add to Home Screen**. The app on the Home Screen keeps its own data, apart from Safari. To bring your meals along, back up in Safari and restore the file in the app.

After the first visit it opens without a connection. Two things still need one: reading photos with Gemini or Claude, and looking up a pack for the first time. When a new version is ready, the app says "Update ready". It is used when you tap **Reload**, or the next time the app opens.

## Run it

Serve the folder with any web server:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Opening `index.html` directly will not work, because browsers don't load modules and data from a file.

## Publish it on GitHub Pages

1. After any change, update the list of files that phones keep. Without this step, people who have the app never get the change.

   ```sh
   node tools/build_sw.mjs
   ```

2. Run the tests. They fail if step 1 was forgotten. They need Node 22 and nothing else.

   ```sh
   node --test "tests/*.test.mjs"
   ```

3. Push to `main`. In the repository, **Settings > Pages** is set to **Deploy from a branch**, `main`, `/ (root)`.

## Three ways to read a photo

Choose one in the app under **Settings > Photo reading**.

| | On this device (default) | Google Gemini | Claude |
| --- | --- | --- | --- |
| Cost | Free | Free key, with Google's usage limits | Paid key, billed by Anthropic |
| Needs a key | No | Yes, from [Google AI Studio](https://aistudio.google.com/apikey) | Yes, from the [Anthropic Console](https://platform.claude.com/settings/keys) |
| Where the photo goes | Nowhere | Google, which may use free-key content to improve its products | Anthropic |
| Dishes | Suggests up to 8, you tap the right ones | Names them | Names them |
| Portions | Your usual amount or one serving, which you adjust | Estimated from the photo | Estimated from the photo |
| Descriptions | Matched by name to the food list | Read and estimated | Read and estimated |

If a key option fails, the app offers to read the same photo on the device.

Keys are encrypted in the visitor's browser, with a lock that can't be copied out of it, and sent only to the company they belong to. Never commit a key to this repository. All GitHub Pages sites under one username share a web address, so a page there that someone tampered with could still use a stored key. Use a separate key, and give a paid one a low spending limit.

### How well the on-device reader does

A copy trained without them was tested on 200 single-dish photos, running in Chromium. The version here was then trained on all the photos. 93 of them showed a dish that was in the food list at the time:

| Right dish within | Share of the 93 photos |
| --- | --- |
| First suggestion | 67% |
| First 3 | 83% |
| All 8 | 97% |

Those photos cover the 80 dishes it was trained on, which lean towards curries, breads and sweets. Another 81 everyday foods, such as idli, dosa, samosa, pizza and fruit, are recognised from their names alone and are less reliable. In an earlier test on dishes it had never seen photos of, the right one was in the first 5 a little over half the time. Large thalis with many bowls are its weakest case. It cannot judge portions.

### What it is made of

[TinyCLIP](https://github.com/wkcn/TinyCLIP) ResNet-19M, compressed to 21 MB, with a small layer trained on the photos in [IndianFood-Classification-and-CaloriePrediction](https://github.com/DavidJaison7/IndianFood-Classification-and-CaloriePrediction). It runs in [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 1.31.1. Everything is served from this repository, so using it contacts no other company. The first photo downloads about 25 MB, which the browser then keeps.

## Where your data is kept

What you log stays in this browser, on this device. It does not sync, and clearing the browser's data for the site deletes it. The only things that leave the device are photos and descriptions sent to Gemini or Claude, if you chose one of them, and the number on a pack, which is looked up at Open Food Facts.

**Settings > Your data** has the rest:

- **Back up** saves everything to one file. Keep it somewhere else, such as Google Drive. Keys are never in it.
- **Restore a backup** adds the file to what is there, or replaces it.
- **Export** writes CSV files for Excel or Google Sheets.
- **Delete everything** empties the app.

Meals from the first version of this site are carried over by themselves.

## What keeps it safe

- The page may only run its own files, and only talk to the services named above. Code that is slipped in is refused, even if it finds its way into the page.
- No program comes from another website. Everything in `vendor/` is a copy that is identical to the published one.
- The photo reader checks the program and the model it downloaded before it uses them. A changed or damaged copy is thrown away and fetched again.
- Another website can't show the app inside its own page, switch on the camera with a link, fill its storage, or have a photo read with your key: those wait for your tap.
- Backups are checked for size and for values that can't be true, and texts in exported CSV files can't turn into formulas.

`tests/safety.test.mjs` checks these on every change.

## Files

| Path | Purpose |
| --- | --- |
| `index.html`, `css/`, `fonts/` | The page, its styles and the font |
| `js/app.js` | Starts the app and draws the tabs |
| `js/views/`, `js/sheets/` | The four tabs, and everything that opens on top of them |
| `js/store.js`, `js/disk.js`, `js/model.js` | What is saved, where, and the checks it passes |
| `js/foods.js`, `js/nutrition.js`, `js/ideas.js`, `js/insights.js` | Food table and search, targets, suggestions, trends |
| `js/reader.js`, `js/typed.js`, `standalone.js` | Reading photos and descriptions, and the visitor's own keys |
| `vision-worker.js`, `vision/` | The on-device photo reader and its model |
| `js/pack.js`, `scan-worker.js`, `vendor/` | Packs: labels, barcodes and the barcode reader |
| `js/lens.js`, `js/trust.js` | Opening the camera, and the only place from which programs may come |
| `js/pwa.js`, `sw.js`, `manifest.webmanifest` | Installing, offline use, updates and shared photos |
| `foods.json` | Nutrition per 100 g |
| `tests/` | Tests for the parts without a screen |

These files are written by scripts in `tools/`, so change the script and not the file:

| Script | Writes |
| --- | --- |
| `build_sw.mjs` | The list of files in `sw.js`. Run it last, after any of the others |
| `build_foods.py`, `dishes/build.py` | `foods.json`, from the sources below and the recipes in `tools/dishes/` |
| `build_icons.mjs` | `js/icons.js`, the icons used in the app |
| `build_app_icon.mjs` | `icon*`, the app's own icon |
| `build_screens.py` | `screenshots/`, shown above and when Android offers to install the app |
| `build_artifact.mjs` | A folder with the page that runs inside Claude |

## Nutrition data

- Dishes: [Indian Nutrient Databank (INDB)](https://github.com/lindsayjaacks/Indian-Nutrient-Databank-INDB-). Vijayakumar A, Dubasi HB, Awasthi A, Jaacks LM. *Development of an Indian Food Composition Database.* Current Developments in Nutrition, 2024. [doi:10.1016/j.cdnut.2024.103790](https://doi.org/10.1016/j.cdnut.2024.103790)
- Raw foods: Longvah T, Ananthan R, Bhaskarachary K, Venkaiah K. *Indian Food Composition Tables 2017.* National Institute of Nutrition, ICMR, through the [`@ifct2017/compositions`](https://www.npmjs.com/package/@ifct2017/compositions) package
- A few staples: UK CoFID, as included in INDB
- Dishes INDB lacks, such as vada pav and pani puri: calculated here from typical recipes, with the tables above and the US food table, as included in INDB
- Packs: [Open Food Facts](https://world.openfoodfacts.org), made by its contributors and available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). It is asked about one barcode at a time, and none of its data is in this repository

The values are changed from the originals. Frying oil is reduced to an estimate of what food absorbs, a teaspoon of salt counts as 5 g instead of 2 g, the fat of skinless chicken follows its listed fatty acids, some dishes are adjusted to their cooked weight, batch-sized servings are cut to one typical piece, and entries with faulty values are removed. Vitamins lost in cooking are not taken off. These adjustments are this project's own estimates. `tools/build_foods.py` lists each of them with its reason.

The data belongs to its publishers. Check their terms before reusing it.

## Software

| | Licence |
| --- | --- |
| [Preact](https://preactjs.com) and [htm](https://github.com/developit/htm) | MIT, Apache 2.0 |
| [Phosphor Icons](https://phosphoricons.com) | MIT |
| [Inter](https://rsms.me/inter/) | SIL Open Font License 1.1 |
| [zxing-wasm](https://github.com/Sec-ant/zxing-wasm), built on [ZXing-C++](https://github.com/zxing-cpp/zxing-cpp) | MIT, Apache 2.0 |
| [TinyCLIP](https://github.com/wkcn/TinyCLIP) and [ONNX Runtime](https://github.com/microsoft/onnxruntime), both from Microsoft | MIT |

Everything is in this repository, so the site loads nothing from other addresses.

## Limits

Portions read from photos are estimates, and hidden oil, ghee and sugar are easy to miss. Vitamins B12 and D are not tracked. Values from a pack are as good as its label, or as good as what a contributor typed in. Targets are for adults and are not medical advice.
