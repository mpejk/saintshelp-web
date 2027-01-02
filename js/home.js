import { $, $$, BASE, DATA, MODEL, ROOT, HR, LANG, T, home, esc, describe, asked, markSaved, resume, renew, carry, carried, plainClick, OFFLINE } from "./app.js?b99b4096da";
import { icons, bin } from "./parts.js?b99b4096da";
import { bibleRef, lookUp, verseSpan } from "./bible.js?b99b4096da";
import { topics, crisis } from "./topics.js?b99b4096da";

const form = $("#ask"), q = $("#q"), where = $("#in"), results = $("#results"), front = $("#front");
const literal = $("#words"), wipe = $("#wipe"), grow = () => {
  wipe.hidden = !q.value; q.style.height = "auto";
  form.classList.toggle("long", !!q.value && (form.classList.contains("long") || q.scrollHeight > 80));      // from the second line on, the question has the whole width
  q.style.height = q.scrollHeight + 2 + "px";
};
const front_title = document.title, other = $("#lang"), OTHER = other.hreflang;
let meta, worker, id = 0, shown = [], touched = false, progress = 0, pending = null;
let open = false, last = null;                               // a question without its final answer yet; the list on the screen
// The question as it was sent: what stands in the box may already be the draft of the next one. entry: what the browser keeps with this step of its history, for Back and for loading again.
// The question is never in the address: an address goes to the server, into other sites' logs and into the list of visited pages.
let now = null, entry = null;
const FOUND = `${T("Passages found", "Pronađeni odlomci")} – SaintsHelp`;

const get = (u, cache = "default", tries = 3) => fetch(u, { cache }).then((r) => { if (!r.ok) throw Object.assign(new Error(r.status), { gone: r.status === 404 }); return r; })
  .catch((e) => { if (e.gone || tries < 2 || navigator.onLine === false) throw e; return new Promise((r) => setTimeout(r, 700 * (4 - tries))).then(() => get(u, cache, tries - 1)); });      // a dropped connection is tried again
const json = (u) => get(u).then((r) => r.json());
const ready = () => (ready.p ||= json(DATA + "meta.json").then((m) => {
  meta = m; progress = 0; const w = (worker = new Worker(new URL("./worker.js?b99b4096da", import.meta.url), { type: "module" }));
  worker.postMessage({ type: "init", meta: { ...m, books: m.books.map(({ slug, author, title, shelf, o, c }) => ({ slug, author, title, shelf, o, c })) }, urls: { data: DATA, model: MODEL, words: Object.fromEntries(["hr", "en"].map((l) => [l, `${ROOT}m/${m.words}/${l}.txt`])), bytes: m.bytes, themes: Object.keys(m.themes).map((t) => `${BASE}themes/${t}/`), keep: OFFLINE && !navigator.connection?.saveData } });
  w.onmessage = onMessage; w.onerror = () => { w.terminate(); if (w !== worker) return; ready.p = null; if (open) fail(); };      // the next search starts a new one
}).catch((e) => { ready.p = null; throw e; }));

