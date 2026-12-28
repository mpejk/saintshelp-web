// The built site: links work, quotations match the library, nothing is loaded from elsewhere.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { ROOT } from "../site/passages.mjs";
import { library } from "../site/library.mjs";

const OUT = "dist-test", DIR = path.join(ROOT, OUT), BASE = "/sub/", SITE = "https://example.org/sub";
execFileSync("node", ["site/build.mjs"], { cwd: ROOT, env: { ...process.env, OUT, BASE, SITE } });
test.after(() => fs.rmSync(DIR, { recursive: true, force: true }));
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const files = walk(DIR), html = files.filter((f) => f.endsWith(".html"));
const un = (s) => s.replace(/<br>/g, "\\n").replace(/<sup>(\d+)<\/sup>/g, "[$1] ").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
const { books } = library();

test("every internal link leads somewhere", () => {
  const ids = new Map(), have = (f) => { if (!ids.has(f)) ids.set(f, fs.existsSync(f) ? new Set([...fs.readFileSync(f, "utf8").matchAll(/ id="([^"]+)"/g)].map((m) => m[1])) : null); return ids.get(f); };
  for (const f of html) for (const [, u] of fs.readFileSync(f, "utf8").matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^(https:|#|data:)/.test(u)) { if (u[0] === "#" && u !== "#") assert(have(f).has(u.slice(1)), `${f}: ${u}`); continue; }
    assert(u.startsWith(BASE), `${path.relative(DIR, f)}: ${u}`); const [p, h] = u.slice(BASE.length).split("#"), q = p.split("?")[0], t = path.join(DIR, q === "" || q.endsWith("/") ? q + "index.html" : q);
    const set = have(t); assert(set, `${path.relative(DIR, f)} → ${u}`); if (h && t.endsWith(".html")) assert(set.has(h), `${path.relative(DIR, f)} → ${u}`);
  }
});
test("the reader shows the words of the book", () => {
  for (const b of books.filter((_, i) => i % 6 === 0)) {
    const shown = b.pages.flatMap((_, k) => [...fs.readFileSync(path.join(DIR, "read", b.slug, String(k + 1), "index.html"), "utf8").matchAll(/<span data-p="(\d+)"[^>]*>(.*?)<\/span>(?=<span|<\/p>)/gs)].map((m) => [+m[1], un(m[2])]));
    const real = b.sections.flatMap((s) => s.passages.flatMap((p) => p.parts.map((x) => [p.n, x.text]))); assert.deepEqual(shown, real, b.slug);
  }
});
test("theme pages quote the library exactly", () => {
  const { groups } = JSON.parse(fs.readFileSync(path.join(ROOT, "site/themes.json"), "utf8")); let n = 0;
  for (const t of groups.flatMap((g) => g.themes)) {
    assert(t.passages.length >= 4, `${t.id} has ${t.passages.length} passages`); assert(t.en && t.hr);
    const h = fs.readFileSync(path.join(DIR, "themes", t.id, "index.html"), "utf8");
    for (const m of h.matchAll(/data-b="([^"]+)" data-p="(\d+)"><blockquote>(.*?)<\/blockquote>/gs)) { n++; const p = books.find((b) => b.slug === m[1]).sections.flatMap((s) => s.passages).find((x) => x.n === +m[2]); assert.equal(un(m[3]), p.parts.map((x) => x.text).join("")); }
  }
  assert(n > 250, `${n} quotations`);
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
});
test("public addresses follow SITE", () => {
  assert(fs.readFileSync(path.join(DIR, "about/index.html"), "utf8").includes(`rel="canonical" href="${SITE}/about/"`)); assert(fs.readFileSync(path.join(DIR, "robots.txt"), "utf8").includes(`${SITE}/sitemap.txt`));
  for (const u of fs.readFileSync(path.join(DIR, "sitemap.txt"), "utf8").trim().split("\n")) assert(u.startsWith(SITE + "/") && fs.existsSync(path.join(DIR, u.slice(SITE.length), "index.html")), u);
});
test("there is a saying for each day of the year", () => { const { days: d, feasts } = JSON.parse(fs.readFileSync(files.find((f) => f.endsWith("days.json")), "utf8")); assert.equal(feasts["12-28"][0], "The Holy Innocents, Martyrs"); assert(Object.values(feasts).every((x) => x[0] && x[1])); assert(Object.keys(d).length >= 360, `${Object.keys(d).length}`); for (let m = 1; m <= 12; m++) assert(d[`${m}-1`], "the first of a month stands in for a missing day"); for (const [t, who] of Object.values(d)) assert(t.length > 15 && t.length < 700 && who.length > 2 && who.length < 60, `${who}: ${t}`); });
test("both languages are complete", () => { for (const f of html.filter((_, i) => i % 20 === 0)) { const s = fs.readFileSync(f, "utf8"); assert.equal((s.match(/data-l="en"/g) || []).length, (s.match(/data-l="hr"/g) || []).length, f); } });
