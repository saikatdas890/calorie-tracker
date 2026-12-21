/* On-device dish recogniser. Runs TinyCLIP in WebAssembly inside a worker, so photos never leave the browser.
   Model files are kept in the browser's cache after the first download. */
import * as ort from "./vision/ort.mjs";

const base = new URL("./vision/", import.meta.url);
let ready = null;

async function load(tell) {
  const at = new URL("labels.json", base).href, live = await fetch(at, { cache: "no-cache" }).catch(() => null), list = live?.ok ? live : await caches.match(at).catch(() => null);   // the saved copy works offline
  if (!list) throw new Error("download");
  const copy = list.clone(), meta = await list.json(), name = "calorie-vision-" + meta.version;
  let store = null;
  try { store = await caches.open(name); await store.put(at, copy); for (const k of await caches.keys()) if (k.startsWith("calorie-vision-") && k !== name) await caches.delete(k); } catch {}   // private windows may refuse a cache
  const names = (kind, n) => Array.from({ length: n }, (_, i) => `${kind}-${i}.bin`), files = [...names("runtime", meta.runtime), ...names("model", meta.parts), "labels.bin"];
  let done = 0; const total = files.length;
  const bytes = async f => {
    const url = new URL(f, base).href + "?v=" + meta.version; let r = await store?.match(url).catch(() => null);
    if (!r) { r = await fetch(url); if (!r.ok) throw new Error("download"); store?.put(url, r.clone()).catch(() => {}); }
    const b = await r.arrayBuffer(); tell({ type: "load", part: ++done / total }); return b;
  };
  const parts = await Promise.all(files.map(bytes)), run = parts.slice(0, meta.runtime), mod = parts.slice(meta.runtime, -1);
  const model = new Uint8Array(await new Blob(mod).arrayBuffer());
  const sum = [...new Uint8Array(await crypto.subtle.digest("SHA-256", model))].map(x => x.toString(16).padStart(2, "0")).join("");
  if (sum !== meta.sha256) { await caches.delete(name).catch(() => {}); throw new Error("download"); }
  ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false;
  ort.env.wasm.wasmBinary = await new Response(new Blob(run).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const net = await ort.InferenceSession.create(model, { executionProviders: ["wasm"] });
  return { meta, net, words: new Int8Array(parts.at(-1)) };
}

const MEAN = [.48145466, .4578275, .40821073], STD = [.26862954, .26130258, .27577711], N = 224;
async function look({ net, meta, words }, rgba) {
  const x = new Float32Array(3 * N * N);
  for (let c = 0; c < 3; c++) for (let i = 0; i < N * N; i++) x[c * N * N + i] = (rgba[i * 4 + c] / 255 - MEAN[c]) / STD[c];
  const { embed } = await net.run({ image: new ort.Tensor("float32", x, [1, 3, N, N]) }), e = embed.data, d = meta.dim;
  return meta.labels.map((l, i) => { let s = 0; for (let j = 0; j < d; j++) s += e[j] * words[i * d + j]; return s * l.s + l.b; });
}

let queue = Promise.resolve(), stopped = new Set();
onmessage = ({ data: m }) => {
  if (m.type === "stop") return stopped.add(m.id);
  queue = queue.then(async () => {
    const tell = o => postMessage({ id: m.id, ...o });
    try {
      ready ??= load(tell); const eye = await ready, best = eye.meta.labels.map(() => -9);
      let k = 0;
      for (const { rgba, whole } of m.views) {
        if (stopped.has(m.id)) return;
        (await look(eye, rgba)).forEach((s, i) => { best[i] = Math.max(best[i], s + (whole ? .01 : 0)); });   // the whole plate counts slightly more than a corner of it
        tell({ type: "look", part: ++k / m.views.length });
      }
      tell({ type: "done", found: best.map((s, i) => ({ s, n: eye.meta.labels[i].n, c: eye.meta.labels[i].c })).sort((a, b) => b.s - a.s).slice(0, 16) });
    } catch (e) { ready = null; tell({ type: "fail", code: e?.message === "download" || e instanceof TypeError ? "device_download" : "device_failed", message: String(e?.message || e) }); }
  });
};
