// The words the site knows how to spell: site/words/hr.txt and en.txt, the most usual first. They only correct a question that was typed wrong (site/src/spelling.js).
//   node pipeline/words.mjs DIR      DIR holds hr_50k.txt and en_50k.txt (github.com/hermitdave/FrequencyWords, CC BY-SA 4.0) and hr.aff, hr.dic, en.aff, en.dic (npm: dictionary-hr, dictionary-en); needs the program hunspell
// A word is taken when the dictionary knows it, when the books use it often, or when it stands in our own sample questions. Run it again after many new books.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { ROOT } from "./../site/passages.mjs";
import { library, passageText } from "../site/library.mjs";
import { situations } from "../site/situations.mjs";
import { words as hrWords } from "../site/src/croatian.js";
import { rawWords } from "../site/src/text.js";
import { Speller } from "../site/src/spelling.js";
import { more } from "./more_words.mjs";

const DIR = path.resolve(process.argv[2]), MOST = { hr: 70000, en: 45000 };
const count = (list, of) => { const n = new Map(); for (const t of list) for (const w of of(t)) n.set(w, (n.get(w) || 0) + 1); return n; };
for (const lang of ["hr", "en"]) {
  const of = lang === "hr" ? (s) => hrWords(s).filter((w) => /^[a-zčćđšž]+$/.test(w)) : rawWords;
  const books = count(library(lang).books.flatMap((b) => b.sections.flatMap((s) => s.passages.map(passageText))), of), ours = count(situations(lang).flatMap((x) => x.ask), of), spoken = new Map(), parts = new Set();
  for (const l of fs.readFileSync(path.join(DIR, `${lang}_50k.txt`), "utf8").trim().split("\n")) { const [w, n] = l.split(" "); if (lang === "en" && /^(ll|ve|didn|doesn|isn|wasn|wouldn|couldn|shouldn|hasn|hadn|haven|aren|ain|don|re)$/.test(w)) { parts.add(w); continue; } if (/^[a-zčćđšž]{2,}$/.test(w)) spoken.set(w, +n); }
  const all = [...new Set([...books.keys(), ...ours.keys(), ...spoken.keys()])], bad = new Set(execFileSync("hunspell", ["-i", "utf-8", "-d", path.join(DIR, lang), "-l"], { input: all.join("\n"), maxBuffer: 1e9 }).toString().split("\n"));
  const names = [...bad].filter((w) => w && (spoken.get(w) > 300 || books.get(w) > 5)), up = (w) => w[0].toUpperCase() + w.slice(1), notNames = new Set(execFileSync("hunspell", ["-i", "utf-8", "-d", path.join(DIR, lang), "-l"], { input: names.map(up).join("\n"), maxBuffer: 1e9 }).toString().split("\n"));
  const short = lang === "en" ? "dont cant wont didnt doesnt isnt wasnt couldnt wouldnt shouldnt hasnt havent hadnt arent im ive id ill youre youve theyre theres thats whats wheres hes shes lets".split(" ") : "jel dal kolko tolko kaj nebi".split(" ").slice(0, 5);
  const split = (w) => lang === "hr" && bad.has(w) && /^ne/.test(w) && !bad.has(w.slice(2));      // "neznam": our samples hold a few on purpose
  const good = (w) => (ours.has(w) && !split(w)) || (!bad.has(w) && (spoken.has(w) || books.get(w) > (w.length < 4 ? 20 : 1))) || (names.includes(w) && !notNames.has(up(w))) || books.get(w) > 60;
  const value = (w) => Math.log(1 + (spoken.get(w) || 0)) + 0.8 * Math.log(1 + (books.get(w) || 0)) + (ours.has(w) ? 3.5 + 1.5 * Math.log(1 + ours.get(w)) : 0);
  const known = new Set(names.length ? names : []), list = all.filter((w) => !parts.has(w) && w.length > 1 && (known.has(w) || !bad.has(w) || ours.has(w)) && good(w) && !split(w)).map((w) => [w, value(w)]).concat(short.map((w) => [w, 14])).sort((a, b) => b[1] - a[1]);
  // A word no dictionary has, one letter away from a far commoner one ("teh", "gde"), is a slip of the pen and not a word.
  const sure = list.filter(([w]) => !bad.has(w)), usual = new Map(sure), sp = new Speller(sure.slice(0, 6000).map((x) => x[0]).join("\n"), lang), slip = (w) => bad.has(w) && !(books.get(w) > 200) && !short.includes(w) && !(ours.get(w) > 0) && w.length < 9 && sp.nearest(w, 1).some(([x, c]) => (x.includes(" ") ? lang === "en" : (usual.get(x) || 0) > value(w) + 3 && Math.abs(x.length - w.length) < 2));
  const out = [...new Set(list.map((x) => x[0]))].filter((w) => !slip(w)).slice(0, MOST[lang]), has = new Set(out);
  // names on the title pages: "Assisi", "Ars", "Križevčanin"
  for (const w of of(library(lang).books.flatMap((b) => `${b.title} ${b.author}`.match(/\p{Lu}[\p{L}\p{M}]+/gu) || []).join(" "))) if (w.length > 2 && !has.has(w)) { has.add(w); out.push(w); }
  for (const w of more(lang, library(lang).books.flatMap((b) => b.sections.flatMap((s) => s.passages.map(passageText))))) if (w.length > 2 && !has.has(w)) { has.add(w); out.push(w); }      // words of faith and names
  fs.writeFileSync(path.join(ROOT, "site/words", `${lang}.txt`), out.join("\n") + "\n"); console.log(lang, list.length, "→", out.length, out.slice(0, 40).join(" "), "…", out.slice(-15).join(" "));
}
