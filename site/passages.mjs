// Splits the texts in library/texts into passages: whole sentences, never overlapping, never re-ordered.
// Joining a section's passages back together gives the section's text exactly (test/integrity.test.mjs checks this).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const MIN = 45, TARGET = 105, MAX = 165;
export const words = (s) => (s.match(/\S+/g) || []).length;

const ABBR = /(?:\b(?:St|Ss|SS|Sts|Mr|Mrs|Dr|Fr|Rev|Bp|Ps|Pss|Matt|Mt|Mk|Lk|Jn|Gen|Exod?|Lev|Num|Deut|Josh|Judg|Sam|Kin|Kings|Chron|Prov|Eccl|Eccles|Ecclus|Wisd|Isa|Is|Jer|Lam|Ezek|Dan|Hos|Zech|Mal|Rom|Cor|Gal|Eph|Phil|Col|Thess|Tim|Tit|Heb|Pet|Jas|Apoc|Rev|Acts|Cant|chap|ch|cap|lib|vol|vv?|p|pp|sec|cf|i\.e|e\.g|viz|etc|No|A\.D|B\.C|b|c|q|art|a)|\b[A-Z]|\b[ivxlc]+)\.$/;

export function sentences(text) {
  const out = []; let start = 0;
  const re = /[.!?]+["”’')\]]*\s+(?=["“‘'(\[]*[A-ZÆŒÀ-Þ0-9])/g; let m;
  while ((m = re.exec(text))) {
    const end = m.index + m[0].length, s = text.slice(start, end);
    const bare = s.trimEnd().replace(/["”’')\]]+$/, "");
    if (bare.endsWith(".") && ABBR.test(bare)) continue;
    if (/^\s*\d+\.\s*$/.test(s)) continue;            // "3. " paragraph numbers stay with their sentence
    out.push(s); start = end;
  }
  if (start < text.length) out.push(text.slice(start));
  // A few old authors write sentences of several hundred words: allow a break after a semicolon or colon there.
  return out.flatMap((s) => (words(s) > MAX ? s.split(/(?<=[;:]["”’]?\s+)/) : [s]));
}

// A passage is a list of parts; each part is { par, text } where par is the paragraph index it belongs to.
export function split(paras) {
  const units = [];
  paras.forEach((t, par) => {
    const n = words(t);
    if (n <= MAX) { units.push([{ par, text: t, n }]); return; }
    const pieces = Math.max(2, Math.round(n / TARGET)), aim = n / pieces;
    const ss = t.includes("\\n") ? t.split(/(?<=\\n)/) : sentences(t);
    let cur = "", c = 0;
    for (const s of ss) {
      const k = words(s);
      if (c && c + k / 2 > aim && c >= MIN) { units.push([{ par, text: cur, n: c }]); cur = ""; c = 0; }
      cur += s; c += k;
    }
    if (c) {
      const last = units.at(-1);
      if (c < MIN && last && last.at(-1).par === par) { last.at(-1).text += cur; last.at(-1).n += c; }
      else units.push([{ par, text: cur, n: c }]);
    }
  });
  const size = (u) => u.reduce((a, x) => a + x.n, 0);
  const out = [];
  for (const u of units) {
    const last = out.at(-1);
    if (last && (size(last) < MIN || size(u) < MIN / 2) && size(last) + size(u) <= MAX + 30) last.push(...u);
    else out.push([...u]);
  }
  if (out.length > 1 && size(out.at(-1)) < 20 && size(out.at(-2)) < 220) { const x = out.pop(); out.at(-1).push(...x); }
  return out;
}

export function loadCatalog() { return JSON.parse(fs.readFileSync(path.join(ROOT, "library/catalog.json"), "utf8")); }

export function loadText(slug) {
  const t = fs.readFileSync(path.join(ROOT, "library/texts", slug + ".txt"), "utf8");
  return t.split(/^# /m).slice(1).map((s) => {
    const [head, ...paras] = s.replace(/\n+$/, "").split("\n");
    return { path: head.split(" > "), paras: paras.filter(Boolean) };
  });
}

// Bible chapters: groups of verses, so that a passage reads as a unit and can be cited as "Matthew 5:3-10".
function splitBible(paras) {
  const out = []; let cur = [], c = 0;
  paras.forEach((t, par) => {
    const n = words(t); cur.push({ par, text: t, n }); c += n;
    const closed = /[.!?]["”’)]*$/.test(t);
    if ((c >= 70 && closed) || c >= 120) { out.push(cur); cur = []; c = 0; }
  });
  if (cur.length) { if (c < 35 && out.length) out.at(-1).push(...cur); else out.push(cur); }
  return out;
}

export function loadBook(book) {
  const sections = loadText(book.slug); let n = 0;
  for (const s of sections) {
    s.passages = (book.shelf === "scripture" ? splitBible(s.paras) : split(s.paras)).map((parts) => ({ n: n++, parts }));
  }
  return { ...book, sections, count: n };
}
