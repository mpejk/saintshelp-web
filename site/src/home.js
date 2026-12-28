import { $, $$, BASE, DATA, MODEL, T, L, hr, esc, markSaved, resume, store } from "./app.js";
import { icons } from "./parts.js";
import { bibleRef } from "./bible.js";

const form = $("#ask"), q = $("#q"), where = $("#in"), results = $("#results"), front = $("#front");
const grow = () => { q.style.height = "auto"; q.style.height = q.scrollHeight + 2 + "px"; };
let meta, worker, id = 0, shown = [], touched = false, progress = 0, pending = null;

const json = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
const ready = () => (ready.p ||= json(DATA + "meta.json").then((m) => {
  meta = m; worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
  worker.postMessage({ type: "init", meta: { ...m, books: m.books.map(({ slug, author, title, shelf, o, c }) => ({ slug, author, title, shelf, o, c })) }, urls: { data: DATA, model: MODEL, bytes: m.bytes } });
  worker.onmessage = onMessage; worker.onerror = () => fail();
}).catch((e) => { ready.p = null; throw e; }));

// ---- reading a passage out of the book's own page: results and reader can never differ ----
const pages = new Map();
const doc = (u) => { if (!pages.has(u)) pages.set(u, fetch(u).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); }).then((t) => new DOMParser().parseFromString(t, "text/html")).catch((e) => { pages.delete(u); throw e; })); return pages.get(u); };
async function passage(gid) {
  let lo = 0, hi = meta.books.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (meta.books[m].o <= gid) lo = m; else hi = m - 1; }
  const b = meta.books[lo], n = gid - b.o; let k = b.pages.findIndex((x) => x > n); if (k < 0) k = b.pages.length;
  const u = `${BASE}read/${b.slug}/${k}/`, parts = $$(`[data-p="${n}"]`, await doc(u)); if (!parts.length) throw new Error("missing passage");
  const h = parts[0].closest("section").dataset.h, bible = b.shelf === "scripture", vs = parts.map((e) => $("sup", e)?.textContent).filter(Boolean);
  const ref = bible ? h + (vs.length ? `:${vs[0]}${vs.length > 1 ? "–" + vs.at(-1) : ""}` : "") : h, cred = [b.translator && `${T("tr.", "prev.")} ${esc(b.translator)}`, esc(b.edition)].filter(Boolean).join(", ");
  return `<article class="quote" data-b="${b.slug}" data-p="${n}"><blockquote lang="en">${parts.map((e) => `<p>${e.innerHTML}</p>`).join("")}</blockquote>
<p class="src"><b>${esc(bible ? ref : b.author)}</b>${bible ? "" : ` <cite>${esc(b.title)}</cite>`}<span class="ref">${bible ? "Douay-Rheims" : esc(h)}</span><span class="cred">${cred}</span></p>
<div class="row"><a class="more" href="${u}#p${n}">${T("Read in the book", "Čitaj u knjizi")}</a>${icons}</div></article>`;
}

// ---- searching ----
const status = (h) => { $("#status").innerHTML = h; };
async function search(text, scope, push) {
  text = text.trim(); if (!text) return;
  if (push) history.pushState({}, "", `${BASE}?${new URLSearchParams({ q: text, ...(scope && { in: scope }) })}`);
  q.value = text; where.value = scope; grow(); q.blur();
  document.body.classList.add("asked"); front.hidden = true; results.hidden = false; shown = []; touched = false; pending = null;
  results.innerHTML = `<p id="status" class="status"></p><div id="direct"></div><div class="quotes" id="list"></div><p class="go" id="more" hidden><button type="button" class="btn quiet">${T("More passages", "Još odlomaka")}</button></p>`;
  status(T("Searching…", "Tražim…"));
  const mine = ++id;
  try {
    await ready(); if (mine !== id) return;
    const ref = bibleRef(text);
    if (ref) json(DATA + "bible.json").then((b) => { const pg = b[ref.book]?.[ref.chapter]; if (pg && mine === id) $("#direct").innerHTML = `<p class="go"><a class="btn" href="${BASE}read/douay-rheims-bible/${pg}">${T("Open", "Otvori")} ${esc(ref.book)} ${ref.chapter}</a>${ref.note ? `<small>${T(...ref.note)}</small>` : ""}</p>`; }).catch(() => {});
    worker.postMessage({ type: "search", id: mine, q: text, scope, hint: hr() });
  } catch { if (mine === id) fail(); }
}
function fail() {
  if (results.hidden) return;
  if (shown.length) return status(T("These are matches by wording. The deeper search could not be loaded; check your connection and search again.", "Ovo su pogoci po riječima. Dublje pretraživanje nije se učitalo; provjerite vezu i pokušajte ponovno."));
  status(T("The library could not be loaded. Check your connection and search again.", "Knjižnica se nije mogla učitati. Provjerite vezu i pokušajte ponovno."));
}
function onMessage({ data: m }) {
  if (m.type === "progress") { progress = m.f; const b = $("#status progress"); if (b) b.value = m.f; return; }
  if (m.id !== id) return;
  if (m.type === "failed") return fail();
  if (m.type !== "results") return;
  if (m.stage === "words") { if (m.ids.length) show(m); waiting(m.ids.length); return; }
  if (touched && shown.length) { pending = m; status(`<button type="button" class="link" id="better">${T("Better matches are ready. Show them", "Spremni su bolji pogoci. Prikaži ih")}</button>`); $("#better").onclick = () => { show(pending); pending = null; scrollTo({ top: 0 }); }; return; }
  show(m);
}
const waiting = (n) => status(`${n ? T("First matches by wording. Reading more closely…", "Prvi pogoci po riječima. Čitam pažljivije…") : T("Reading more closely…", "Čitam pažljivije…")} <progress max="1" value="${progress}"></progress><small>${T("The first search prepares your device; later ones are quick.", "Prvo pretraživanje priprema uređaj; sljedeća su brza.")}</small>`);

