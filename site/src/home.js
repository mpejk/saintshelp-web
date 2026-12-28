import { $, $$, BASE, DATA, MODEL, T, L, hr, esc, markSaved, resume, renew, OFFLINE } from "./app.js";
import { icons } from "./parts.js";
import { bibleRef } from "./bible.js";
import { topics, crisis } from "./topics.js";
import { helpNote } from "./help.js";
import { isCroatian } from "./vocabulary.js";

const form = $("#ask"), q = $("#q"), where = $("#in"), results = $("#results"), front = $("#front");
const grow = () => { q.style.height = "auto"; q.style.height = q.scrollHeight + 2 + "px"; };
const home = { en: "SaintsHelp – the counsel of the saints, in their own words", hr: "SaintsHelp – savjet svetaca, njihovim riječima" };
let meta, worker, id = 0, shown = [], touched = false, progress = 0, pending = null;
let open = false, last = null, at = location.search;         // a question without its final answer yet; the list on the screen; the address it belongs to

const get = (u, cache = "default", tries = 3) => fetch(u, { cache }).then((r) => { if (!r.ok) throw Object.assign(new Error(r.status), { gone: r.status === 404 }); return r; })
  .catch((e) => { if (e.gone || tries < 2 || navigator.onLine === false) throw e; return new Promise((r) => setTimeout(r, 700 * (4 - tries))).then(() => get(u, cache, tries - 1)); });      // a dropped connection is tried again
