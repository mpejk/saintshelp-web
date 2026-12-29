// node site/try.mjs "question" ["question" …]  prints what the site would answer.  N=8 for more, SCOPE=shelf-or-book to narrow, EDITION=hr for the Croatian books.
import { engine } from "./engine.mjs";
const e = engine(), N = +(process.env.N || 5), WORDS = +(process.env.WORDS || 60);
for (const q of process.argv.slice(2)) {
  const r = await e.search(q, { scope: process.env.SCOPE || "" }); console.log(`\n### ${q}${r.read !== q ? "  ⇒ " + r.read : ""}${r.far ? "  (closest only)" : ""}${r.foreign ? "  → " + r.text : ""}   (${r.ids.length})${r.like.map((x) => `\n    ~ ${x.sim.toFixed(2)} ${x.id}`).join("")}`);
  for (const id of r.ids.slice(0, N)) { const b = e.bookOf(id), w = e.texts[id].split(" "); console.log(`${r.sem[id].toFixed(2)} ${b.slug} #${id - b.o}: ${w.slice(0, WORDS).join(" ")}${w.length > WORDS ? " …" : ""}`); }
}
