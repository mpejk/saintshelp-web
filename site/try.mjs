// node site/try.mjs "question" ["question" …]  prints what the site would answer.  N=8 for more, SCOPE=shelf-or-book to narrow.
import { engine } from "./engine.mjs";
const e = engine(), N = +(process.env.N || 5), WORDS = +(process.env.WORDS || 60);
for (const q of process.argv.slice(2)) {
  const r = await e.search(q, { scope: process.env.SCOPE || "" }); console.log(`\n### ${q}${r.hr ? "  → " + r.text : ""}   (${r.ids.length})`);
  for (const id of r.ids.slice(0, N)) { const b = e.bookOf(id), w = e.texts[id].split(" "); console.log(`${r.sem[id].toFixed(2)} ${b.slug} #${id - b.o}: ${w.slice(0, WORDS).join(" ")}${w.length > WORDS ? " …" : ""}`); }
}
