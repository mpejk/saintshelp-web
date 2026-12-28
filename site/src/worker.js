// Everything heavy happens here, off the main thread and on the visitor's own device.
import { Search } from "./search.js";
import { Embedder } from "./embedder.js";

let engine, urls, model = null, prior = null, latest = 0;
const get = async (u, onBytes) => {
  const r = await fetch(u); if (!r.ok) throw new Error(`${r.status} ${u}`);
  if (!onBytes || !r.body) return r.arrayBuffer();
  const parts = []; let n = 0; const rd = r.body.getReader();
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onBytes(n); }
  const out = new Uint8Array(n); let p = 0; for (const x of parts) { out.set(x, p); p += x.length; } return out.buffer;
};

const getPrior = () => (prior ||= get(urls.data + "prior.bin").then((b) => engine.setPrior(b)).catch((e) => { prior = null; throw e; }));

function warm() {                                            // the model and the passage vectors: once, then kept by the browser
  model ||= (async () => {
    const got = [0, 0], total = urls.bytes; let last = 0;
    const tick = (i) => (n) => { got[i] = n; const f = (got[0] + got[1]) / total; if (f - last > 0.01) { last = f; postMessage({ type: "progress", f: Math.min(f, 1) }); } };
    const [m, v, vocab] = await Promise.all([get(urls.model + "model.bin", tick(0)), get(urls.data + "vectors.bin", tick(1)), get(urls.model + "vocab.txt")]);
    engine.setVectors(v);
    return new Embedder(m, new TextDecoder().decode(vocab));
  })().catch((e) => { model = null; throw e; });
  return model;
}

onmessage = async ({ data: m }) => {
  if (m.type === "init") { urls = m.urls; engine = new Search(m.meta, (p) => get(urls.data + p)); getPrior().catch(() => {}); return; }
  if (m.type === "warm") { warm().then(() => postMessage({ type: "ready" }), () => {}); return; }
  if (m.type === "search") {
    latest = m.id; const ready = model && (await Promise.race([model.then(() => true, () => false), new Promise((r) => setTimeout(r, 30, false))]));
    try {
      if (!ready) { const r = await engine.search(m.q, { scope: m.scope, hint: m.hint }); if (latest === m.id) postMessage({ type: "results", id: m.id, stage: "words", ...r }); }
      const e = await warm(); if (latest !== m.id) return;
      const r = await engine.search(m.q, { scope: m.scope, hint: m.hint, embed: (t) => e.embed(t) });
      if (latest === m.id) postMessage({ type: "results", id: m.id, stage: "full", ...r });
    } catch (e) { if (latest === m.id) postMessage({ type: "failed", id: m.id, message: String(e.message || e) }); }
  }
};
