// Everything heavy happens here, off the main thread and on the visitor's own device.
import { Search } from "./search.js";
import { Embedder } from "./embedder.js";
import { SHARDS } from "./text.js";

let engine, urls, model = null, prior = null, kept = null, latest = 0;
const get = async (u, onBytes) => {                            // a dropped connection is tried again before anyone is told
  for (let tries = 3; ; ) try { return await load(u, onBytes); } catch (e) { if (e.gone || !--tries || navigator.onLine === false) throw e; await new Promise((r) => setTimeout(r, 700 * (3 - tries))); }
};
const load = async (u, onBytes) => {
  const r = await fetch(u); if (!r.ok) throw Object.assign(new Error(`${r.status} ${u}`), { gone: r.status === 404 });
  if (!onBytes || !r.body) return r.arrayBuffer();
  const parts = []; let n = 0; const rd = r.body.getReader();
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onBytes(n); }
  const out = new Uint8Array(n); let p = 0; for (const x of parts) { out.set(x, p); p += x.length; } return out.buffer;
};

const getPrior = () => (prior ||= Promise.all([get(urls.data + "prior.bin").then((b) => engine.setPrior(b)), engine.meta.lang === "hr" && get(urls.data + "letters.txt").then((b) => engine.setLetters(b))]).catch((e) => { prior = null; throw e; }));

function warm() {                                            // the model and the passage vectors: once, then kept by the browser
  model ||= (async () => {
    const got = [0, 0], total = urls.bytes; let last = 0;
    const tick = (i) => (n) => { got[i] = n; const f = (got[0] + got[1]) / total; if (f - last > 0.01) { last = f; postMessage({ type: "progress", f: Math.min(f, 1) }); } };
    const [m, v, vocab, sit, list] = await Promise.all([get(urls.model + "model.bin", tick(0)), get(urls.data + "vectors.bin", tick(1)), get(urls.model + "vocab.txt"), get(urls.data + "situations.bin"), get(urls.data + "situations.json")]);
    engine.setVectors(v); engine.setSituations(sit, JSON.parse(new TextDecoder().decode(list)));
    return new Embedder(m, new TextDecoder().decode(vocab), engine.meta);
  })().catch((e) => { model = null; throw e; });
  return model;
}

// After the first full answer: put what any other question needs on the device, so new searches work without a connection.
const keep = () => (kept ||= (async () => {
  const c = await caches.open("saintshelp-data"), rest = ["vectors.bin", "prior.bin", "situations.bin", "situations.json", ...(engine.meta.lang === "hr" ? ["letters.txt"] : []), "meta.json", "bible.json", "days.json", ...Array.from({ length: SHARDS }, (_, i) => `w/${i}.bin`)].map((f) => urls.data + f).concat(urls.model + "model.bin", urls.model + "vocab.txt");
  const some = async () => { for (let u; (u = rest.shift()); ) if (!(await c.match(u))) { const r = await fetch(u, { cache: "force-cache" }); if (!r.ok) throw new Error(r.status); await c.put(u, r); } };
  await Promise.all([some(), some(), some(), some()]);
  const pages = await caches.open("saintshelp-__SITE__"); for (const u of urls.themes) if (!(await pages.match(u))) await pages.add(u);      // and the theme pages, about 0.3 MB
})().catch(() => { kept = null; }));                         // tried again after the next search

const answer = (id, stage, { ids, foreign, theme, lead }) => { if (latest === id) postMessage({ type: "results", id, stage, ids, foreign, theme, lead }); };

onmessage = async ({ data: m }) => {
  if (m.type === "init") { urls = m.urls; engine = new Search(m.meta, (p) => get(urls.data + p)); getPrior().catch(() => {}); return; }
  if (m.type === "warm") { warm().then(() => postMessage({ type: "ready" }), () => {}); return; }
  if (m.type === "search") {
    latest = m.id; const ready = model && (await Promise.race([model.then(() => true, () => false), new Promise((r) => setTimeout(r, 30, false))]));
    try {
      await getPrior().catch(getPrior);                       // it says which passages must never be shown, so nothing is answered without it
      if (!ready) answer(m.id, "words", await engine.search(m.q, { scope: m.scope, hint: m.hint, first: m.first }));
      const e = await warm(); if (latest !== m.id) return;
      answer(m.id, "full", await engine.search(m.q, { scope: m.scope, hint: m.hint, first: m.first, embed: (t) => e.embed(t) }));
      if (urls.keep) keep();
    } catch (e) { if (latest === m.id) postMessage({ type: "failed", id: m.id, gone: !!e.gone, message: String(e.message || e) }); }
  }
};
