// Writes every passage as one JSON line, for the embedding step:  node site/dump.mjs > passages.jsonl
import { loadCatalog, loadBook } from "./passages.mjs";
// EDITION=hr for the Croatian books.
for (const b of loadCatalog()) for (const s of loadBook(b).sections) for (const p of s.passages)
  process.stdout.write(JSON.stringify({ b: b.slug, n: p.n, h: s.path.join(", "), t: p.parts.map((x) => x.text).join(" ").replace(/\\n/g, " ") }) + "\n");
