import { $, $$, BASE, act, saved, store, source, L } from "./app.js";
const text = $(".text"), pick = $(".pick"), book = text.dataset.b, title = $(".bar b").textContent, author = $(".bar a span").textContent;
let current = null;

function select(n, scroll) {
  const parts = $$(`[data-p="${n}"]`, text); if (!parts.length) return;
  $$(".on", text).forEach((e) => e.classList.remove("on")); parts.forEach((e) => e.classList.add("on"));
  const h = parts[0].closest("section").dataset.h, bible = book.includes("bible");
  const words = (e) => { const c = e.cloneNode(true); $$("sup", c).forEach((s) => s.remove()); $$("br", c).forEach((b) => b.replaceWith("\n")); return c.textContent.trim(); };
  const vs = parts.map((e) => $("sup", e)?.textContent).filter(Boolean);
  current = { k: `${book}:${n}`, text: parts.map(words).join(bible ? " " : "\n\n"), who: bible ? h + (vs.length ? `:${vs[0]}${vs.length > 1 ? "–" + vs.at(-1) : ""}` : "") : author, title: bible ? "" : title, ref: bible ? "Douay-Rheims" : h, cred: "", url: `${location.pathname}#p${n}` };
  $("p", pick).textContent = [current.who, current.ref].filter(Boolean).join(", ");
  $('[data-act="save"]', pick).setAttribute("aria-pressed", saved.has(current.k)); pick.hidden = false;
  if (scroll) parts[0].scrollIntoView({ block: "center" });
}
function clear() { current = null; pick.hidden = true; $$(".on", text).forEach((e) => e.classList.remove("on")); }

text.addEventListener("click", (e) => {
  if (e.target.closest("a") || String(getSelection())) return;
  const n = e.target.closest("[data-p]")?.dataset.p; if (!n) return;
  if (current?.k === `${book}:${n}`) clear(); else select(n);
});
pick.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; if (b.classList.contains("x")) clear(); else act(b.dataset.act, current, b); });
addEventListener("keydown", (e) => {
  if (e.key === "Escape") clear();
  if (e.target.closest("input,textarea,select") || e.metaKey || e.ctrlKey || e.altKey) return;
  const go = e.key === "ArrowLeft" ? "prev" : e.key === "ArrowRight" ? "next" : null; if (go) $(`a[rel=${go}]`)?.click();
});
const fromHash = () => { const m = location.hash.match(/^#p(\d+)$/); if (m) select(m[1], true); };
addEventListener("hashchange", fromHash); fromHash();

let size = +(localStorage.getItem("saintshelp.size") || 1);
$$("[data-size]").forEach((b) => b.addEventListener("click", () => {
  size = Math.min(1.6, Math.max(0.8, Math.round((size + 0.1 * b.dataset.size) * 10) / 10));
  document.documentElement.style.setProperty("--size", size); try { localStorage.setItem("saintshelp.size", size); } catch { /* private mode */ }
}));

// Remember the place: the first passage visible on the screen.
let t; const remember = () => { const e = $$("[id^=p]", text).find((x) => x.getBoundingClientRect().bottom > 90); const r = { book, title, url: location.pathname + (e && scrollY > 200 ? "#" + e.id : "") }; store.set("last", r); store.set("place." + book, r.url); };
addEventListener("scroll", () => { clearTimeout(t); t = setTimeout(remember, 400); }, { passive: true }); remember();
