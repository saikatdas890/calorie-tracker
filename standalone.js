"use strict";
/* Runs Calorie Tracker outside Claude. Photos can be read three ways, chosen by the visitor:
   on this device (free, no key), Google Gemini (their free key) or Claude (their paid key).
   A key is sent only to the company it belongs to. No key is ever in this repository. */
{
  const CLAUDE = "claude-sonnet-5-5", GEMINI = ["gemini-3.6-flash", "gemini-3.5-flash-lite"];   // the second is used only if the first is retired
  const get = (s, k) => { try { return s().getItem(k) || ""; } catch { return ""; } }, tab = () => sessionStorage, kept = () => localStorage;
  const vault = (name, looksRight) => {
    const v = { looksRight, get: () => get(tab, name) || get(kept, name),
      set(x, remember) { v.clear(); try { (remember ? kept : tab)().setItem(name, x); return true; } catch { return false; } },
      clear() { for (const s of [tab, kept]) try { s().removeItem(name); } catch {} } };
    return v;
  };
  const keys = { claude: vault("thali-api-key", x => /^sk-ant-\S{20,}$/.test(x)), gemini: vault("thali-gemini-key", x => /^[\w.-]{30,}$/.test(x) && !x.startsWith("sk-")) };
  const base64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = no; r.readAsDataURL(blob); });
  const fail = (code, message = "") => { throw { code, message }; };
  const parse = text => { const a = text.indexOf("{"), b = text.lastIndexOf("}"); try { return JSON.parse(text.slice(a, b + 1)); } catch { fail("invalid_json"); } };
  async function post(url, headers, body, signal) {
    let res;
    try { res = await fetch(url, { method: "POST", signal, headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) }); }
    catch { fail(signal?.aborted ? "cancelled" : "offline"); }
    const out = await res.json().catch(() => ({}));
    if (signal?.aborted) fail("cancelled");
    return { ok: res.ok, status: res.status, out, why: String(out?.error?.message || "") };
  }

  const ask = {
    async claude(prompt, images, signal) {
      const pics = images.map(data => ({ type: "image", source: { type: "base64", media_type: "image/jpeg", data } }));
      const { ok, status, out, why } = await post("https://api.anthropic.com/v1/messages", { "x-api-key": keys.claude.get(), "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" },
        { model: CLAUDE, max_tokens: 8000, messages: [{ role: "user", content: [...pics, { type: "text", text: prompt }] }] }, signal);
      if (!ok) fail(status === 401 || status === 403 ? "bad_key" : status === 429 || status === 529 ? "rate_limited" : /credit|billing/i.test(why) ? "no_credit" : "upstream_error", why);
      if (out.stop_reason === "refusal") fail("refused");
      return parse((out.content || []).filter(c => c.type === "text").map(c => c.text).join(""));
    },
    async gemini(prompt, images, signal) {
      const body = { contents: [{ parts: [...images.map(data => ({ inline_data: { mime_type: "image/jpeg", data } })), { text: prompt }] }], generationConfig: { responseMimeType: "application/json" } };
      let r; for (const model of GEMINI) { r = await post(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { "x-goog-api-key": keys.gemini.get() }, body, signal); if (r.status !== 404) break; }
      const { ok, status, out, why } = r;
      if (!ok) fail(status === 401 || status === 403 || /api key/i.test(why) ? "bad_key" : /location/i.test(why) ? "region" : status === 429 || status === 503 ? "rate_limited" : "upstream_error", why);
      const c = out.candidates?.[0];
      if (out.promptFeedback?.blockReason || /SAFETY|PROHIBITED|RECITATION|BLOCKLIST/.test(c?.finishReason || "")) fail("refused");
      return parse((c?.content?.parts || []).filter(p => !p.thought).map(p => p.text || "").join(""));
    }
  };

  /* on this device: cut each photo into the whole plate plus nine overlapping tiles, and let the worker compare them with known dishes */
  let worker = null, turn = 0;
  async function views(blob) {
    const url = URL.createObjectURL(blob), im = new Image(); im.src = url;
    try {
      await im.decode(); const w = im.naturalWidth, h = im.naturalHeight, m = Math.min(w, h), t = Math.floor(m * .6), c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true }); c.width = c.height = 224; x.imageSmoothingQuality = "high";
      const cut = (l, u, s) => { x.drawImage(im, l, u, s, s, 0, 0, 224, 224); return x.getImageData(0, 0, 224, 224).data; }, out = [{ whole: true, rgba: cut((w - m) / 2, (h - m) / 2, m) }];
      for (const a of [0, .5, 1]) for (const b of [0, .5, 1]) out.push({ whole: false, rgba: cut(Math.floor((w - t) * a), Math.floor((h - t) * b), t) });
      return out;
    } finally { URL.revokeObjectURL(url); }
  }
  async function see(blobs, { signal, onProgress = () => {} } = {}) {
    const all = (await Promise.all(blobs.map(views))).flat(), id = ++turn;
    if (signal?.aborted) fail("cancelled");
    try { worker ??= new Worker("vision-worker.js", { type: "module" }); } catch { fail("device_failed"); }
    const w = worker;
    return new Promise((ok, no) => {
      const end = f => v => { w.removeEventListener("message", hear); w.removeEventListener("error", broke); signal?.removeEventListener("abort", quit); f(v); };
      const hear = ({ data: d }) => { if (d.id !== id) return; if (d.type === "done") end(ok)(d.found); else if (d.type === "fail") end(no)(d); else onProgress(d); };
      const broke = () => { worker = null; w.terminate(); end(no)({ code: "device_failed" }); }, quit = () => { w.postMessage({ type: "stop", id }); end(no)({ code: "cancelled" }); };
      w.addEventListener("message", hear); w.addEventListener("error", broke); signal?.addEventListener("abort", quit);
      w.postMessage({ id, views: all }, all.map(v => v.rgba.buffer));
    });
  }

  const CHOICE = "thali-reader", WAYS = ["device", "gemini", "claude"];
  const reader = {
    keys, see,
    get: () => { const c = get(kept, CHOICE); return WAYS.includes(c) ? c : keys.claude.get() ? "claude" : "device"; },   // people who added a key before this menu existed keep using it
    set(c) { try { localStorage.setItem(CHOICE, c); } catch {} }
  };
  const sample = () => fail("invalid_request");
  sample.limits = async () => ({ images: { maxCount: 4, mediaTypes: ["image/jpeg"] } });
  sample.json = async (prompt, { images = [], signal } = {}) => {
    const w = reader.get(); if (!ask[w]) fail("invalid_request"); if (!keys[w].get()) fail("no_key");
    const pics = await Promise.all(images.map(base64)); if (signal?.aborted) fail("cancelled");
    return ask[w](prompt, pics, signal);
  };
  const downloads = { async save({ filename, data }) { const a = document.createElement("a"), url = URL.createObjectURL(new Blob([data], { type: "text/csv" })); a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000); } };
  window.claude = { standalone: true, reader, use: async name => ({ sample, downloads })[name] ?? null };   // no database here, so the app saves in this browser
}