const json = (u) => get(u).then((r) => r.json());
const ready = () => (ready.p ||= json(DATA + "meta.json").then((m) => {
  meta = m; progress = 0; const w = (worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" }));
  worker.postMessage({ type: "init", meta: { ...m, books: m.books.map(({ slug, author, title, shelf, o, c }) => ({ slug, author, title, shelf, o, c })) }, urls: { data: DATA, model: MODEL, bytes: m.bytes, themes: Object.keys(m.themes).map((t) => `${BASE}themes/${t}/`), keep: OFFLINE && !navigator.connection?.saveData } });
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
  const h = parts[0].closest("section").dataset.h, bible = b.shelf === "scripture", vs = parts.map((e) => $("sup", e)?.textContent).filter(Boolean);
  const ref = bible ? h + (vs.length ? `:${vs[0]}${vs.length > 1 ? "–" + vs.at(-1) : ""}` : "") : h, cred = b.cred;
  return `<article class="quote" data-b="${b.slug}" data-p="${n}"><blockquote lang="en">${parts.map((e) => `<p>${e.innerHTML}</p>`).join("")}</blockquote>
<p class="src"><b>${esc(bible ? ref : b.author)}</b>${bible ? "" : ` <cite>${esc(b.title)}</cite>`}<span class="ref">${bible ? "Douay-Rheims" : esc(h)}</span><span class="cred">${cred}</span></p>
<div class="row"><a class="more" href="${u}#p${n}">${T("Read in the book", "Čitaj u knjizi")}</a>${icons}</div></article>`;
}

// ---- searching ----
const status = (h) => { $("#status").innerHTML = h; };
async function search(text, scope, push, back) {
  text = text.trim(); if (!text) return;
  if (push) keep(); clearTimeout(keep.t); last = null; open = true;      // after Back the address is already the other one
  if (push) history.pushState({}, "", `${BASE}?${new URLSearchParams({ q: text, ...(scope && { in: scope }) })}`);
  at = location.search; history.scrollRestoration = "manual";
  q.value = text; where.value = scope; grow(); q.blur();
  document.body.classList.add("asked"); front.hidden = true; results.hidden = false; shown = []; touched = false; pending = null;
  results.innerHTML = `<p id="status" class="status" role="status" tabindex="-1"></p><div id="direct"></div><p id="also" class="also"></p><div class="quotes" id="list"></div><p class="go" id="more" hidden><button type="button" class="btn quiet">${T("Three more", "Još tri")}</button></p>`;
  status(T("Searching…", "Tražim…")); $("#status").focus({ preventScroll: true }); document.title = `${text} – SaintsHelp`;
  const mine = ++id;
  const risk = crisis(text); if (risk) $("#direct").innerHTML = helpNote(risk, isCroatian(text, hr()));      // needs no data: it must appear even on a bad connection
  try {
    await ready(); if (mine !== id) return;
    if (risk) { open = false; status(""); return show({ stage: "full", ids: meta.care, text, hr: false }, 3, back?.y ?? null); }
    const themes = scope ? [] : topics(text); $("#also").innerHTML = themes.length ? `${T("Subject:", "Tema:")} ${themes.map((t) => `<a href="${BASE}themes/${t}/">${T(meta.themes[t].en, meta.themes[t].hr)}</a>`).join(" ")}` : "";
    const ref = bibleRef(text);
    if (ref) json(DATA + "bible.json").then((b) => { const pg = b[ref.book]?.[ref.chapter]; if (pg && mine === id) $("#direct").innerHTML = `<p class="go"><a class="btn" href="${BASE}read/douay-rheims-bible/${pg}">${T("Open", "Otvori")} ${esc(ref.book)} ${ref.chapter}</a>${ref.note ? `<small>${T(...ref.note)}</small>` : ""}</p>`; }).catch(() => {});
    if (back) { if (back.stage !== "full") waiting(1); await show(back, back.n, back.y); if (mine !== id || (last && back.stage === "full")) return; if (last) touched = true; await ready(); }
    worker.postMessage({ type: "search", id: mine, q: text, scope, hint: hr(), first: themes.flatMap((t) => meta.themes[t].p) });
  } catch (e) { if (mine === id) fail(e.gone); }
}
async function fail(gone) {
  const mine = id; if (results.hidden || (gone && (await renew())) || mine !== id) return;
  open = false; if (last?.stage === "full") return;
  if (last) return status(T("These are matches by wording. The deeper search could not be loaded; check your connection and search again.", "Ovo su pogoci po riječima. Dublje pretraživanje nije se učitalo; provjerite vezu i pokušajte ponovno."));
  status(`${T("The library could not be loaded. Check your connection.", "Knjižnica se nije mogla učitati. Provjerite vezu.")} <button type="button" class="link" id="again">${T("Try again", "Pokušaj ponovno")}</button>`); $("#again")?.addEventListener("click", () => search(q.value, where.value, false));
}
function onMessage({ data: m }) {
  if (m.type === "progress") { progress = m.f; const b = $("#status progress"); if (b) b.value = m.f; return; }
  if (m.id !== id) return;
  if (m.type === "failed") return fail(m.gone);
  if (m.type !== "results") return;
  if (m.stage === "words") { if (m.ids.length && !last) show(m); waiting(m.ids.length); return; }
  open = false;
  if (touched && last) { pending = m; status(`<button type="button" class="link" id="better">${T("Closer passages were found. Show them", "Pronađeni su bliži odlomci. Prikaži ih")}</button>`); $("#better").onclick = () => { show(pending); pending = null; scrollTo({ top: 0 }); }; return; }
  show(m);
}
const waiting = (n) => status(`${T("Searching the books…", "Pretražujem knjige…")} <progress max="1" value="${progress}"></progress>${progress < 1 ? `<small>${T("Only the first search takes this long.", "Samo prvo pretraživanje traje ovoliko.")}</small>` : ""}`);

// The list and the place in it are kept with the history entry, so Back from a book returns to exactly the same view.
function keep() { clearTimeout(keep.t); if (last && !results.hidden) try { history.replaceState({ ...last, y: scrollY }, ""); } catch { /* Safari allows 100 in 30 seconds */ } }

async function show(m, count = 3, y = null) {
  const mine = id; shown = m.ids = m.ids.slice(0, 12); const list = $("#list");
  if (!m.ids.length) {
    last = null; list.innerHTML = ""; $("#more").hidden = true;
    return status(`<b>${T("No passage here answers that well enough.", "Nijedan odlomak ne odgovara dovoljno dobro.")}</b> ${where.value ? `<button type="button" class="link" id="wide">${T("Search all books", "Traži u svim knjigama")}</button>` : T(`Try it in other words, or <a href="${BASE}themes/">choose a subject</a>.`, `Pokušajte drugim riječima ili <a href="${BASE}themes/">odaberite temu</a>.`)}`), $("#wide")?.addEventListener("click", () => search(q.value, "", true));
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
    last = { d: DATA, stage: m.stage, ids: m.ids, text: m.text, hr: m.hr, n }; keep();
    if (lost && m.stage === "full") status(T("Some passages could not be loaded. Check your connection.", "Neki se odlomci nisu mogli učitati. Provjerite vezu."));
    return true;
  };
  if (!(await add(count))) return;
  if (m.stage === "full" && !lost) status(m.hr ? T("Searched in English for", "Traženo na engleskom") + `: <i lang="en">${esc(m.text)}</i>. ${T("The books are in English.", "Knjige su na engleskom.")}` : "");
  if (y !== null) { list.offsetHeight; await document.fonts?.ready; if (mine === id && shown === m.ids) scrollTo({ top: y, behavior: "instant" }); }      // measured in the real letters
  $("#more button").onclick = () => { touched = true; add(3); };
}
results.addEventListener("click", (e) => { if (e.target.closest("a")) keep(); if (e.target.closest(".quote")) touched = true; });
addEventListener("scroll", () => { if (scrollY > 260) touched = true; clearTimeout(keep.t); keep.t = setTimeout(keep, 250); }, { passive: true });

form.addEventListener("submit", (e) => { e.preventDefault(); search(q.value, where.value, true); scrollTo({ top: 0 }); });
q.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : $("button", form).click(); } });
q.addEventListener("input", grow);
where.addEventListener("change", () => { if (!results.hidden && q.value.trim()) search(q.value, where.value, true); });
// Start preparing as soon as someone begins to type, unless they asked their browser to save data.
q.addEventListener("focus", () => { ready().then(() => { if (!navigator.connection?.saveData) worker.postMessage({ type: "warm" }); }).catch(() => {}); }, { once: true });