// ---- reading a passage out of the book's own page: results and reader can never differ ----
const pages = new Map();
const parse = (u, cache) => get(u, cache).then((r) => r.text()).then((t) => new DOMParser().parseFromString(t, "text/html"));
const same = (d) => d.documentElement.dataset.d === document.documentElement.dataset.d;      // passage numbers only agree within one release
const doc = (u) => { if (!pages.has(u)) pages.set(u, parse(u).then((d) => (same(d) ? d : parse(u, "reload"))).then((d) => { if (!same(d)) throw Object.assign(new Error("other release"), { gone: true }); return d; }).catch((e) => { pages.delete(u); throw e; })); return pages.get(u); };
async function passage(gid) {
  let lo = 0, hi = meta.books.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (meta.books[m].o <= gid) lo = m; else hi = m - 1; }
  const b = meta.books[lo], n = gid - b.o; let k = b.pages.findIndex((x) => x > n); if (k < 0) k = b.pages.length;
  const u = `${BASE}read/${b.slug}/${k}/`, parts = $$(`[data-p="${n}"]`, await doc(u)); if (!parts.length) throw new Error("missing passage");
  const re = +parts[0].dataset.re || 0, on = (x) => { const j = b.pages.findIndex((y) => y > x); return j < 0 ? b.pages.length : j; }; const { h, by, in: within } = parts[0].closest("section").dataset, note = parts[0].dataset.note, bible = b.shelf === "scripture", vs = parts.map((e) => $("sup", e)?.textContent).filter(Boolean);
  const ref = bible ? h + (vs.length ? `${HR ? ", " : ":"}${verseSpan(vs, HR)}` : "") : h, cred = b.cred;
  return `<article class="quote" data-b="${b.slug}" data-p="${n}"><blockquote>${parts.map((e) => `<p>${e.innerHTML}</p>`).join("")}</blockquote>
<p class="src"><b>${esc(bible ? ref : by || b.author)}</b>${bible ? "" : ` <cite>${esc(within || b.title)}</cite>`}<span class="ref">${esc(bible ? b.short : h)}</span><span class="cred">${cred}</span></p>${note ? `\n<p class="remark">${esc(note)}</p>` : ""}
<div class="row"><a class="more" href="${u}#p${n}">${T("Read in the book", "Čitaj u knjizi")}</a>${re ? `<a class="more re" href="${BASE}read/${b.slug}/${on(re)}/#p${re}">${T("The answer", "Odgovor")}</a>` : ""}${icons}</div></article>`;
}

// ---- the notebook ----
let closed = false, given = [], said = "", read = "", proper = "", say = "";        // proper: the question written properly; say: the language it is written in; read: as it was understood, when a word was typed wrong; said: the line that tells so
// A question and its first three passages are written down on this device.
function note() {
  if (closed || !now?.keep || !last || !given.length) return;
  const x = { q: now.q, lang: LANG, in: now.in, where: now.where, at: Date.now(), a: given, ...(now.exact === "words" && { as: "words" }), ...(proper && { t: proper }), ...(say && { say }) };
  if (note.done === now.k && asked.has(x)) return; if (!note.fresh && asked.has(x)) return;      // coming back to a list is not asking again
  note.done = now.k; asked.add(x);
}
function before() {
  const same = (a, b) => asked.title(a) === asked.title(b), all = asked.mine(), l = all.filter((x) => (all.find((y) => same(y, x) && y.lang === LANG) || all.find((y) => same(y, x))) === x).slice(0, 3), box = $("#before"); box.hidden = !l.length; if (!l.length) return;
  box.innerHTML = `<h2>${T("Your last questions", "Vaša posljednja pitanja")}</h2><ul>${l.map((x) => `<li><a href="${BASE}saved/#q${x.at}">${esc(asked.title(x))}</a><button type="button" class="bin" data-del="${x.at}" aria-label="${esc(`${T("Delete the question", "Obriši pitanje")}: ${asked.title(x)}`)}">${bin}</button></li>`).join("")}</ul><p class="all"><a href="${BASE}saved/#asked">${T("All your questions", "Sva vaša pitanja")}</a></p>`;
}
$("#before").addEventListener("click", (e) => {
  const b = e.target.closest("[data-del]"); if (!b) return; const i = $$(".bin", $("#before")).indexOf(b), x = asked.all().find((y) => y.at === +b.dataset.del); if (!x) return before();
  asked.drop((y) => asked.own(y) && asked.title(y) === asked.title(x), before);       // also when it was asked in the books of the other language 
  const l = $$(".bin", $("#before")); (l[Math.min(i, l.length - 1)] || q).focus({ preventScroll: true });
});
// The books of the other language are one tap away.
// foreign: the question itself was in the other language, so this is said in it
const elsewhere = (foreign) => `${foreign ? T("Ove su knjige na engleskom.", "These books are in Croatian.") + " " : ""}<a href="${home(OTHER)}" hreflang="${OTHER}">${foreign ? T("Potraži u hrvatskim knjigama", "Look in the English books") : T("Look in the Croatian books", "Potraži u engleskim knjigama")}</a>`;

