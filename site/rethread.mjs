// Themes point at passages by number and by opening words. After a text has changed, find the numbers again.
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./passages.mjs";
import { library, passageText } from "./library.mjs";
const f = path.join(ROOT, "site/themes.json"), themes = JSON.parse(fs.readFileSync(f, "utf8")), { books } = library(); let moved = 0, lost = 0;
const care = { id: "care", passages: themes.care };                         // the passages for someone in danger
for (const t of [...themes.groups.flatMap((g) => g.themes), care]) t.passages = t.passages.filter((x) => {
  const all = books.find((b) => b.slug === x[0])?.sections.flatMap((s) => s.passages) || [];
  if (all[x[1]] && passageText(all[x[1]]).startsWith(x[2])) return true;
  const p = all.find((q) => passageText(q).startsWith(x[2])) || all.find((q) => passageText(q).includes(x[2]));
  if (!p) { lost++; console.log(`lost from ${t.id}: ${x[0]} “${x[2]}”`); return false; }
  x[1] = p.n; x[2] = passageText(p).split(" ").slice(0, 8).join(" "); moved++; return true;
});
themes.care = care.passages;
fs.writeFileSync(f, JSON.stringify(themes, null, 1).replace(/\[\n\s+("[^"]+"),\n\s+(\d+),\n\s+("(?:[^"\\]|\\.)*")\n\s+\]/g, "[$1, $2, $3]") + "\n");
console.log(`themes: ${moved} moved, ${lost} lost`);
