// Loads every book, numbers its passages and lays it out on reader pages.
import { loadCatalog, loadBook, words } from "./passages.mjs";
import { edition } from "./editions.mjs";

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

export function verses(p) {                                   // [first, last] verse of a Bible passage
  const v = p.parts.map((x) => +(x.text.match(/^\[(\d+)\]/) || [])[1]).filter(Boolean);
  return v.length ? [v[0], v.at(-1)] : null;
}

export function sectionRef(book, s) {
  if (book.shelf !== "scripture") return s.path.join(", ");
  return s.path[0] + " " + s.path[1].replace(/\D+/g, "");      // "Matthew 5"
}

const memo = {};
export function library(lang = edition().lang) {
  if (memo[lang]) return memo[lang];
  let o = 0;
  const books = loadCatalog(lang).map((c) => { const b = loadBook(c, lang); b.pages = paginate(b); b.o = o; o += b.count; return b; });
  books.sort((a, b) => a.o - b.o);
  return (memo[lang] = { books, total: o });
}
export const passageText = (p) => p.parts.map((x) => x.text).join(" ").replace(/\\n/g, " ");
