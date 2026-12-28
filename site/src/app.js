// Shared by every page: language, light/dark, and what you can do with a passage.
const root = document.documentElement, store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem("saintshelp." + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem("saintshelp." + k, JSON.stringify(v)); return true; } catch { return false; } },
};
export { store };
export const BASE = root.dataset.base, DATA = `${BASE}d/${root.dataset.d}/`, MODEL = `${BASE}m/${root.dataset.m}/`;
export const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
export const hr = () => root.dataset.lang === "hr";
export const L = (en, h) => (hr() ? h : en);
export const T = (en, h) => `<span data-l="en" lang="en">${en}</span><span data-l="hr" lang="hr">${h}</span>`;
export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const titleEn = document.title;
function applyLang() {
  const l = root.dataset.lang; root.lang = l;
  for (const a of ["placeholder", "aria-label"]) for (const e of $$(`[data-${a}-en]`)) e.setAttribute(a, e.getAttribute(`data-${a}-${l}`));
  for (const e of $$("option[data-hr],optgroup[data-hr]")) {
    if (!e.dataset.en) e.dataset.en = e.tagName === "OPTION" ? e.textContent : e.label;
    const t = l === "hr" ? e.dataset.hr : e.dataset.en; if (e.tagName === "OPTION") e.textContent = t; else e.label = t;
  }
  if (!document.body.classList.contains("asked")) document.title = (l === "hr" && document.body.dataset.titleHr) || titleEn;
}
applyLang();
$("#lang")?.addEventListener("click", () => { root.dataset.lang = hr() ? "en" : "hr"; try { localStorage.setItem("saintshelp.lang", root.dataset.lang); } catch { /* private mode */ } applyLang(); dispatchEvent(new Event("langchange")); });
$("#theme")?.addEventListener("click", () => {
  const t = (root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark");
  try { localStorage.setItem("saintshelp.theme", t); } catch { /* private mode */ }
  $("meta[name=theme-color]").content = t === "dark" ? "#17120e" : "#fdfcf8";
});

export function toast(msg) {
  let t = $("#toast"); if (!t) { t = document.createElement("div"); t.id = "toast"; t.setAttribute("role", "status"); document.body.append(t); }
  t.textContent = msg; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 2200);
}

// A passage as data, read from the page: exact words, source line and link.
export function describe(el) {
  const text = $$("blockquote p", el).map((p) => { const c = p.cloneNode(true); $$("sup", c).forEach((s) => s.remove()); $$("br", c).forEach((b) => b.replaceWith("\n")); return c.textContent.trim(); }).join("\n\n");
  const s = $(".src", el).cloneNode(true); $$('[data-l="hr"]', s).forEach((x) => x.remove());
  const g = (q) => $(q, s)?.textContent.trim() || "";
  return { k: el.dataset.b + ":" + el.dataset.p, text, who: g("b"), title: g("cite"), ref: g(".ref"), cred: g(".cred"), url: $(".more", el)?.getAttribute("href") };
}
export const source = (q) => [q.who, q.title, q.ref].filter(Boolean).join(", ") + (q.cred ? ` (${q.cred})` : "");
export const plain = (q) => `“${q.text}”\n— ${source(q)}`;
// Passage numbers can move when a book is corrected; the opening words tell whether a number still means the same passage.
export const opening = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim().slice(0, 60);
const full = (u) => new URL(u, location.href).href;

export const saved = {
  all: () => store.get("quotes", []),
  at: (l, { k, text }) => l.findIndex((q) => q.k === k && opening(q.text) === opening(text)),
  has: (q) => saved.at(saved.all(), q) >= 0,
  url: (q) => `${q.url.split("#")[0]}#p${q.k.split(":")[1]}=${encodeURIComponent(opening(q.text))}`,      // the reader checks the words
  toggle(q) { const l = saved.all(), i = saved.at(l, q); if (i < 0) l.unshift({ ...q, at: Date.now() }); else l.splice(i, 1); return store.set("quotes", l) ? i < 0 : null; },
};

export async function copy(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch { /* older browsers */ }
  const a = document.createElement("textarea"); a.value = t; a.style.position = "fixed"; a.style.opacity = 0; document.body.append(a); a.select();
  const ok = document.execCommand("copy"); a.remove(); return ok;
}
export async function act(kind, q, btn) {
  if (kind === "save") { const on = saved.toggle(q); if (on === null) return toast(L("This browser does not allow saving.", "Ovaj preglednik ne dopušta spremanje.")); btn?.setAttribute("aria-pressed", on); toast(on ? L("Saved", "Spremljeno") : L("Removed", "Uklonjeno")); dispatchEvent(new Event("savedchange")); }
  if (kind === "copy") toast((await copy(plain(q))) ? L("Copied with its source", "Kopirano s izvorom") : L("Could not copy", "Kopiranje nije uspjelo"));
  if (kind === "share") {
    const d = { text: plain(q), url: full(q.url) };
    if (navigator.share) { try { await navigator.share(d); } catch (e) { if (e.name !== "AbortError") toast(L("Could not share", "Dijeljenje nije uspjelo")); } }
    else toast((await copy(d.text + "\n" + d.url)) ? L("Copied with a link", "Kopirano s poveznicom") : L("Could not copy", "Kopiranje nije uspjelo"));
  }
}
export function markSaved(scope = document) { for (const a of $$(".quote[data-p]", scope)) $('[data-act="save"]', a)?.setAttribute("aria-pressed", saved.has(describe(a))); }
document.addEventListener("click", (e) => { const b = e.target.closest(".quote [data-act]"); if (b) act(b.dataset.act, describe(b.closest(".quote")), b); });
markSaved();

export function resume(el) {
  const r = store.get("last"); if (!el || !r) return;
  el.innerHTML = `${T("Continue reading", "Nastavi čitati")} <a href="${esc(r.url)}">${esc(r.title)}</a>`; el.hidden = false;
}
// After a new release the old data folder is gone. Fetch this page afresh and start again, once.
export async function renew() {
  try { if (sessionStorage.getItem("saintshelp.renewed") === DATA) return false; sessionStorage.setItem("saintshelp.renewed", DATA); await fetch(location.href.split("#")[0], { cache: "reload" }); } catch { return false; }
  location.reload(); return true;
}
export const OFFLINE = "serviceWorker" in navigator && location.protocol === "https:";
if (OFFLINE) navigator.serviceWorker.register(BASE + "sw.js", { scope: BASE }).catch(() => {});
