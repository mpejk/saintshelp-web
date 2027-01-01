// What was missing once and was put back stays; what still is missing is marked, listed and explained.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { loadText } from "../site/passages.mjs";
import { library, passageText, sectionRef } from "../site/library.mjs";

const HR = new URL("../library/hr/", import.meta.url), EN = new URL("../library/texts/", import.meta.url), read = (u) => fs.readFileSync(u, "utf8"), count = (s) => s.split("[…]").length - 1;
const list = {}; { let b; for (const l of read(new URL("gaps.txt", HR)).split("\n")) { if (!l || l[0] === "#") continue; if (l[0] !== " ") { b = l.split(" ")[0]; list[b] = []; } else list[b].push(l.split("  ·  ")); } }

test("every […] in the Croatian books is listed with its reason, and nothing else is", () => {
  for (const f of fs.readdirSync(new URL("texts/", HR))) { const b = f.replace(".txt", ""), n = count(read(new URL("texts/" + f, HR))); assert.equal(n, list[b]?.length || 0, `${b}: library/hr/gaps.txt`); }
  for (const [b, l] of Object.entries(list)) for (const x of l) assert(x.length === 3 && x[2].trim().length > 8, `${b}: ${x}`);
});
test("no English book has a silent or an unexplained gap", () => { for (const f of fs.readdirSync(EN)) assert(!/\[…\]|\[\.\.\.\]|\[Pages? \d+ missing\]/.test(read(new URL(f, EN))), f); });

const verse = (slug, head, n) => loadText(slug, "hr").find((s) => s.path.join(" > ").endsWith(head)).paras.join("\n").match(new RegExp(`\\[${n}\\] ([^\\n]*)`))?.[1];
test("verses that the digital copy had lost or mixed up", () => {
  const S = "sveto-pismo-stari-zavjet-skaric", P = (n) => `Psalam ${n}`;
  for (const [h, n] of [[P(19), 10], [P(150), 6], ["Amos > Glava 9", 15]]) assert(verse(S, h, n)?.length > 15, `${h},${n}`);
  assert.match(verse(S, P(150), 3), /guslom/); assert.match(verse(S, P(150), 5), /lipozvečućimi/); assert.match(verse(S, P(125), 5), /posiaše/);
  assert.match(verse("sveto-pismo-poslanice-skaric", "Prva poslanica Korinćanima > Glava 14", 2), /negovori ljudem dali Bogu/);
});
test("other places that were missing or misread", () => {
  const has = (b, t, dir = new URL("texts/", HR)) => assert(read(new URL(b + ".txt", dir)).includes(t), `${b}: ${t}`);
  has("duhovni-dnevnik", "Ivan Zlatoustnik"); has("razgovor-s-bogom", "# Molitva na Tijelovo"); has("razgovor-s-bogom", "izabrao i pomazao za borca");
  has("kinkead-baltimore-catechism", "abstaining from midnight from everything", EN);
  has("five-minute-sermons-2", "Sermon XII. Christmas Eve", EN); has("five-minute-sermons-2", "he would fain have us think more of the real joy", EN); has("anselm-devotions", "Argument of the Proslogion", EN);
});
test("at the council of Carthage every bishop speaks for himself", () => {
  const b = library("en").books.find((x) => x.slug === "cyprian-treatises"), l = b.sections.filter((s) => / at the Council of Carthage \(256\)$/.test(s.by || ""));
  assert(l.length >= 80, `${l.length} bishops`); const one = l.find((s) => /^Crescens/.test(s.by)); assert(one && /Crescens of Cirta/.test(passageText(one.passages[0])), one?.by);
  for (const s of l) { const name = s.by.split(/ of |,/)[0]; assert(s.passages.map(passageText).join(" ").includes(name.split(" ").pop()), s.by); }
});
test("passages know all the verses they hold, also several before one sentence", () => {
  const b = library("hr").books.find((x) => x.slug === "sveto-pismo-stari-zavjet-skaric"); assert(b.sections.some((s) => s.passages.some((p) => /\[16\] \[17\] \[18\]/.test(passageText(p)))));
});
test("what was put back from the pictures of the pages is in the texts", () => {
  const dir = new URL("../pipeline/hr-restored/", import.meta.url), files = fs.readdirSync(dir); assert(files.length > 25);
  for (const f of files) { const lines = new Set(read(new URL("texts/" + f.replace(".json", ".txt"), HR)).split("\n")); for (const [, , now] of JSON.parse(read(new URL(f, dir)))) for (const l of now) assert(lines.has(l), `${f}: ${l.slice(0, 120)}`); }
  const k = read(new URL("kinkead-baltimore-catechism.txt", EN)); for (const [, now] of JSON.parse(read(new URL("../pipeline/kinkead-print.json", import.meta.url))).filter((x) => x[1].length > 30)) assert(k.includes(now) || now.includes("fulf") , now);
});
test("the old genitive plural is a letter, not the digit 4", () => { for (const w of ["angjel4", "grijeh4", "redovnik4", "radnik4"]) for (const f of fs.readdirSync(new URL("texts/", HR))) assert(!new RegExp(`(?<!\\p{L})${w}(?!\\d)`, "u").test(read(new URL("texts/" + f, HR))), `${f}: ${w}`); });
test("no working sign of the correction is left in a text", () => { for (const d of [new URL("texts/", HR), EN]) for (const f of fs.readdirSync(d)) assert(!/¶|\[UNREADABLE|⟦|▶/.test(read(new URL(f, d))), f); });
