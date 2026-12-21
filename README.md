# Calorie Tracker

A food tracker for Indian meals. Photograph a plate and see its calories, macros and micronutrients fill a thali: the rim is calories, and the four katoris are protein, carbs, fat and fibre.

It is a static site with no build step and no server.

## What it does

- Reads a meal from up to four photos or a typed description, and lets you correct every item before saving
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

## Photo reading needs an API key

Photos and descriptions are read by Claude through the Anthropic API. Each visitor adds their own key in the app's settings and pays Anthropic for their use. Everything else works without a key.

- The key is kept in the visitor's browser and sent only to `api.anthropic.com`.
- Never commit a key to this repository.
- All GitHub Pages sites under one username share a web address, so any page there can read the stored key. Use a separate key with a low spending limit.

## Where data is kept

Meals and settings stay in the browser's local storage. They do not sync between devices, and clearing the browser's data deletes them. Export a CSV to keep a copy.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page, styles and themes |
| `app.js` | App logic |
| `standalone.js` | Anthropic API calls and downloads |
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