// ---- searching ----
const status = (h) => { $("#status").innerHTML = [said, h].filter(Boolean).join(" "); };
// push: "push" a new step in the history, "replace" this one, or nothing when the step is already there. back: the list this step had. from: the visitor comes from the books of the other language.
async function search(text, scope, { push = "", back = null, exact = "", from = false } = {}) {      // exact: "typed": do not correct the words; "words": only passages in which they stand just so
  text = text.trim(); if (!text) return;
  const no = crisis(text); if (push === "push") keep();      // judged before anything is written down
  clearTimeout(keep.t); last = null; said = ""; read = ""; proper = ""; say = ""; open = true; given = []; note.fresh = !back; closed = !!no;
  const k = push ? Date.now() : history.state?.k || Date.now(), ask = { q: text, ...(scope && { in: scope }), ...(exact && { as: exact }), ...(from && { from: 1 }) };
  if (push) history[push + "State"]((entry = no ? { k, none: 1 } : { k, ask }), "", BASE); else entry = history.state;
  history.scrollRestoration = "manual";
  q.value = text; where.value = scope; literal.checked = exact === "words"; grow(); q.blur();
  now = no ? null : { k, q: text, in: scope, where: scope && where.selectedOptions[0].textContent, exact, from, keep: asked.on() };
  document.body.classList.add("asked"); front.hidden = true; results.hidden = false; shown = []; touched = false; pending = null;
  results.innerHTML = `<p id="status" class="status" role="status" tabindex="-1"></p><div id="direct"></div><p id="also" class="also"></p><div class="quotes" id="list"></div><p class="go" id="more" hidden><button type="button" class="btn quiet">${T("Three more", "Još tri")}</button></p><p id="end" class="also end"></p>`;
  const mine = ++id; if (no) return none();
  status(T("Searching…", "Tražim…")); $("#status").focus({ preventScroll: true }); document.title = FOUND;
  try {
    await ready(); if (mine !== id) return;
    const words = exact === "words", ref = !words && bibleRef(text, LANG); if (ref?.bad) return wrong(ref);
    const b = ref && (await json(DATA + "bible.json").catch(() => null)); if (mine !== id) return;
    if (b && (await bible(ref, b, back))) return;
    if (back) { if (back.stage !== "full") waiting(1); await show(back, back.n, back.y); if (mine !== id || (last && back.stage === "full")) return; if (last) touched = true; await ready(); }
    worker.postMessage({ type: words ? "exact" : "search", id: mine, q: text, scope, hint: !!from, exact: !!exact });
  } catch (e) { if (mine === id) fail(e.gone); }
}
// "Iv 3,0", "Iv 3,16-14": there is no such place
async function wrong(ref) {
  const mine = id, b = await json(DATA + "bible.json").catch(() => null), x = b?.[ref.book]?.[ref.chapter], at = `${b?.names[ref.book] || ref.book} ${ref.chapter}`; if (mine !== id) return;
  open = false; status(`<b>${T(...ref.bad)}</b>`); if (x) $("#direct").innerHTML = `<p class="go bible"><a class="btn" href="${BASE}read/${x[0]}">${T("Open", "Otvori")}: ${esc(at)}</a></p>`;
}
// "Iv 3,16": the place itself is shown. Nothing is corrected and nothing similar is looked for.
async function bible(ref, b, back) {
  const r = lookUp(b, ref); if (!r) return false; const mine = id, name = b.names[ref.book] || ref.book, at = (c, v) => `${name} ${c}${v ? (HR ? "," : ":") + v : ""}`;
  const other = ref.other && lookUp(b, { book: ref.book, refs: [ref.other] }), say = r.say.map((s) => ({
    chapter: T(`${name} has no chapter ${s.c}. The last one is ${s.end}.`, `${name}: poglavlje ${s.c} ne postoji. Posljednje je ${s.end}.`), lost: T(`${at(s.c)} is missing from this copy of the book.`, `${at(s.c)}: to poglavlje nedostaje u ovom prijepisu.`),
    verse: T(`${at(s.c, s.v)} does not exist. The chapter ends with verse ${s.end}.`, `${at(s.c, s.v)} ne postoji. Poglavlje završava retkom ${s.end}.`), gone: s.v && T(`${at(s.c, [].concat(s.v).join(", "))}: this copy has no verse of that number. Its text may stand under the number beside it.`, `${at(s.c, [].concat(s.v).join("."))}: u ovom prijepisu nema retka s tim brojem. Njegov tekst može stajati pod susjednim brojem.`),
  })[s.kind]);
  const btn = ([c, u], quiet) => `<a class="btn${quiet ? " quiet" : ""}" href="${BASE}read/${u}">${T("Open", "Otvori")}: ${esc(at(c))}</a>`;
  if (r.ids.length) await show({ ids: r.ids, stage: "full", bible: 1 }, back?.n || 3, back?.y ?? null); else { last = null; $("#list").innerHTML = ""; $("#more").hidden = true; }
  if (mine !== id) return true; open = false;
  const cards = $$("#list .quote"); if (cards.length <= r.marks.length) cards.forEach((c, i) => { const s = $$("blockquote sup", c), hit = s.filter((_, k) => r.marks[i]?.includes(k)); if (hit.length < s.length) hit.forEach((x) => x.parentElement.classList.add("hit")); });
  if (say.length) status(`<b>${esc(say.join(" "))}</b>`);
  $("#direct").innerHTML = r.open.length || other?.open.length ? `<p class="go bible">${r.open.map((x) => btn(x)).join(" ")}${ref.note ? `<small>${T(...ref.note)}</small>` : ""}${other?.open.length ? `<small>${T("If you meant the number the Vulgate gives it:", "Ako ste mislili na broj po Vulgati:")} <a href="${BASE}read/${other.open[0][1]}">${esc(at(other.open[0][0]))}</a></small>` : ""}</p>` : "";
  return true;
}
// the page of the subject the question is about, by the words of the language it is written in
const subjects = (l) => { $("#also").innerHTML = l.length ? `${T("Subject:", "Tema:")} ${l.map((t) => `<a href="${BASE}themes/${t}/">${esc(meta.themes[t])}</a>`).join(" ")}` : ""; };
// a question about suicide or violence (crisis() in topics.js): no passages, only this
function none() { open = false; last = null; now = null; shown = []; document.title = front_title; $("#list").innerHTML = $("#also").innerHTML = ""; $("#more").hidden = true; status(`<b>${T("There is no answer to this question.", "Nema odgovora na ovo pitanje.")}</b>`); }
const repeat = (o) => now && search(now.q, now.in, { exact: now.exact, from: now.from, ...(o?.push ? o : {}) });
async function fail(gone) {
  const mine = id; if (results.hidden || (gone && (await renew())) || mine !== id) return;
  open = false; if (last?.stage === "full") return;
  if (last) note();
  if (last) return status(T("These are matches by wording. The deeper search could not be loaded; check your connection and search again.", "Ovo su pogoci po riječima. Dublje pretraživanje nije se učitalo; provjerite vezu i pokušajte ponovno."));
  status(`${T("The library could not be loaded. Check your connection.", "Knjižnica se nije mogla učitati. Provjerite vezu.")} <button type="button" class="link" id="again">${T("Try again", "Pokušaj ponovno")}</button>`); $("#again")?.addEventListener("click", repeat);
}
function onMessage({ data: m }) {
  if (m.type === "progress") { progress = m.f; const b = $("#status progress"); if (b) b.value = m.f; return; }
  if (m.id !== id) return;
  if (m.type === "failed") return fail(m.gone);
  if (m.type === "none") { closed = true; history.replaceState((entry = { k: entry?.k || Date.now(), none: 1 }), ""); return none(); }      // the same question, misspelled: what was written down of it is taken out again
  if (m.type !== "results") return;
  proper = m.title || ""; say = m.say || ""; understood(m.read, m.maybe);
  if (m.stage === "words") { if (m.ids.length && !last) show(m); waiting(m.ids.length); return; }
  open = false;
  if (touched && last) { note(); pending = m; status(`<button type="button" class="link" id="better">${T("Closer passages were found. Show them", "Pronađeni su bliži odlomci. Prikaži ih")}</button>`); $("#better").onclick = () => { show(pending); pending = null; scrollTo({ top: 0 }); }; return; }
  show(m);
}
// "Searched for: …" with a way back to the question as it was typed
function understood(text, maybe) {
  read = text || ""; said = read ? `<span class="read">${T("Searched for", "Traženo je")} <b>${esc(proper || read)}</b>${/[?!.]$/.test(proper || read) ? "" : "."} <button type="button" class="link" id="typed">${T("Search without the correction", "Traži bez ispravka")}</button></span>` : "";
  if (maybe?.length) said += `<span class="read">${T("Did you mean", "Jeste li mislili")} ${maybe.map((q) => `<button type="button" class="link meant">${esc(q)}</button>`).join(T(" or ", " ili "))}${/[?!.]$/.test(maybe.at(-1)) ? "" : "?"}</span>`;
}
const waiting = (n) => status(`${T("Searching the books…", "Pretražujem knjige…")} <progress max="1" value="${progress}"></progress>${progress < 1 ? `<small>${T("Only the first search takes this long.", "Samo prvo pretraživanje traje ovoliko.")}</small>` : ""}`);

