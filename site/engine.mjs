// The browser's search engine, run in Node: used by the tests and by the scripts that look for passages.
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./passages.mjs";
import { edition } from "./editions.mjs";
import { library, passageText, signatures } from "./library.mjs";
import { buildPostings, letters } from "./postings.mjs";
import { Search } from "./src/search.js";
import { Embedder } from "./src/embedder.js";
import { situations, keys } from "./situations.mjs";
import { topics, crisis } from "./src/topics.js";
import { Speller, reading, likeliest } from "./src/spelling.js";

export function engine(lang = edition().lang) {
  const E = edition(lang), buf = (f) => { const b = fs.readFileSync(path.join(ROOT, E.data, f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
  const { books, total } = library(lang), texts = books.flatMap((b) => b.sections.flatMap((s) => s.passages.map(passageText)));
  const shards = buildPostings(texts, lang), info = JSON.parse(fs.readFileSync(path.join(ROOT, E.data, "search.json"), "utf8"));
  const e = new Search({ lang, ...info, total, books: books.map((b) => ({ slug: b.slug, author: b.author, title: b.title, shelf: b.shelf, o: b.o, c: b.count })) },
    async (p) => { const s = shards[+p.match(/\d+/)[0]]; return s.buffer.slice(s.byteOffset, s.byteOffset + s.length); });
  e.setVectors(buf("vectors.bin")); e.setPrior(buf("prior.bin"));
  if (lang === "hr") e.setLetters(Buffer.from(letters(texts)));
  const m = new Embedder(buf("model.bin"), fs.readFileSync(path.join(ROOT, E.data, "vocab.txt"), "utf8"), info);
  { const list = situations(lang); if (keys(list).join() !== JSON.parse(fs.readFileSync(path.join(ROOT, E.data, "situations.json"), "utf8")).keys.join()) throw new Error(`Run EDITION=${lang} node site/situations.mjs`); e.setSituations(buf("situations.bin"), list); }
  Object.assign(e.meta, signatures(lang));
  const spellers = Object.fromEntries(["hr", "en"].map((l) => [l, new Speller(fs.readFileSync(path.join(ROOT, `site/words/${l}.txt`), "utf8"), l)])), embed = (t) => m.embed(t);
  const read = (q) => { const r = reading(q, spellers, lang); return r.changed ? likeliest(r, e, embed) : r.text; }, maybe = (q) => reading(q, spellers, lang).maybe;
  return { crisis, topics, read, maybe, search: async (q0, { exact, ...o } = {}) => { const q = exact ? q0 : read(q0); return { read: q, ...(await e.search(q, { embed, ...o })) }; }, raw: e, signatures: e.meta.by, model: m, texts, books, bookOf: (id) => books.findLast((b) => b.o <= id) };
}
