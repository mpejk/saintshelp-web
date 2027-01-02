// Shared by every page: language, light/dark, and what you can do with a passage.
const root = document.documentElement, store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem("saintshelp." + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem("saintshelp." + k, JSON.stringify(v)); return true; } catch { return false; } },
};
export { store };
// For some minutes after a release a server on the way can still hand out the old page with the new scripts. Then the page is asked for once more, past that server's copy.
if (root.dataset.v !== "b99b4096da") { let k = "b99b4096da"; try { k = sessionStorage.getItem("saintshelp.fresh"); sessionStorage.setItem("saintshelp.fresh", "b99b4096da"); } catch { /* no second try, or it would go on for ever */ } if (k !== "b99b4096da") location.replace(`${location.pathname}?r=b99b4096da${location.hash}`); }
else if (/^\?r=/.test(location.search)) history.replaceState(history.state, "", location.pathname + location.hash);
// ROOT: the site; BASE: this edition of it (English at the top, Croatian in hr/)
export const ROOT = root.dataset.base, BASE = root.dataset.home, DATA = `${ROOT}d/${root.dataset.d}/`, MODEL = `${ROOT}m/${root.dataset.m}/`;
export const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
export const HR = root.lang === "hr", LANG = HR ? "hr" : "en";
export const T = (en, hr) => (HR ? hr : en);
export const home = (lang) => ROOT + (lang === "hr" ? "hr/" : "");
export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// A question goes from one page to another in the memory of this tab, never in the address: an address is sent to the server and stays in the browser's history.
export const carry = (x) => { try { sessionStorage.setItem("saintshelp.ask", JSON.stringify({ ...x, t: Date.now() })); } catch { /* private mode: the other page opens without the question */ } };
export const carried = () => { try { const x = JSON.parse(sessionStorage.getItem("saintshelp.ask")); sessionStorage.removeItem("saintshelp.ask"); return x && Date.now() - x.t < 2e4 ? x : null; } catch { return null; } };
export const plainClick = (e) => e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey;

