"use strict";
/* Runs Calorie Tracker outside Claude: photo reading calls the Anthropic API with the visitor's own key, and downloads use the browser.
   The key is sent only to api.anthropic.com. It is never in this repository. */
{
  const NAME = "thali-api-key", MODEL = "claude-sonnet-5-5";
  const read = s => { try { return s.getItem(NAME) || ""; } catch { return ""; } };
  const key = {
    get: () => read(sessionStorage) || read(localStorage),
    set(v, remember) { key.clear(); try { (remember ? localStorage : sessionStorage).setItem(NAME, v); return true; } catch { return false; } },
    clear() { for (const s of [() => sessionStorage, () => localStorage]) try { s().removeItem(NAME); } catch {} }
  };
  const base64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = no; r.readAsDataURL(blob); });
  const fail = (code, message = "") => { throw { code, message }; };
  const parse = text => { const a = text.indexOf("{"), b = text.lastIndexOf("}"); try { return JSON.parse(text.slice(a, b + 1)); } catch { fail("invalid_json"); } };

  const sample = () => fail("invalid_request");
  sample.limits = async () => ({ images: { maxCount: 4, mediaTypes: ["image/jpeg"] } });
  sample.json = async (prompt, { images = [], signal } = {}) => {
    if (!key.get()) fail("no_key");
    const pics = await Promise.all(images.map(async b => ({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: await base64(b) } })));
    let res;
    try {
      res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST", signal,
        headers: { "content-type": "application/json", "x-api-key": key.get(), "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" },
        body: JSON.stringify({ model: MODEL, max_tokens: 8000, messages: [{ role: "user", content: [...pics, { type: "text", text: prompt }] }] })
      });
    } catch { fail(signal?.aborted ? "cancelled" : "offline"); }
    const body = await res.json().catch(() => ({}));
    if (signal?.aborted) fail("cancelled");
    if (!res.ok) fail(res.status === 401 || res.status === 403 ? "bad_key" : res.status === 429 || res.status === 529 ? "rate_limited" : /credit|billing/i.test(body?.error?.message || "") ? "no_credit" : "upstream_error", body?.error?.message);
    if (body.stop_reason === "refusal") fail("refused");
    return parse((body.content || []).filter(c => c.type === "text").map(c => c.text).join(""));
  };
  const downloads = { async save({ filename, data }) { const a = document.createElement("a"), url = URL.createObjectURL(new Blob([data], { type: "text/csv" })); a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000); } };
  window.claude = { standalone: true, key, use: async name => ({ sample, downloads })[name] ?? null };   // no database here, so the app saves in this browser
}
