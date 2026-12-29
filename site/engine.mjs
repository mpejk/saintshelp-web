// The browser's search engine, run in Node: used by the tests and by the scripts that look for passages.
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./passages.mjs";
import { edition } from "./editions.mjs";
import { library, passageText } from "./library.mjs";
import { buildPostings, letters } from "./postings.mjs";
import { Search } from "./src/search.js";
import { Embedder } from "./src/embedder.js";
import { situations, keys, answers } from "./situations.mjs";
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
  { const list = situations(lang), picks = answers(lang), at = new Map(books.map((b) => [b.slug, b.o])); for (const x of list) x.p = (picks[x.id] || []).map(([s, n]) => at.get(s) + n); if (keys(list).join() !== JSON.parse(fs.readFileSync(path.join(ROOT, E.data, "situations.json"), "utf8")).keys.join()) throw new Error(`Run EDITION=${lang} node site/situations.mjs`); e.setSituations(buf("situations.bin"), list); }
  const themes = JSON.parse(fs.readFileSync(path.join(ROOT, E.themes), "utf8")).groups.flatMap((g) => g.themes), at = Object.fromEntries(books.map((b) => [b.slug, b.o]));
  e.meta.themes = Object.fromEntries(themes.map((t) => [t.id, { p: t.passages.map(([s, n]) => at[s] + n) }]));
  const first = (q) => topics(q).flatMap((id) => themes.find((t) => t.id === id).passages.map(([s, n]) => at[s] + n));
  const spellers = Object.fromEntries(["hr", "en"].map((l) => [l, new Speller(fs.readFileSync(path.join(ROOT, `site/words/${l}.txt`), "utf8"), l)])), embed = (t) => m.embed(t);
  const read = (q) => { const r = reading(q, spellers, lang); return r.changed ? likeliest(r, e, embed) : r.text; };
  return { crisis, topics, read, search: async (q0, { exact, ...o } = {}) => { const q = exact ? q0 : read(q0); return { read: q, ...(await e.search(q, { embed, first: first(q), ...o })) }; }, raw: e, model: m, texts, books, bookOf: (id) => books.findLast((b) => b.o <= id) };
}
