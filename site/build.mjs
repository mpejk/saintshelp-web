// node site/build.mjs  →  dist/ : the whole site as plain files. No server, no keys, no dependencies.
// The English edition is at the top, the Croatian one, with its own books and search data, in hr/ (see editions.mjs).
// BASE=/some-path/ builds for a sub-folder (GitHub Pages without the custom domain); SITE is the full public address, that folder included.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { ROOT } from "./passages.mjs";
import { library, SHELVES, sectionRef, verses, passageText, signatures } from "./library.mjs";
import { situations, keys } from "./situations.mjs";
import { buildPostings, letters } from "./postings.mjs";
import { buildExact } from "./exact.mjs";
import { shell, esc, T, attr, setLang } from "./html.mjs";
import { EDITIONS } from "./editions.mjs";
import { icons } from "./icons.mjs";
import { verseSpan } from "./src/bible.js";
import { engine } from "./engine.mjs";

const BASE = (process.env.BASE || "/").replace(/\/*$/, "/");
const SITE = (process.env.SITE || "https://www.saintshelp.com").replace(/\/+$/, "");
const OUT = path.join(ROOT, process.env.OUT || "dist");
const read = (f, enc = "utf8") => fs.readFileSync(path.join(ROOT, f), enc);
const write = (f, s) => { const p = path.join(OUT, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const hash = (...x) => { const h = crypto.createHash("sha256"); x.forEach((y) => h.update(y)); return h.digest("hex").slice(0, 10); };
const REPO = "https://github.com/mpejk/saintshelp-web";

fs.rmSync(OUT, { recursive: true, force: true });
// ---- the words a misspelled question is compared with, for both editions ----
const LISTS = { hr: read("site/words/hr.txt"), en: read("site/words/en.txt") }, WORDS = "w" + hash(LISTS.hr, LISTS.en); for (const l in LISTS) write(`m/${WORDS}/${l}.txt`, LISTS[l]);
const THEMES = JSON.parse(read("site/themes.json"));
// The last verse of every chapter, by the Douay Bible, which is complete. Both Bibles here follow the Vulgate, so a verse the Croatian scan has lost can be told from one that never was.
// The Douay counts Psalm 113 from 1 again at "Not to us, O Lord"; the Vulgate, and with it bible.js, goes on with 9.
// The Douay has two psalms in two parts, each counted from 1: Psalm 9 (21 verses, then 18) and Psalm 113 (8, then 18). The second part goes on counting here, so that 9,22 is found.
const counted = (s) => { const first = s.path[0] === "Psalms" && { 9: 21, 113: 8 }[+s.path[1].replace(/\D+/g, "")]; let last = 0, add = 0; return s.passages.map((p) => (verses(p) || []).map((v) => { if (first && v === 1 && last === first) add = first; last = v; return v + add; })); };
const runs = (l) => l.reduce((r, v) => { const z = r.at(-1); if (z && v === z[1] + 1) z[1] = v; else r.push([v, v]); return r; }, []).map(([a, z]) => (z > a ? `${a}-${z}` : a)).join(",");
const verseEnds = () => { const o = {}; for (const b of library("en").books) if (b.shelf === "scripture") for (const s of b.sections) (o[s.path[0]] ||= [0])[+s.path[1].replace(/\D+/g, "")] = Math.max(...counted(s).flat()); return o; };
// ---- search data, one set for each edition ----
function load(E) {
  const { books, total } = library(E.lang), bySlug = new Map(books.map((b) => [b.slug, b]));
  const search = JSON.parse(read(E.data + "/search.json"));
  if (search.total !== total) throw new Error(`${E.data}/ holds ${search.total} passages but the library has ${total}. Run pipeline/refresh${E.dir && "_hr"}.sh.`);
  const vec = read(E.data + "/vectors.bin", null), prior = read(E.data + "/prior.bin", null), known = read(E.data + "/situations.bin", null), list = situations(E.lang), model = read(E.data + "/model.bin", null), vocab = read(E.data + "/vocab.txt", null);
  const texts = books.flatMap((b) => b.sections.flatMap((s) => s.passages.map(passageText))), shards = buildPostings(texts, E.lang), marks = E.lang === "hr" ? letters(texts) : "", bible = { names: {}, last: structuredClone(verseEnds()) };
  const themes = structuredClone(THEMES), all = themes.groups.flatMap((g) => g.themes);
  setLang(E.lang);
  const meta = {
    ...search, ...signatures(E.lang), bytes: model.length + vec.length, lang: E.lang, words: WORDS,
    books: books.map((b) => ({ slug: b.slug, title: b.title, author: b.author, cred: credit(b), shelf: b.shelf, ...(b.shelf === "scripture" && { short: b.short }), o: b.o, c: b.count, pages: b.pages.map((p) => p[0].passages[0].n) })),
    themes: Object.fromEntries(all.map((t) => [t.id, T(t.en, t.hr)])),
  };
  for (const b of books) if (b.shelf === "scripture") b.pages.forEach((pg, k) => pg.forEach((x) => { const [name, ch] = x.s.path, n = +ch.replace(/\D+/g, ""), bk = b.books?.[name] || name; if (bk !== name) bible.names[bk] = name; if ((bible[bk] ||= [])[n]) return;
    const l = counted(x.s), end = Math.max(...l.flat()); if (!(bible.last[bk][n] >= end)) bible.last[bk][n] = end;
    bible[bk][n] = [`${b.slug}/${k + 1}/#s${x.i}`, b.o + x.s.passages[0].n, l.map(runs)]; }));
  const metaJson = JSON.stringify(meta), bibleJson = JSON.stringify(bible), d = dayData(E, bySlug), daysJson = JSON.stringify(d);
  if (keys(list).join() !== JSON.parse(read(E.data + "/situations.json")).keys.join()) throw new Error(`Run ${E.dir && "EDITION=hr "}node site/situations.mjs`);
  const listJson = JSON.stringify(list.map(({ n, say, theme, other }) => ({ n, say, theme, other })));
  const v = { data: hash(known, listJson, metaJson, bibleJson, daysJson, marks, vec, prior, read("site/src/exact.js"), read("site/exact.mjs"), ...shards), model: hash(model, vocab) };
  write(`d/${v.data}/meta.json`, metaJson); write(`d/${v.data}/bible.json`, bibleJson); write(`d/${v.data}/days.json`, daysJson);
  write(`d/${v.data}/situations.bin`, known); write(`d/${v.data}/situations.json`, listJson);
  if (marks) write(`d/${v.data}/letters.txt`, marks);
  write(`d/${v.data}/vectors.bin`, vec); write(`d/${v.data}/prior.bin`, prior);
  shards.forEach((s, i) => write(`d/${v.data}/w/${i}.bin`, s)); buildExact(texts).forEach((s, i) => write(`d/${v.data}/x/${i}.bin`, s));
  write(`m/${v.model}/model.bin`, model); write(`m/${v.model}/vocab.txt`, vocab);
  return { E, books, total, bySlug, themes, all, prior, v, days: Object.keys(d.days).length };
}
function unnamed(b) { return /^(revised|from the)|not named|nije naveden/.test(b.translator); }                  // not a name: no "tr." in front
function creditPlain(b) { return [b.translator && (unnamed(b) ? "" : T("tr.", "prev.") + " ") + b.translator, b.edition].filter(Boolean).join(", "); }
function credit(b) { return esc(creditPlain(b)); }

// ---- the saying for each day of the year ----
// The name under a saying is ours, not the book's: the saint is called as people call him today. (library/hr/days.txt has the usual Croatian names.)
const NAMED = { "Ven. Louis de Granada": "Ven. Louis of Granada", "Bl. Albert the Great": "St. Albert the Great", "Ven. John Tauler": "John Tauler", "Bl. John Tauler": "John Tauler", "St. Mechtildis": "St. Mechtilde", "Ven. Bartholomew of Martyrs": "St. Bartholomew of the Martyrs", "Bl. Bartholomew of Martyrs": "St. Bartholomew of the Martyrs" };
// where a saying stands in its book: the passage that holds it, or the one it begins in
function placeOf(b, words, n) {
  if (n === undefined) { const all = b.sections.flatMap((s) => s.passages), begins = words.split(" ").slice(0, 5).join(" "); n = (all.find((p) => passageText(p).includes(words)) || all.find((p) => passageText(p).includes(begins)))?.n; if (n === undefined) throw new Error(`no passage of ${b.slug} begins: ${words}`); }
  const k = b.pages.findIndex((pg) => pg.some((x) => x.passages.some((p) => p.n === n))); return `${b.slug}/${k + 1}/#p${n}`;
}
function dayData(E, bySlug) {
  const days = {}, feasts = Object.fromEntries(read("site/calendar.txt").split("\n").filter((l) => /^\d/.test(l)).map((l) => { const [k, en, hr] = l.split("|"); return [k.split("-").map(Number).join("-"), T(en, hr)]; }));
  if (E.days) {                                                                 // month-day|saying|who said it; the first line names the book
    const [slug, ...lines] = read(E.days).trim().split("\n"), b = bySlug.get(slug), text = b.sections.flatMap((s) => s.passages.map(passageText)).join(" ");
    for (const l of lines) { const [k, t, who, note] = l.split("|"); if (!text.includes(t)) throw new Error(`the saying for ${k} is not in ${slug}: ${t}`); days[k] = [t, who, note || "", placeOf(b, t)]; }
    return { days, feasts, book: [slug, b.title] };
  }
  const b = bySlug.get("hammer-thoughts-saints"), MONTHS = "January February March April May June July August September October November December".split(" ");
  for (const s of b.sections) {
    const [m, d] = s.path.at(-1).split(" "), t = s.passages.map(passageText).join(" "), x = t.match(/^(.*?)\s*[—–-]+\s*([^—]+?)\.?$/s);
    if (!x || !MONTHS.includes(m)) continue;
    const small = (w) => w.toLowerCase().replace(/(^|[\s.\-])([a-zà-ÿ])/g, (_, a, c) => a + c.toUpperCase()).replace(/\b(Of|The|De|And|Da|Du)\b/g, (y) => y.toLowerCase()).replace(/^the /, "The ");
    days[`${MONTHS.indexOf(m) + 1}-${+d}`] = [x[1].replace(/^([A-Z]{2,})\b/, (w) => w[0] + w.slice(1).toLowerCase()), NAMED[small(x[2])] || small(x[2]), "", placeOf(b, null, s.passages[0].n)];
  }
  return { days, feasts, book: [b.slug, b.title] };
}

const EDS = Object.values(EDITIONS).map(load);
// The page of a subject shows what the search finds for it. Nothing is chosen beforehand.
for (const { E, all } of EDS) { const e = engine(E.lang); for (const t of all) t.passages = (await e.search(E.lang === "hr" ? t.hr : t.q, { exact: true, always: true })).ids.slice(0, 9).map((id) => { const b = e.bookOf(id); return [b.slug, id - b.o]; }); }
const jsFiles = fs.readdirSync(path.join(ROOT, "site/src"));
// The data belongs in the site version too: pages name its folder, so pages kept for offline use must change with it.
const SITEV = hash(BASE, ...EDS.flatMap((x) => [x.v.data, x.v.model]), ...["build.mjs", "html.mjs", "icons.mjs", "editions.mjs", "themes.json", "about.html", ...jsFiles.map((f) => "src/" + f)].map((f) => read("site/" + f)));
for (const x of EDS) x.v.site = SITEV;
for (const x of EDS) for (const b of x.books) if (EDS.some((y) => y !== x && y.bySlug.has(b.slug))) throw new Error(`${b.slug} is in both editions`);

// ---- static files ----
const ACTIONS = {}, scripts = [...jsFiles.filter((f) => f.endsWith(".js") && f !== "sw.js"), "parts.js"];
const fill = (s) => s.replaceAll("__BASE__", BASE).replaceAll("__SITE__", SITEV).replaceAll("__NOW__", EDS.flatMap((x) => [`d/${x.v.data}/`, `m/${x.v.model}/`]).concat(`m/${WORDS}/`).join(" ")).replaceAll("__SCRIPTS__", scripts.join(" "));
// Scripts name each other with the version, so a browser never mixes files of two releases.
const versioned = (s) => s.replace(/(\bfrom |\bimport |\bimport\(|\bnew URL\()"(\.\/[\w-]+\.js)"/g, `$1"$2?${SITEV}"`);
for (const f of jsFiles) write(f.endsWith(".css") || f === "sw.js" ? f : "js/" + f, versioned(fill(read("site/src/" + f))));
fs.cpSync(path.join(ROOT, "site/static"), OUT, { recursive: true });
for (const [f, start, lang, description] of [["manifest.webmanifest", BASE, "en", "The counsel of the saints, in their own words."], ["manifest-hr.webmanifest", BASE + "hr/", "hr", "Savjet svetaca, njihovim riječima."]]) write(f, JSON.stringify({
  name: "SaintsHelp", short_name: "SaintsHelp", description, lang, id: start, start_url: start, scope: BASE, display: "standalone",
  background_color: "#fdfcf8", theme_color: "#fdfcf8",
  icons: [{ src: BASE + "icon-192.png", sizes: "192x192", type: "image/png" }, { src: BASE + "icon-512.png", sizes: "512x512", type: "image/png" }, { src: BASE + "icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
}));
write(".nojekyll", "");

const paths = [], nice = (s) => esc(s).replace(/\\n/g, "<br>");
for (const x of EDS) edition(x, EDS.find((y) => y !== x));
function edition({ E, books, total, bySlug, themes, all, prior, v }, OTHER) {
setLang(E.lang);
const HOME = BASE + E.dir, HR = E.lang === "hr";
// twin: the same page of the other edition, or the nearest one
const page = (p, o) => { const f = E.dir + p; if (!o.hidden) paths.push(f); write(f + "index.html", shell({ base: BASE, home: HOME, site: SITE, v, path: f, twin: OTHER.E.dir + p, ...o })); };
const twinOf = (b) => OTHER.books.find((y) => (HR ? y.slug === b.twin : y.twin === b.slug));      // the same work in the other language

// ---- passages as HTML ----
const verseMark = (h) => h.replace(/^(?:\[\d+\] ?)+/, (m) => m.replace(/\[(\d+)\] ?/g, "<sup>$1</sup>"));
const number = (h) => h.replace(/^(\d{1,3}(?:\.| Q\.)) /, '<span class="no">$1</span> ');      // the edition's own paragraph numbers, set quietly
function passageHtml(b, p) { return p.parts.map((x) => `<p>${b.shelf === "scripture" ? verseMark(nice(x.text)) : number(nice(x.text))}</p>`).join(""); }
const pageOf = (b, n) => { let k = b.pages.findIndex((pg) => pg[0].passages[0].n > n); return k < 0 ? b.pages.length : k; };
function find(slug, n) { const b = bySlug.get(slug); for (const s of b.sections) for (const p of s.passages) if (p.n === n) return { b, s, p }; throw new Error(`${slug} has no passage ${n}`); }
function reference(b, s, p) { const r = sectionRef(b, s), x = b.shelf === "scripture" && verses(p); return x ? `${r}${HR ? ", " : ":"}${verseSpan(x, HR)}` : r; }

const button = (k, en, hr) => `<button type="button" data-act="${k}">${icons[k === "save" ? "save" : k]}${k === "save" ? `<span class="off">${T(en, hr)}</span><span class="on">${T("Saved", "Spremljeno")}</span>` : T(en, hr)}</button>`, save = button("save", "Save", "Spremi"), share = button("share", "Share", "Podijeli");
const actions = `<div class="acts">${save}${share}</div>`, allActions = `<div class="acts">${save}${button("copy", "Copy", "Kopiraj")}${share}</div>`;      // a passage in the list; one picked in the reader
ACTIONS[E.lang] = actions;
// A letter or note by someone else is signed with that name; the book it stands in keeps its author.
const titleOf = (b, s) => (s.by && s.by !== b.author ? `${b.title} (${b.author})` : b.title);
function card(slug, n) {
  const { b, s, p } = find(slug, n), url = `${HOME}read/${slug}/${pageOf(b, n)}/#p${n}`, ref = reference(b, s, p);
  return `<article class="quote" data-b="${slug}" data-p="${n}"><blockquote>${passageHtml(b, p)}</blockquote>
<p class="src"><b>${esc(b.shelf === "scripture" ? ref : s.by || b.author)}</b>${b.shelf === "scripture" ? "" : ` <cite>${esc(titleOf(b, s))}</cite>`}<span class="ref">${b.shelf === "scripture" ? esc(b.short) : esc(ref)}</span><span class="cred">${credit(b)}</span></p>${p.note ? `\n<p class="remark">${esc(p.note)}</p>` : ""}
<div class="row"><a class="more" href="${url}">${T("Read in the book", "Čitaj u knjizi")}</a>${p.re ? `<a class="more re" href="${HOME}read/${slug}/${pageOf(b, p.re)}/#p${p.re}">${T("The answer", "Odgovor")}</a>` : ""}${actions}</div></article>`;
}

// ---- reader ----
// An objection is stated to be answered: it says so wherever it is shown, and the answer is one step away.
for (const b of books) b.sections.forEach((s, i) => {
  const mark = (p, to) => { p.note ||= T("An objection, which the writer answers further on.", "Prigovor na koji pisac dalje odgovara."); p.re = to.n; };
  if (s.path.at(-1) === "Objections") { const a = b.sections.slice(i + 1, i + 3).find((x) => /answer$/.test(x.path.at(-1)) && x.path.at(-2) === s.path.at(-2)); if (a) s.passages.forEach((p) => mark(p, a.passages[0])); }
  if (b.slug === "obrana-u-borbi-proti-modernom-bezvjerstvu") { const k = s.passages.findIndex((p) => p.parts.some((x) => /^(O|Odg|Odgov)[.:,]? /.test(x.text))); for (const p of s.passages.slice(0, Math.max(0, k))) mark(p, s.passages[k]); }
});
for (const b of books) {
  b.pages.forEach((pg, k) => {
    let last = [];
    const html = pg.map((x) => {
      const h = x.s.path; let i = 0; while (i < h.length - 1 && h[i] === last[i]) i++;
      const heads = h.slice(i).map((t, j) => { const lv = i + j === 0 && h.length > 1 ? 2 : 3; return `<h${lv}>${esc(t)}${x.first ? "" : ` <small>${T("continued", "nastavak")}</small>`}</h${lv}>`; }).join("");
      last = h;
      const paras = new Map();
      for (const p of x.passages) p.parts.forEach((q, j) => { if (!paras.has(q.par)) paras.set(q.par, ""); const t = nice(q.text); paras.set(q.par, paras.get(q.par) + `<span data-p="${p.n}"${j ? "" : ` id="p${p.n}" tabindex="0"${p.note ? ` data-note="${esc(p.note)}"` : ""}${p.re ? ` data-re="${p.re}"` : ""}`}>${b.shelf === "scripture" ? verseMark(t) : number(t)}</span>`); });
      return `<section data-h="${esc(sectionRef(b, x.s))}"${x.s.by ? ` data-by="${esc(x.s.by)}" data-in="${esc(titleOf(b, x.s))}"` : ""} id="s${x.i}${x.first ? "" : "-" + (k + 1)}">${heads}${[...paras.values()].map((t) => `<p>${t}</p>`).join("\n")}</section>`;
    }).join("\n");
    const nav = `<nav class="turn">${k ? `<a rel="prev" href="${HOME}read/${b.slug}/${k}/">${T("Previous page", "Prethodna stranica")}</a>` : "<span></span>"}<span>${k + 1} / ${b.pages.length}</span>${k + 1 < b.pages.length ? `<a rel="next" href="${HOME}read/${b.slug}/${k + 2}/">${T("Next page", "Sljedeća stranica")}</a>` : "<span></span>"}</nav>`;
    page(`read/${b.slug}/${k + 1}/`, {
      title: `${pg[0].s.path.join(", ").slice(0, 90)} – ${b.title}`, desc: T(`${b.title} by ${b.author}, page ${k + 1} of ${b.pages.length}. Full text, free to read.`, `${b.title}, ${b.author}, stranica ${k + 1} od ${b.pages.length}. Cijeli tekst, besplatno.`), page: "library", cls: "read", script: "reader", hidden: true, exact: false, twin: OTHER.E.dir + (twinOf(b) ? `library/${twinOf(b).slug}/` : "library/"),
      body: `<h1 class="vh">${esc(b.title)}</h1><div class="bar"><a href="${HOME}library/${b.slug}/"><b>${esc(b.title)}</b> <span>${esc(b.author)}</span></a><div class="size"><button type="button" data-size="-1" ${attr("aria-label", "Smaller text", "Manja slova")}>A</button><button type="button" data-size="1" ${attr("aria-label", "Larger text", "Veća slova")}>A</button></div></div>
<article class="text" data-cred="${credit(b)}" data-b="${b.slug}"${b.shelf === "scripture" ? ` data-bible="${esc(b.short)}"` : ""} data-page="${k + 1}" data-pages="${b.pages.length}">${html}</article>${nav}
<div class="pick" hidden><p></p>${allActions}<button type="button" class="x" ${attr("aria-label", "Close", "Zatvori")}>${icons.close}</button></div>`,
    });
  });
}

// ---- library ----
const n0 = (n) => n.toLocaleString(HR ? "hr-HR" : "en-US"), many = (n) => (HR && n % 10 > 1 && n % 10 < 5 && !(n % 100 > 11 && n % 100 < 15) ? "knjige" : "knjiga");
// Said beside the title when a book is not whole here; its page says what is missing.
const PART = { "nepotpuna snimka": "sveti-antun-padovanski nasljeduj-hrista tri-knjige-o-teznji-za-savrsenstvom zivot-i-nauka-isusa-krista-2 ziva-ruzica vrt-bogoljubnosti zvoncec-nebeski koledar-svetaca osvajac-istoka-sv-franjo-ksaver blazeni-marko-krizevcanin srce-marijino", "dio knjige": "pjesme-svete-terezije kisa-ruza-svete-terezije istine-vikovicne sveta-prica-o-solunskoj-braci" };
const part = (b) => { const l = Object.keys(PART).find((k) => PART[k].split(" ").includes(b.slug)); return l ? ` <small class="part">${l}</small>` : ""; };
// Other names people look for a book or a writer by. The title stays as the edition has it.
const ALSO = HR ? { "Sveto pismo": "Biblija Sveti", "Toma Kempenac": "Kempis Kempenski", "Sv. Franjo Saleški": "Sales", "Sv. Terezija od Djeteta Isusa": "Mala Terezija iz Lisieuxa Lisieux", "Sv. Terezija Avilska": "Velika Terezija od Isusa", "Sv. Alfonz Marija Liguori": "Alfons", "Sv. Ljudevit Marija Grignon Montfortski": "Montfort Louis", "O. Alfonz Rodriguez D. I.": "Alfons Rodrigues", "Josip Deharbe": "Joseph", "Lorenzo Scupoli": "Lovro Skupoli", "Franjo Spirago": "Franz", "Georges Bertrin": "Lourdes", "nasljeduj-hrista": "Naslijeduj Krista Nasljedovanje Krista", "duhovni-boj": "Duhovna borba", "filotea": "Filoteja", "sveto-pismo-evandjelja-stadler": "Novi zavjet evanđelje evanđelja Matej Marko Luka Ivan", "sveto-pismo-stari-zavjet-skaric": "Stari zavjet psalmi", "sveto-pismo-poslanice-skaric": "Novi zavjet poslanice Pavao Otkrivenje Apokalipsa", "prava-poboznost": "Prava pobožnost prema Mariji", "miomirisni-cvjetici": "Cvjetići svetog Franje", "povijest-jedne-duse": "Autobiografija", "sveti-ciril-i-metod-bartolini": "Ćiril", "sv-ciril-i-metod-tkalcic": "Ćiril" }
  : { "Sacred Scripture": "Holy Bible", "Thomas à Kempis": "Kempis", "St. Thérèse of Lisieux": "Little Flower", "St. Teresa of Avila": "Teresa of Jesus", "St. Alphonsus Liguori": "Alphonsus de Liguori", "douay-rheims-bible": "Bible Old Testament New Testament Gospel Gospels Psalms Vulgate" };
const names = (a, bs) => [a, ALSO[a], ...bs.flatMap((b) => [b.title, b.translator, ALSO[b.slug]])].filter(Boolean).join(" ").toLowerCase();
const shelfHtml = SHELVES.map(([id, en, hr]) => {
  const list = books.filter((b) => b.shelf === id); if (!list.length) return "";
  const authors = new Map(); for (const b of list) { if (!authors.has(b.author)) authors.set(b.author, []); authors.get(b.author).push(b); }
  return `<section class="shelf" id="${id}"><h2>${T(en, hr)}</h2><dl>${[...authors].map(([a, bs]) => `<div data-find="${esc(names(a, bs))}"><dt>${esc(a)}<small>${esc(bs[0].dates || "")}</small></dt><dd>${bs.map((b) => `<a href="${HOME}library/${b.slug}/">${esc(b.title)}${part(b)}</a>`).join("")}</dd></div>`).join("")}</dl></section>`;
}).join("");
const FIRST = E.first.map((k) => bySlug.get(k)).filter(Boolean);
const first = `<section class="shelf first"><h2>${T("Books to begin with", "Knjige za početak")}</h2><ul>${FIRST.map((b) => `<li><a href="${HOME}library/${b.slug}/">${esc(b.title)}<small>${esc(b.author)}</small></a></li>`).join("")}</ul></section>`;
const totalWords = books.reduce((a, b) => a + b.words, 0);
page("library/", {
  title: T("Library – SaintsHelp", "Knjižnica – SaintsHelp"), page: "library", script: "library",
  desc: T(`${books.length} books by and about the saints, free to read.`, `${books.length} ${many(books.length)} svetaca i o svecima, besplatno.`),
  body: `<h1>${T("The library", "Knjižnica")}</h1><p class="lead">${T(`${books.length} books, ${Math.round(totalWords / 1e5) / 10} million words. All of them were printed before 1930 and are in the public domain in the United States.`, `${books.length} ${many(books.length)}, ${n0(Math.round(totalWords / 1e5) / 10)} milijuna riječi. Sve su tiskane na hrvatskom do 1945.`)}</p>
<p id="resume" hidden></p>
<label class="field"><span class="vh">${T("Find a book or author", "Pronađi knjigu ili autora")}</span><input id="find" type="search" autocomplete="off" ${attr("placeholder", "Find a book or author", "Pronađi knjigu ili autora")}></label>
<div role="status"><p id="none" hidden>${T("No book or author by that name.", "Nema knjige ni autora s tim imenom.")}</p></div>
<nav class="jump">${SHELVES.filter(([id]) => books.some((b) => b.shelf === id)).map(([id, en, hr]) => `<a href="#${id}">${T(en, hr)}</a>`).join("")}</nav>${first}${shelfHtml}`,
});
const gaps = new Set(books.filter((b) => b.sections.some((x) => x.passages.some((p) => passageText(p).includes("[…]")))).map((b) => b.slug));
const rough = new Set(JSON.parse(read(E.data + "/search.json")).rough || []);      // scans in which about half the passages hold a doubtful word (pack_vectors.py)
for (const b of books) {
  const groups = []; const seen = new Set();
  b.pages.forEach((pg, k) => pg.forEach((x) => {
    if (seen.has(x.i)) return; seen.add(x.i); if (x.i && b.sections[x.i - 1].path.join() === x.s.path.join()) return;      // the same chapter in another voice
    const href = `${HOME}read/${b.slug}/${k + 1}/#s${x.i}`, [top, ...rest] = x.s.path;
    let g = groups.at(-1); if (!g || g.top !== top) groups.push((g = { top, items: [] }));
    g.items.push({ href, t: rest.join(", ") });
  }));
  const grouped = groups.some((g) => g.items.length > 1);
  const toc = !grouped ? `<ol class="toc">${groups.map((g) => `<li><a href="${g.items[0].href}">${esc(g.top)}</a></li>`).join("")}</ol>`
    : groups.map((g) => g.items.length === 1 ? `<p class="one"><a href="${g.items[0].href}">${esc([g.top, g.items[0].t].filter(Boolean).join(", "))}</a></p>`
      : `<details${groups.length === 1 ? " open" : ""}><summary>${esc(g.top)}</summary><ol class="toc${b.shelf === "scripture" ? " nums" : ""}">${g.items.map((i) => `<li><a href="${i.href}">${esc(b.shelf === "scripture" ? i.t.replace(/\D+/g, "") : i.t || g.top)}</a></li>`).join("")}</ol></details>`).join("");
  page(`library/${b.slug}/`, {
    title: `${b.title} – ${b.author}`, desc: T(`Read ${b.title} by ${b.author} in full, or search inside it.`, `${b.title}, ${b.author}: cijeli tekst i pretraživanje.`), page: "library", script: "library", exact: !!twinOf(b), twin: OTHER.E.dir + (twinOf(b) ? `library/${twinOf(b).slug}/` : "library/"),
    body: `<p class="crumb"><a href="${HOME}library/">${T("Library", "Knjižnica")}</a></p><h1>${esc(b.title)}</h1>
<p class="lead">${part(b) ? part(b).trim() + "<br>" : ""}<b>${esc(b.author)}</b>${b.dates ? ` <span>(${esc(b.dates)})</span>` : ""}${b.about ? `<br><span>${esc(b.about.replace(/\.$/, ""))}.</span>` : ""}</p>
<p class="go"><a class="btn" id="start" href="${HOME}read/${b.slug}/1/">${T("Start reading", "Počni čitati")}</a></p>
<form class="inside" method="dialog" data-in="${b.slug}"><label><span class="vh">${T("Search inside this book", "Traži u ovoj knjizi")}</span><input type="search" autocomplete="off" required ${attr("placeholder", "Search inside this book", "Traži u ovoj knjizi")}></label><button>${T("Search", "Traži")}</button></form>
${b.source.scan ? `<p class="note">${T(`This text was read by a computer from a <a href="${esc(b.source.url)}">scan of the printed book</a>, ${rough.has(b.slug) ? "and the scan is a poor one: many words are misread" : "so a few words may be misread"}. Compare with the page before you quote it in print.${gaps.has(b.slug) ? " The sign […] means that part of the text is missing in the digital copy." : ""} Footnotes, indexes and advertisements of the printed book are not always carried over.`, `Ovaj je tekst računalo pročitalo sa <a href="${esc(b.source.url)}">snimke tiskane knjige</a>, ${rough.has(b.slug) ? "a snimka je loša: mnoge su riječi krivo pročitane" : "pa je poneka riječ možda krivo pročitana"}. Prije objavljivanja navoda usporedite ga sa stranicom.${gaps.has(b.slug) ? " Oznaka […] znači da dio teksta nedostaje u digitalnom prijepisu." : ""} Bilješke ispod teksta, kazala i oglasi iz tiskane knjige nisu uvijek preneseni.`)}</p>` : ""}
<h2>${T("Contents", "Sadržaj")}</h2>${toc}
<h2>${T("This edition", "Ovo izdanje")}</h2><dl class="facts">${b.translator ? `<dt>${T("Translation", "Prijevod")}</dt><dd>${esc(b.translator)}</dd>` : ""}<dt>${T("Published", "Objavljeno")}</dt><dd>${esc(b.edition)}</dd>${b.written ? `<dt>${T("Written", "Napisano")}</dt><dd>${esc(b.written)}</dd>` : ""}<dt>${T("Text from", "Tekst iz")}</dt><dd><a href="${esc(b.source.url)}">${esc(b.source.name)}</a></dd><dt>${T("Length", "Duljina")}</dt><dd>${n0(b.words)} ${T("words", "riječi")}</dd></dl>`,
  });
}

// ---- themes ----
for (const g of themes.groups) for (const t of g.themes) {
  const near = g.themes.filter((x) => x !== t && x.passages.length);
  if (!t.passages.length) continue;
  page(`themes/${t.id}/`, {
    title: T(`${t.en} – from Scripture and Catholic writers`, `${t.hr} – iz Svetoga pisma i katoličkih pisaca`), desc: T(`Passages on ${t.en.toLowerCase()} from Scripture and the saints, each with its source.`, `${t.hr}: odlomci iz Svetoga pisma i svetaca, svaki sa svojim izvorom.`), page: "themes",
    body: `<h1 class="orn">${T(t.en, t.hr)}</h1><div class="quotes">${t.passages.slice(0, 3).map(([s, n]) => card(s, n)).join("\n")}</div>
${t.passages.length > 3 ? `<details class="rest"><summary>${T(`${t.passages.length - 3} more`, `Još ${t.passages.length - 3}`)}</summary>${t.passages.slice(3).map(([s, n]) => card(s, n)).join("\n")}</details>` : ""}
<p class="go c"><a href="${HOME}#q=${encodeURIComponent(HR ? t.hr : t.q)}">${T("Search the whole library for this", "Traži ovo u cijeloj knjižnici")}</a></p>
<nav class="near"><h2>${T(g.en, g.hr)}</h2>${near.map((x) => `<a href="${HOME}themes/${x.id}/">${T(x.en, x.hr)}</a>`).join("")}</nav>`,
  });
}
const index = `<div class="index">${themes.groups.map((g) => `<section><h3>${T(g.en, g.hr)}</h3><ul>${g.themes.filter((t) => t.passages.length).map((t) => `<li><a href="${HOME}themes/${t.id}/">${T(t.en, t.hr)}</a></li>`).join("")}</ul></section>`).join("")}</div>`;
const START = ["how-to-pray", "confession", "temptation", "patience", "children", "grief"].map((id) => all.find((t) => t.id === id)).filter((t) => t?.passages.length);
const start = `<ul class="start">${START.map((t) => `<li><a href="${HOME}themes/${t.id}/">${T(t.en, t.hr)}</a></li>`).join("")}</ul><p class="all"><a href="${HOME}themes/">${T(`All ${all.filter((t) => t.passages.length).length} subjects`, `Sve teme (${all.filter((t) => t.passages.length).length})`)}</a></p>`;
page("themes/", {
  title: T("Subjects – SaintsHelp", "Teme – SaintsHelp"), desc: T("Passages from Scripture and Catholic writers, by subject.", "Odlomci iz Svetoga pisma i katoličkih pisaca, po temama."), page: "themes",
  body: `<h1>${T("Subjects", "Teme")}</h1><p class="lead">${T("What the search finds on each in the books.", "Što pretraga o svakoj nalazi u knjigama.")}</p>${index}`,
});

const [eb, ename, ech, ev, etext] = E.epigraph, epi = bySlug.get(eb).sections.find((s) => s.path[0] === ename && s.path[1].replace(/\D+/g, "") === String(ech))?.passages.flatMap((p) => p.parts.map((y) => y.text)).find((t) => t.startsWith(`[${ev}] `));
if (!epi?.includes(etext)) throw new Error("the epigraph on the home page is not in the Bible text");
// ---- home, saved, about, 404 ----
const shelves = SHELVES.filter(([id]) => books.some((b) => b.shelf === id));
const scope = `<select id="in" ${attr("aria-label", "Where to search", "Gdje tražiti")}><option value="">${T("All books", "Sve knjige")}</option><optgroup label="${T("Shelves", "Police")}">${shelves.map(([id, en, hr]) => `<option value="${id}">${T(en, hr)}</option>`).join("")}</optgroup>${shelves.map(([id, en, hr]) => `<optgroup label="${T(en, hr)}">${books.filter((b) => b.shelf === id).map((b) => `<option value="${b.slug}">${esc(b.shelf === "scripture" ? b.title : `${b.author}: ${b.title}`)}</option>`).join("")}</optgroup>`).join("")}</select>`;
page("", {
  title: T("SaintsHelp – the counsel of the saints, in their own words", "SaintsHelp – savjet svetaca, njihovim riječima"), page: "search", cls: "home", script: "home",
  desc: T(`Ask in your own words and read what Scripture and the saints wrote, word for word, with the source. ${books.length} books, free.`, `Pitajte svojim riječima i pročitajte što su napisali Sveto pismo i sveci, od riječi do riječi, s izvorom. ${books.length} ${many(books.length)} na hrvatskom, besplatno.`),
  body: `<div class="ask"><svg class="mark" viewBox="0 0 64 64" aria-hidden="true"><use href="${BASE}emblem.svg#full"/></svg><h1>${T("The counsel of the saints, in their own words", "Savjet svetaca, njihovim riječima")}</h1>
<p class="epi"><span>${esc(etext)}</span> <cite>${esc(`${ename} ${ech}${T(":", ", ")}${ev}`)}</cite></p>
<form id="ask" method="dialog" role="search"><label for="q" class="vh">${T("Your question", "Vaše pitanje")}</label><textarea id="q" rows="1" maxlength="300" enterkeyhint="go" autocomplete="off" required ${attr("placeholder", "Ask a question", "Postavite pitanje")}></textarea><button type="button" id="wipe" hidden ${attr("aria-label", "Clear the question", "Obriši upisano")}>${icons.close}</button><button>${T("Ask", "Pitaj")}</button>
<div class="where"><span>${T("Look in", "Traži u")}</span>${scope}<label class="words"><input type="checkbox" id="words"> ${T("Exact words", "Točne riječi")}</label></div></form></div>
<div id="results" hidden></div>
<div id="front">
<section class="before" id="before" hidden></section>
<p id="resume" hidden></p>
<section class="begin"><h2>${T("Or choose a subject", "Ili odaberite temu")}</h2>${start}</section>
<section class="today" id="today" hidden><h2></h2><p class="feast"></p><blockquote></blockquote><p class="src"></p>
<p class="missal"><a href="https://mpejk.github.io/tlm-kalendar/" target="_blank" rel="noopener">${T("Calendar of the Traditional Latin Mass, in Latin and Croatian", "Kalendar tradicionalne latinske mise, na latinskom i hrvatskom")}</a></p></section></div>`,
});
page("saved/", {
  title: T("Notebook – SaintsHelp", "Bilježnica – SaintsHelp"), desc: T("Your questions and saved passages, in this browser.", "Vaša pitanja i spremljeni odlomci, u ovom pregledniku."), page: "saved", script: "saved", hidden: true,
  body: `<h1>${T("Notebook", "Bilježnica")}</h1><p class="lead">${T("Your questions with the passages they found, and the passages you saved. Kept in this browser only.", "Vaša pitanja s odlomcima koje ste dobili i odlomci koje ste spremili. Čuva se samo u ovom pregledniku.")}</p>
<div class="tabs" role="tablist"><button type="button" role="tab" id="tab-asked" aria-controls="asked">${T("Questions", "Pitanja")} <small></small></button><button type="button" role="tab" id="tab-kept" aria-controls="kept">${T("Saved passages", "Spremljeni odlomci")} <small></small></button></div>
<section id="asked" role="tabpanel" aria-labelledby="tab-asked"><div id="questions"></div><p class="empty" hidden>${T(`No questions yet. <a href="${HOME}">Ask one</a>, and it will be kept here with its first three passages.`, `Još nema pitanja. <a href="${HOME}">Postavite prvo</a> i ostat će zapisano ovdje, s prva tri odlomka.`)}</p></section>
<section id="kept" role="tabpanel" aria-labelledby="tab-kept" hidden><div id="saved" class="quotes"></div><p class="empty" hidden>${T("Nothing saved yet. Tap Save under any passage to keep it here.", "Još nema spremljenih odlomaka. Dodirnite Spremi ispod odlomka da ga sačuvate ovdje.")}</p></section>
<p class="go tools"><button type="button" class="btn quiet" id="export">${T("Download as a text file", "Preuzmi kao tekstnu datoteku")}</button><button type="button" class="link" id="clear">${T("Delete the questions in English", "Obriši pitanja na hrvatskom")}</button><button type="button" class="link" id="clear-all">${T("Delete the questions in both languages", "Obriši pitanja na oba jezika")}</button></p>
<p class="keep"><label><input type="checkbox" id="keep" checked> ${T("Write my questions down in this browser", "Zapisuj moja pitanja u ovom pregledniku")}</label><small id="kept-off" hidden>${T("New questions are not written down. Those already in the list stay until you delete them.", "Nova se pitanja ne zapisuju. Ona koja su već na popisu ostaju dok ih ne obrišete.")}</small></p>`,
});
const counts = SHELVES.map(([id, en, hr]) => `<li>${T(en, hr)}: ${books.filter((b) => b.shelf === id).length}</li>`).join("");
page("about/", {
  title: T("How SaintsHelp works", "Kako SaintsHelp radi"), desc: T("How the search works, where the texts come from, and how to check a quotation.", "Kako radi pretraživanje, odakle su tekstovi i kako provjeriti citat."), page: "about",
  body: eval("`" + read("site/about.html") + "`"),
});
if (!HR) fs.copyFileSync(path.join(OUT, "about/index.html"), path.join(OUT, "about.html"));
if (!HR) write("404.html", shell({ base: BASE, home: BASE, site: SITE, v, path: "", title: "Page not found – SaintsHelp", desc: "", page: "", head: '<meta name="robots" content="noindex">', body: `<h1>This page does not exist.</h1><p class="lead">The address may have changed when the site was rebuilt.<br><span lang="hr">Ova stranica ne postoji. Adresa se možda promijenila.</span></p><p class="go"><a class="btn" href="${BASE}">Go to the search</a> <a class="btn quiet" lang="hr" href="${BASE}hr/">Na hrvatski</a></p>` }));
}
write("js/parts.js", `export const icons = ${JSON.stringify(ACTIONS)}[document.documentElement.lang], bin = ${JSON.stringify(icons.bin)}, WORDS = ${JSON.stringify(WORDS)};\n`);
for (const old of ["login", "app", "app/ask", "app/books", "admin"]) write(old + "/index.html", `<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=${BASE}"><title>SaintsHelp</title><a href="${BASE}">SaintsHelp</a>`);
for (const { E, books } of EDS) for (const b of books) b.pages.forEach((_, k) => paths.push(`${E.dir}read/${b.slug}/${k + 1}/`));
write("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.txt\n`);
write("sitemap.txt", paths.map((p) => `${SITE}/${p}`).join("\n") + "\n");
for (const x of EDS) console.log(`${x.E.lang}: ${x.books.length} books, ${x.total} passages, ${x.books.reduce((a, b) => a + b.pages.length, 0)} reader pages, ${x.all.filter((t) => t.passages.length).length} themes, ${x.days} days`);
console.log(`→ ${path.relative(ROOT, OUT)}/`);