// The list and the place in it are kept with the history entry, so Back from a book returns to exactly the same view.
function keep() { clearTimeout(keep.t); if (last && entry?.ask && !results.hidden) try { history.replaceState((entry = { k: entry.k, ask: entry.ask, ...last, y: scrollY }), ""); } catch { /* Safari allows 100 in 30 seconds */ } }

// "Exact words": how many places there are
const places = (x) => (!x ? "" : x.kind === "phrase" ? T(`<b>${x.hits}</b> ${x.hits === 1 ? "place" : "places"} in ${x.all} ${x.all === 1 ? "passage" : "passages"}, in the order of the books.`, `Broj mjesta: <b>${x.hits}</b>, broj odlomaka: ${x.all}. Redom po knjigama.`) : T(`The words stand nowhere side by side in this order. Passages that hold them all: <b>${x.all}</b>.`, `Te riječi nigdje ne stoje jedna do druge ovim redom. Broj odlomaka u kojima su sve: <b>${x.all}</b>.`));

// The question names someone (people.js): whose words these are, when they are not that person's own, and where the own words can be found
function whose(m) {
  const w = m.who; if (!w || w.kind === "own" || w.kind === "life") return ""; const n = `<b>${esc(w.name)}</b>`;
  if (w.to) { const both = `<b>${esc(w.name)} → ${esc(w.to)}</b>`; return w.kind === "letters" ? `${both}: ${T("from the letters of the one to the other.", "iz pisama jedne osobe drugoj.")}` : `${both}: ${T("these books hold no such letter.", "takvog pisma nema u ovim knjigama.")}${w.kind === "none" ? "" : ` ${T("These are other words of the writer.", "Ovo su druge riječi pisca.")}`}${elsewhereLink(w)}`; }
  const lib = T("the English library", "hrvatskoj knjižnici"), what = { about: T("These passages are from books about this person.", "Ovi su odlomci iz knjiga o toj osobi."), named: T("These passages by others only mention this person.", "Ovo su odlomci drugih pisaca koji tu osobu spominju ili navode."), none: "" }[w.kind];
  if (w.kind === "some") return `${T(`${n}: ${lib} has only a few pages by this person. They stand here with passages by others that mention the name.`, `${n}: hrvatska knjižnica ima tek nekoliko stranica te osobe, pa su ovdje i odlomci drugih pisaca koji je spominju.`)}${elsewhereLink(w)}`;
  return `${T(`${n}: ${lib} has no writings by this person.`, `${n}: u ${lib} nema vlastitih djela te osobe.`)} ${what}${elsewhereLink(w)}`;
}
const elsewhereLink = (w) => (w.other ? ` <a href="${home(OTHER)}" hreflang="${OTHER}">${T("Own words can be found in the Croatian books", "Vlastite riječi ima u engleskim knjigama")}</a>.` : "");

