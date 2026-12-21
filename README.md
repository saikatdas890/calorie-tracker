# Calorie Tracker

A food tracker for Indian meals. Photograph a plate and see its calories, macros and micronutrients fill a thali: the rim is calories, and the four katoris are protein, carbs, fat and fibre.

It is a static site with no build step and no server.

## What it does

- Reads a meal from up to four photos or a typed description, on the device or with your own Gemini or Claude key, and lets you correct every item before saving
- Searches 1,010 foods and dishes with typical Indian portions
- Suggests dishes that fit the calories left and fill the day's biggest gaps
- Tracks 14 nutrients against ICMR-NIN 2020 allowances, with trends over 7, 14 or 30 days
- Offers four glass themes, and exports every meal as CSV

## Run it

Serve the folder with any web server:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Opening `index.html` directly will not work, because the browser blocks loading `foods.json` from a file.

## Publish on GitHub Pages

In the repository, open **Settings > Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`.

## Three ways to read a photo

Choose one under **Photo reading**, in the app's settings or on the Add a meal screen.

| | On this device (default) | Google Gemini | Claude |
| --- | --- | --- | --- |
| Cost | Free | Free key, with Google's usage limits | Paid key, billed by Anthropic |
| Needs a key | No | Yes, from [Google AI Studio](https://aistudio.google.com/apikey) | Yes, from the [Anthropic Console](https://platform.claude.com/settings/keys) |
| Where the photo goes | Nowhere | Google, which may use free-key content to improve its products | Anthropic |
| Dishes | Suggests up to 8, you tap the right ones | Names them | Names them |
| Portions | Typical serving, you set the grams | Estimated from the photo | Estimated from the photo |
| Typed meals | Matched by name to the food list | Read and estimated | Read and estimated |

If a key option fails, the app offers to read the same photo on the device.

Keys are kept in the visitor's browser and sent only to the company they belong to. Never commit a key to this repository. All GitHub Pages sites under one username share a web address, so any page there can read a stored key. Use a separate key, and give a paid one a low spending limit.

### How well the on-device reader does

A copy trained without them was tested on 200 single-dish photos, running in Chromium. The version here was then trained on all the photos. 93 of them show a dish that is in the food list:

| Right dish within | Share of the 93 photos |
| --- | --- |
| First suggestion | 67% |
| First 3 | 83% |
| All 8 | 97% |

Those photos cover the 80 dishes it was trained on, which lean towards curries, breads and sweets. Another 81 everyday foods, such as idli, dosa, samosa, pizza and fruit, are recognised from their names alone and are less reliable. In an earlier test on dishes it had never seen photos of, the right one was in the first 5 a little over half the time. Large thalis with many bowls are its weakest case.

It cannot judge portions. Jalebi, momos, pani puri, vada pav and papad are recognised but have no entry in the food list.

### What it is made of

[TinyCLIP](https://github.com/wkcn/TinyCLIP) ResNet-19M (Microsoft, MIT licence), compressed to 21 MB, with a small layer trained on the photos in [IndianFood-Classification-and-CaloriePrediction](https://github.com/DavidJaison7/IndianFood-Classification-and-CaloriePrediction). It runs in [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 1.31.1 (Microsoft, MIT licence). Everything is served from this repository, so using it contacts no other company. The first photo downloads about 25 MB, which the browser then keeps.

## Where data is kept

Meals and settings stay in the browser's local storage. They do not sync between devices, and clearing the browser's data deletes them. Export a CSV to keep a copy.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page, styles and themes |
| `app.js` | App logic |
| `standalone.js` | The three photo readers, key storage and downloads |
| `vision-worker.js` | Runs the on-device reader in the background |
| `vision/` | The on-device model, its dish list and its runtime |
| `foods.json` | Nutrition per 100 g |
| `tools/build_foods.py` | Rebuilds `foods.json` from its sources |

## Nutrition data

- Dishes: [Indian Nutrient Databank (INDB)](https://github.com/lindsayjaacks/Indian-Nutrient-Databank-INDB-). Vijayakumar A, Dubasi HB, Awasthi A, Jaacks LM. *Development of an Indian Food Composition Database.* Current Developments in Nutrition, 2024. [doi:10.1016/j.cdnut.2024.103790](https://doi.org/10.1016/j.cdnut.2024.103790)
- Raw foods: Longvah T, Ananthan R, Bhaskarachary K, Venkaiah K. *Indian Food Composition Tables 2017.* National Institute of Nutrition, ICMR, through the [`@ifct2017/compositions`](https://www.npmjs.com/package/@ifct2017/compositions) package
- A few staples: UK CoFID, as included in INDB

The values are changed from the originals. Frying oil is reduced to an estimate of what food absorbs, some dishes are adjusted to their cooked weight, batch-sized servings are cut to one typical piece, and entries with faulty values are removed. These adjustments are this project's own estimates.

The data belongs to its publishers. Check their terms before reusing it.

## Limits

Portions read from photos are estimates, and hidden oil, ghee and sugar are easy to miss. Vitamins B12 and D are not tracked. Targets are for adults and are not medical advice.