// The other language is another set of pages, with other books. The choice is remembered for the next visit.
document.addEventListener("click", (e) => { const a = e.target.closest("a[hreflang]"); if (a) try { localStorage.setItem("saintshelp.lang", a.hreflang); } catch { /* private mode */ } });
$("#theme")?.addEventListener("click", () => {
  const t = (root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark");
  try { localStorage.setItem("saintshelp.theme", t); } catch { /* private mode */ }
  $("meta[name=theme-color]").content = t === "dark" ? "#17120e" : "#fdfcf8";
  const e = $(".edge"); e.replaceWith(e.cloneNode());        // the iPhone keeps the colour of the old one behind the clock
});

// undo: what the button in the message does; such a message stays longer
export function toast(msg, undo) {
  let t = $("#toast"); if (!t) { t = document.createElement("div"); t.id = "toast"; t.setAttribute("role", "status"); document.body.append(t); }
  const off = () => t.classList.remove("on", "can"); t.textContent = msg; t.classList.toggle("can", !!undo); t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(off, undo ? 7000 : 2200);
  if (undo) { const b = document.createElement("button"); b.type = "button"; b.textContent = T("Undo", "Vrati"); b.onclick = () => { off(); undo(); }; t.append(b); }
}

// A passage as data, read from the page: exact words, source line and link.
export function describe(el) {
  const text = $$("blockquote p", el).map((p) => { const c = p.cloneNode(true); $$("sup", c).forEach((s) => s.remove()); $$("br", c).forEach((b) => b.replaceWith("\n")); return c.textContent.trim(); }).join("\n\n");
  const s = $(".src", el), g = (q) => $(q, s)?.textContent.trim() || "";
  return { k: el.dataset.b + ":" + el.dataset.p, lang: el.lang || LANG, text, who: g("b"), title: g("cite"), ref: g(".ref"), cred: g(".cred"), ...($(".remark", el) && { note: $(".remark", el).textContent.trim() }), url: $(".more", el)?.getAttribute("href") };
}
export const source = (q) => [q.who, q.title, q.ref].filter(Boolean).join(", ") + (q.cred ? ` (${q.cred})` : "");
export const plain = (q) => `${q.lang === "hr" ? "„" : "“"}${q.text}”\n— ${source(q)}${q.note ? `\n${q.note}` : ""}`;
// Passage numbers can move when a book is corrected; the opening words tell whether a number still means the same passage.
export const opening = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim().slice(0, 60);
// … and a link that is sent or kept carries them, so that it leads to the same words after a correction: #p865=vjera-je-bogoslovna-krepost
export const slip = (t) => opening(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/ /g, "-");
export const full = (u) => new URL(u, location.href).href;

export const saved = {
  all: () => store.get("quotes", []),
  at: (l, { k, text }) => l.findIndex((q) => q.k === k && opening(q.text) === opening(text)),
  has: (q) => saved.at(saved.all(), q) >= 0,
  url: (q) => `${q.url.split("#")[0]}#p${q.k.split(":")[1]}=${encodeURIComponent(slip(q.text))}`,      // the reader checks the words
  put: (l) => store.set("quotes", l),
  toggle(q) { const l = saved.all(), i = saved.at(l, q); if (i < 0) l.unshift({ ...q, at: Date.now() }); else l.splice(i, 1); return store.set("quotes", l) ? i < 0 : null; },
};

// The questions asked on this device, newest first, each with the passages it was given. They are kept in this browser only.
const MOST = 200;
export const asked = {
  on: () => store.get("history", true) !== false,            // the visitor can switch this off in the notebook; saved passages are another thing
  all: () => store.get("asked", []),
  same: (a, b) => a.lang === b.lang && (a.in || "") === (b.in || "") && (a.as || "") === (b.as || "") && a.q.toLowerCase() === b.q.toLowerCase(),
  has: (x) => asked.all().some((y) => asked.same(x, y)),
  add(x) {
    const l = [x, ...asked.all().filter((y) => !asked.same(x, y))];
    for (let n = MOST; n; n >>= 1) if (store.set("asked", l.slice(0, n))) return;      // no room left: keep fewer
  },
  put: (l) => store.set("asked", l),
  // say: the language the question is written in; lang: that of the books it was asked in. Each language has its own history.
  own: (x) => (x.say || x.lang) === LANG,
  mine: () => asked.all().filter(asked.own),
  title: (x) => x.t || x.q.replace(/^./u, (c) => c.toUpperCase()),      // t: the question written properly (write() in spelling.js)
  // Takes out the questions that out() names; they can be brought back for a few seconds. draw: shows the list again
  drop(out, draw) {
    const l = asked.all(), x = l.filter(out); if (x.length) asked.put(l.filter((y) => !out(y))); draw(); if (!x.length) return;
    toast(T("Question deleted", "Pitanje obrisano"), () => { const now = asked.all(); asked.put([...now, ...x.filter((y) => !now.some((z) => z.at === y.at))].sort((a, b) => b.at - a.at)); draw(); });
  },
  // Questions kept before they were written properly and told apart by language, or while the word lists were missing.
  async tidy(draw) {
    if (asked.all().every((x) => x.t && x.say)) return;
    try {
      const { Speller, title, tongue } = await import("./spelling.js?b99b4096da"), { WORDS } = await import("./parts.js?b99b4096da"), s = {};
      for (const l of ["hr", "en"]) { const r = await fetch(`${ROOT}m/${WORDS}/${l}.txt`); if (!r.ok) return; s[l] = new Speller(await r.text(), l); }
      asked.put(asked.all().map((x) => (x.t && x.say ? x : { ...x, t: x.t || title(x.q, s, x.lang) || x.q, say: tongue(x.q, s, x.lang) }))); draw();
    } catch { /* they are shown as they were typed */ }
  },
};

// A passage kept on this device, as the same card the results show.
export function card(q, icons) {
  const [b, p] = q.k.split(":"), text = q.text.split("\n\n").map((x) => `<p>${esc(x).replace(/\n/g, "<br>").replace(/^(\d{1,3}(?:\.| Q\.)) /, '<span class="no">$1</span> ')}</p>`).join("");
  return `<article class="quote" lang="${esc(q.lang || "en")}" data-b="${esc(b)}" data-p="${esc(p)}"><blockquote>${text}</blockquote><p class="src"><b>${esc(q.who)}</b> ${q.title ? `<cite>${esc(q.title)}</cite>` : ""}<span class="ref">${esc(q.ref)}</span><span class="cred">${esc(q.cred)}</span></p>${q.note ? `<p class="remark">${esc(q.note)}</p>` : ""}<div class="row"><a class="more" href="${esc(saved.url(q))}">${T("Read in the book", "Čitaj u knjizi")}</a>${icons}</div></article>`;
}

export async function copy(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch { /* older browsers */ }
  const a = document.createElement("textarea"); a.value = t; a.style.position = "fixed"; a.style.opacity = 0; document.body.append(a); a.select();
  const ok = document.execCommand("copy"); a.remove(); return ok;
}
export async function act(kind, q, btn) {
  if (kind === "save") { const on = saved.toggle(q); if (on === null) return toast(T("This browser does not allow saving.", "Ovaj preglednik ne dopušta spremanje.")); btn?.setAttribute("aria-pressed", on); toast(on ? T("Saved", "Spremljeno") : T("Removed", "Uklonjeno")); dispatchEvent(new Event("savedchange")); }
  if (kind === "copy") toast((await copy(plain(q))) ? T("Copied with its source", "Kopirano s izvorom") : T("Could not copy", "Kopiranje nije uspjelo"));
  if (kind === "share") {
    const d = { text: plain(q), url: full(saved.url(q)) };
    if (navigator.share) { try { await navigator.share(d); } catch (e) { if (e.name !== "AbortError") toast(T("Could not share", "Dijeljenje nije uspjelo")); } }
    else toast((await copy(d.text + "\n" + d.url)) ? T("Copied with a link", "Kopirano s poveznicom") : T("Could not copy", "Kopiranje nije uspjelo"));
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
if (OFFLINE) navigator.serviceWorker.register(ROOT + "sw.js", { scope: ROOT }).catch(() => {});
