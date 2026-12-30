import { $, $$, HR, LANG, act, saved, store, source, opening } from "./app.js";
import { verseSpan } from "./bible.js";
const text = $(".text"), pick = $(".pick"), book = text.dataset.b, title = $(".bar b").textContent, author = $(".bar a span").textContent;
let current = null;
const words = (e) => { const c = e.cloneNode(true); $$("sup", c).forEach((s) => s.remove()); $$("br", c).forEach((b) => b.replaceWith("\n")); return c.textContent.trim(); };

function select(n, scroll) {
  const parts = $$(`[data-p="${n}"]`, text); if (!parts.length) return;
  $$(".on", text).forEach((e) => e.classList.remove("on")); parts.forEach((e) => e.classList.add("on"));
  const h = parts[0].closest("section").dataset.h, bible = text.dataset.bible, by = parts[0].closest("section").dataset.by;
  const vs = parts.map((e) => $("sup", e)?.textContent).filter(Boolean);
  current = { k: `${book}:${n}`, lang: LANG, text: parts.map(words).join(bible ? " " : "\n\n"), who: bible ? h + (vs.length ? `${HR ? ", " : ":"}${verseSpan(vs, HR)}` : "") : by || author, title: bible ? "" : parts[0].closest("section").dataset.in || title, note: parts[0].dataset.note || "", ref: bible || h, cred: text.dataset.cred || "", url: `${location.pathname}#p${n}` };
  $("p", pick).textContent = [current.who, current.ref].filter(Boolean).join(", ") + (current.note ? `. ${current.note}` : "");
  $('[data-act="save"]', pick).setAttribute("aria-pressed", saved.has(current)); pick.hidden = false;
  if (scroll) parts[0].scrollIntoView({ block: "center" });
}
function clear() { if (current && pick.contains(document.activeElement)) $(`#p${current.k.split(":")[1]}`, text)?.focus({ preventScroll: true }); current = null; pick.hidden = true; $$(".on", text).forEach((e) => e.classList.remove("on")); }

text.addEventListener("click", (e) => {
  if (e.target.closest("a") || String(getSelection())) return;
  const n = e.target.closest("[data-p]")?.dataset.p; if (!n) return;
  if (current?.k === `${book}:${n}`) clear(); else select(n);
});
pick.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; if (b.classList.contains("x")) clear(); else act(b.dataset.act, current, b); });
addEventListener("keydown", (e) => {
  if (e.key === "Escape") clear();
  if (e.target.closest("input,textarea,select") || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === "Enter" && e.target.dataset?.p) { select(e.target.dataset.p); return $("button", pick).focus(); }
  const go = e.key === "ArrowLeft" ? "prev" : e.key === "ArrowRight" ? "next" : null; if (go) $(`a[rel=${go}]`)?.click();
});
// A saved link carries the passage's opening words: if its number now means another passage, look for the words on this page, else just open the page.
function place(n, open) {
  const begins = (k) => opening($$(`[data-p="${k}"]`, text).map(words).join(" ")) === open;
  if (!open || begins(n)) return n;
  return $$("[id^=p]", text).map((e) => e.dataset.p).find(begins);
}
const said = (s) => { try { return decodeURIComponent(s); } catch { return "?"; } };
const fromHash = () => { const m = location.hash.match(/^#p(\d+)(?:=(.*))?$/); if (m) return select(place(m[1], m[2] && said(m[2])), true); const a = location.hash.match(/^#at(\d+)$/); if (a) $("#p" + a[1], text)?.scrollIntoView({ block: "start" }); };
addEventListener("hashchange", fromHash); fromHash();

let size = +store.get("size", 1) || 1;
$$("[data-size]").forEach((b) => b.addEventListener("click", () => {
  size = Math.min(1.6, Math.max(0.8, Math.round((size + 0.1 * b.dataset.size) * 10) / 10));
  document.documentElement.style.setProperty("--size", size); try { localStorage.setItem("saintshelp.size", size); } catch { /* private mode */ }
}));

// Remember the place: the first passage visible on the screen.
let t; const remember = () => { const e = $$("[id^=p]", text).filter((x) => x.getBoundingClientRect().top <= 125).at(-1); const r = { book, title, url: location.pathname + (e && scrollY > 200 ? "#at" + e.id.slice(1) : "") }; store.set("last", r); store.set("place." + book, r.url); };
addEventListener("scroll", () => { clearTimeout(t); t = setTimeout(remember, 400); }, { passive: true }); remember();
