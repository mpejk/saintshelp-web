// The built site: links work, quotations match the library, nothing is loaded from elsewhere.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { ROOT } from "../site/passages.mjs";
import { library, passageText } from "../site/library.mjs";
import { exact, tokens } from "../site/src/exact.js";

const OUT = "dist-test", DIR = path.join(ROOT, OUT), BASE = "/sub/", SITE = "https://example.org/sub";
execFileSync("node", ["site/build.mjs"], { cwd: ROOT, env: { ...process.env, OUT, BASE, SITE } });
test.after(() => fs.rmSync(DIR, { recursive: true, force: true }));
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const files = walk(DIR), html = files.filter((f) => f.endsWith(".html"));
const un = (s) => s.replace(/<br>/g, "\\n").replace(/<sup>(\d+)<\/sup>/g, "[$1] ").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
const EN = library("en").books, HR = library("hr").books, books = [...EN, ...HR], dir = (b) => (HR.includes(b) ? "hr/" : "");

test("every internal link leads somewhere", () => {
  const ids = new Map(), have = (f) => { if (!ids.has(f)) ids.set(f, fs.existsSync(f) ? new Set([...fs.readFileSync(f, "utf8").matchAll(/ id="([^"]+)"/g)].map((m) => m[1])) : null); return ids.get(f); };
  for (const f of html) for (const [, u] of fs.readFileSync(f, "utf8").matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^(https:|#|data:)/.test(u)) { if (u[0] === "#" && u !== "#") assert(have(f).has(u.slice(1)), `${f}: ${u}`); continue; }
    assert(u.startsWith(BASE), `${path.relative(DIR, f)}: ${u}`); const [p, h] = u.slice(BASE.length).replace(/#q=.*/, "").split("#"), q = p.split("?")[0], t = path.join(DIR, q === "" || q.endsWith("/") ? q + "index.html" : q);
    const set = have(t); assert(set, `${path.relative(DIR, f)} → ${u}`); if (h && t.endsWith(".html")) assert(set.has(h), `${path.relative(DIR, f)} → ${u}`);
  }
});
test("the reader shows the words of the book", () => {
  for (const b of books.filter((_, i) => i % 6 === 0)) {
    const shown = b.pages.flatMap((_, k) => [...fs.readFileSync(path.join(DIR, dir(b), "read", b.slug, String(k + 1), "index.html"), "utf8").matchAll(/<span data-p="(\d+)"[^>]*>(.*?)<\/span>(?=<span|<\/p>)/gs)].map((m) => [+m[1], un(m[2])]));
    const real = b.sections.flatMap((s) => s.passages.flatMap((p) => p.parts.map((x) => [p.n, x.text]))); assert.deepEqual(shown, real, b.slug);
  }
});
test("subject pages quote the library exactly", () => {
  const all = JSON.parse(fs.readFileSync(path.join(ROOT, "site/themes.json"), "utf8")).groups.flatMap((g) => g.themes);
  for (const d of ["", "hr"]) for (const t of all) {
    const h = fs.readFileSync(path.join(DIR, d, "themes", t.id, "index.html"), "utf8"); let n = 0;
    for (const m of h.matchAll(/data-b="([^"]+)" data-p="(\d+)"><blockquote>(.*?)<\/blockquote>/gs)) { n++; const p = books.find((b) => b.slug === m[1]).sections.flatMap((s) => s.passages).find((x) => x.n === +m[2]); assert.equal(un(m[3]), p.parts.map((x) => x.text).join("")); }
    assert(n >= 3, `${d} ${t.id}: ${n}`);
  }
});
test("a letter by someone else is signed with that name, in the reader and in the results", () => {
  const page = (b, n) => fs.readFileSync(path.join(DIR, dir(b), "read", b.slug, String(b.pages.findIndex((pg) => pg.some((x) => x.passages.some((p) => p.n === n))) + 1), "index.html"), "utf8");
  const b = books.find((x) => x.slug === "jerome-letters"), s = b.sections.find((x) => x.path[0].startsWith("Letter 56.") && x.path.length === 1); assert.equal(s.by, "St. Augustine"); assert(page(b, s.passages[0].n).includes('data-by="St. Augustine"'));
  const d = books.find((x) => x.slug === "duhovni-dnevnik"), p = d.sections.flatMap((x) => x.passages).find((x) => x.note); assert.match(p.note, /Anzelmo/); assert(page(d, p.n).includes(p.note));
});
test("nothing is loaded from other servers, and no key is in the site", () => {
  for (const f of files.filter((x) => /\.(js|css)$/.test(x)).concat(html.filter((_, i) => i % 50 === 0))) {
    const s = fs.readFileSync(f, "utf8"); assert(!/(?:src|srcset|action)="https?:|@import|url\(["']?https?:|fetch\(["'`]https?:/.test(s), f); assert(!/supabase|sb_secret_|service_role|VOYAGE_API_KEY|sk-[a-z0-9]{20}/i.test(s), f);
  }
});
test("scripts name each other with the version, and offline use keeps them all", () => {
  const js = files.filter((f) => /\/js\/[^/]+\.js$/.test(f)), sw = fs.readFileSync(path.join(DIR, "sw.js"), "utf8"), v = sw.match(/V = "(\w+)"/)[1];
  for (const f of js) { const s = fs.readFileSync(f, "utf8"); assert(sw.includes(path.basename(f)), f); for (const [, u] of s.matchAll(/"(\.\/[^"]+\.js[^"]*)"/g)) assert(u.endsWith("?" + v), `${f}: ${u}`); assert(!/\(\?<[=!][^…]/.test(s), `${f}: Safari before 16.4 cannot read lookbehind`); }
  assert(!/__[A-Z]+__/.test(sw));
  const app = fs.readFileSync(path.join(DIR, "js/app.js"), "utf8"); assert(app.includes(`root.dataset.v !== "${v}"`)); for (const f of html.filter((_, i) => i % 300 === 0)) { const s = fs.readFileSync(f, "utf8"); if (/<html/.test(s)) assert(s.includes(`data-v="${v}"`), f); }      // a page of another release is noticed
});
test("public addresses follow SITE", () => {
  assert(fs.readFileSync(path.join(DIR, "about/index.html"), "utf8").includes(`rel="canonical" href="${SITE}/about/"`)); assert(fs.readFileSync(path.join(DIR, "robots.txt"), "utf8").includes(`${SITE}/sitemap.txt`));
  for (const u of fs.readFileSync(path.join(DIR, "sitemap.txt"), "utf8").trim().split("\n")) assert(u.startsWith(SITE + "/") && fs.existsSync(path.join(DIR, u.slice(SITE.length), "index.html")), u);
});
test("there are sayings for the whole year; a missing day keeps the one before", () => {
  for (const [f, least, feast] of files.filter((x) => x.endsWith("days.json")).map((x) => { const j = JSON.parse(fs.readFileSync(x, "utf8")); return j.feasts["12-28"] === "The Holy Innocents, Martyrs" ? [j, 360, 1] : [j, 250, 0]; })) {
    const d = f.days; if (!feast) assert.equal(f.feasts["12-28"], "Nevina dječica, mučenici"); assert(Object.values(f.feasts).every(Boolean)); assert(Object.keys(d).length >= least, `${Object.keys(d).length}`);
    for (let m = 1; m <= 12; m++) assert(Object.keys(d).filter((k) => k.startsWith(`${m}-`)).length >= 10, `month ${m}`); for (const [t, who] of Object.values(d)) assert(t.length > 15 && t.length < 700 && who.length > 2 && who.length < 60, `${who}: ${t}`);
  }
});
test("every page is in one language and knows its twin", () => {
  for (const f of html.filter((_, i) => i % 20 === 0 || i < 40)) {
    const s = fs.readFileSync(f, "utf8"), rel = path.relative(DIR, f); if (!/<html/.test(s)) continue; const hr = rel.startsWith("hr/");
    assert(s.includes(`<html lang="${hr ? "hr" : "en"}"`), rel); assert(!/["=>/]undefined["</]/.test(s), rel); assert.match(s, hr ? />Knjižnica</ : />Library</, rel); assert(!s.includes(hr ? ">Library<" : ">Knjižnica<"), rel);
    const [, twin] = s.match(/<a id="lang"[^>]* href="([^"]+)"/); assert.equal(twin.startsWith(BASE + "hr/"), !hr, rel);
  }
  for (const b of HR) if (b.twin) assert(EN.some((x) => x.slug === b.twin), `${b.slug}: ${b.twin}`);
});
test("saints are called by their usual names", () => {
  const known = new Set(fs.readFileSync(new URL("./saints.txt", import.meta.url), "utf8").split("\n")), check = (l, who, where) => assert(known.has(`${l}|${who}`), `${who} (${where}): is this the usual name today? If so, add it to test/saints.txt`);
  for (const f of files.filter((x) => x.endsWith("days.json"))) { const j = JSON.parse(fs.readFileSync(f, "utf8")), l = j.feasts["12-28"].startsWith("Nevina") ? "hr" : "en"; for (const [k, [, who]] of Object.entries(j.days)) check(l, who, k); }
  for (const [l, books] of [["hr", HR], ["en", EN]]) for (const b of books) if (/^(Sv|Bl|St|Ven)\. /.test(b.author)) check(l, b.author, b.slug);
});

test("the question never goes into an address, and the site says truly what the server sees", () => {
  for (const f of files.filter((x) => /\.js$/.test(x))) assert(!/[?&]q=\$\{|[?&]q="? ?\+/.test(fs.readFileSync(f, "utf8")), f);
  for (const [d, yes, no] of [["", /server on which the site stands/, /not sent anywhere|no account/i], ["hr", /poslužitelj na kojem ona stoji/, /nikamo ne šalje|Nema računa/]]) { const s = fs.readFileSync(path.join(DIR, d, "about/index.html"), "utf8"); assert.match(s, yes); assert.doesNotMatch(s, no); }
});
test("“Exact words” finds every passage that has them, and only those", async () => {
  for (const [list, qs] of [[EN, ["Freemasons", "without the Holy Ghost", "humility"]], [HR, ["židovi", "zidovi", "novosti slušati"]]]) {
    const texts = list.flatMap((b) => b.sections.flatMap((s) => s.passages.map(passageText))), root = files.filter((f) => /\/x\/0\.bin$/.test(f)).map((f) => path.dirname(f));
    for (const q of qs) {
      const want = tokens(q), real = texts.flatMap((t, i) => { const w = tokens(t); return w.some((_, k) => want.every((x, j) => w[k + j] === x)) ? [i] : []; });
      const got = await Promise.all(root.map((r) => exact(q, async (k) => { const b = fs.readFileSync(path.join(r, k + ".bin")); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); })));
      assert(real.length, q); assert(got.some((r) => r.ids.join() === real.join()), `${q}: ${real.length} passages`);
    }
  }
});
test("an objection is marked as one and leads to its answer", () => {
  const b = EN.find((x) => x.slug === "aquinas-summa-virtues"), s = b.sections.find((x) => x.path.at(-1) === "Objections"), k = b.pages.findIndex((pg) => pg.some((x) => x.passages.some((p) => p.n === s.passages[0].n)));
  const h = fs.readFileSync(path.join(DIR, "read", b.slug, String(k + 1), "index.html"), "utf8"); assert(h.includes("An objection, which the writer answers further on.")); assert.match(h, new RegExp(`data-p="${s.passages[0].n}"[^>]* data-re="\\d+"`));
});
test("a book of which only a part is here says so", () => {
  for (const b of ["istine-vikovicne", "kisa-ruza-svete-terezije"]) assert.match(fs.readFileSync(path.join(DIR, "hr/library/index.html"), "utf8").split(b)[1].slice(0, 900), /dio knjige/, b);
  for (const f of html.filter((x) => /\/hr\/(books|library)\//.test(x))) assert(!fs.readFileSync(f, "utf8").includes("nepotpun prijepis"), f);
});
