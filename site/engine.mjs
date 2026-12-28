// The browser's search engine, run in Node: used by the tests and by the scripts that look for passages.
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./passages.mjs";
import { library, passageText } from "./library.mjs";
import { buildPostings } from "./postings.mjs";
import { Search } from "./src/search.js";
import { Embedder } from "./src/embedder.js";

const buf = (f) => { const b = fs.readFileSync(path.join(ROOT, "data", f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
export function engine() {
  const { books, total } = library(), texts = books.flatMap((b) => b.sections.flatMap((s) => s.passages.map(passageText)));
  const shards = buildPostings(texts), info = JSON.parse(fs.readFileSync(path.join(ROOT, "data/search.json"), "utf8"));
  const e = new Search({ ...info, total, books: books.map((b) => ({ slug: b.slug, author: b.author, title: b.title, shelf: b.shelf, o: b.o, c: b.count })) },
    async (p) => { const s = shards[+p.match(/\d+/)[0]]; return s.buffer.slice(s.byteOffset, s.byteOffset + s.length); });
  e.setVectors(buf("vectors.bin")); e.setPrior(buf("prior.bin"));
  const m = new Embedder(buf("model.bin"), fs.readFileSync(path.join(ROOT, "data/vocab.txt"), "utf8"));
  return { search: (q, o = {}) => e.search(q, { embed: (t) => m.embed(t), ...o }), raw: e, model: m, texts, books, bookOf: (id) => books.findLast((b) => b.o <= id) };
}
