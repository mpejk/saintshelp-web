// Splits the texts of an edition (library/texts, library/hr/texts) into passages: whole sentences, never overlapping, never re-ordered.
// Joining a section's passages back together gives the section's text exactly (test/integrity.test.mjs checks this).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { edition } from "./editions.mjs";

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const MIN = 45, TARGET = 105, MAX = 165;
export const words = (s) => (s.match(/\S+/g) || []).length;

const KNOWN = /(?:\b(?:St|Ss|SS|Sts|Mr|Mrs|Dr|Fr|Rev|Bp|Ps|Pss|Matt|Mt|Mk|Lk|Jn|Gen|Exod?|Lev|Num|Deut|Josh|Judg|Sam|Kin|Kings|Chron|Prov|Eccl|Eccles|Ecclus|Wisd|Isa|Is|Jer|Lam|Ezek|Dan|Hos|Zech|Mal|Rom|Cor|Gal|Eph|Phil|Col|Thess|Tim|Tit|Heb|Pet|Jas|Apoc|Rev|Acts|Cant|chap|ch|cap|lib|vol|vv?|p|pp|sec|cf|i\.e|e\.g|viz|etc|No|A\.D|B\.C|b|c|q|art|a)|\b[A-Z]|\b[ivxlc]+)\.$/;

const KRATICE = /(?:(?:^|[^\p{L}])(?:sv|bl|bž|svet|preč|dr|o|oo|t|j|gl|knj|str|br|god|čl|pogl|razm|usp|sr|vidi|npr|pr|n|itd|i dr|r|v|st|sl|ap|apost|blaž|gosp|preuzv|vlč|kan|prir|izd|sv\. pis|Mat|Mt|Mk|Mark|Lk|Luk|Iv|Ivan|Dj|Djel|Rim|Kor|Gal|Ef|Efež|Fil|Filip|Kol|Sol|Tim|Tit|Hebr|Žid|Jak|Petr?|Jud|Otkr|Apok|Post|Gen|Izl|Lev|Br|Pnz|Jš|Suci|Sam|Kralj|Ljet|Tob|Jud|Est|Jer|Job|Ps|Psal|Izr|Prič|Prop|Mudr|Sir|Ekl|Is|Iz|Izaj|Jerem|Plač|Ez|Ezek|Dan|Oz|Joel|Am|Jon|Mih|Zah|Mal|Mak)|(?:^|[^\p{L}])\p{Lu}|(?:^|[^\p{L}])[ivxlc]+)\.$/iu;

export function sentences(text, lang = "en") {
  const out = []; let start = 0; const ABBR = lang === "hr" ? KRATICE : KNOWN;
  const re = lang === "hr" ? /[.!?…]+["”“»’')\]]*\s+(?=["“„»«‘'(\[—–-]*\s?[\p{Lu}0-9])/gu : /[.!?]+["”’')\]]*\s+(?=["“‘'(\[]*[A-ZÆŒÀ-Þ0-9])/g; let m;
  while ((m = re.exec(text))) {
    const end = m.index + m[0].length, s = text.slice(start, end);
    const bare = s.trimEnd().replace(/["”“»’')\]]+$/, "");
    if (bare.endsWith(".") && ABBR.test(bare)) continue;
    if (/^\s*\d+\.\s*$/.test(s)) continue;            // "3. " paragraph numbers stay with their sentence
    out.push(s); start = end;
  }
  if (start < text.length) out.push(text.slice(start));
  // A few old authors write sentences of several hundred words: allow a break after a semicolon or colon there.
  return out.flatMap((s) => (words(s) > MAX ? s.split(/(?<=[;:]["”“»’]?\s+)/) : [s]));
}

// A passage is a list of parts; each part is { par, text } where par is the paragraph index it belongs to.
export function split(paras, lang = "en") {
  const units = [];
  paras.forEach((t, par) => {
    const n = words(t);
    if (n <= MAX) { units.push([{ par, text: t, n }]); return; }
    const pieces = Math.max(2, Math.round(n / TARGET)), aim = n / pieces;
    const ss = t.includes("\\n") ? t.split(/(?<=\\n)/) : sentences(t, lang);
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

export function loadCatalog(lang) { return JSON.parse(fs.readFileSync(path.join(ROOT, edition(lang).catalog), "utf8")); }

export function loadText(slug, lang) {
  const t = fs.readFileSync(path.join(ROOT, edition(lang).texts, slug + ".txt"), "utf8");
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
    const closed = /[.!?]["”“»’)]*$/.test(t);
    if ((c >= 70 && closed) || c >= 120) { out.push(cur); cur = []; c = 0; }
  });
  if (cur.length) { if (c < 35 && out.length) out.at(-1).push(...cur); else out.push(cur); }
  return out;
}

// The council of eighty-seven bishops in St. Cyprian's works: each says his judgment in a paragraph of his own ("Euchratius of Thenae said: …"), and each is named as the one who said it.
const COUNCIL = ["cyprian-treatises", "Judgment of Eighty-Seven Bishops on the Baptism of Heretics. Prooemium"];
function voices(s) {
  return s.paras.map((t, i) => {
    if (!i) return { path: s.path, paras: [t], by: "Acts of the Council of Carthage (256)" };
    const m = t.match(/^(?:Also )?(?:[Aa]nother )?([A-Z][^:]{3,60}?)(?: said)?:/); if (!m) throw new Error(`The council of Carthage: who says “${t.slice(0, 60)}”?`);
    return { path: s.path, paras: [t], ...(m[1] !== "Cyprian of Carthage" && { by: `${m[1]}, at the Council of Carthage (256)` }) };
  });
}

export function loadBook(book, lang = edition().lang) {
  const sections = loadText(book.slug, lang).flatMap((s) => (book.slug === COUNCIL[0] && s.path.at(-1).endsWith(COUNCIL[1]) ? voices(s) : [s])); let n = 0;
  for (const s of sections) {
    s.passages = (book.shelf === "scripture" ? splitBible(s.paras) : split(s.paras, lang)).map((parts) => ({ n: n++, parts }));
  }
  return { ...book, sections, count: n };
}
