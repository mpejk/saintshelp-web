// node site/build.mjs  →  dist/ : the whole site as plain files. No server, no keys, no dependencies.
// BASE=/some-path/ builds for a sub-folder (GitHub Pages without the custom domain); SITE is the full public address, that folder included.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { ROOT } from "./passages.mjs";
import { library, SHELVES, sectionRef, verses, passageText } from "./library.mjs";
import { buildPostings } from "./postings.mjs";
import { shell, esc, T, attr } from "./html.mjs";
import { icons } from "./icons.mjs";

const BASE = (process.env.BASE || "/").replace(/\/*$/, "/");
const SITE = (process.env.SITE || "https://www.saintshelp.com").replace(/\/+$/, "");
const OUT = path.join(ROOT, process.env.OUT || "dist");
const read = (f, enc = "utf8") => fs.readFileSync(path.join(ROOT, f), enc);
const write = (f, s) => { const p = path.join(OUT, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const hash = (...x) => { const h = crypto.createHash("sha256"); x.forEach((y) => h.update(y)); return h.digest("hex").slice(0, 10); };
const REPO = "https://github.com/mpejk/saintshelp-web";

fs.rmSync(OUT, { recursive: true, force: true });
const { books, total } = library();
const bySlug = new Map(books.map((b) => [b.slug, b]));

// ---- search data ----
const search = JSON.parse(read("data/search.json"));
if (search.total !== total) throw new Error(`data/ holds ${search.total} passages but library/ has ${total}. Run pipeline/refresh.sh.`);
const vec = read("data/vectors.bin", null), prior = read("data/prior.bin", null), model = read("data/model.bin", null), vocab = read("data/vocab.txt", null);
const shards = buildPostings(books.flatMap((b) => b.sections.flatMap((s) => s.passages.map(passageText))));
const bible = {};
const themes = JSON.parse(read("site/themes.json"));
const all = themes.groups.flatMap((g) => g.themes);
const gid = ([slug, n]) => books.find((b) => b.slug === slug).o + n;
const meta = {
  total, bytes: model.length + vec.length, dim: search.dim, bits: search.bits, scale: search.scale,
  shelves: SHELVES.map(([id, en, hr]) => ({ id, en, hr })),
  books: books.map((b) => ({ slug: b.slug, title: b.title, author: b.author, cred: credit(b), shelf: b.shelf, o: b.o, c: b.count, pages: b.pages.map((p) => p[0].passages[0].n) })),
};
for (const b of books) if (b.shelf === "scripture") b.pages.forEach((pg, k) => pg.forEach((x) => { const [bk, ch] = x.s.path; const n = +ch.replace(/\D+/g, ""); (bible[bk] ||= [])[n] ||= `${k + 1}/#s${x.i}`; }));
meta.themes = Object.fromEntries(all.map((t) => [t.id, { en: t.en, hr: t.hr, p: t.passages.map(gid) }])); meta.care = themes.care.map(gid);      // chosen passages lead the results; "care" for someone in danger
const metaJson = JSON.stringify(meta), bibleJson = JSON.stringify(bible);
const jsFiles = fs.readdirSync(path.join(ROOT, "site/src"));
const v = { data: hash(metaJson, bibleJson, vec, prior, ...shards), model: hash(model, vocab) };
// The data belongs in the site version too: pages name its folder, so pages kept for offline use must change with it.
v.site = hash(v.data, v.model, BASE, ...["build.mjs", "html.mjs", "icons.mjs", "themes.json", "calendar.txt", "about.html", ...jsFiles.map((f) => "src/" + f)].map((f) => read("site/" + f)));
write(`d/${v.data}/meta.json`, metaJson); write(`d/${v.data}/bible.json`, bibleJson);
write(`d/${v.data}/vectors.bin`, vec); write(`d/${v.data}/prior.bin`, prior);
shards.forEach((s, i) => write(`d/${v.data}/w/${i}.bin`, s));
write(`m/${v.model}/model.bin`, model); write(`m/${v.model}/vocab.txt`, vocab);

// ---- static files ----
const scripts = [...jsFiles.filter((f) => f.endsWith(".js") && f !== "sw.js"), "parts.js"];
const fill = (s) => s.replaceAll("__BASE__", BASE).replaceAll("__SITE__", v.site).replaceAll("__DATA__", v.data).replaceAll("__MODEL__", v.model).replaceAll("__SCRIPTS__", scripts.join(" "));
// Scripts name each other with the version, so a browser never mixes files of two releases.
const versioned = (s) => s.replace(/(\bfrom |\bimport |\bimport\(|\bnew URL\()"(\.\/[\w-]+\.js)"/g, `$1"$2?${v.site}"`);
for (const f of jsFiles) write(f.endsWith(".css") || f === "sw.js" ? f : "js/" + f, versioned(fill(read("site/src/" + f))));
fs.cpSync(path.join(ROOT, "site/static"), OUT, { recursive: true });
write("manifest.webmanifest", JSON.stringify({
  name: "SaintsHelp", short_name: "SaintsHelp", description: "The counsel of the saints, in their own words.", start_url: BASE, scope: BASE, display: "standalone",
  background_color: "#fdfcf8", theme_color: "#fdfcf8",
  icons: [{ src: BASE + "icon-192.png", sizes: "192x192", type: "image/png" }, { src: BASE + "icon-512.png", sizes: "512x512", type: "image/png" }, { src: BASE + "icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
}));
write(".nojekyll", "");

const paths = [];
const page = (p, o) => { if (!o.hidden) paths.push(p); write(p + "index.html", shell({ base: BASE, site: SITE, v, path: p, ...o })); };
const nice = (s) => esc(s).replace(/\\n/g, "<br>");

// ---- passages as HTML ----
const verseMark = (h) => h.replace(/^\[(\d+)\] ?/, '<sup>$1</sup>');
const number = (h) => h.replace(/^(\d{1,3}(?:\.| Q\.)) /, '<span class="no">$1</span> ');      // the edition's own paragraph numbers, set quietly
export function passageHtml(b, p) { return p.parts.map((x) => `<p>${b.shelf === "scripture" ? verseMark(nice(x.text)) : number(nice(x.text))}</p>`).join(""); }
const pageOf = (b, n) => { let k = b.pages.findIndex((pg) => pg[0].passages[0].n > n); return k < 0 ? b.pages.length : k; };
function unnamed(b) { return /^(revised|from the)|not named/.test(b.translator); }                  // not a name: no "tr." in front
function credit(b) { return [b.translator && (unnamed(b) ? "" : T("tr.", "prev.") + " ") + esc(b.translator), esc(b.edition)].filter(Boolean).join(", "); }
const creditPlain = (b) => [b.translator && (unnamed(b) ? "" : "tr. ") + b.translator, b.edition].filter(Boolean).join(", ");
export function find(slug, n) { const b = bySlug.get(slug); for (const s of b.sections) for (const p of s.passages) if (p.n === n) return { b, s, p }; throw new Error(`${slug} has no passage ${n}`); }
export function reference(b, s, p) { const r = sectionRef(b, s), x = b.shelf === "scripture" && verses(p); return x ? `${r}:${x[0]}${x[1] > x[0] ? "–" + x[1] : ""}` : r; }

const button = (k, en, hr) => `<button type="button" data-act="${k}">${icons[k === "save" ? "saved" : k]}${k === "save" ? `<span class="off">${T(en, hr)}</span><span class="on">${T("Saved", "Spremljeno")}</span>` : T(en, hr)}</button>`, save = button("save", "Save", "Spremi"), share = button("share", "Share", "Podijeli");
const actions = `<div class="acts">${save}${share}</div>`, allActions = `<div class="acts">${save}${button("copy", "Copy", "Kopiraj")}${share}</div>`;      // a passage in the list; one picked in the reader
write("js/parts.js", `export const icons = ${JSON.stringify(actions)};\n`);
function card(slug, n) {
  const { b, s, p } = find(slug, n), url = `${BASE}read/${slug}/${pageOf(b, n)}/#p${n}`, ref = reference(b, s, p);
  return `<article class="quote" data-b="${slug}" data-p="${n}"><blockquote>${passageHtml(b, p)}</blockquote>
<p class="src"><b>${esc(b.shelf === "scripture" ? ref : b.author)}</b>${b.shelf === "scripture" ? "" : ` <cite>${esc(b.title)}</cite>`}<span class="ref">${b.shelf === "scripture" ? "Douay-Rheims" : esc(ref)}</span><span class="cred">${credit(b)}</span></p>
<div class="row"><a class="more" href="${url}">${T("Read in the book", "Čitaj u knjizi")}</a>${actions}</div></article>`;
}

// ---- reader ----
for (const b of books) {
  b.pages.forEach((pg, k) => {
    let last = [];
    const html = pg.map((x) => {
      const h = x.s.path; let i = 0; while (i < h.length - 1 && h[i] === last[i]) i++;
      const heads = h.slice(i).map((t, j) => { const lv = i + j === 0 && h.length > 1 ? 2 : 3; return `<h${lv}>${esc(t)}${x.first ? "" : ` <small>${T("continued", "nastavak")}</small>`}</h${lv}>`; }).join("");
      last = h;
      const paras = new Map();
      for (const p of x.passages) p.parts.forEach((q, j) => { if (!paras.has(q.par)) paras.set(q.par, ""); const t = nice(q.text); paras.set(q.par, paras.get(q.par) + `<span data-p="${p.n}"${j ? "" : ` id="p${p.n}" tabindex="0"`}>${b.shelf === "scripture" ? verseMark(t) : number(t)}</span>`); });
      return `<section data-h="${esc(sectionRef(b, x.s))}" id="s${x.i}${x.first ? "" : "-" + (k + 1)}">${heads}${[...paras.values()].map((t) => `<p>${t}</p>`).join("\n")}</section>`;
    }).join("\n");
    const nav = `<nav class="turn">${k ? `<a rel="prev" href="${BASE}read/${b.slug}/${k}/">${T("Previous page", "Prethodna stranica")}</a>` : "<span></span>"}<span>${k + 1} / ${b.pages.length}</span>${k + 1 < b.pages.length ? `<a rel="next" href="${BASE}read/${b.slug}/${k + 2}/">${T("Next page", "Sljedeća stranica")}</a>` : "<span></span>"}</nav>`;
    page(`read/${b.slug}/${k + 1}/`, {
      title: `${pg[0].s.path.join(", ").slice(0, 90)} – ${b.title}`, desc: `${b.title} by ${b.author}, page ${k + 1} of ${b.pages.length}. Full text, free to read.`, page: "library", cls: "read", script: "reader", hidden: true,
      body: `<h1 class="vh" lang="en">${esc(b.title)}</h1><div class="bar"><a lang="en" href="${BASE}library/${b.slug}/"><b>${esc(b.title)}</b> <span>${esc(b.author)}</span></a><div class="size"><button type="button" data-size="-1" ${attr("aria-label", "Smaller text", "Manja slova")}>A</button><button type="button" data-size="1" ${attr("aria-label", "Larger text", "Veća slova")}>A</button></div></div>
<article class="text" lang="en" data-cred="${esc(creditPlain(b))}" data-b="${b.slug}" data-page="${k + 1}">${html}</article>${nav}
<div class="pick" hidden><p></p>${allActions}<button type="button" class="x" ${attr("aria-label", "Close", "Zatvori")}>${icons.close}</button></div>`,
    });
  });
}

// ---- library ----
const n0 = (n) => n.toLocaleString("en-US");
const shelfHtml = SHELVES.map(([id, en, hr]) => {
  const list = books.filter((b) => b.shelf === id); if (!list.length) return "";
  const authors = new Map(); for (const b of list) { if (!authors.has(b.author)) authors.set(b.author, []); authors.get(b.author).push(b); }
  return `<section class="shelf" id="${id}"><h2>${T(en, hr)}</h2><dl lang="en">${[...authors].map(([a, bs]) => `<div data-find="${esc((a + " " + bs.map((b) => b.title).join(" ")).toLowerCase())}"><dt>${esc(a)}<small lang="en">${esc(bs[0].dates || "")}</small></dt><dd>${bs.map((b) => `<a href="${BASE}library/${b.slug}/">${esc(b.title)}</a>`).join("")}</dd></div>`).join("")}</dl></section>`;
}).join("");
const FIRST = ["imitation-of-christ", "liguori-glories-of-mary", "montfort-true-devotion", "kinkead-baltimore-catechism", "augustine-confessions", "therese-story-of-a-soul"].map((k) => bySlug.get(k)).filter(Boolean);
const first = `<section class="shelf first"><h2>${T("Books to begin with", "Knjige za početak")}</h2><ul lang="en">${FIRST.map((b) => `<li><a href="${BASE}library/${b.slug}/">${esc(b.title)}<small>${esc(b.author)}</small></a></li>`).join("")}</ul></section>`;
const totalWords = books.reduce((a, b) => a + b.words, 0);
page("library/", {
  title: "Library – SaintsHelp", titleHr: "Knjižnica – SaintsHelp", page: "library", script: "library",
  desc: `${books.length} books by and about the saints, free to read.`,
  body: `<h1>${T("The library", "Knjižnica")}</h1><p class="lead">${T(`${books.length} books, ${Math.round(totalWords / 1e5) / 10} million words. All of them were printed before 1930 and are in the public domain.`, `${books.length} ${[2, 3, 4].includes(books.length % 10) && ![12, 13, 14].includes(books.length % 100) ? "knjige" : "knjiga"}, ${String(Math.round(totalWords / 1e5) / 10).replace(".", ",")} milijuna riječi. Sve su tiskane prije 1930. i u javnoj su domeni. Knjige su na engleskom.`)}</p>
<p id="resume" hidden></p>
<label class="field"><span class="vh">${T("Find a book or author", "Pronađi knjigu ili autora")}</span><input id="find" type="search" autocomplete="off" ${attr("placeholder", "Find a book or author", "Pronađi knjigu ili autora")}></label>
<div role="status"><p id="none" hidden>${T("No book or author by that name.", "Nema knjige ni autora s tim imenom.")}</p></div>
<nav class="jump">${SHELVES.filter(([id]) => books.some((b) => b.shelf === id)).map(([id, en, hr]) => `<a href="#${id}">${T(en, hr)}</a>`).join("")}</nav>${first}${shelfHtml}`,
});
const rough = new Set(); { let i = 0; for (const b of books) { let all = 0, off = 0; for (const x of b.sections) for (const _ of x.passages) { all++; off += prior[i++] === 0; } if (b.source.scan && off / all > 0.45) rough.add(b.slug); } }      // scans in which about half the passages hold a doubtful word
for (const b of books) {
  const groups = []; const seen = new Set();
  b.pages.forEach((pg, k) => pg.forEach((x) => {
    if (seen.has(x.i)) return; seen.add(x.i);
    const href = `${BASE}read/${b.slug}/${k + 1}/#s${x.i}`, [top, ...rest] = x.s.path;
    let g = groups.at(-1); if (!g || g.top !== top) groups.push((g = { top, items: [] }));
    g.items.push({ href, t: rest.join(", ") });
  }));
  const grouped = groups.some((g) => g.items.length > 1);
  const toc = !grouped ? `<ol class="toc">${groups.map((g) => `<li><a href="${g.items[0].href}">${esc(g.top)}</a></li>`).join("")}</ol>`
    : groups.map((g) => g.items.length === 1 ? `<p class="one"><a href="${g.items[0].href}">${esc([g.top, g.items[0].t].filter(Boolean).join(", "))}</a></p>`
      : `<details${groups.length === 1 ? " open" : ""}><summary>${esc(g.top)}</summary><ol class="toc${b.shelf === "scripture" ? " nums" : ""}">${g.items.map((i) => `<li><a href="${i.href}">${esc(b.shelf === "scripture" ? i.t.replace(/\D+/g, "") : i.t || g.top)}</a></li>`).join("")}</ol></details>`).join("");
  page(`library/${b.slug}/`, {
    title: `${b.title} – ${b.author}`, desc: `Read ${b.title} by ${b.author} in full, or search inside it.`, page: "library", script: "library",
    body: `<p class="crumb"><a href="${BASE}library/">${T("Library", "Knjižnica")}</a></p><h1 lang="en">${esc(b.title)}</h1>
<p class="lead"><b>${esc(b.author)}</b>${b.dates ? ` <span lang="en">(${esc(b.dates)})</span>` : ""}${b.about ? `<br><span lang="en">${esc(b.about)}.</span>` : ""}</p>
<p class="go"><a class="btn" id="start" href="${BASE}read/${b.slug}/1/">${T("Start reading", "Počni čitati")}</a></p>
<form class="inside" action="${BASE}" method="get"><input type="hidden" name="in" value="${b.slug}"><label><span class="vh">${T("Search inside this book", "Traži u ovoj knjizi")}</span><input name="q" type="search" required ${attr("placeholder", "Search inside this book", "Traži u ovoj knjizi")}></label><button>${T("Search", "Traži")}</button></form>
${b.source.scan ? `<p class="note">${T(`This text was read by a computer from a <a href="${esc(b.source.url)}">scan of the printed book</a>, ${rough.has(b.slug) ? "and the scan is a poor one: many words are misread" : "so a few words may be misread"}. Passages with a doubtful word are left out of the search results. Compare with the page before you quote it in print.`, `Ovaj je tekst računalo pročitalo sa <a href="${esc(b.source.url)}">snimke tiskane knjige</a> ${rough.has(b.slug) ? "a snimka je loša: mnoge su riječi krivo pročitane" : "pa je poneka riječ možda krivo pročitana"}. Odlomci s dvojbenom riječju ne prikazuju se u rezultatima pretrage. Prije objavljivanja navoda usporedite ga sa stranicom.`)}</p>` : ""}
<h2>${T("Contents", "Sadržaj")}</h2>${toc}
<h2>${T("This edition", "Ovo izdanje")}</h2><dl class="facts">${b.translator ? `<dt>${T("Translation", "Prijevod")}</dt><dd>${esc(b.translator)}</dd>` : ""}<dt>${T("Published", "Objavljeno")}</dt><dd>${esc(b.edition)}</dd>${b.written ? `<dt>${T("Written", "Napisano")}</dt><dd>${esc(b.written)}</dd>` : ""}<dt>${T("Text from", "Tekst iz")}</dt><dd><a href="${esc(b.source.url)}">${esc(b.source.name)}</a></dd><dt>${T("Length", "Duljina")}</dt><dd>${n0(b.words)} ${T("words", "riječi")}</dd></dl>`,
  });
}

// ---- themes ----
for (const g of themes.groups) for (const t of g.themes) {
  const near = g.themes.filter((x) => x !== t && x.passages.length);
  if (!t.passages.length) continue;
  page(`themes/${t.id}/`, {
    title: `${t.en} – from Scripture and Catholic writers`, titleHr: `${t.hr} – iz Svetoga pisma i katoličkih pisaca`, desc: `Passages on ${t.en.toLowerCase()} from Scripture and the saints, each with its source.`, page: "themes",
    body: `<h1 class="orn">${T(t.en, t.hr)}</h1><div class="quotes" lang="en">${t.passages.slice(0, 3).map(([s, n]) => card(s, n)).join("\n")}</div>
${t.passages.length > 3 ? `<details class="rest"><summary>${T(`${t.passages.length - 3} more`, `Još ${t.passages.length - 3}`)}</summary>${t.passages.slice(3).map(([s, n]) => card(s, n)).join("\n")}</details>` : ""}
<p class="go c"><a href="${BASE}?q=${encodeURIComponent(t.q || t.en)}">${T("Search the whole library for this", "Traži ovo u cijeloj knjižnici")}</a></p>
<nav class="near"><h2>${T(g.en, g.hr)}</h2>${near.map((x) => `<a href="${BASE}themes/${x.id}/">${T(x.en, x.hr)}</a>`).join("")}</nav>`,
  });
}
const index = `<div class="index">${themes.groups.map((g) => `<section><h3>${T(g.en, g.hr)}</h3><ul>${g.themes.filter((t) => t.passages.length).map((t) => `<li><a href="${BASE}themes/${t.id}/">${T(t.en, t.hr)}</a></li>`).join("")}</ul></section>`).join("")}</div>`;
const START = ["how-to-pray", "confession", "temptation", "patience", "children", "grief"].map((id) => all.find((t) => t.id === id)).filter((t) => t?.passages.length);
const start = `<ul class="start">${START.map((t) => `<li><a href="${BASE}themes/${t.id}/">${T(t.en, t.hr)}</a></li>`).join("")}</ul><p class="all"><a href="${BASE}themes/">${T(`All ${all.filter((t) => t.passages.length).length} subjects`, `Sve teme (${all.filter((t) => t.passages.length).length})`)}</a></p>`;
page("themes/", {
  title: "Subjects – SaintsHelp", titleHr: "Teme – SaintsHelp", desc: "Chosen passages from Scripture and the saints, by subject.", page: "themes",
  body: `<h1>${T("Subjects", "Teme")}</h1><p class="lead">${T("A few chosen passages on each, from Scripture and the saints.", "Za svaku nekoliko odabranih odlomaka iz Svetoga pisma i svetaca.")}</p>${index}`,
});

// ---- the saying for each day of the year ----
const days = {}, dayBook = bySlug.get("hammer-thoughts-saints"), MONTHS = "January February March April May June July August September October November December".split(" ");
for (const s of dayBook.sections) {
  const [m, d] = s.path.at(-1).split(" "), t = s.passages.map(passageText).join(" "), x = t.match(/^(.*?)\s*[—–-]+\s*([^—]+?)\.?$/s);
  if (!x || !MONTHS.includes(m)) continue;
  const small = (w) => w.toLowerCase().replace(/(^|[\s.\-])([a-zà-ÿ])/g, (_, a, c) => a + c.toUpperCase()).replace(/\b(Of|The|De|And|Da|Du)\b/g, (y) => y.toLowerCase()).replace(/^the /, "The ");
  days[`${MONTHS.indexOf(m) + 1}-${+d}`] = [x[1].replace(/^([A-Z]{2,})\b/, (w) => w[0] + w.slice(1).toLowerCase()), small(x[2]), s.passages[0].n];
}
const feasts = Object.fromEntries(read("site/calendar.txt").split("\n").filter((l) => /^\d/.test(l)).map((l) => { const [k, en, hr] = l.split("|"); return [k.split("-").map(Number).join("-"), [en, hr]]; }));
write(`d/${v.data}/days.json`, JSON.stringify({ days, feasts }));

if (!bySlug.get("douay-rheims-bible").sections.some((s) => s.path.join(" ") .startsWith("Tobias") && s.passages.some((p) => passageText(p).includes("[19] Seek counsel always of a wise man.")))) throw new Error("the epigraph on the home page is not in the Bible text");
// ---- home, saved, about, 404 ----
const scope = `<select name="in" id="in" ${attr("aria-label", "Where to search", "Gdje tražiti")}><option value="" data-hr="Sve knjige">All books</option><optgroup label="Shelves" data-hr="Police">${SHELVES.filter(([id]) => books.some((b) => b.shelf === id)).map(([id, en, hr]) => `<option value="${id}" data-hr="${esc(hr)}">${en}</option>`).join("")}</optgroup>${SHELVES.map(([id, en, hr]) => `<optgroup label="${en}" data-hr="${esc(hr)}">${books.filter((b) => b.shelf === id).map((b) => `<option value="${b.slug}">${esc(b.shelf === "scripture" ? b.title : `${b.author}: ${b.title}`)}</option>`).join("")}</optgroup>`).join("")}</select>`;
page("", {
  title: "SaintsHelp – the counsel of the saints, in their own words", titleHr: "SaintsHelp – savjet svetaca, njihovim riječima", page: "search", cls: "home", script: "home",
  desc: `Ask in your own words and read what Scripture and the saints wrote, word for word, with the source. ${books.length} books, free, no account.`,
  body: `<div class="ask"><svg class="mark" viewBox="0 0 64 64" aria-hidden="true"><use href="${BASE}emblem.svg#full"/></svg><h1>${T("The counsel of the saints, in their own words", "Savjet svetaca, njihovim riječima")}</h1>
<p class="epi"><span lang="en">Seek counsel always of a wise man.</span> <cite>${T("Tobias 4:19", "Tobija 4, 19")}</cite></p>
<form id="ask" action="${BASE}" method="get" role="search"><label for="q" class="vh">${T("Your question", "Vaše pitanje")}</label><textarea id="q" name="q" rows="1" maxlength="300" enterkeyhint="go" autocomplete="off" required ${attr("placeholder", "Ask a question", "Postavite pitanje")}></textarea><button>${T("Ask", "Pitaj")}</button>
<div class="where"><span>${T("Look in", "Traži u")}</span>${scope}</div></form></div>
<div id="results" hidden></div>
<div id="front">
<p id="resume" hidden></p>
<section class="begin"><h2>${T("Or choose a subject", "Ili odaberite temu")}</h2>${start}</section>
<section class="today" id="today" hidden><h2></h2><p class="feast"></p><blockquote lang="en"></blockquote><p class="src"></p></section></div>`,
});
page("saved/", {
  title: "Saved passages – SaintsHelp", titleHr: "Spremljeni odlomci – SaintsHelp", desc: "Passages you saved on this device.", page: "saved", script: "saved", hidden: true,
  body: `<h1>${T("Saved passages", "Spremljeni odlomci")}</h1><p class="lead">${T("Kept on this device only.", "Čuvaju se samo na ovom uređaju.")}</p><div id="saved" class="quotes"></div><p id="empty" hidden>${T("Nothing saved yet. Tap Save under any passage to keep it here.", "Još nema spremljenih odlomaka. Dodirnite Spremi ispod odlomka da ga sačuvate ovdje.")}</p><p class="go tools" hidden><button type="button" class="btn quiet" id="export">${T("Download as a text file", "Preuzmi kao tekstnu datoteku")}</button></p>`,
});
const counts = SHELVES.map(([id, en, hr]) => `<li>${T(en, hr)}: ${books.filter((b) => b.shelf === id).length}</li>`).join("");
page("about/", {
  title: "How SaintsHelp works", titleHr: "Kako SaintsHelp radi", desc: "How the search works, where the texts come from, and how to check a quotation.", page: "about",
  body: eval("`" + read("site/about.html") + "`"),
});
fs.copyFileSync(path.join(OUT, "about/index.html"), path.join(OUT, "about.html"));
write("404.html", shell({ base: BASE, site: SITE, v, path: "", title: "Page not found – SaintsHelp", titleHr: "Stranica nije pronađena – SaintsHelp", desc: "", page: "", head: '<meta name="robots" content="noindex">', body: `<h1>${T("This page does not exist.", "Ova stranica ne postoji.")}</h1><p class="lead">${T("The address may have changed when the site was rebuilt.", "Adresa se možda promijenila kad je stranica obnovljena.")}</p><p class="go"><a class="btn" href="${BASE}">${T("Go to the search", "Idi na pretraživanje")}</a></p>` }));
for (const old of ["login", "app", "app/ask", "app/books", "admin"]) write(old + "/index.html", `<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=${BASE}"><title>SaintsHelp</title><a href="${BASE}">SaintsHelp</a>`);
write("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.txt\n`);
for (const b of books) b.pages.forEach((_, k) => paths.push(`read/${b.slug}/${k + 1}/`));
write("sitemap.txt", paths.map((p) => `${SITE}/${p}`).join("\n") + "\n");
console.log(`${books.length} books, ${total} passages, ${books.reduce((a, b) => a + b.pages.length, 0)} reader pages, ${all.filter((t) => t.passages.length).length} themes, ${Object.keys(days).length} days → ${path.relative(ROOT, OUT)}/`);