async function show(m, count = 3, y = null) {
  const mine = id; say ||= m.say || ""; if ((m.read || m.maybe?.length) && !said) { proper ||= m.title || ""; understood(m.read, m.maybe); } if (!now.in && !m.bible && !m.exact) subjects(topics(m.read || now.q, m.say || LANG)); shown = m.ids = m.exact ? m.ids : m.ids.slice(0, 12); const list = $("#list");
  if (!m.ids.length) {
    last = null; list.innerHTML = ""; $("#more").hidden = true; if (m.exact) return status(`<b>${T("These words stand in none of the books chosen.", "Ove riječi ne stoje ni u jednoj od odabranih knjiga.")}</b>`); if (m.who?.kind === "none") return status(whose(m));
    return status(`<b>${T("No passage here answers that well enough.", "Nijedan odlomak ne odgovara dovoljno dobro.")}</b> ${now.in ? `<button type="button" class="link" id="wide">${T("Search all books", "Traži u svim knjigama")}</button>` : T(`Try it in other words, or <a href="${BASE}themes/">choose a subject</a>.`, `Pokušajte drugim riječima ili <a href="${BASE}themes/">odaberite temu</a>.`)} ${HR || m.foreign ? elsewhere(m.foreign) : ""}`), $("#wide")?.addEventListener("click", () => search(now.q, "", { push: "push", exact: now.exact, from: now.from }));
  }
  let n = 0, first = true, lost = false, gone = false;
  const add = async (k) => {
    const h = [];                                            // without a connection only pages read before can be shown: go on to the next passage
    while (h.length < k && n < m.ids.length) {
      const ids = m.ids.slice(n, n + k - h.length); n += ids.length;
      h.push(...(await Promise.all(ids.map((g) => passage(g).catch((e) => { lost = true; gone ||= !!e.gone; return ""; })))).filter(Boolean));
      if (mine !== id || shown !== m.ids) return false;
    }
    if (gone && (await renew())) return false;
    if (first && !h.length) { fail(); return false; }
    if (first) list.innerHTML = ""; first = false; list.insertAdjacentHTML("beforeend", h.join("")); markSaved(list); $("#more").hidden = n >= shown.length;
    if (!last || last.ids !== m.ids) given = $$(".quote", list).slice(0, 3).map(describe);
    last = { d: DATA, stage: m.stage, ids: m.ids, bible: m.bible, exact: m.exact, foreign: m.foreign, who: m.who, far: m.far, read: m.read, maybe: m.maybe, title: m.title, say: m.say, n }; keep(); if (m.stage === "full" && !lost) note();
    if (lost && m.stage === "full") status(T("Some passages could not be loaded. Check your connection.", "Neki se odlomci nisu mogli učitati. Provjerite vezu."));
    return true;
  };
  if (!(await add(count))) return;
  if (m.stage === "full" && !lost) status([places(m.exact), whose(m), m.far ? T("Nothing here answers this directly. These passages come closest.", "Ništa ovdje ne odgovara izravno na to. Ovi su odlomci najbliži.") : "", m.foreign && !m.who?.other ? elsewhere(true) : ""].filter(Boolean).join(" "));
  if (HR && !m.foreign && n >= m.ids.length) $("#end").innerHTML = elsewhere();
  if (y !== null) { list.offsetHeight; await document.fonts?.ready; if (mine === id && shown === m.ids) scrollTo({ top: y, behavior: "instant" }); }      // measured in the real letters
  if (m.exact) $("#more button").textContent = T("Nine more", "Još devet");
  $("#more button").onclick = () => { touched = true; add(m.exact ? 9 : 3).then(() => { if (HR && last && last.n >= last.ids.length) $("#end").innerHTML = elsewhere(); }); };
}
results.addEventListener("click", (e) => { if (e.target.closest("#typed")) return void repeat({ push: "push", exact: "typed" }); const meant = e.target.closest(".meant"); if (meant) return void search(meant.textContent, now.in, { push: "push", exact: "typed", from: now.from }); if (e.target.closest("a")) keep(); if (e.target.closest(".quote")) touched = true; });
addEventListener("scroll", () => { if (scrollY > 260) touched = true; clearTimeout(keep.t); keep.t = setTimeout(keep, 250); }, { passive: true });

