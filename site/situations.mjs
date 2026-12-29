// Everyday situations and how the old books speak about them (site/situations*.txt). They only steer the search and are never shown.
//   node site/situations.mjs   [EDITION=hr]   writes data/situations.bin and situations.json: the sample questions (2 bits per number) and the book wordings (4 bits) as vectors.
// Only new or changed lines are computed. After a change of model use pipeline/situations.py, which is much faster.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { ROOT } from "./passages.mjs";
import { edition } from "./editions.mjs";
import { Embedder } from "./src/embedder.js";

const parts = (s) => s.split(" / ").map((x) => x.trim()).filter(Boolean), sha = (...a) => { const h = crypto.createHash("sha256"); for (const x of a) h.update(x); return h.digest("hex"); };
export function situations(lang = edition().lang) {
  const files = fs.readdirSync(path.join(ROOT, "site")).filter((f) => /^situations.*\.txt$/.test(f)).sort();
  return files.flatMap((f) => fs.readFileSync(path.join(ROOT, "site", f), "utf8").split("\n")).filter((l) => l.trim() && l[0] !== "#").map((l) => {
    const [en, hr, sayEn, sayHr, theme] = l.split(" | ").map((x) => x.trim()), ask = parts(lang === "hr" ? hr : en);
    return { id: parts(en)[0], ask, n: ask.length, say: parts(lang === "hr" ? sayHr : sayEn), theme: theme === "-" ? "" : theme, other: parts(lang === "hr" ? en : hr) };
  });
}
// the passages chosen by hand for a situation, as [[book, passage number, "opening words"], …] by its first English question
export const answers = (lang) => JSON.parse(fs.readFileSync(path.join(ROOT, edition(lang).answers), "utf8"));
export const writeAnswers = (o) => "{\n" + Object.entries(o).map(([k, v]) => ` ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n") + "\n}\n";
// one row for each text, in this order: all questions, then all wordings
export const texts = (list) => [...list.flatMap((x) => x.ask.map((t) => ["q", t])), ...list.flatMap((x) => x.say.map((t) => ["s", t]))];
export const keys = (list) => texts(list).map(([k, t]) => sha(k, t).slice(0, 12));

const files = (E) => { const dir = path.join(ROOT, E.data), info = JSON.parse(fs.readFileSync(path.join(dir, "search.json"), "utf8")); return { dir, info, model: fs.readFileSync(path.join(dir, "model.bin")), vocab: fs.readFileSync(path.join(dir, "vocab.txt"), "utf8") }; };
if (!isMainThread && workerData?.situations) {
  const { info, model: b, vocab } = files(edition(workerData.lang)), m = new Embedder(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), vocab, info), { dim } = info;
  for (const [i, k, t] of workerData.situations) {
    const bits = k === "q" ? 2 : 4, per = 8 / bits, lv = 1 << bits, step = { 2: 0.98, 4: 0.335 }[bits] / Math.sqrt(dim), row = Buffer.alloc(dim / per);      // packed as in pipeline/pack_vectors.py
    m.embed(t).forEach((x, j) => { const q = Math.max(0, Math.min(lv - 1, Math.floor(x / step + lv / 2))); row[(j - (j % per)) / per] |= q << ((j % per) * bits); });
    parentPort.postMessage([i, row.toString("base64")]);
  }
} else if (process.argv[2] === "--list") {                  // for pipeline/situations.py, which computes everything at once with the original model
  const E = edition(), { info, model, vocab } = files(E), list = situations(E.lang); console.log(JSON.stringify({ of: sha(model, vocab).slice(0, 16), dim: info.dim, dir: path.join(ROOT, E.data), texts: texts(list), keys: keys(list) }));
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const E = edition(), { dir, info, model, vocab } = files(E), list = situations(E.lang), all = texts(list), key = keys(list), of = sha(model, vocab).slice(0, 16), size = (k) => info.dim / (k === "q" ? 4 : 2), f = path.join(dir, "situations.bin"), g = path.join(dir, "situations.json");
  const old = new Map(); try { const j = JSON.parse(fs.readFileSync(g, "utf8")), b = fs.readFileSync(f); let at = 0; if (j.of === of) j.keys.forEach((k, i) => { const n = size(i < j.questions ? "q" : "s"); old.set(k, b.subarray(at, at + n)); at += n; }); } catch { /* the first time */ }
  const rows = key.map((k) => old.get(k)), todo = all.flatMap(([k, t], i) => (rows[i] ? [] : [[i, k, t]])), N = +process.env.THREADS || 3; let done = 0;
  await Promise.all(Array.from({ length: todo.length ? N : 0 }, (_, w) => new Promise((ok, no) => {
    const x = new Worker(fileURLToPath(import.meta.url), { workerData: { lang: E.lang, situations: todo.filter((_, i) => i % N === w) } });
    x.on("message", ([i, r]) => { rows[i] = Buffer.from(r, "base64"); if (++done % 200 === 0) console.log(`${done} of ${todo.length}`); }); x.on("error", no); x.on("exit", ok);
  })));
  const out = Buffer.concat(rows); fs.writeFileSync(f, out); fs.writeFileSync(g, JSON.stringify({ of, questions: all.filter((x) => x[0] === "q").length, keys: key }));
  console.log(`${list.length} situations, ${all.length} rows (${todo.length} new), ${(out.length / 1e3).toFixed(0)} kB`);
}
