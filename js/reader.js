import { $, $$, HR, LANG, T, BASE, act, saved, store, slip, toast } from "./app.js?b99b4096da";
import { verseSpan } from "./bible.js?b99b4096da";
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
// A link carries the passage's opening words. If its number now means another passage, the words are looked for on this page and then in the whole book;
// a letter or a word corrected since then does not matter.
const starts = (root) => $$("[id^=p]", root).map((e) => [e.dataset.p, slip($$(`[data-p="${e.dataset.p}"]`, root).map(words).join(" "))]);
const pairs = (s) => { const m = new Map(); for (let i = 1; i < s.length; i++) { const k = s.slice(i - 1, i + 1); m.set(k, (m.get(k) || 0) + 1); } return m; };
function alike(a, b) { const n = Math.min(a.length, b.length); if (n < 12) return a === b ? 1 : 0; const x = pairs(a.slice(0, n)), y = pairs(b.slice(0, n)); let k = 0; for (const [p, c] of x) k += Math.min(c, y.get(p) || 0); return k / (n - 1); }
const seek = (list, open) => { let top = null; for (const [p, s] of list) { const x = alike(s, open); if (x >= 0.75 && !(top?.x >= x)) top = { p, x }; } return top; };
async function place(n, open) {
  const here = starts(text), own = here.find((x) => x[0] === n); if (!open || (own && alike(own[1], open) >= 0.75)) return n;
  const on = seek(here, open); if (on) return on.p;
  const at = +text.dataset.page, last = +text.dataset.pages, rest = Array.from({ length: last }, (_, i) => i + 1).filter((k) => k !== at).sort((a, b) => Math.abs(a - at) - Math.abs(b - at));
  while (rest.length) {
    const got = await Promise.all(rest.splice(0, 8).map(async (k) => { try { const r = await fetch(`${BASE}read/${book}/${k}/`), d = new DOMParser().parseFromString(await r.text(), "text/html"); return [k, seek(starts($(".text", d)), open)]; } catch { return [k, null]; } }));
    const best = got.filter((x) => x[1]).sort((a, b) => b[1].x - a[1].x)[0]; if (best) { location.replace(`${BASE}read/${book}/${best[0]}/#p${best[1].p}=${open}`); return null; }
  }
  toast(T("The passage this link leads to was not found in the book.", "Odlomak na koji vodi ova poveznica nije nađen u knjizi.")); return null;
}
const said = (s) => { try { return decodeURIComponent(s); } catch { return "?"; } };
const fromHash = async () => { const m = location.hash.match(/^#p(\d+)(?:=(.*))?$/); if (m) { const n = await place(m[1], m[2] && slip(said(m[2]))); if (n) { select(n, true); if (current) history.replaceState(history.state, "", saved.url(current)); } return; } const a = location.hash.match(/^#at(\d+)$/); if (a) $("#p" + a[1], text)?.scrollIntoView({ block: "start" }); };
addEventListener("hashchange", fromHash); fromHash();

let size = +store.get("size", 1) || 1;
$$("[data-size]").forEach((b) => b.addEventListener("click", () => {
  size = Math.min(1.6, Math.max(0.8, Math.round((size + 0.1 * b.dataset.size) * 10) / 10));
  document.documentElement.style.setProperty("--size", size); try { localStorage.setItem("saintshelp.size", size); } catch { /* private mode */ }
}));

// Remember the place: the first passage visible on the screen.
let t; const remember = () => { const e = $$("[id^=p]", text).filter((x) => x.getBoundingClientRect().top <= 125).at(-1); const r = { book, title, url: location.pathname + (e && scrollY > 200 ? "#at" + e.id.slice(1) : "") }; store.set("last", r); store.set("place." + book, r.url); };
addEventListener("scroll", () => { clearTimeout(t); t = setTimeout(remember, 400); }, { passive: true }); remember();