async function show(m) {
  const mine = id; shown = m.ids; const list = $("#list");
  if (!m.ids.length) {
    list.innerHTML = ""; $("#more").hidden = true;
    return status(`<b>${T("No passage here answers that well enough.", "Nijedan odlomak ne odgovara dovoljno dobro.")}</b> ${where.value ? `<button type="button" class="link" id="wide">${T("Search all books", "Traži u svim knjigama")}</button>` : T("Try it in other words, or begin from a theme.", "Pokušajte drugim riječima ili krenite od neke teme.") + ` <a href="${BASE}themes/">${T("Themes", "Teme")}</a>`}`), $("#wide")?.addEventListener("click", () => search(q.value, "", true));
  }
  let n = 0;
  const add = async (k) => {
    const ids = shown.slice(n, n + k); n += k; const h = await Promise.all(ids.map((g) => passage(g).catch(() => "")));
    if (mine !== id || shown !== m.ids) return false;
    if (!h.join("")) { fail(); return false; }
    if (n === k) list.innerHTML = ""; list.insertAdjacentHTML("beforeend", h.join("")); markSaved(list); $("#more").hidden = n >= shown.length; return true;
  };
  if (!(await add(5))) return;
  if (m.stage === "full") status(m.hr ? T("Searched in English for", "Traženo na engleskom") + `: <i lang="en">${esc(m.text)}</i>. ${T("The books are in English.", "Knjige su na engleskom.")}` : "");
  $("#more button").onclick = () => { touched = true; add(5); };
}
results.addEventListener("click", (e) => { if (e.target.closest(".quote")) touched = true; });
addEventListener("scroll", () => { if (scrollY > 260) touched = true; }, { passive: true });

form.addEventListener("submit", (e) => { e.preventDefault(); search(q.value, where.value, true); scrollTo({ top: 0 }); });
q.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
q.addEventListener("input", grow);
where.addEventListener("change", () => { if (!results.hidden && q.value.trim()) search(q.value, where.value, true); });
// Start preparing as soon as someone begins to type, unless they asked their browser to save data.
q.addEventListener("focus", () => { ready().then(() => { if (!navigator.connection?.saveData) worker.postMessage({ type: "warm" }); }).catch(() => {}); }, { once: true });

function route() {
  const p = new URLSearchParams(location.search), t = p.get("q"), scope = p.get("in") || "";
  if (t) search(t, [...where.options].some((o) => o.value === scope) ? scope : "", false);
  else { id++; document.body.classList.remove("asked"); results.hidden = true; front.hidden = false; q.value = ""; where.value = scope; grow(); }
}
addEventListener("popstate", route); route();

// ---- the saying for today ----
resume($("#resume"));
json(DATA + "days.json").then((days) => {
  const d = new Date(), x = days[`${d.getMonth() + 1}-${d.getDate()}`] || days[`${d.getMonth() + 1}-1`], box = $("#today"); if (!x) return;
  $("blockquote", box).textContent = x[0]; $(".src", box).innerHTML = `<b>${esc(x[1])}</b><span class="cred">${T("in", "u")} <a href="${BASE}library/hammer-thoughts-saints/">Thoughts and Counsels of the Saints for Every Day</a></span>`;
  const date = () => { $("h2 span:last-child", box).textContent = d.toLocaleDateString(hr() ? "hr" : "en-GB", { day: "numeric", month: "long" }); }; date(); addEventListener("langchange", date); box.hidden = false;
}).catch(() => {});
