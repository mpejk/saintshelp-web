// Loads every book, numbers its passages and lays it out on reader pages.
import { loadCatalog, loadBook, words } from "./passages.mjs";
import { edition } from "./editions.mjs";
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./passages.mjs";
import { PEOPLE } from "./src/people.js";

// library/signed.txt: letters, chapters and notes that someone else wrote than the author of the book.   book | heading, or its beginning | who wrote it
const list = (f, n) => { try { return fs.readFileSync(path.join(ROOT, f), "utf8").split("\n").filter((l) => l.trim() && !l.startsWith("##")).map((l) => { const x = l.split(" | ").map((y) => y.trim()); if (x.length !== n) throw new Error(`${f}: ${l}`); return x; }); } catch (e) { if (e.code === "ENOENT") return []; throw e; } };
export const SIGNED = list("library/signed.txt", 3);
/** Does the rule sign the section with this heading? "… > Summary": the heading ends so. "*": every English book. */
export const signs = ([slug, head], book, lang, h) => (slug === book || slug === "*" && lang === "en") && (head[0] === "…" ? h.endsWith(head.slice(1)) : h.startsWith(head));
// library/notes.txt: what we add beside a passage, never in it.   book | how the passage begins | the note
export const NOTES = list("library/notes.txt", 3);

const AIM = 2300, LIMIT = 3600;
export const SHELVES = [
  ["scripture", "Holy Scripture", "Sveto pismo"], ["saints", "The saints", "Sveci"], ["fathers", "Church Fathers and early writers", "Crkveni oci i rani pisci"],
  ["classics", "Spiritual classics", "Duhovni klasici"], ["lives", "Lives of the saints", "Životi svetaca"], ["mary", "Our Lady", "Blažena Djevica Marija"],
  ["sermons", "Sermons and teaching", "Propovijedi i nauk"],
];

function paginate(book) {
  const pages = []; let cur = [], n = 0;
  const flush = () => { if (cur.length) pages.push(cur); cur = []; n = 0; };
  let top = null;
  book.sections.forEach((s, i) => {
    const w = s.passages.reduce((a, p) => a + p.parts.reduce((x, y) => x + words(y.text), 0), 0);
    if (n && (n + w > LIMIT || n >= AIM || (s.path[0] !== top && s.path.length > 1 && n >= 700))) flush();
    top = s.path[0];
    if (w <= LIMIT) { cur.push({ s, i, passages: s.passages, first: true }); n += w; return; }
    const k = Math.round(w / AIM) || 1, aim = w / k; let bag = [], c = 0, first = true;
    for (const p of s.passages) {
      bag.push(p); c += p.parts.reduce((x, y) => x + words(y.text), 0);
      if (c >= aim) { cur.push({ s, i, passages: bag, first }); flush(); bag = []; c = 0; first = false; }
    }
    if (bag.length) { cur.push({ s, i, passages: bag, first }); n = c; }
  });
  flush();
  return pages;
}

export function verses(p) {                                   // the verse numbers of a Bible passage
  const v = p.parts.flatMap((x) => [...(x.text.match(/^(?:\[\d+\] ?)+/) || [""])[0].matchAll(/\d+/g)].map(Number));      // the edition may print one sentence under several numbers: "16. 17. 18."
  return v.length ? v : null;
}

export function sectionRef(book, s) {
  if (book.shelf !== "scripture") return s.path.join(", ");
  return s.path[0] + " " + s.path[1].replace(/\D+/g, "");      // "Matthew 5"
}

const memo = {};
export function library(lang = edition().lang) {
  if (memo[lang]) return memo[lang];
  let o = 0;
  const books = loadCatalog(lang).map((c) => { const b = loadBook(c, lang); for (const s of b.sections) { const h = s.path.join(" > "), r = SIGNED.find((x) => x[1][0] === "…" && signs(x, c.slug, lang, h)) || SIGNED.filter((x) => signs(x, c.slug, lang, h)).sort((x, y) => y[1].length - x[1].length)[0]; if (r && !s.by) s.by = r[2]; }
    for (const [slug, open, note] of NOTES) if (slug === c.slug) { const p = b.sections.flatMap((s) => s.passages).find((x) => passageText(x).startsWith(open)); if (!p) throw new Error(`library/notes.txt: no passage of ${slug} begins with “${open}”`); p.note = note; }
    b.pages = paginate(b); b.o = o; o += b.count; return b; });
  books.sort((a, b) => a.o - b.o);
  return (memo[lang] = { books, total: o });
}
export const passageText = (p) => p.parts.map((x) => x.text).join(" ").replace(/\\n/g, " ");

// For the search: by = [first passage, the one after the last, who wrote it] wherever that is not the author of the book; elsewhere = the persons (people.js) whose own words the other edition has
const authors = (lang) => new Set(library(lang).books.flatMap((b) => [b.author, ...b.sections.map((s) => s.by).filter(Boolean)]));
export function signatures(lang) {
  const by = library(lang).books.flatMap((b) => b.sections.filter((s) => s.by && s.passages.length).map((s) => [b.o + s.passages[0].n, b.o + s.passages.at(-1).n + 1, s.by]));
  // who a letter went to: by its heading, or, for a letter by someone else in a person's own collection, that person
  const to = library(lang).books.flatMap((b) => { const self = PEOPLE.find((p) => p.by.includes(b.author)); return b.sections.filter((s) => s.passages.length && !/note|editor|translator|prevodi|urednik/i.test(s.by || "")).flatMap((s) => {
    const h = s.path[0], m = h.match(/^(?:Letter|Epistle|Poslanica|Pismo) [\dIVXLC]+\.?\s*(.*)$/i); if (!m) return [];
    const t = lang === "hr" ? m[1].split(/\. /)[0] : m[1].match(/(?:^|\s)to (.*)$/i)?.[1], who = t ? PEOPLE.filter((p) => p.re.test(t)) : lang !== "hr" && s.by && /^from /i.test(m[1]) && self ? [self] : [];
    return who.map((p) => [b.o + s.passages[0].n, b.o + s.passages.at(-1).n + 1, p.id]); }); });
  const there = authors(lang === "hr" ? "en" : "hr"); return { by, to, elsewhere: PEOPLE.filter((p) => p.by.some((a) => there.has(a))).map((p) => p.id) };
}
