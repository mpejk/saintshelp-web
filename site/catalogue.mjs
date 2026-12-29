// Writes CATALOGUE.md, the readable list of every book in both languages.
import fs from "node:fs";
import path from "node:path";
import { ROOT, loadCatalog } from "./passages.mjs";
import { SHELVES } from "./library.mjs";
const n = (x) => x.toLocaleString("en-US"), cell = (s) => String(s || "").replace(/\|/g, "\\|");
let out = "# Catalogue\n\nWritten by `site/catalogue.mjs`; do not edit by hand.\n";
for (const [lang, name] of [["en", "The English library"], ["hr", "The Croatian library"]]) {
const books = loadCatalog(lang);
out += `\n# ${name}\n\n${books.length} books, ${n(books.reduce((a, b) => a + b.words, 0))} words.\n`;
for (const [id, en] of SHELVES) {
  const l = books.filter((b) => b.shelf === id); if (!l.length) continue;
  out += `\n## ${en}\n\n| Work | Author | Translator | Edition | Words | Text from |\n|---|---|---|---|--:|---|\n` + l.map((b) => `| ${cell(b.title)} | ${cell(b.author)} | ${cell(b.translator)} | ${cell(b.edition)} | ${n(b.words)} | [${cell(b.source.name)}](${b.source.url}) |`).join("\n") + "\n";
}
}
fs.writeFileSync(path.join(ROOT, "CATALOGUE.md"), out);
