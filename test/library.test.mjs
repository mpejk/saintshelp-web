// The promise of the site: what is shown is exactly what the book says, with a true source.
import test from "node:test";
import assert from "node:assert/strict";
import { loadText, loadCatalog } from "../site/passages.mjs";
import { library, SHELVES, passageText } from "../site/library.mjs";
import { situations, answers } from "../site/situations.mjs";
import fs from "node:fs";
const THEMES = JSON.parse(fs.readFileSync(new URL("../site/themes.json", import.meta.url), "utf8")).groups.flatMap((g) => g.themes.map((t) => t.id));

for (const lang of ["en", "hr"]) {
const { books, total } = library(lang);

test(lang + ": passages joined together give back every book, character for character", () => {
  for (const b of books) {
    const raw = loadText(b.slug, lang); let n = 0;
    b.sections.forEach((s, i) => {
      const paras = [];
      for (const p of s.passages) { assert.equal(p.n, n++, b.slug); for (const x of p.parts) paras[x.par] = (paras[x.par] ?? "") + x.text; }
      assert.deepEqual(paras, raw[i].paras, `${b.slug}: ${s.path.join(", ")}`);
    });
    assert.equal(n, b.count);
  }
});

test(lang + ": reader pages hold every passage once, in order", () => {
  for (const b of books) assert.deepEqual(b.pages.flatMap((pg) => pg.flatMap((x) => x.passages.map((p) => p.n))), Array.from({ length: b.count }, (_, i) => i), b.slug);
});

test(lang + ": every book has a complete, old enough and checkable source", () => {
  const slugs = new Set(), shelves = new Set(SHELVES.map((s) => s[0]));
  for (const b of loadCatalog(lang)) {
    assert(!slugs.has(b.slug), b.slug); slugs.add(b.slug);
    for (const k of ["title", "author", "about", "edition", "shelf"]) assert(b[k], `${b.slug} lacks ${k}`);
    assert(shelves.has(b.shelf), b.slug); assert.match(b.source.url, /^https:\/\//); assert(b.source.name, b.slug);
    const years = b.edition.match(/\b1[5-9]\d\d\b|19th century/g); assert(years, `${b.slug}: no year in "${b.edition}"`);
    assert(years.every((y) => parseInt(y) < (lang === "hr" ? 1946 : 1930)), `${b.slug}: ${b.edition}`); assert(b.words > (lang === "hr" ? 900 : 1500), `${b.slug} is only ${b.words} words`);
  }
});

test(lang + ": no machine-made or placeholder text", () => {
  const bad = /chatgpt|gpt-\d|\bopenai\b|as an ai\b|machine translat|google translate|AI translation|copyright ©|all rights reserved|project gutenberg|\ufffd|<\/?[a-z]+>|https?:\/\//i;
  for (const b of books) for (const s of b.sections) for (const p of s.passages) for (const x of p.parts) assert(!bad.test(x.text), `${b.slug} #${p.n}: ${x.text.match(bad)?.[0]} in ${x.text.slice(0, 160)}`);
});

test(lang + ": passages are a readable size", () => {
  const n = books.flatMap((b) => b.sections.flatMap((s) => s.passages.map((p) => p.parts.reduce((a, x) => a + x.text.split(/\s+/).length, 0))));
  assert.equal(n.length, total); assert(n.filter((x) => x > 260).length / total < 0.002, `${n.filter((x) => x > 260).length} very long passages`);
});
}

// Everyday situations (site/situations*.txt) and the passages chosen for them by hand.
for (const lang of ["en", "hr"]) test(lang + ": every everyday situation is complete, and its chosen passages are in the books", () => {
  const list = situations(lang), ids = new Set(list.map((x) => x.id)), themes = new Set(THEMES), by = new Map(library(lang).books.map((b) => [b.slug, b.sections.flatMap((s) => s.passages)]));
  assert(list.length >= 1000); assert.equal(ids.size, list.length, "each situation has a first question of its own");
  for (const x of list) { assert(x.ask.length && x.other.length && x.say.length, x.id); assert(x.theme === "" || x.theme === "off" || themes.has(x.theme), `${x.id}: ${x.theme}`); }
  const all = Object.entries(answers(lang)); assert(all.length > 800, `${all.length} situations have passages`);
  for (const [id, l] of all) { assert(ids.has(id), id); assert(l.length <= 4, id); for (const [b, n, open] of l) { const p = by.get(b)?.[n]; assert(p, `${id}: ${b} ${n}`); assert(passageText(p).startsWith(open), `${id}: ${b} ${n}`); } }
});