form.addEventListener("submit", (e) => { e.preventDefault(); search(q.value, where.value, { push: "push", exact: literal.checked ? "words" : "" }); scrollTo({ top: 0 }); });
q.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : $("button", form).click(); } });
q.addEventListener("input", grow);
wipe.addEventListener("click", () => { q.value = ""; grow(); q.focus(); });
where.addEventListener("change", () => { if (now && q.value.trim() === now.q) search(now.q, where.value, { push: "push", exact: now.exact, from: now.from }); });
literal.addEventListener("change", () => { if (now && q.value.trim() === now.q) search(now.q, now.in, { push: "push", exact: literal.checked ? "words" : "", from: now.from }); });      // a draft waits for "Ask"
// The same question in the books of the other language: it goes along in the memory of this tab.
document.addEventListener("click", (e) => { const a = e.target.closest("a[hreflang]"); if (a && now && !results.hidden && plainClick(e)) carry({ q: now.q, from: LANG }); });
// Start preparing as soon as someone begins to type, unless they asked their browser to save data.
q.addEventListener("focus", () => { ready().then(() => { if (!navigator.connection?.saveData) worker.postMessage({ type: "warm" }); }).catch(() => {}); }, { once: true });

// A question brought from another page: from a book's own search or the other language (carried), a subject (#q=…), the notebook (#ask and the time it was asked), or an old link (?q=…).
// What stands behind # is not sent to the server; the address is cleaned at once in every case.
function brought() {
  const s = new URLSearchParams(location.search), h = location.hash, c = carried(), n = h.match(/^#ask(\d+)$/), x = n ? asked.all().find((y) => y.at === +n[1]) : /^#q=/.test(h) ? Object.fromEntries(new URLSearchParams(h.slice(1))) : s.has("q") ? { ...Object.fromEntries(s) } : c;
  if (n || /^#q=/.test(h) || s.has("q") || s.has("in")) history.replaceState(null, "", BASE); return x;
}
const scoped = (s) => (s && [...where.options].some((o) => o.value === s) ? s : "");
function route() {
  const s = history.state; if (s?.ask) return void search(s.ask.q, scoped(s.ask.in), { back: s.d === DATA ? s : null, exact: s.ask.as || "", from: !!s.ask.from });
  id++; entry = s; now = null; last = null; open = false; closed = false; history.scrollRestoration = "auto"; document.title = front_title; before(); document.body.classList.remove("asked"); results.hidden = true; front.hidden = false; q.value = ""; where.value = ""; grow();
}
addEventListener("popstate", () => {
  const s = history.state; if (!s) return history.replaceState(entry, "");      // "Skip to content" only changes the #part
  if (s.k !== entry?.k) route(); else keep();
});
{
  const x = brought(); if (x?.q?.trim()) search(x.q, scoped(x.in), { push: "replace", exact: x.as || "", from: !!x.from });
  else { if (!history.state?.k) history.replaceState({ k: 1 }, ""); route(); if (x?.in) where.value = scoped(x.in); }
}

asked.tidy(before);
if (OFFLINE) navigator.serviceWorker.addEventListener("message", (e) => { if (e.data === "renewed" && results.hidden && !q.value) location.reload(); });      // the front page of an older release is on the screen

// ---- the saying for today ----
resume($("#resume"));
// a day without a saying of its own keeps the one before it
json(DATA + "days.json").then(({ days, feasts, book }) => {
  const d = new Date(), on = (n) => { const t = new Date(d); t.setDate(t.getDate() - n); return days[`${t.getMonth() + 1}-${t.getDate()}`]; }, back = Array.from({ length: 60 }, (_, n) => n).find(on), box = $("#today"); if (back === undefined) return; const x = on(back), from = new Date(d); from.setDate(from.getDate() - back);
  $("blockquote", box).textContent = x[0]; $(".src", box).innerHTML = `<b>${esc(x[1])}</b>${x[2] ? `<span class="remark">${esc(x[2])}</span>` : ""}<span class="cred">${T("in", "u knjizi")} <a href="${BASE}read/${x[3]}">${esc(book[1])}</a>${back ? `, ${T("for", "za")} ${from.toLocaleDateString(HR ? "hr" : "en-GB", { day: "numeric", month: "long" })}` : ""}</span>`;
  const y = d.getFullYear(), leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0), day = d.getMonth() === 1 && leap && d.getDate() > 23 ? d.getDate() - 1 : d.getDate(), feast = d.getMonth() === 1 && leap && d.getDate() === 24 ? null : feasts[`${d.getMonth() + 1}-${day}`];      // in a leap year St. Matthias is kept on the 25th
  if (feast) $(".feast", box).textContent = feast;
  $("h2", box).textContent = d.toLocaleDateString(HR ? "hr" : "en-GB", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, (c) => c.toUpperCase()); box.hidden = false;
}).catch((e) => { if (e.gone) renew(); });