function route() {
  const p = new URLSearchParams(location.search), t = p.get("q"), scope = p.get("in") || "";
  if (t) search(t, [...where.options].some((o) => o.value === scope) ? scope : "", false, history.state?.d === DATA ? history.state : null);
  else { id++; at = location.search; last = null; open = false; history.scrollRestoration = "auto"; document.title = home[hr() ? "hr" : "en"]; document.body.classList.remove("asked"); results.hidden = true; front.hidden = false; q.value = ""; where.value = scope; grow(); }
}
addEventListener("popstate", () => { if (location.search !== at) route(); else keep(); }); route();      // "Skip to content" only changes the #part

// ---- the saying for today ----
resume($("#resume"));
json(DATA + "days.json").then(({ days, feasts }) => {
  const d = new Date(), x = days[`${d.getMonth() + 1}-${d.getDate()}`] || days[`${d.getMonth() + 1}-1`], box = $("#today"); if (!x) return;
  $("blockquote", box).textContent = x[0]; $(".src", box).innerHTML = `<b>${esc(x[1])}</b><span class="cred">${T("in", "u")} <a href="${BASE}library/hammer-thoughts-saints/">Thoughts and Counsels of the Saints for Every Day</a></span>`;
  const y = d.getFullYear(), leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0), day = d.getMonth() === 1 && leap && d.getDate() > 23 ? d.getDate() - 1 : d.getDate(), feast = d.getMonth() === 1 && leap && d.getDate() === 24 ? null : feasts[`${d.getMonth() + 1}-${day}`];      // in a leap year St. Matthias is kept on the 25th
  if (feast) $(".feast", box).innerHTML = T(...feast);
  const date = () => { $("h2", box).textContent = d.toLocaleDateString(hr() ? "hr" : "en-GB", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, (c) => c.toUpperCase()); }; date(); addEventListener("langchange", date); box.hidden = false;
}).catch((e) => { if (e.gone) renew(); });
